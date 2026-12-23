'use strict';

const obj = (example) => ({ required: true, content: { 'application/json': { schema: { type: 'object' }, example } } });
const op = (tag, summary, requestBody) => ({ tags: [tag], summary, ...(requestBody && { requestBody }), responses: { 200: { description: 'OK' } } });

const chat = [{ role: 'user', content: 'Halo!' }];

const PATHS = {
  llm: {
    '/v1/chat/completions': { post: op('OpenAI', 'Chat', obj({ messages: chat, max_tokens: 256, stream: false })) },
    '/v1/completions': { post: op('OpenAI', 'Text completion', obj({ prompt: 'Ibu kota Indonesia adalah', max_tokens: 32 })) },
    '/v1/messages': { post: op('Anthropic', 'Messages API', obj({ model: 'local', max_tokens: 256, messages: chat })) },
    '/v1/messages/count_tokens': { post: op('Anthropic', 'Hitung token', obj({ model: 'local', messages: chat })) },
  },
  embed: {
    '/v1/embeddings': { post: op('OpenAI', 'Embedding', obj({ input: ['halo', 'apa kabar'] })) },
  },
  rerank: {
    '/v1/rerank': { post: op('Rerank', 'Urutkan dokumen', obj({ query: 'apa itu GGUF?', documents: ['format file model', 'resep nasi goreng'] })) },
  },
};

function buildSpec(type, secured) {
  return {
    openapi: '3.0.3',
    info: { title: `gguf_runner (${type})`, version: '2.0.0' },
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
