'use strict';
const crypto = require('node:crypto');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const bad = (message) => new HttpError(400, message);
const id = (prefix) => prefix + crypto.randomBytes(12).toString('hex');
const now = () => Math.floor(Date.now() / 1000);

// content boleh string atau array blok {type: 'text'}.
function textOf(content) {
  if (typeof content === 'string') return content;
  if (content == null) return '';
  if (!Array.isArray(content)) throw bad('content harus string atau array');
  return content.map((part) => {
    if (part?.type !== 'text') throw bad(`tipe content "${part?.type}" tidak didukung, hanya teks`);
    return part.text;
  }).join('');
}

function toHistory(messages, system) {
  if (!Array.isArray(messages) || !messages.length) throw bad('field "messages" wajib diisi');
  const history = system ? [{ type: 'system', text: textOf(system) }] : [];
  for (const m of messages) {
    if (m?.role === 'system' || m?.role === 'developer') history.push({ type: 'system', text: textOf(m.content) });
    else if (m?.role === 'user') history.push({ type: 'user', text: textOf(m.content) });
    else if (m?.role === 'assistant') history.push({ type: 'model', response: [textOf(m.content)] });
    else throw bad(`role "${m?.role}" tidak didukung`);
  }
  return history;
}

function params(body, signal) {
  if (body.tools?.length || body.functions?.length) throw bad('tool/function calling belum didukung');
  if (body.response_format && body.response_format.type !== 'text') throw bad('response_format belum didukung');
  if (body.n > 1) throw bad('n > 1 belum didukung');
  const stop = body.stop ?? body.stop_sequences;
  return {
    maxTokens: body.max_completion_tokens ?? body.max_tokens,
    temperature: body.temperature ?? undefined,
    topP: body.top_p ?? undefined,
    topK: body.top_k ?? undefined,
    seed: body.seed ?? undefined,
    stop: stop == null ? [] : [stop].flat(),
    signal,
  };
}

function sse(res) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' });
  return (data, event) => res.write(`${event ? `event: ${event}\n` : ''}data: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`);
}

const usage = (r) => ({ prompt_tokens: r.inputTokens, completion_tokens: r.outputTokens, total_tokens: r.inputTokens + r.outputTokens });
const finish = (r) => (r.stopReason === 'length' ? 'length' : 'stop');

async function chatCompletions({ engine, model, body, res, signal }) {
  const history = toHistory(body.messages);
  const p = params(body, signal);
  const base = { id: id('chatcmpl-'), created: now(), model };
  if (!body.stream) {
    const r = await engine.chat(history, p);
    return {
      ...base,
      object: 'chat.completion',
      choices: [{ index: 0, finish_reason: finish(r), message: { role: 'assistant', content: r.text, ...(r.reasoning && { reasoning_content: r.reasoning }) } }],
      usage: usage(r),
    };
  }
  const send = sse(res);
  const chunk = (delta, reason = null) => send({ ...base, object: 'chat.completion.chunk', choices: [{ index: 0, delta, finish_reason: reason }] });
  chunk({ role: 'assistant', content: '' });
  const r = await engine.chat(history, p, (text, thinking) => chunk(thinking ? { reasoning_content: text } : { content: text }));
  chunk({}, finish(r));
  if (body.stream_options?.include_usage) send({ ...base, object: 'chat.completion.chunk', choices: [], usage: usage(r) });
  send('[DONE]');
  res.end();
}

async function completions({ engine, model, body, res, signal }) {
  if (typeof body.prompt !== 'string' || !body.prompt) throw bad('field "prompt" harus string');
  const p = params(body, signal);
  const base = { id: id('cmpl-'), object: 'text_completion', created: now(), model };
  if (!body.stream) {
    const r = await engine.complete(body.prompt, p);
    return { ...base, choices: [{ index: 0, text: r.text, finish_reason: finish(r) }], usage: usage(r) };
  }
  const send = sse(res);
  const r = await engine.complete(body.prompt, p, (text) => send({ ...base, choices: [{ index: 0, text, finish_reason: null }] }));
  send({ ...base, choices: [{ index: 0, text: '', finish_reason: finish(r) }] });
  send('[DONE]');
  res.end();
}

async function messages({ engine, model, body, res, signal }) {
  const history = toHistory(body.messages, body.system);
  const p = params(body, signal);
  const base = { id: id('msg_'), type: 'message', role: 'assistant', model };
  const stopReason = (r) => ({ length: 'max_tokens', stop_sequence: 'stop_sequence' }[r.stopReason] || 'end_turn');
  if (!body.stream) {
    const r = await engine.chat(history, p);
    return {
      ...base,
      content: [{ type: 'text', text: r.text }],
      stop_reason: stopReason(r),
      stop_sequence: null,
      usage: { input_tokens: r.inputTokens, output_tokens: r.outputTokens },
    };
  }
  const send = sse(res);
  const event = (type, data) => send({ type, ...data }, type);
  event('message_start', { message: { ...base, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: engine.countTokens(history), output_tokens: 0 } } });
  event('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  const r = await engine.chat(history, p, (text, thinking) => {
    if (!thinking) event('content_block_delta', { index: 0, delta: { type: 'text_delta', text } });
  });
  event('content_block_stop', { index: 0 });
  event('message_delta', { delta: { stop_reason: stopReason(r), stop_sequence: null }, usage: { output_tokens: r.outputTokens } });
  event('message_stop', {});
  res.end();
}

function countTokens({ engine, body }) {
  return { input_tokens: engine.countTokens(toHistory(body.messages, body.system)) };
}

async function embeddings({ engine, model, body, signal }) {
  const inputs = [body.input].flat();
  if (!inputs.length || !inputs.every((t) => typeof t === 'string' && t)) throw bad('field "input" harus string atau array string');
  const results = [];
  for (const text of inputs) results.push(await engine.embed(text, signal));
  const tokens = results.reduce((n, r) => n + r.tokens, 0);
  return {
    object: 'list',
    model,
    data: results.map((r, index) => ({
      object: 'embedding',
      index,
      // SDK OpenAI versi Python minta base64 secara default.
      embedding: body.encoding_format === 'base64' ? Buffer.from(new Float32Array(r.vector).buffer).toString('base64') : r.vector,
    })),
    usage: { prompt_tokens: tokens, total_tokens: tokens },
  };
}

async function rerank({ engine, model, body, signal }) {
  const { query, documents } = body;
  if (typeof query !== 'string' || !Array.isArray(documents) || !documents.length || !documents.every((d) => typeof d === 'string')) {
    throw bad('butuh "query" (string) dan "documents" (array string)');
  }
  const scores = await engine.rank(query, documents, signal);
  const results = scores.map((s, index) => ({ index, relevance_score: s })).sort((a, b) => b.relevance_score - a.relevance_score);
  return { object: 'list', model, results: results.slice(0, body.top_n || results.length) };
}

// path -> [tipe model, handler]
const ROUTES = {
  '/v1/chat/completions': ['llm', chatCompletions],
  '/v1/completions': ['llm', completions],
  '/v1/messages': ['llm', messages],
  '/v1/messages/count_tokens': ['llm', countTokens],
  '/v1/embeddings': ['embed', embeddings],
  '/v1/rerank': ['rerank', rerank],
};

module.exports = { ROUTES, HttpError, toHistory };
