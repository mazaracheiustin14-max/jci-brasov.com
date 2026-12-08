// Banca Dorințelor (20 decembrie 2026, Zărnești): înscrierea familiilor, biletul cu QR, donația și intrarea.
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

const SITE = "https://jci-brasov.com";
export const BANCA_BASE = 2000000000; // id în coada de e-mail: -(BANCA_BASE + id)
export const PRET_ADULT = 50; // lei; copiii intră gratuit
export const REVOLUT = "https://revolut.me/iustinmazarache";
const PAGE = "/banca-dorintelor";
const TOKEN_RE = /^[a-f0-9]{32}$/;
const EMAIL_RE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$/;
const EV = { data: "Duminică, 20 decembrie 2026", ora: "16:00", loc: "Clădirea istorică a fostei BCR, Zărnești" };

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
  if (f.copii > 0 && !f.varste) err.push("Scrie vârstele copiilor.");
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
async function ticketPage(env, token, nou) {
  const r = await byToken(env, token);
  if (!r) return html(shell("Bilet negăsit", `<h1>Biletul nu a fost găsit</h1><p class="muted">Verifică linkul primit sau scrie-ne la contact@jci-brasov.com.</p>`), 404);
  const inner = `${nou ? '<div class="ok-msg">Înscrierea a fost salvată. Biletul ajunge și pe e-mail în câteva minute.</div>' : ""}
<p class="k">Biletul familiei</p><h1>Ne vedem pe 20 decembrie</h1>
<div class="t"><div class="in"><p class="lab">TITULAR DE CONT</p><p class="name">${esc(r.nume)}</p><p class="val">${cine(r)}</p>
<div class="grid2"><div><p class="lab">DATA</p><p class="val">${EV.data}</p></div><div><p class="lab">INTRARE</p><p class="val">De la ${EV.ora}</p></div></div>
<div class="mt"><p class="lab">LOCUL</p><p class="val">${EV.loc}</p></div></div>
<hr class="sep"><div class="qr"><div id="qr" data-url="${SITE}/banca/c/${token}" role="img" aria-label="Cod QR de intrare"></div><p>Arată acest cod la intrare. Salvează o captură de ecran, ca să îl ai și fără internet.</p></div></div>
${donCard(r)}
${r.cozonac ? '<p class="muted mt">Cozonacul comandat prin Dar din Dar te așteaptă la Ghișeul de Retrageri.</p>' : ""}
<a class="btn b-ghost mt" href="${PAGE}">Detalii despre eveniment</a>`;
  const head = `<meta property="og:title" content="Bilet Banca Dorințelor: ${esc(r.nume)}"><meta property="og:description" content="${EV.data}, de la ${EV.ora}, Zărnești"><meta property="og:image" content="${SITE}/banca/bilet/${token}/qr.png">`;
  return html(shell("Biletul tău", inner, `<script src="/assets/js/qrcode.js"></script><script src="/assets/js/bilet.js"></script>`, head));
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
  const subject = "Biletul familiei tale la Banca Dorințelor, 20 decembrie";
  const text = `Bună, ${r.nume},

Înscrierea la Banca Dorințelor este confirmată: ${cine(r)}.

Data: ${EV.data}, intrare de la ora ${EV.ora}
Locul: ${EV.loc}

Biletul cu codul QR: ${bilet}
Arată codul la intrare, de pe telefon.

Donația biletului: ${lei(r.suma)} (${lei(PRET_ADULT)} de adult, copiii intră gratuit).
${paid ? "Am primit donația. Mulțumim." : `Poți dona pe Revolut, la ${REVOLUT}, cu mențiunea „Banca Dorințelor” și numele de pe bilet, sau în numerar, la intrare.`}

Ne vedem pe 20 decembrie.
Echipa JCI Brașov
contact@jci-brasov.com, +40 790 827 426`;
  const row = (k, v) => `<tr><td style="padding:6px 0;${F};font-size:13px;color:#A9ABC8;letter-spacing:.06em">${k}</td></tr><tr><td style="padding:0 0 12px;${F};font-size:17px;font-weight:bold;color:#FFFFFF">${v}</td></tr>`;
  const htmlBody = `<div style="margin:0;padding:0;background:#130F2D"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#130F2D" style="background:#130F2D"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 0 22px"><img src="${cid ? "cid:logo" : SITE + "/assets/img/logo-jci-brasov-invers.png"}" width="120" alt="JCI Brașov" style="display:block;border:0;height:auto"></td></tr>
<tr><td style="${F};font-size:13px;font-weight:bold;letter-spacing:.08em;color:#57BCBC;padding:0 0 8px">BANCA DORINȚELOR</td></tr>
<tr><td style="${F};font-size:28px;line-height:1.2;font-weight:bold;color:#FFFFFF;padding:0 0 14px">Contul familiei tale este deschis</td></tr>
<tr><td style="${F};font-size:16px;line-height:1.6;color:#D9DAEA;padding:0 0 22px">Bună, ${esc(r.nume)}. Înscrierea este confirmată. Mai jos ai biletul cu codul QR, pe care îl arăți la intrare, de pe telefon.</td></tr>
<tr><td bgcolor="#1A1646" style="background:#1A1646;border-radius:16px;padding:22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${row("TITULAR DE CONT", esc(r.nume) + ", " + cine(r))}${row("DATA", EV.data + ", de la ora " + EV.ora)}${row("LOCUL", EV.loc)}
<tr><td align="center" bgcolor="#FFFFFF" style="background:#FFFFFF;border-radius:12px;padding:10px"><img src="${cid ? "cid:qr" : bilet + "/qr.png"}" width="200" height="200" alt="Codul QR al biletului" style="display:block;margin:0 auto;border:0"></td></tr>
<tr><td align="center" style="padding:18px 0 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#0097D7" style="background:#0097D7;border-radius:999px">
<a href="${bilet}" style="display:inline-block;padding:14px 28px;${F};font-size:16px;font-weight:bold;color:#FFFFFF;text-decoration:none">Deschide biletul</a></td></tr></table></td></tr>
</table></td></tr>
<tr><td style="padding:18px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td bgcolor="#2A2440" style="background:#2A2440;border:1px solid #EFC40F;border-radius:16px;padding:22px">
<p style="margin:0 0 4px;${F};font-size:13px;letter-spacing:.06em;color:#EFC40F;font-weight:bold">DONAȚIA BILETULUI</p>
<p style="margin:0 0 8px;${F};font-size:30px;font-weight:bold;color:#FFFFFF">${lei(r.suma)}</p>
<p style="margin:0;${F};font-size:15px;line-height:1.6;color:#D9DAEA">${pl(r.adulti, "adult", "adulți")} x ${lei(PRET_ADULT)}. Copiii intră gratuit. ${paid ? "Am primit donația. Mulțumim." : `Poți dona pe Revolut, cu mențiunea „Banca Dorințelor” și numele de pe bilet, sau în numerar, la intrare.`}</p>
${paid ? "" : `<p style="margin:16px 0 0"><a href="${REVOLUT}" style="${F};font-size:16px;font-weight:bold;color:#7FD3F7">Donează pe Revolut</a></p>`}
</td></tr></table></td></tr>
<tr><td style="${F};font-size:13px;line-height:1.6;color:#A9ABC8;padding:22px 0 0">Ai primit acest e-mail pentru că ai înscris familia la Banca Dorințelor, pe jci-brasov.com. Întrebări: contact@jci-brasov.com, +40 790 827 426.</td></tr>
</table></td></tr></table></div>`;
  const out = { subject, text, html: htmlBody };
  if (cid) out.inline = { logo: `${SITE}/assets/img/logo-jci-brasov-invers.png`, qr: `${bilet}/qr.png` };
  return out;
}
