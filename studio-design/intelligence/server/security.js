'use strict';
// Proteções básicas: Host (anti DNS-rebinding), Origin (CORS restrito), limites de taxa e redação de segredos.
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function hostnameOf(hostHeader) {
  const h = String(hostHeader || '').toLowerCase();
  if (h.startsWith('[')) return h.slice(0, h.indexOf(']') + 1);
  return h.split(':')[0];
}

function isHostAllowed(hostHeader, cfg) {
  const name = hostnameOf(hostHeader);
  return LOCAL_HOSTS.has(name) || cfg.allowedHosts.indexOf(name) !== -1;
}

function isOriginAllowed(origin, cfg) {
  if (!origin) return true; // chamadas sem Origin (curl, testes) vêm do próprio computador
  if (cfg.allowedOrigins.indexOf(origin) !== -1) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/.test(origin);
}

// Limite por minuto (janela deslizante simples, processo único).
function createRateLimiter(perMinute, now) {
  now = now || Date.now;
  let hits = [];
  return function allow() {
    const t = now();
    hits = hits.filter(function (x) { return t - x < 60000; });
    if (hits.length >= perMinute) return false;
    hits.push(t);
    return true;
  };
}

// Remove de um texto qualquer valor que pareça chave/segredo conhecido.
function redact(text, secrets) {
  let out = String(text == null ? '' : text);
  (secrets || []).forEach(function (s) { if (s && s.length >= 6) out = out.split(s).join('[chave oculta]'); });
  out = out.replace(/(sk|gsk|AIza|sk-or-v1)[-_A-Za-z0-9]{16,}/g, '[chave oculta]');
  out = out.replace(/Bearer\s+[A-Za-z0-9._-]{12,}/g, 'Bearer [oculto]');
  return out;
}

module.exports = { isHostAllowed, isOriginAllowed, createRateLimiter, redact, hostnameOf };
