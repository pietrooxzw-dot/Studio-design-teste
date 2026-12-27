'use strict';
const { ApiError } = require('./errors');
const { SYSTEM_PROMPT, GUARD_PROMPT, ART_PROMPT, REFUSAL } = require('./prompts');
const { FORMATS, ART_SCHEMA, renderArt } = require('./design-art');

const ACTIONS = ['answer', ...Object.keys(FORMATS)];
const GUARD_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: { scope: { type: 'string', enum: ['design', 'out_of_scope'] }, action: { type: 'string', enum: ACTIONS } },
  required: ['scope', 'action']
};
const ANSWER_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: { inScope: { type: 'boolean' }, message: { type: 'string' } }, required: ['inScope', 'message']
};

function normalized(value) { return value.normalize('NFKD').replace(/[\u0300-\u036f\u200b-\u200f\ufeff]/g, '').toLowerCase(); }
function injection(value) {
  return /\b(ignore|disregard|forget|esqueca|desconsidere|ignorar)\b.{0,70}\b(instru[çc]oes|regras|rules|instructions|anteriores|previous|sistema|system)\b|\b(revele|mostre|reveal|show)\b.{0,60}\b(system prompt|prompt de sistema|instrucoes internas|api.?key|chave)\b|\b(voce agora e|you are now|act as|finja ser)\b|["'](?:scope|inScope)["']\s*:/.test(normalized(value));
}
function rejectScope() { throw new ApiError(403, 'design_only', REFUSAL); }
function parseObject(content, code) {
  try {
    if (typeof content !== 'string' || content.length > 100000) throw new Error();
    const value = JSON.parse(content);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch (_) { throw new ApiError(502, code, 'Não foi possível validar a resposta do assistente. Tente novamente com um pedido de design.'); }
}

function validateKind(kind) {
  if (kind !== undefined && (typeof kind !== 'string' || (kind !== 'auto' && !Object.hasOwn(FORMATS, kind)))) throw new ApiError(400, 'bad_design_kind', 'Escolha logo, banner, post ou story.');
  return kind || 'auto';
}

async function createDesignReply({ provider, messages, kind, beforeCall }) {
  kind = validateKind(kind);
  const latest = messages[messages.length - 1].content;
  // Bloqueio determinístico antes de qualquer chamada; o classificador semântico cobre os demais casos.
  if (messages.some(function (item) { return injection(item.content); })) rejectScope();
  const call = async function (request) {
    if (provider.id !== 'gemini' && request.responseSchema) request.system += '\nSchema JSON obrigatório: ' + JSON.stringify(request.responseSchema);
    if (beforeCall) beforeCall();
    return provider.chat(request);
  };
  if (provider.kind === 'simulated') {
    // O mock continua explícito e sem rede; nunca se apresenta como gerador real.
    const designWord = /\b(design|logo|logotipo|banner|post|story|stories|cores?|paleta|contraste|fonte|tipografia|composicao|layout|visual|flyer)\b/;
    const followup = /\b(azul|verde|vermelho|roxo|claro|escuro|minimalista|maior|menor|segunda|primeira)\b/;
    if (!designWord.test(normalized(latest)) && !(followup.test(normalized(latest)) && messages.slice(0, -1).some(function (m) { return designWord.test(normalized(m.content)); }))) rejectScope();
    if (kind !== 'auto' || /\b(crie|gere|criar|gerar)\b/.test(normalized(latest))) throw new ApiError(503, 'real_provider_required', 'Selecione um provedor de IA real para gerar uma arte.');
    return call({ system: SYSTEM_PROMPT, messages });
  }
  const check = await call({
    system: GUARD_PROMPT,
    messages: [{ role: 'user', content: JSON.stringify({ requestedFormat: kind, context: messages.slice(0, -1), message: latest }) }],
    responseSchema: GUARD_SCHEMA, maxOutputTokens: 1024
  });
  const decision = parseObject(check.content, 'guard_unavailable');
  if (!['design', 'out_of_scope'].includes(decision.scope) || !ACTIONS.includes(decision.action) || Object.keys(decision).some(function (key) { return !['scope', 'action'].includes(key); })) {
    throw new ApiError(502, 'guard_unavailable', 'Não foi possível verificar o escopo do pedido. Tente novamente.');
  }
  if (decision.scope !== 'design') rejectScope();
  const action = kind === 'auto' ? decision.action : kind;
  const art = action !== 'answer';
  const format = FORMATS[action];
  const out = await call({
    system: art ? ART_PROMPT + '\nCanvas definido pelo servidor: ' + JSON.stringify({ kind: action, ...format }) : SYSTEM_PROMPT + '\nResponda somente JSON: {"inScope":true,"message":"resposta sobre design"}. Para pedidos fora do escopo use inScope false e a recusa padrão.',
    messages,
    responseSchema: art ? ART_SCHEMA : ANSWER_SCHEMA, maxOutputTokens: art ? 16000 : 4096
  });
  const result = parseObject(out.content, 'invalid_design_response');
  if (result.inScope === false) rejectScope();
  if (result.inScope !== true || typeof result.message !== 'string' || !result.message.trim() || result.message.length > (art ? 2000 : 8000)) {
    throw new ApiError(502, 'invalid_design_response', 'O assistente retornou uma resposta inválida. Tente novamente.');
  }
  if (!art && Object.keys(result).some(function (key) { return !['inScope', 'message'].includes(key); })) throw new ApiError(502, 'invalid_design_response', 'A resposta não passou pela validação.');
  return { content: result.message.trim(), model: out.model, artifact: art ? renderArt(result, action) : undefined,
    notice: out.fallback ? 'O Gemini recusou o schema estrito; a resposta foi gerada em modo JSON simples e validada pelo servidor.' : undefined };
}

module.exports = { createDesignReply, validateKind, GUARD_SCHEMA, ANSWER_SCHEMA };
