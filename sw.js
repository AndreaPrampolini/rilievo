/* Copia dell'app nel telefono: si apre anche senza rete. Cambiare V a ogni versione. */
const V = "rilievo-0.1-4ee3e788", FILE = ["./", "index.html", "app.js", "comune.js", "manifest.webmanifest", "icona-180.png", "icona-512.png", "pdf.min.mjs", "pdf.worker.min.mjs"];
self.addEventListener("install", e => e.waitUntil(caches.open(V).then(c => c.addAll(FILE.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("rilievo-") && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => { if (e.request.method === "GET" && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
