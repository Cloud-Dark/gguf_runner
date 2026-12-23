<h1 align="center">gguf_runner</h1>

<p align="center">Taruh file GGUF di <code>models/</code>, jalankan <code>node start.js</code>, langsung dapat API, Swagger, health check, dan UI.</p>

<p align="center">
  <img alt="Node 20+" src="https://img.shields.io/badge/node-%E2%89%A520-339933">
  <img alt="Tanpa dependency npm" src="https://img.shields.io/badge/npm%20deps-0-blue">
  <img alt="API OpenAI dan Anthropic" src="https://img.shields.io/badge/API-OpenAI%20%7C%20Anthropic-8b5cf6">
</p>

<p align="center"><img src="docs/assets/startup.svg" alt="Animasi proses startup" width="720"></p>

## Demo

UI bawaan: chat streaming, lalu baca gambar (model SmolVLM 256M, CPU).

<p align="center"><img src="docs/assets/demo.gif" alt="Demo UI gguf_runner" width="700"></p>

## Fitur

- **Satu perintah:** engine di-download otomatis, model dideteksi otomatis, tanpa `npm install`
- **Dua format API:** kompatibel OpenAI dan Anthropic
- **Banyak jenis model:** teks, embedding, rerank, vision/OCR, audio, TTS, gambar, video
- **Siap dipakai:** `/health`, Swagger di `/docs`, UI uji coba di `/`
- **Aman secara default:** hanya `127.0.0.1`; buka ke jaringan wajib pakai API key

## Mulai cepat

1. Install [Node.js](https://nodejs.org) 20 atau lebih baru.
2. Clone repo:

```bash
git clone https://github.com/Cloud-Dark/gguf_runner.git
cd gguf_runner
```

3. Download model `.gguf`, taruh di `models/`. Contoh model kecil untuk coba-coba (±170 MB):

```bash
curl -L -o models/SmolVLM-256M-Instruct-Q8_0.gguf https://huggingface.co/ggml-org/SmolVLM-256M-Instruct-GGUF/resolve/main/SmolVLM-256M-Instruct-Q8_0.gguf
```

4. Jalankan:

```bash
node start.js
```

5. Buka <http://localhost:8080>.

Kalau ada lebih dari satu model, pilih lewat `.env` (dibuat otomatis saat pertama jalan):

```ini
MODEL_CHOOSER=SmolVLM-256M-Instruct-Q8_0.gguf
```

## Pakai dari code

```bash
curl http://localhost:8080/v1/chat/completions -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"Halo"}]}'
```

Contoh Python, JavaScript, dan semua endpoint ada di [docs/api.md](docs/api.md).

## Cara kerja

<p align="center"><img src="docs/assets/arsitektur.svg" alt="Animasi alur request" width="860"></p>

## Dokumentasi

| Dokumen | Isi |
| --- | --- |
| [Instalasi](docs/instalasi.md) | Persyaratan, engine otomatis/manual, GPU |
| [Konfigurasi](docs/konfigurasi.md) | Semua variabel `.env` |
| [Model](docs/model.md) | Jenis model, deteksi, mmproj, gambar dan video |
| [API](docs/api.md) | Endpoint dan contoh code |
| [Troubleshooting](docs/troubleshooting.md) | Error yang umum |
| [Arsitektur](docs/arsitektur.md) | Struktur code dan cara kontribusi |

## Status pengujian

Diuji di Linux CPU dengan engine hasil build dari source.

| Sudah diuji | Belum diuji |
| --- | --- |
| Chat (OpenAI, Anthropic, Responses), OCR, embedding, rerank, gambar SD 1.5, UI, Swagger | Download engine otomatis, video, audio, TTS, GPU, Windows, macOS |

## Kredit

Inference dikerjakan oleh [llama.cpp](https://github.com/ggml-org/llama.cpp) dan [stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp). Lisensi masing-masing model mengikuti pembuatnya.
