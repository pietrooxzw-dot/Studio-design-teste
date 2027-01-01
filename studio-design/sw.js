// Funcionamento offline. Guarda só os arquivos do editor; nunca toca em projetos (IndexedDB) nem na API.
// O build troca o marcador da versão por um resumo do conteúdo: arquivo mudou, cache novo.
const BUILD_ID = "__BUILD_ID__";
const PREFIX = "studio-design-shell-";
const CACHE = PREFIX + BUILD_ID;
const FILES = [
    "./", "index.html", "style.css", "script.js", "studio-fonts.js", "studio-outlines.js", "vendor/opentype.min.js", "vendor/opentype.LICENSE.txt", "studio-backup.js", "reliability.js", "pwa.js",
    "studio-intelligence.css", "studio-intelligence.js", "manifest.webmanifest",
    "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
    // Tudo ou nada: um arquivo que falhe (ou um redirecionamento para tela de login) mantém a versão atual.
    event.waitUntil(caches.open(CACHE).then(function (cache) {
        return Promise.all(FILES.map(async function (file) {
            const response = await fetch(file, { cache: "no-cache" });
            if (!response.ok || response.redirected) throw new Error("Falha ao guardar " + file);
            await cache.put(file, response);
        }));
    }));
});

self.addEventListener("activate", function (event) {
    event.waitUntil(caches.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k.startsWith(PREFIX) && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); }));
});

// A versão nova só assume quando o usuário pede: nada troca no meio de uma edição.
self.addEventListener("message", function (event) {
    if (event.data === "atualizar") self.skipWaiting();
});

self.addEventListener("fetch", function (event) {
    const request = event.request, url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.includes("/api/")) return;
    if (url.searchParams.has("entrar")) return; // novo login no Preview protegido
    const scope = new URL(self.registration.scope).pathname;
    let path = url.pathname.startsWith(scope) ? url.pathname.slice(scope.length) : null;
    if (path === "") path = "./";
    if (path === null || !FILES.includes(path)) return;
    event.respondWith(caches.open(CACHE).then(async function (cache) {
        return (await cache.match(path)) || fetch(request);
    }));
});
