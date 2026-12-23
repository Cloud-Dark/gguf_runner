'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseEnv } = require('../lib/env');
const { readMetadata } = require('../lib/gguf');
const { chooseModel, detectType } = require('../lib/model');
const { createPool } = require('../lib/llm');
const { createServer } = require('../lib/server');

function fakeGguf(file, meta) {
  const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
  const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
  const str = (s) => Buffer.concat([u64(Buffer.byteLength(s)), Buffer.from(s)]);
  const parts = [Buffer.from('GGUF'), u32(3), u64(0), u64(Object.keys(meta).length + 1)];
  parts.push(str('tokens'), u32(9), u32(8), u64(2), str('a'), str('bb'));
  for (const [k, v] of Object.entries(meta)) {
    parts.push(str(k), ...(typeof v === 'string' ? [u32(8), str(v)] : [u32(4), u32(v)]));
  }
  fs.writeFileSync(file, Buffer.concat(parts));
}

test('parseEnv: komentar, kutip, key huruf kecil', () => {
  const env = parseEnv('model_chooser = "a b.gguf"\nHOST=1.2.3.4  # x\nCTX_SIZE=   # kosong\nAPI_KEY=a#b');
  assert.deepStrictEqual(env, { MODEL_CHOOSER: 'a b.gguf', HOST: '1.2.3.4', CTX_SIZE: '', API_KEY: 'a#b' });
});

test('pilih model, abaikan mmproj, tolak diffusion', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ggr-'));
  fakeGguf(path.join(dir, 'qwen.gguf'), { 'general.architecture': 'qwen2' });
  fakeGguf(path.join(dir, 'mmproj-qwen.gguf'), { 'general.architecture': 'clip' });
  assert.strictEqual(readMetadata(path.join(dir, 'qwen.gguf'))['general.architecture'], 'qwen2');
  assert.strictEqual(chooseModel({}, dir).type, 'llm');
  assert.throws(() => chooseModel({ MODEL_CHOOSER: 'nihil.gguf' }, dir), /tidak ditemukan/);
  fakeGguf(path.join(dir, 'flux.gguf'), { 'general.architecture': 'flux' });
  assert.throws(() => chooseModel({ MODEL_CHOOSER: 'flux.gguf' }, dir), /gambar\/video/);
  fs.rmSync(dir, { recursive: true });
});

test('deteksi tipe', () => {
  const t = (arch, extra = {}) => detectType('x.gguf', { 'general.architecture': arch, ...extra });
  assert.strictEqual(t('llama'), 'llm');
  assert.strictEqual(t('nomic-bert', { 'nomic-bert.pooling_type': 1 }), 'embed');
  assert.strictEqual(t('bert', { 'bert.pooling_type': 4 }), 'rerank');
  assert.strictEqual(detectType('sd15.gguf', {}), 'diffusion');
});

test('pool: paralel dibatasi, sisanya antre, slot kembali walau error', async () => {
  const use = createPool(['a', 'b']);
  let running = 0;
  let peak = 0;
  const job = () => use(async () => {
    peak = Math.max(peak, ++running);
    await new Promise((r) => setTimeout(r, 10));
    running--;
  });
  await Promise.all([job(), job(), job(), job(), job()]);
  assert.strictEqual(peak, 2);
  await assert.rejects(use(async () => { throw new Error('gagal'); }));
  await Promise.all([job(), job()]);
});

test('server: health, auth, validasi, format jawaban', async (t) => {
  const engine = {
    sequences: 1,
    contextSize: 100,
    countTokens: () => 3,
    chat: async (history, params, onText) => {
      onText?.('hai', false);
      return { text: 'hai', reasoning: '', stopReason: 'length', inputTokens: 3, outputTokens: 1 };
    },
  };
  const state = { model: { name: 'x.gguf', type: 'llm' }, status: 'loading', engine };
  const server = createServer(state, { API_KEY: 'rahasia' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (url, body, headers = {}) => fetch(base + url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': 'rahasia', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  const messages = [{ role: 'user', content: 'halo' }];

  assert.strictEqual((await fetch(`${base}/health`)).status, 503);
  assert.strictEqual((await fetch(`${base}/v1/models`)).status, 401);
  assert.strictEqual((await post('/v1/chat/completions', { messages })).status, 503);
  state.status = 'ready';
  assert.strictEqual((await (await post('/v1/chat/completions', { messages })).json()).choices[0].finish_reason, 'length');
  assert.strictEqual((await (await post('/v1/messages', { messages })).json()).stop_reason, 'max_tokens');
  assert.match(await (await post('/v1/chat/completions', { messages, stream: true })).text(), /"content":"hai"[\s\S]*\[DONE\]/);
  assert.match(await (await post('/v1/messages', { messages, stream: true })).text(), /text_delta[\s\S]*message_stop/);
  assert.strictEqual((await post('/v1/chat/completions', { messages, tools: [{}] })).status, 400);
  assert.strictEqual((await post('/v1/chat/completions', { messages: [{ role: 'user', content: [{ type: 'image_url' }] }] })).status, 400);
  assert.strictEqual((await post('/v1/chat/completions', 'rusak{')).status, 400);
  assert.strictEqual((await post('/v1/chat/completions', { messages }, { 'Content-Type': 'text/plain' })).status, 415);
  assert.strictEqual((await post('/v1/embeddings', { input: 'x' })).status, 400);
});
