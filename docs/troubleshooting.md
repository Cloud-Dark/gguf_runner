# Troubleshooting

[← Kembali](../README.md)

| Pesan / gejala | Solusi |
| --- | --- |
| `Belum ada model` | Taruh file `.gguf` di `models/` |
| `Ada beberapa model` | Isi `MODEL_CHOOSER` |
| `itu file mmproj` | Pilih model utamanya, bukan mmproj |
| `file GGUF terpotong` | Download ulang |
| `bukan file GGUF` | Yang ter-download mungkin halaman HTML; pakai URL `/resolve/main/` |
| `HOST=... membuka API ke jaringan` | Isi `API_KEY`. Kalau `HOST` tidak kamu set, cek apakah shell kamu sudah punya environment variable `HOST` |
| `EADDRINUSE` | Ganti `PORT` |
| Download engine gagal | Download manual dari halaman Releases engine, isi `LLAMA_SERVER_PATH` / `SD_SERVER_PATH` |
| `engine mati` | Lihat log di atasnya: biasanya RAM kurang, mmproj tidak cocok, atau arsitektur belum didukung |
| HTTP 401 | API key salah atau tidak dikirim |
| HTTP 503 | Model masih loading |
| `OCR butuh model vision + file mmproj` | Tambahkan file mmproj |
| Swagger kosong | `/docs` mengambil asset dari unpkg.com, butuh internet. Spec tetap ada di `/openapi.json` |
| Lambat / kehabisan memori | Pakai quantisasi lebih kecil, kecilkan `CTX_SIZE`, atau pakai GPU |
