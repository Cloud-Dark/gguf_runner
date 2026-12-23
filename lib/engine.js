'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const EXE = process.platform === 'win32' ? '.exe' : '';

const ENGINES = {
  llama: { binary: 'llama-server', repo: 'ggml-org/llama.cpp', env: 'LLAMA_SERVER_PATH' },
  sd: { binary: 'sd-server', repo: 'leejet/stable-diffusion.cpp', env: 'SD_SERVER_PATH' },
};

// Pola nama asset di GitHub Releases.
function assetPattern(kind, variant, platform = process.platform, arch = process.arch) {
  const cpu = arch === 'arm64' ? 'arm64' : 'x64';
  const gpu = variant && variant !== 'cpu' ? variant : '';
  if (kind === 'llama') {
    const tag = gpu ? `${gpu}-[^/]*?` : '';
    if (platform === 'darwin') return new RegExp(`^llama-.*bin-macos-${cpu}\\.tar\\.gz$`);
    if (platform === 'win32') return new RegExp(`^llama-.*bin-win-${gpu ? tag : 'cpu-'}${cpu}\\.zip$`);
    return new RegExp(`^llama-.*bin-ubuntu-${tag}${cpu}\\.tar\\.gz$`);
  }
  if (platform === 'darwin') return /^sd-.*bin-Darwin-.*\.zip$/;
  if (platform === 'win32') {
    const build = !gpu ? '(cpu|avx2)' : gpu === 'cuda' ? 'cuda[^-]*' : `${gpu}(-[\\d.]+)?`;
    return new RegExp(`^sd-.*bin-win-${build}-x64\\.zip$`);
  }
  const machine = cpu === 'x64' ? 'x86_64' : 'aarch64';
  return new RegExp(`^sd-.*bin-Linux-.*-${machine}${gpu ? `-${gpu}[^/]*` : ''}\\.zip$`);
}

function findFile(dir, name) {
  if (!fs.existsSync(dir)) return null;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      const hit = findFile(full, name);
      if (hit) return hit;
    } else if (e.name === name) return full;
  }
  return null;
}

function onPath(name) {
  return (process.env.PATH || '').split(path.delimiter)
    .map((d) => path.join(d, name)).find((f) => fs.existsSync(f));
}

async function fetchOk(url) {
  const headers = { 'User-Agent': 'gguf_runner' };
  if (process.env.GITHUB_TOKEN && url.startsWith('https://api.github.com/')) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`HTTP ${res.status} dari ${url}`);
  return res;
}

function extract(archive, dest) {
  // tar bawaan Windows & macOS (bsdtar) bisa buka zip; GNU tar di Linux tidak.
  if (archive.endsWith('.zip') && process.platform === 'linux') execFileSync('unzip', ['-oq', archive, '-d', dest]);
  else execFileSync('tar', ['-xf', archive, '-C', dest]);
}

async function download(kind, variant, dest, log) {
  const { repo } = ENGINES[kind];
  const releases = await (await fetchOk(`https://api.github.com/repos/${repo}/releases?per_page=15`)).json();
  const pattern = assetPattern(kind, variant);
  for (const release of releases) {
    const asset = release.assets.find((a) => pattern.test(a.name));
    if (!asset) continue;
    fs.mkdirSync(dest, { recursive: true });
    // CUDA di Windows butuh paket runtime terpisah.
    const extra = variant === 'cuda' && process.platform === 'win32'
      ? release.assets.filter((a) => a.name.startsWith('cudart-') && a.name.slice(-12) === asset.name.slice(-12))
      : [];
    for (const a of [asset, ...extra]) {
      log(`Download engine ${a.name} (${Math.round(a.size / 1e6)} MB)...`);
      const archive = path.join(dest, a.name);
      const res = await fetchOk(a.browser_download_url);
      await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(archive));
      extract(archive, dest);
      fs.rmSync(archive);
    }
    return;
  }
  throw new Error(`Tidak ada binary ${repo} yang cocok untuk ${process.platform}/${process.arch} (${variant}).`);
}

async function ensureEngine(kind, env, root, log) {
  const { binary, env: key, repo } = ENGINES[kind];
  if (env[key]) {
    if (!fs.existsSync(env[key])) throw new Error(`${key} tidak ditemukan: ${env[key]}`);
    return path.resolve(env[key]);
  }
  const variant = (env.ENGINE_VARIANT || 'cpu').toLowerCase();
  const dir = path.join(root, 'bin', `${kind}-${variant}`);
  const existing = findFile(dir, binary + EXE) || onPath(binary + EXE);
  if (existing) return existing;
  try {
    await download(kind, variant, dir, log);
  } catch (err) {
    throw new Error(`${err.message}\nDownload manual dari https://github.com/${repo}/releases lalu isi ${key} di .env`);
  }
  const bin = findFile(dir, binary + EXE);
  if (!bin) throw new Error(`${binary} tidak ada di dalam paket yang di-download`);
  if (!EXE) fs.chmodSync(bin, 0o755);
  return bin;
}

// Pecah string argumen, hormati tanda kutip.
const splitArgs = (s = '') => (s.match(/"[^"]*"|'[^']*'|\S+/g) || []).map((a) => a.replace(/^(["'])(.*)\1$/, '$2'));

function engineArgs(model, env, port, modelsDir) {
  if (model.type === 'image' || model.type === 'video') {
    // Model tanpa metadata arsitektur = checkpoint lengkap; selain itu cuma bagian diffusion.
    const args = ['--listen-ip', '127.0.0.1', '--listen-port', String(port),
      model.arch ? '--diffusion-model' : '--model', model.file];
    for (const [key, flag] of [['SD_VAE', '--vae'], ['SD_CLIP_L', '--clip_l'], ['SD_CLIP_G', '--clip_g'],
      ['SD_T5XXL', '--t5xxl'], ['SD_LLM', '--llm']]) {
      if (env[key]) args.push(flag, path.resolve(modelsDir, env[key]));
    }
    return [...args, ...splitArgs(env.SD_EXTRA_ARGS)];
  }
  const args = ['-m', model.file, '--host', '127.0.0.1', '--port', String(port), '--alias', model.name, '--no-ui'];
  if (model.mmproj) args.push('--mmproj', model.mmproj);
  if (model.type === 'embed') args.push('--embeddings');
  if (model.type === 'rerank') args.push('--rerank');
  if (env.CTX_SIZE) args.push('-c', env.CTX_SIZE);
  if (env.PARALLEL) args.push('-np', env.PARALLEL);
  if (env.GPU_LAYERS) args.push('-ngl', env.GPU_LAYERS);
  return [...args, ...splitArgs(env.LLAMA_EXTRA_ARGS)];
}

module.exports = { ensureEngine, engineArgs, assetPattern, splitArgs };
