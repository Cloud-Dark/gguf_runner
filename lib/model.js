'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { readMetadata } = require('./gguf');

const TYPES = ['llm', 'embed', 'rerank'];
// Model diffusion (gambar/video) tidak bisa dijalankan node-llama-cpp.
const DIFFUSION_ARCH = /^(wan|hyvid|ltxv|ltx|cosmos|flux|sd1|sd2|sd3|sdxl|aura|hidream|qwen_image|lumina2|z_image|chroma)/;
const EMBED_ARCH = /bert|^t5encoder|embed/;

const isMmproj = (name, meta) =>
  meta['general.type'] === 'mmproj' || meta['general.architecture'] === 'clip' || /mmproj/i.test(name);

function detectType(name, meta) {
  const arch = meta['general.architecture'];
  // GGUF hasil konversi stable-diffusion.cpp tidak punya metadata arsitektur.
  if (!arch || DIFFUSION_ARCH.test(arch)) return 'diffusion';
  const pooling = meta[`${arch}.pooling_type`];
  if (pooling === 4 || /rerank/i.test(name)) return 'rerank';
  if ((pooling !== undefined && pooling !== 0) || EMBED_ARCH.test(arch) || /embed/i.test(name)) return 'embed';
  return 'llm';
}

const safeMeta = (file) => { try { return readMetadata(file); } catch { return {}; } };

function resolveFile(dir, name) {
  const file = path.resolve(dir, name);
  if (!fs.existsSync(file)) throw new Error(`File tidak ditemukan: ${file}`);
  return file;
}

function chooseModel(env, dir) {
  const all = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.gguf')).sort() : [];
  const projectors = all.filter((f) => isMmproj(f, safeMeta(path.join(dir, f))));
  // Untuk model yang dipecah (-00001-of-0000N) cukup bagian pertama.
  const models = all.filter((f) => !projectors.includes(f) && !/-(?!00001-)\d{5}-of-\d{5}\.gguf$/i.test(f));

  let chosen = env.MODEL_CHOOSER;
  if (!chosen) {
    if (models.length !== 1) {
      throw new Error(models.length
        ? `Ada beberapa model. Isi MODEL_CHOOSER di .env dengan salah satu:\n  ${models.join('\n  ')}`
        : `Belum ada model. Taruh file .gguf di ${dir}`);
    }
    chosen = models[0];
  }
  const file = resolveFile(dir, chosen);
  const name = path.basename(file);
  const meta = readMetadata(file);
  if (isMmproj(name, meta)) throw new Error(`${name} itu file mmproj (pendamping). Pilih model utamanya.`);

  const forced = (env.MODEL_TYPE || 'auto').toLowerCase();
  if (forced !== 'auto' && !TYPES.includes(forced)) throw new Error(`MODEL_TYPE harus auto/${TYPES.join('/')}`);
  const type = forced === 'auto' ? detectType(name, meta) : forced;
  if (type === 'diffusion') {
    throw new Error(`${name} kelihatannya model gambar/video. node-llama-cpp cuma mendukung llm, embed, dan rerank.`);
  }
  return { file, name, type, arch: meta['general.architecture'] || null };
}

module.exports = { chooseModel, detectType };
