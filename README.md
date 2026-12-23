# gguf_runner

Taruh file GGUF di `models/`, jalankan `node start.js`, langsung dapat API (OpenAI + Anthropic), Swagger, health check, dan UI uji coba.

## Cara pakai

Butuh Node.js 20+. Tidak perlu `npm install`. Di Linux butuh `unzip` untuk engine gambar/video.

1. Download file `.gguf`.
2. Taruh di folder `models/`.
3. Isi `MODEL_CHOOSER=nama-file.gguf` di `.env` (dibuat otomatis dari `.env.example`; boleh kosong kalau modelnya cuma satu).
4. Jalankan `node start.js`.

Saat pertama jalan, engine ([llama.cpp](https://github.com/ggml-org/llama.cpp) atau [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp)) di-download otomatis ke `bin/`.

| URL | Isi |
| --- | --- |
| `http://localhost:8080/` | UI uji coba |
| `http://localhost:8080/docs` | Swagger UI (asset dari unpkg, butuh internet) |
| `http://localhost:8080/health` | 200 kalau siap, 503 kalau masih loading |
| `http://localhost:8080/v1` | Base URL API |

## Jenis model

Tipe dideteksi otomatis dari metadata GGUF (bisa dipaksa lewat `MODEL_TYPE`).

| Kebutuhan | Endpoint | Catatan |
| --- | --- | --- |
| Text / chat | `/v1/chat/completions`, `/v1/completions`, `/v1/responses`, `/v1/messages` | |
| Embedding | `/v1/embeddings` | |
| Rerank | `/v1/rerank` | |
| Vision / OCR | `/v1/chat/completions`, `/v1/ocr` | butuh file `mmproj` di `models/` |
| Audio (input) | `/v1/chat/completions`, `/v1/audio/transcriptions` | model audio + `mmproj` |
| Text to speech | `/v1/audio/speech` | model TTS yang didukung llama.cpp + `mmproj` |
| Video (input) | `/v1/chat/completions` | model video + `mmproj`, butuh `ffmpeg` |
| Buat gambar | `/v1/images/generations`, `/sdapi/v1/txt2img` | |
| Buat video | `/sdcpp/v1/vid_gen` | async, cek `/sdcpp/v1/jobs/{id}` |

"Semua model" artinya semua yang didukung dua engine di atas. Arsitektur yang belum mereka dukung tidak akan jalan.

Model gambar/video yang komponennya terpisah (FLUX, Wan, dll.) perlu file VAE dan text encoder; taruh di `models/` lalu isi `SD_VAE`, `SD_CLIP_L`, `SD_T5XXL`, `SD_LLM` di `.env`.

## Contoh

OpenAI:

```bash
curl http://localhost:8080/v1/chat/completions -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"Halo"}]}'
```

Anthropic:

```bash
curl http://localhost:8080/v1/messages -H "Content-Type: application/json" -d '{"model":"local","max_tokens":128,"messages":[{"role":"user","content":"Halo"}]}'
```

Dari code, pakai SDK resmi dengan base URL `http://localhost:8080/v1` (OpenAI) atau `http://localhost:8080` (Anthropic). API key bebas kalau `API_KEY` kosong.

## Akses dari jaringan

Default hanya `127.0.0.1`. Untuk membuka ke jaringan set `HOST=0.0.0.0` dan `API_KEY`.

## Test

```bash
npm test
```
