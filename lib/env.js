'use strict';
const fs = require('node:fs');

// Parser .env kecil. Komentar di akhir baris harus diawali spasi + '#'.
function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_]\w*)\s*=\s*(.*)$/);
    if (!m) continue;
    const raw = m[2].trim();
    const quoted = raw.match(/^(["'])(.*?)\1/);
    out[m[1].toUpperCase()] = quoted ? quoted[2] : raw.replace(/(^|\s)#.*$/, '').trim();
  }
  return out;
}

// Variabel environment asli menang atas isi .env.
function loadEnv(file) {
  const env = fs.existsSync(file) ? parseEnv(fs.readFileSync(file, 'utf8')) : {};
  for (const [k, v] of Object.entries(process.env)) if (v !== '') env[k.toUpperCase()] = v;
  return env;
}

module.exports = { parseEnv, loadEnv };
