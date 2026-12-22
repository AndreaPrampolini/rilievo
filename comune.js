/* Rilievo: parte comune a telefono e PC (tipologie, id, nitidezza, zip, DXF). */
(function (root) {
"use strict";
const VERSIONE = "0.2";

/* ---------- tipologie ----------
   layer e colore ACI seguono lo standard CAD dello studio; «daConfermare» = layer non presente nello standard */
const FOTO_BASE = [{ k: "vista", nome: "Vista dell'oggetto" }, { k: "altro", nome: "Altra foto", piu: true }];
const TIPI = [
  { k: "quadro", nome: "Quadro elettrico", sigla: "QE", tavola: "Forza motrice", layer: "Quadri", aci: 40, col: "#c2410c",
    campi: [["alimentazione", "Alimentato da"], ["ubicazione", "Ubicazione"], ["file", "Numero di file"], ["tensione", "Tensione / poli"], ["ip", "Grado IP"]],
    foto: [{ k: "insieme", nome: "Quadro intero" }, { k: "fila", nome: "Fila di apparecchi", piu: true, moduli: true, aiuto: "Una foto per fila, telefono in orizzontale. Se la leva copre la scritta, scatta anche dal basso." },
      { k: "targa", nome: "Targa del quadro" }, { k: "etichette", nome: "Etichette o elenco circuiti", piu: true },
      { k: "scatolato", nome: "Targa e regolazioni di uno scatolato", piu: true, facoltativa: true }, { k: "altro", nome: "Altra foto", piu: true, facoltativa: true }],
    obbligatori: ["insieme", "fila"] },
  { k: "quadroprese", nome: "Quadro prese", sigla: "GP", tavola: "Forza motrice", layer: "Fm", aci: 5, col: "#1d4ed8",
    campi: [["prese", "Prese (tipo e numero)"], ["alimentazione", "Quadro e circuito"], ["cavo", "Cavo"], ["altezza", "Altezza (m)"], ["ip", "Grado IP"]],
    foto: [{ k: "insieme", nome: "Fronte del gruppo" }, { k: "fila", nome: "Protezioni da vicino", piu: true, moduli: true }, { k: "altro", nome: "Altra foto", piu: true, facoltativa: true }], obbligatori: ["insieme"] },
  { k: "presa", nome: "Presa", sigla: "P", tavola: "Forza motrice", layer: "Fm", aci: 5, col: "#2563eb",
    campi: [["tipo", "Tipo"], ["poli", "Poli e corrente"], ["altezza", "Altezza (m)"], ["circuito", "Quadro e circuito"]], foto: FOTO_BASE },
  { k: "macchina", nome: "Alimentazione macchina", sigla: "AL", tavola: "Forza motrice", layer: "Fm", aci: 5, col: "#4338ca",
    campi: [["macchina", "Macchina o utenza"], ["tensione", "Tensione e poli"], ["potenza", "Potenza o corrente"], ["allaccio", "Tipo di allaccio"], ["protezione", "Sezionatore o protezione locale"], ["circuito", "Quadro e circuito"]],
    foto: [{ k: "targa", nome: "Targa della macchina" }, { k: "allaccio", nome: "Punto di allaccio" }, { k: "altro", nome: "Altra foto", piu: true, facoltativa: true }], obbligatori: ["targa"] },
  { k: "luce", nome: "Apparecchio di illuminazione", sigla: "L", tavola: "Illuminazione", layer: "Luce", aci: 1, col: "#dc2626",
    campi: [["tipo", "Tipo"], ["potenza", "Potenza"], ["comando", "Comando associato"], ["circuito", "Quadro e circuito"]], foto: FOTO_BASE },
  { k: "comando", nome: "Comando luci", sigla: "C", tavola: "Illuminazione", layer: "Luce", aci: 1, col: "#b91c1c",
    campi: [["tipo", "Tipo"], ["comanda", "Cosa comanda"], ["altezza", "Altezza (m)"]], foto: FOTO_BASE },
  { k: "sicurezza", nome: "Illuminazione di sicurezza", sigla: "E", tavola: "Illuminazione", layer: "Luce_Sicurezza", aci: 81, col: "#4d7c0f",
    campi: [["tipo", "Tipo"], ["autonomia", "Autonomia"], ["circuito", "Quadro e circuito"]], foto: FOTO_BASE },
  { k: "conduttura", nome: "Canale o tubazione", sigla: "CD", tavola: "Forza motrice", layer: "Canali", aci: 4, col: "#0891b2", linea: true,
    campi: [["tipo", "Canale, tubo o passerella"], ["dimensioni", "Dimensioni"], ["altezza", "Altezza (m)"], ["riempimento", "Riempimento"]], foto: FOTO_BASE },
  { k: "scatola", nome: "Scatola di derivazione", sigla: "SD", tavola: "Forza motrice", layer: "Scatole", aci: 7, col: "#525252",
    campi: [["dimensioni", "Dimensioni"], ["contenuto", "Contenuto"]], foto: FOTO_BASE },
  { k: "terra", nome: "Impianto di terra", sigla: "T", tavola: "Forza motrice", layer: "Terra", aci: 94, col: "#15803d", daConfermare: true,
    campi: [["tipo", "Dispersore, pozzetto, collettore"], ["sezione", "Sezione conduttore"]], foto: FOTO_BASE },
  { k: "sgancio", nome: "Pulsante di sgancio", sigla: "PS", tavola: "Forza motrice", layer: "ANTINCEN", aci: 210, col: "#be185d",
    campi: [["agisce", "Su cosa agisce"]], foto: FOTO_BASE },
  { k: "dati", nome: "Dati e telefonia", sigla: "D", tavola: "Impianti speciali", layer: "A1_Tv_Cit_Tel", aci: 84, col: "#65a30d",
    campi: [["tipo", "Tipo"], ["rack", "Rack di origine"]], foto: FOTO_BASE },
  { k: "incendio", nome: "Rivelazione incendi", sigla: "RI", tavola: "Impianti speciali", layer: "Rivelazione_Incendi", aci: 10, col: "#e11d48", daConfermare: true,
    campi: [["tipo", "Tipo"], ["zona", "Zona o loop"]], foto: FOTO_BASE },
  { k: "allarme", nome: "Antintrusione", sigla: "AI", tavola: "Impianti speciali", layer: "Antintrusione", aci: 40, col: "#a16207",
    campi: [["tipo", "Tipo"], ["zona", "Zona"]], foto: FOTO_BASE },
  { k: "altro", nome: "Altro", sigla: "X", tavola: "Forza motrice", layer: "Rilievo_Altro", aci: 8, col: "#57534e", daConfermare: true,
    campi: [["descrizione", "Descrizione"]], foto: FOTO_BASE }
];
const TIPO = Object.fromEntries(TIPI.map(t => [t.k, t]));
const STATI = [["visto", "Visto"], ["foto", "Letto dalla foto"], ["riferito", "Dichiarato da altri"], ["nonverificabile", "Non verificabile"]];

/* ---------- id, date, nomi ---------- */
const B36 = "0123456789abcdefghijklmnopqrstuvwxyz";
function nuovoId(p) { const a = crypto.getRandomValues(new Uint8Array(8)); let s = ""; for (const b of a) s += B36[b % 36]; return p + "-" + Date.now().toString(36) + s; }
const slug = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const cartellaRilievo = r => (slug(r.titolo) || "rilievo") + "_" + r.id.slice(-6);
/** prossima sigla libera per tipo: QE1, QE2… */
function prossimoCodice(oggetti, tipo) {
  const s = TIPO[tipo].sigla, re = new RegExp("^" + s + "(\\d+)$"); let n = 0;
  for (const o of oggetti) { const m = !o.eliminato && re.exec(o.codice || ""); if (m) n = Math.max(n, +m[1]); }
  return s + (n + 1);
}
/** ciò che manca a un oggetto prima di poterlo consegnare */
function mancanti(o, foto) {
  const t = TIPO[o.tipo], out = [], mie = foto.filter(f => f.oggetto === o.id && !f.eliminata);
  for (const k of (t.obbligatori || ["vista"])) if (!mie.some(f => f.slot === k)) out.push("Foto: " + t.foto.find(f => f.k === k).nome);
  if (mie.some(f => f.esito === "mossa")) out.push("Foto poco nitida da rivedere");
  for (const [k, n] of t.campi) { const d = o.dati && o.dati[k]; if (!d || (!d.v && d.stato !== "nonverificabile")) out.push(n); }
  return out;
}

/* ---------- nitidezza ----------
   Confronto con una copia sfocata (Crété e altri, 2007): se sfocando di nuovo cambia poco, la foto era già sfocata.
   0 = nitida, 1 = sfocata. Si misura a risoluzione piena su riquadri con abbastanza dettaglio. */
function sfocaturaGrigi(g, w, h) {
  const K = 9, r = 4; let max = 0;
  for (const vert of [false, true]) {
    let D = 0, V = 0;
    const st = vert ? w : 1, nl = vert ? w : h, np = vert ? h : w, sl = vert ? 1 : w;
    for (let l = 0; l < nl; l++) {
      const b = l * sl; let s = 0, prec = 0;
      for (let i = 0; i < K; i++) s += g[b + i * st];
      prec = s / K;
      for (let p = r + 1; p < np - r; p++) {
        s += g[b + (p + r) * st] - g[b + (p - r - 1) * st];
        const m = s / K, d = Math.abs(g[b + p * st] - g[b + (p - 1) * st]), db = Math.abs(m - prec);
        D += d; if (d > db) V += d - db; prec = m;
      }
    }
    if (D > 0) max = Math.max(max, (D - V) / D);
  }
  return max;
}
const SOGLIA_MOSSA = 0.42;       // provvisoria: da tarare con foto dell'iPhone 16 Pro Max
const MIN_PX_MODULO = 130;       // ricavato dalle prove di lettura
/** sorgente: ImageBitmap o canvas o img → { sfocatura, esito } */
function misuraNitidezza(img, w, h) {
  const L = Math.min(384, w, h), c = document.createElement("canvas"); c.width = c.height = L;
  const x = c.getContext("2d", { willReadFrequently: true }), ris = [];
  for (const fy of [0.2, 0.4, 0.6, 0.8]) for (const fx of [0.15, 0.32, 0.5, 0.68, 0.85]) {
    x.drawImage(img, Math.max(0, Math.min(w - L, fx * w - L / 2)), Math.max(0, Math.min(h - L, fy * h - L / 2)), L, L, 0, 0, L, L);
    const d = x.getImageData(0, 0, L, L).data, g = new Float32Array(L * L); let m = 0, q = 0;
    for (let i = 0; i < g.length; i++) { g[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]; m += g[i]; q += g[i] * g[i]; }
    m /= g.length; const sd = Math.sqrt(Math.max(0, q / g.length - m * m));
    if (sd > 12) ris.push(sfocaturaGrigi(g, L, L));
  }
  c.width = c.height = 0;
  if (ris.length < 2) return { sfocatura: null, esito: "incerta" };
  ris.sort((a, b) => a - b); const v = ris[Math.floor(ris.length * 0.3)];
  return { sfocatura: +v.toFixed(3), esito: v > SOGLIA_MOSSA ? "mossa" : "nitida" };
}

/* ---------- impronta dei file come la calcola Dropbox ---------- */
async function improntaDropbox(blob) {
  const B = 4 * 1024 * 1024, parti = [];
  for (let i = 0; i < blob.size; i += B) parti.push(new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.slice(i, i + B).arrayBuffer())));
  const t = new Uint8Array(parti.length * 32); parti.forEach((p, i) => t.set(p, i * 32));
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", t))].map(b => b.toString(16).padStart(2, "0")).join("");
}

/* ---------- zip senza compressione (le foto sono già compresse) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u) { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
/** file: [{ nome, blob }] → Blob; legge un file alla volta per non riempire la memoria */
async function creaZip(file, avanza) {
  const enc = new TextEncoder(), parti = [], centro = []; let off = 0, n = 0;
  for (const f of file) {
    const nome = enc.encode(f.nome), crc = crc32(new Uint8Array(await f.blob.arrayBuffer())), len = f.blob.size;
    const testa = (firma, extra) => { const d = new DataView(new ArrayBuffer(extra ? 46 : 30)); let p = 0; const w2 = v => { d.setUint16(p, v, true); p += 2; }, w4 = v => { d.setUint32(p, v, true); p += 4; };
      w4(firma); if (extra) w2(20); w2(20); w2(0x0800); w2(0); w2(0); w2(0x21); w4(crc); w4(len); w4(len); w2(nome.length); w2(0);
      if (extra) { w2(0); w2(0); w2(0); w4(0); w4(off); } return d.buffer; };
    parti.push(testa(0x04034b50), nome, f.blob); centro.push(testa(0x02014b50, true), nome);
    off += 30 + nome.length + len; if (avanza) avanza(++n, file.length);
  }
  const dim = centro.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  if (off + dim > 0xFFFFFFFF || file.length > 65535) throw new Error("Pacchetto oltre 4 GB: invia le foto con Dropbox.");
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, file.length, true); e.setUint16(10, file.length, true); e.setUint32(12, dim, true); e.setUint32(16, off, true);
  return new Blob([...parti, ...centro, e.buffer], { type: "application/zip" });
}
async function leggiZip(blob) {
  const coda = new DataView(await blob.slice(Math.max(0, blob.size - 65557)).arrayBuffer()); let i = coda.byteLength - 22;
  while (i >= 0 && coda.getUint32(i, true) !== 0x06054b50) i--;
  if (i < 0) throw new Error("Il file non è un pacchetto ZIP valido.");
  const n = coda.getUint16(i + 10, true), dim = coda.getUint32(i + 12, true), off = coda.getUint32(i + 16, true);
  const c = new DataView(await blob.slice(off, off + dim).arrayBuffer()), dec = new TextDecoder(), out = new Map(); let p = 0;
  for (let k = 0; k < n; k++) {
    const met = c.getUint16(p + 10, true), lz = c.getUint32(p + 20, true), ln = c.getUint16(p + 28, true), lx = c.getUint16(p + 30, true), lc = c.getUint16(p + 32, true), o = c.getUint32(p + 42, true);
    const nome = dec.decode(new Uint8Array(c.buffer, p + 46, ln)); p += 46 + ln + lx + lc;
    if (nome.endsWith("/")) continue;
    const l = new DataView(await blob.slice(o, o + 30).arrayBuffer()), ini = o + 30 + l.getUint16(26, true) + l.getUint16(28, true);
    let b = blob.slice(ini, ini + lz);
    if (met === 8) b = await new Response(b.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
    else if (met !== 0) throw new Error("Compressione non gestita in " + nome);
    out.set(nome, b);
  }
  return out;
}

/* ---------- geometria ----------
   x,y di un oggetto sono frazioni 0..1 dell'immagine della planimetria (origine in alto a sinistra) */
function aMondo(pl) {
  if (pl.dxf) return (x, y) => [pl.dxf.x0 + x * pl.w / pl.dxf.k, pl.dxf.y1 - y * pl.h / pl.dxf.k];
  if (pl.scala && pl.scala.m > 0) { const s = pl.scala, f = s.m / Math.hypot((s.x2 - s.x1) * pl.w, (s.y2 - s.y1) * pl.h); return (x, y) => [x * pl.w * f, (1 - y) * pl.h * f]; }
  return null;
}
/** dove mostrare la sigla: per i percorsi a metà del tratto più lungo, per non coprire il quadro da cui partono */
function puntoSigla(o) { if (!o.punti || o.punti.length < 2) return [o.x, o.y]; let m = -1, r = o.punti[0]; for (let i = 1; i < o.punti.length; i++) { const a = o.punti[i - 1], b = o.punti[i], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d > m) { m = d; r = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; } } return r; }
const perMetro = pl => pl.dxf ? (pl.dxf.perMetro || 1) : 1;
function lunghezza(o, pl) {
  const f = aMondo(pl); if (!f || !o.punti || o.punti.length < 2) return null;
  let s = 0; for (let i = 1; i < o.punti.length; i++) { const a = f(...o.punti[i - 1]), b = f(...o.punti[i]); s += Math.hypot(a[0] - b[0], a[1] - b[1]); }
  return s / perMetro(pl);
}

/* ---------- DXF R12 ---------- */
const testoDxf = s => String(s == null ? "" : s).replace(/[\r\n]+/g, " ").replace(/[^\x20-\x7e]/g, c => "\\U+" + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0"));
const SIMBOLI = { // primitive in metri, centrate sul punto di inserimento: L linea, C cerchio, A arco, S riempimento, T testo
  quadro: [["L", -.3, -.15, .3, -.15, .3, .15, -.3, .15, -.3, -.15], ["S", -.3, -.15, .3, -.15, -.3, .15]],
  quadroprese: [["L", -.25, -.18, .25, -.18, .25, .18, -.25, .18, -.25, -.18], ["A", 0, -.05, .12, 0, 180], ["L", 0, .07, 0, .18]],
  presa: [["A", 0, 0, .15, 0, 180], ["L", -.15, 0, .15, 0], ["L", 0, .15, 0, .28]],
  macchina: [["L", -.2, -.15, .2, -.15, 0, .2, -.2, -.15]],
  luce: [["C", 0, 0, .18], ["L", -.127, -.127, .127, .127], ["L", -.127, .127, .127, -.127]],
  comando: [["C", 0, 0, .07], ["L", .05, .05, .2, .2, .26, .14]],
  sicurezza: [["L", -.22, -.1, .22, -.1, .22, .1, -.22, .1, -.22, -.1], ["L", -.22, -.1, .22, .1], ["L", -.22, .1, .22, -.1]],
  scatola: [["L", -.1, -.1, .1, -.1, .1, .1, -.1, .1, -.1, -.1]],
  terra: [["L", 0, .2, 0, 0], ["L", -.18, 0, .18, 0], ["L", -.12, -.06, .12, -.06], ["L", -.05, -.12, .05, -.12]],
  sgancio: [["C", 0, 0, .15], ["C", 0, 0, .07]],
  dati: [["L", -.15, -.12, .15, -.12, 0, .15, -.15, -.12], ["L", 0, .15, 0, .27]],
  incendio: [["L", -.15, -.15, .15, -.15, .15, .15, -.15, .15, -.15, -.15], ["C", 0, 0, .08]],
  allarme: [["L", 0, -.18, .18, 0, 0, .18, -.18, 0, 0, -.18]],
  altro: [["C", 0, 0, .15]], conduttura: []
};
/** opz: { oggetti, planimetria, tavola: nome o null, scalaSimboli, testo: altezza in m } → testo DXF */
function creaDxf(opz) {
  const pl = opz.planimetria, f = aMondo(pl); if (!f) throw new Error("La planimetria «" + pl.nome + "» non ha la scala.");
  const um = perMetro(pl), sc = (opz.scalaSimboli || 1) * um, ht = (opz.testo || 0.16) * um, out = [];
  const g = (...a) => { for (let i = 0; i < a.length; i += 2) out.push(a[i], typeof a[i + 1] === "number" && a[i] >= 10 && a[i] < 60 ? +a[i + 1].toFixed(6) : a[i + 1]); };
  const ogg = opz.oggetti.filter(o => !o.eliminato && o.planimetria === pl.id && TIPO[o.tipo] && (!opz.tavola || TIPO[o.tipo].tavola === opz.tavola));
  const lay = new Map([["0", 7], ["testi", 254]]); ogg.forEach(o => lay.set(TIPO[o.tipo].layer, TIPO[o.tipo].aci));
  g(0, "SECTION", 2, "HEADER", 9, "$ACADVER", 1, "AC1009", 9, "$INSBASE", 10, 0, 20, 0, 30, 0, 0, "ENDSEC");
  g(0, "SECTION", 2, "TABLES", 0, "TABLE", 2, "LTYPE", 70, 1, 0, "LTYPE", 2, "CONTINUOUS", 70, 0, 3, "Solid line", 72, 65, 73, 0, 40, 0, 0, "ENDTAB");
  g(0, "TABLE", 2, "LAYER", 70, lay.size); for (const [n, c] of lay) g(0, "LAYER", 2, n, 70, 0, 62, c, 6, "CONTINUOUS"); g(0, "ENDTAB");
  g(0, "TABLE", 2, "STYLE", 70, 1, 0, "STYLE", 2, "STANDARD", 70, 0, 40, 0, 41, 1, 50, 0, 71, 0, 42, .2, 3, "txt", 4, "", 0, "ENDTAB", 0, "ENDSEC");
  g(0, "SECTION", 2, "BLOCKS");
  const usati = [...new Set(ogg.map(o => o.tipo))].filter(t => !TIPO[t].linea);
  for (const t of usati) {
    const n = "RIL_" + t.toUpperCase();
    g(0, "BLOCK", 8, "0", 2, n, 70, 2, 10, 0, 20, 0, 30, 0, 3, n);
    for (const p of SIMBOLI[t]) {
      if (p[0] === "L") for (let i = 1; i + 3 < p.length; i += 2) g(0, "LINE", 8, "0", 10, p[i], 20, p[i + 1], 30, 0, 11, p[i + 2], 21, p[i + 3], 31, 0);
      if (p[0] === "C") g(0, "CIRCLE", 8, "0", 10, p[1], 20, p[2], 30, 0, 40, p[3]);
      if (p[0] === "A") g(0, "ARC", 8, "0", 10, p[1], 20, p[2], 30, 0, 40, p[3], 50, p[4], 51, p[5]);
      if (p[0] === "S") g(0, "SOLID", 8, "0", 10, p[1], 20, p[2], 30, 0, 11, p[3], 21, p[4], 31, 0, 12, p[5], 22, p[6], 32, 0, 13, p[5], 23, p[6], 33, 0);
    }
    g(0, "ATTDEF", 8, "testi", 10, .3, 20, .2, 30, 0, 40, .16, 1, "", 3, "Codice", 2, "CODICE", 70, 0);
    g(0, "ATTDEF", 8, "testi", 10, .3, 20, 0, 30, 0, 40, .1, 1, "", 3, "Note", 2, "NOTE", 70, 1, 0, "ENDBLK", 8, "0");
  }
  g(0, "ENDSEC", 0, "SECTION", 2, "ENTITIES");
  for (const o of ogg) {
    const T = TIPO[o.tipo];
    if (T.linea) {
      if (!o.punti || o.punti.length < 2) continue;
      g(0, "POLYLINE", 8, T.layer, 66, 1, 10, 0, 20, 0, 30, 0, 70, 0);
      for (const q of o.punti) { const [x, y] = f(...q); g(0, "VERTEX", 8, T.layer, 10, x, 20, y, 30, 0); }
      g(0, "SEQEND", 8, T.layer);
      const [x, y] = f(...puntoSigla(o)), d = o.dati && o.dati.dimensioni && o.dati.dimensioni.v;
      g(0, "TEXT", 8, "testi", 10, x + .1 * um, 20, y + .1 * um, 30, 0, 40, ht, 1, testoDxf(o.codice + (d ? " " + d : "")));
    } else {
      const [x, y] = f(o.x, o.y);
      g(0, "INSERT", 8, T.layer, 66, 1, 2, "RIL_" + o.tipo.toUpperCase(), 10, x, 20, y, 30, 0, 41, sc, 42, sc, 43, sc, 50, o.rot || 0);
      g(0, "ATTRIB", 8, "testi", 10, x + .3 * sc, 20, y + .2 * sc, 30, 0, 40, ht, 1, testoDxf(o.codice), 2, "CODICE", 70, 0);
      g(0, "ATTRIB", 8, "testi", 10, x + .3 * sc, 20, y, 30, 0, 40, ht * .6, 1, testoDxf(o.nota).slice(0, 250), 2, "NOTE", 70, 1, 0, "SEQEND", 8, T.layer);
    }
  }
  g(0, "ENDSEC", 0, "EOF");
  return out.join("\r\n") + "\r\n";
}
/** simbolo SVG (stesse primitive del DXF) */
function simboloSvg(tipo, px) {
  const c = TIPO[tipo].col, n = v => +v.toFixed(3); let s = "";
  if (TIPO[tipo].linea) s = `<path d="M-.3 .1 L-.05 .1 L-.05 -.1 L.3 -.1" fill="none"/>`;
  for (const p of SIMBOLI[tipo] || []) {
    if (p[0] === "L") { let d = ""; for (let i = 1; i < p.length; i += 2) d += (i > 1 ? "L" : "M") + p[i] + " " + (-p[i + 1]); s += `<path d="${d}" fill="none"/>`; }
    if (p[0] === "C") s += `<circle cx="${p[1]}" cy="${-p[2]}" r="${p[3]}" fill="none"/>`;
    if (p[0] === "A") { const a = v => v * Math.PI / 180; s += `<path fill="none" d="M${n(p[1] + p[3] * Math.cos(a(p[4])))} ${n(-(p[2] + p[3] * Math.sin(a(p[4]))))} A${p[3]} ${p[3]} 0 0 0 ${n(p[1] + p[3] * Math.cos(a(p[5])))} ${n(-(p[2] + p[3] * Math.sin(a(p[5]))))}"/>`; }
    if (p[0] === "S") s += `<path d="M${p[1]} ${-p[2]}L${p[3]} ${-p[4]}L${p[5]} ${-p[6]}Z" fill="${c}"/>`;
  }
  return `<svg viewBox="-.36 -.36 .72 .72" width="${px}" height="${px}" stroke="${c}" stroke-width=".035" stroke-linecap="round" aria-hidden="true">${s}</svg>`;
}

root.RIL = { VERSIONE, TIPI, TIPO, STATI, nuovoId, slug, cartellaRilievo, prossimoCodice, mancanti, sfocaturaGrigi, misuraNitidezza, SOGLIA_MOSSA, MIN_PX_MODULO,
  improntaDropbox, creaZip, leggiZip, aMondo, puntoSigla, perMetro, lunghezza, creaDxf, simboloSvg };
})(typeof window !== "undefined" ? window : globalThis);
