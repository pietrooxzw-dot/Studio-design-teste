'use strict';
// Armazenamento local em arquivos JSON (pasta data/, ignorada pelo Git): configurações, histórico e contador diário.
// Nenhuma chave é guardada aqui.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_CONVERSATIONS = 100;
const MAX_MESSAGES = 200;

function createStore(dataDir) {
  fs.mkdirSync(dataDir, { recursive: true });
  function file(name) { return path.join(dataDir, name); }
  function read(name, fallback) {
    try { return JSON.parse(fs.readFileSync(file(name), 'utf8')); } catch (e) { return fallback; }
  }
  function write(name, data) {
    const tmp = file(name + '.tmp');
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, file(name));
  }
  function today() { return new Date().toISOString().slice(0, 10); }

  return {
    getSettings() { return read('settings.json', {}); },
    saveSettings(s) { write('settings.json', s); },

    isValidId(id) { return ID_RE.test(String(id || '')); },
    listConversations() {
      const db = read('history.json', { conversations: {} });
      return Object.keys(db.conversations).map(function (id) {
        const c = db.conversations[id];
        return { id: c.id, title: c.title, createdAt: c.createdAt, updatedAt: c.updatedAt, messages: c.messages.length };
      }).sort(function (a, b) { return b.updatedAt.localeCompare(a.updatedAt); });
    },
    getConversation(id) {
      const db = read('history.json', { conversations: {} });
      return db.conversations[id] || null;
    },
    appendMessages(id, msgs) {
      const db = read('history.json', { conversations: {} });
      const now = new Date().toISOString();
      let c = id && db.conversations[id];
      if (!c) {
        id = crypto.randomUUID();
        c = db.conversations[id] = { id: id, title: String(msgs[0].content).slice(0, 60), createdAt: now, updatedAt: now, messages: [] };
      }
      msgs.forEach(function (m) { c.messages.push(Object.assign({ at: now }, m)); });
      if (c.messages.length > MAX_MESSAGES) c.messages = c.messages.slice(-MAX_MESSAGES);
      c.updatedAt = now;
      const ids = Object.keys(db.conversations);
      if (ids.length > MAX_CONVERSATIONS) {
        ids.sort(function (a, b) { return db.conversations[a].updatedAt.localeCompare(db.conversations[b].updatedAt); })
          .slice(0, ids.length - MAX_CONVERSATIONS).forEach(function (old) { delete db.conversations[old]; });
      }
      write('history.json', db);
      return c;
    },
    deleteConversation(id) {
      const db = read('history.json', { conversations: {} });
      if (!db.conversations[id]) return false;
      delete db.conversations[id];
      write('history.json', db);
      return true;
    },
    clearHistory() { write('history.json', { conversations: {} }); },

    // Contador diário de chamadas a provedores REMOTOS (protege a cota gratuita).
    getUsageToday() { const u = read('usage.json', {}); return u.date === today() ? u.remote || 0 : 0; },
    addRemoteUse() {
      const u = read('usage.json', {});
      const n = (u.date === today() ? u.remote || 0 : 0) + 1;
      write('usage.json', { date: today(), remote: n });
      return n;
    }
  };
}

module.exports = { createStore };
