'use strict';
// Biblioteca de Conhecimento Visual V1. Classifica o pedido (sem chamar o modelo) e escolhe no máximo 10 princípios.
// Os require() são estáticos de propósito: assim o empacotador da Vercel inclui os JSON na função.
const SETS = [
  require('./knowledge/principios/comum.json'), require('./knowledge/principios/logo.json'), require('./knowledge/principios/post.json'),
  require('./knowledge/principios/story.json'), require('./knowledge/principios/banner.json'), require('./knowledge/principios/flyer.json'),
  require('./knowledge/principios/cartao.json'), require('./knowledge/principios/cardapio.json'), require('./knowledge/principios/embalagem.json'),
  require('./knowledge/principios/apresentacao.json')
];
const SEGMENTS = require('./knowledge/segmentos.json').segmentos;
const DIRECTIONS = require('./knowledge/direcoes.json').direcoes;
const BY_CATEGORY = Object.fromEntries(SETS.map(function (set) { return [set.categoria, set.principios]; }));
const MAX_PRINCIPLES = 10;

function normalized(value) { return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

const SPECIAL_CATEGORIES = [
  ['cartao', /\bcart(ao|oes) de visitas?\b/], ['cardapio', /\b(cardapios?|menus? (de|do|da) (restaurante|lanchonete|bar|cafe|pizzaria|comidas?))\b|\bcardapio\b/],
  ['embalagem', /\b(embalagem|embalagens|rotulos?)\b/], ['apresentacao', /\b(apresentac(ao|oes)|slides?|pitch deck)\b/],
  ['flyer', /\b(flyers?|panfletos?|folhetos?)\b/]
];
const SEGMENT_WORDS = {
  alimentacao: /\b(pizza\w*|restaurante\w*|lanchonete\w*|hamburgu\w*|padaria\w*|confeitaria\w*|doceria\w*|doces|bolos?|cafe\w*|sorvet\w*|acai|comida\w*|marmita\w*|delivery|bar|cervej\w*|sushi|churrasc\w*)\b/,
  beleza_estetica: /\b(beleza|estetica|salao|cabel\w*|barbearia|manicure|unhas|maquiagem|spa|cosmetic\w*|sobrancelha\w*)\b/,
  saude: /\b(clinica|saude|medic\w*|dentista|odonto\w*|fisioterap\w*|psicolog\w*|nutric\w*|farmacia|terapia)\b/,
  tecnologia: /\b(tecnologia|software|aplicativo|app|startup|saas|inteligencia artificial|programacao|informatica)\b/,
  moda_varejo: /\b(moda|roupas?|boutique|calcados?|acessorios|varejo|joias?|bijuteria\w*)\b/,
  construcao_servicos: /\b(construcao|construtora|reforma\w*|pedreiro|eletricista|encanador|pintor|marcenaria|serralheria|limpeza|manutencao)\b/,
  educacao: /\b(escola\w*|curso\w*|aulas?|faculdade|ensino|professor\w*|educacao|creche)\b/,
  automotivo: /\b(oficina|mecanic\w*|auto\w*centro|automotiv\w*|carros?|motos?|pneus?|lava ?jato|concessionaria)\b/,
  pet: /\b(pet|pets|petshop|pet shop|veterinari\w*|cachorro\w*|gatos?|banho e tosa)\b/,
  profissionais_liberais: /\b(advoga\w*|advocacia|contabil\w*|contador\w*|consultoria|arquitet\w*|imobiliaria|corretor\w*)\b/
};
const DIRECTION_WORDS = [
  ['minimalista', /\b(minimalista|minimalismo|clean|simples)\b/], ['elegante', /\b(elegante|luxo|luxuos\w*|sofisticad\w*|premium|art ?deco)\b/],
  ['editorial', /\b(editorial|revista)\b/], ['artesanal', /\b(artesanal|rustic\w*|vintage|retro|cordel|xilogravura|caseir\w*)\b/],
  ['popular', /\b(popular|promocao|oferta|liquidacao)\b/], ['energico', /\b(energic\w*|esportiv\w*|vibrante|dinamic\w*)\b/],
  ['industrial', /\b(industrial|robust\w*)\b/], ['humano', /\b(acolhedor\w*|humano|infantil|amigavel)\b/],
  ['tecnico', /\b(tecnic\w*|futurista|tecnologic\w*)\b/]
];
const TAG_WORDS = {
  hierarquia: /\b(promocao|oferta|preco|destaque|titulo)\b/, contraste: /\b(contraste|escuro|claro)\b/, legibilidade: /\b(legivel|legibilidade|ler|impress\w*)\b/,
  cores: /\b(cor|cores|paleta|azul|verde|vermelho|amarelo|roxo|preto|dourado)\b/, tipografia: /\b(fonte|fontes|tipografia|letra\w*)\b/,
  publico: /\b(cliente\w*|publico|familia|criancas|jovens|promocao|oferta)\b/, identidade: /\b(marca|identidade|logo\w*)\b/,
  composicao: /\b(layout|composicao|organiz\w*)\b/, generico: /\b(diferente|original|unico|criativ\w*)\b/
};
const DEFAULT_TAGS = { logo: ['identidade', 'generico'], post: ['hierarquia', 'publico'], story: ['hierarquia', 'composicao'], banner: ['hierarquia', 'contraste'] };

function lastMatch(texts, find) {
  for (let i = texts.length - 1; i >= 0; i--) { const found = find(texts[i]); if (found) return found; }
  return null;
}

function classify(messages, format) {
  const texts = messages.filter(function (m) { return m.role === 'user'; }).map(function (m) { return normalized(m.content); });
  const latest = texts[texts.length - 1] || '';
  const special = lastMatch(texts, function (text) { const hit = SPECIAL_CATEGORIES.find(function (c) { return c[1].test(text); }); return hit && hit[0]; });
  const category = special || (BY_CATEGORY[format] ? format : null);
  const segment = lastMatch(texts, function (text) { return Object.keys(SEGMENT_WORDS).find(function (key) { return SEGMENT_WORDS[key].test(text); }); });
  let direction = lastMatch(texts, function (text) { const hit = DIRECTION_WORDS.find(function (d) { return d[1].test(text); }); return hit && hit[0]; });
  const segmentData = SEGMENTS.find(function (s) { return s.id === segment; });
  if (!direction && segmentData) direction = segmentData.direcoes_sugeridas[0];
  const tags = new Set(DEFAULT_TAGS[category] || DEFAULT_TAGS[format] || ['hierarquia']);
  Object.keys(TAG_WORDS).forEach(function (tag) { if (TAG_WORDS[tag].test(latest)) tags.add(tag); });
  return { category, segment: segment || null, direction: direction || null, tags: Array.from(tags), format };
}

function score(principle, tags) { return principle.tags.filter(function (t) { return tags.includes(t); }).length; }

function select(classification) {
  const tags = classification.tags;
  const own = BY_CATEGORY[classification.category] || [];
  const common = BY_CATEGORY.comum;
  let chosen = own.filter(function (p) { return p.prioridade === 1; });
  // Peça especial desenhada em um formato do gerador (ex.: panfleto em story): mantém a regra principal do formato.
  if (classification.category !== classification.format && BY_CATEGORY[classification.format]) chosen.push(BY_CATEGORY[classification.format][0]);
  chosen = chosen.concat(own.filter(function (p) { return p.prioridade === 2 && score(p, tags); })
    .sort(function (a, b) { return score(b, tags) - score(a, tags); }).slice(0, 2));
  const direction = common.find(function (p) { return p.id === 'comum-09'; });
  const extra = common.filter(function (p) { return p !== direction && score(p, tags); })
    .sort(function (a, b) { return a.prioridade - b.prioridade || score(b, tags) - score(a, tags); }).slice(0, 2);
  return chosen.slice(0, MAX_PRINCIPLES - 1).concat(direction, extra).slice(0, MAX_PRINCIPLES);
}

function guidanceFor(messages, format) {
  const classification = classify(messages, format);
  const principles = select(classification);
  const segment = SEGMENTS.find(function (s) { return s.id === classification.segment; });
  const direction = DIRECTIONS.find(function (d) { return d.id === classification.direction; });
  const payload = {
    principios: principles.map(function (p) { return { nome: p.nome, como_aplicar: p.como_aplicar, evitar: p.erros_a_evitar }; }),
    segmento: segment, direcao: direction
  };
  const text = [
    'PLANEJAMENTO VISUAL (antes de escrever os elementos): defina em silêncio o que é lido primeiro, segundo e terceiro, a direção visual e um recurso de assinatura; só então componha.',
    'Use as orientações abaixo. O pedido e a marca do cliente prevalecem sobre elas. Não cite a biblioteca, não copie os exemplos e não invente dados.',
    'Restrições do canvas continuam valendo: apenas os elementos, cores e fontes permitidos; sem fotos.',
    JSON.stringify(payload)
  ].join('\n');
  return { text, classification, ids: principles.map(function (p) { return p.id; }) };
}

module.exports = { guidanceFor, classify, select, normalized, MAX_PRINCIPLES };
