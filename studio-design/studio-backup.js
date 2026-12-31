// Formato de backup e regras de segurança dos dados (funções puras: rodam no navegador e nos testes).
(function (root) {
    "use strict";
    var FORMAT = "studio-design-backup";
    var VERSION = 1;
    var LIMITS = { fileChars: 200 * 1024 * 1024, projects: 500, shapes: 5000, pages: 20, images: 5000 };
    var REF = "img:";
    var SHAPE_TYPES = ["arrow", "circle", "hexagon", "image", "line", "path", "rectangle", "square", "star", "text"];
    var DATA_IMAGE = /^data:image\/(png|jpeg|jpg|gif|webp|bmp|avif|svg\+xml)(;[a-z0-9=.+-]+)*[;,]/i;
    var FREE_TEXT = { text: 1, name: 1, logoText: 1 };
    // Campos em que o editor guarda JSON: são validados por dentro. Nos demais, aspas não são aceitas.
    var JSON_FIELDS = { gradient: 1, shadow: 1, path: 1, mask: 1, maskSource: 1, crop: 1, imgAdjust: 1, fade: 1, textGeom: 1 };

    function fail(message) { var e = new Error(message); e.backup = true; throw e; }
    function isObject(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }

    // Valores que não são texto livre acabam em estilos e no SVG exportado: não podem abrir marcação.
    function checkValue(key, value, depth) {
        if (depth > 12) fail("estrutura profunda demais");
        if (typeof value === "string") {
            if (FREE_TEXT[key]) return;
            if (key === "src") {
                if (value === "" || value.indexOf(REF) === 0) return;
                if (/^https?:\/\/[^<>"\s]+$/i.test(value)) return;
                if (DATA_IMAGE.test(value) && !/[<>"]/.test(value)) return;
                fail("endereço de imagem não permitido");
            }
            if (JSON_FIELDS[key] && value) {
                var parsed = null;
                try { parsed = JSON.parse(value); } catch (e) { /* não é JSON: vale a regra estrita abaixo */ }
                if (parsed !== null && typeof parsed === "object") { checkValue(key, parsed, depth + 1); return; }
            }
            if (/[<>]/.test(value)) fail("conteúdo não permitido no campo " + key);
            if (key === "font" || key === "fontFamily") return;
            if (value.indexOf('"') !== -1) fail("conteúdo não permitido no campo " + key);
        } else if (Array.isArray(value)) {
            value.forEach(function (item) { checkValue(key, item, depth + 1); });
        } else if (isObject(value)) {
            Object.keys(value).forEach(function (k) {
                if (k === "__proto__" || k === "constructor" || k === "prototype") fail("chave não permitida");
                checkValue(k, value[k], depth + 1);
            });
        }
    }

    function checkBoard(state, images) {
        if (!isObject(state) || !Array.isArray(state.shapes)) fail("prancheta sem lista de elementos");
        if (state.shapes.length > LIMITS.shapes) fail("elementos demais");
        state.shapes.forEach(function (shape) {
            if (!isObject(shape) || SHAPE_TYPES.indexOf(shape.type) === -1) fail("tipo de elemento desconhecido");
            if (typeof shape.src === "string" && shape.src.indexOf(REF) === 0 && typeof images[shape.src.slice(REF.length)] !== "string") fail("imagem ausente no backup");
        });
    }

    function checkState(state, images) {
        checkBoard(state, images);
        if (state.pages !== undefined) {
            if (!Array.isArray(state.pages) || state.pages.length > LIMITS.pages) fail("lista de pranchetas inválida");
            state.pages.forEach(function (page) {
                if (!isObject(page)) fail("prancheta inválida");
                if (page.state !== null && page.state !== undefined) checkBoard(page.state, images);
            });
        }
        checkValue("state", state, 0);
    }

    // Valida o arquivo inteiro antes de qualquer gravação. Lança erro com a explicação.
    function parseBackup(text) {
        if (typeof text !== "string" || !text.trim()) fail("o arquivo está vazio");
        if (text.length > LIMITS.fileChars) fail("o arquivo é grande demais");
        var data;
        try { data = JSON.parse(text); } catch (e) { fail("o arquivo está incompleto ou não é um backup do Studio Design"); }
        if (!isObject(data) || data.format !== FORMAT) fail("o arquivo não é um backup do Studio Design");
        if (data.version !== VERSION) fail("versão de backup não reconhecida (" + data.version + ")");
        if (!Array.isArray(data.projects) || !data.projects.length) fail("o backup não contém projetos");
        if (data.projects.length > LIMITS.projects) fail("projetos demais em um só arquivo");
        var images = isObject(data.images) ? data.images : {};
        var keys = Object.keys(images);
        if (keys.length > LIMITS.images) fail("imagens demais");
        keys.forEach(function (key) {
            if (typeof images[key] !== "string" || !DATA_IMAGE.test(images[key]) || /[<>"]/.test(images[key])) fail("imagem inválida no backup");
        });
        data.projects.forEach(function (project, index) {
            try {
                if (!isObject(project) || typeof project.name !== "string" || !project.name.trim()) fail("sem nome");
                if (project.thumb && !(typeof project.thumb === "string" && DATA_IMAGE.test(project.thumb) && !/[<>"]/.test(project.thumb))) fail("miniatura inválida");
                checkState(project.state, images);
            } catch (e) { fail("projeto " + (index + 1) + ": " + e.message); }
        });
        var fonts = data.fonts === undefined ? [] : data.fonts;
        if (!Array.isArray(fonts) || fonts.length > 40) fail("lista de fontes inválida");
        fonts.forEach(function (font) {
            if (!isObject(font) || typeof font.file !== "string" || typeof font.data !== "string" || !/^[A-Za-z0-9+\/]+={0,2}$/.test(font.data.slice(0, 200))) fail("fonte inválida no backup");
        });
        return { projects: data.projects, images: images, fonts: fonts, createdAt: data.createdAt || "" };
    }

    function eachShape(state, fn) {
        (state.shapes || []).forEach(fn);
        (state.pages || []).forEach(function (page) { if (page && page.state) (page.state.shapes || []).forEach(fn); });
    }

    // imageOf(chave) devolve a data URL. Projetos antigos com a imagem embutida continuam valendo.
    function buildBackup(projects, imageOf, now) {
        var images = {};
        var list = projects.map(function (project) {
            eachShape(project.state, function (shape) {
                if (typeof shape.src === "string" && shape.src.indexOf(REF) === 0) {
                    var key = shape.src.slice(REF.length);
                    var data = imageOf(key);
                    if (typeof data !== "string") throw new Error('uma imagem do projeto "' + project.name + '" não foi encontrada');
                    images[key] = data;
                }
            });
            return { name: project.name, updatedAt: project.updatedAt || "", thumb: project.thumb || "", state: project.state };
        });
        return { format: FORMAT, version: VERSION, createdAt: (now || new Date()).toISOString(), projects: list, images: images };
    }

    // Quais versões apagar: mantém as N mais novas de cada documento e os M documentos mais recentes.
    function versionsToPrune(snapshots, perDoc, maxDocs) {
        var docs = {};
        snapshots.forEach(function (s) { (docs[s.docKey] = docs[s.docKey] || []).push(s); });
        var newest = function (a, b) { return b.updatedAt - a.updatedAt || b.vid - a.vid; };
        var order = Object.keys(docs).map(function (k) { return docs[k].sort(newest); })
            .sort(function (a, b) { return newest(a[0], b[0]); });
        var drop = [];
        order.forEach(function (list, i) {
            var keep = i < maxDocs || list[0].pending ? perDoc : 0;
            list.slice(keep).forEach(function (s) { drop.push(s.vid); });
        });
        return drop;
    }

    // Só oferece recuperação do que ficou pendente numa aba que não está mais aberta.
    function recoveryCandidate(snapshots, liveSessions, savedStateOf) {
        return snapshots.filter(function (s) {
            return s.pending && liveSessions.indexOf(s.session) === -1 && savedStateOf(s.projectId) !== s.state;
        }).sort(function (a, b) { return b.updatedAt - a.updatedAt; })[0] || null;
    }

    var api = { FORMAT: FORMAT, VERSION: VERSION, LIMITS: LIMITS, SHAPE_TYPES: SHAPE_TYPES, parseBackup: parseBackup, buildBackup: buildBackup,
        eachShape: eachShape, versionsToPrune: versionsToPrune, recoveryCandidate: recoveryCandidate };
    if (typeof module !== "undefined" && module.exports) module.exports = api;
    else root.StudioBackup = api;
})(typeof window !== "undefined" ? window : globalThis);
