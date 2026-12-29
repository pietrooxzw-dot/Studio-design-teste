'use strict';
// Geração de imagens com FLUX.1 [schnell] (Apache-2.0) no Cloudflare Workers AI. Só no servidor.
// Desligada por padrão: exige SI_IMAGES=on, CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN.
// Sem fallback para outro serviço: se falhar, a composição segue sem imagem.
const MODEL = '@cf/black-forest-labs/flux-1-schnell';
const LIMITS = Object.freeze({ promptChars: 2048, steps: 4, timeoutMs: 20000, bytes: 2 * 1024 * 1024, perMinute: 4, perDay: 50 });
const NO_TEXT = ' No text, no letters, no numbers, no logos, no watermark.';

function createImageGenerator(settings, options) {
  options = options || {};
  const fetchImpl = options.fetch || function (url, opts) { return fetch(url, opts); };
  const now = options.now || Date.now;
  const limits = Object.assign({}, LIMITS, { perDay: settings.dailyLimit || LIMITS.perDay }, options.limits);
  let hits = [];
  const enabled = Boolean(settings.enabled && /^[0-9a-f]{32}$/i.test(settings.accountId) && settings.apiToken);
  // Contador por instância (proteção extra). O teto real é a cota diária da conta no plano Workers Free.
  function allow() {
    const t = now();
    hits = hits.filter(function (x) { return t - x < 86400000; });
    if (hits.length >= limits.perDay || hits.filter(function (x) { return t - x < 60000; }).length >= limits.perMinute) return false;
    hits.push(t); return true;
  }
  async function generate(prompt, timeoutMs) {
    if (!enabled) return { ok: false, reason: 'desligado' };
    if (!allow()) return { ok: false, reason: 'limite_local' };
    const text = String(prompt).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, limits.promptChars - NO_TEXT.length) + NO_TEXT;
    try {
      const response = await fetchImpl('https://api.cloudflare.com/client/v4/accounts/' + settings.accountId + '/ai/run/' + MODEL, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(Math.min(limits.timeoutMs, timeoutMs || limits.timeoutMs)),
        headers: { authorization: 'Bearer ' + settings.apiToken, 'content-type': 'application/json' },
        body: JSON.stringify({ prompt: text, steps: limits.steps })
      });
      if (!response.ok) return { ok: false, reason: 'HTTP ' + response.status };
      const body = await response.json();
      const data = body && body.result && body.result.image;
      if (typeof data !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(data) || data.length > limits.bytes * 4 / 3) return { ok: false, reason: 'resposta_invalida' };
      const head = Buffer.from(data.slice(0, 16), 'base64');
      const mime = head[0] === 0xff && head[1] === 0xd8 ? 'image/jpeg' : (head.subarray(0, 4).toString('hex') === '89504e47' ? 'image/png' : null);
      if (!mime) return { ok: false, reason: 'formato_invalido' };
      return { ok: true, dataUrl: 'data:' + mime + ';base64,' + data };
    } catch (error) {
      return { ok: false, reason: error && (error.name === 'TimeoutError' || error.name === 'AbortError') ? 'tempo' : 'rede_ou_resposta' };
    }
  }
  return { enabled, model: MODEL, generate };
}

module.exports = { createImageGenerator, MODEL, LIMITS };
