# Instalasi

[← Kembali](../README.md)

## Persyaratan

- Node.js 20+
- RAM kira-kira seukuran file model ditambah ruang untuk context
- Internet saat `npm install`

```bash
npm install
```

`node-llama-cpp` membawa binary prebuilt untuk platform kamu. Ukuran `node_modules` bisa ratusan MB (di Linux x64 sekitar 700 MB karena paket CUDA dan Vulkan ikut terpasang).

`gguf_runner` tidak pernah compile llama.cpp saat dijalankan. Kalau tidak ada binary yang cocok, muncul error.

## GPU

Atur `GPU` di `.env`:

| Nilai | Arti |
| --- | --- |
| `auto` | dipilih otomatis; kalau GPU tidak cocok, pakai CPU |
| `off` | CPU saja |
| `cuda` | NVIDIA |
| `vulkan` | NVIDIA/AMD/Intel |
| `metal` | macOS Apple Silicon |

`GPU_LAYERS` mengatur jumlah layer di GPU (kosong = auto).

## Update engine

```bash
npm update node-llama-cpp
```
