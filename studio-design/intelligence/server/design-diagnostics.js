'use strict';
// Explica nos LOGS por que o validador recusou uma composição. Não altera nem substitui o validador:
// usa o próprio renderArt como juiz, testando uma parte por vez. Nunca registra valores, textos ou o briefing.
const { renderArt } = require('./design-art');

const MINIMAL = {
  rect: { x: 0, y: 0, width: 1, height: 1 }, circle: { cx: 1, cy: 1, r: 1 }, ellipse: { cx: 1, cy: 1, rx: 1, ry: 1 },
  line: { x1: 0, y1: 0, x2: 1, y2: 1 }, path: { d: 'M0 0L1 1' }, polygon: { points: '0,0 1,0 1,1' }, text: { x: 1, y: 10, text: 'a', fontSize: 10 }
};
// Só nomes desta lista vão para o log; qualquer outra chave vinda do modelo aparece como "outro".
const NAMES = new Set(('type x y width height rx ry cx cy r x1 y1 x2 y2 d points text fontSize fontWeight fontFamily textAnchor fill stroke strokeWidth opacity ' +
  'letterSpacing wordSpacing lineHeight transform rotate fontStyle textTransform textDecoration dominantBaseline alignmentBaseline baseline ' +
  'fillOpacity strokeOpacity strokeLinecap strokeLinejoin strokeDasharray filter gradient shadow mask clipPath style class id href ' +
  'letter-spacing font-size font-weight font-family text-anchor stroke-width fill-opacity content color radius').split(' '));
const MAX_PROBLEMS = 6;

function valueKind(value) {
  if (value === null) return 'nulo';
  if (Array.isArray(value)) return 'lista';
  if (typeof value === 'string') return /^\s*-?\d+(\.\d+)?(px|%)?\s*$/.test(value) ? 'numero_entre_aspas' : 'texto';
  return { number: 'numero', boolean: 'booleano', object: 'objeto' }[typeof value] || 'outro';
}

function diagnoseDesign(design, kind) {
  const base = { inScope: true, message: 'm', title: 't', background: '#fff', elements: [{ type: 'rect', ...MINIMAL.rect }] };
  const passes = function (change) { try { renderArt({ ...base, ...change }, kind); return true; } catch (_) { return false; } };
  const problems = [];
  let total = 0;
  const seen = new Set();
  const add = function (problem) {
    total += 1;
    const id = JSON.stringify(problem);
    if (!seen.has(id) && problems.length < MAX_PROBLEMS) { seen.add(id); problems.push(problem); }
  };

  if (Object.keys(design).some(function (key) { return !Object.hasOwn(base, key); })) add({ regra: 'campo_extra_na_raiz' });
  for (const [key, regra] of [['title', 'titulo'], ['message', 'mensagem'], ['background', 'fundo']]) {
    if (!passes({ [key]: design[key] })) add({ regra, valor: valueKind(design[key]) });
  }
  const elements = design.elements;
  if (!Array.isArray(elements) || elements.length < 1 || elements.length > 60) {
    add({ regra: 'quantidade_de_elementos', quantidade: Array.isArray(elements) ? elements.length : 0 });
    return { problemas: problems, total };
  }
  elements.forEach(function (encoded) {
    if (passes({ elements: [encoded] })) return;
    let element = encoded;
    if (typeof encoded === 'string') {
      try { element = JSON.parse(encoded); } catch (_) { return add({ regra: 'elemento_nao_e_json' }); }
    }
    if (!element || typeof element !== 'object' || Array.isArray(element)) return add({ regra: 'elemento_nao_e_objeto' });
    const type = typeof element.type === 'string' && Object.hasOwn(MINIMAL, element.type) ? element.type : null;
    if (!type) return add({ regra: element.type === undefined ? 'elemento_sem_type' : 'forma_nao_permitida' });
    const before = total;
    const minimal = { type, ...MINIMAL[type] };
    Object.keys(MINIMAL[type]).forEach(function (key) {
      if (element[key] === undefined) add({ regra: 'atributo_obrigatorio_ausente', forma: type, atributo: key });
    });
    Object.keys(element).forEach(function (key) {
      if (key === 'type' || passes({ elements: [{ ...minimal, [key]: element[key] }] })) return;
      add({ regra: 'atributo_recusado', forma: type, atributo: NAMES.has(key) ? key : 'outro', valor: valueKind(element[key]) });
    });
    if (total === before) add({ regra: 'elemento_recusado', forma: type });
  });
  if (!total) add({ regra: 'tamanho_total_do_svg_ou_desconhecida' });
  return { problemas: problems, total };
}

module.exports = { diagnoseDesign };
