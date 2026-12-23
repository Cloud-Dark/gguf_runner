'use strict';
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const crypto = require('node:crypto');
const { ROUTES, HttpError } = require('./api');
const { buildSpec, docsHtml } = require('./openapi');

const UI = path.join(__dirname, '..', 'public', 'index.html');
const MAX_BODY = 10 * 1024 * 1024;

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': `${type}; charset=utf-8` });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

const errorBody = (message) => ({ type: 'error', error: { message, type: 'gguf_runner_error' } });
const fail = (res, status, message) => send(res, status, errorBody(message));

const hash = (s) => crypto.createHash('sha256').update(s).digest();

function authorized(req, key) {
  if (!key) return true;
  const given = req.headers['x-api-key'] || (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return crypto.timingSafeEqual(hash(given), hash(key));
}

async function readJson(req) {
  // Wajib application/json supaya halaman web lain tidak bisa POST diam-diam ke server lokal.
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) throw new HttpError(415, 'Content-Type harus application/json');
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > MAX_BODY) throw new HttpError(413, 'body terlalu besar');
    chunks.push(c);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'JSON tidak valid');
  }
  if (!body || typeof body !== 'object') throw new HttpError(400, 'body harus objek JSON');
  return body;
}

// state: { model, status: 'loading'|'ready', engine }
function createServer(state, env) {
  const info = () => ({
    status: state.status,
    model: state.model.name,
    type: state.model.type,
    arch: state.model.arch,
    ...(state.engine?.sequences && { sequences: state.engine.sequences, context_size: state.engine.contextSize }),
    uptime_seconds: Math.round(process.uptime()),
  });

  async function handle(req, res) {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (req.method === 'GET') {
      if (pathname === '/') return send(res, 200, fs.readFileSync(UI, 'utf8'), 'text/html');
      if (pathname === '/docs') return send(res, 200, docsHtml, 'text/html');
      if (pathname === '/openapi.json') return send(res, 200, buildSpec(state.model.type, Boolean(env.API_KEY)));
      if (pathname === '/health') return send(res, state.status === 'ready' ? 200 : 503, info());
    }
    if (!authorized(req, env.API_KEY)) return fail(res, 401, 'API key salah atau kosong');
    if (state.status !== 'ready') return fail(res, 503, `model belum siap (${state.status})`);
    if (req.method === 'GET' && pathname === '/v1/models') {
      return send(res, 200, { object: 'list', data: [{ id: state.model.name, object: 'model', owned_by: 'local' }] });
    }
    const route = req.method === 'POST' && ROUTES[pathname];
    if (!route) return fail(res, 404, 'endpoint tidak ada');
    const [type, handler] = route;
    if (type !== state.model.type) return fail(res, 400, `${pathname} butuh model ${type}, yang jalan ${state.model.type}`);

    const body = await readJson(req);
    const abort = new AbortController();
    res.on('close', () => abort.abort()); // client batal -> hentikan generate
    const result = await handler({ engine: state.engine, model: state.model.name, body, res, signal: abort.signal });
    if (result) send(res, 200, result);
  }

  return http.createServer((req, res) => {
    handle(req, res).catch((err) => {
      if (res.destroyed) return;
      if (!err.status) console.error(`[gguf_runner] ${err.stack || err}`);
      if (!res.headersSent) return fail(res, err.status || 500, err.message);
      res.end(`event: error\ndata: ${JSON.stringify(errorBody(err.message))}\n\n`);
    });
  });
}

module.exports = { createServer };
