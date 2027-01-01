// Texto em curvas com os contornos verdadeiros do arquivo da fonte (opentype.js, MIT). Sem pixels.
// A posição de cada letra vem do próprio navegador; o desenho vem da fonte.
(function () {
    "use strict";
    var busy = false, loading = null;
    var MAX_GLYPHS = 600;

    function fail(message, code) { var e = new Error(message); e.code = code; throw e; }

    function loadLibrary() {
        if (window.opentype) return Promise.resolve();
        if (loading) return loading;
        loading = new Promise(function (ok, no) {
            var s = document.createElement("script");
            s.src = "vendor/opentype.min.js";
            s.onload = ok;
            s.onerror = function () { loading = null; s.remove(); no(new Error("não foi possível carregar o leitor de fontes")); };
            document.head.appendChild(s);
        });
        return loading;
    }

    // Coleção (TTC, comum no Windows): remonta só a fonte pedida como um arquivo comum.
    function fromCollection(buffer, index) {
        var view = new DataView(buffer), base = view.getUint32(12 + index * 4), count = view.getUint16(base + 4);
        var head = 12 + count * 16, total = head, records = [];
        for (var i = 0; i < count; i++) {
            var at = base + 12 + i * 16, length = view.getUint32(at + 12);
            records.push({ at: at, offset: view.getUint32(at + 8), length: length });
            total += (length + 3) & ~3;
        }
        var out = new Uint8Array(total), ov = new DataView(out.buffer), position = head;
        out.set(new Uint8Array(buffer, base, 12));
        records.forEach(function (r, i) {
            out.set(new Uint8Array(buffer, r.at, 16), 12 + i * 16);
            ov.setUint32(12 + i * 16 + 8, position);
            out.set(new Uint8Array(buffer, r.offset, r.length), position);
            position += (r.length + 3) & ~3;
        });
        return out.buffer;
    }
    function facesInFile(buffer) {
        if (new DataView(buffer).getUint32(0) !== 0x74746366) return [buffer];
        var count = Math.min(64, new DataView(buffer).getUint32(8)), list = [];
        for (var i = 0; i < count; i++) list.push(fromCollection(buffer, i));
        return list;
    }

    // Mesma escolha que o CSS faz entre os pesos de uma família.
    function pickFace(faces, weight, italic) {
        var same = faces.filter(function (f) { return f.italic === italic; });
        var list = same.length ? same : faces;
        var score = function (f) {
            var range = String(f.weight).split(" ").map(Number), low = range[0], high = range[range.length - 1];
            if (weight >= low && weight <= high) return 0;
            var w = weight > high ? high : low;
            if (weight < 400) return w < weight ? weight - w : 1000 + w - weight;
            if (weight > 500) return w > weight ? w - weight : 1000 + weight - w;
            if (w > weight && w <= 500) return w - weight;
            return w < weight ? 100 + weight - w : 1000 + w - weight;
        };
        return list.slice().sort(function (a, b) { return score(a) - score(b); })[0];
    }

    async function localFaces(family, query) {
        var all;
        try { all = await query; } catch (error) { fail("Sem permissão para ler as fontes do computador. Permita o acesso às fontes para este site ou importe o arquivo da fonte.", "font"); }
        var wanted = family.toLowerCase(), faces = [];
        var matches = (all || []).filter(function (f) { return f.family.toLowerCase() === wanted; }).slice(0, 40);
        for (var i = 0; i < matches.length; i++) {
            try {
                var files = facesInFile(await (await matches[i].blob()).arrayBuffer());
                for (var j = 0; j < files.length; j++) {
                    var font = window.opentype.parse(files[j]);
                    if (files.length > 1 && font.names && JSON.stringify(font.names).indexOf(matches[i].postscriptName) === -1) continue;
                    var os2 = font.tables.os2 || {};
                    faces.push({ font: font, weight: font.tables.fvar ? "1 1000" : String(os2.usWeightClass || 400), italic: Boolean((os2.fsSelection || 0) & 1) });
                    break;
                }
            } catch (error) { console.warn("Fonte do sistema não lida:", matches[i].fullName, error); }
        }
        return faces;
    }

    // Devolve { font, syntheticBold, syntheticItalic } para a fonte que o navegador está usando.
    async function resolveFont(family, weight, italic, query) {
        await loadLibrary();
        var faces = [];
        if (window.StudioFonts) {
            await window.StudioFonts.ready;
            faces = window.StudioFonts.faces(family).map(function (f) {
                return { font: window.opentype.parse(f.data.slice(0)), weight: f.weight, italic: f.italic };
            });
        }
        if (!faces.length && query) faces = await localFaces(family, query);
        if (!faces.length) {
            fail("O app não tem acesso ao arquivo da fonte “" + family + "”" +
                (query ? " (ela não está instalada neste computador)." : ": neste aparelho o navegador não entrega o arquivo das fontes do sistema.") +
                " Importe o arquivo TTF, OTF ou WOFF em Fontes, aplique ao texto e converta de novo.", "font");
        }
        var face = pickFace(faces, weight, italic), font = face.font;
        var variable = Boolean(font.tables.fvar && font.variation);
        if (variable) fixVariation(font);
        return { font: font, variable: variable, syntheticBold: !variable && weight >= 600 && Number(face.weight) < 600, syntheticItalic: italic && !face.italic && !variable };
    }

    // O navegador nem sempre usa o tamanho do texto como tamanho óptico: escolhe o valor
    // cujas larguras de letra batem com as que ele desenha.
    function opticalSize(info, axis, values, size, css, sample) {
        var clamp = function (v) { return Math.max(axis.minValue, Math.min(axis.maxValue, v)); };
        var svg = document.createElementNS(NS, "svg"), text = document.createElementNS(NS, "text");
        svg.style.cssText = "position:fixed;left:-20000px;top:0;width:10px;height:10px;visibility:hidden";
        text.style.cssText = "font:" + css + ";font-kerning:none;font-variant-ligatures:none;letter-spacing:0;white-space:pre";
        text.textContent = sample;
        svg.appendChild(text); document.body.appendChild(svg);
        var drawn = text.getComputedTextLength(); svg.remove();
        var font = info.font, glyphs = Array.from(sample).map(function (c) { return font.charToGlyph(c); });
        var error = function (v) {
            var coords = Object.assign({}, values, { opsz: v });
            var units = glyphs.reduce(function (sum, g) { return sum + font.variation.getTransform(g, coords).advanceWidth; }, 0);
            return Math.abs(units * size / font.unitsPerEm - drawn);
        };
        var best = clamp(size), bestError = error(best);
        for (var v = axis.minValue; v <= axis.maxValue; v++) {
            var e = error(v);
            if (e < bestError - drawn * 0.0002) { best = v; bestError = e; }
        }
        return best;
    }

    // variacoes:inicio
    // A aplicação de variações (gvar) do opentype.js 2.0.2 deforma letras e acentos; esta segue a
    // especificação OpenType e é conferida contra o fontTools (tests/e2e-simulado).
    function interpolate(delta, points, touched, from, to) {
        for (var i = from; i <= to; i++) { // um contorno: pontos sem delta seguem os vizinhos que têm
            if (touched[i]) continue;
            var span = to - from + 1, before = null, after = null;
            for (var k = 1; k < span && before === null; k++) { var b = from + (i - from - k + span) % span; if (touched[b]) before = b; }
            for (var m = 1; m < span && after === null; m++) { var a = from + (i - from + m) % span; if (touched[a]) after = a; }
            if (before === null) continue;
            ["x", "y"].forEach(function (axis) {
                var p = points[i][axis], p1 = points[before][axis], p2 = points[after][axis];
                var d1 = delta[before][axis], d2 = delta[after][axis];
                if (p1 > p2) { var t = p1; p1 = p2; p2 = t; t = d1; d1 = d2; d2 = t; }
                delta[i][axis] = p1 === p2 ? (d1 === d2 ? d1 : 0) : p <= p1 ? d1 : p >= p2 ? d2 : d1 + (p - p1) * (d2 - d1) / (p2 - p1);
            });
        }
    }
    function tupleFactor(header, peak, coords) {
        var factor = 1;
        for (var a = 0; a < coords.length; a++) {
            var top = peak[a], v = coords[a];
            var start = header.intermediateStartTuple ? header.intermediateStartTuple[a] : Math.min(0, top);
            var end = header.intermediateStartTuple ? header.intermediateEndTuple[a] : Math.max(0, top);
            if (!top || v === top) continue;
            if (Math.abs(v) < 1e-9 || v <= start || v >= end) return 0;
            factor *= v < top ? (v - start) / (top - start) : (end - v) / (end - top);
        }
        return factor;
    }
    function fixVariation(font) {
        var proto = font.variation && font.variation.process && Object.getPrototypeOf(font.variation.process);
        if (!proto || proto.studioFixed) return;
        var original = proto.applyTupleVariationStore;
        proto.studioFixed = true;
        proto.applyTupleVariationStore = function (data, points, coords, flavor, args) {
            if (flavor && flavor !== "gvar") return original.apply(this, arguments);
            var self = this, glyph = args && args.glyph, normalized = this.getNormalizedCoords(coords || this.font.variation.get());
            var parts = glyph && glyph.isComposite ? glyph.components : null;
            var list = parts ? parts.map(function (c) { return { x: c.dx, y: c.dy }; }) : points;
            var total = list.map(function () { return { x: 0, y: 0 }; });
            data.headers.forEach(function (header) {
                var peak = header.peakTuple || self.gvar().sharedTuples[header.sharedTupleRecordsIndex];
                var factor = tupleFactor(header, peak, normalized);
                if (!factor) return;
                var named = header.ownPoints ? header.privatePoints : data.sharedPoints, dx = header.deltas, dy = header.deltasY;
                var delta = list.map(function () { return { x: 0, y: 0 }; }), touched = [];
                (named.length ? named : list.map(function (p, i) { return i; })).forEach(function (index, i) {
                    if (index >= list.length) return; // pontos "fantasma" (métricas)
                    delta[index] = { x: dx[i] * factor, y: dy[i] * factor };
                    touched[index] = true;
                });
                if (named.length && !parts) {
                    for (var from = 0, i = 0; i < points.length; i++) {
                        if (!points[i].lastPointOfContour) continue;
                        interpolate(delta, points, touched, from, i);
                        from = i + 1;
                    }
                }
                total.forEach(function (t, i) { t.x += delta[i].x; t.y += delta[i].y; });
            });
            var copy = function (p, x, y) { return { x: x, y: y, onCurve: p.onCurve, lastPointOfContour: p.lastPointOfContour }; };
            if (!parts) return points.map(function (p, i) { return copy(p, Math.round(p.x + total[i].x), Math.round(p.y + total[i].y)); });
            // Letra composta (ex.: "ã" = "a" + til): varia cada peça e a posição dela.
            var out = [];
            parts.forEach(function (c, i) {
                var x = Math.round(c.dx + total[i].x), y = Math.round(c.dy + total[i].y);
                var piece = self.getTransform(self.font.glyphs.get(c.glyphIndex), coords);
                piece.path; // garante os pontos carregados
                piece.points.forEach(function (p) {
                    out.push(copy(p, Math.round(c.xScale * p.x + c.scale10 * p.y + x), Math.round(c.scale01 * p.x + c.yScale * p.y + y)));
                });
            });
            return out;
        };
    }
    // variacoes:fim

    function setVariation(info, weight, italic, size, css, sample) {
        if (!info.variable) return;
        var values = {};
        info.font.tables.fvar.axes.forEach(function (a) {
            var v = a.tag === "wght" ? weight : a.tag === "opsz" ? size : a.tag === "ital" ? (italic ? 1 : 0) : a.tag === "slnt" ? (italic ? -10 : 0) : a.defaultValue;
            values[a.tag] = Math.max(a.minValue, Math.min(a.maxValue, v));
        });
        var optical = info.font.tables.fvar.axes.filter(function (a) { return a.tag === "opsz"; })[0];
        if (optical && sample) values.opsz = opticalSize(info, optical, values, size, css, sample);
        info.font.variation.set(values);
    }

    // ----- contornos no formato de nós do Studio -----
    function toContours(commands, map) {
        var contours = [], nodes = null, last = null;
        var close = function () {
            if (!nodes) return;
            var a = nodes[0], b = nodes[nodes.length - 1];
            if (nodes.length > 1 && Math.hypot(a.x - b.x, a.y - b.y) < 0.001) { a.i = b.i; nodes.pop(); }
            if (nodes.length > 1) {
                nodes.forEach(function (n) {
                    if (n.i && n.o) {
                        var cross = n.i[0] * n.o[1] - n.i[1] * n.o[0], dot = n.i[0] * n.o[0] + n.i[1] * n.o[1];
                        n.smooth = dot < 0 && Math.abs(cross) <= 0.02 * Math.hypot(n.i[0], n.i[1]) * Math.hypot(n.o[0], n.o[1]);
                    }
                });
                contours.push({ closed: true, nodes: nodes });
            }
            nodes = null;
        };
        var add = function (p) { last = { x: p[0], y: p[1], i: null, o: null, smooth: false }; nodes.push(last); };
        var handle = function (node, p) { var d = [p[0] - node.x, p[1] - node.y]; return Math.hypot(d[0], d[1]) > 0.001 ? d : null; };
        commands.forEach(function (c) {
            if (c.type === "Z") return close();
            var end = map(c.x, c.y);
            if (c.type === "M") { close(); nodes = []; add(end); return; }
            if (!nodes) return;
            var from = last, c1, c2;
            if (c.type === "C") { c1 = map(c.x1, c.y1); c2 = map(c.x2, c.y2); }
            else if (c.type === "Q") { // quadrática (TrueType) vira cúbica exata
                var q = map(c.x1, c.y1);
                c1 = [from.x + (q[0] - from.x) * 2 / 3, from.y + (q[1] - from.y) * 2 / 3];
                c2 = [end[0] + (q[0] - end[0]) * 2 / 3, end[1] + (q[1] - end[1]) * 2 / 3];
            }
            add(end);
            if (c1) { from.o = handle(from, c1); last.i = handle(last, c2); }
        });
        close();
        return contours;
    }

    // ----- posições das letras, medidas no navegador -----
    var NS = "http://www.w3.org/2000/svg";
    function layoutMarkup(shape, W, H) {
        if (shape.dataset.textMode && parseTextGeom(shape)) {
            return textSvgInner(shape, W, H, "curvas").markup;
        }
        var d = shape.dataset, align = d.textAlign || "center";
        var anchor = align === "left" ? "start" : align === "right" ? "end" : "middle";
        var attrs = 'text-anchor="' + anchor + '" dominant-baseline="central" ' + textPresentationAttrs(shape);
        return (measureTextLayouts().get(shape) || []).map(function (line) {
            var x = align === "left" ? line.left : align === "right" ? line.right : (line.left + line.right) / 2;
            return '<text x="' + x + '" y="' + line.y + '" ' + attrs + ">" + escapeXML(applyTextTransformString(shape, line.text)) + "</text>";
        }).join("");
    }
    // Quanto "dominant-baseline: central" desce a linha de base nesta fonte.
    function baselineShift(svg, text) {
        var probe = text.cloneNode(false);
        probe.textContent = "H"; probe.setAttribute("x", "0"); probe.setAttribute("y", "0");
        svg.appendChild(probe);
        var central = probe.getBBox().y;
        probe.setAttribute("dominant-baseline", "alphabetic");
        var shift = central - probe.getBBox().y;
        probe.remove();
        return shift;
    }
    function measureGlyphs(shape, W, H) {
        var svg = document.createElementNS(NS, "svg");
        svg.style.cssText = "position:fixed;left:-20000px;top:0;width:10px;height:10px;overflow:visible;visibility:hidden";
        svg.innerHTML = layoutMarkup(shape, W, H);
        // No texto em caminho ou área a origem é o canto da caixa; no texto comum, o centro.
        var special = Boolean(shape.dataset.textMode && parseTextGeom(shape)), dx = special ? -W / 2 : 0, dy = special ? -H / 2 : 0;
        document.body.appendChild(svg);
        try {
            var segmenter = new Intl.Segmenter("pt-BR", { granularity: "grapheme" });
            return Array.from(svg.querySelectorAll("text")).map(function (text) {
                var shift = text.getAttribute("dominant-baseline") === "central" ? baselineShift(svg, text) : 0;
                text.removeAttribute("dominant-baseline");
                var onPath = Boolean(text.querySelector("textPath")), total = text.getNumberOfChars();
                return Array.from(segmenter.segment(text.textContent), function (part) {
                    if (part.index >= total) return null;
                    var p = text.getStartPositionOfChar(part.index), angle = text.getRotationOfChar(part.index);
                    if (onPath) { // letras além do fim do caminho não são desenhadas
                        var box = text.getExtentOfChar(part.index);
                        if (!box.width && !box.height) return null;
                    }
                    var rad = angle * Math.PI / 180;
                    return { text: part.segment, x: p.x - Math.sin(rad) * shift + dx, y: p.y + Math.cos(rad) * shift + dy, angle: angle, shift: shift };
                }).filter(Boolean);
            });
        } finally { svg.remove(); }
    }

    // Contornos de cada letra, em pixels da prancheta.
    function outlineGlyphs(shape, info, lines) {
        var d = shape.dataset, size = parseFloat(d.fontSize) || 32, font = info.font;
        var cx = parseFloat(shape.style.left) || 0, cy = parseFloat(shape.style.top) || 0;
        var turn = (Number(d.rotation) || 0) * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn);
        var fx = d.flipX === "true" ? -1 : 1, fy = d.flipY === "true" ? -1 : 1;
        var place = function (x, y) { x *= fx; y *= fy; return [cx + x * cos - y * sin, cy + x * sin + y * cos]; };
        var glyphs = [], missing = [], ligatures = !Number(d.letterSpacing);
        lines.forEach(function (chars) {
            for (var i = 0; i < chars.length; i++) {
                var ch = chars[i], text = ch.text.normalize("NFC"), list = null, used = 1;
                if (!text.trim()) continue;
                if (ligatures && text === "f") {
                    for (var n = 3; n > 1 && !list; n--) {
                        var run = chars.slice(i, i + n).map(function (c) { return c.text; }).join("");
                        if (run.length !== n || !/^ff?[fil]$/.test(run)) continue;
                        var joined = font.stringToGlyphs(run);
                        if (joined.length === 1) { list = joined; used = n; text = run; }
                    }
                }
                if (!list) list = Array.from(text).length === 1 ? [font.charToGlyph(text)] : font.stringToGlyphs(text);
                if (!list.length || list.some(function (g) { return !g || g.index === 0; })) { if (missing.indexOf(text) === -1) missing.push(text); continue; }
                var rad = ch.angle * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad), contours = [];
                list.forEach(function (glyph) {
                    var commands = glyph.getPath(0, 0, size, {}, font).commands;
                    contours = contours.concat(toContours(commands, function (x, y) {
                        if (info.syntheticItalic) x -= 0.25 * y;
                        return place(ch.x + x * c - y * s, ch.y + x * s + y * c);
                    }));
                });
                if (!contours.length) { if (missing.indexOf(text) === -1) missing.push(text); continue; }
                glyphs.push({ name: text, contours: contours });
                i += used - 1;
            }
            decorations(shape, info, chars, size, place).forEach(function (bar) { glyphs.push(bar); });
        });
        if (missing.length) fail("A fonte “" + d.fontFamily + "” não tem o desenho de: " + missing.join(" ") + ". Troque a fonte ou retire esses caracteres. Nada foi alterado.", "font");
        return glyphs;
    }
    // Sublinhado e tachado viram retângulos vetoriais.
    function decorations(shape, info, chars, size, place) {
        var d = shape.dataset, font = info.font, unit = size / font.unitsPerEm, out = [];
        if (d.textMode === "path" || !chars.length || (d.underline !== "true" && d.strike !== "true")) return out;
        var first = chars[0], end = chars[chars.length - 1], ascent = font.ascender * unit;
        var width = end.x + font.getAdvanceWidth(end.text, size) - first.x;
        var bar = function (name, top, height) {
            var a = [[first.x, top], [first.x + width, top], [first.x + width, top + height], [first.x, top + height]];
            out.push({ name: name, contours: [{ closed: true, nodes: a.map(function (p) { var q = place(p[0], p[1]); return { x: q[0], y: q[1], i: null, o: null, smooth: false }; }) }] });
        };
        // Mesmas medidas que o Chrome usa para sublinhado e tachado automáticos.
        var thickness = Math.max(1, size / 10);
        if (d.underline === "true") bar("sublinhado", first.shift
            ? first.y - first.shift + size / 2 // com "central", fica a meio corpo do centro da linha
            : first.y + Math.max(1, Math.ceil(thickness / 2)), thickness);
        if (d.strike === "true") bar("tachado", first.y - ascent / 3 - thickness / 2, thickness);
        return out;
    }

    async function convert(shape) {
        shape = shape || selectedShape;
        if (busy) return;
        if (!shape || shape.dataset.type !== "text" || isLocked(shape)) { showNotification("Selecione um texto para converter em curvas."); return; }
        var d = shape.dataset;
        if (!(d.text || "").trim()) { showNotification("O texto está vazio."); return; }
        busy = true;
        try {
            var family = String(d.fontFamily || "Arial").replace(/["']/g, "").trim();
            var weight = d.fontWeight === "bold" ? 700 : Number(d.fontWeight) || 400, italic = d.italic === "true", size = parseFloat(d.fontSize) || 32;
            // A permissão para ler fontes do computador precisa ser pedida já no clique.
            var imported = window.StudioFonts && window.StudioFonts.faces(family).length;
            var query = !imported && window.queryLocalFonts ? window.queryLocalFonts() : null;
            if (query) query.catch(function () {});
            var info = await resolveFont(family, weight, italic, query);
            var css = (italic ? "italic " : "") + weight + " " + size + 'px "' + family + '"';
            await document.fonts.load(css, d.text);
            if (!shape.isConnected) return;
            var sample = applyTextTransformString(shape, d.text).replace(/[\r\n]+/g, " ").slice(0, 200);
            setVariation(info, weight, italic, size, css, sample);
            var W = parseFloat(shape.style.width) || shape.offsetWidth, H = parseFloat(shape.style.height) || shape.offsetHeight;
            var glyphs = outlineGlyphs(shape, info, measureGlyphs(shape, W, H));
            if (!glyphs.length) fail("Não há letras para converter.", "font");
            if (glyphs.length > MAX_GLYPHS) fail("O texto tem letras demais para converter de uma vez (máximo " + MAX_GLYPHS + "). Divida em textos menores.", "font");
            replaceText(shape, glyphs, info, size);
        } catch (error) {
            if (error.code === "font" && /arquivo da fonte|permissão/i.test(error.message)) {
                if (await studioConfirm({ title: "Falta o arquivo da fonte", message: error.message, confirmText: "Abrir Fontes" }) && window.StudioFonts) window.StudioFonts.open();
            } else if (error.code === "font") await studioAlert({ title: "Não foi possível converter", message: error.message });
            else { console.error(error); showNotification("Não foi possível converter o texto: " + error.message); }
        } finally { busy = false; }
    }

    function replaceText(shape, glyphs, info, size) {
        var d = shape.dataset, color = d.color || "#000000", layer = Number(d.layer) || 2;
        var name = (d.text || "Texto").split("\n")[0].slice(0, 24);
        var stroke = Number(d.textStroke) || 0, bold = 0;
        // Negrito artificial (fonte sem peso negrito): o navegador engrossa a letra; aqui vira um contorno.
        if (info.syntheticBold) bold = size * (size <= 9 ? 1 / 24 : size >= 36 ? 1 / 32 : 1 / 24 + (size - 9) / 27 * (1 / 32 - 1 / 24));
        // Degradê, sombra, esmaecimento e máscara valem para o texto inteiro: então vira um caminho só.
        if (d.gradient || d.shadow || d.fade || d.mask) glyphs = [{ name: name, contours: [].concat.apply([], glyphs.map(function (g) { return g.contours; })) }];
        var created = glyphs.map(function (glyph) {
            var made = createPathShapeFromPixels(Object.assign({}, glyph.contours[0], { sub: glyph.contours.slice(1) }), {
                color: color, fillNone: false, silent: true,
                strokeWidth: stroke || bold, strokeColor: stroke ? (d.textStrokeColor || "#000000") : color
            });
            made.dataset.fillRule = "nonzero";
            if (stroke) { made.dataset.strokeJoin = "miter"; made.dataset.strokeCap = "butt"; }
            ["gradient", "shadow", "fade", "mask", "blend"].forEach(function (key) { if (d[key]) made.dataset[key] = d[key]; });
            if (shape.style.opacity) made.style.opacity = shape.style.opacity;
            if (d.opacity) made.dataset.opacity = d.opacity;
            made.dataset.layer = String(layer);
            renderPathShape(made);
            applyEffects(made);
            return made;
        });
        var group = created.length > 1 ? newGroupId() : d.group;
        created.forEach(function (made, i) {
            if (group) made.dataset.group = group;
            made.dataset.name = created.length > 1 ? name + " · " + glyphs[i].name : name;
            shape.parentNode.insertBefore(made, shape);
        });
        shape.remove();
        normalizeLayers();
        setExtraSelection(created);
        recordHistory();
        showNotification("Texto convertido em " + created.length + (created.length === 1 ? " curva editável" : " curvas editáveis (agrupadas)") + ". Desfazer devolve o texto." +
            (info.syntheticBold && stroke ? " O negrito artificial não foi aplicado junto do contorno." : ""));
    }

    window.convertTextToOutlines = convert;
    window.studioOutlines = { pickFace: pickFace, fromCollection: fromCollection };
})();
