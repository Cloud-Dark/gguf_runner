# Arsitektur

[← Kembali](../README.md)

<img src="assets/arsitektur.svg" alt="Alur request" width="860">

`start.js` membaca `.env`, memilih model, menyiapkan engine, membuka server HTTP, lalu menjalankan engine di port acak `127.0.0.1`. Semua request API diteruskan ke engine. Kalau engine mati, proses ikut berhenti.

| File | Tugas |
| --- | --- |
| `start.js` | Urutan startup |
| `lib/env.js` | Parser `.env` |
| `lib/gguf.js` | Baca metadata GGUF |
| `lib/model.js` | Pilih model, deteksi tipe, pasangkan mmproj |
| `lib/engine.js` | Cari/download engine, susun argumen |
| `lib/server.js` | Auth, health, proxy, OCR |
| `lib/openapi.js` | Spec OpenAPI dan halaman Swagger |
| `public/index.html` | UI uji coba |

## Test

```bash
npm test
```
