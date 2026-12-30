// Instalação como aplicativo e aviso de versão nova.
(function studioPWA() {
    "use strict";
    if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return;
    var reloading = false;

    function offerUpdate(registration) {
        var worker = registration.waiting;
        if (!worker || document.getElementById("updateBar")) return;
        var bar = document.createElement("div");
        bar.id = "updateBar"; bar.className = "update-bar"; bar.setAttribute("role", "status");
        var text = document.createElement("span"); text.textContent = "Há uma versão nova do Studio Design.";
        var now = document.createElement("button"); now.type = "button"; now.textContent = "Atualizar";
        var later = document.createElement("button"); later.type = "button"; later.textContent = "Depois"; later.className = "later";
        later.addEventListener("click", function () { bar.remove(); });
        now.addEventListener("click", async function () {
            now.disabled = true;
            try { if (window.StudioSafety) await window.StudioSafety.capture(); } catch (e) { console.error(e); }
            if (worker.state !== "installed") { location.reload(); return; } // outra aba já ativou
            reloading = true;
            worker.postMessage("atualizar");
        });
        bar.append(text, now, later);
        document.body.appendChild(bar);
    }

    // Só a aba que pediu a atualização recarrega.
    navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (reloading) { reloading = false; location.reload(); }
    });

    window.addEventListener("load", async function () {
        try {
            var registration = await navigator.serviceWorker.register("sw.js");
            if (registration.waiting && navigator.serviceWorker.controller) offerUpdate(registration);
            registration.addEventListener("updatefound", function () {
                var worker = registration.installing;
                worker.addEventListener("statechange", function () {
                    if (worker.state === "installed" && navigator.serviceWorker.controller) offerUpdate(registration);
                });
            });
        } catch (error) {
            console.error("Modo offline indisponível:", error);
        }
    });
})();
