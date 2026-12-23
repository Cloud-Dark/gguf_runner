'use strict';

const obj = (example) => ({ required: true, content: { 'application/json': { schema: { type: 'object' }, example } } });
const form = (properties) => ({ required: true, content: { 'multipart/form-data': { schema: { type: 'object', properties } } } });
const op = (tag, summary, requestBody) => ({ tags: [tag], summary, ...(requestBody && { requestBody }), responses: { 200: { description: 'OK' } } });

const chat = [{ role: 'user', content: 'Halo!' }];

const PATHS = {
  llm: {
    '/v1/chat/completions': { post: op('OpenAI', 'Chat (teks, gambar, audio, video)', obj({ messages: chat, max_tokens: 256, stream: false })) },
    '/v1/completions': { post: op('OpenAI', 'Text completion', obj({ prompt: 'Ibu kota Indonesia adalah', max_tokens: 32 })) },
    '/v1/responses': { post: op('OpenAI', 'Responses API', obj({ input: 'Halo!' })) },
    '/v1/messages': { post: op('Anthropic', 'Messages API', obj({ model: 'local', max_tokens: 256, messages: chat })) },
    '/v1/messages/count_tokens': { post: op('Anthropic', 'Hitung token', obj({ model: 'local', messages: chat })) },
    '/v1/ocr': { post: op('Tambahan', 'OCR (butuh model vision)', obj({ image: 'data:image/png;base64,...' })) },
    '/v1/audio/transcriptions': { post: op('Audio', 'Speech to text (butuh model audio)', form({ file: { type: 'string', format: 'binary' } })) },
    '/v1/audio/speech': { post: op('Audio', 'Text to speech (butuh model TTS)', obj({ input: 'Halo dunia' })) },
  },
  embed: {
    '/v1/embeddings': { post: op('OpenAI', 'Embedding', obj({ input: ['halo', 'apa kabar'] })) },
  },
  rerank: {
    '/v1/rerank': { post: op('Rerank', 'Urutkan dokumen', obj({ query: 'apa itu GGUF?', documents: ['format file model', 'resep nasi goreng'] })) },
  },
  image: {
    '/v1/images/generations': { post: op('OpenAI', 'Buat gambar', obj({ prompt: 'kucing oranye pakai helm', size: '512x512' })) },
    '/v1/images/edits': { post: op('OpenAI', 'Edit gambar', form({ prompt: { type: 'string' }, 'image[]': { type: 'string', format: 'binary' } })) },
    '/sdapi/v1/txt2img': { post: op('SD WebUI', 'txt2img', obj({ prompt: 'gunung saat pagi', steps: 20, width: 512, height: 512 })) },
  },
  video: {
    '/sdcpp/v1/vid_gen': { post: op('Video', 'Buat video (async)', obj({ prompt: 'ombak di pantai', width: 480, height: 272, video_frames: 17, fps: 16 })) },
    '/sdcpp/v1/jobs/{id}': { get: { ...op('Video', 'Status job'), parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] } },
  },
};

function buildSpec(type, secured) {
  return {
    openapi: '3.0.3',
    info: { title: `gguf_runner (${type})`, version: '1.0.0' },
    ...(secured && { security: [{ bearer: [] }] }),
    components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } } },
    paths: {
      '/health': { get: { ...op('Sistem', 'Status server'), security: [] } },
      '/v1/models': { get: op('OpenAI', 'Daftar model') },
      ...PATHS[type],
    },
  };
}

const docsHtml = `<!doctype html><meta charset="utf-8"><title>gguf_runner API</title>
<link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css">
<div id="ui">Memuat Swagger UI (butuh internet). Spec mentah: <a href="/openapi.json">/openapi.json</a></div>
<script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({url:'/openapi.json',dom_id:'#ui'})</script>`;

module.exports = { buildSpec, docsHtml };
