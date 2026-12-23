# Konfigurasi

[← Kembali](../README.md)

File `.env` dibuat otomatis dari `.env.example`. Environment variable asli **menang** atas isi `.env`:

```bash
PORT=9000 MODEL_CHOOSER=model.gguf node start.js
```

Komentar di akhir baris diawali spasi lalu `#`. Perubahan butuh restart.

## Umum

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `MODEL_CHOOSER` | kosong | Nama file di `models/` atau path lengkap. Boleh kosong kalau cuma ada satu model |
| `MODEL_TYPE` | `auto` | `auto`, `llm`, `embed`, `rerank`, `image`, `video` |
| `HOST` | `127.0.0.1` | `0.0.0.0` untuk akses jaringan (wajib `API_KEY`) |
| `PORT` | `8080` | Port API dan UI |
| `API_KEY` | kosong | Dikirim sebagai `Authorization: Bearer` atau `x-api-key` |

## LLM, embedding, rerank

| Variabel | Keterangan |
| --- | --- |
| `MMPROJ` | File proyektor vision/audio/TTS. Kosong = dicari otomatis |
| `CTX_SIZE` | Panjang context. Kosong = ikut model |
| `PARALLEL` | Jumlah slot request bersamaan; sisanya antre |
| `GPU_LAYERS` | Jumlah layer di GPU. Kosong = auto |
| `LLAMA_EXTRA_ARGS` | Argumen tambahan untuk `llama-server`, mis. `--threads 8` |

## Gambar dan video

Isi dengan nama file di `models/`.

| Variabel | Flag `sd-server` |
| --- | --- |
| `SD_VAE` | `--vae` |
| `SD_CLIP_L` | `--clip_l` |
| `SD_CLIP_G` | `--clip_g` |
| `SD_T5XXL` | `--t5xxl` |
| `SD_LLM` | `--llm` |
| `SD_EXTRA_ARGS` | argumen tambahan |

## Engine

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `ENGINE_VARIANT` | `cpu` | Lihat [Instalasi](instalasi.md#gpu) |
| `LLAMA_SERVER_PATH` | kosong | Path `llama-server` sendiri |
| `SD_SERVER_PATH` | kosong | Path `sd-server` sendiri |
