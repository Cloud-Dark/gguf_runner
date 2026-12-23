'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseEnv } = require('../lib/env');
const { readMetadata } = require('../lib/gguf');
const { chooseModel, detectType, findMmproj } = require('../lib/model');
const { assetPattern, splitArgs } = require('../lib/engine');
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
  const env = parseEnv('model_chooser = "a b.gguf"\nHOST=1.2.3.4  # x\nMMPROJ=   # kosong\nAPI_KEY=a#b');
  assert.deepStrictEqual(env, { MODEL_CHOOSER: 'a b.gguf', HOST: '1.2.3.4', MMPROJ: '', API_KEY: 'a#b' });
});

test('gguf + pemilihan model + mmproj otomatis', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ggr-'));
  fakeGguf(path.join(dir, 'Qwen-VL-7B-Q4_K_M.gguf'), { 'general.architecture': 'qwen2vl' });
  fakeGguf(path.join(dir, 'mmproj-Qwen-VL-7B-f16.gguf'), { 'general.architecture': 'clip' });
  assert.strictEqual(readMetadata(path.join(dir, 'Qwen-VL-7B-Q4_K_M.gguf'))['general.architecture'], 'qwen2vl');
  const m = chooseModel({}, dir);
  assert.strictEqual(m.type, 'llm');
  assert.match(m.mmproj, /mmproj-Qwen-VL/);
  assert.throws(() => chooseModel({ MODEL_CHOOSER: 'nihil.gguf' }, dir), /tidak ditemukan/);
  fs.rmSync(dir, { recursive: true });
});

test('deteksi tipe', () => {
  const t = (arch, extra = {}, name = 'x.gguf') => detectType(name, { 'general.architecture': arch, ...extra });
  assert.strictEqual(t('llama'), 'llm');
  assert.strictEqual(t('nomic-bert', { 'nomic-bert.pooling_type': 1 }), 'embed');
  assert.strictEqual(t('bert', { 'bert.pooling_type': 4 }), 'rerank');
  assert.strictEqual(t('flux'), 'image');
  assert.strictEqual(t('wan'), 'video');
  assert.strictEqual(detectType('sd15-q8.gguf', {}), 'image');
  assert.strictEqual(findMmproj('Llama-3-8B-Q4.gguf', ['mmproj-gemma-f16.gguf']), undefined);
  assert.strictEqual(findMmproj('bge-small-en-v1.5-q8_0.gguf', ['mmproj-SmolVLM-256M-Instruct-Q8_0.gguf']), undefined);
  assert.strictEqual(findMmproj('Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf', ['mmproj-Qwen2.5-VL-7B-Instruct-f16.gguf']), 'mmproj-Qwen2.5-VL-7B-Instruct-f16.gguf');
});

test('pola asset & argumen', () => {
  assert.match('llama-b1-bin-ubuntu-x64.tar.gz', assetPattern('llama', 'cpu', 'linux', 'x64'));
  assert.doesNotMatch('llama-b1-bin-ubuntu-vulkan-x64.tar.gz', assetPattern('llama', 'cpu', 'linux', 'x64'));
  assert.match('llama-b1-bin-win-cuda-12.4-x64.zip', assetPattern('llama', 'cuda', 'win32', 'x64'));
  assert.match('llama-b1-bin-win-cpu-x64.zip', assetPattern('llama', 'cpu', 'win32', 'x64'));
  assert.match('llama-b1-bin-macos-arm64.tar.gz', assetPattern('llama', 'cpu', 'darwin', 'arm64'));
  assert.match('sd-master-ab1-bin-win-cpu-x64.zip', assetPattern('sd', 'cpu', 'win32', 'x64'));
  assert.match('sd-master-ab1-bin-Linux-Ubuntu-24.04-x86_64.zip', assetPattern('sd', 'cpu', 'linux', 'x64'));
  assert.doesNotMatch('sd-master-ab1-bin-Linux-Ubuntu-24.04-x86_64-vulkan.zip', assetPattern('sd', 'cpu', 'linux', 'x64'));
  assert.deepStrictEqual(splitArgs('-a 1 --x "b c"'), ['-a', '1', '--x', 'b c']);
});

test('health, swagger, auth, loading', async (t) => {
  const state = { model: { name: 'x.gguf', type: 'llm' }, status: 'loading', port: 1 };
  const server = createServer(state, { API_KEY: 'rahasia' });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.strictEqual((await fetch(`${base}/health`)).status, 503);
  assert.ok((await (await fetch(`${base}/openapi.json`)).json()).paths['/v1/messages']);
  assert.strictEqual((await fetch(`${base}/v1/models`)).status, 401);
  assert.strictEqual((await fetch(`${base}/v1/models`, { headers: { 'x-api-key': 'rahasia' } })).status, 503);
});
