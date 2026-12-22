/* Copia dell'app nel telefono: si apre anche senza rete. V cambia da sola a ogni versione (build.py).
   I file stanno in IndexedDB e non nella Cache del browser, perché altre app dello stesso indirizzo potrebbero svuotarla. */
const V = "rilievo-0.2-a56ea021", FILE = ["index.html", "app.js", "comune.js", "manifest.webmanifest", "icona-180.png", "icona-512.png", "pdf.min.mjs", "pdf.worker.min.mjs"];
let db;
const apri = () => db ||= new Promise((ok, no) => { const r = indexedDB.open("rilievo-app", 1); r.onupgradeneeded = () => r.result.createObjectStore("file"); r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; });
const op = async (modo, f) => { const d = await apri(); return new Promise((ok, no) => { const t = d.transaction("file", modo), r = f(t.objectStore("file")); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); };
async function installa() {
  const letti = await Promise.all(FILE.map(async f => { const r = await fetch(new Request(f, { cache: "reload" })); if (!r.ok) throw new Error(f + ": " + r.status); return [V + "/" + f, { tipo: r.headers.get("Content-Type") || "application/octet-stream", dati: await r.arrayBuffer() }]; }));
  await op("readwrite", s => { for (const [k, v] of letti) s.put(v, k); });
}
self.addEventListener("install", e => e.waitUntil(installa().then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(op("readwrite", s => { const r = s.openKeyCursor(); r.onsuccess = () => { const c = r.result; if (!c) return; if (!String(c.key).startsWith(V + "/")) s.delete(c.key); c.continue(); }; }).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const base = new URL("./", self.location).href, u = e.request.url.split(/[?#]/)[0]; if (e.request.method !== "GET" || !u.startsWith(base)) return;
  const f = u.slice(base.length) || "index.html"; if (!FILE.includes(f)) return;
  e.respondWith(op("readonly", s => s.get(V + "/" + f)).catch(() => null).then(x => x ? new Response(x.dati, { headers: { "Content-Type": x.tipo } }) : fetch(e.request)));
});
