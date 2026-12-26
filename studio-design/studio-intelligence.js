/* Studio Intelligence — interface local e online.
   Módulo SEPARADO do editor: conversa com o backend da Studio Intelligence por HTTP.
   Nenhuma chave de API passa por aqui; o navegador nunca vê segredos. Todo texto vindo da API entra via textContent. */
(function studioIntelligenceUI() {
    "use strict";
    var page = document.getElementById("intelligencePage");
    if (!page || typeof showDashboardPage !== "function") return;

    var $ = function (id) { return document.getElementById(id); };
    var BACKEND_DEFAULT = "http://127.0.0.1:8787";
    var isFile = location.protocol === "file:";
    var isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    var base = null;          // "" = mesma origem; ou endereço absoluto do backend local
    var state = { online: false, status: null, conversationId: null, history: [], busy: false };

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
            $("siOffline").textContent = "O assistente está indisponível no momento. Tente atualizar em instantes.";
        }
        $("siTest").disabled = !ready;
        $("siInput").disabled = !ready; $("siSend").disabled = !ready || state.busy;
        if (!online) setPill($("siModePill"), "idle", "Sem conexão");
        else if (!ready) setPill($("siModePill"), "idle", "Assistente em configuração");
        else if (state.status.simulated) setPill($("siModePill"), "sim", "Modo simulado · sem IA real");
        else setPill($("siModePill"), "real", "IA real · " + state.status.active.label);
        $("siPrivacyNote").textContent = online && state.status.active.id === "gemini"
            ? "As mensagens são enviadas ao Google. No plano gratuito, o conteúdo pode ser usado para melhorar os produtos do Google. Sua prancheta não é enviada."
            : "As mensagens são processadas pelo provedor selecionado. Sua prancheta não é enviada.";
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
        var empty = box.querySelector(".si-empty"); if (empty) empty.remove();
        var m = el("div", "si-msg si-" + role);
        m.appendChild(el("div", "si-msg-text", text));
        if (meta) m.appendChild(el("div", "si-msg-meta", meta));
        box.appendChild(m); box.scrollTop = box.scrollHeight;
        return m;
    }

    async function send(text) {
        state.busy = true; $("siSend").disabled = true;
        addMessage("user", text);
        var pending = addMessage("assistant", "Pensando…", null); pending.classList.add("is-pending");
        try {
            var body = { message: text, conversationId: state.conversationId || undefined };
            if (state.status.contextMode === "client") body.messages = state.history;
            var r = await call("POST", "/chat", body);
            state.conversationId = r.conversationId;
            state.history.push({ role: "user", content: text.slice(0, 4000) }, { role: "assistant", content: r.reply.content.slice(0, 4000) });
            state.history = state.history.slice(-12);
            while (state.history.reduce(function (sum, message) { return sum + message.content.length; }, 0) > 12000) state.history.splice(0, 2);
            pending.remove();
            addMessage("assistant", r.reply.content, (r.reply.simulated ? "SIMULADO" : r.reply.provider) + " · " + r.reply.model);
            if (state.online) { try { state.status = await call("GET", "/status", undefined, 5000); renderFacts(); } catch (e) { /* ignora */ } }
        } catch (e) {
            pending.remove();
            var m = addMessage("assistant", e.name === "AbortError" ? "A resposta demorou demais." : (e.message || "Falha ao falar com o backend."), "ERRO");
            m.classList.add("is-error");
            if (e instanceof TypeError) { state.online = false; render(); }
        } finally { state.busy = false; $("siSend").disabled = !chatAvailable(); if (chatAvailable()) $("siInput").focus(); }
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
        state.conversationId = null;
        state.history = [];
        var box = $("siMessages"); box.textContent = "";
        box.appendChild(el("p", "si-empty", "Nova conversa iniciada."));
    });
    $("siRefresh").addEventListener("click", refresh);
    $("siTest").addEventListener("click", async function () {
        var out = $("siTestResult"); out.textContent = "Testando…"; out.dataset.ok = "";
        try { var r = await call("POST", "/provider/test", {}, 30000); out.textContent = (r.ok ? "OK: " : "Falhou: ") + r.detail; out.dataset.ok = r.ok ? "1" : "0"; }
        catch (e) { out.textContent = "Falhou: " + e.message; out.dataset.ok = "0"; }
    });
    $("siProviderSelect").addEventListener("change", async function () {
        var out = $("siTestResult");
        try { await call("PUT", "/settings", { provider: this.value }); state.status = await call("GET", "/status", undefined, 5000); out.textContent = "Provedor alterado."; out.dataset.ok = "1"; state.conversationId = null; state.history = []; }
        catch (e) { out.textContent = "Não foi possível alterar: " + e.message; out.dataset.ok = "0"; }
        render();
    });

    // Navegação: envolve showDashboardPage (mesmo padrão das demais páginas do painel).
    var prev = showDashboardPage;
    showDashboardPage = function (name) {
        var result = prev.apply(this, arguments);
        page.hidden = name !== "intelligence";
        if (name === "intelligence") {
            homePage.hidden = true; projectsPage.hidden = true;
            if (typeof modelsPage !== "undefined" && modelsPage) modelsPage.hidden = true;
            var settings = document.getElementById("settingsPage"); if (settings) settings.hidden = true;
            document.querySelectorAll(".dashboard-nav").forEach(function (b) { b.classList.toggle("active", b.dataset.page === "intelligence"); });
            document.querySelectorAll(".bottom-nav-item").forEach(function (b) { b.classList.toggle("active", b.dataset.bottom === "intelligence"); });
            refresh();
        }
        return result;
    };
    render();
})();
