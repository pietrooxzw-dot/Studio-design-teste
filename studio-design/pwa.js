// Instalação como aplicativo e atualização contínua na MESMA origem (instala uma vez só).
(function studioPWA() {
    "use strict";
    if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
    var CHECK_EVERY = 30 * 60 * 1000, MIN_GAP = 60 * 1000;
    var registration = null, reloading = false, lastCheck = 0;

    function notify(text) { if (typeof window.showNotification === "function") window.showNotification(text, 6000); }

    // Barra de aviso: um texto, uma ação principal e "Depois".
    function showBar(message, actionLabel, onAction) {
        var old = document.getElementById("updateBar");
        if (old) old.remove();
        var bar = document.createElement("div");
        bar.id = "updateBar"; bar.className = "update-bar"; bar.setAttribute("role", "status");
        var text = document.createElement("span"); text.textContent = message;
        var now = document.createElement("button"); now.type = "button"; now.textContent = actionLabel;
        var later = document.createElement("button"); later.type = "button"; later.textContent = "Depois"; later.className = "later";
        later.addEventListener("click", function () { bar.remove(); });
        now.addEventListener("click", function () { onAction(now); });
        bar.append(text, now, later);
        document.body.appendChild(bar);
    }

    function offerUpdate() {
        var worker = registration && registration.waiting;
        if (!worker || !navigator.serviceWorker.controller) return;
        showBar("Há uma versão nova do Studio Design.", "Atualizar agora", async function (button) {
            button.disabled = true;
            try { if (window.StudioSafety) await window.StudioSafety.capture(); } catch (e) { console.error(e); }
            if (worker.state !== "installed") { location.reload(); return; } // outra aba já ativou
            reloading = true;
            worker.postMessage("atualizar");
        });
    }

    // Endereço protegido com a sessão vencida: o navegador não consegue buscar a versão nova.
    async function sessionExpired() {
        try {
            var response = await fetch("sw.js?check=" + Date.now(), { cache: "no-store", redirect: "manual" });
            return response.type === "opaqueredirect" || response.status === 401 || response.status === 403;
        } catch (error) { return false; } // sem internet: não é problema de sessão
    }

    async function check(manual) {
        if (!registration) { if (manual) notify("As atualizações não estão disponíveis neste navegador."); return; }
        if (!manual && Date.now() - lastCheck < MIN_GAP) return;
        if (navigator.onLine === false) { if (manual) notify("Sem internet. A verificação será feita quando a conexão voltar."); return; }
        lastCheck = Date.now();
        if (await sessionExpired()) {
            showBar("Entre novamente para receber atualizações.", "Entrar", async function () {
                try { if (window.StudioSafety) await window.StudioSafety.capture(); } catch (e) { console.error(e); }
                location.href = "./?entrar=1"; // o service worker deixa este endereço passar pela rede
            });
            return;
        }
        try { await registration.update(); }
        catch (error) { if (manual) notify("Não foi possível verificar agora. Tente de novo em instantes."); return; }
        if (registration.waiting) offerUpdate();
        else if (manual) notify(registration.installing ? "Baixando a versão nova…" : "Você já está na versão mais recente.");
    }

    window.studioUpdate = { check: check };

    // Só a aba que pediu a atualização recarrega.
    navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (reloading) { reloading = false; location.reload(); }
    });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) check(false); });
    window.addEventListener("online", function () { check(false); });
    setInterval(function () { check(false); }, CHECK_EVERY);

    window.addEventListener("load", async function () {
        // Endereço de um deploy específico (código aleatório) nunca muda: avisa antes de instalar.
        if (/-[a-z0-9]{9}-studio-b1ae\.vercel\.app$/.test(location.hostname)) {
            showBar("Este é um endereço de versão fixa: ele não recebe atualizações. Instale pelo endereço estável.", "Entendi", function () { document.getElementById("updateBar").remove(); });
        }
        try {
            registration = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" });
            registration.addEventListener("updatefound", function () {
                var worker = registration.installing;
                worker.addEventListener("statechange", function () { if (worker.state === "installed") offerUpdate(); });
            });
            offerUpdate();
            check(false);
        } catch (error) {
            console.error("Modo offline indisponível:", error);
        }
    });
})();
