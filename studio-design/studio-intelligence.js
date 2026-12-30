/* Studio Intelligence — interface local e online.
   Módulo SEPARADO do editor: conversa com o backend da Studio Intelligence por HTTP.
   Nenhuma chave de API passa por aqui; o navegador nunca vê segredos. Todo texto vindo da API entra via textContent. */
(function studioIntelligenceUI() {
    "use strict";
    var page = document.getElementById("studioAi");
    if (!page || typeof showDashboardPage !== "function") return;

    var $ = function (id) { return document.getElementById(id); };
    var BACKEND_DEFAULT = "http://127.0.0.1:8787";
    var isFile = location.protocol === "file:";
    var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    var base = null;          // "" = mesma origem; ou endereço absoluto do backend local
    var state = { online: false, status: null, conversationId: null, history: [], busy: false, artifactUrls: [] };

    function chatAvailable() { return state.online && state.status && (state.status.simulated || state.status.active.configured); }

    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

    async function call(method, path, body, timeoutMs) {
        var ctl = new AbortController();
        var t = setTimeout(function () { ctl.abort(); }, timeoutMs || 90000);
        try {
            var res = await fetch((base || "") + "/api/v1" + path, {
                method: method, signal: ctl.signal,
                headers: body !== undefined ? { "content-type": "application/json" } : {},
                body: body !== undefined ? JSON.stringify(body) : undefined
            });
            var json = null; try { json = await res.json(); } catch (e) { json = null; }
            if (!res.ok) { var err = new Error((json && json.error && json.error.message) || ("Erro " + res.status)); err.code = json && json.error && json.error.code; throw err; }
            return json;
        } finally { clearTimeout(t); }
    }

    async function findBackend() {
        if (isFile) return false;                       // origem "null" é bloqueada de propósito pelo backend
        var candidates = /^https?:$/.test(location.protocol) ? [""] : [];
        if (isLocal && candidates.indexOf(BACKEND_DEFAULT) === -1) candidates.push(BACKEND_DEFAULT);
        for (var i = 0; i < candidates.length; i++) {
            try {
                base = candidates[i];
                var r = await call("GET", "/health", undefined, 2500);
                if (r && r.service === "studio-intelligence") return true;
            } catch (e) { /* tenta o próximo */ }
        }
        base = null; return false;
    }

    function setPill(node, st, text) { node.dataset.state = st; node.textContent = text; }

    function renderFacts() {
        var f = $("siFacts"); f.textContent = "";
        function row(k, v) { var d = el("div", "si-fact"); d.appendChild(el("dt", null, k)); d.appendChild(el("dd", null, v)); f.appendChild(d); }
        if (!state.online || !state.status) { row("Backend", "Desligado"); return; }
        var a = state.status.active;
        row("Backend", "Ativo (v" + state.status.version + ")");
        row("Provedor", a.label);
        row("Modelo", a.model || "—");
        row("Chave", a.kind === "simulated" ? "Não necessária" : (a.needsKey ? (a.configured ? "Configurada no servidor" : "Não configurada") : "Não necessária"));
        if (state.status.mode === "cloud") {
            row("Conversa", "Contexto mantido enquanto esta página estiver aberta");
            row("Disponibilidade", "Sujeita à cota do Gemini");
        } else row("Uso remoto hoje", state.status.limits.remoteRequestsToday + " de " + state.status.limits.dailyRequestLimit);
    }

    function renderRoadmap() {
        var ul = $("siRoadmap"); ul.textContent = "";
        ((state.status && state.status.capabilities) || fallbackCaps()).forEach(function (c) {
            var li = el("li", "si-road" + (c.available ? " is-on" : ""));
            li.appendChild(el("span", "si-road-name", c.label));
            li.appendChild(el("span", "si-tag", c.available ? (c.ui === false ? "Backend pronto" : "Disponível") : "Planejado · " + c.stage));
            ul.appendChild(li);
        });
    }
    function fallbackCaps() {
        return [
            { label: "Histórico de conversas", available: false, stage: "30.2" }, { label: "Análise de design", available: false, stage: "30.2+" },
            { label: "Criação de ideias", available: false, stage: "30.2+" }, { label: "Geração de imagens", available: false, stage: "futura" },
            { label: "Studio Tips", available: false, stage: "futura" }, { label: "Integração direta com o editor", available: false, stage: "futura" }
        ];
    }

    function renderProviders() {
        var row = $("siProviderRow"), sel = $("siProviderSelect"), note = $("siProviderNote");
        row.hidden = note.hidden = !state.online;
        if (!state.online) return;
        row.hidden = state.status.canChangeProvider === false;
        sel.textContent = "";
        state.status.providers.forEach(function (p) {
            var o = el("option", null, p.label + (p.configured ? "" : " (não configurado)")); o.value = p.id; sel.appendChild(o);
        });
        sel.value = state.status.active.id;
        var a = state.status.active;
        note.textContent = a.freeNote + (a.problem ? " Pendência: " + a.problem : "");
    }

    function render() {
        var online = state.online;
        var ready = chatAvailable();
        setPill($("siConnPill"), ready ? "ok" : "off", online ? (ready ? "Conectado" : "Configuração pendente") : "Sem conexão");
        $("siOffline").hidden = online;
        if (!online && isFile) {
            $("siOffline").querySelector("p:last-child").textContent = "Você abriu o arquivo direto do disco (file://). Por segurança, a IA só funciona quando o Studio Design é aberto pelo servidor local: http://127.0.0.1:8787/";
        }
        if (!online && !isLocal && !isFile) {
            $("siOffline").textContent = navigator.onLine === false ? "Você está sem internet. O editor continua funcionando; a Studio Intelligence volta quando a conexão voltar." : "O assistente está indisponível no momento. Tente atualizar em instantes.";
        }
        $("siTest").disabled = !ready;
        $("siInput").disabled = !ready || state.busy; $("siSend").disabled = !ready || state.busy;
        $("siCreationKind").disabled = !ready || state.busy;
        Array.from($("siCreationKind").options).forEach(function (option) {
            option.disabled = option.value !== "auto" && (!state.status || !state.status.artifactFormats || !state.status.artifactFormats[option.value]);
        });
        if (!ready || state.status.simulated) $("siCreationKind").value = "auto";
        $("siNewChat").disabled = state.busy;
        page.querySelectorAll("[data-si-suggest]").forEach(function (b) { b.disabled = !ready || state.busy; });
        $("siProviderSelect").disabled = state.busy;
        if (!online) setPill($("siModePill"), "idle", "Sem conexão");
        else if (!ready) setPill($("siModePill"), "idle", "Assistente em configuração");
        else if (state.status.simulated) setPill($("siModePill"), "sim", "Modo simulado · sem IA real");
        else setPill($("siModePill"), "real", "IA real · " + state.status.active.label);
        $("siPrivacyNote").textContent = (online && state.status.active.id === "gemini"
            ? "As mensagens são enviadas ao Google. No plano gratuito, o conteúdo pode ser usado para melhorar os produtos do Google e lido por revisores humanos: não envie dados pessoais. Sua prancheta não é enviada."
            : "As mensagens são processadas pelo provedor selecionado. Sua prancheta não é enviada.")
            + (online && state.status.imageGeneration ? " Quando uma peça usa imagem, a descrição dela é enviada à Cloudflare." : "");
        renderFacts(); renderProviders(); renderRoadmap();
    }

    async function refresh() {
        $("siTestResult").textContent = "";
        setPill($("siConnPill"), "checking", "Verificando…");
        state.online = await findBackend();
        state.status = null;
        if (state.online) { try { state.status = await call("GET", "/status", undefined, 5000); } catch (e) { state.online = false; } }
        render();
    }

    function addMessage(role, text, meta) {
        var box = $("siMessages");
        var m = el("div", "si-msg si-" + role);
        m.appendChild(el("div", "si-msg-text", text));
        if (meta) m.appendChild(el("div", "si-msg-meta", meta));
        box.appendChild(m); box.scrollTop = box.scrollHeight;
        return m;
    }

    function clearArtifacts() {
        state.artifactUrls.forEach(function (url) { URL.revokeObjectURL(url); });
        state.artifactUrls = [];
    }

    function download(url, filename) {
        var a = el("a"); a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); a.remove();
    }

    // ===== Abrir a arte no editor =====
    // O SVG vem do servidor já validado (só primitivas permitidas). Aqui ele é lido como DADO (DOMParser, nunca inserido no DOM)
    // e convertido em elementos editáveis do editor: formas, caminhos vetoriais e textos.
    var FONT_MAP = { "sans-serif": "Arial", serif: "Georgia", monospace: "Courier New" };
    function numAttr(node, name, fallback) { var v = parseFloat(node.getAttribute(name)); return isFinite(v) ? v : fallback; }
    function paint(node) {
        var fill = node.getAttribute("fill"); fill = fill === null ? "#000000" : fill;
        var stroke = node.getAttribute("stroke") || "none";
        var extra = {};
        var opacity = node.getAttribute("opacity"); if (opacity !== null && isFinite(parseFloat(opacity))) extra.opacity = parseFloat(opacity);
        if (stroke !== "none") { extra.strokeWidth = numAttr(node, "stroke-width", 1); extra.strokeColor = stroke; }
        return { fill: fill, stroke: stroke, extra: extra };
    }
    function samplePoints(sub) {
        var pts = [];
        sub.nodes.forEach(function (n, k) {
            pts.push([n.x, n.y]);
            var next = sub.nodes[k + 1] || (sub.closed ? sub.nodes[0] : null);
            if (next && (n.o || next.i)) {
                var p1 = [n.x + (n.o ? n.o[0] : 0), n.y + (n.o ? n.o[1] : 0)], p2 = [next.x + (next.i ? next.i[0] : 0), next.y + (next.i ? next.i[1] : 0)];
                for (var t = 1; t < 16; t++) { var q = bezierPoint([n.x, n.y], p1, p2, [next.x, next.y], t / 16); pts.push(q); }
            }
        });
        return pts;
    }
    function pathItem(subs, color, extra, fillNone) {
        var xs = [], ys = [];
        subs.forEach(function (sub) { samplePoints(sub).forEach(function (q) { xs.push(q[0]); ys.push(q[1]); }); });
        var minX = Math.min.apply(null, xs), minY = Math.min.apply(null, ys);
        var w = Math.max(Math.max.apply(null, xs) - minX, 1), h = Math.max(Math.max.apply(null, ys) - minY, 1);
        function nn(n) { return { x: (n.x - minX) / w, y: (n.y - minY) / h, i: n.i ? [n.i[0] / w, n.i[1] / h] : null, o: n.o ? [n.o[0] / w, n.o[1] / h] : null, smooth: !!(n.i || n.o) }; }
        var path = { closed: subs[0].closed, nodes: subs[0].nodes.map(nn) };
        if (subs.length > 1) path.sub = subs.slice(1).map(function (sub) { return { closed: sub.closed, nodes: sub.nodes.map(nn) }; });
        var item = Object.assign({ type: "path", x: minX + w / 2, y: minY + h / 2, w: w, h: h, color: color, path: path }, extra);
        if (fillNone) item.fillNone = true;
        return item;
    }
    function roundedRectD(x, y, w, h, r) {
        r = Math.max(0, Math.min(r, w / 2, h / 2));
        if (!r) return "M" + x + " " + y + "H" + (x + w) + "V" + (y + h) + "H" + x + "Z";
        return "M" + (x + r) + " " + y + "H" + (x + w - r) + "A" + r + " " + r + " 0 0 1 " + (x + w) + " " + (y + r) + "V" + (y + h - r) +
            "A" + r + " " + r + " 0 0 1 " + (x + w - r) + " " + (y + h) + "H" + (x + r) + "A" + r + " " + r + " 0 0 1 " + x + " " + (y + h - r) +
            "V" + (y + r) + "A" + r + " " + r + " 0 0 1 " + (x + r) + " " + y + "Z";
    }
    var measureCtx = null;
    function textWidth(text, size, weight, family) {
        try {
            measureCtx = measureCtx || document.createElement("canvas").getContext("2d");
            measureCtx.font = weight + " " + size + "px " + family;
            return measureCtx.measureText(text).width;
        } catch (e) { return text.length * size * 0.55; }
    }

    function imagesOf(artifact) {
        return (Array.isArray(artifact.images) ? artifact.images : []).filter(function (i) {
            return i && typeof i.dataUrl === "string" && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+\/]+={0,2}$/.test(i.dataUrl) &&
                [i.x, i.y, i.width, i.height].every(function (n) { return typeof n === "number" && isFinite(n); });
        });
    }
    // Para prévia e download: a imagem entra logo depois do fundo, atrás dos elementos.
    function composedSvg(artifact) {
        var tags = imagesOf(artifact).map(function (i) {
            return '<image x="' + i.x + '" y="' + i.y + '" width="' + i.width + '" height="' + i.height + '" preserveAspectRatio="xMidYMid slice" href="' + i.dataUrl + '"/>';
        }).join("");
        return tags ? artifact.svg.replace(/(<\/title>(<rect width="100%" height="100%"[^>]*\/>)?)/, function (m) { return m + tags; }) : artifact.svg;
    }

    // Converte o SVG da arte em um "modelo" no formato da biblioteca do editor. Elementos que não puderem ser convertidos
    // são contados em warnings (nunca ignorados em silêncio).
    function svgToTemplate(artifact) {
        var doc = new DOMParser().parseFromString(artifact.svg, "image/svg+xml");
        var root = doc.documentElement;
        if (!root || root.nodeName !== "svg" || doc.getElementsByTagName("parsererror").length) throw new Error("SVG inválido");
        var items = [], warnings = [], bg = "#ffffff", transparent = true;
        Array.prototype.forEach.call(root.children, function (node, index) {
            var tag = node.nodeName, pt = paint(node), extra = pt.extra, fillNone = pt.fill === "none";
            try {
                if (tag === "title") return;
                if (tag === "rect" && node.getAttribute("width") === "100%" && node.getAttribute("height") === "100%") { bg = pt.fill; transparent = false; return; }
                if (tag === "rect") {
                    var x = numAttr(node, "x", 0), y = numAttr(node, "y", 0), w = numAttr(node, "width", 0), h = numAttr(node, "height", 0), rx = numAttr(node, "rx", 0);
                    if (!fillNone && !rx) items.push(Object.assign({ type: "rectangle", x: x + w / 2, y: y + h / 2, w: w, h: h, color: pt.fill }, extra));
                    else items.push(pathItem(parseSvgPathData(roundedRectD(x, y, w, h, rx)), fillNone ? (pt.stroke !== "none" ? pt.stroke : "#000000") : pt.fill, extra, fillNone));
                } else if (tag === "circle" || tag === "ellipse") {
                    var cx = numAttr(node, "cx", 0), cy = numAttr(node, "cy", 0);
                    var rxx = tag === "circle" ? numAttr(node, "r", 0) : numAttr(node, "rx", 0), ryy = tag === "circle" ? rxx : numAttr(node, "ry", 0);
                    if (!fillNone) items.push(Object.assign({ type: "circle", x: cx, y: cy, w: rxx * 2, h: ryy * 2, color: pt.fill }, extra));
                    else items.push(pathItem(parseSvgPathData("M" + (cx - rxx) + " " + cy + "A" + rxx + " " + ryy + " 0 1 0 " + (cx + rxx) + " " + cy + "A" + rxx + " " + ryy + " 0 1 0 " + (cx - rxx) + " " + cy + "Z"), pt.stroke !== "none" ? pt.stroke : "#000000", extra, true));
                } else if (tag === "line") {
                    if (pt.stroke === "none") throw new Error("linha sem contorno");
                    var a = { x: numAttr(node, "x1", 0), y: numAttr(node, "y1", 0), i: null, o: null }, b = { x: numAttr(node, "x2", 0), y: numAttr(node, "y2", 0), i: null, o: null };
                    items.push(pathItem([{ closed: false, nodes: [a, b] }], pt.stroke, extra, true));
                } else if (tag === "polygon") {
                    var nums = node.getAttribute("points").trim().split(/[\s,]+/).map(Number), nodes = [];
                    for (var k = 0; k + 1 < nums.length; k += 2) nodes.push({ x: nums[k], y: nums[k + 1], i: null, o: null });
                    items.push(pathItem([{ closed: true, nodes: nodes }], fillNone ? (pt.stroke !== "none" ? pt.stroke : "#000000") : pt.fill, extra, fillNone));
                } else if (tag === "path") {
                    var subs = parseSvgPathData(node.getAttribute("d"));
                    items.push(pathItem(subs, fillNone ? (pt.stroke !== "none" ? pt.stroke : "#000000") : pt.fill, extra, fillNone));
                } else if (tag === "text") {
                    var size = numAttr(node, "font-size", 16), weight = String(numAttr(node, "font-weight", 400)), family = FONT_MAP[node.getAttribute("font-family")] || "Arial";
                    var anchor = node.getAttribute("text-anchor") || "start", tx = numAttr(node, "x", 0), ty = numAttr(node, "y", 0), content = node.textContent;
                    var tw = Math.ceil(textWidth(content, size, weight, family) * 1.05) + 24 + Math.ceil(size * 0.3); // folga: a caixa de texto do editor tem preenchimento interno e quebraria a linha
                    var center = anchor === "middle" ? tx : (anchor === "end" ? tx - tw / 2 : tx + tw / 2);
                    items.push(Object.assign({ type: "text", text: content, x: center, y: ty - size * 0.32, w: tw, size: size, color: pt.fill === "none" ? "#000000" : pt.fill,
                        weight: weight, font: family, align: anchor === "middle" ? "center" : (anchor === "end" ? "right" : "left") }, extra.opacity !== undefined ? { opacity: extra.opacity } : {}));
                } else throw new Error("elemento não suportado: " + tag);
            } catch (e) { warnings.push("Elemento " + (index) + " (" + tag + ") não pôde ser convertido: " + (e && e.message || e)); }
        });
        if (!items.length) throw new Error("A arte não tem elementos convertíveis.");
        // Imagens geradas ficam na camada de baixo, como elementos de imagem editáveis.
        items = imagesOf(artifact).map(function (i) { return { type: "image", src: i.dataUrl, fit: "cover", x: i.x + i.width / 2, y: i.y + i.height / 2, w: i.width, h: i.height, color: "#ffffff" }; }).concat(items);
        return { template: { id: "ia-" + artifact.kind, title: artifact.title, category: "ia", label: "Studio Intelligence", size: [artifact.width, artifact.height], bg: bg, search: "", items: items }, transparent: transparent, warnings: warnings };
    }

    // O usuário escolhe onde abrir. Nada é substituído sem um toque explícito.
    function chooseDestination() {
        return new Promise(function (resolve) {
            var previous = document.activeElement;
            var backdrop = el("div", "studio-dialog-backdrop"), box = el("div", "studio-dialog");
            box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Onde abrir a arte?");
            box.appendChild(el("h2", "", "Onde abrir a arte?"));
            box.appendChild(el("p", "", "A arte original continua aqui na conversa. Trabalho não salvo fica em Versões automáticas."));
            var list = el("div", "si-destinations");
            function done(value) { backdrop.remove(); document.removeEventListener("keydown", onKey, true); if (previous && previous.focus) previous.focus(); resolve(value); }
            function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); done(null); } }
            [["project", "Em um novo projeto", "O projeto atual não é alterado."],
             ["page", "Em uma nova prancheta", "Entra no projeto atual, ao lado das outras."],
             ["replace", "Substituir a prancheta atual", "Dá para voltar com Desfazer."],
             ["", "Cancelar", ""]].forEach(function (option) {
                var button = el("button", "si-destination"); button.type = "button"; button.dataset.destination = option[0];
                button.appendChild(el("strong", "", option[1]));
                if (option[2]) button.appendChild(el("small", "", option[2]));
                button.addEventListener("click", function () { done(option[0] || null); });
                list.appendChild(button);
            });
            box.appendChild(list); backdrop.appendChild(box); document.body.appendChild(backdrop);
            document.addEventListener("keydown", onKey, true);
            list.firstChild.focus();
        });
    }

    function placeOnCurrentBoard(template) {
        getOrderedShapes().forEach(function (shape) { shape.remove(); });
        selectShape(null);
        logoPreview.textContent = ""; logoPreview.style.display = "none";
        setArtboardSize(template.size[0], template.size[1], false);
        artboardPreset.value = template.size[0] === template.size[1] ? "square" : (template.size[0] > template.size[1] ? "landscape" : "portrait");
        customArtboard.hidden = true;
        transparentBackground.checked = false;
        canvasBackground.value = template.bg;
        applyBackground();
        template.items.forEach(function (item, index) { createShape(libraryItemToShape(item, index + 2)); });
        normalizeLayers(); renderLayers(); selectShape(null);
    }

    async function openInEditor(artifact) {
        var result = svgToTemplate(artifact);
        var destination = await chooseDestination();
        if (!destination) return false;
        var notice = "Arte aberta no editor! Todos os elementos podem ser editados." + (result.warnings.length ? " Atenção: " + result.warnings.length + " elemento(s) não convertido(s)." : "");
        if (destination === "project") {
            applyLibraryTemplate(result.template, notice);
        } else {
            ensurePages();
            if (destination === "page" && pagesList.length >= 20) { showNotification("Limite de 20 pranchetas."); return false; }
            openStudioEditor();
            flushHistory();
            if (destination === "page") addPage(false); else recordHistory();
            placeOnCurrentBoard(result.template);
        }
        if (result.transparent) { transparentBackground.checked = true; applyBackground(); }
        if (destination !== "project") { recordHistory(); showNotification(notice); }
        return true;
    }
    window.StudioIntelligenceArt = { svgToTemplate: svgToTemplate, openInEditor: openInEditor };

    function showArtifact(message, artifact) {
        if (!artifact || artifact.mimeType !== "image/svg+xml" || typeof artifact.svg !== "string") return;
        var card = el("div", "si-artifact");
        var url = URL.createObjectURL(new Blob([composedSvg(artifact)], { type: "image/svg+xml;charset=utf-8" }));
        state.artifactUrls.push(url);
        // SVG apenas como imagem: nunca inserir o markup do modelo no DOM.
        var img = el("img", "si-artifact-preview"); img.src = url; img.alt = artifact.title;
        img.width = artifact.width; img.height = artifact.height;
        img.addEventListener("load", function () { $("siMessages").scrollTop = $("siMessages").scrollHeight; });
        card.appendChild(img);
        card.appendChild(el("strong", "si-artifact-title", artifact.title));
        card.appendChild(el("p", "si-note", artifact.width + " × " + artifact.height + " px · fundo transparente preservado quando disponível"));
        var actions = el("div", "si-actions");
        var openButton = el("button", "settings-button", "Abrir no editor"); openButton.type = "button";
        var svgButton = el("button", "settings-button", "Baixar SVG"); svgButton.type = "button";
        var pngButton = el("button", "settings-button", "Baixar PNG"); pngButton.type = "button";
        var status = el("p", "si-result"); status.setAttribute("role", "status");
        var filename = "studio-" + artifact.kind;
        svgButton.addEventListener("click", function () { download(url, filename + ".svg"); });
        pngButton.addEventListener("click", async function () {
            pngButton.disabled = true; status.textContent = "Preparando PNG…";
            try {
                await img.decode();
                var canvas = document.createElement("canvas"); canvas.width = artifact.width; canvas.height = artifact.height;
                var context = canvas.getContext("2d");
                if (!context) throw new Error("Canvas indisponível");
                context.drawImage(img, 0, 0, canvas.width, canvas.height);
                var blob = await new Promise(function (resolve) { canvas.toBlob(resolve, "image/png"); });
                if (!blob) throw new Error("Falha ao exportar");
                var pngUrl = URL.createObjectURL(blob); download(pngUrl, filename + ".png");
                setTimeout(function () { URL.revokeObjectURL(pngUrl); }, 10000);
                status.textContent = "PNG pronto para download.";
            } catch (e) { status.textContent = "Não foi possível exportar o PNG. Tente novamente ou baixe o SVG."; }
            finally { pngButton.disabled = false; }
        });
        openButton.addEventListener("click", async function () {
            try { if (await openInEditor(artifact)) status.textContent = ""; }
            catch (e) { status.textContent = "Não foi possível abrir a arte no editor: " + (e && e.message ? e.message : "erro desconhecido"); }
        });
        actions.append(openButton, svgButton, pngButton); card.append(actions, status); message.appendChild(card);
    }

    async function send(text) {
        state.busy = true; render();
        addMessage("user", text);
        var pending = addMessage("assistant", "Validando seu pedido e preparando a criação…", null); pending.classList.add("is-pending");
        try {
            var body = { message: text, kind: $("siCreationKind").value, conversationId: state.conversationId || undefined };
            if (state.status.contextMode === "client") body.messages = state.history;
            var r = await call("POST", "/chat", body);
            state.conversationId = r.conversationId;
            var remembered = r.reply.content + (r.artifact ? "\n[Arte " + r.artifact.kind + ": " + r.artifact.title + "]" : "");
            state.history.push({ role: "user", content: text.slice(0, 4000) }, { role: "assistant", content: remembered.slice(0, 4000) });
            state.history = state.history.slice(-12);
            while (state.history.reduce(function (sum, message) { return sum + message.content.length; }, 0) > 12000) state.history.splice(0, 2);
            pending.remove();
            var reply = addMessage("assistant", r.reply.content, (r.reply.simulated ? "SIMULADO" : r.reply.provider) + " · " + r.reply.model + (r.notice ? " · " + r.notice : ""));
            if (r.artifact) showArtifact(reply, r.artifact);
            if (state.online) { try { state.status = await call("GET", "/status", undefined, 5000); renderFacts(); } catch (e) { /* ignora */ } }
        } catch (e) {
            pending.remove();
            var m = addMessage("assistant", e.name === "AbortError" ? "A resposta demorou demais." : (e.message || "Falha ao falar com o backend."), e.code === "design_only" ? "SOMENTE DESIGN" : "ERRO");
            m.classList.add(e.code === "design_only" ? "is-refusal" : "is-error");
            if (e instanceof TypeError) { state.online = false; render(); }
        } finally { state.busy = false; render(); if (chatAvailable()) $("siInput").focus(); }
    }

    $("siForm").addEventListener("submit", function (ev) {
        ev.preventDefault();
        var text = $("siInput").value.trim();
        if (!text || state.busy || !chatAvailable()) return;
        $("siInput").value = "";
        send(text);
    });
    $("siInput").addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); $("siForm").requestSubmit(); }
    });
    $("siNewChat").addEventListener("click", function () {
        if (state.busy) return;
        state.conversationId = null;
        state.history = [];
        clearArtifacts();
        $("siMessages").textContent = "";
    });
    $("siRefresh").addEventListener("click", refresh);
    $("siTest").addEventListener("click", async function () {
        var out = $("siTestResult"); out.textContent = "Testando…"; out.dataset.ok = "";
        try { var r = await call("POST", "/provider/test", {}, 30000); out.textContent = (r.ok ? "OK: " : "Falhou: ") + r.detail; out.dataset.ok = r.ok ? "1" : "0"; }
        catch (e) { out.textContent = "Falhou: " + e.message; out.dataset.ok = "0"; }
    });
    $("siProviderSelect").addEventListener("change", async function () {
        var out = $("siTestResult");
        try { await call("PUT", "/settings", { provider: this.value }); state.status = await call("GET", "/status", undefined, 5000); out.textContent = "Provedor alterado."; out.dataset.ok = "1"; state.conversationId = null; state.history = []; clearArtifacts(); $("siMessages").textContent = ""; }
        catch (e) { out.textContent = "Não foi possível alterar: " + e.message; out.dataset.ok = "0"; }
        render();
    });

    page.querySelectorAll("[data-si-suggest]").forEach(function (b) {
        b.addEventListener("click", function () { $("siInput").value = b.dataset.siSuggest; $("siInput").focus(); });
    });

    // Atalhos da tela inicial: cada um chama uma função que já existe no Studio Design.
    Array.prototype.forEach.call(document.querySelectorAll("[data-home-action]"), function (b) {
        b.addEventListener("click", function () {
            var action = b.dataset.homeAction;
            if (action === "new") createNewStudioProject();
            else if (action === "models") showDashboardPage("models");
            else if (action === "image") { openStudioEditor(); addImageButton.click(); }
            else if (action === "text") { openStudioEditor(); addTextButton.click(); }
            else { page.scrollIntoView({ block: "start" }); $("siInput").focus(); }
        });
    });
    // No celular o título fica visível acima do campo, então o campo pede a descrição.
    var narrow = window.matchMedia("(max-width: 760px)");
    function adaptPrompt() { $("siInput").placeholder = narrow.matches ? "Descreva o que você quer criar…" : "O que você quer criar hoje?"; $("siInput").rows = narrow.matches ? 4 : 1; }
    narrow.addEventListener("change", adaptPrompt);
    adaptPrompt();

    // A IA faz parte da tela inicial. "intelligence" continua aceito como atalho: abre o Início e foca o pedido.
    var prev = showDashboardPage;
    showDashboardPage = function (name) {
        var ai = name === "intelligence";
        var args = Array.prototype.slice.call(arguments); if (ai) args[0] = "home";
        var result = prev.apply(this, args);
        if (args[0] === "home" && !state.busy) refresh().then(function () { if (ai && chatAvailable()) $("siInput").focus(); });
        return result;
    };
    render();
    refresh();
})();
