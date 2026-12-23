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
| POST | `/v1/chat/completions`, `/v1/completions` | llm |
| POST | `/v1/messages`, `/v1/messages/count_tokens` | llm |
| POST | `/v1/embeddings` | embed |
| POST | `/v1/rerank` | rerank |

Request POST wajib `Content-Type: application/json`.

Parameter yang dipakai: `messages`, `system` (Anthropic), `prompt`, `max_tokens`, `max_completion_tokens`, `temperature`, `top_p`, `top_k`, `seed`, `stop`, `stop_sequences`, `stream`, `stream_options.include_usage`. Parameter lain diabaikan.

Ditolak dengan error 400: tool/function calling, `response_format` selain teks, `n` > 1, dan content selain teks.

## Health

```bash
curl http://localhost:8080/health
```

```json
{"status":"ready","model":"qwen2.5-0.5b-instruct-q8_0.gguf","type":"llm","arch":"qwen2","sequences":2,"context_size":4096,"uptime_seconds":1}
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

## Embedding

```bash
curl http://localhost:8080/v1/embeddings -H "Content-Type: application/json" -d '{"input":["halo","apa kabar"]}'
```

## Rerank

```bash
curl http://localhost:8080/v1/rerank -H "Content-Type: application/json" -d '{"query":"apa itu GGUF?","documents":["GGUF adalah format file model","resep nasi goreng"]}'
```
