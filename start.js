#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { loadEnv } = require('./lib/env');
const { chooseModel } = require('./lib/model');
const { loadEngine } = require('./lib/llm');
const { createServer } = require('./lib/server');

const root = __dirname;
const modelsDir = path.join(root, 'models');
const log = (msg) => console.log(`[gguf_runner] ${msg}`);

async function main() {
  const envFile = path.join(root, '.env');
  if (!fs.existsSync(envFile)) fs.copyFileSync(path.join(root, '.env.example'), envFile);
  const env = loadEnv(envFile);
  fs.mkdirSync(modelsDir, { recursive: true });

  const host = env.HOST || '127.0.0.1';
  const port = Number(env.PORT || 8080);
  if (!['127.0.0.1', 'localhost', '::1'].includes(host) && !env.API_KEY) {
    throw new Error(`HOST=${host} membuka API ke jaringan. Isi API_KEY di .env dulu.`);
  }

  log('1/3 cek model');
  const model = chooseModel(env, modelsDir);
  log(`    ${model.name} -> ${model.type}`);

  const state = { model, status: 'loading', engine: null };
  const server = createServer(state, env);
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, host, resolve));

  log('2/3 load model');
  try {
    state.engine = await loadEngine(model, env);
  } catch (err) {
    if (err.code === 'ERR_MODULE_NOT_FOUND') throw new Error('Dependency belum ada. Jalankan: npm install');
    throw err;
  }
  if (state.engine.sequences) log(`    ${state.engine.sequences} sequence, context ${state.engine.contextSize} token`);
  state.status = 'ready';

  const url = `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`;
  log(`3/3 SIAP\n    UI      ${url}/\n    Swagger ${url}/docs\n    Health  ${url}/health\n    API     ${url}/v1`);
}

main().catch((err) => {
  console.error(`[gguf_runner] ${err.message}`);
  process.exit(1);
});
