// Banca Dorințelor (sâmbătă, 19 decembrie 2026, ora 14:00, Zărnești): înscrierea familiilor, biletul cu QR, donația și intrarea.
// Pagina publică e generată de src/banca.py. Tabel propriu în D1 (banca_inscrieri), separat de evenimentul din 26 noiembrie.
//   POST /api/banca                     înscrierea (formularul de pe /banca-dorintelor)
//   GET  /banca/bilet/<cod>             biletul familiei: QR, donația de achitat (Revolut sau numerar la intrare)
//   GET  /banca/bilet/<cod>/qr.png      imaginea QR, pentru e-mail
//   GET  /banca/c/<cod>                 fișa de la intrare, doar pentru echipa conectată (altfel duce la bilet)
//   GET  /checkin/banca                 panoul echipei: totaluri, căutare, export CSV (?csv=1)
//   POST /api/banca/staff               acțiunile echipei: donație primită, intrare confirmată, anulări
// Biletul pleacă pe e-mail prin coada din Gmail (worker/invitatii.js: pendingBanca, markBanca).
import { staffSession, sameOrigin, esc, html, CHECKIN_CSS } from "./checkin.js";
import { qrPng } from "./invitatii.js";
import { ROS, SEM, stamp } from "./banca-cec.js";

const SITE = "https://jci-brasov.com";
export const BANCA_BASE = 2000000000; // id în coada de e-mail: -(BANCA_BASE + id)
export const PRET_ADULT = 50; // lei; copiii intră gratuit
export const REVOLUT = "https://revolut.me/iustinmazarache";
const PAGE = "/banca-dorintelor";
const TOKEN_RE = /^[a-f0-9]{32}$/;
const EMAIL_RE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$/;
const EV = { data: "Sâmbătă, 19 decembrie 2026", ora: "14:00", loc: "Clădirea istorică a sucursalei BCR, Zărnești" };
export const MAPS = "https://share.google/p5r0pgFc3Oh4AcxTB"; // locația, linkul trimis de Iustin
// Calendar: 19 decembrie 2026, 14:00-17:00 ora României (ora de final e presupusă), cu memento cu o zi și cu două ore înainte.
const CAL = { start: "20261219T120000Z", end: "20261219T150000Z", titlu: "Banca Dorințelor, JCI Brașov", desc: "Eveniment de Crăciun pentru părinți și copii. Arată la intrare codul QR din biletul primit pe e-mail. Detalii: https://jci-brasov.com/banca-dorintelor" };
export const GCAL = "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(CAL.titlu) + "&dates=" + CAL.start + "/" + CAL.end +
  "&details=" + encodeURIComponent(CAL.desc) + "&location=" + encodeURIComponent(EV.loc) + "&ctz=Europe/Bucharest";
const icsEsc = (v) => v.replace(/([,;\\])/g, "\\$1");
const ICS = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//JCI Brasov//Banca Dorintelor//RO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
  "UID:banca-dorintelor-2026@jci-brasov.com", "DTSTAMP:20261208T120000Z", "DTSTART:" + CAL.start, "DTEND:" + CAL.end, "SUMMARY:" + icsEsc(CAL.titlu),
  "LOCATION:" + icsEsc(EV.loc), "DESCRIPTION:" + icsEsc(CAL.desc), "URL:https://jci-brasov.com/banca-dorintelor",
  "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Banca Dorintelor, maine la 14:00", "TRIGGER:-P1D", "END:VALARM",
  "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Banca Dorintelor, peste doua ore", "TRIGGER:-PT2H", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");

const clean = (v, max) => (typeof v === "string" ? v : "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const noFormula = (v) => (/^[=+\-@\t\r]/.test(String(v)) ? "'" + v : v);
const lei = (n) => `${n} lei`;
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function oraRo(utc) {
  if (!utc) return "";
  return new Date(utc.replace(" ", "T") + "Z").toLocaleTimeString("ro-RO", { timeZone: "Europe/Bucharest", hour: "2-digit", minute: "2-digit" });
}

let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS banca_inscrieri (
    id INTEGER PRIMARY KEY AUTOINCREMENT, creat TEXT DEFAULT (datetime('now')), token TEXT UNIQUE,
    nume TEXT NOT NULL, telefon TEXT, email TEXT NOT NULL UNIQUE, adulti INTEGER NOT NULL, copii INTEGER NOT NULL, varste TEXT,
    cozonac INTEGER DEFAULT 0, mesaj TEXT, plata TEXT, suma INTEGER NOT NULL, acord_marketing INTEGER DEFAULT 0,
    platit_la TEXT, platit_prin TEXT, platit_de TEXT, prezent_la TEXT, prezent_de TEXT, email_trimis TEXT)`).run();
  ready = true;
}

function shell(title, inner, scripts = "", head = "") {
  return `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#130F2D"><title>${esc(title)}</title>${head}
<link rel="icon" href="/assets/img/favicon-32.png"><style>${CHECKIN_CSS}
.don{border:1px solid rgba(239,196,15,.55);background:rgba(239,196,15,.08)}.don.ok{border-color:#1FA463;background:#123D2B}
.sum{font-size:34px;font-weight:800;letter-spacing:-.02em;line-height:1.15;margin-top:4px}
.list a{display:block;color:#fff;text-decoration:none;padding:12px 0;border-top:1px solid rgba(255,255,255,.1)}.list a b{display:block}
.tg{display:inline-block;font-size:12px;font-weight:700;border-radius:99px;padding:3px 9px;margin:6px 6px 0 0;background:rgba(255,255,255,.1)}
.tg.g{background:#123D2B;color:#9BE7C0}.tg.y{background:rgba(239,196,15,.16);color:#F6DC6B}
form.i{display:block}</style></head><body><div class="w">
<div class="top"><img src="/assets/img/logo-jci-brasov-invers.png" alt="JCI Brașov"><span class="pill">BANCA DORINȚELOR</span></div>
${inner}</div>${scripts}</body></html>`;
}

async function byToken(env, t) {
  if (!TOKEN_RE.test(t)) return null;
  await ensure(env);
  return env.DB.prepare("SELECT * FROM banca_inscrieri WHERE token=?").bind(t).first();
}
const cine = (r) => `${pl(r.adulti, "adult", "adulți")}${r.copii ? ", " + pl(r.copii, "copil", "copii") : ""}`;

// ---------- înscrierea ----------
async function signup(request, env, ctx, H) {
  const origin = request.headers.get("Origin");
  if (origin && !sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  let d;
  try { d = await request.formData(); } catch { return new Response("Bad Request", { status: 400 }); }
  const done = (q) => Response.redirect(`${SITE}/banca/inscriere-primita${q || ""}`, 303);
  if (clean(d.get("_honey"), 100) !== "") return done();
  const f = {
    nume: clean(d.get("nume"), 120), telefon: clean(d.get("telefon"), 40), email: clean(d.get("email"), 160).toLowerCase(),
    adulti: parseInt(clean(d.get("adulti"), 3), 10), copii: parseInt(clean(d.get("copii"), 3), 10), varste: clean(d.get("varste"), 120),
    cozonac: clean(d.get("cozonac"), 4) === "da" ? 1 : 0, mesaj: clean(d.get("mesaj"), 1000),
    plata: clean(d.get("plata"), 10) === "numerar" ? "numerar" : "revolut", acord_marketing: d.get("acord_marketing") ? 1 : 0,
  };
  const err = [];
  if (f.nume.length < 3) err.push("Numele părintelui lipsește.");
  if (f.telefon.replace(/\D/g, "").length < 9) err.push("Numărul de telefon nu este complet.");
  if (!EMAIL_RE.test(f.email)) err.push("Adresa de e-mail nu este validă.");
  if (!(f.adulti >= 1 && f.adulti <= 10)) err.push("Numărul de adulți trebuie să fie între 1 și 10.");
  if (!(f.copii >= 0 && f.copii <= 10)) err.push("Numărul de copii trebuie să fie între 0 și 10.");
  if (!d.get("acord")) err.push("Este nevoie de acordul pentru prelucrarea datelor.");
  if (err.length) return H.formErrorPage(err, false, PAGE + "#inscriere");

  await ensure(env);
  const token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const suma = f.adulti * PRET_ADULT;
  let res;
  try {
    res = await env.DB.prepare(
      "INSERT OR IGNORE INTO banca_inscrieri (token,nume,telefon,email,adulti,copii,varste,cozonac,mesaj,plata,suma,acord_marketing) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)"
    ).bind(token, f.nume, f.telefon, f.email, f.adulti, f.copii, f.varste, f.cozonac, f.mesaj, f.plata, suma, f.acord_marketing).run();
  } catch (e) {
    console.log("banca:", e && e.message);
    return H.formErrorPage("Înscrierea nu a putut fi salvată. Încearcă din nou peste câteva minute sau scrie-ne la contact@jci-brasov.com.", false, PAGE + "#inscriere", 503);
  }
  if (!(res.meta && res.meta.changes > 0)) {
    // Adresă deja înscrisă: nu arătăm biletul altcuiva; îl retrimitem pe e-mail, cel mult o dată pe oră.
    await env.DB.prepare("UPDATE banca_inscrieri SET email_trimis=NULL WHERE email=? AND (email_trimis IS NULL OR email_trimis < datetime('now','-1 hour') OR email_trimis LIKE 'eroare%')").bind(f.email).run();
    return done("?s=existent");
  }
  // Anunțul către organizatori intră în coada de formulare (pleacă din Gmail în cel mult 5 minute).
  const note = env.DB.prepare("INSERT INTO formulare (subiect, email, date) VALUES (?, ?, ?)").bind(
    `Înscriere Banca Dorințelor: ${f.nume}`.slice(0, 150), f.email,
    JSON.stringify({ Nume: f.nume, Telefon: f.telefon, "E-mail": f.email, Adulți: f.adulti, Copii: f.copii, "Vârstele copiilor": f.varste,
      "Cozonac Dar din Dar": f.cozonac ? "Da, îl ridică la eveniment" : "Nu", Donație: `${lei(suma)}, ${f.plata === "numerar" ? "numerar la intrare" : "pe Revolut"}`, Mesaj: f.mesaj })
  ).run().catch((e) => console.log("banca notify:", e && e.message));
  if (ctx && ctx.waitUntil) ctx.waitUntil(note); else await note;
  return Response.redirect(`${SITE}/banca/bilet/${token}?nou=1`, 303);
}

function receivedPage(existent) {
  return html(shell("Înscriere primită", existent
    ? `<p class="k">Banca Dorințelor</p><h1>Adresa este deja înscrisă</h1><div class="card"><p class="muted">Am retrimis biletul cu codul QR pe adresa de e-mail folosită la înscriere. Ajunge în cel mult câteva minute. Verifică și folderul Spam.</p></div><a class="btn b-ghost mt" href="${PAGE}">Înapoi la eveniment</a>`
    : `<p class="k">Banca Dorințelor</p><h1>Mulțumim</h1><div class="card"><p class="muted">Am primit înscrierea.</p></div><a class="btn b-ghost mt" href="${PAGE}">Înapoi la eveniment</a>`));
}

// ---------- biletul ----------
function donCard(r) {
  if (r.platit_la) return `<div class="card don ok mt"><p class="lab">DONAȚIE PRIMITĂ</p><p class="sum">${lei(r.suma)}</p><p class="muted mt">Mulțumim. Biletul este complet.</p></div>`;
  return `<div class="card don mt"><p class="lab">DONAȚIA BILETULUI</p><p class="sum">${lei(r.suma)}</p>
<p class="muted">${pl(r.adulti, "adult", "adulți")} x ${lei(PRET_ADULT)}. Copiii intră gratuit.</p>
<a class="btn b-blue mt" href="${REVOLUT}" target="_blank" rel="noopener">Donează pe Revolut</a>
<p class="muted mt">La detaliile plății scrie „Banca Dorințelor” și numele de pe bilet, ca să o putem confirma. Poți dona și în numerar, la intrare.</p></div>`;
}
// Biletul are forma cecului din pagina evenimentului (desenele vin din worker/banca-cec.js, generat de src/banca.py).
// Ștampila spune „ÎNSCRIS” până la primirea donației și „DEPUS” după.
const nrCec = (r) => "2026-" + String(r.id).padStart(4, "0");
const CEC_CSS = `<style>
@font-face{font-family:'Plus Jakarta Sans';src:url(/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2) format('woff2');font-weight:200 800;unicode-range:U+0000-00FF}
@font-face{font-family:'Plus Jakarta Sans';src:url(/assets/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2) format('woff2');font-weight:200 800;unicode-range:U+0100-02AF,U+0218-021B}
@font-face{font-family:Arvo;src:url(/assets/fonts/arvo-latin-400-normal.woff2) format('woff2');font-weight:400;font-style:normal}
@font-face{font-family:Arvo;src:url(/assets/fonts/arvo-latin-400-italic.woff2) format('woff2');font-weight:400;font-style:italic}
@font-face{font-family:Arvo;src:url(/assets/fonts/arvo-latin-700-normal.woff2) format('woff2');font-weight:700;font-style:normal}
@font-face{font-family:'Roboto Slab';src:url(/assets/fonts/roboto-slab-latin-wght-normal.woff2) format('woff2');font-weight:100 900;unicode-range:U+0000-00FF,U+2000-206F,U+20AC}
@font-face{font-family:'Roboto Slab';src:url(/assets/fonts/roboto-slab-latin-ext-wght-normal.woff2) format('woff2');font-weight:100 900;unicode-range:U+0100-02AF,U+0218-021B,U+1E00-1EFF}
.cq{background:#EEF6FA;border-radius:18px;padding:9px;color:#130F2D;box-shadow:0 30px 70px -30px rgba(0,0,0,.8)}
.cq-b{position:relative;border:3px solid #0097D7;outline:2px solid #57BCBC;outline-offset:2px;border-radius:10px;padding:20px 18px 22px;overflow:hidden;
 background:repeating-radial-gradient(circle at 0 30%,transparent 0 13px,rgba(87,188,188,.10) 13px 14.5px),linear-gradient(135deg,#F7FBFD,#E6F1F6)}
.cq-b::before{content:"";position:absolute;inset:6px;border:1px dashed #8E99A8;border-radius:6px;pointer-events:none}
.cq-b>*{position:relative}
.cq-h{display:flex;gap:12px;align-items:center}
.cq-r{position:relative;flex:none;width:104px;height:104px}.cq-r svg{width:100%;height:100%;display:block}
.cq-t{font-family:Arvo,'Roboto Slab',Georgia,serif;font-weight:700;font-size:21px;line-height:1.15;letter-spacing:.01em}
.cq-s{font-size:12.5px;font-weight:700;color:#0097D7;margin-top:4px;line-height:1.3}
.cq-n{font-size:12.5px;color:#4A4862;margin-top:4px}
.cq-l{font-size:13px;color:#4A4862;margin-top:18px}
.cq-o{font-family:Arvo,'Roboto Slab',Georgia,serif;font-style:italic;font-size:25px;line-height:1.2;color:#0097D7;padding:2px 0 6px 8px;border-bottom:2px solid #130F2D;overflow-wrap:anywhere}
.cq-sum{display:flex;align-items:center;gap:10px;margin-top:14px;font-size:13px;color:#4A4862}
.cq-sum b{flex:1;background:#130F2D;color:#fff;font-family:Arvo,'Roboto Slab',Georgia,serif;font-weight:400;font-size:16px;padding:8px 12px;border-radius:5px}
.cq-g{display:grid;grid-template-columns:1fr 1fr;gap:14px 12px;margin-top:18px}
.cq-g p{font-size:11.5px;font-weight:800;letter-spacing:.08em;color:#0097D7}.cq-g b{display:block;font-size:16px;line-height:1.3;color:#130F2D;margin-top:2px}
.cq-g .w2{grid-column:1/-1}
.cq-qr{margin-top:18px;padding-top:18px;border-top:2px dashed #8E99A8;text-align:center}
.cq-qr #qr{width:212px;margin:0 auto;background:#fff;padding:8px;border-radius:10px}.cq-qr #qr svg{display:block;width:100%;height:auto}
.cq-qr p{font-size:13.5px;line-height:1.45;color:#4A4862;margin-top:10px}
.cq-f{display:flex;justify-content:space-between;align-items:flex-end;margin-top:8px;padding-bottom:12px;border-bottom:3px solid #EFC40F}
.cq-f .sg{width:46%}.cq-f .sg svg{display:block;width:110px;height:auto;margin-left:2px}
.cq-f .sg p{border-top:2px solid #130F2D;padding-top:6px;font-size:12px;color:#4A4862}
.cq-f>svg{width:108px;height:108px;margin:0 0 -6px 0}
</style>`;
async function ticketPage(env, token, nou) {
  const r = await byToken(env, token);
  if (!r) return html(shell("Bilet negăsit", `<h1>Biletul nu a fost găsit</h1><p class="muted">Verifică linkul primit sau scrie-ne la contact@jci-brasov.com.</p>`), 404);
  const inner = `${nou ? '<div class="ok-msg">Înscrierea a fost salvată. Biletul ajunge și pe e-mail în câteva minute.</div>' : ""}
<p class="k">Biletul familiei</p><h1>Ne vedem pe 19 decembrie</h1>
<div class="cq mt"><div class="cq-b">
<div class="cq-h"><div class="cq-r">${ROS}</div><div><p class="cq-t">BANCA DORINȚELOR</p><p class="cq-s">Sucursala Zărnești, emis de JCI Brașov</p><p class="cq-n">Nr. ${nrCec(r)}</p></div></div>
<p class="cq-l">Plătiți la ordinul</p><p class="cq-o">${esc(r.nume)}</p>
<div class="cq-sum"><span>Suma de</span><b>o după-amiază de Crăciun</b></div>
<div class="cq-g"><div><p>TITULARI</p><b>${cine(r)}</b></div><div><p>INTRARE</p><b>De la ${EV.ora}</b></div><div class="w2"><p>DATA</p><b>${EV.data}</b></div><div class="w2"><p>LOCUL</p><b>${EV.loc}</b></div></div>
<div class="cq-qr"><div id="qr" data-url="${SITE}/banca/c/${token}" role="img" aria-label="Cod QR de intrare"></div><p>Arată acest cod la intrare. Salvează o captură de ecran, ca să îl ai și fără internet.</p></div>
<div class="cq-f"><div class="sg">${SEM}<p>Semnătura casierului</p></div>${stamp(r.platit_la ? "DEPUS" : "ÎNSCRIS")}</div>
</div></div>
${nou ? '<div class="card mt" id="cal-auto" hidden><p class="muted">Deschidem calendarul în <b id="cal-n">3</b> secunde, ca să salvezi data. <a href="#" id="cal-stop" style="color:#fff">Nu acum</a></p></div>' : ""}
<a class="btn b-blue mt" id="cal-main" href="${GCAL}" target="_blank" rel="noopener" data-ics="/banca/calendar.ics"${nou ? ' data-auto="1"' : ""}>Adaugă în calendar</a>
<p class="muted" style="text-align:center;margin-top:8px"><a id="cal-alt" href="/banca/calendar.ics" style="color:#B9BBD6">Fișier pentru iPhone sau Outlook</a></p>
<a class="btn b-ghost mt" href="${MAPS}" target="_blank" rel="noopener">Cum ajung la locație</a>
${donCard(r)}
${r.cozonac ? '<p class="muted mt">Cozonacul comandat prin Dar din Dar te așteaptă la Ghișeul de Retrageri.</p>' : ""}
<a class="btn b-ghost mt" href="${PAGE}">Detalii despre eveniment</a>`;
  const head = `<meta property="og:title" content="Bilet Banca Dorințelor: ${esc(r.nume)}"><meta property="og:description" content="${EV.data}, de la ${EV.ora}, Zărnești"><meta property="og:image" content="${SITE}/banca/bilet/${token}/qr.png">${CEC_CSS}`;
  return html(shell("Biletul tău", inner, `<script src="/assets/js/qrcode.js"></script><script src="/assets/js/bilet.js"></script><script src="/assets/js/banca-bilet.js"></script>`, head));
}

// ---------- echipa ----------
const act = (token, a, label, cls, back) => `<form class="i" method="POST" action="/api/banca/staff"><input type="hidden" name="token" value="${token}"><input type="hidden" name="a" value="${a}"><input type="hidden" name="back" value="${back || ""}"><button class="btn ${cls} mt" type="submit">${label}</button></form>`;

async function scanPage(env, token, s) {
  const r = await byToken(env, token);
  if (!r) return html(shell("Cod necunoscut", `<div class="state s-warn"><p class="k" style="color:#fff">COD NECUNOSCUT</p><h1>Biletul nu există</h1><p class="muted">Caută familia după nume, în panou.</p></div><a class="btn b-blue mt" href="/checkin/banca">Panoul Banca Dorințelor</a>`), 404);
  const info = `<p class="name" style="color:#fff">${esc(r.nume)}</p><p class="val" style="color:#fff">${cine(r)}</p>${r.varste ? `<p class="muted">Vârste: ${esc(r.varste)}</p>` : ""}
${r.cozonac ? '<span class="tg y">Ridică un cozonac Dar din Dar</span>' : ""}${r.mesaj ? `<p class="muted mt">Mesaj: ${esc(r.mesaj)}</p>` : ""}`;
  const st = r.prezent_la
    ? `<div class="state s-ok"><p class="k" style="color:#fff">INTRARE CONFIRMATĂ, ORA ${oraRo(r.prezent_la)}${r.prezent_de ? ", DE " + esc(r.prezent_de).toUpperCase() : ""}</p>${info}</div>`
    : `<div class="state s-wait"><p class="k" style="color:#fff">BILET VALID</p>${info}</div>`;
  const don = r.platit_la
    ? `<div class="card don ok mt"><p class="lab">DONAȚIE PRIMITĂ (${r.platit_prin === "numerar" ? "NUMERAR" : "REVOLUT"})</p><p class="sum">${lei(r.suma)}</p><p class="muted">Bifată la ${oraRo(r.platit_la)}${r.platit_de ? " de " + esc(r.platit_de) : ""}.</p></div>${act(token, "neplatit", "Anulează donația", "b-ghost")}`
    : `<div class="card don mt"><p class="lab">DONAȚIE DE ÎNCASAT</p><p class="sum">${lei(r.suma)}</p><p class="muted">A ales: ${r.plata === "numerar" ? "numerar la intrare" : "Revolut"}.</p></div>
${act(token, "numerar", "Am primit donația în numerar", "b-green")}${act(token, "revolut", "Donația a venit pe Revolut", "b-blue")}`;
  const go = r.prezent_la ? act(token, "absent", "Anulează intrarea", "b-ghost") : act(token, "prezent", "Confirmă intrarea", "b-green");
  return html(shell("Intrare Banca Dorințelor", `${st}${don}${go}<a class="btn b-ghost mt" href="/checkin/banca">Panoul Banca Dorințelor</a><p class="muted mt" style="text-align:center">Conectat ca ${esc(s.who)}</p>`));
}

async function staffAction(request, env, s) {
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  let d;
  try { d = await request.formData(); } catch { return new Response("Bad Request", { status: 400 }); }
  const token = clean(d.get("token"), 32), a = clean(d.get("a"), 12);
  const r = await byToken(env, token);
  if (!r) return new Response("Not found", { status: 404 });
  const q = {
    numerar: ["UPDATE banca_inscrieri SET platit_la=datetime('now'), platit_prin='numerar', platit_de=? WHERE id=? AND platit_la IS NULL", s.who],
    revolut: ["UPDATE banca_inscrieri SET platit_la=datetime('now'), platit_prin='revolut', platit_de=? WHERE id=? AND platit_la IS NULL", s.who],
    neplatit: ["UPDATE banca_inscrieri SET platit_la=NULL, platit_prin=NULL, platit_de=? WHERE id=?", null],
    prezent: ["UPDATE banca_inscrieri SET prezent_la=datetime('now'), prezent_de=? WHERE id=? AND prezent_la IS NULL", s.who],
    absent: ["UPDATE banca_inscrieri SET prezent_la=NULL, prezent_de=? WHERE id=?", null],
  }[a];
  if (!q) return new Response("Bad Request", { status: 400 });
  await env.DB.prepare(q[0]).bind(q[1], r.id).run();
  return Response.redirect(`${SITE}${clean(d.get("back"), 20) === "panou" ? "/checkin/banca" : "/banca/c/" + token}`, 303);
}

async function panel(env, url, s) {
  await ensure(env);
  const all = (await env.DB.prepare("SELECT * FROM banca_inscrieri ORDER BY id DESC").all()).results || [];
  if (url.searchParams.get("csv") === "1") {
    const cols = ["id", "creat", "nume", "telefon", "email", "adulti", "copii", "varste", "cozonac", "mesaj", "plata", "suma", "platit_la", "platit_prin", "platit_de", "prezent_la", "prezent_de", "acord_marketing"];
    const csv = "﻿" + [cols.join(";"), ...all.map((r) => cols.map((c) => `"${String(noFormula(r[c] == null ? "" : r[c])).replace(/"/g, '""')}"`).join(";"))].join("\r\n");
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="banca-dorintelor.csv"', "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  }
  const sum = (f) => all.reduce((n, r) => n + f(r), 0);
  const q = clean(url.searchParams.get("q"), 60).toLowerCase();
  const rows = q ? all.filter((r) => [r.nume, r.email, r.telefon].some((v) => String(v || "").toLowerCase().includes(q))) : all;
  const item = (r) => `<a href="/banca/c/${r.token}"><b>${esc(r.nume)}</b><span class="muted">${cine(r)}, ${esc(r.telefon || "")}</span><br>
<span class="tg ${r.platit_la ? "g" : "y"}">${r.platit_la ? `Donație primită, ${lei(r.suma)} (${r.platit_prin})` : `De încasat ${lei(r.suma)} (${r.plata})`}</span>${r.prezent_la ? `<span class="tg g">Intrat la ${oraRo(r.prezent_la)}</span>` : ""}${r.cozonac ? '<span class="tg">Cozonac</span>' : ""}</a>`;
  return html(shell("Panou Banca Dorințelor", `<p class="k">Panoul echipei</p><h1>Banca Dorințelor</h1>
<div class="card"><div class="row"><div><p class="lab">FAMILII</p><p class="big">${all.length}</p></div><div><p class="lab">AU INTRAT</p><p class="big" style="color:#B9BBD6">${all.filter((r) => r.prezent_la).length}</p></div></div>
<div class="row mt"><div><p class="lab">ADULȚI</p><p class="val" style="color:#fff">${sum((r) => r.adulti)}</p></div><div><p class="lab">COPII (LIBRETE)</p><p class="val" style="color:#fff">${sum((r) => r.copii)}</p></div></div>
<div class="row mt"><div><p class="lab">DONAȚII PRIMITE</p><p class="val" style="color:#fff">${lei(sum((r) => (r.platit_la ? r.suma : 0)))}</p></div><div><p class="lab">DE ÎNCASAT</p><p class="val" style="color:#fff">${lei(sum((r) => (r.platit_la ? 0 : r.suma)))}</p></div></div>
<div class="row mt"><div><p class="lab">PE REVOLUT</p><p class="val" style="color:#fff">${lei(sum((r) => (r.platit_prin === "revolut" ? r.suma : 0)))}</p></div><div><p class="lab">NUMERAR</p><p class="val" style="color:#fff">${lei(sum((r) => (r.platit_prin === "numerar" ? r.suma : 0)))}</p></div></div>
<p class="muted mt">Cozonaci de ridicat: ${all.filter((r) => r.cozonac).length}. Pagina nu se actualizează singură; reîncarc-o.</p></div>
<form method="GET" action="/checkin/banca" class="card mt"><label class="lab" for="q">CAUTĂ DUPĂ NUME, E-MAIL SAU TELEFON</label><input id="q" name="q" class="mt" value="${esc(q)}" placeholder="ex. Popescu" autocomplete="off" enterkeyhint="search"><button class="btn b-blue mt" type="submit">Caută</button></form>
<div class="card mt"><p class="lab">${q ? "REZULTATE" : "TOATE ÎNSCRIERILE"} (${rows.length})</p><div class="list">${rows.map(item).join("") || '<p class="muted mt">Nicio înscriere.</p>'}</div></div>
<a class="btn b-ghost mt" href="/checkin/banca?csv=1">Descarcă lista (Excel)</a><a class="btn b-ghost mt" href="/checkin">Panoul general</a>
<p class="muted mt" style="text-align:center">Conectat ca ${esc(s.who)}</p>`));
}

// ---------- rutare ----------
export async function handleBanca(request, env, url, ctx, H) {
  const p = url.pathname;
  if (!env.DB) return null;
  if (p === "/api/banca") {
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
    if (await H.overLimit(request, env, "banca", 8, 20)) return H.tooMany(request);
    return signup(request, env, ctx, H);
  }
  if (p === "/banca/calendar.ics") return new Response(ICS, { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="banca-dorintelor.ics"', "Cache-Control": "public, max-age=3600" } });
  if (p === "/banca/inscriere-primita") return receivedPage(url.searchParams.get("s") === "existent");
  let m = p.match(/^\/banca\/bilet\/([a-f0-9]{32})\/qr\.png$/);
  if (m) {
    if (!(await byToken(env, m[1]))) return new Response("Not found", { status: 404 });
    return new Response(await qrPng(`${SITE}/banca/c/${m[1]}`), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400", "X-Robots-Tag": "noindex" } });
  }
  m = p.match(/^\/banca\/bilet\/([a-f0-9]{32})$/);
  if (m) return ticketPage(env, m[1], url.searchParams.get("nou") === "1");
  m = p.match(/^\/banca\/c\/([a-f0-9]{32})$/);
  if (m) {
    const s = await staffSession(request, env);
    return s ? scanPage(env, m[1], s) : Response.redirect(`${SITE}/banca/bilet/${m[1]}`, 302);
  }
  if (p === "/checkin/banca" || p === "/api/banca/staff") {
    const s = await staffSession(request, env);
    if (!s) return Response.redirect(`${SITE}/checkin`, 302);
    if (p === "/checkin/banca") return panel(env, url, s);
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
    return staffAction(request, env, s);
  }
  return null;
}

// ---------- e-mailul cu biletul (coada din Gmail) ----------
export async function pendingBanca(env, cid) {
  let rows = [];
  try { rows = (await env.DB.prepare("SELECT * FROM banca_inscrieri WHERE email_trimis IS NULL ORDER BY id LIMIT 15").all()).results || []; } catch (e) { return []; }
  return rows.map((r) => ({ id: -(BANCA_BASE + r.id), email: r.email, nume: r.nume, ...buildBancaEmail(r, cid) }));
}
export async function markBanca(env, id, val) {
  await env.DB.prepare("UPDATE banca_inscrieri SET email_trimis=? WHERE id=? AND email_trimis IS NULL").bind(val, -id - BANCA_BASE).run();
}
export function buildBancaEmail(r, cid) {
  const F = "font-family:Arial,Helvetica,sans-serif";
  const bilet = `${SITE}/banca/bilet/${r.token}`;
  const paid = !!r.platit_la;
  const subject = "Cecul familiei tale la Banca Dorințelor, 19 decembrie";
  const text = `Bună, ${r.nume},

Înscrierea la Banca Dorințelor este confirmată: ${cine(r)}.

Data: ${EV.data}, intrare de la ora ${EV.ora}
Locul: ${EV.loc}

Biletul cu codul QR: ${bilet}
Arată codul la intrare, de pe telefon.

Donația biletului: ${lei(r.suma)} (${lei(PRET_ADULT)} de adult, copiii intră gratuit).
${paid ? "Am primit donația. Mulțumim." : `Poți dona pe Revolut, la ${REVOLUT}, cu mențiunea „Banca Dorințelor” și numele de pe bilet, sau în numerar, la intrare.`}

Cum ajungi la locație: ${MAPS}
Adaugă în calendar: ${GCAL}

Ne vedem pe 19 decembrie.
Echipa JCI Brașov
contact@jci-brasov.com, +40 790 827 426`;
  const G = "font-family:Georgia,'Times New Roman',serif";
  const img = (n) => (cid ? "cid:" + n : `${SITE}/assets/img/banca/${{ rozeta: "rozeta", stampila: paid ? "stampila-depus" : "stampila-inscris", semnatura: "semnatura" }[n]}.png`);
  const det = (k, v) => `<td valign="top" style="padding:12px 8px 0 0;${F}"><span style="font-size:11px;font-weight:bold;letter-spacing:1px;color:#0097D7">${k}</span><br><span style="font-size:15px;line-height:1.35;font-weight:bold;color:#130F2D">${v}</span></td>`;
  const htmlBody = `<div style="margin:0;padding:0;background:#130F2D"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#130F2D" style="background:#130F2D"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 0 22px"><img src="${cid ? "cid:logo" : SITE + "/assets/img/logo-jci-brasov-invers.png"}" width="120" alt="JCI Brașov" style="display:block;border:0;height:auto"></td></tr>
<tr><td style="${F};font-size:15px;font-weight:bold;color:#57BCBC;padding:0 0 8px">Eveniment de Crăciun JCI Brașov</td></tr>
<tr><td style="${G};font-size:32px;line-height:1.15;font-weight:bold;color:#FFFFFF;padding:0 0 10px">Banca Dorințelor</td></tr>
<tr><td style="${G};font-size:19px;line-height:1.4;color:#FFFFFF;padding:0 0 14px">Cecul familiei tale a fost emis.</td></tr>
<tr><td style="${F};font-size:16px;line-height:1.6;color:#D9DAEA;padding:0 0 22px">Bună, ${esc(r.nume)}. Înscrierea este confirmată. Cecul de mai jos este biletul vostru: arată codul QR la intrare, de pe telefon.</td></tr>
<tr><td bgcolor="#EEF6FA" style="background:#EEF6FA;border-radius:16px;padding:8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#F7FBFD" style="background:#F7FBFD;border:3px solid #0097D7;border-radius:9px"><tr><td style="padding:4px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px dashed #8E99A8;border-radius:6px"><tr><td style="padding:14px 14px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td width="96" valign="middle" style="padding:0 10px 0 0"><img src="${img("rozeta")}" width="96" height="96" alt="19.12" style="display:block;border:0"></td>
<td valign="middle"><span style="${G};font-size:20px;line-height:1.2;font-weight:bold;color:#130F2D">BANCA DORINȚELOR</span><br><span style="${F};font-size:12px;font-weight:bold;color:#0097D7">Sucursala Zărnești, emis de JCI Brașov</span><br><span style="${F};font-size:12px;color:#4A4862">Nr. ${nrCec(r)}</span></td></tr></table>
<p style="margin:16px 0 0;${F};font-size:13px;color:#4A4862">Plătiți la ordinul</p>
<p style="margin:0;padding:2px 0 6px 8px;border-bottom:2px solid #130F2D;${G};font-style:italic;font-size:24px;line-height:1.25;color:#0097D7">${esc(r.nume)}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px"><tr>
<td width="66" style="${F};font-size:13px;color:#4A4862">Suma de</td>
<td bgcolor="#130F2D" style="background:#130F2D;border-radius:5px;padding:8px 12px;${G};font-size:16px;color:#FFFFFF">o după-amiază de Crăciun</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${det("TITULARI", cine(r))}${det("INTRARE", "De la " + EV.ora)}</tr><tr>${det("DATA", EV.data)}${det("LOCUL", EV.loc)}</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px;border-top:2px dashed #8E99A8"><tr><td align="center" style="padding:16px 0 0">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#FFFFFF" style="background:#FFFFFF;border-radius:10px;padding:8px"><img src="${cid ? "cid:qr" : bilet + "/qr.png"}" width="190" height="190" alt="Codul QR al biletului" style="display:block;border:0"></td></tr></table>
<p style="margin:10px 0 0;${F};font-size:13px;line-height:1.45;color:#4A4862">Arată acest cod la intrare, de pe telefon.</p></td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:3px solid #EFC40F"><tr>
<td valign="bottom" style="padding:0 0 12px"><img src="${img("semnatura")}" width="100" height="26" alt="" style="display:block;border:0"><table role="presentation" width="150" cellpadding="0" cellspacing="0"><tr><td style="border-top:2px solid #130F2D;padding-top:5px;${F};font-size:12px;color:#4A4862">Semnătura casierului</td></tr></table></td>
<td align="right" valign="bottom" style="padding:0 0 6px"><img src="${img("stampila")}" width="104" height="104" alt="${paid ? "Depus" : "Înscris"}, aprobat de Moș Crăciun" style="display:block;border:0"></td></tr></table>
</td></tr></table></td></tr></table></td></tr>
<tr><td align="center" style="padding:20px 0 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#0097D7" style="background:#0097D7;border-radius:14px">
<a href="${bilet}" style="display:inline-block;padding:15px 30px;${F};font-size:16px;font-weight:bold;color:#FFFFFF;text-decoration:none">Deschide biletul</a></td></tr></table></td></tr>
<tr><td align="center" style="padding:12px 0 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td align="center" style="border:2px solid #0097D7;border-radius:14px"><a href="${GCAL}" style="display:inline-block;padding:12px 14px;${F};font-size:15px;font-weight:bold;color:#FFFFFF;text-decoration:none">Adaugă în calendar</a></td>
<td width="10"></td>
<td align="center" style="border:2px solid #0097D7;border-radius:14px"><a href="${MAPS}" style="display:inline-block;padding:12px 14px;${F};font-size:15px;font-weight:bold;color:#FFFFFF;text-decoration:none">Cum ajung la locație</a></td>
</tr></table></td></tr>
<tr><td style="padding:20px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#2A2440" style="background:#2A2440;border:1px solid #EFC40F;border-radius:16px;padding:22px">
<p style="margin:0 0 4px;${F};font-size:13px;letter-spacing:.06em;color:#EFC40F;font-weight:bold">DONAȚIA BILETULUI</p>
<p style="margin:0 0 8px;${G};font-size:30px;font-weight:bold;color:#FFFFFF">${lei(r.suma)}</p>
<p style="margin:0;${F};font-size:15px;line-height:1.6;color:#D9DAEA">${pl(r.adulti, "adult", "adulți")} x ${lei(PRET_ADULT)}. Copiii intră gratuit. ${paid ? "Am primit donația. Mulțumim." : `Poți dona pe Revolut, cu mențiunea „Banca Dorințelor” și numele de pe bilet, sau în numerar, la intrare.`}</p>
${paid ? "" : `<p style="margin:16px 0 0"><a href="${REVOLUT}" style="${F};font-size:16px;font-weight:bold;color:#7FD3F7">Donează pe Revolut</a></p>`}
</td></tr></table></td></tr>
<tr><td style="${F};font-size:13px;line-height:1.6;color:#A9ABC8;padding:22px 0 0">Ai primit acest e-mail pentru că ai înscris familia la Banca Dorințelor, pe jci-brasov.com. Întrebări: contact@jci-brasov.com, +40 790 827 426.</td></tr>
</table></td></tr></table></div>`;
  const out = { subject, text, html: htmlBody };
  if (cid) out.inline = { logo: `${SITE}/assets/img/logo-jci-brasov-invers.png`, qr: `${bilet}/qr.png`, rozeta: `${SITE}/assets/img/banca/rozeta.png`,
    stampila: `${SITE}/assets/img/banca/stampila-${paid ? "depus" : "inscris"}.png`, semnatura: `${SITE}/assets/img/banca/semnatura.png` };
  return out;
}
