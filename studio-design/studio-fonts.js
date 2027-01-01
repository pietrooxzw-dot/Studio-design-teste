// Fontes importadas (TTF, OTF, WOFF): ficam só neste aparelho, funcionam sem internet e vão junto no backup.
// Sem bibliotecas: o navegador valida e desenha a fonte (FontFace); aqui só lemos nome e estilo.
(function (root) {
    "use strict";
    var MAX_BYTES = 5 * 1024 * 1024, MAX_FONTS = 40;
    var RESERVED = ["arial", "georgia", "verdana", "courier new", "impact", "times new roman", "trebuchet ms", "tahoma",
        "palatino linotype", "lucida console", "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "inherit", "initial", "unset"];

    function fail(message) { throw new Error(message); }

    function detectFormat(buffer) {
        if (buffer.byteLength < 12) fail("o arquivo está vazio ou incompleto");
        var v = new DataView(buffer).getUint32(0);
        if (v === 0x00010000 || v === 0x74727565) return "ttf";
        if (v === 0x4F54544F) return "otf";
        if (v === 0x774F4646) return "woff";
        if (v === 0x774F4632) fail("WOFF2 ainda não é aceito; use TTF, OTF ou WOFF");
        if (v === 0x74746366) fail("coleções de fontes (TTC) não são aceitas");
        fail("não é uma fonte TTF, OTF ou WOFF");
    }

    async function inflate(bytes, expected) {
        var reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
        var out = new Uint8Array(expected), at = 0;
        for (;;) {
            var part = await reader.read();
            if (part.done) break;
            if (at + part.value.length > expected) fail("o arquivo WOFF está corrompido");
            out.set(part.value, at); at += part.value.length;
        }
        if (at !== expected) fail("o arquivo WOFF está corrompido");
        return out;
    }

    // Devolve { tag: função que entrega os bytes da tabela }.
    function tableDirectory(buffer, format) {
        var view = new DataView(buffer), woff = format === "woff";
        var count = view.getUint16(woff ? 12 : 4), start = woff ? 44 : 12, size = woff ? 20 : 16, tables = {};
        if (!count || count > 100 || start + count * size > buffer.byteLength) fail("o arquivo está corrompido");
        for (var i = 0; i < count; i++) (function (at) {
            var tag = String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
            var offset = view.getUint32(at + (woff ? 4 : 8)), stored = view.getUint32(at + (woff ? 8 : 12)), real = woff ? view.getUint32(at + 12) : stored;
            if (offset + stored > buffer.byteLength || stored > real) fail("o arquivo está incompleto ou corrompido");
            tables[tag] = async function () {
                if (real > 2 * 1024 * 1024) fail("o arquivo está corrompido");
                var bytes = new Uint8Array(buffer, offset, stored);
                return stored < real ? inflate(bytes, real) : bytes;
            };
        })(start + i * size);
        return tables;
    }

    function readNames(bytes) {
        var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), found = {}, score = {};
        var count = view.getUint16(2), base = view.getUint16(4);
        for (var i = 0; i < count; i++) {
            var at = 6 + i * 12, platform = view.getUint16(at), language = view.getUint16(at + 4), id = view.getUint16(at + 6);
            var length = view.getUint16(at + 8), offset = base + view.getUint16(at + 10);
            if ([1, 2, 16, 17].indexOf(id) === -1 || offset + length > bytes.byteLength) continue;
            var text = "", wide = platform === 3 || platform === 0;
            for (var j = 0; j + (wide ? 1 : 0) < length; j += wide ? 2 : 1) text += String.fromCharCode(wide ? view.getUint16(offset + j) : bytes[offset + j]);
            var rank = platform === 3 && language === 0x409 ? 3 : wide ? 2 : 1;
            if (text.trim() && rank > (score[id] || 0)) { score[id] = rank; found[id] = text.trim(); }
        }
        return { family: found[16] || found[1] || "", style: found[17] || found[2] || "" };
    }

    // Nome seguro para CSS e SVG: só letras, números, hífen e sublinhado, sem palavra começando por número.
    function safeFamily(raw, fileName) {
        var clean = function (s) {
            return String(s || "").normalize("NFC").replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim()
                .replace(/ (?=[\p{N}-])/gu, "-").replace(/^(?=[\p{N}-])/u, "F");
        };
        var name = clean(raw) || clean(String(fileName || "").replace(/\.[^.]+$/, "")) || "Fonte";
        return RESERVED.indexOf(name.toLowerCase()) === -1 ? name : name + " Importada";
    }

    async function parseFont(buffer, fileName) {
        if (buffer.byteLength > MAX_BYTES) fail("a fonte passa de 5 MB");
        var format = detectFormat(buffer), tables;
        try {
            tables = tableDirectory(buffer, format);
            if (!tables.cmap || !tables.name || !(tables.glyf || tables["CFF "] || tables.CFF2 || tables.CBDT || tables.sbix)) fail("faltam partes obrigatórias na fonte");
            var names = readNames(await tables.name()), weight = 400, italic = /italic|oblique|itálico/i.test(names.style);
            if (tables["OS/2"]) {
                var os2 = await tables["OS/2"](), v = new DataView(os2.buffer, os2.byteOffset, os2.byteLength);
                if (os2.byteLength >= 64) { weight = Math.min(1000, Math.max(1, v.getUint16(4) || 400)); italic = italic || Boolean(v.getUint16(62) & 1); }
            }
        } catch (error) {
            fail(error instanceof RangeError || error instanceof TypeError ? "o arquivo está corrompido" : error.message);
        }
        var variable = Boolean(tables.fvar);
        return {
            family: safeFamily(names.family, fileName), style: variable ? "Variável" + (italic ? " itálica" : "") : (names.style || "Regular"),
            weight: variable ? "1 1000" : String(weight), italic: italic, format: format
        };
    }

    var api = { MAX_BYTES: MAX_BYTES, MAX_FONTS: MAX_FONTS, detectFormat: detectFormat, parseFont: parseFont, safeFamily: safeFamily };
    if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
    root.StudioFonts = api;

    // ---------------- navegador ----------------
    var DB_NAME = "studio-design-fonts", STORE = "fonts";
    var fonts = [], db = null, warned = {};

    function open() {
        return new Promise(function (ok, no) {
            var r = indexedDB.open(DB_NAME, 1);
            r.onupgradeneeded = function () { r.result.createObjectStore(STORE, { keyPath: "id" }); };
            r.onsuccess = function () { ok(r.result); };
            r.onerror = function () { no(r.error); };
        });
    }
    function transaction(mode, work) {
        if (!db) return Promise.reject(new Error("o navegador não permitiu guardar fontes (modo privado?)"));
        return new Promise(function (ok, no) {
            var t = db.transaction(STORE, mode), request = work(t.objectStore(STORE));
            t.oncomplete = function () { ok(request && request.result); };
            t.onerror = t.onabort = function () { no(new Error(t.error && t.error.name === "QuotaExceededError" ? "falta espaço neste aparelho" : "não foi possível gravar a fonte")); };
        });
    }
    async function hashOf(buffer) {
        var bytes = new Uint8Array(buffer);
        if (window.crypto && crypto.subtle) return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", buffer)), function (b) { return b.toString(16).padStart(2, "0"); }).join("");
        var h = 2166136261;
        for (var i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i], 16777619);
        return bytes.length + "-" + (h >>> 0).toString(16);
    }
    function toBase64(buffer) {
        var bytes = new Uint8Array(buffer), text = "";
        for (var i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
        return btoa(text);
    }
    function faceFor(record) {
        return new FontFace(record.family, record.data, { weight: record.weight, style: record.italic ? "italic" : "normal" });
    }
    async function register(record) {
        var face = faceFor(record);
        try { await face.load(); } catch (e) { fail("o navegador recusou a fonte (corrompida ou incompatível)"); }
        document.fonts.add(face);
        record.face = face;
    }
    function families() { return Array.from(new Set(fonts.map(function (f) { return f.family; }))).sort(function (a, b) { return a.localeCompare(b, "pt-BR"); }); }
    function unquote(name) { return String(name || "").replace(/["']/g, "").trim(); }
    function notify(text, ms) { if (window.showNotification) window.showNotification(text, ms); }

    async function addFont(buffer, fileName) {
        var info = await parseFont(buffer, fileName), id = await hashOf(buffer);
        if (fonts.some(function (f) { return f.id === id; })) return { duplicate: true, family: info.family, style: info.style };
        if (fonts.some(function (f) { return f.family === info.family && f.weight === info.weight && f.italic === info.italic; })) fail("já existe “" + info.family + " " + info.style + "” com outro arquivo; remova a antiga para trocar");
        if (fonts.length >= MAX_FONTS) fail("limite de " + MAX_FONTS + " fontes; remova alguma antes");
        var record = Object.assign(info, { id: id, file: String(fileName || "").slice(0, 120), size: buffer.byteLength, data: buffer });
        await register(record);
        try { await transaction("readwrite", function (s) { return s.put({ id: record.id, family: record.family, style: record.style, weight: record.weight, italic: record.italic, format: record.format, file: record.file, size: record.size, data: record.data }); }); }
        catch (error) { document.fonts.delete(record.face); throw error; }
        fonts.push(record);
        return { duplicate: false, family: record.family, style: record.style };
    }

    async function importFiles(files) {
        await api.ready;
        var result = { added: [], duplicates: [], errors: [] };
        for (var i = 0; i < files.length; i++) {
            var file = files[i];
            try {
                if (file.size > MAX_BYTES) fail("a fonte passa de 5 MB");
                var r = await addFont(await file.arrayBuffer(), file.name);
                (r.duplicate ? result.duplicates : result.added).push(r.family + " " + r.style);
            } catch (error) { result.errors.push(file.name + ": " + error.message); }
        }
        if (result.added.length) {
            if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
            changed();
        }
        return result;
    }

    async function remove(id) {
        var record = fonts.find(function (f) { return f.id === id; });
        if (!record) return;
        await transaction("readwrite", function (s) { return s.delete(id); });
        document.fonts.delete(record.face);
        fonts = fonts.filter(function (f) { return f.id !== id; });
        changed();
    }

    // ----- uso no editor -----
    function fillSelects() {
        ["textFont", "logoFont"].forEach(function (selectId) {
            var select = document.getElementById(selectId);
            if (!select) return;
            var keep = select.value;
            select.querySelectorAll("[data-imported], [data-missing]").forEach(function (el) { el.remove(); });
            if (fonts.length) {
                var group = document.createElement("optgroup"); group.label = "Minhas fontes"; group.dataset.imported = "1";
                families().forEach(function (name) { var o = document.createElement("option"); o.value = name; o.textContent = name; group.appendChild(o); });
                select.insertBefore(group, select.firstChild);
            }
            select.value = keep;
        });
    }
    function show(selectId, value) {
        var select = document.getElementById(selectId), name = unquote(value);
        if (!select || !name) return;
        select.value = name;
        if (select.value === name) return;
        var o = document.createElement("option"); o.value = name; o.textContent = name + " (não instalada)"; o.dataset.missing = "1";
        select.appendChild(o); select.value = name;
    }
    function redraw() {
        if (typeof getOrderedShapes !== "function") return;
        getOrderedShapes().forEach(function (shape) { if (shape.dataset.type === "text") applyAllTextStyles(shape); });
        if (typeof updateSelectionBox === "function") updateSelectionBox();
    }
    function changed() { fillSelects(); redraw(); if (selectedShape) updateTextProperties(); renderList(); }

    function familiesIn(state, into) {
        var add = function (name) { name = unquote(name); if (name) into[name] = true; };
        (function board(s) {
            if (!s) return;
            add(s.font);
            (s.shapes || []).forEach(function (shape) { add(shape.fontFamily); });
            (s.pages || []).forEach(function (page) { if (page) board(page.state); });
        })(state);
        return into;
    }
    function warnMissing(state) {
        api.ready.then(function () {
            var missing = Object.keys(familiesIn(state, {})).filter(function (name) {
                return !warned[name] && RESERVED.indexOf(name.toLowerCase()) === -1 && families().indexOf(name) === -1 && !isFontInstalled(name);
            });
            if (!missing.length) return;
            missing.forEach(function (name) { warned[name] = true; });
            notify("Fonte não encontrada neste aparelho: " + missing.join(", ") + ". O texto usa uma fonte parecida; importe o arquivo em Fontes.", 9000);
        });
    }

    // Coloca dentro do SVG as fontes que ele usa: PNG, PDF, miniatura e texto em curvas saem iguais à tela.
    api.embed = function (svg) {
        var css = fonts.filter(function (f) {
            return svg.indexOf('font-family="' + f.family + '"') !== -1 || svg.indexOf('font-family="&quot;' + f.family + '&quot;"') !== -1;
        }).map(function (f) {
            if (!f.base64) f.base64 = toBase64(f.data);
            var mime = f.format === "otf" ? ["font/otf", "opentype"] : f.format === "woff" ? ["font/woff", "woff"] : ["font/ttf", "truetype"];
            return "@font-face{font-family:'" + f.family + "';font-weight:" + f.weight + ";font-style:" + (f.italic ? "italic" : "normal") + ";src:url(data:" + mime[0] + ";base64," + f.base64 + ") format('" + mime[1] + "')}";
        }).join("");
        return css ? svg.replace(/<svg\b[^>]*>/, function (tag) { return tag + "<style>" + css + "</style>"; }) : svg;
    };

    // ----- backup -----
    api.forProjects = async function (projects) {
        await api.ready;
        var used = projects.reduce(function (all, p) { return familiesIn(p.state, all); }, {});
        return fonts.filter(function (f) { return used[f.family]; }).map(function (f) { return { file: f.file || f.family, data: toBase64(f.data) }; });
    };
    api.restore = async function (list) {
        await api.ready;
        var result = { added: 0, errors: [] };
        for (var i = 0; i < (list || []).length; i++) {
            try {
                var bytes = Uint8Array.from(atob(list[i].data), function (c) { return c.charCodeAt(0); });
                if (!(await addFont(bytes.buffer, list[i].file)).duplicate) result.added++;
            } catch (error) { result.errors.push(list[i].file + ": " + error.message); }
        }
        if (result.added) changed();
        return result;
    };
    api.list = function () { return fonts.map(function (f) { return { id: f.id, family: f.family, style: f.style, weight: f.weight, italic: f.italic, format: f.format, size: f.size }; }); };
    api.faces = function (family) { return fonts.filter(function (f) { return f.family === family; }).map(function (f) { return { data: f.data, weight: f.weight, italic: f.italic }; }); };
    api.importFiles = importFiles;
    api.remove = remove;
    api.destroy = function () {
        if (db) { db.close(); db = null; }
        return new Promise(function (ok) { var r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = r.onerror = r.onblocked = ok; setTimeout(ok, 1500); });
    };

    // ----- tela "Minhas fontes" -----
    var panel = null;
    function el(tag, props, children) {
        var node = Object.assign(document.createElement(tag), props || {});
        (children || []).forEach(function (c) { node.appendChild(c); });
        return node;
    }
    function renderList() {
        if (!panel) return;
        var list = panel.querySelector(".fonts-list");
        list.textContent = "";
        if (!fonts.length) { list.appendChild(el("p", { className: "fonts-empty", textContent: "Nenhuma fonte importada ainda." })); return; }
        fonts.slice().sort(function (a, b) { return a.family.localeCompare(b.family, "pt-BR") || parseInt(a.weight, 10) - parseInt(b.weight, 10); }).forEach(function (f) {
            var sample = el("span", { className: "fonts-sample", textContent: "Ag" });
            sample.style.fontFamily = f.family; sample.style.fontWeight = f.weight.split(" ")[0] === "1" ? "400" : f.weight; sample.style.fontStyle = f.italic ? "italic" : "normal";
            var del = el("button", { type: "button", className: "fonts-remove", textContent: "Remover" });
            del.setAttribute("aria-label", "Remover " + f.family + " " + f.style);
            del.addEventListener("click", function () { confirmRemove(f); });
            list.appendChild(el("div", { className: "fonts-row" }, [sample, el("div", { className: "fonts-info" }, [
                el("strong", { textContent: f.family }), el("small", { textContent: f.style + " · " + f.format.toUpperCase() + " · " + Math.ceil(f.size / 1024) + " KB" })]), del]));
        });
    }
    async function confirmRemove(f) {
        var last = fonts.filter(function (x) { return x.family === f.family; }).length === 1;
        var here = typeof serializeState === "function" ? [{ state: JSON.parse(serializeState()) }] : [];
        var saved = typeof getSavedProjects === "function" ? getSavedProjects() : [];
        var inUse = here.concat(saved).some(function (p) { return familiesIn(p.state, {})[f.family]; });
        var yes = await studioConfirm({ title: "Remover fonte", message: "Remover “" + f.family + " " + f.style + "” deste aparelho?" + (inUse ? (last ? " Há textos usando essa fonte: eles passarão a usar uma fonte parecida." : " Há textos usando essa família: o visual deles pode mudar.") : ""), confirmText: "Remover" });
        if (!yes) return;
        try { await remove(f.id); } catch (error) { notify(error.message); }
    }
    api.open = async function () {
        await api.ready;
        if (panel) return;
        var input = el("input", { type: "file", multiple: true, hidden: true, id: "fontFiles" });
        // No Android o filtro por extensão costuma esconder os arquivos de fonte.
        if (!/Android/i.test(navigator.userAgent)) input.accept = ".ttf,.otf,.woff";
        var add = el("button", { type: "button", className: "fonts-add", textContent: "Importar fontes" });
        var close = el("button", { type: "button", className: "fonts-close", textContent: "×", title: "Fechar" });
        close.setAttribute("aria-label", "Fechar");
        var status = el("p", { className: "fonts-status" }); status.setAttribute("role", "status");
        var box = el("div", { className: "fonts-box" }, [
            el("header", {}, [el("h2", { id: "fontsTitle", textContent: "Minhas fontes" }), close]),
            add, input, status, el("div", { className: "fonts-list" }),
            el("p", { className: "fonts-note", textContent: "TTF, OTF e WOFF até 5 MB. Ficam só neste aparelho e vão junto no backup dos projetos. Importe apenas fontes que você tem licença para usar; SVGs exportados levam a fonte dentro." })]);
        box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "fontsTitle");
        panel = el("div", { className: "fonts-backdrop" }, [box]);
        var previous = document.activeElement;
        var dismiss = function () { panel.remove(); panel = null; if (previous && previous.focus) previous.focus(); };
        close.addEventListener("click", dismiss);
        panel.addEventListener("click", function (e) { if (e.target === panel) dismiss(); });
        // Os atalhos do editor (Delete, letras) não podem agir por trás da janela.
        panel.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") dismiss(); });
        add.addEventListener("click", function () { input.click(); });
        input.addEventListener("change", async function () {
            var files = Array.from(input.files); input.value = "";
            if (!files.length) return;
            status.textContent = "Importando…"; add.disabled = true;
            var r = await importFiles(files);
            add.disabled = false;
            status.textContent = [r.added.length ? "Importada: " + r.added.join(", ") + "." : "", r.duplicates.length ? "Já estava importada: " + r.duplicates.join(", ") + "." : "",
                r.errors.length ? "Não importada — " + r.errors.join("; ") + "." : ""].filter(Boolean).join("\n");
        });
        document.body.appendChild(panel);
        renderList();
        add.focus();
    };

    api.ready = (async function () {
        try {
            db = await open();
            var stored = await transaction("readonly", function (s) { return s.getAll(); });
            for (var i = 0; i < stored.length; i++) {
                try { await register(stored[i]); fonts.push(stored[i]); } catch (error) { console.error("Fonte guardada com problema:", stored[i].family, error); }
            }
        } catch (error) { console.error("Fontes importadas indisponíveis:", error); }
        if (fonts.length) setTimeout(changed, 0);
    })();

    var baseRestore = restoreState;
    restoreState = function (stateString) {
        var result = baseRestore.apply(this, arguments);
        try { warnMissing(JSON.parse(stateString)); } catch (e) { /* estado inválido: o próprio restaurador trata */ }
        return result;
    };
    var baseUpdate = updateTextProperties;
    updateTextProperties = function () {
        baseUpdate.apply(this, arguments);
        var target = getActiveTextTarget();
        var name = target !== logoPreview ? target.dataset.fontFamily : target.style.fontFamily;
        show("textFont", name || "Arial"); show("logoFont", name || "Arial");
    };
    ["textFont", "logoFont"].forEach(function (id) {
        var select = document.getElementById(id);
        if (!select) return;
        var b = el("button", { type: "button", className: "fonts-manage", id: id + "Manage", textContent: "Importar / gerenciar fontes" });
        b.addEventListener("click", api.open);
        select.insertAdjacentElement("afterend", b);
    });
})(typeof window !== "undefined" ? window : globalThis);
