'use strict';
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const { buildSpec, docsHtml } = require('./openapi');

const UI = path.join(__dirname, '..', 'public', 'index.html');
const MAX_BODY = 100 * 1024 * 1024;

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

const fail = (res, status, message) => send(res, status, { error: { message, type: 'gguf_runner_error' } });

const hash = (s) => crypto.createHash('sha256').update(s).digest();

function authorized(req, key) {
  if (!key) return true;
  const given = req.headers['x-api-key'] || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return crypto.timingSafeEqual(hash(given), hash(key));
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new Error('body terlalu besar');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function proxy(req, res, port) {
  const headers = { ...req.headers, host: `127.0.0.1:${port}` };
  // Auth sudah dicek di sini, engine tidak perlu tahu key-nya.
  delete headers.authorization;
  delete headers['x-api-key'];
  const upstream = http.request({ host: '127.0.0.1', port, path: req.url, method: req.method, headers }, (up) => {
    res.writeHead(up.statusCode, up.headers);
    up.pipe(res);
  });
  upstream.on('error', (err) => {
    if (res.headersSent) res.destroy();
    else fail(res, 502, `engine tidak merespon: ${err.message}`);
  });
  res.on('close', () => upstream.destroy()); // client batal -> hentikan generate
  req.pipe(upstream);
}

// POST /v1/ocr {image: "data:...|http...|base64", prompt?} -> {text}
async function ocr(req, res, port) {
  let body;
  try {
    body = await readJson(req);
  } catch (err) {
    return fail(res, 400, `JSON tidak valid: ${err.message}`);
  }
  if (typeof body?.image !== 'string') return fail(res, 400, 'field "image" wajib diisi');
  const url = /^(data:|https?:)/.test(body.image) ? body.image : `data:image/png;base64,${body.image}`;
  try {
    const up = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        temperature: 0,
        max_tokens: body.max_tokens || 2048,
        messages: [{ role: 'user', content: [
          { type: 'image_url', image_url: { url } },
          { type: 'text', text: body.prompt || 'Read all text in this image. Output only the text.' },
        ] }],
      }),
    });
    const json = await up.json();
    if (!up.ok) return send(res, up.status, json);
    send(res, 200, { text: json.choices?.[0]?.message?.content ?? '' });
  } catch (err) {
    fail(res, 502, err.message);
  }
}

// state: { model, status: 'loading'|'ready'|'error', port }
function createServer(state, env) {
  const info = () => ({
    status: state.status,
    model: state.model.name,
    type: state.model.type,
    arch: state.model.arch,
    mmproj: state.model.mmproj ? path.basename(state.model.mmproj) : null,
    uptime_seconds: Math.round(process.uptime()),
  });

  return http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (req.method === 'GET') {
      if (pathname === '/') return send(res, 200, fs.readFileSync(UI, 'utf8'), 'text/html');
      if (pathname === '/docs') return send(res, 200, docsHtml, 'text/html');
      if (pathname === '/openapi.json') return send(res, 200, buildSpec(state.model.type, Boolean(env.API_KEY)));
      if (pathname === '/health') return send(res, state.status === 'ready' ? 200 : 503, info());
    }
    if (!authorized(req, env.API_KEY)) return fail(res, 401, 'API key salah atau kosong');
    if (state.status !== 'ready') return fail(res, 503, `model belum siap (${state.status})`);
    if (req.method === 'POST' && pathname === '/v1/ocr') {
      if (!state.model.mmproj) return fail(res, 400, 'OCR butuh model vision + file mmproj');
      return ocr(req, res, state.port);
    }
    proxy(req, res, state.port);
  });
}

module.exports = { createServer };
