# Troubleshooting

[← Kembali](../README.md)

| Pesan / gejala | Solusi |
| --- | --- |
| `Belum ada model` | Taruh file `.gguf` di `models/` |
| `Ada beberapa model` | Isi `MODEL_CHOOSER` |
| `file GGUF terpotong` | Download ulang |
| `bukan file GGUF` | Yang ter-download mungkin halaman HTML; pakai URL `/resolve/main/` |
| `HOST=... membuka API ke jaringan` | Isi `API_KEY`. Kalau `HOST` tidak kamu set, cek apakah shell kamu sudah punya environment variable `HOST` |
| `EADDRINUSE` | Ganti `PORT` |
| `Dependency belum ada` | Jalankan `npm install` |
| `model gambar/video` | Tidak didukung node-llama-cpp |
| Error saat load model | Biasanya RAM kurang atau arsitektur belum didukung |
| Warning `Jinja template ... sanity test` | Template bawaan model tidak bisa dipakai; diganti template lain otomatis. Kalau jawaban aneh, coba model lain |
| HTTP 401 | API key salah atau tidak dikirim |
| HTTP 415 | Kirim header `Content-Type: application/json` |
| HTTP 503 | Model masih loading |
| Swagger kosong | `/docs` mengambil asset dari unpkg.com, butuh internet. Spec tetap ada di `/openapi.json` |
| Lambat / kehabisan memori | Pakai quantisasi lebih kecil, kecilkan `PARALLEL` / `CTX_SIZE`, atau pakai GPU |
