'use strict';

// Antrean sederhana: tiap request meminjam satu slot, sisanya menunggu.
function createPool(items) {
  const free = [...items];
  const waiting = [];
  return async (fn, signal) => {
    const item = free.pop() ?? await new Promise((resolve) => waiting.push(resolve));
    try {
      signal?.throwIfAborted();
      return await fn(item);
    } finally {
      const next = waiting.shift();
      if (next) next(item);
      else free.push(item);
    }
  };
}

const positive = (value, fallback) => (Number(value) > 0 ? Math.floor(Number(value)) : fallback);

async function loadEngine(model, env) {
  // node-llama-cpp itu ESM.
  const { getLlama, LlamaChat, LlamaCompletion, resolveChatWrapper } = await import('node-llama-cpp');
  const gpu = (env.GPU || 'auto').toLowerCase();
  // build: 'never' = pakai binary prebuilt saja, jangan compile dari source.
  const llama = await getLlama({ gpu: gpu === 'off' ? false : gpu, build: 'never' });
  const llamaModel = await llama.loadModel({
    modelPath: model.file,
    ...(env.GPU_LAYERS && { gpuLayers: Number(env.GPU_LAYERS) }),
  });
  const contextSize = positive(env.CTX_SIZE, undefined) ?? { max: 4096 };
  const engine = { dispose: () => llama.dispose() };

  if (model.type === 'embed') {
    const context = await llamaModel.createEmbeddingContext({ contextSize });
    const use = createPool([context]);
    engine.embed = (text, signal) => use(async (c) => ({
      vector: [...(await c.getEmbeddingFor(text)).vector],
      tokens: llamaModel.tokenize(text).length,
    }), signal);
    return engine;
  }

  if (model.type === 'rerank') {
    const context = await llamaModel.createRankingContext({ contextSize });
    const use = createPool([context]);
    engine.rank = (query, documents, signal) => use((c) => c.rankAll(query, documents), signal);
    return engine;
  }

  const sequences = positive(env.PARALLEL, 2);
  const context = await llamaModel.createContext({ sequences, contextSize });
  const use = createPool(Array.from({ length: sequences }, () => context.getSequence()));
  engine.sequences = sequences;
  // Resolve template chat sekali saja, dipakai semua request.
  const wrapper = resolveChatWrapper(llamaModel);
  engine.contextSize = context.contextSize;

  // Jalankan fn di satu sequence yang bersih, sekalian hitung pemakaian token.
  const withSequence = (signal, fn) => use(async (sequence) => {
    await sequence.clearHistory();
    const input = sequence.tokenMeter.usedInputTokens;
    const output = sequence.tokenMeter.usedOutputTokens;
    const result = await fn(sequence);
    return {
      ...result,
      inputTokens: sequence.tokenMeter.usedInputTokens - input,
      outputTokens: sequence.tokenMeter.usedOutputTokens - output,
    };
  }, signal);

  const options = ({ maxTokens, temperature, topP, topK, seed, stop, signal }) => ({
    maxTokens: positive(maxTokens, positive(env.MAX_TOKENS, 1024)),
    temperature: temperature ?? 0.7,
    ...(topP !== undefined && { topP }),
    ...(topK !== undefined && { topK }),
    ...(seed !== undefined && { seed }),
    ...(stop?.length && { customStopTriggers: stop }),
    signal,
  });

  const stopReason = (reason) => ({ maxTokens: 'length', customStopTrigger: 'stop_sequence' }[reason] || 'stop');

  // onText(teks, isReasoning)
  engine.chat = (history, params, onText) => withSequence(params.signal, async (sequence) => {
    const chat = new LlamaChat({ contextSequence: sequence, chatWrapper: wrapper, autoDisposeSequence: false });
    let text = '';
    let reasoning = '';
    try {
      const res = await chat.generateResponse([...history, { type: 'model', response: [] }], {
        ...options(params),
        onResponseChunk(chunk) {
          const thinking = chunk.type === 'segment';
          if (!chunk.text) return;
          if (thinking) reasoning += chunk.text;
          else text += chunk.text;
          onText?.(chunk.text, thinking);
        },
      });
      return { text, reasoning, stopReason: stopReason(res.metadata.stopReason) };
    } finally {
      chat.dispose({ disposeSequence: false });
    }
  });

  engine.complete = (prompt, params, onText) => withSequence(params.signal, async (sequence) => {
    const completion = new LlamaCompletion({ contextSequence: sequence, autoDisposeSequence: false });
    let text = '';
    try {
      const res = await completion.generateCompletionWithMeta(prompt, {
        ...options(params),
        onTextChunk(chunk) {
          text += chunk;
          onText?.(chunk);
        },
      });
      return { text, stopReason: stopReason(res.metadata.stopReason) };
    } finally {
      completion.dispose({ disposeSequence: false });
    }
  });

  // Hitung token pakai template chat bawaan model, tanpa memakai sequence.
  engine.countTokens = (history) =>
    wrapper.generateContextState({ chatHistory: history }).contextText.tokenize(llamaModel.tokenizer).length;

  return engine;
}

module.exports = { loadEngine, createPool };
