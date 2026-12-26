'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { start, api } = require('./helpers');

test('health e status no modo padrão (simulado, sem chave)', async function () {
  const s = await start();
  try {
    assert.equal((await api(s, 'GET', '/api/v1/health')).json.ok, true);
    const st = (await api(s, 'GET', '/api/v1/status')).json;
    assert.equal(st.active.id, 'mock'); assert.equal(st.simulated, true);
    assert.equal(st.providers.length, 4);
    assert.ok(st.providers.some(function (provider) { return provider.id === 'gemini' && provider.configured === false; }));
    assert.ok(st.capabilities.some(function (c) { return c.id === 'image-generation' && c.available === false; }));
  } finally { await s.close(); }
});

test('chat simulado grava histórico e continua a conversa', async function () {
  const s = await start();
  try {
    const a = await api(s, 'POST', '/api/v1/chat', { message: 'Que cores usar?' });
    assert.equal(a.status, 200); assert.equal(a.json.reply.simulated, true);
    const id = a.json.conversationId;
    const b = await api(s, 'POST', '/api/v1/chat', { message: 'E a fonte?', conversationId: id });
    assert.equal(b.json.conversationId, id);
    const conv = (await api(s, 'GET', '/api/v1/conversations/' + id)).json;
    assert.equal(conv.messages.length, 4);
    assert.equal((await api(s, 'GET', '/api/v1/conversations')).json.conversations.length, 1);
    assert.equal((await api(s, 'DELETE', '/api/v1/conversations/' + id)).status, 200);
    assert.equal((await api(s, 'GET', '/api/v1/conversations/' + id)).status, 404);
  } finally { await s.close(); }
});

test('validação de entrada', async function () {
  const s = await start();
  try {
    assert.equal((await api(s, 'POST', '/api/v1/chat', { message: '   ' })).status, 400);
    assert.equal((await api(s, 'POST', '/api/v1/chat', { message: 'x'.repeat(4001) })).status, 400);
    assert.equal((await api(s, 'POST', '/api/v1/chat', { message: 5 })).status, 400);
    assert.equal((await api(s, 'POST', '/api/v1/chat', { message: 'oi', conversationId: '../../etc/passwd' })).status, 404);
    assert.equal((await api(s, 'GET', '/api/v1/conversations/..%2F..%2Fx')).status, 400);
    assert.equal((await api(s, 'PUT', '/api/v1/settings', { provider: 'inexistente' })).status, 400);
    const bad = await fetch(s.base + '/api/v1/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{quebrado' });
    assert.equal(bad.status, 400);
    const noType = await fetch(s.base + '/api/v1/chat', { method: 'POST', body: '{}' });
    assert.equal(noType.status, 415);
    const big = await fetch(s.base + '/api/v1/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'a'.repeat(70000) }) }).catch(function () { return { status: 413 }; });
    assert.equal(big.status, 413);
    assert.equal((await api(s, 'GET', '/api/v1/nao-existe')).status, 404);
  } finally { await s.close(); }
});

test('troca de provedor persiste e é refletida no status', async function () {
  const s = await start();
  try {
    const r = await api(s, 'PUT', '/api/v1/settings', { provider: 'ollama' });
    assert.equal(r.json.active.id, 'ollama');
    assert.equal((await api(s, 'GET', '/api/v1/status')).json.active.id, 'ollama');
  } finally { await s.close(); }
});

test('limite por minuto local', async function () {
  const s = await start({ SI_RATE_LIMIT_PER_MINUTE: '3' });
  try {
    for (let i = 0; i < 3; i++) assert.equal((await api(s, 'POST', '/api/v1/chat', { message: 'Que cores usar?' })).status, 200);
    const r = await api(s, 'POST', '/api/v1/chat', { message: 'oi' });
    assert.equal(r.status, 429); assert.equal(r.json.error.code, 'rate_limited_local');
  } finally { await s.close(); }
});
