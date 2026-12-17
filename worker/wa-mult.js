// Mulțumirile de după Beyond the Initiative (26 nov 2026), trimise manual pe WhatsApp de trei colegi.
// Pagina /checkin/multumiri (doar echipa, cu PIN): trei liste (Iustin, Alexandra, Daria), câte un buton per persoană care
// deschide WhatsApp cu mesajul gata scris. Apăsarea se marchează în `inscrieri.wa_mult_trimis` / `wa_mult_de`.
// Datele (wa_mult_cui, wa_mult_prenume, wa_mult_tip, wa_mult_text) sunt deja în D1. Interfața: public/assets/js/wa-invit.js
// (același script ca la /checkin/neconfirmate, cu data-api; fără script inline, CSP).
import { waNumber } from "./wa-invit.js";
const EVENT = "beyond-2026";
const SITE = "https://jci-brasov.com";
const JS_VERSION = "3";
const LINK_EVENIMENT = `${SITE}/beyond-multumim`;
const LINK_BANCA = `${SITE}/banca-dorintelor`;
const LINK_COZONACI = `${SITE}/cozonaci`;
const CUI = ["Iustin", "Alexandra", "Daria"];
const NUME_COMPLET = { Iustin: "Iustin Mazarache", Alexandra: "Alexandra Văcărețiu", Daria: "Daria Bica" };
const TIPURI = { general: "Mesaj de mulțumire", personal: "Mesaj de mulțumire", invitat: "Invitat sau partener", absent: "Înscris, nu a participat" };

async function ensureCols(env) {
  for (const col of ["wa_mult_cui TEXT", "wa_mult_prenume TEXT", "wa_mult_tip TEXT", "wa_mult_text TEXT", "wa_mult_trimis TEXT", "wa_mult_de TEXT"]) {
    try { await env.DB.prepare(`ALTER TABLE inscrieri ADD COLUMN ${col}`).run(); } catch (e) {}
  }
}

export function waMultMessage(row) {
  const pr = String(row.wa_mult_prenume || "").trim();
  const semn = `Cu drag,\n${NUME_COMPLET[row.wa_mult_cui] || row.wa_mult_cui}, Echipa JCI Brașov`;
  // Textul de mai jos, cu tot cu emoticoane, este al lui Iustin (trimis pe 12 dec 2026); nu se rescrie.
  const urmator = [
    "Ce urmează?",
    `🎄 Te așteptăm la următorul nostru eveniment: Banca Dorințelor, sâmbătă, 19 decembrie, ora 14:00, la Zărnești. Este un eveniment caritabil pentru părinți și copii. Detalii și înscriere:\n${LINK_BANCA}`,
    `🎁 Anul acesta, cozonacul de pe mesele voastre vine cu o etichetă specială. Prin campania Dar din Dar, cozonacul pe care îl comandați face un copil fericit. Mai multe detalii aici:\n${LINK_COZONACI}`,
    "Ești pregătit/a să intrăm împreună în spiritul Crăciunului? Dacă da, confirmă participarea! ✨",
  ].join("\n\n");
  // Înscriși care nu au ajuns la eveniment (12 dec 2026): fără paragrafele despre păreri, cu aceleași două linkuri.
  if (row.wa_mult_tip === "absent") {
    // Textul, cu tot cu emoticoane, este al lui Iustin (12 dec 2026, a doua variantă); nu se rescrie.
    return [
      `${pr ? `Bună, ${pr}!` : "Bună ziua!"} 👋`,
      "Ne-a părut rău că nu ai putut fi alături de noi pe 26 noiembrie, la JCI Brașov Beyond the Initiative. Sperăm să ne vedem la evenimentele următoare.",
      "Ce urmează?",
      `🎄 Banca Dorințelor, sâmbătă, 19 decembrie, ora 14:00, la Zărnești\nEști părinte? Vino cu cel mic la un atelier de creație de Crăciun și petreceți o după-amiază împreună, creând globuri de Crăciun și amintiri. Este un eveniment caritabil, deci bucuria se dă mai departe. Detalii și înscriere:\n${LINK_BANCA}`,
      `🎁 Dar din Dar\nAnul acesta, cozonacul de pe masa ta de sărbători poate avea o etichetă specială. Fiecare cozonac comandat prin campania Dar din Dar face un copil fericit. Mai multe detalii aici:\n${LINK_COZONACI}`,
      "Ești pregătit/ă să intrăm împreună în spiritul Crăciunului? Dacă da, confirmă participarea! ✨",
      `Cu drag,\n${NUME_COMPLET[row.wa_mult_cui] || row.wa_mult_cui}\nEchipa JCI Brașov`,
    ].join("\n\n");
  }
  if (row.wa_mult_tip === "invitat") {
    return [
      `${pr ? `Bună, ${pr}!` : "Bună ziua!"} 👋 Îți mulțumim pentru timpul și implicarea ta la JCI Brașov Beyond the Initiative. Contribuția ta a dat greutate evenimentului, iar participanții ne-au transmis aprecierea lor.`,
      `Înregistrările panelurilor sunt aici: ${LINK_EVENIMENT}`,
      urmator,
      semn,
    ].join("\n\n");
  }
  return [
    `${pr ? `Bună, ${pr}!` : "Bună ziua!"} 👋 Îți mulțumim că ai fost alături de noi pe 26 noiembrie, la JCI Brașov Beyond the Initiative.`,
    "Am citit cu atenție toate părerile primite după eveniment. Ne bucură că panelurile, invitații și sesiunile de Blitz Networking au fost apreciate și că mulți dintre voi ați plecat cu contacte noi.",
    "Ne asumăm și ce nu a mers: programul a depășit orele anunțate, ritmul a fost pe alocuri lent, iar partea tehnică și așezarea meselor au avut sincope. Le corectăm la evenimentele următoare.",
    urmator,
    semn,
  ].join("\n\n");
}

function oraRo(utc) {
  if (!utc) return "";
  const d = new Date(String(utc).replace(" ", "T") + "Z");
  if (isNaN(d)) return "";
  return d.toLocaleString("ro-RO", { timeZone: "Europe/Bucharest", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export async function handleWaMult(request, env, url, s, H) {
  const p = url.pathname;
  if (p === "/api/echipa/wa-mult-trimis") {
    if (request.method !== "POST" || !H.sameOrigin(request)) return H.json({ error: "method" }, 405);
    const b = await request.json().catch(() => ({}));
    await ensureCols(env);
    await env.DB.prepare("UPDATE inscrieri SET wa_mult_trimis=datetime('now'), wa_mult_de=? WHERE id=? AND eveniment=? AND wa_mult_cui IS NOT NULL")
      .bind(String(s.who || "").slice(0, 40), Number(b.id) || 0, EVENT).run();
    return H.json({ ok: true });
  }
  if (p !== "/checkin/multumiri" && p !== "/checkin/multumiri/") return null;
  await ensureCols(env);
  const r = await env.DB.prepare(
    "SELECT id, nume, telefon, wa_mult_cui, wa_mult_prenume, wa_mult_tip, wa_mult_text, wa_mult_trimis, wa_mult_de FROM inscrieri " +
    "WHERE eveniment=? AND wa_mult_cui IS NOT NULL ORDER BY nume COLLATE NOCASE"
  ).bind(EVENT).all();
  const rows = r.results || [];
  const q = url.searchParams.get("cine");
  const who = String(s.who || "").trim().toLowerCase();
  const cine = CUI.includes(q) ? q : CUI.find((c) => who.startsWith(c.toLowerCase())) || "Iustin";
  const esc = H.esc;
  const grup = (c) => rows.filter((x) => x.wa_mult_cui === c);
  const tab = (c) => {
    const g = grup(c);
    return `<a class="btn ${c === cine ? "b-blue" : "b-ghost"}" href="/checkin/multumiri?cine=${c}">${c} (${g.length}, rămase ${g.filter((x) => !x.wa_mult_trimis).length})</a>`;
  };
  const g = grup(cine);
  const sel = [...g.filter((x) => !x.wa_mult_trimis), ...g.filter((x) => x.wa_mult_trimis)];
  const net = g.filter((x) => !x.wa_mult_trimis).length;
  const card = (x) => {
    const nr = waNumber(x.telefon);
    const msg = waMultMessage(x);
    const btn = nr
      ? `<div class="acts"><a class="btn ${x.wa_mult_trimis ? "b-ghost" : "b-green"}" data-wa="${x.id}" data-api="/api/echipa/wa-mult-trimis" href="https://wa.me/${nr}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${x.wa_mult_trimis ? "Retrimite pe WhatsApp" : "Trimite pe WhatsApp"}</a></div>`
      : `<p class="muted mt">Număr de telefon lipsă sau incomplet.</p>`;
    return `<div class="card mt" id="p${x.id}"><p class="val" style="color:#fff">${esc(x.nume)}</p>
<p class="muted">${esc(x.telefon || "fără telefon")}</p><p class="lab mt">${esc(TIPURI[x.wa_mult_tip] || TIPURI.general)}</p>
<p class="muted mt" style="white-space:pre-wrap">${esc(msg)}</p>
<p class="muted mt" data-st="${x.id}">${x.wa_mult_trimis ? `Trimis pe WhatsApp: ${esc(oraRo(x.wa_mult_trimis))}${x.wa_mult_de ? ", de " + esc(x.wa_mult_de) : ""}` : ""}</p>${btn}</div>`;
  };
  const inner = `<p class="k">Panoul echipei</p><h1>Mulțumiri pe WhatsApp</h1>
<div class="card mt"><p class="lab">INSTRUCȚIUNI</p><p class="muted mt">Fiecare trimite doar lista lui. Mesajele se trimit pe rând, în serii de cel mult 10, cu pauză de câteva minute între serii, ca numărul să nu fie restricționat de WhatsApp. Butonul verde deschide WhatsApp cu mesajul gata scris; apăsați Trimite în WhatsApp.</p></div>
<div class="acts">${CUI.map(tab).join("")}</div>
<div class="card mt"><p class="lab">LISTA LUI ${esc(cine.toUpperCase())}, NETRIMISE</p><p class="big">${net}<span style="font-size:18px;color:#B9BBD6"> din ${g.length}</span></p></div>
${sel.map(card).join("") || '<div class="card mt"><p class="val" style="color:#fff">Nicio persoană în această listă.</p></div>'}
<a class="btn b-ghost mt" href="/checkin">Înapoi la panou</a>`;
  return H.html(H.shell("Mulțumiri pe WhatsApp", inner, `<script src="/assets/js/wa-invit.js?v=${JS_VERSION}"></script>`));
}

// Mesajul de cozonaci „Dar din Dar” (17 dec 2026), trimis pe WhatsApp de aceiași trei colegi, pe aceleași liste (wa_mult_cui).
// Pagina /checkin/cozonaci-wa. Sunt scoși cei dezabonați și cei care au deja o comandă de cozonaci (după telefon sau e-mail).
// Apăsarea se marchează separat, în `inscrieri.wa_coz_trimis` / `wa_coz_de`.
const LINK_REEL = "https://www.facebook.com/share/r/1E6DGeEVef/";
const tel9 = (t) => String(t || "").replace(/\D/g, "").slice(-9);

// „Mai sunt 8 zile” era corect pe 17 decembrie; numărul se calculează după ziua trimiterii (ora României).
function zilePanaLaCraciun(acum = new Date()) {
  const azi = acum.toLocaleDateString("en-CA", { timeZone: "Europe/Bucharest" });
  const n = Math.round((Date.parse("2026-12-25") - Date.parse(azi)) / 86400000);
  return n === 1 ? "Mai este o zi" : `Mai sunt ${n} zile`;
}

// Textul, cu tot cu emoticon, este al lui Iustin (17 dec 2026); nu se rescrie. Data închiderii: 19 decembrie, corectată de el în aceeași zi (în text scria luni, 21). Se schimbă doar prenumele și semnătura.
export function waCozMessage(row) {
  const pr = String(row.wa_mult_prenume || "").trim();
  return [
    `${pr ? `${pr}, un cozonac` : "Un cozonac"}, două familii fericite. 🎄`,
    `Al nostru îi bucură pe cei dragi ție și duce un dar unui copil care așteaptă sărbătorile:\n${LINK_REEL}`,
    `${zilePanaLaCraciun()} până la Crăciun! Sâmbătă, 19 decembrie, închidem comenzile, ca să avem timp să pregătim toți cozonacii. Îți opresc unul?`,
    `${row.wa_mult_cui}, JCI Brașov`,
  ].join("\n\n");
}

async function ensureCozCols(env) {
  for (const col of ["wa_coz_trimis TEXT", "wa_coz_de TEXT"]) {
    try { await env.DB.prepare(`ALTER TABLE inscrieri ADD COLUMN ${col}`).run(); } catch (e) {}
  }
}

export async function handleWaCoz(request, env, url, s, H) {
  const p = url.pathname;
  if (p === "/api/echipa/wa-coz-trimis") {
    if (request.method !== "POST" || !H.sameOrigin(request)) return H.json({ error: "method" }, 405);
    const b = await request.json().catch(() => ({}));
    await ensureCozCols(env);
    await env.DB.prepare("UPDATE inscrieri SET wa_coz_trimis=datetime('now'), wa_coz_de=? WHERE id=? AND eveniment=? AND wa_mult_cui IS NOT NULL")
      .bind(String(s.who || "").slice(0, 40), Number(b.id) || 0, EVENT).run();
    return H.json({ ok: true });
  }
  if (p !== "/checkin/cozonaci-wa" && p !== "/checkin/cozonaci-wa/") return null;
  await ensureCozCols(env);
  const r = await env.DB.prepare(
    "SELECT id, nume, telefon, email, wa_mult_cui, wa_mult_prenume, wa_coz_trimis, wa_coz_de FROM inscrieri " +
    "WHERE eveniment=? AND wa_mult_cui IS NOT NULL AND dezabonat IS NULL ORDER BY nume COLLATE NOCASE"
  ).bind(EVENT).all();
  let com = [];
  try { com = (await env.DB.prepare("SELECT telefon, email FROM cozonaci_comenzi WHERE anulat_la IS NULL").all()).results || []; } catch (e) {}
  const telCom = new Set(com.map((c) => tel9(c.telefon)).filter((t) => t.length === 9));
  const mailCom = new Set(com.map((c) => String(c.email || "").trim().toLowerCase()).filter(Boolean));
  const rows = (r.results || []).filter((x) => !telCom.has(tel9(x.telefon)) && !mailCom.has(String(x.email || "").trim().toLowerCase()));
  const q = url.searchParams.get("cine");
  const who = String(s.who || "").trim().toLowerCase();
  const cine = CUI.includes(q) ? q : CUI.find((c) => who.startsWith(c.toLowerCase())) || "Iustin";
  const esc = H.esc;
  const grup = (c) => rows.filter((x) => x.wa_mult_cui === c);
  const tab = (c) => {
    const g = grup(c);
    return `<a class="btn ${c === cine ? "b-blue" : "b-ghost"}" href="/checkin/cozonaci-wa?cine=${c}">${c} (${g.length}, rămase ${g.filter((x) => !x.wa_coz_trimis).length})</a>`;
  };
  const g = grup(cine);
  const sel = [...g.filter((x) => !x.wa_coz_trimis), ...g.filter((x) => x.wa_coz_trimis)];
  const net = g.filter((x) => !x.wa_coz_trimis).length;
  const card = (x) => {
    const nr = waNumber(x.telefon);
    const msg = waCozMessage(x);
    const btn = nr
      ? `<div class="acts"><a class="btn ${x.wa_coz_trimis ? "b-ghost" : "b-green"}" data-wa="${x.id}" data-api="/api/echipa/wa-coz-trimis" href="https://wa.me/${nr}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${x.wa_coz_trimis ? "Retrimite pe WhatsApp" : "Trimite pe WhatsApp"}</a></div>`
      : `<p class="muted mt">Număr de telefon lipsă sau incomplet.</p>`;
    return `<div class="card mt" id="p${x.id}"><p class="val" style="color:#fff">${esc(x.nume)}</p>
<p class="muted">${esc(x.telefon || "fără telefon")}</p>
<p class="muted mt" style="white-space:pre-wrap">${esc(msg)}</p>
<p class="muted mt" data-st="${x.id}">${x.wa_coz_trimis ? `Trimis pe WhatsApp: ${esc(oraRo(x.wa_coz_trimis))}${x.wa_coz_de ? ", de " + esc(x.wa_coz_de) : ""}` : ""}</p>${btn}</div>`;
  };
  const inner = `<p class="k">Panoul echipei</p><h1>Cozonaci pe WhatsApp</h1>
<div class="card mt"><p class="lab">INSTRUCȚIUNI</p><p class="muted mt">Fiecare trimite doar lista lui. Mesajele se trimit pe rând, în serii de cel mult 10, cu pauză de câteva minute între serii, ca numărul să nu fie restricționat de WhatsApp. Cei care au comandat deja cozonaci nu apar în listă.</p></div>
<div class="acts">${CUI.map(tab).join("")}</div>
<div class="card mt"><p class="lab">LISTA LUI ${esc(cine.toUpperCase())}, NETRIMISE</p><p class="big">${net}<span style="font-size:18px;color:#B9BBD6"> din ${g.length}</span></p></div>
${sel.map(card).join("") || '<div class="card mt"><p class="val" style="color:#fff">Nicio persoană în această listă.</p></div>'}
<a class="btn b-ghost mt" href="/checkin">Înapoi la panou</a>`;
  return H.html(H.shell("Cozonaci pe WhatsApp", inner, `<script src="/assets/js/wa-invit.js?v=${JS_VERSION}"></script>`));
}
