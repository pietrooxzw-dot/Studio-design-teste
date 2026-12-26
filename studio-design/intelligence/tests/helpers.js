'use strict';
const http = require('node:http');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { loadConfig } = require('../server/config');
const { createApp } = require('../server/app');

async function start(env) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'si-test-'));
  const cfg = loadConfig(Object.assign({ SI_PORT: '0', SI_DATA_DIR: dir }, env || {}));
  const app = createApp(cfg);
  await new Promise(function (r) { app.server.listen(0, '127.0.0.1', r); });
  const port = app.server.address().port;
  return { cfg, app, port, dir, base: 'http://127.0.0.1:' + port, close: function () { return new Promise(function (r) { app.server.close(r); }); } };
}
async function api(s, method, url, body, headers) {
  const res = await fetch(s.base + url, { method, headers: Object.assign(body !== undefined ? { 'content-type': 'application/json' } : {}, headers || {}), body: body !== undefined ? JSON.stringify(body) : undefined });
  let json = null; try { json = await res.json(); } catch (e) { /* sem corpo */ }
  return { status: res.status, json, headers: res.headers };
}
// Servidor FALSO que imita a API de um provedor (SIMULADO: nenhum serviço real, nenhum custo).
function fakeProvider(handler) {
  const seen = [];
  const srv = http.createServer(function (req, res) {
    let b = ''; req.on('data', function (c) { b += c; });
    req.on('end', function () { seen.push({ url: req.url, auth: req.headers.authorization, body: b ? JSON.parse(b) : null }); handler(req, res, seen[seen.length - 1]); });
  });
  return new Promise(function (r) { srv.listen(0, '127.0.0.1', function () { r({ srv, seen, url: 'http://127.0.0.1:' + srv.address().port, close: function () { return new Promise(function (x) { srv.close(x); }); } }); }); });
}
module.exports = { start, api, fakeProvider };
