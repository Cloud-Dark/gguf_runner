<h1 align="center">gguf_runner</h1>

<p align="center">Taruh file GGUF di <code>models/</code>, jalankan <code>node start.js</code>, langsung dapat API, Swagger, health check, dan UI.</p>

<p align="center">
  <img alt="Node 20+" src="https://img.shields.io/badge/node-%E2%89%A520-339933">
  <img alt="node-llama-cpp" src="https://img.shields.io/badge/engine-node--llama--cpp-blue">
  <img alt="API OpenAI dan Anthropic" src="https://img.shields.io/badge/API-OpenAI%20%7C%20Anthropic-8b5cf6">
</p>

<p align="center"><img src="docs/assets/startup.svg" alt="Animasi proses startup" width="720"></p>

## Demo

UI bawaan: chat streaming (model Qwen2.5 0.5B, CPU).

<p align="center"><img src="docs/assets/demo.gif" alt="Demo UI gguf_runner" width="700"></p>

## Fitur

- **Cepat disiapkan:** engine datang dari `npm install` (binary prebuilt), tidak perlu download atau compile terpisah
- **Dua format API:** kompatibel OpenAI dan Anthropic
- **Jenis model:** chat/completion, embedding, rerank
- **Sequence otomatis:** beberapa request chat diproses bersamaan, sisanya antre
- **Siap dipakai:** `/health`, Swagger di `/docs`, UI uji coba di `/`
- **Aman secara default:** hanya `127.0.0.1`; buka ke jaringan wajib pakai API key

> **Batasan:** node-llama-cpp tidak mendukung gambar, audio, video, OCR, TTS, maupun generate gambar. Versi 1 yang memakai llama.cpp + stable-diffusion.cpp ada di commit `5feee56`.

## Mulai cepat

1. Install [Node.js](https://nodejs.org) 20 atau lebih baru.
2. Clone repo:

```bash
git clone https://github.com/Cloud-Dark/gguf_runner.git
cd gguf_runner
npm install
```

3. Download model `.gguf`, taruh di `models/`. Contoh model kecil untuk coba-coba (±670 MB):

```bash
curl -L -o models/qwen2.5-0.5b-instruct-q8_0.gguf https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q8_0.gguf
```

4. Jalankan:

```bash
node start.js
```

5. Buka <http://localhost:8080>.

Kalau ada lebih dari satu model, pilih lewat `.env` (dibuat otomatis saat pertama jalan):

```ini
MODEL_CHOOSER=qwen2.5-0.5b-instruct-q8_0.gguf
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
| [Instalasi](docs/instalasi.md) | Persyaratan, GPU |
| [Konfigurasi](docs/konfigurasi.md) | Semua variabel `.env` |
| [Model](docs/model.md) | Jenis model dan deteksi |
| [API](docs/api.md) | Endpoint dan contoh code |
| [Troubleshooting](docs/troubleshooting.md) | Error yang umum |
| [Arsitektur](docs/arsitektur.md) | Struktur code dan cara kontribusi |

## Status pengujian

Diuji di Linux x64 CPU.

| Sudah diuji | Belum diuji |
| --- | --- |
| Chat OpenAI dan Anthropic (SDK resmi, streaming), completion, embedding, rerank, 5 request bersamaan, UI, Swagger | GPU, Windows, macOS, model reasoning |

## Kredit

Inference dikerjakan oleh [node-llama-cpp](https://github.com/withcatai/node-llama-cpp) di atas [llama.cpp](https://github.com/ggml-org/llama.cpp). Lisensi masing-masing model mengikuti pembuatnya.
