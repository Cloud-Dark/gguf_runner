#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { loadEnv } = require('./lib/env');
const { chooseModel } = require('./lib/model');
const { ensureEngine, engineArgs } = require('./lib/engine');
const { createServer } = require('./lib/server');

const root = __dirname;
const modelsDir = path.join(root, 'models');
const log = (msg) => console.log(`[gguf_runner] ${msg}`);

const freePort = () => new Promise((resolve, reject) => {
  const s = net.createServer().unref().on('error', reject);
  s.listen(0, '127.0.0.1', () => {
    const { port } = s.address();
    s.close(() => resolve(port));
  });
});

async function waitReady(port, type, child) {
  const probe = type === 'image' || type === 'video' ? '/v1/models' : '/health';
  while (child.exitCode === null && child.signalCode === null) {
    try {
      if ((await fetch(`http://127.0.0.1:${port}${probe}`)).ok) return;
    } catch { /* belum listen */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('engine berhenti sebelum siap (lihat log di atas)');
}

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

  log('1/4 cek model');
  const model = chooseModel(env, modelsDir);
  log(`    ${model.name} -> ${model.type}${model.mmproj ? ` + ${path.basename(model.mmproj)}` : ''}`);

  log('2/4 cek engine');
  const bin = await ensureEngine(model.type === 'image' || model.type === 'video' ? 'sd' : 'llama', env, root, log);
  log(`    ${bin}`);

  const state = { model, status: 'loading', port: await freePort() };
  const server = createServer(state, env);
  await new Promise((resolve, reject) => server.once('error', reject).listen(port, host, resolve));

  log('3/4 load model');
  const child = spawn(bin, engineArgs(model, env, state.port, modelsDir), { stdio: 'inherit' });
  let stopping = false;
  const stop = () => {
    stopping = true;
    child.kill();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  process.on('exit', () => child.kill());
  child.on('error', (err) => { console.error(`[gguf_runner] gagal menjalankan engine: ${err.message}`); process.exit(1); });
  child.on('exit', (code, signal) => {
    if (stopping) return;
    console.error(`[gguf_runner] engine mati (${signal || `exit ${code}`})`);
    process.exit(1);
  });

  await waitReady(state.port, model.type, child);
  state.status = 'ready';
  const url = `http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`;
  log(`4/4 SIAP\n    UI      ${url}/\n    Swagger ${url}/docs\n    Health  ${url}/health\n    API     ${url}/v1`);
}

main().catch((err) => {
  console.error(`[gguf_runner] ${err.message}`);
  process.exit(1);
});
