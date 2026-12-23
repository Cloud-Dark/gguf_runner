'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { readMetadata } = require('./gguf');

const TYPES = ['llm', 'embed', 'rerank', 'image', 'video'];
const VIDEO_ARCH = /^(wan|hyvid|ltxv|ltx|cosmos)/;
const IMAGE_ARCH = /^(flux|sd1|sd2|sd3|sdxl|aura|hidream|qwen_image|lumina2|z_image|chroma)/;
const EMBED_ARCH = /bert|^t5encoder|embed/;

const isMmproj = (name, meta) =>
  meta['general.type'] === 'mmproj' || meta['general.architecture'] === 'clip' || /mmproj/i.test(name);

function detectType(name, meta) {
  const arch = meta['general.architecture'];
  // GGUF hasil konversi stable-diffusion.cpp tidak punya metadata arsitektur.
  if (!arch) return /wan|video|ltx/i.test(name) ? 'video' : 'image';
  if (VIDEO_ARCH.test(arch)) return 'video';
  if (IMAGE_ARCH.test(arch)) return 'image';
  const pooling = meta[`${arch}.pooling_type`];
  if (pooling === 4 || /rerank/i.test(name)) return 'rerank';
  if ((pooling !== undefined && pooling !== 0) || EMBED_ARCH.test(arch) || /embed/i.test(name)) return 'embed';
  return 'llm';
}

// Kata penting dari nama file, tanpa label quantisasi, untuk mencocokkan mmproj.
function tokens(name) {
  return name.toLowerCase().replace(/\.gguf$/, '')
    .replace(/[-_.](i?q\d(_[a-z0-9]+)*|b?f(16|32))(?=$|[-_.])/g, '')
    .split(/[-_. ]+/)
    .filter((t) => t && !/^(mmproj|model|gguf)$/.test(t));
}

// Cocok hanya kalau SEMUA kata di nama mmproj ada di nama model; yang paling spesifik menang.
function findMmproj(modelName, candidates) {
  const want = new Set(tokens(modelName));
  return candidates
    .map((c) => ({ c, t: tokens(c) }))
    .filter(({ t }) => t.length && t.every((x) => want.has(x)))
    .sort((a, b) => b.t.length - a.t.length)[0]?.c;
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

  let mmproj;
  if (env.MMPROJ) mmproj = resolveFile(dir, env.MMPROJ);
  else if (type === 'llm' || type === 'embed') {
    // mmproj bernama generik (mmproj-F16.gguf) hanya dipasangkan kalau modelnya cuma satu.
    const generic = models.length === 1 && projectors.length === 1 && !tokens(projectors[0]).length;
    const found = generic ? projectors[0] : findMmproj(name, projectors);
    if (found) mmproj = path.join(dir, found);
  }
  return { file, name, type, arch: meta['general.architecture'] || null, mmproj };
}

module.exports = { chooseModel, detectType, findMmproj };
