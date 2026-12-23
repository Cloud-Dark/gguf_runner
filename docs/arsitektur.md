# Arsitektur

[← Kembali](../README.md)

<img src="assets/arsitektur.svg" alt="Alur request" width="860">

`start.js` membaca `.env`, memilih model, membuka server HTTP, lalu me-load model dengan `node-llama-cpp` di proses yang sama. Tiap request chat meminjam satu sequence; kalau semua terpakai, request antre. Embedding dan rerank diproses satu per satu.

| File | Tugas |
| --- | --- |
| `start.js` | Urutan startup |
| `lib/env.js` | Parser `.env` |
| `lib/gguf.js` | Baca metadata GGUF |
| `lib/model.js` | Pilih model, deteksi tipe |
| `lib/llm.js` | node-llama-cpp dan antrean sequence |
| `lib/api.js` | Format OpenAI dan Anthropic |
| `lib/server.js` | HTTP, auth, health |
| `lib/openapi.js` | Spec OpenAPI dan halaman Swagger |
| `public/index.html` | UI uji coba |

## Test

```bash
npm test
```
