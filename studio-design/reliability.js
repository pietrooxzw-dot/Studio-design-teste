// Etapa 1 — Confiança: salvamento automático, versões, recuperação e backup.
// Fica fora do script.js e usa as funções dele. Os projetos salvos ("studioDesign") não mudam de formato:
// as cópias de segurança vivem num banco separado ("studioDesignSafety").
(function studioSafety() {
    "use strict";
    var B = window.StudioBackup;
    var DB_NAME = "studioDesignSafety";
    var FALLBACK_KEY = "studioDesignDraft";
    var INTERVAL = 3000;          // verifica se há mudança
    var VERSION_GAP = 2 * 60000;  // uma versão nova a cada 2 minutos de edição
    var PER_DOC = 10, MAX_DOCS = 30;
    var session = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    var untitled = "novo-" + session, untitledCount = 0;
    var db = null, disabled = false, queue = Promise.resolve();
    var lastWritten = {}, lastVid = {}, lastKey = null, warned = false;

    // A trava identifica as abas abertas: o trabalho de uma aba viva nunca é "recuperado" por outra.
    try { if (navigator.locks) navigator.locks.request("sd-session-" + session, function () { return new Promise(function () {}); }); } catch (e) { /* opcional */ }

    // ---------- banco ----------
    function request(r) { return new Promise(function (ok, no) { r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; }); }
    function open() {
        return new Promise(function (ok, no) {
            var r = indexedDB.open(DB_NAME, 1);
            var timer = setTimeout(function () { no(new Error("tempo esgotado")); }, 8000);
            r.onupgradeneeded = function () {
                r.result.createObjectStore("snaps", { keyPath: "vid", autoIncrement: true });
                r.result.createObjectStore("images", { keyPath: "key" });
            };
            r.onsuccess = function () { clearTimeout(timer); r.result.onversionchange = function () { r.result.close(); db = null; }; ok(r.result); };
            r.onerror = function () { clearTimeout(timer); no(r.error); };
        });
    }
    function transaction(mode, work) {
        return new Promise(function (ok, no) {
            var tx = db.transaction(["snaps", "images"], mode), value;
            tx.oncomplete = function () { ok(value); };
            tx.onerror = tx.onabort = function () { no(tx.error || new Error("falha ao gravar")); };
            Promise.resolve(work(tx.objectStore("snaps"), tx.objectStore("images"))).then(function (v) { value = v; }, function (e) { try { tx.abort(); } catch (x) {} no(e); });
        });
    }
    function allSnapshots() {
        if (!db) {
            try { var one = JSON.parse(localStorage.getItem(FALLBACK_KEY) || "null"); return Promise.resolve(one ? [one] : []); } catch (e) { return Promise.resolve([]); }
        }
        return transaction("readonly", function (snaps) { return request(snaps.getAll()); });
    }
    function enqueue(job) {
        var run = queue.then(function () { return disabled ? null : job(); });
        queue = run.catch(function (error) {
            console.error("Cópia de segurança:", error);
            if (!warned) { warned = true; showNotification("Não consegui guardar a cópia automática (pode faltar espaço). Salve o projeto e exporte um backup.", 9000); }
        });
        return run;
    }

    function imagesFor(stateString) {
        var found = [];
        B.eachShape(JSON.parse(stateString), function (shape) {
            if (typeof shape.src === "string" && shape.src.indexOf(IMAGE_REF_PREFIX) === 0) {
                var key = shape.src.slice(IMAGE_REF_PREFIX.length);
                if (imageRegistry.has(key)) found.push({ key: key, data: imageRegistry.get(key) });
            }
        });
        return found;
    }

    // Grava um retrato. replaceVid: atualiza a versão recente em vez de criar outra.
    function write(record, replaceVid) {
        var images = imagesFor(record.state);
        return enqueue(async function () {
            if (!db) { localStorage.setItem(FALLBACK_KEY, JSON.stringify(Object.assign({ vid: 1, images: images }, record))); return 1; }
            return transaction("readwrite", async function (snaps, imageStore) {
                var old = replaceVid ? await request(snaps.get(replaceVid)) : null;
                if (old && old.session === record.session && old.docKey === record.docKey && record.updatedAt - old.createdAt < VERSION_GAP) {
                    record.vid = old.vid; record.createdAt = old.createdAt;
                }
                for (var i = 0; i < images.length; i++) if (!(await request(imageStore.getKey(images[i].key)))) imageStore.put(images[i]);
                var vid = await request(snaps.put(record));
                var all = await request(snaps.getAll());
                var drop = B.versionsToPrune(all, PER_DOC, MAX_DOCS);
                drop.forEach(function (id) { snaps.delete(id); });
                if (drop.length) await collectGarbage(all.filter(function (s) { return drop.indexOf(s.vid) === -1; }), imageStore);
                return vid;
            });
        });
    }
    async function collectGarbage(remaining, imageStore) {
        var used = new Set();
        remaining.forEach(function (s) { B.eachShape(JSON.parse(s.state), function (shape) { if (typeof shape.src === "string") used.add(shape.src.slice(IMAGE_REF_PREFIX.length)); }); });
        var keys = await request(imageStore.getAllKeys());
        keys.forEach(function (key) { if (!used.has(key)) imageStore.delete(key); });
    }
    // Falha aqui nunca pode virar "erro ao salvar o projeto": o aviso sai pela fila.
    function updateWhere(test, change) {
        return enqueue(function () {
            if (!db) {
                var one = JSON.parse(localStorage.getItem(FALLBACK_KEY) || "null");
                if (one && test(one)) { if (change(one) === null) localStorage.removeItem(FALLBACK_KEY); else localStorage.setItem(FALLBACK_KEY, JSON.stringify(one)); }
                return null;
            }
            return transaction("readwrite", async function (snaps, imageStore) {
                var all = await request(snaps.getAll()), remaining = [], removed = false;
                all.forEach(function (s) {
                    if (!test(s)) { remaining.push(s); return; }
                    if (change(s) === null) { snaps.delete(s.vid); removed = true; }
                    else { snaps.put(s); remaining.push(s); }
                });
                if (removed) await collectGarbage(remaining, imageStore);
            });
        }).catch(function () { return null; });
    }

    // ---------- salvamento automático ----------
    function docKey() { return currentProjectId || untitled; }
    function savedProject(id) { return id ? getSavedProjects().find(function (p) { return p.id === id; }) : null; }
    function hash(text) { return String(hashImageSource(text)); }

    // Lê o editor na hora (síncrono) e agenda a gravação. Não grava se nada mudou.
    function capture() {
        if (disabled || !Store.ready || studioSafetyApi.starting || saveInProgress) return Promise.resolve();
        var key = docKey(), jobs = [];
        if (lastKey && lastKey !== key) jobs.push(settle(lastKey));
        lastKey = key;
        if (!hasUnsavedChanges()) {
            if (lastWritten[key] !== undefined) { delete lastWritten[key]; jobs.push(settle(key)); }
            return Promise.all(jobs);
        }
        var state = serializeState();
        if (lastWritten[key] === state) return Promise.all(jobs);
        lastWritten[key] = state;
        var project = savedProject(currentProjectId), now = Date.now();
        jobs.push(write({
            docKey: key, projectId: currentProjectId || null, kind: "auto", session: session, pending: true,
            name: (project && project.name) || logoName.value.trim() || "Trabalho sem nome",
            createdAt: now, updatedAt: now, state: state, base: project ? hash(JSON.stringify(project.state)) : null
        }, lastVid[key]).then(function (vid) { lastVid[key] = vid; }, function () { delete lastWritten[key]; }));
        return Promise.all(jobs);
    }
    // O documento foi salvo ou deixado de propósito: a cópia continua nas versões, mas não é mais oferecida.
    function settle(key) {
        return updateWhere(function (s) { return s.docKey === key && s.session === session && s.pending; }, function (s) { s.pending = false; });
    }

    var baseSetCurrent = setCurrentProject;
    setCurrentProject = function (id) {
        var before = docKey();
        baseSetCurrent.apply(this, arguments);
        if (!id) { untitled = "novo-" + session + "-" + (++untitledCount); return; }
        if (saveInProgress && before !== id) { // primeiro salvamento: as versões passam a ser do projeto
            updateWhere(function (s) { return s.docKey === before; }, function (s) { s.docKey = id; s.projectId = id; s.pending = false; });
            delete lastWritten[before]; lastKey = id;
        }
    };
    var baseSave = Store.save;
    Store.save = async function (project, options) {
        var previous = savedProject(project.id);
        if (previous && JSON.stringify(previous.state) !== JSON.stringify(project.state)) {
            try {
                if (Store.backend === "idb") await idbLoadImagesFor(previous.state);
                var now = Date.now(), state = JSON.stringify(tokenizeState(cloneJSON(previous.state)));
                await write({ docKey: project.id, projectId: project.id, kind: "antes-de-salvar", session: session, pending: false, name: previous.name, createdAt: now, updatedAt: now, state: state, base: null });
                delete lastVid[project.id];
            } catch (error) { console.error("Não foi possível guardar a versão anterior:", error); }
        }
        var result = await baseSave.apply(this, arguments);
        if (!(options && options.keepPosition)) { // renomear não salva o que está em edição
            await settle(project.id); // só desta aba: a recuperação de outra aba continua valendo
            delete lastWritten[project.id];
        }
        return result;
    };
    var baseRemove = Store.remove;
    Store.remove = async function (id) {
        await baseRemove.apply(this, arguments);
        await updateWhere(function (s) { return s.docKey === id || s.projectId === id; }, function () { return null; });
        delete lastVid[id]; delete lastWritten[id];
    };
    // Antes de trocar de documento, guarda o que está na tela.
    var basePrepare = Store.prepareToOpen;
    Store.prepareToOpen = async function () { capture(); return basePrepare.apply(this, arguments); };
    var baseApplyTemplate = applyLibraryTemplate;
    applyLibraryTemplate = function () { capture(); return baseApplyTemplate.apply(this, arguments); };

    // ---------- abrir uma cópia de segurança ----------
    async function loadImages(snapshot) {
        var missing = [];
        B.eachShape(JSON.parse(snapshot.state), function (shape) {
            if (typeof shape.src === "string" && shape.src.indexOf(IMAGE_REF_PREFIX) === 0 && !imageRegistry.has(shape.src.slice(IMAGE_REF_PREFIX.length))) missing.push(shape.src.slice(IMAGE_REF_PREFIX.length));
        });
        if (!missing.length) return;
        var rows = db ? await transaction("readonly", function (snaps, imageStore) { return Promise.all(missing.map(function (k) { return request(imageStore.get(k)); })); }) : (snapshot.images || []);
        rows.forEach(function (row) { if (row && !imageRegistry.has(row.key)) { imageRegistry.set(row.key, row.data); imageSourceKeys.set(row.data, row.key); } });
    }
    // Só volta a ser o mesmo projeto se ele não mudou desde a cópia; senão abre como cópia, sem tocar no salvo.
    async function openSnapshot(snapshot, asCopy) {
        await loadImages(snapshot);
        expandState(JSON.parse(snapshot.state)); // falha antes de mexer no editor
        var project = savedProject(snapshot.projectId);
        var link = !asCopy && project && snapshot.base === hash(JSON.stringify(project.state));
        await capture();
        setCurrentProject(link ? project.id : null);
        resetPagesAndFolders();
        restoreState(snapshot.state);
        resetHistory();
        savedSnapshot = null;
        openStudioEditor();
        var handled = true;
        if (!asCopy) { // a cópia antiga só deixa de ser oferecida depois que a nova estiver gravada
            studioSafetyApi.starting = false;
            await capture();
            handled = lastWritten[docKey()] !== undefined;
        }
        if (handled) await updateWhere(function (s) { return s.vid === snapshot.vid; }, function (s) { s.pending = false; });
        showNotification(link ? "Trabalho recuperado. Use Salvar para atualizar o projeto." : "Aberto como cópia: o projeto salvo não foi alterado. Use Salvar para guardar.", 7000);
    }

    async function liveSessions() {
        var live = [session];
        try {
            var state = await navigator.locks.query();
            state.held.forEach(function (lock) { if (lock.name.indexOf("sd-session-") === 0) live.push(lock.name.slice(11)); });
        } catch (e) { /* navegador sem Web Locks */ }
        return live;
    }

    async function offerRecovery() {
        var candidate = B.recoveryCandidate(await allSnapshots(), await liveSessions(), function (id) {
            var p = savedProject(id); return p ? JSON.stringify(p.state) : null;
        });
        if (!candidate) return false;
        var project = savedProject(candidate.projectId);
        var newer = project && candidate.base !== hash(JSON.stringify(project.state));
        var yes = await studioConfirm({
            title: "Recuperar trabalho não salvo?",
            message: '"' + candidate.name + '" tem alterações guardadas automaticamente em ' + new Date(candidate.updatedAt).toLocaleString("pt-BR") + "." +
                (newer ? " O projeto salvo mudou depois disso, então a recuperação abre como cópia." : " Nada é substituído até você salvar.") +
                " Se preferir depois, ela fica em Configurações → Versões automáticas.",
            confirmText: "Recuperar", cancelText: "Agora não"
        });
        if (yes) await openSnapshot(candidate, false);
        else await updateWhere(function (s) { return s.pending && s.docKey === candidate.docKey; }, function (s) { s.pending = false; });
        return true;
    }

    // ---------- painel de versões ----------
    function panel(title, build) {
        var backdrop = document.createElement("div"); backdrop.className = "studio-dialog-backdrop safety-panel";
        var box = document.createElement("div"); box.className = "studio-dialog"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", title);
        var h = document.createElement("h2"); h.textContent = title;
        var body = document.createElement("div"); body.className = "safety-list";
        var actions = document.createElement("div"); actions.className = "studio-dialog-actions";
        var close = document.createElement("button"); close.type = "button"; close.className = "studio-dialog-cancel"; close.textContent = "Fechar";
        function done() { backdrop.remove(); document.removeEventListener("keydown", onKey, true); }
        function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); done(); } }
        close.addEventListener("click", done); document.addEventListener("keydown", onKey, true);
        actions.appendChild(close); box.append(h, body, actions); backdrop.appendChild(box); document.body.appendChild(backdrop);
        build(body, done); close.focus();
    }
    async function showVersions(projectId) {
        await storageReadyPromise;
        await capture();
        var list = (await allSnapshots()).filter(function (s) { return !projectId || s.docKey === projectId; })
            .sort(function (a, b) { return b.updatedAt - a.updatedAt; }).slice(0, 60);
        panel("Versões automáticas", function (body, done) {
            var note = document.createElement("p");
            note.textContent = list.length ? "Cada versão abre como cópia. O projeto salvo não é alterado." : "Ainda não há versões guardadas.";
            body.appendChild(note);
            list.forEach(function (s) {
                var row = document.createElement("div"); row.className = "safety-row";
                var label = document.createElement("span"), name = document.createElement("strong"), when = document.createElement("small");
                name.textContent = s.name;
                when.textContent = new Date(s.updatedAt).toLocaleString("pt-BR") + (s.kind === "antes-de-salvar" ? " · antes de salvar" : " · automática");
                label.append(name, when);
                var openButton = document.createElement("button"); openButton.type = "button"; openButton.className = "settings-button"; openButton.textContent = "Abrir cópia";
                openButton.addEventListener("click", async function () {
                    done();
                    try { await openSnapshot(s, true); } catch (e) { showNotification("Não foi possível abrir essa versão."); }
                });
                row.append(label, openButton); body.appendChild(row);
            });
        });
    }

    // ---------- backup ----------
    function download(name, text) {
        var url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        var a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
    }
    function fileName(label) {
        var slug = String(label).normalize("NFD").replace(/[^a-zA-Z0-9 _-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "projeto";
        return "studio-backup-" + slug + "-" + new Date().toISOString().slice(0, 10) + ".json";
    }
    async function exportProjects(projects, label) {
        var good = [], bad = [];
        for (var i = 0; i < projects.length; i++) {
            try {
                if (Store.backend === "idb") await idbLoadImagesFor(projects[i].state);
                var copy = Object.assign({}, projects[i], { state: tokenizeState(cloneJSON(projects[i].state)) });
                // O mesmo exame da restauração: nunca entregar um arquivo que depois seria recusado.
                B.parseBackup(JSON.stringify(B.buildBackup([copy], function (k) { return imageRegistry.get(k); })));
                good.push(copy);
            } catch (e) { bad.push(projects[i].name); }
        }
        if (!good.length) { showNotification(bad.length ? "Não foi possível montar o backup de: " + bad.join(", ") + "." : "Não há projetos salvos para exportar."); return null; }
        var data = B.buildBackup(good, function (k) { return imageRegistry.get(k); });
        if (window.StudioFonts) { var used = await window.StudioFonts.forProjects(good); if (used.length) data.fonts = used; }
        var text = JSON.stringify(data);
        if (text.length > B.LIMITS.fileChars) { showNotification("Backup grande demais para ser restaurado. Exporte os projetos um a um em Meus projetos.", 9000); return null; }
        download(fileName(label), text);
        showNotification("Backup gerado com " + good.length + " projeto(s)." + (bad.length ? " Ficaram de fora: " + bad.join(", ") + "." : ""), bad.length ? 9000 : 4000);
        return text;
    }
    async function exportAll() { await storageReadyPromise; await Store.reload(); return exportProjects(getSavedProjects(), "todos"); }
    async function exportOne(id) { await storageReadyPromise; await Store.reload(); var p = savedProject(id); return p ? exportProjects([p], p.name) : null; }
    // O que está na tela, mesmo que ainda não tenha sido salvo.
    async function exportCurrent() {
        await storageReadyPromise;
        var p = savedProject(currentProjectId), name = (p && p.name) || logoName.value.trim() || "Projeto";
        var thumb = await makeProjectThumbnail();
        return exportProjects([{ name: name, updatedAt: new Date().toLocaleString("pt-BR"), thumb: thumb, state: JSON.parse(serializeState()) }], name);
    }

    // Valida tudo, grava como projetos novos e desfaz o que gravou se algo falhar no meio.
    async function importText(text) {
        await storageReadyPromise;
        var backup = B.parseBackup(text);
        await Store.reload();
        var existing = getSavedProjects(), added = [], skipped = 0;
        var prepared = backup.projects.map(function (p) {
            var state = JSON.parse(JSON.stringify(p.state));
            B.eachShape(state, function (shape) {
                if (typeof shape.src === "string" && shape.src.indexOf(IMAGE_REF_PREFIX) === 0) shape.src = backup.images[shape.src.slice(IMAGE_REF_PREFIX.length)];
            });
            return { name: p.name.trim().slice(0, 80), thumb: p.thumb || "", updatedAt: p.updatedAt, state: tokenizeState(state) };
        });
        try {
            for (var i = prepared.length - 1; i >= 0; i--) { // de trás para frente: mantém a ordem da lista
                var item = prepared[i], json = JSON.stringify(item.state);
                if (existing.some(function (e) { return e.name === item.name && JSON.stringify(e.state) === json; })) { skipped++; continue; }
                var taken = getSavedProjects();
                var name = item.name;
                if (taken.some(function (e) { return e.name === name; })) name = name.slice(0, 66) + " (restaurado)";
                var record = { id: generateProjectId(taken), name: name, updatedAt: String(item.updatedAt || new Date().toLocaleString("pt-BR")).slice(0, 40), state: item.state, thumb: item.thumb };
                await Store.save(record);
                added.push(record.id);
            }
        } catch (error) {
            for (var j = 0; j < added.length; j++) { try { await Store.remove(added[j]); } catch (e) { console.error(e); } }
            throw error;
        }
        renderDashboardProjects("homeProjects", 10);
        renderDashboardProjects("allProjects");
        var fontResult = window.StudioFonts ? await window.StudioFonts.restore(backup.fonts) : { added: 0, errors: [] };
        return { added: added.length, skipped: skipped, fonts: fontResult.added, fontErrors: fontResult.errors };
    }
    function chooseBackup() {
        var input = document.createElement("input"); input.type = "file"; input.accept = ".json,application/json"; input.id = "backupFile"; input.hidden = true;
        document.body.appendChild(input);
        input.addEventListener("change", async function () {
            var file = input.files[0]; input.remove();
            if (!file) return;
            try {
                if (file.size > B.LIMITS.fileChars) throw new Error("o arquivo é grande demais");
                var result = await importText(await file.text());
                await studioAlert({ title: "Backup restaurado", message: result.added + " projeto(s) adicionado(s)." + (result.skipped ? " " + result.skipped + " já existiam iguais e foram ignorados." : "") + " Nenhum projeto existente foi substituído." + (result.fonts ? " " + result.fonts + " fonte(s) restaurada(s)." : "") + (result.fontErrors.length ? " Fontes não restauradas: " + result.fontErrors.join("; ") + "." : "") });
            } catch (error) {
                await studioAlert({ title: "Não foi possível restaurar", message: "Nada foi alterado. Motivo: " + (error && error.message ? error.message : "erro desconhecido") + "." });
            }
        });
        input.click();
    }

    // ---------- interface ----------
    function button(label, onClick) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = label; b.addEventListener("click", onClick); return b;
    }
    var baseRender = renderDashboardProjects;
    renderDashboardProjects = async function (containerId) {
        await baseRender.apply(this, arguments);
        if (containerId !== "allProjects") return;
        document.querySelectorAll("#allProjects .project-card[data-project-id]").forEach(function (card) {
            var actions = card.querySelector(".project-card-actions");
            if (actions.querySelector("[data-safety]")) return;
            var id = card.dataset.projectId;
            var b = button("Backup", function () { exportOne(id); }); b.dataset.safety = "backup";
            var v = button("Versões", function () { showVersions(id); }); v.dataset.safety = "versions";
            actions.append(b, v);
        });
    };
    [["backupAll", exportAll], ["backupRestore", chooseBackup], ["settingsBackupAll", exportAll], ["settingsBackupRestore", chooseBackup], ["settingsVersions", function () { showVersions(null); }],
        ["safetyBackup", exportCurrent], ["safetyVersions", function () { showVersions(null); }]]
        .forEach(function (pair) { var el = document.getElementById(pair[0]); if (el) el.addEventListener("click", pair[1]); });

    var studioSafetyApi = {
        starting: true, capture: capture, showVersions: showVersions, exportAll: exportAll, exportOne: exportOne, exportCurrent: exportCurrent,
        importText: importText, chooseBackup: chooseBackup, snapshots: allSnapshots,
        destroy: function () {
            disabled = true;
            try { localStorage.removeItem(FALLBACK_KEY); } catch (e) { /* segue */ }
            if (db) { db.close(); db = null; }
            return new Promise(function (ok) {
                try { var r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = r.onerror = r.onblocked = ok; setTimeout(ok, 1500); } catch (e) { ok(); }
            });
        }
    };
    window.StudioSafety = studioSafetyApi;

    studioSafetyApi.ready = storageReadyPromise.then(async function () {
        try { db = await open(); } catch (error) { console.error("Cópias de segurança só no armazenamento simples:", error); }
        try { await offerRecovery(); } catch (error) { console.error("Recuperação:", error); }
        studioSafetyApi.starting = false;
        renderDashboardProjects("allProjects");
        setInterval(capture, INTERVAL);
        document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") capture(); });
        window.addEventListener("pagehide", function () { capture(); });
    });
})();
