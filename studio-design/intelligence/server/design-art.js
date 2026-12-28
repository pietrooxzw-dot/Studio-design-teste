'use strict';
const { ApiError } = require('./errors');

const FORMATS = Object.freeze({
  logo: { label: 'Logo', width: 1024, height: 1024 },
  banner: { label: 'Banner', width: 1920, height: 640 },
  post: { label: 'Post', width: 1080, height: 1080 },
  story: { label: 'Story', width: 1080, height: 1920 }
});
const COMMON = ['fill', 'stroke', 'strokeWidth', 'opacity'];
const FIELDS = {
  rect: ['x', 'y', 'width', 'height', 'rx'],
  circle: ['cx', 'cy', 'r'],
  ellipse: ['cx', 'cy', 'rx', 'ry'],
  line: ['x1', 'y1', 'x2', 'y2'],
  path: ['d'], polygon: ['points'],
  text: ['x', 'y', 'text', 'fontSize', 'fontWeight', 'fontFamily', 'textAnchor']
};
const REQUIRED = {
  rect: ['x', 'y', 'width', 'height'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'],
  line: ['x1', 'y1', 'x2', 'y2'], path: ['d'], polygon: ['points'], text: ['x', 'y', 'text', 'fontSize']
};
const stringProperties = {
  fill: { type: 'string' }, stroke: { type: 'string' },
  d: { type: 'string' }, points: { type: 'string' }, text: { type: 'string' },
  fontFamily: { type: 'string', enum: ['sans-serif', 'serif', 'monospace'] },
  textAnchor: { type: 'string', enum: ['start', 'middle', 'end'] }
};
const properties = { type: { type: 'string', enum: Object.keys(FIELDS) }, ...stringProperties };
Object.values(FIELDS).flat().concat(COMMON).forEach(function (key) {
  if (!properties[key]) properties[key] = { type: 'number' };
});

const ART_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: {
    inScope: { type: 'boolean' }, message: { type: 'string' }, title: { type: 'string' },
    background: { type: 'string', description: '#RGB, #RRGGBB ou none' },
    // Gemini's constrained decoder rejects a large union of optional fields.
    // Keep each item a string containing one JSON shape; validate it below.
    elements: { type: 'array', items: { type: 'string' } }
  }, required: ['inScope', 'message', 'title', 'background', 'elements']
};

function invalid() { throw new ApiError(502, 'invalid_design', 'A composição retornada não é válida. Tente detalhar o briefing e gerar novamente.'); }
function xml(value) {
  return String(value).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]; });
}
function isObject(value) { return value !== null && typeof value === 'object' && !Array.isArray(value); }
function color(value) { return typeof value === 'string' && /^(?:#[0-9a-f]{3}|#[0-9a-f]{6}|none)$/i.test(value); }
function text(value, max) { return typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value); }

// O modelo nunca fornece markup. Somente estas primitivas/atributos podem virar SVG.
function renderArt(design, kind) {
  const format = FORMATS[kind];
  if (!format || !isObject(design) || Object.keys(design).some(function (key) { return !['inScope', 'message', 'title', 'background', 'elements'].includes(key); }) ||
      design.inScope !== true || !text(design.title, 100) || !text(design.message, 2000) || !color(design.background) ||
      !Array.isArray(design.elements) || design.elements.length < 1 || design.elements.length > 60) invalid();
  const max = Math.max(format.width, format.height) * 3;
  const parts = design.elements.map(function (encoded) {
    let element = encoded;
    if (typeof encoded === 'string') {
      try { element = JSON.parse(encoded); } catch (_) { invalid(); }
    }
    if (!isObject(element) || typeof element.type !== 'string' || !Object.hasOwn(FIELDS, element.type)) invalid();
    const type = element.type;
    const fields = FIELDS[type].concat(COMMON);
    if (Object.keys(element).some(function (key) { return key !== 'type' && !fields.includes(key); }) || REQUIRED[type].some(function (key) { return element[key] === undefined; })) invalid();
    const attrs = [];
    fields.forEach(function (key) {
      const value = element[key];
      if (value === undefined) return;
      if (key === 'fill' || key === 'stroke') { if (!color(value)) invalid(); }
      else if (key === 'text') { if (!text(value, 300)) invalid(); return; }
      else if (key === 'd') {
        if (!text(value, 6000) || !/^[Mm][MmLlHhVvCcSsQqTtAaZz0-9eE.,+\s-]+$/.test(value)) invalid();
        const numbers = value.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g) || [];
        if (numbers.some(function (n) { return !Number.isFinite(Number(n)) || Math.abs(Number(n)) > max; })) invalid();
      } else if (key === 'points') {
        if (!text(value, 2000) || !/^[0-9.,+\s-]+$/.test(value)) invalid();
        const points = value.trim().split(/[\s,]+/).map(Number);
        if (points.length < 6 || points.length % 2 || points.some(function (n) { return !Number.isFinite(n) || Math.abs(n) > max; })) invalid();
      } else if (key === 'fontFamily') { if (!['sans-serif', 'serif', 'monospace'].includes(value)) invalid(); }
      else if (key === 'textAnchor') { if (!['start', 'middle', 'end'].includes(value)) invalid(); }
      else {
        if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > max) invalid();
        if (['width', 'height', 'r', 'rx', 'ry', 'strokeWidth'].includes(key) && value < 0) invalid();
        if (key === 'opacity' && (value < 0 || value > 1)) invalid();
        if (key === 'fontSize' && (value < 8 || value > 600)) invalid();
        if (key === 'fontWeight' && ![100, 200, 300, 400, 500, 600, 700, 800, 900].includes(value)) invalid();
      }
      const names = { fontSize: 'font-size', fontWeight: 'font-weight', fontFamily: 'font-family', textAnchor: 'text-anchor', strokeWidth: 'stroke-width' };
      attrs.push((names[key] || key) + '="' + xml(value) + '"');
    });
    return '<' + type + ' ' + attrs.join(' ') + (type === 'text' ? '>' + xml(element.text) + '</text>' : '/>');
  });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + format.width + '" height="' + format.height + '" viewBox="0 0 ' + format.width + ' ' + format.height + '"><title>' + xml(design.title) + '</title>' +
    (design.background === 'none' ? '' : '<rect width="100%" height="100%" fill="' + xml(design.background) + '"/>') + parts.join('') + '</svg>';
  if (Buffer.byteLength(svg) > 64 * 1024) invalid();
  return { kind, title: design.title, width: format.width, height: format.height, mimeType: 'image/svg+xml', svg };
}

module.exports = { FORMATS, ART_SCHEMA, renderArt };
