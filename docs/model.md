# Model

[← Kembali](../README.md)

Satu proses menjalankan **satu model**. Untuk beberapa model sekaligus, jalankan beberapa proses dengan `PORT` berbeda.

## Deteksi otomatis

Metadata header GGUF dibaca untuk menentukan tipe:

| Tipe | Ciri | Engine |
| --- | --- | --- |
| `image` | arsitektur diffusion (flux, sd*, qwen_image, dll.) atau tanpa metadata arsitektur | `sd-server` |
| `video` | arsitektur wan, hyvid, ltx, cosmos; atau tanpa metadata dan nama mengandung wan/video/ltx | `sd-server` |
| `rerank` | pooling `rank`, atau nama mengandung `rerank` | `llama-server` |
| `embed` | pooling embedding, arsitektur bert, atau nama mengandung `embed` | `llama-server` |
| `llm` | selain di atas | `llama-server` |

Kalau salah tebak, isi `MODEL_TYPE`.

"Semua model" berarti semua yang didukung kedua engine. Arsitektur yang belum mereka dukung tidak akan jalan.

## Vision, OCR, audio, TTS

Model ini butuh dua file: model utama dan `mmproj`. Taruh keduanya di `models/`:

```bash
curl -L -o models/mmproj-SmolVLM-256M-Instruct-Q8_0.gguf https://huggingface.co/ggml-org/SmolVLM-256M-Instruct-GGUF/resolve/main/mmproj-SmolVLM-256M-Instruct-Q8_0.gguf
```

`mmproj` dipasangkan otomatis kalau semua kata di namanya (di luar label quantisasi) ada di nama model. Kalau tidak cocok, isi `MMPROJ`. Cek hasilnya di `/health`.

Model kecil seperti SmolVLM 256M cocok untuk coba-coba, bukan untuk OCR serius.

Input video butuh `ffmpeg` terpasang.

## Gambar

Checkpoint lengkap (mis. SD 1.5) cukup satu file:

```bash
curl -L -o models/sd15-q4.gguf https://huggingface.co/second-state/stable-diffusion-v1-5-GGUF/resolve/main/stable-diffusion-v1-5-pruned-emaonly-Q4_0.gguf
```

Contoh hasil (SD 1.5 Q4, 384×384, 12 step, CPU 4 core, ±1,5 menit), prompt `a red apple on a table`:

<img src="assets/contoh-gambar.png" alt="Contoh gambar apel" width="256">

Model yang komponennya terpisah (FLUX, Qwen-Image, dll.) butuh file tambahan:

```ini
MODEL_CHOOSER=flux1-schnell-q4_0.gguf
SD_VAE=ae.safetensors
SD_CLIP_L=clip_l.safetensors
SD_T5XXL=t5xxl_fp16.safetensors
```

Daftar file per model ada di [dokumentasi stable-diffusion.cpp](https://github.com/leejet/stable-diffusion.cpp/tree/master/docs).

## Video

Prinsipnya sama: model diffusion video (mis. Wan) ditambah VAE dan text encoder.

## Model terpecah

Untuk `nama-00001-of-00003.gguf`, taruh semua bagian, pilih bagian `00001`.
