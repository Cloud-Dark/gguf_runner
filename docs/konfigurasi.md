# Konfigurasi

[← Kembali](../README.md)

File `.env` dibuat otomatis dari `.env.example`. Environment variable asli **menang** atas isi `.env`:

```bash
PORT=9000 MODEL_CHOOSER=model.gguf node start.js
```

Komentar di akhir baris diawali spasi lalu `#`. Perubahan butuh restart.

| Variabel | Default | Keterangan |
| --- | --- | --- |
| `MODEL_CHOOSER` | kosong | Nama file di `models/` atau path lengkap. Boleh kosong kalau cuma ada satu model |
| `MODEL_TYPE` | `auto` | `auto`, `llm`, `embed`, `rerank` |
| `HOST` | `127.0.0.1` | `0.0.0.0` untuk akses jaringan (wajib `API_KEY`) |
| `PORT` | `8080` | Port API dan UI |
| `API_KEY` | kosong | Dikirim sebagai `Authorization: Bearer` atau `x-api-key` |
| `PARALLEL` | `2` | Jumlah sequence (request chat bersamaan) |
| `CTX_SIZE` | otomatis, maks. 4096 | Context per sequence |
| `MAX_TOKENS` | `1024` | Batas jawaban kalau request tidak mengisi `max_tokens` |
| `GPU` | `auto` | Lihat [Instalasi](instalasi.md#gpu) |
| `GPU_LAYERS` | auto | Jumlah layer di GPU |

Menaikkan `PARALLEL` atau `CTX_SIZE` menambah pemakaian memori.

Variabel versi 1 (`MMPROJ`, `SD_*`, `ENGINE_VARIANT`, `*_SERVER_PATH`, `*_EXTRA_ARGS`) tidak dipakai lagi.
