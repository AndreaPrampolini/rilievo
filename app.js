/* Rilievo, parte telefono. Ogni dato si scrive prima nel telefono (IndexedDB); l'invio a Dropbox avviene dopo. */
"use strict";
const $ = s => document.querySelector(s);
const el = (tag, a, ...k) => { const e = document.createElement(tag); for (const n in a || {}) { const v = a[n]; if (v == null || v === false) continue; if (n.startsWith("on")) e[n] = v; else if (n === "html") e.innerHTML = v; else if (n in e && n !== "list" && typeof v !== "string") e[n] = v; else e.setAttribute(n === "cls" ? "class" : n, v); } for (const c of k.flat(9)) if (c != null && c !== false) e.append(c); return e; };
const adesso = () => new Date().toISOString();
const ORA = d => new Date(d).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" });

/* ---------- archivio nel telefono ---------- */
const DB = {
  p: null,
  apri() { return this.p ||= new Promise((ok, no) => { const r = indexedDB.open("rilievo", 1);
    r.onupgradeneeded = () => { const d = r.result; d.createObjectStore("rilievi", { keyPath: "id" }); d.createObjectStore("kv");
      for (const n of ["planimetrie", "oggetti", "foto"]) d.createObjectStore(n, { keyPath: "id" }).createIndex("rilievo", "rilievo"); d.createObjectStore("file"); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
  async op(st, modo, f) { const d = await this.apri(); return new Promise((ok, no) => { const t = d.transaction(st, modo), r = f(t); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error || new Error("Scrittura non riuscita")); }); },
  get(s, k) { return this.op([s], "readonly", t => t.objectStore(s).get(k)); },
  tutti(s, ril) { return this.op([s], "readonly", t => ril ? t.objectStore(s).index("rilievo").getAll(ril) : t.objectStore(s).getAll()); },
  put(s, v, k) { return this.op([s], "readwrite", t => k === undefined ? t.objectStore(s).put(v) : t.objectStore(s).put(v, k)); },
  del(s, k) { return this.op([s], "readwrite", t => t.objectStore(s).delete(k)); },
  /** scheda e immagine nella stessa operazione: o entrano tutte e due o nessuna */
  conFile(s, v, blob) { return this.op([s, "file"], "readwrite", t => { t.objectStore("file").put(blob, v.id); return t.objectStore(s).put(v); }); }
};
let S = { vista: "home", r: null, pl: [], og: [], fo: [], plId: null }, URLS = [];
const pulisciUrl = () => { URLS.forEach(URL.revokeObjectURL); URLS = []; };
const urlDi = b => { const u = URL.createObjectURL(b); URLS.push(u); return u; };
async function carica(id) { S.r = await DB.get("rilievi", id); [S.pl, S.og, S.fo] = await Promise.all(["planimetrie", "oggetti", "foto"].map(s => DB.tutti(s, id)));
  S.pl.sort((a, b) => a.creato < b.creato ? -1 : 1); S.og.sort((a, b) => a.creato < b.creato ? -1 : 1); if (!S.pl.some(p => p.id === S.plId)) S.plId = S.pl[0] && S.pl[0].id; }
/** segna l'elemento come cambiato: ver cresce, inviato resta fermo finché Dropbox non conferma */
async function salva(st, v) { v.modificato = adesso(); v.ver = (v.ver || 0) + 1; v.autore = v.autore || S.r?.autore || ""; await DB.put(st, v); mostraStato(); return v; }
const daInviare = v => (v.ver || 0) !== (v.inviato || 0);
async function contaDaInviare(id) { const a = await Promise.all(["planimetrie", "oggetti", "foto"].map(s => DB.tutti(s, id))); return { foto: a[2].filter(daInviare).length, dati: a[0].filter(daInviare).length + a[1].filter(daInviare).length }; }

/* ---------- avvisi e foglietti ---------- */
function foglio(...k) { $("#foglietto").replaceChildren(...k.flat(9).filter(Boolean)); $("#velo").hidden = false; $("#foglietto").scrollTop = 0; }
const chiudi = () => { $("#velo").hidden = true; $("#foglietto").replaceChildren(); };
$("#velo").onclick = e => { if (e.target.id === "velo" && !$("#velo").dataset.fisso) chiudi(); };
const domanda = (t, ok, male) => new Promise(r => foglio(el("p", {}, t), el("button", { cls: "b l " + (male ? "x" : "p"), onclick: () => { chiudi(); r(true); } }, ok), el("button", { cls: "b l", onclick: () => { chiudi(); r(false); } }, "Annulla")));
const avviso = t => new Promise(r => foglio(el("p", {}, t), el("button", { cls: "b p l", onclick: () => { chiudi(); r(); } }, "Ho capito")));
const errore = e => { console.error(e); return avviso(e && e.name === "QuotaExceededError" ? "Il telefono non ha più spazio: la foto NON è stata salvata. Libera spazio o invia il rilievo prima di continuare." : "Operazione non riuscita: " + (e && e.message || e)); };
const campo = (n, i) => [el("label", { cls: "c", for: i.id }, n), i];

/* ---------- testata e navigazione ---------- */
async function mostraStato() { const b = $("#stato"); if (!b || !S.r) return; const n = await contaDaInviare(S.r.id); b.textContent = n.foto + n.dati ? (n.foto ? n.foto + " foto" : n.dati + " dati") + " da inviare" : "Tutto inviato"; }
function testa(tit, sotto, indietro) {
  $("#testa").replaceChildren(...[indietro && el("button", { onclick: indietro, "aria-label": "Indietro" }, "‹ Indietro"), el("h1", {}, tit, sotto ? el("small", {}, sotto) : ""),
    S.r && S.vista !== "home" ? el("button", { id: "stato", cls: "stato", onclick: () => vai("invio") }, "…") : el("button", { onclick: () => vai("imposta") }, "Impostazioni")].filter(Boolean)); mostraStato(); }
function vai(v, arg) { S.vista = v; pulisciUrl(); chiudi(); $("#corpo").replaceChildren(); $("#corpo").scrollTop = 0;
  const n = $("#nav"); n.hidden = !["pianta", "elenco", "invio"].includes(v);
  if (!n.hidden) n.replaceChildren(...[["pianta", "Pianta"], ["elenco", "Elenco"], ["invio", "Invio"]].map(([k, t]) => el("button", { onclick: () => vai(k), "aria-current": k === v ? "page" : null }, t)));
  return VISTE[v](arg).catch(errore); }

const VISTE = {
  async home() {
    S.r = null; testa("Rilievo", "Toolbox Impianti · versione " + RIL.VERSIONE);
    const rr = (await DB.tutti("rilievi")).sort((a, b) => a.modificato < b.modificato ? 1 : -1), n = await Promise.all(rr.map(r => contaDaInviare(r.id)));
    const installata = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    $("#corpo").append(el("div", { cls: "pad" },
      !installata && el("div", { cls: "avv" }, "Apri il menu Condividi di Safari e scegli «Aggiungi alla schermata Home», poi usa l'app da lì: i dati restano più protetti e funziona senza rete."),
      rr.length ? el("h2", {}, "Rilievi su questo telefono") : el("p", {}, "Nessun rilievo su questo telefono."),
      rr.length ? el("ul", { cls: "lista" }, rr.map((r, i) => el("li", {}, el("button", { onclick: () => apri(r.id) }, el("span", {}, el("b", {}, r.titolo), el("small", {}, [r.pratica.codice || "senza pratica", r.pratica.nome].filter(Boolean).join(" · ")), el("small", {}, n[i].foto + n[i].dati ? n[i].foto + " foto e " + n[i].dati + " dati da inviare" : "Tutto inviato")))))) : null,
      el("button", { cls: "b p l", onclick: () => vai("nuovo") }, "Nuovo rilievo"),
      el("div", { cls: "slot", style: "margin-top:10px" }, el("div", { cls: "t" }, el("div", {}, "Rilievo preparato sul PC"), el("label", { cls: "lib" }, "Apri pacchetto", el("input", { type: "file", id: "filezip", accept: ".zip,application/zip", onchange: async e => { const f = e.target.files[0]; e.target.value = ""; if (f) try { foglio(el("p", {}, "Apro il pacchetto…")); await importaZip(f); } catch (x) { errore(x); } } }))))));
  },
  async nuovo() {
    testa("Nuovo rilievo", "", () => vai("home"));
    const cfg = await DB.get("kv", "config") || {}, soci = (await DB.get("kv", "elenco"))?.diario?.soci || []; let scelta = null;
    const tit = el("input", { id: "tit", placeholder: "es. Capannone, piano terra" }), aut = el("input", { id: "aut", value: cfg.autore || "", placeholder: "Il tuo nome", autocomplete: "off" }); aut.setAttribute("list", "soci");
    const gia = el("div"); const iniziati = async pr => { gia.replaceChildren(); if (!pr || !pr.cartella) return; const base = "/" + pr.cartella.replace(/^\/+|\/+$/g, "") + "/toolbox/rilievo"; let l; try { l = await rpc("files/list_folder", { path: base }); } catch (e) { return; }
      const rr = []; for (const d of l.entries.filter(x => x[".tag"] === "folder")) try { const r = JSON.parse(await (await scarica(base + "/" + d.name + "/rilievo.json")).text()); if (!r.spostato) rr.push([d.name, r]); } catch (e) { } if (!rr.length || scelta !== pr) return;
      gia.replaceChildren(el("h2", {}, "Già iniziati in questa pratica"), el("ul", { cls: "lista" }, rr.map(([c, r]) => el("li", {}, el("button", { onclick: async () => { try { foglio(el("p", {}, "Scarico il rilievo…")); if (!await DB.get("rilievi", r.id)) await DB.put("rilievi", { id: r.id, titolo: r.titolo, creato: r.creato, modificato: adesso(), autore: aut.value.trim(), cartella: c, pratica: soloPratica(pr) }); await carica(r.id); await sincronizza(() => {}); await apri(r.id); } catch (e) { errore(e); } } }, el("span", {}, el("b", {}, r.titolo), el("small", {}, "Apri e continua"))))))); };
    const sp = await selettore(pr => { const prima = scelta; scelta = pr; iniziati(pr); if (pr && (!tit.value || tit.value === prima?.nome)) tit.value = pr.nome || ""; });
    $("#corpo").append(el("div", { cls: "pad" }, sp.nodo, gia, campo("Titolo del rilievo", tit), campo("Chi rileva", aut), el("datalist", { id: "soci" }, soci.map(x => el("option", { value: typeof x === "string" ? x : x?.nome || "" }))),
      el("button", { cls: "b p l", onclick: async () => {
        if (!tit.value.trim()) return avviso("Scrivi un titolo per il rilievo."); if (!aut.value.trim()) return avviso("Scrivi chi rileva."); const pr = sp.valore(); if (pr === undefined) return;
        const r = { id: RIL.nuovoId("ri"), titolo: tit.value.trim(), autore: aut.value.trim(), creato: adesso(), modificato: adesso(), pratica: soloPratica(pr) };
        r.cartella = RIL.cartellaRilievo(r); await DB.put("rilievi", r); await DB.put("kv", { ...cfg, autore: aut.value }, "config"); navigator.storage?.persist?.(); await apri(r.id); } }, "Crea il rilievo")));
  },
  async pratica() {
    testa("Pratica del rilievo", S.r.titolo, () => vai("invio")); const ora = S.r.pratica; let scelta = null;
    const b = el("button", { cls: "b p l", id: "assegna", onclick: async () => { const pr = sp.valore(); if (pr === undefined) return; if (!pr) return avviso("Scegli una pratica."); if (pr.id && pr.id === ora.id && (pr.cartella || "") === (ora.cartella || "")) return vai("invio");
      const inviato = await giaInviato(); if (!await domanda("Assegnare «" + S.r.titolo + "» alla pratica " + (pr.codice || pr.id) + (pr.nome ? " · " + pr.nome : "") + "?" + (inviato && ora.cartella ? " La cartella del rilievo su Dropbox viene spostata dalla pratica " + ora.codice + " a questa." : ""), ora.codice ? "Cambia pratica" : "Assegna pratica")) return;
      try { foglio(el("p", {}, "Assegno la pratica…")); await cambiaPratica(pr); vai("invio"); await avviso("Il rilievo ora è nella pratica " + S.r.pratica.codice + "." + (inviato ? "" : " Al prossimo invio andrà nella sua cartella.")); } catch (e) { errore(e); } } }, ora.codice ? "Cambia pratica" : "Assegna pratica");
    const sp = await selettore(pr => { scelta = pr; });
    $("#corpo").append(el("div", { cls: "pad" }, el("p", {}, "Adesso: ", el("b", {}, ora.codice || "nessuna pratica"), ora.nome ? " · " + ora.nome : ""), sp.nodo, b));
  },
  async pianta() {
    testa(S.r.titolo, S.r.pratica.codice, () => vai("home"));
    if (!S.pl.length) return void $("#corpo").append(el("div", { cls: "pad" }, el("h2", {}, "Serve una planimetria"), el("p", {}, "Scegli un PDF o un'immagine, oppure fotografa la pianta appesa o uno schizzo. La scala si imposta anche dopo."), caricaPianta()));
    await disegnaPianta();
  },
  async elenco() {
    testa(S.r.titolo, S.r.pratica.codice, () => vai("home"));
    const vivi = S.og.filter(o => !o.eliminato), p = el("div", { cls: "pad" }); $("#corpo").append(p);
    if (!vivi.length) p.append(el("p", {}, "Nessun oggetto rilevato. Aggiungili dalla pianta."));
    for (const pl of S.pl) { const oo = vivi.filter(o => o.planimetria === pl.id); if (!oo.length) continue;
      p.append(el("h2", {}, pl.nome), el("ul", { cls: "lista" }, oo.map(o => { const m = RIL.mancanti(o, S.fo), n = S.fo.filter(f => f.oggetto === o.id && !f.eliminata).length;
        return el("li", {}, el("button", { onclick: () => vai("oggetto", o.id) }, el("i", { html: RIL.simboloSvg(o.tipo, 34) }), el("span", {}, el("b", {}, o.codice + " · " + RIL.TIPO[o.tipo].nome), el("small", {}, n + " foto · " + (m.length ? "manca: " + m.slice(0, 3).join(", ") + (m.length > 3 ? " e altri " + (m.length - 3) : "") : "completo"))))); }))); }
  },
  async oggetto(id) {
    const o = S.og.find(x => x.id === id), T = RIL.TIPO[o.tipo]; testa(o.codice, T.nome, () => vai("pianta"));
    const p = el("div", { cls: "pad" }); $("#corpo").append(p);
    p.append(el("h2", {}, "Foto"));
    for (const s of T.foto) p.append(await slot(o, s));
    p.append(el("h2", {}, "Dati"));
    const salvaDopo = ritarda(() => salva("oggetti", o));
    const cod = el("input", { id: "f-cod", value: o.codice }); cod.oninput = () => { o.codice = cod.value.trim(); salvaDopo(); }; p.append(...campo("Codice", cod));
    for (const [k, nome] of T.campi) { const d = o.dati[k] ||= { v: "", stato: "visto" };
      const i = el("input", { id: "f-" + k, value: d.v, autocomplete: "off" }), st = el("select", { "aria-label": "Origine del dato " + nome }, RIL.STATI.filter(x => x[0] !== "foto").map(([v, n]) => el("option", { value: v, selected: v === d.stato }, n)));
      i.oninput = () => { d.v = i.value; salvaDopo(); }; st.onchange = () => { d.stato = st.value; salvaDopo(); };
      p.append(el("label", { cls: "c", for: i.id }, nome), el("div", { cls: "riga" }, i, st)); }
    const no = el("textarea", { id: "f-nota" }); no.value = o.nota || ""; no.oninput = () => { o.nota = no.value; salvaDopo(); }; p.append(...campo("Nota", no));
    p.append(el("button", { cls: "b p l", onclick: () => vai("pianta") }, "Torna alla pianta"),
      el("button", { cls: "b l", onclick: () => { S.sposta = o.id; S.plId = o.planimetria; vai("pianta"); } }, T.linea ? "Ridisegna il percorso" : "Sposta sulla pianta"),
      el("button", { cls: "b x l", onclick: async () => { if (await domanda("Eliminare " + o.codice + "? Le sue foto restano nel telefono e nella cartella della pratica.", "Elimina", true)) { o.eliminato = true; await salva("oggetti", o); vai("pianta"); } } }, "Elimina oggetto"));
  },
  async invio() {
    testa(S.r.titolo, S.r.pratica.codice, () => vai("home"));
    const n = await contaDaInviare(S.r.id), dbx = await DB.get("kv", "dropbox"), sp = await navigator.storage?.estimate?.() || {}, pers = await navigator.storage?.persisted?.(), p = el("div", { cls: "pad" }), esito = el("div", { "aria-live": "polite" }), bar = el("progress", { hidden: true, max: 1, value: 0 });
    const vis = S.fo.filter(f => !f.eliminata);
    p.append(el("h2", {}, "Pratica"), el("ul", { cls: "lista" }, el("li", {}, el("button", { id: "cambiapratica", onclick: () => vai("pratica") }, el("span", {}, el("b", {}, S.r.pratica.codice || "Nessuna pratica"), el("small", {}, S.r.pratica.nome || "Si può assegnare anche adesso")), el("span", { style: "flex:none;color:var(--acc);font-weight:600" }, S.r.pratica.codice ? "Cambia" : "Assegna")))),
      el("h2", {}, "Sul telefono"), el("p", {}, vis.length + " foto, " + S.og.filter(o => !o.eliminato).length + " oggetti, " + S.pl.length + " planimetrie."),
      el("div", { cls: "avv " + (n.foto + n.dati ? "" : "ok") }, n.foto + n.dati ? "Da inviare: " + n.foto + " foto e " + n.dati + " dati." : "Tutto inviato e controllato."),
      !pers && el("div", { cls: "avv" }, "Il telefono non garantisce la conservazione a lungo termine: invia il rilievo a fine giornata."),
      sp.quota ? el("p", { cls: "muto" }, "Spazio usato: " + (sp.usage / 1e6).toFixed(0) + " MB su circa " + (sp.quota / 1e9).toFixed(0) + " GB disponibili.") : null,
      el("h2", {}, "Dropbox"), dbx ? el("button", { cls: "b p l", id: "invia", onclick: async e => { e.target.disabled = true; bar.hidden = false; try { const r = await sincronizza((i, t) => { bar.max = t || 1; bar.value = i; esito.textContent = i + " di " + t; }); await carica(S.r.id); esito.replaceChildren(el("div", { cls: "avv ok" }, "Inviati " + r.inviati + " elementi, ricevuti " + r.ricevuti + "." + (r.conflitti ? " " + r.conflitti + " modificati anche da altri: ho conservato entrambe le versioni." : ""))); } catch (x) { esito.replaceChildren(el("div", { cls: "avv no" }, "Invio interrotto: " + x.message + " Le foto sono ancora nel telefono; riprova e riparte da dove era arrivato.")); } bar.hidden = true; e.target.disabled = false; mostraStato(); } }, "Invia e aggiorna")
        : el("p", {}, "Dropbox non è collegato. ", el("button", { cls: "b l", onclick: () => vai("imposta") }, "Collega Dropbox")), bar, esito,
      el("h2", {}, "Senza Dropbox"), el("p", { cls: "muto" }, "Crea un unico file ZIP con planimetrie, dati e foto, da salvare in File o passare con AirDrop e aprire nella parte PC."),
      el("button", { cls: "b l", id: "pacchetto", onclick: async e => { e.target.disabled = true; try { await pacchetto((i, t) => e.target.textContent = "Preparo " + i + " di " + t); } catch (x) { if (x.name !== "AbortError") await errore(x); } e.target.disabled = false; e.target.textContent = "Crea il pacchetto"; } }, "Crea il pacchetto"));
    $("#corpo").append(p);
  },
  async imposta() {
    testa("Impostazioni", "", () => S.r ? vai("invio") : vai("home")); const cfg = await DB.get("kv", "config") || {}, dbx = await DB.get("kv", "dropbox"), p = el("div", { cls: "pad" }); $("#corpo").append(p);
    p.append(el("h2", {}, "Dropbox"));
    if (dbx) { p.append(el("div", { cls: "avv ok" }, "Collegato" + (dbx.nome ? " come " + dbx.nome : "") + "."), el("button", { cls: "b l", onclick: async () => { try { const e = await scaricaElenco(); await avviso("Elenco aggiornato: " + e.pratiche.length + " pratiche."); } catch (x) { await errore(x); } } }, "Aggiorna l'elenco pratiche"),
      el("button", { cls: "b x l", onclick: async () => { if (await domanda("Scollegare Dropbox da questo telefono? I rilievi restano qui.", "Scollega", true)) { await DB.del("kv", "dropbox"); vai("imposta"); } } }, "Scollega")); return; }
    const k = el("input", { id: "chiave", value: cfg.appKey || "", autocapitalize: "off", autocomplete: "off" }), c = el("input", { id: "codice", autocapitalize: "off", autocomplete: "off" }); 
    // il collegamento è già pronto prima del tocco: Safari blocca le finestre aperte dopo un'attesa
    const ver = b64(crypto.getRandomValues(new Uint8Array(48))), ch = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ver)))), chiaveOk = () => /^[a-z0-9]{10,}$/.test(k.value.trim());
    const apriDbx = el("a", { cls: "b l", id: "apridbx", target: "_blank", rel: "noopener", style: "display:flex;align-items:center;justify-content:center;text-decoration:none" }, "2. Apri Dropbox e autorizza"), agg = () => { if (chiaveOk()) apriDbx.href = "https://www.dropbox.com/oauth2/authorize?" + new URLSearchParams({ client_id: k.value.trim(), response_type: "code", code_challenge: ch, code_challenge_method: "S256", token_access_type: "offline" }); else apriDbx.removeAttribute("href"); };
    k.oninput = agg; agg(); apriDbx.onclick = () => { if (!chiaveOk()) return void avviso("La App key è una sequenza di lettere minuscole e numeri."); DB.put("kv", { ...cfg, appKey: k.value.trim() }, "config"); DB.put("kv", ver, "verificatore"); };
    p.append(el("p", {}, "1. Scrivi la chiave dell'app Dropbox dello studio (App key, non App secret)."), ...campo("App key", k),
      apriDbx,
      ...campo("3. Incolla qui il codice mostrato da Dropbox", c), el("button", { cls: "b p l", onclick: async () => { try { await collega(k.value.trim(), c.value.trim()); vai("imposta"); } catch (x) { errore(x); } } }, "Collega"));
  }
};
const soloPratica = p => ({ id: p?.id || null, codice: p?.codice || p?.id || "", nome: p?.nome || "", cliente: p?.cliente || "", cartella: p?.cartella || "" });
const piega = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** scelta della pratica dall'elenco del Gestionale; senza elenco si scrive il codice a mano */
async function selettore(cambia) {
  let el0 = await DB.get("kv", "elenco"), scelta = null; const nodo = el("div");
  if (!el0) { const cod = el("input", { id: "cod", placeholder: "es. 2027-0001", inputmode: "numeric", autocomplete: "off" }); nodo.append(el("p", { cls: "muto" }, "Collegando Dropbox nelle impostazioni si sceglie la pratica dall'elenco del Gestionale."), ...campo("Codice pratica", cod));
    return { nodo, valore() { const c = cod.value.trim(); if (!c) return null; if (!/^\d{4}-\d{4}$/.test(c)) { avviso("Il codice pratica ha la forma AAAA-NNNN, per esempio 2027-0001."); return undefined; } return { id: c, codice: c }; } }; }
  const cerca = el("input", { id: "cerca", placeholder: "Codice, nome, cliente o indirizzo", autocomplete: "off", type: "search" }), stato = el("select", { id: "stato-pr", "aria-label": "Stato delle pratiche" }), ris = el("ul", { cls: "lista", id: "pratiche" }), info = el("p", { cls: "muto", id: "info-elenco" });
  const disegna = () => { const q = piega(cerca.value).split(/\s+/).filter(Boolean), tutte = el0.pratiche.map(v => v.pratica).filter(Boolean).sort((a, b) => String(b.id).localeCompare(String(a.id))), stati = [...new Set(tutte.map(p => p.stato).filter(Boolean))], sc = stato.value;
    stato.replaceChildren(el("option", { value: "" }, "Tutti gli stati (" + tutte.length + ")"), ...stati.map(x => el("option", { value: x, selected: x === sc }, x + " (" + tutte.filter(p => p.stato === x).length + ")")));
    const rr = tutte.filter(p => (!sc || p.stato === sc) && q.every(t => piega([p.id, p.codice, p.nome, p.cliente, p.indirizzoCantiere].join(" ")).includes(t)));
    ris.replaceChildren(...rr.map(p => el("li", {}, el("button", { onclick: () => scegli(p) }, el("span", {}, el("b", {}, p.id + " · " + p.nome), el("small", {}, [p.cliente, p.stato].filter(Boolean).join(" · "))))))); if (!rr.length) ris.append(el("li", { style: "padding:14px" }, "Nessuna pratica corrisponde."));
    info.textContent = rr.length + " di " + tutte.length + " pratiche. Elenco del Gestionale del " + (el0.esportato ? ORA(el0.esportato) : "data ignota") + ": contiene le pratiche non chiuse."; };
  const scegli = p => { scelta = p; nodo.replaceChildren(p ? el("div", {}, el("label", { cls: "c" }, "Pratica scelta"), el("ul", { cls: "lista" }, el("li", {}, el("button", { onclick: () => scegli(null) }, el("span", {}, el("b", {}, p.id + " · " + p.nome), el("small", {}, p.cliente || "")), el("span", { style: "flex:none;color:var(--acc);font-weight:600" }, "Cambia"))))) : el("div", {}, campo("Pratica dal Gestionale", cerca), el("div", { style: "margin:8px 0" }, stato), info, ris)); if (!p) disegna(); cambia(p); };
  stato.style.cssText = "width:100%;min-height:44px;border:1px solid var(--riga);border-radius:10px;background:var(--carta);padding:6px 10px"; ris.style.cssText = "max-height:46dvh;overflow:auto"; cerca.oninput = disegna; stato.onchange = disegna; scegli(null);
  if (await DB.get("kv", "dropbox") && navigator.onLine) scaricaElenco().then(e => { el0 = e; if (!scelta && nodo.isConnected) disegna(); }).catch(() => {});
  return { nodo, valore() { if (!scelta && cerca.value.trim()) { avviso("Tocca la pratica nell'elenco, oppure svuota la ricerca."); return undefined; } return scelta; } };
}
const giaInviato = async () => !!S.r.revScheda || (await Promise.all(["planimetrie", "oggetti", "foto"].map(st => DB.tutti(st, S.r.id)))).flat().some(v => v.rev);
async function apri(id) { S.plId = null; await carica(id); return vai("pianta"); }
let sospeso = null;
/** salva poco dopo l'ultima battuta, e subito se l'app va in secondo piano */
function ritarda(f) { let t; const g = () => { clearTimeout(t); if (sospeso === g) sospeso = null; f().catch(errore); }; return () => { clearTimeout(t); sospeso = g; t = setTimeout(g, 400); }; }
addEventListener("visibilitychange", () => { if (document.hidden && sospeso) sospeso(); }); addEventListener("pagehide", () => sospeso && sospeso());

/* ---------- planimetrie ---------- */
function caricaPianta() {
  const f = async e => { const x = e.target.files[0]; e.target.value = ""; if (!x) return; try { foglio(el("p", {}, "Preparo la planimetria…")); await aggiungiPianta(x); chiudi(); vai("pianta"); } catch (y) { errore(y); } };
  return el("div", { cls: "slot" }, el("div", { cls: "t" }, el("label", { cls: "scatta" }, "Scegli file", el("input", { type: "file", id: "filepianta", accept: "application/pdf,image/*", onchange: f })), el("label", { cls: "lib" }, "Fotografa", el("input", { type: "file", accept: "image/*", capture: "environment", onchange: f })))); }
async function aggiungiPianta(file) {
  const nome = file.name.replace(/\.[^.]+$/, "") || "Planimetria", tele = [];
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    const lib = await import("./pdf.min.mjs"); lib.GlobalWorkerOptions.workerSrc = new URL("pdf.worker.min.mjs", location.href).href;
    const doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
    for (let i = 1; i <= Math.min(doc.numPages, 12); i++) { const pg = await doc.getPage(i), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: Math.min(4000 / Math.max(v0.width, v0.height), Math.sqrt(14e6 / (v0.width * v0.height))) }), c = document.createElement("canvas"); c.width = Math.round(v.width); c.height = Math.round(v.height); await pg.render({ canvasContext: c.getContext("2d"), canvas: c, viewport: v }).promise; tele.push([nome + (doc.numPages > 1 ? " · foglio " + i : ""), c]); }
  } else { const im = await decodifica(file), k = Math.min(1, 4000 / Math.max(im.naturalWidth, im.naturalHeight), Math.sqrt(14e6 / (im.naturalWidth * im.naturalHeight))), c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(im.src); tele.push([nome, c]); }
  for (const [n, c] of tele) { const b = await new Promise(r => c.toBlob(r, "image/jpeg", 0.9)); if (!b) throw new Error("Il telefono non è riuscito a convertire la planimetria.");
    const p = { id: RIL.nuovoId("pl"), rilievo: S.r.id, nome: n, w: c.width, h: c.height, mime: "image/jpeg", scala: null, creato: adesso(), modificato: adesso(), ver: 1, autore: S.r.autore }; await DB.conFile("planimetrie", p, b); S.pl.push(p); S.plId = p.id; c.width = c.height = 0; } }
const decodifica = b => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { URL.revokeObjectURL(i.src); no(new Error("Immagine non leggibile.")); }; i.src = URL.createObjectURL(b); });

/* ---------- pianta: spostamento, zoom, inserimento ---------- */
const vista = {};             // posizione e zoom ricordati per planimetria
async function disegnaPianta() {
  const pl = S.pl.find(p => p.id === S.plId), blob = await DB.get("file", pl.id), box = el("div", { id: "pianta" }), fo = el("div", { id: "foglio" }), msg = el("div", { id: "msgp", hidden: true, "aria-live": "polite" }), bar = el("div", { id: "barra" });
  fo.style.width = pl.w + "px"; fo.style.height = pl.h + "px"; if (blob) fo.append(el("img", { src: urlDi(blob), alt: "Planimetria " + pl.nome, draggable: false })); box.append(fo, msg, bar); $("#corpo").append(box);
  let modo = null, punti = [];
  const R = box.getBoundingClientRect(), V = vista[pl.id] ||= (k => ({ k, x: (R.width - pl.w * k) / 2, y: (R.height - pl.h * k) / 2 }))(Math.min(R.width / pl.w, R.height / pl.h));
  const linee = document.createElementNS("http://www.w3.org/2000/svg", "svg"); linee.setAttribute("class", "linee"); linee.setAttribute("viewBox", `0 0 ${pl.w} ${pl.h}`); fo.append(linee);
  const pins = el("div"); fo.append(pins);
  const applica = () => { fo.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.k})`; for (const q of pins.children) q.style.transform = `scale(${1 / V.k})`; linee.setAttribute("stroke-width", 4 / V.k); };
  const disegna = () => {
    const oo = S.og.filter(o => !o.eliminato && o.planimetria === pl.id); let s = "";
    const tr = (pp, col, tr) => pp.length ? `<polyline fill="none" stroke="${col}" stroke-linejoin="round" ${tr ? 'stroke-dasharray="' + 10 / V.k + '"' : ""} points="${pp.map(q => q[0] * pl.w + "," + q[1] * pl.h).join(" ")}"/>` : "";
    for (const o of oo) if (o.punti) s += tr(o.punti, RIL.TIPO[o.tipo].col);
    if (punti.length) s += tr(punti, "#0f5f60", true); linee.innerHTML = s;
    pins.replaceChildren(...oo.map(o => { const q = el("div", { cls: "pin" + (RIL.mancanti(o, S.fo).some(m => m.startsWith("Foto")) ? " manca" : ""), "data-id": o.id }, el("span", { html: RIL.simboloSvg(o.tipo, 26) }), el("b", {}, o.codice)); q.style.color = RIL.TIPO[o.tipo].col; const [sx, sy] = RIL.puntoSigla(o); q.style.left = sx * pl.w + "px"; q.style.top = sy * pl.h + "px"; return q; }),
      ...punti.map(p => { const q = el("div", { cls: "pin" }, el("span", {}, "•")); q.style.left = p[0] * pl.w + "px"; q.style.top = p[1] * pl.h + "px"; q.style.color = "#0f5f60"; return q; })); applica(); };
  const comandi = () => {
    msg.hidden = !modo; if (modo) msg.textContent = modo.testo;
    bar.replaceChildren(...(modo ? [el("button", { cls: "b", onclick: () => { modo = null; punti = []; S.sposta = null; comandi(); disegna(); } }, "Annulla"), modo.fine && el("button", { cls: "b p", onclick: () => modo.fine() }, "Fine")] : [
      el("button", { cls: "b", onclick: scegliPianta }, S.pl.length > 1 ? "Piani" : "Planimetria"), !pl.dxf && el("button", { cls: "b", onclick: scala }, pl.scala ? "Scala ✓" : "Scala"), el("button", { cls: "b p", id: "aggiungi", onclick: scegliTipo }, "+ Aggiungi")]).filter(Boolean)); };
  const crea = async (tipo, x, y, pp) => { const o = { id: RIL.nuovoId("ob"), rilievo: S.r.id, tipo, codice: RIL.prossimoCodice(S.og, tipo), planimetria: pl.id, x, y, dati: {}, nota: "", creato: adesso() }; if (pp) o.punti = pp; S.og.push(o); await salva("oggetti", o); vai("oggetto", o.id); };
  const scegliTipo = () => foglio(el("h2", {}, "Cosa vuoi rilevare?"), el("div", { cls: "scelta" }, RIL.TIPI.map(t => el("button", { "data-tipo": t.k, onclick: () => { chiudi(); if (t.linea) percorso(pp => crea(t.k, pp[0][0], pp[0][1], pp)); else modo = { testo: "Tocca il punto in cui si trova: " + t.nome.toLowerCase(), tocco: (x, y) => crea(t.k, x, y) }; comandi(); } }, el("i", { html: RIL.simboloSvg(t.k, 30) }), t.nome))));
  const percorso = poi => { punti = []; modo = { testo: "Tocca i punti del percorso, poi premi Fine.", tocco: (x, y) => { punti.push([x, y]); disegna(); }, fine: () => { if (punti.length < 2) return avviso("Servono almeno due punti."); const pp = punti; punti = []; poi(pp); } }; };
  const scala = () => { punti = []; modo = { testo: "Tocca due punti a distanza nota (per esempio le estremità di una parete).", tocco: (x, y) => { punti.push([x, y]); disegna(); if (punti.length < 2) return; const [a, b] = punti, m = el("input", { id: "metri", inputmode: "decimal", placeholder: "es. 12,50" }); modo = null; punti = []; comandi(); disegna();
    foglio(...campo("Distanza reale tra i due punti, in metri", m), el("button", { cls: "b p l", onclick: async () => { const v = parseFloat(m.value.replace(",", ".")); if (!(v > 0)) return m.focus(); pl.scala = { x1: a[0], y1: a[1], x2: b[0], y2: b[1], m: v }; await salva("planimetrie", pl); chiudi(); comandi(); } }, "Imposta la scala"), el("button", { cls: "b l", onclick: chiudi }, "Annulla")); } }; comandi(); };
  const scegliPianta = () => foglio(el("h2", {}, "Planimetrie"), el("ul", { cls: "lista" }, S.pl.map(p => el("li", {}, el("button", { onclick: () => { S.plId = p.id; vai("pianta"); } }, el("span", {}, el("b", {}, p.nome), el("small", {}, p.dxf || p.scala ? "Scala impostata" : "Senza scala")))))),
    ...(() => { const i = el("input", { id: "nomepl", value: pl.nome }); i.onchange = async () => { pl.nome = i.value.trim() || pl.nome; await salva("planimetrie", pl); }; return campo("Nome della planimetria aperta", i); })(), el("h2", {}, "Aggiungi"), caricaPianta());
  if (S.sposta) { const o = S.og.find(x => x.id === S.sposta); if (o.punti) percorso(async pp => { o.punti = pp; [o.x, o.y] = pp[0]; S.sposta = null; await salva("oggetti", o); vai("oggetto", o.id); }); else modo = { testo: "Tocca la nuova posizione di " + o.codice, tocco: async (x, y) => { o.x = x; o.y = y; S.sposta = null; await salva("oggetti", o); modo = null; comandi(); disegna(); } }; }
  const dita = new Map(); let mosso = false, prec = null, ini = null;
  const centro = () => { const a = [...dita.values()]; return a.length > 1 ? { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) } : { ...a[0], d: 0 }; };
  const rel = e => { const r = box.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const zoom = (x, y, f) => { const k = Math.min(6, Math.max(0.03, V.k * f)); V.x = x - (x - V.x) * k / V.k; V.y = y - (y - V.y) * k / V.k; V.k = k; };
  box.onpointerdown = e => { if (e.target.closest("#barra")) return; box.setPointerCapture(e.pointerId); dita.set(e.pointerId, rel(e)); prec = centro(); if (dita.size === 1) { mosso = false; ini = rel(e); ini.pin = e.target.closest(".pin")?.dataset.id; } else mosso = true; };
  box.onpointermove = e => { if (!dita.has(e.pointerId)) return; dita.set(e.pointerId, rel(e)); const c = centro(); if (dita.size === 1 && !mosso && Math.hypot(c.x - ini.x, c.y - ini.y) < 9) return; if (!mosso) { mosso = true; prec = c; } V.x += c.x - prec.x; V.y += c.y - prec.y; if (c.d && prec.d) zoom(c.x, c.y, c.d / prec.d); prec = c; applica(); };
  box.onpointerup = e => { if (!dita.delete(e.pointerId)) return; if (dita.size) prec = centro(); };
  // si agisce sul click e non al rilascio: altrimenti lo stesso tocco premerebbe anche ciò che compare sotto il dito
  box.onclick = e => { if (mosso || !ini || e.target.closest("#barra")) return; const x = (ini.x - V.x) / V.k / pl.w, y = (ini.y - V.y) / V.k / pl.h;
    if (modo) { if (x >= 0 && x <= 1 && y >= 0 && y <= 1) Promise.resolve(modo.tocco(x, y)).catch(errore); } else if (ini.pin) vai("oggetto", ini.pin); };
  box.onpointercancel = e => { dita.delete(e.pointerId); mosso = true; if (dita.size) prec = centro(); }; box.onwheel = e => { e.preventDefault(); const p = rel(e); zoom(p.x, p.y, Math.exp(-e.deltaY / 400)); applica(); };
  comandi(); disegna();
}

/* ---------- foto guidate ---------- */
async function slot(o, s) {
  const box = el("div", { cls: "slot", "data-slot": s.k }), T = RIL.TIPO[o.tipo];
  const disegna = async () => {
    const mie = S.fo.filter(f => f.oggetto === o.id && f.slot === s.k && !f.eliminata), minis = await Promise.all(mie.map(async f => el("button", { cls: f.esito, onclick: () => guarda(f, s, disegna) }, f.mini ? el("img", { src: f.mini, alt: s.nome }) : el("i", {}, "Su Dropbox"), f.esito === "mossa" ? "Da rifare" : f.pxModulo && f.pxModulo < RIL.MIN_PX_MODULO ? "Avvicinati" : f.esito === "nitida" ? "Nitida" : "Da guardare")));
    let mod = null; if (s.moduli) { mod = el("select", { id: "moduli-" + s.k }, [12, 18, 24, 36, 0].map(n => el("option", { value: n, selected: n === (o.moduli ?? 24) }, n ? n + " moduli" : "Non so"))); mod.onchange = () => { o.moduli = +mod.value; salva("oggetti", o); }; }
    const prendi = async e => { const ff = [...e.target.files]; e.target.value = ""; for (const f of ff) { try { box.setAttribute("aria-busy", "true"); await salvaFoto(o, s, f); } catch (x) { await errore(x); break; } } box.removeAttribute("aria-busy"); await disegna(); };
    box.replaceChildren(...[el("div", { cls: "t" }, el("div", {}, el("b", {}, s.nome), !s.facoltativa && (T.obbligatori || ["vista"]).includes(s.k) && !mie.length ? el("small", { cls: "muto" }, " necessaria") : ""),
      el("label", { cls: "lib" }, "Libreria", el("input", { type: "file", accept: "image/*", multiple: true, onchange: prendi })), el("label", { cls: "scatta" }, mie.length && !s.piu ? "Rifai" : "Scatta", el("input", { type: "file", accept: "image/*", capture: "environment", onchange: prendi }))),
      s.aiuto && el("p", { cls: "muto" }, s.aiuto), mod && el("div", {}, el("label", { cls: "c", for: mod.id }, "Moduli DIN nella larghezza della foto"), mod), mie.length ? el("div", { cls: "minis" }, minis) : null].filter(Boolean)); };
  await disegna(); return box;
}
async function salvaFoto(o, s, file) {
  // prima si mette al sicuro l'originale, poi si misura: se la misura fallisce la foto c'è già
  const f = { id: RIL.nuovoId("fo"), rilievo: S.r.id, oggetto: o.id, slot: s.k, mime: file.type || "image/jpeg", nomeOriginale: file.name, dim: file.size, scattata: new Date(file.lastModified || Date.now()).toISOString(), creato: adesso(), modificato: adesso(), autore: S.r.autore, ver: 1, esito: "incerta", mini: "" };
  await DB.conFile("foto", f, file); const letto = await DB.get("file", f.id); if (!letto || letto.size !== file.size) throw new Error("La foto non risulta salvata per intero. Scattala di nuovo.");
  S.fo.push(f);
  try { const im = await decodifica(file); f.w = im.naturalWidth; f.h = im.naturalHeight; Object.assign(f, RIL.misuraNitidezza(im, f.w, f.h)); if (s.moduli && (o.moduli ?? 24)) { f.moduli = o.moduli ?? 24; f.pxModulo = Math.round(f.w / f.moduli); }
    const c = document.createElement("canvas"), k = 260 / Math.max(f.w, f.h); c.width = f.w * k; c.height = f.h * k; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); f.mini = c.toDataURL("image/jpeg", .7); URL.revokeObjectURL(im.src); } catch (e) { console.warn(e); }
  await salva("foto", f);
  if (f.esito === "mossa" || (f.pxModulo && f.pxModulo < RIL.MIN_PX_MODULO)) await avviso(f.esito === "mossa" ? "La foto sembra poco nitida. Controllala e, se le scritte non si leggono, rifalla adesso." : "La foto ha circa " + f.pxModulo + " punti per modulo: ne servono almeno " + RIL.MIN_PX_MODULO + " per leggere le correnti. Avvicinati o fai due foto.");
  return f;
}
async function guarda(f, s, poi) {
  const b = await DB.get("file", f.id); if (!b) return avviso("Questa foto è stata scattata con un altro telefono: si vede dal PC."); const u = URL.createObjectURL(b), g = el("div", { id: "grande", onclick: () => g.classList.toggle("z") }, el("img", { src: u, alt: s.nome })), fine = () => { chiudi(); URL.revokeObjectURL(u); };
  foglio(el("h2", {}, s.nome), g, el("p", { cls: "muto" }, "Tocca la foto per ingrandirla. " + (f.w || "?") + " × " + (f.h || "?") + " punti" + (f.sfocatura != null ? ", sfocatura " + f.sfocatura.toLocaleString("it-IT") : "") + "."),
    f.esito !== "nitida" && el("button", { cls: "b p l", onclick: async () => { f.esito = "nitida"; f.confermata = true; await salva("foto", f); fine(); poi(); } }, "Si legge bene, tienila"),
    el("button", { cls: "b x l", onclick: async () => { f.eliminata = true; await salva("foto", f); fine(); poi(); } }, "Scarta la foto"), el("button", { cls: "b l", onclick: fine }, "Chiudi"));
}

/* ---------- file del rilievo (uguali su Dropbox e nel pacchetto) ---------- */
const pulito = v => { const o = { ...v }; delete o.inviato; delete o.rev; delete o.revFile; delete o.mini; delete o.remota; return o; };
const json = v => new Blob([JSON.stringify(pulito(v), null, 1)], { type: "application/json" });
const est = m => ({ "image/png": "png", "image/heic": "heic", "image/heif": "heic", "image/webp": "webp" })[m] || "jpg";
const DIR = { planimetrie: "planimetrie", oggetti: "oggetti", foto: "foto" };
const nomeImg = (st, v) => DIR[st] + "/" + v.id + "." + est(v.mime);
const schedaRilievo = () => { const { revScheda, schedaCambiata, ...r } = S.r; return json({ formato: "toolbox-rilievo-campo", versione: 1, app: RIL.VERSIONE, ...r }); };
async function pacchetto(avanza) {
  const file = [{ nome: S.r.cartella + "/rilievo.json", blob: schedaRilievo() }];
  for (const st of ["planimetrie", "oggetti", "foto"]) for (const v of await DB.tutti(st, S.r.id)) { file.push({ nome: S.r.cartella + "/" + DIR[st] + "/" + v.id + ".json", blob: json(v) }); if (st !== "oggetti") { const b = await DB.get("file", v.id); if (b) file.push({ nome: S.r.cartella + "/" + nomeImg(st, v), blob: b }); } }
  const z = new File([await RIL.creaZip(file, avanza)], (S.r.pratica.codice || "senza-pratica") + "_rilievo_" + S.r.cartella + ".zip", { type: "application/zip" });
  const u = URL.createObjectURL(z);
  // il gesto dell'utente può essere scaduto durante la preparazione: si offre un secondo tocco
  foglio(el("h2", {}, "Pacchetto pronto"), el("p", {}, z.name + ", " + (z.size / 1e6).toFixed(1) + " MB"), navigator.canShare?.({ files: [z] }) && el("button", { cls: "b p l", onclick: () => navigator.share({ files: [z] }).catch(() => {}) }, "Condividi o salva in File"), el("a", { cls: "b l", id: "scarica", href: u, download: z.name, style: "display:flex;align-items:center;justify-content:center;text-decoration:none" }, "Scarica"), el("button", { cls: "b l", onclick: () => { chiudi(); URL.revokeObjectURL(u); } }, "Chiudi"));
}

async function importaZip(f) {
  const m = await RIL.leggiZip(f), k = [...m.keys()].find(n => /(^|\/)rilievo\.json$/.test(n)); if (!k) throw new Error("Il file non è un pacchetto di Rilievo."); const pre = k.slice(0, -12), r = JSON.parse(await m.get(k).text()); if (!/^ri-[a-z0-9]+$/.test(r.id)) throw new Error("Pacchetto non valido.");
  if (!await DB.get("rilievi", r.id)) { delete r.formato; delete r.versione; delete r.app; r.pratica ||= { codice: "" }; r.cartella = pre.replace(/\/$/, "").split("/").pop() || RIL.cartellaRilievo(r); await DB.put("rilievi", { ...r, modificato: adesso() }); }
  for (const st of ["planimetrie", "oggetti", "foto"]) for (const [n, b] of m) { const q = n.startsWith(pre + DIR[st] + "/") && n.match(/([a-z]{2}-[a-z0-9]+)\.json$/); if (!q) continue; const v = JSON.parse(await b.text()); if (v.id !== q[1] || (st === "oggetti" && !RIL.TIPO[v.tipo])) continue; v.rilievo = r.id; const mio = await DB.get(st, v.id); if (mio && (mio.modificato || "") >= (v.modificato || "")) continue;
    if (mio) Object.assign(v, { rev: mio.rev, revFile: mio.revFile, inviato: mio.inviato, mini: mio.mini }); const im = m.get(pre + nomeImg(st, v)); if (im && !mio) await DB.conFile(st, v, im.slice(0, im.size, v.mime)); else await DB.put(st, v); }
  await apri(r.id);
}

/* ---------- Dropbox ---------- */
const b64 = u => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function gettone(corpo) { const r = await fetch("https://api.dropboxapi.com/oauth2/token", { method: "POST", body: new URLSearchParams(corpo) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error === "invalid_grant" ? "Dropbox non accetta più l'autorizzazione: collega di nuovo il telefono." : "Dropbox ha risposto " + r.status + "."); return j; }
async function collega(chiave, codice) { if (!codice) throw new Error("Manca il codice."); const v = await DB.get("kv", "verificatore"); if (!v) throw new Error("Prima apri Dropbox e autorizza."); const j = await gettone({ code: codice, grant_type: "authorization_code", client_id: chiave, code_verifier: v }), d = { chiave, refresh: j.refresh_token, accesso: j.access_token, scade: Date.now() + j.expires_in * 1000 }; await DB.put("kv", d, "dropbox"); await DB.del("kv", "verificatore");
  const a = await rpc("users/get_current_account", null); d.nome = a.name.display_name; d.radice = a.root_info.root_namespace_id; await DB.put("kv", d, "dropbox"); await scaricaElenco().catch(e => avviso("Collegato, ma l'elenco pratiche non è disponibile: " + e.message)); }
async function dbx(url, opz, tent = 0) {
  const d = await DB.get("kv", "dropbox"); if (!d) throw new Error("Dropbox non è collegato.");
  if (Date.now() > d.scade - 120000) { const j = await gettone({ grant_type: "refresh_token", refresh_token: d.refresh, client_id: d.chiave }); d.accesso = j.access_token; d.scade = Date.now() + j.expires_in * 1000; await DB.put("kv", d, "dropbox"); }
  let r; const h = { Authorization: "Bearer " + d.accesso, ...opz.headers }; if (d.radice) h["Dropbox-API-Path-Root"] = JSON.stringify({ ".tag": "root", root: d.radice });
  try { r = await fetch(url, { method: "POST", ...opz, headers: h }); } catch (e) { throw new Error("manca la rete."); }
  if ((r.status === 429 || r.status >= 500) && tent < 5) { const att = (+r.headers.get("Retry-After") || 2 ** tent) * 1000; await new Promise(x => setTimeout(x, att)); return dbx(url, opz, tent + 1); }
  if (!r.ok) { const t = await r.text(), e = new Error(/insufficient_space/.test(t) ? "Dropbox è pieno." : r.status === 401 ? "l'accesso a Dropbox è scaduto o revocato." : /missing_scope/.test(t) ? "all'app Dropbox mancano i permessi sui file." : "Dropbox ha risposto " + r.status + "."); e.testo = t; e.stato = r.status; throw e; }
  return r; }
const rpc = async (m, a) => (await dbx("https://api.dropboxapi.com/2/" + m, a === null ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(a) })).json();
const arg = o => JSON.stringify(o).replace(/[\u007f-\uffff]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
const scarica = async p => (await dbx("https://content.dropboxapi.com/2/files/download", { headers: { "Dropbox-API-Arg": arg({ path: p }) } })).blob();
/** carica e controlla che Dropbox abbia ricevuto esattamente gli stessi byte */
async function manda(p, blob, rev) { const r = await (await dbx("https://content.dropboxapi.com/2/files/upload", { headers: { "Dropbox-API-Arg": arg({ path: p, mode: rev === "nuovo" ? "add" : rev ? { ".tag": "update", update: rev } : "overwrite", autorename: false, mute: true, strict_conflict: rev === "nuovo" }), "Content-Type": "application/octet-stream" }, body: blob })).json(); if (r.content_hash !== await RIL.improntaDropbox(blob)) throw new Error("un file è arrivato incompleto."); return r; }
async function scaricaElenco() { let e; for (const p of ["/Intertecnica/Toolbox/elenco-pratiche.json", "/Toolbox/elenco-pratiche.json"]) { try { e = JSON.parse(await (await scarica(p)).text()); break; } catch (x) { if (x.stato !== 409) throw x; } } if (!e || !Array.isArray(e.pratiche)) throw new Error("non trovo Intertecnica/Toolbox/elenco-pratiche.json."); await DB.put("kv", e, "elenco"); return e; }
function baseDropbox(pr = S.r.pratica) { const c = pr.cartella; return c ? "/" + c.replace(/^\/+|\/+$/g, "") + "/toolbox/rilievo/" + S.r.cartella : null; }
/** cambia la pratica; se il rilievo è già su Dropbox ne sposta la cartella e lascia nella vecchia un rimando per l'altro telefono e il PC */
async function cambiaPratica(pr) {
  const nuova = soloPratica(pr), da = baseDropbox(), a = baseDropbox(nuova);
  if (da && da !== a && await giaInviato()) {
    if (!a) throw new Error("questa pratica non ha una cartella nel Gestionale: il rilievo già inviato resta dov'è.");
    const crea = async p => { try { await rpc("files/create_folder_v2", { path: p, autorename: false }); } catch (e) { if (e.stato !== 409) throw e; } }, c = a.split("/toolbox/")[0]; await crea(c + "/toolbox"); await crea(c + "/toolbox/rilievo");
    const sposta = (x, y) => rpc("files/move_v2", { from_path: x, to_path: y, autorename: false });
    let c0 = true; try { await rpc("files/get_metadata", { path: da }); } catch (e) { if (e.stato !== 409) throw e; c0 = false; }
    if (c0) { let occupata = true; try { await rpc("files/get_metadata", { path: a }); } catch (e) { if (e.stato !== 409) throw e; occupata = false; } if (occupata) await sposta(a, a + "_precedente_" + Date.now().toString(36)); await sposta(da, a); }
    S.r.pratica = nuova; S.r.schedaCambiata = true; S.r.modificato = adesso(); await DB.put("rilievi", S.r);
    await manda(a + "/rilievo.json", schedaRilievo()).then(async r => { S.r.revScheda = r.rev; S.r.schedaCambiata = false; await DB.put("rilievi", S.r); });
    const { revScheda, schedaCambiata, ...r } = S.r; await manda(da + "/rilievo.json", json({ formato: "toolbox-rilievo-campo", versione: 1, ...r, spostato: nuova })); return;
  }
  S.r.pratica = nuova; S.r.schedaCambiata = true; S.r.modificato = adesso(); await DB.put("rilievi", S.r);
}
async function sincronizza(avanza, giro = 0) {
  const base = baseDropbox(); if (!base) throw new Error("il rilievo non è collegato a una pratica dell'elenco del Gestionale. Usa il pacchetto.");
  const rem = new Map(); let inviati = 0, ricevuti = 0, conflitti = 0;
  try { let l = await rpc("files/list_folder", { path: base, recursive: true, limit: 2000 }); for (;;) { l.entries.forEach(e => e[".tag"] === "file" && rem.set(e.path_lower, e)); if (!l.has_more) break; l = await rpc("files/list_folder/continue", { cursor: l.cursor }); } } catch (e) { if (e.stato !== 409) throw e; }
  const la = n => rem.get((base + "/" + n).toLowerCase());
  const sch = la("rilievo.json");
  if (sch && sch.rev !== S.r.revScheda && !S.r.schedaCambiata) { const x = JSON.parse(await (await scarica(sch.id)).text());
    if (x.spostato && x.spostato.cartella) { if (giro > 4) throw new Error("la pratica del rilievo non è chiara: riassegnala da «Pratica»."); S.r.pratica = soloPratica(x.spostato); S.r.revScheda = null; await DB.put("rilievi", S.r); return sincronizza(avanza, giro + 1); }
    S.r.revScheda = sch.rev; await DB.put("rilievi", S.r); }
  if (!sch || S.r.schedaCambiata) { S.r.revScheda = (await manda(base + "/rilievo.json", schedaRilievo())).rev; S.r.schedaCambiata = false; await DB.put("rilievi", S.r); }
  // 1. novità scritte da altri (secondo telefono o PC)
  for (const st of ["planimetrie", "oggetti", "foto"]) { const miei = new Map((await DB.tutti(st, S.r.id)).map(v => [v.id, v]));
    for (const e of rem.values()) { const m = e.path_lower.match(new RegExp("/" + DIR[st] + "/([a-z]{2}-[a-z0-9]+)\\.json$")); if (!m) continue; const mio = miei.get(m[1]); if (mio && mio.rev === e.rev) continue;
      const v = JSON.parse(await (await scarica(e.id)).text()); v.rilievo = S.r.id; if (v.id !== m[1] || (st === "oggetti" && !RIL.TIPO[v.tipo])) continue;
      if (mio && daInviare(mio)) { if (v.ver !== mio.inviato && JSON.stringify(pulito(mio)) !== JSON.stringify(pulito(v))) { await manda(base + "/conflitti/" + v.id + "_" + e.rev + ".json", json(v)); conflitti++; } mio.rev = e.rev; await DB.put(st, mio); continue; }
      v.rev = e.rev; v.inviato = v.ver; if (mio?.mini) v.mini = mio.mini;
      if (st === "planimetrie" && !mio) { const im = la(nomeImg(st, v)); if (!im) continue; await DB.conFile(st, v, await scarica(im.id)); } else { if (st === "foto" && !mio) { v.remota = true; v.revFile = "remoto"; } else if (mio) { v.revFile = mio.revFile; v.remota = mio.remota; } await DB.put(st, v); }   // delle foto altrui si tiene solo la scheda
      ricevuti++; } }
  // 2. le mie modifiche: prima l'immagine, poi la sua scheda
  const coda = []; for (const st of ["planimetrie", "oggetti", "foto"]) for (const v of await DB.tutti(st, S.r.id)) if (daInviare(v)) coda.push([st, v]);
  let i = 0; avanza(0, coda.length);
  const uno = async ([st, v]) => { const ver = v.ver; if (st !== "oggetti" && !v.revFile) { const b = await DB.get("file", v.id); if (!b) throw new Error("manca un'immagine nel telefono (" + v.id + ")."); v.revFile = (await manda(base + "/" + nomeImg(st, v), b)).rev; }
    v.rev = (await manda(base + "/" + DIR[st] + "/" + v.id + ".json", json(v), v.rev)).rev; const ora = await DB.get(st, v.id); ora.rev = v.rev; if (v.revFile) ora.revFile = v.revFile; ora.inviato = ver; await DB.put(st, ora); inviati++; avanza(++i, coda.length); };
  const lavora = async () => { while (coda.length) await uno(coda.shift()); }; const tot = coda.length; const av = avanza; avanza = n => av(n, tot);
  await Promise.all([lavora(), lavora(), lavora()]);
  return { inviati, ricevuti, conflitti };
}

if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(console.warn);
vai("home");
