'use strict';
const fs = require('node:fs');

const SIZES = { 0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8 };
const STRING = 8;
const ARRAY = 9;

// Baca metadata header GGUF (array di-skip).
function readMetadata(file) {
  const fd = fs.openSync(file, 'r');
  const chunk = Buffer.alloc(1 << 20);
  let start = 0;
  let len = 0;
  let pos = 0;
  const read = (n) => {
    if (n > chunk.length) throw new Error('nilai metadata GGUF kepanjangan');
    if (pos < start || pos + n > start + len) {
      start = pos;
      len = fs.readSync(fd, chunk, 0, chunk.length, pos);
      if (len < n) throw new Error('file GGUF terpotong / belum selesai di-download');
    }
    const b = chunk.subarray(pos - start, pos - start + n);
    pos += n;
    return b;
  };
  const u32 = () => read(4).readUInt32LE();
  const u64 = () => Number(read(8).readBigUInt64LE());
  const str = () => read(u64()).toString('utf8');
  const value = (type) => {
    if (type === STRING) return str();
    if (type === ARRAY) {
      const t = u32();
      const n = u64();
      if (t === STRING) for (let i = 0; i < n; i++) { const size = u64(); pos += size; } // "pos += u64()" salah: pos lama kepakai
      else if (t === ARRAY) for (let i = 0; i < n; i++) value(ARRAY);
      else pos += n * SIZES[t];
      return undefined;
    }
    if (!SIZES[type]) throw new Error(`tipe metadata GGUF tidak dikenal: ${type}`);
    const b = read(SIZES[type]);
    switch (type) {
      case 0: return b.readUInt8();
      case 1: return b.readInt8();
      case 2: return b.readUInt16LE();
      case 3: return b.readInt16LE();
      case 4: return b.readUInt32LE();
      case 5: return b.readInt32LE();
      case 6: return b.readFloatLE();
      case 7: return b.readUInt8() === 1;
      case 10: return Number(b.readBigUInt64LE());
      case 11: return Number(b.readBigInt64LE());
      default: return b.readDoubleLE();
    }
  };
  try {
    if (read(4).toString() !== 'GGUF') throw new Error('bukan file GGUF');
    u32(); // versi
    u64(); // jumlah tensor
    const count = u64();
    const meta = {};
    for (let i = 0; i < count; i++) {
      const key = str();
      const v = value(u32());
      if (v !== undefined) meta[key] = v;
    }
    return meta;
  } finally {
    fs.closeSync(fd);
  }
}

module.exports = { readMetadata };
