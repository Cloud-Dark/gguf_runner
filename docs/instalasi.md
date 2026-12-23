# Instalasi

[← Kembali](../README.md)

## Persyaratan

- Node.js 20+
- `tar` (bawaan Windows 10+, macOS, Linux); Linux juga butuh `unzip` untuk engine gambar/video
- RAM kira-kira seukuran file model ditambah ruang untuk context
- Internet saat pertama kali (download engine)

## Engine

Urutan pencarian engine:

1. `LLAMA_SERVER_PATH` / `SD_SERVER_PATH` di `.env`
2. Folder `bin/<engine>-<variant>/`
3. `PATH` sistem
4. Download dari GitHub Releases ke `bin/`

Kalau kena batas rate API GitHub, set environment variable `GITHUB_TOKEN`.

## GPU

Atur `ENGINE_VARIANT` di `.env`:

| Nilai | Untuk |
| --- | --- |
| `cpu` | default |
| `vulkan` | GPU NVIDIA/AMD/Intel |
| `cuda` | NVIDIA |
| `rocm` | AMD |

macOS memakai build resmi (Metal di Apple Silicon), variant diabaikan. Ketersediaan variant tergantung isi release tiap engine; kalau tidak ada, pakai `vulkan` atau build sendiri.

Engine yang ada di `PATH` dipakai apa adanya, apa pun variant-nya.

## Build sendiri

```bash
git clone --depth 1 https://github.com/ggml-org/llama.cpp
```

```bash
cmake -S llama.cpp -B llama.cpp/build -DCMAKE_BUILD_TYPE=Release && cmake --build llama.cpp/build -j4 --target llama-server
```

```bash
git clone --depth 1 --recurse-submodules --shallow-submodules https://github.com/leejet/stable-diffusion.cpp
```

```bash
cmake -S stable-diffusion.cpp -B stable-diffusion.cpp/build -DCMAKE_BUILD_TYPE=Release && cmake --build stable-diffusion.cpp/build -j4
```

Lalu isi path `llama.cpp/build/bin/llama-server` dan `stable-diffusion.cpp/build/bin/sd-server` di `.env`.

## Update engine

Hapus folder `bin/`, jalankan lagi `node start.js`.
