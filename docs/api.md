# API

[← Kembali](../README.md)

Base URL `http://localhost:8080`. Daftar interaktif ada di `/docs` (isinya menyesuaikan tipe model).

<img src="assets/swagger.png" alt="Swagger UI" width="700">

## Autentikasi

Kalau `API_KEY` diisi, kirim `Authorization: Bearer <key>` atau `x-api-key: <key>`. `/`, `/docs`, `/openapi.json`, dan `/health` tetap terbuka.

## Endpoint

| Method | Path | Tipe model |
| --- | --- | --- |
| GET | `/health`, `/v1/models` | semua |
| POST | `/v1/chat/completions`, `/v1/completions`, `/v1/responses` | llm |
| POST | `/v1/messages`, `/v1/messages/count_tokens` | llm |
| POST | `/v1/ocr` | llm + mmproj |
| POST | `/v1/audio/transcriptions`, `/v1/audio/speech` | llm audio/TTS + mmproj |
| POST | `/v1/embeddings` | embed |
| POST | `/v1/rerank` | rerank |
| POST | `/v1/images/generations`, `/v1/images/edits`, `/sdapi/v1/txt2img` | image |
| POST | `/sdcpp/v1/vid_gen` | video |
| GET | `/sdcpp/v1/jobs/{id}` | video |

Path lain diteruskan apa adanya ke engine.

## Health

```bash
curl http://localhost:8080/health
```

```json
{"status":"ready","model":"SmolVLM-256M-Instruct-Q8_0.gguf","type":"llm","arch":"llama","mmproj":"mmproj-SmolVLM-256M-Instruct-Q8_0.gguf","uptime_seconds":5}
```

HTTP 200 kalau siap, 503 kalau masih `loading`.

## Chat

```bash
curl http://localhost:8080/v1/chat/completions -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"Halo"}],"max_tokens":128,"stream":true}'
```

### Python (SDK OpenAI)

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8080/v1", api_key="local")
res = client.chat.completions.create(model="local", max_tokens=128, messages=[{"role": "user", "content": "Halo"}])
print(res.choices[0].message.content)
```

### Python (SDK Anthropic)

```python
from anthropic import Anthropic

client = Anthropic(base_url="http://localhost:8080", api_key="local")
res = client.messages.create(model="local", max_tokens=128, messages=[{"role": "user", "content": "Halo"}])
print(res.content[0].text)
```

### JavaScript (tanpa library)

```js
const res = await fetch('http://localhost:8080/v1/chat/completions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ messages: [{ role: 'user', content: 'Halo' }], max_tokens: 128 }),
});
console.log((await res.json()).choices[0].message.content);
```

## OCR

`image` boleh data URL, URL http(s), atau base64 polos. Opsional: `prompt`, `max_tokens`.

```js
const fs = require('node:fs');

fetch('http://localhost:8080/v1/ocr', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ image: fs.readFileSync('nota.png').toString('base64') }),
}).then((r) => r.json()).then((r) => console.log(r.text));
```

## Embedding

```bash
curl http://localhost:8080/v1/embeddings -H "Content-Type: application/json" -d '{"input":["halo","apa kabar"]}'
```

## Rerank

```bash
curl http://localhost:8080/v1/rerank -H "Content-Type: application/json" -d '{"query":"apa itu GGUF?","documents":["GGUF adalah format file model","resep nasi goreng"]}'
```

## Gambar

```bash
curl http://localhost:8080/v1/images/generations -H "Content-Type: application/json" -d '{"prompt":"a red apple on a table","size":"384x384"}'
```

Hasil ada di `data[0].b64_json` (PNG base64). Parameter lanjutan bisa disisipkan di prompt:

```text
a red apple <sd_cpp_extra_args>{"sample_params":{"sample_steps":12}}</sd_cpp_extra_args>
```

## Video

```bash
curl http://localhost:8080/sdcpp/v1/vid_gen -H "Content-Type: application/json" -d '{"prompt":"ombak di pantai","width":480,"height":272,"video_frames":17,"fps":16,"output_format":"webm"}'
```

Jawabannya berisi `id`. Cek `/sdcpp/v1/jobs/{id}` sampai `status` jadi `completed`.

## Referensi lengkap

Parameter tiap endpoint mengikuti engine: [llama-server](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md) dan [sd-server](https://github.com/leejet/stable-diffusion.cpp/blob/master/examples/server/api.md).
