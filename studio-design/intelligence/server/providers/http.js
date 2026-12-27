'use strict';
// Utilitário de requisição JSON com timeout, usado pelos provedores. Traduz falhas em ApiError seguro.
const { ApiError } = require('../errors');
const { redact, scrub } = require('../security');

async function requestJson(url, opts, ctx) {
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, ctx.timeoutMs);
  try {
    const res = await fetch(url, Object.assign({}, opts, { signal: controller.signal }));
    let body = null;
    const text = await res.text();
    try { body = text ? JSON.parse(text) : null; } catch (e) { body = null; }
    if (!res.ok) throw mapStatus(res.status, body, ctx);
    return body;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err && err.name === 'AbortError') throw new ApiError(504, 'timeout', 'O modelo demorou demais para responder. Tente novamente.');
    throw new ApiError(502, 'unreachable', 'Não foi possível falar com o provedor de IA (' + ctx.label + '). Verifique se ele está ligado e o endereço está correto.');
  } finally { clearTimeout(timer); }
}

// Só identificadores no formato ENUM do Google (ex.: PERMISSION_DENIED) podem sair para a tela.
function enumOnly(value) { return typeof value === 'string' && /^[A-Z][A-Z_]{2,59}$/.test(value) ? value : undefined; }

// Dados de diagnóstico, já sem a chave. Ficam no erro para o log do servidor; a mensagem original NÃO vai para o navegador.
function diagnosticOf(status, body, ctx) {
  const error = body && body.error;
  const raw = error && typeof error === 'object' ? error.message : error;
  const details = error && Array.isArray(error.details) ? error.details : [];
  const reason = details.map(function (item) { return item && enumOnly(item.reason); }).filter(Boolean)[0];
  return {
    httpStatus: status,
    providerStatus: enumOnly(error && error.status),
    reason: reason,
    providerMessage: typeof raw === 'string' ? scrub(raw, ctx.secrets).slice(0, 600) : ''
  };
}

function mapStatus(status, body, ctx) {
  const error = classify(status, body, ctx);
  if (status === 401 || status === 403 || status === 404) error.diagnostic = diagnosticOf(status, body, ctx);
  return error;
}

function classify(status, body, ctx) {
  if (status === 401 || status === 403) return new ApiError(502, 'auth', 'O provedor recusou a chave de acesso (' + ctx.label + '). Confira a chave no arquivo .env.');
  if (status === 404) return new ApiError(502, 'not_found', 'Modelo ou endereço não encontrado no provedor (' + ctx.label + '). Confira o nome do modelo.');
  if (status === 429) return new ApiError(429, 'rate_limited', 'O limite gratuito do provedor foi atingido. Aguarde um pouco e tente de novo.');
  if (status === 402) return new ApiError(502, 'payment_required', 'O provedor pediu pagamento para esta chamada. Nada foi cobrado; escolha um modelo gratuito.');
  const detail = body && body.error && (body.error.message || body.error) ? redact(typeof (body.error.message || body.error) === 'string' ? (body.error.message || body.error) : '', ctx.secrets).slice(0, 160) : '';
  const safeDetail = detail.replace(/(?:AIza[0-9A-Za-z_-]{20,}|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, '[redigido]');
  const upstream = new ApiError(502, 'upstream', 'O provedor respondeu com erro HTTP ' + status + (safeDetail ? ': ' + safeDetail : '.'));
  upstream.httpStatus = status; // usado apenas internamente (ex.: decidir o plano B de schema)
  return upstream;
}

module.exports = { requestJson, mapStatus };
