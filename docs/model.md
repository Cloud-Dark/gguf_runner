# Model

[← Kembali](../README.md)

Satu proses menjalankan **satu model**. Untuk beberapa model, jalankan beberapa proses dengan `PORT` berbeda.

| Tipe | Ciri yang dideteksi dari metadata GGUF |
| --- | --- |
| `rerank` | pooling `rank`, atau nama mengandung `rerank` |
| `embed` | pooling embedding, arsitektur bert, atau nama mengandung `embed` |
| `llm` | selain di atas |

Kalau salah tebak, isi `MODEL_TYPE`.

## Tidak didukung

Gambar/audio/video sebagai input, OCR, TTS, dan generate gambar/video. File `mmproj` diabaikan; model vision tetap bisa dipakai untuk chat teks.

Arsitektur yang belum didukung versi llama.cpp di dalam `node-llama-cpp` tidak akan jalan.

## Model terpecah

Untuk `nama-00001-of-00003.gguf`, taruh semua bagian, pilih bagian `00001`.
