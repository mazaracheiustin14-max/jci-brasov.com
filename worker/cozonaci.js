// Campania Dar din Dar: comenzile de cozonaci. Pagina publică e generată de src/cozonaci.py. Tabel propriu în D1 (cozonaci_comenzi).
//   POST /api/cozonaci                  comanda (formularul de pe /cozonaci și /en/cozonaci)
//   GET  /cozonaci/comanda/<cod>        confirmarea: ce s-a comandat, totalul, butonul Revolut, preluarea
//   GET  /checkin/cozonaci              panoul echipei: câți cozonaci, cine i-a comandat, plăți, predări, export CSV (?csv=1)
//   POST /api/cozonaci/staff            acțiunile echipei: plată primită, cozonaci predați, anulări
// Comenzile se primesc până pe 19 decembrie 2026 inclusiv; distribuirea are loc între 16 și 21 decembrie; pe 19 decembrie, punct de preluare la Zărnești.
import { staffSession, sameOrigin, esc, html, CHECKIN_CSS } from "./checkin.js";

const SITE = "https://jci-brasov.com";
export const PRET = { simplu: 75, babka: 90 }; // lei pe bucată
export const REVOLUT = "https://revolut.me/iustinmazarache";
export const TERMEN = Date.UTC(2026, 11, 19, 21, 59, 59); // 19 decembrie 2026, 23:59:59, ora României
const MAX = 20; // bucăți dintr-un sortiment pe o comandă
export const TINTA = 200; // ținta campaniei, în bucăți (bara de pe pagina /cozonaci)
const TOKEN_RE = /^[a-f0-9]{32}$/;
const EMAIL_RE = /^[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,24}$/;

const L = {
  ro: {
    page: "/cozonaci", simplu: "Cozonac simplu", babka: "Babka", cur: "lei",
    loc: { zarnesti: "Zărnești, sâmbătă, 19 decembrie", brasov: "Brașov: 7:00 - 16:00 pe Strada N.D. Cocea nr. 5, 18:00 - 21:00 pe Strada Graurului nr. 11" },
    e_nume: "Numele lipsește.", e_tel: "Numărul de telefon nu este complet.", e_email: "Adresa de e-mail nu este validă.",
    e_cant: "Alege cel puțin un cozonac.", e_max: `Se pot comanda cel mult ${MAX} bucăți dintr-un sortiment. Pentru comenzi mai mari, sună-ne la +40 790 827 426.`,
    e_acord: "Este nevoie de acordul pentru prelucrarea datelor.", e_save: "Comanda nu a putut fi salvată. Încearcă din nou peste câteva minute sau scrie-ne la contact@jci-brasov.com.",
    e_closed: "Comenzile pentru această ediție s-au încheiat pe 19 decembrie.",
    k: "Dar din Dar", h_new: "Comanda a fost înregistrată", h: "Comanda ta", nr: "Comanda nr.", total: "TOTAL DE PLATĂ", paid: "PLATĂ PRIMITĂ", paid_p: "Mulțumim. Comanda este achitată.",
    pay_btn: "Plătește pe Revolut", pay_rev: "La detaliile plății scrie „Dar din Dar” și numele de pe comandă, ca să o putem confirma.",
    pay_cash: "Ai ales plata în numerar, la preluare. Dacă preferi, poți plăti și pe Revolut, cu mențiunea „Dar din Dar” și numele de pe comandă.",
    pick: "PRELUARE", pick_z: "Sâmbătă, 19 decembrie, cozonacii se ridică de la punctul de preluare din Zărnești. Detaliile îți sunt comunicate la numărul de telefon din comandă.",
    pick_b: "Distribuirea are loc între 16 și 21 decembrie. Strada N.D. Cocea nr. 5, 7:00 - 16:00: <a href=\"https://maps.app.goo.gl/scCSPpeNXfTH3U3q8?g_st=ic\" target=\"_blank\" rel=\"noopener\" style=\"color:#57BCBC;text-decoration:underline\">vezi pe hartă</a>. Strada Graurului nr. 11, 18:00 - 21:00: <a href=\"https://maps.app.goo.gl/KhMfmg4RZEjTsfvC7?g_st=ic\" target=\"_blank\" rel=\"noopener\" style=\"color:#57BCBC;text-decoration:underline\">vezi pe hartă</a>.",
    done: "Cozonacii au fost predați. Mulțumim.", keep: "Păstrează această pagină: aici vezi oricând starea comenzii.", back: "Înapoi la campanie", q: "Întrebări: +40 790 827 426",
  },
  en: {
    page: "/en/cozonaci", simplu: "Classic cozonac", babka: "Babka", cur: "RON",
    loc: { zarnesti: "Zărnești, Saturday, 19 December", brasov: "Brașov: 7:00 - 16:00 at Strada N.D. Cocea nr. 5, 18:00 - 21:00 at Strada Graurului nr. 11" },
    e_nume: "Your name is missing.", e_tel: "The phone number is incomplete.", e_email: "The email address is not valid.",
    e_cant: "Please choose at least one loaf.", e_max: `You can order up to ${MAX} of each. For larger orders, call us on +40 790 827 426.`,
    e_acord: "We need your consent to process your data.", e_save: "The order could not be saved. Please try again in a few minutes or write to contact@jci-brasov.com.",
    e_closed: "Orders for this edition closed on 19 December.",
    k: "Dar din Dar", h_new: "Your order has been received", h: "Your order", nr: "Order no.", total: "TOTAL TO PAY", paid: "PAYMENT RECEIVED", paid_p: "Thank you. Your order is paid.",
    pay_btn: "Pay with Revolut", pay_rev: "In the payment note, write “Dar din Dar” and the name on the order, so that we can confirm it.",
    pay_cash: "You chose to pay in cash on collection. If you prefer, you can also pay with Revolut, with the note “Dar din Dar” and the name on the order.",
    pick: "COLLECTION", pick_z: "On Saturday, 19 December, orders are collected from the pick-up point in Zărnești. We will send the details to the phone number on the order.",
    pick_b: "Distribution runs from 16 to 21 December. Strada N.D. Cocea nr. 5, 7:00 - 16:00: <a href=\"https://maps.app.goo.gl/scCSPpeNXfTH3U3q8?g_st=ic\" target=\"_blank\" rel=\"noopener\" style=\"color:#57BCBC;text-decoration:underline\">view on map</a>. Strada Graurului nr. 11, 18:00 - 21:00: <a href=\"https://maps.app.goo.gl/KhMfmg4RZEjTsfvC7?g_st=ic\" target=\"_blank\" rel=\"noopener\" style=\"color:#57BCBC;text-decoration:underline\">view on map</a>.",
    done: "The order has been handed over. Thank you.", keep: "Keep this page: you can check the status of your order here at any time.", back: "Back to the campaign", q: "Questions: +40 790 827 426",
  },
};

const clean = (v, max) => (typeof v === "string" ? v : "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
const noFormula = (v) => (/^[=+\-@\t\r]/.test(String(v)) ? "'" + v : v);
const qty = (v) => { const s = clean(v, 3); return s === "" ? 0 : /^\d{1,3}$/.test(s) ? parseInt(s, 10) : -1; };
const nr = (r) => "DD-" + String(r.id).padStart(4, "0");
const ce = (r, t = L.ro) => [r.simplu ? `${r.simplu} x ${t.simplu}` : "", r.babka ? `${r.babka} x ${t.babka}` : ""].filter(Boolean).join(", ");

let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS cozonaci_comenzi (
    id INTEGER PRIMARY KEY AUTOINCREMENT, creat TEXT DEFAULT (datetime('now')), token TEXT UNIQUE, lang TEXT DEFAULT 'ro',
    nume TEXT NOT NULL, telefon TEXT NOT NULL, email TEXT, simplu INTEGER NOT NULL DEFAULT 0, babka INTEGER NOT NULL DEFAULT 0,
    preluare TEXT NOT NULL, plata TEXT NOT NULL, suma INTEGER NOT NULL, mesaj TEXT,
    platit_la TEXT, platit_prin TEXT, platit_de TEXT, predat_la TEXT, predat_de TEXT, anulat_la TEXT, anulat_de TEXT)`).run();
  ready = true;
}

function shell(title, inner, lang = "ro") {
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#130F2D"><title>${esc(title)}</title>
<link rel="icon" href="/assets/img/favicon-32.png"><style>${CHECKIN_CSS}
.don{border:1px solid rgba(239,196,15,.55);background:rgba(239,196,15,.08)}.don.ok{border-color:#1FA463;background:#123D2B}
.sum{font-size:34px;font-weight:800;letter-spacing:-.02em;line-height:1.15;margin-top:4px}
.it{padding:14px 0;border-top:1px solid rgba(255,255,255,.1)}.it b{display:block}
.it.x b,.it.x .muted{text-decoration:line-through;opacity:.6}
.tg{display:inline-block;font-size:12px;font-weight:700;border-radius:99px;padding:3px 9px;margin:6px 6px 0 0;background:rgba(255,255,255,.1)}
.tg.g{background:#123D2B;color:#9BE7C0}.tg.y{background:rgba(239,196,15,.16);color:#F6DC6B}.tg.r{background:#47181C;color:#FFD9D2}
.acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.acts form{display:block}
.acts button{border:0;border-radius:10px;padding:9px 12px;font:inherit;font-size:14px;font-weight:800;color:#fff;cursor:pointer;background:rgba(255,255,255,.12)}
.acts .a-b{background:#0097D7}.acts .a-g{background:#1FA463}
.fil{display:flex;flex-wrap:wrap;gap:8px}.fil a{color:#fff;text-decoration:none;font-size:14px;font-weight:700;border:1.5px solid rgba(255,255,255,.3);border-radius:99px;padding:6px 12px}.fil a.on{background:#0097D7;border-color:#0097D7}
</style></head><body><div class="w">
<div class="top"><img src="/assets/img/logo-jci-brasov-invers.png" alt="JCI Brașov"><span class="pill">DAR DIN DAR</span></div>
${inner}</div></body></html>`;
}

// ---------- comanda ----------
async function order(request, env, ctx, H) {
  const origin = request.headers.get("Origin");
  if (origin && !sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  let d;
  try { d = await request.formData(); } catch { return new Response("Bad Request", { status: 400 }); }
  const en = clean(d.get("lang"), 2) === "en", t = en ? L.en : L.ro, back = t.page + "#comanda";
  if (clean(d.get("_honey"), 100) !== "") return Response.redirect(SITE + t.page, 303);
  if (Date.now() > TERMEN) return H.formErrorPage(t.e_closed, en, back, 410);
  const f = {
    nume: clean(d.get("nume"), 120), telefon: clean(d.get("telefon"), 40), email: clean(d.get("email"), 160).toLowerCase(),
    simplu: qty(d.get("simplu")), babka: qty(d.get("babka")), preluare: clean(d.get("preluare"), 10) === "brasov" ? "brasov" : "zarnesti",
    plata: clean(d.get("plata"), 10) === "numerar" ? "numerar" : "revolut", mesaj: clean(d.get("mesaj"), 1000),
  };
  const err = [];
  if (f.nume.length < 3) err.push(t.e_nume);
  if (f.telefon.replace(/\D/g, "").length < 9) err.push(t.e_tel);
  if (f.email && !EMAIL_RE.test(f.email)) err.push(t.e_email);
  if (f.simplu < 0 || f.babka < 0 || f.simplu > MAX || f.babka > MAX) err.push(t.e_max);
  else if (f.simplu + f.babka < 1) err.push(t.e_cant);
  if (!d.get("acord")) err.push(t.e_acord);
  if (err.length) return H.formErrorPage(err, en, back);

  await ensure(env);
  const token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const suma = f.simplu * PRET.simplu + f.babka * PRET.babka;
  try {
    await env.DB.prepare("INSERT INTO cozonaci_comenzi (token,lang,nume,telefon,email,simplu,babka,preluare,plata,suma,mesaj) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .bind(token, en ? "en" : "ro", f.nume, f.telefon, f.email, f.simplu, f.babka, f.preluare, f.plata, suma, f.mesaj).run();
  } catch (e) {
    console.log("cozonaci:", e && e.message);
    return H.formErrorPage(t.e_save, en, back, 503);
  }
  // Anunțul către organizatori intră în coada de formulare (pleacă din Gmail în cel mult 5 minute).
  const note = env.DB.prepare("INSERT INTO formulare (subiect, email, date) VALUES (?, ?, ?)").bind(
    `Comandă cozonaci: ${f.nume}, ${suma} lei`.slice(0, 150), f.email,
    JSON.stringify({ Nume: f.nume, Telefon: f.telefon, "E-mail": f.email, "Cozonac simplu": f.simplu, Babka: f.babka, Total: `${suma} lei`,
      Preluare: L.ro.loc[f.preluare], Plată: f.plata === "numerar" ? "numerar, la preluare" : "pe Revolut", Observații: f.mesaj, Panou: `${SITE}/checkin/cozonaci` })
  ).run().catch((e) => console.log("cozonaci notify:", e && e.message));
  if (ctx && ctx.waitUntil) ctx.waitUntil(note); else await note;
  return Response.redirect(`${SITE}/cozonaci/comanda/${token}?nou=1`, 303);
}

async function orderPage(env, token, nou) {
  await ensure(env);
  const r = await env.DB.prepare("SELECT * FROM cozonaci_comenzi WHERE token=?").bind(token).first();
  if (!r || r.anulat_la) return new Response("Not found", { status: 404 });
  const t = r.lang === "en" ? L.en : L.ro;
  const lines = [["simplu", r.simplu], ["babka", r.babka]].filter((x) => x[1])
    .map(([k, n]) => `<div class="row mt"><div><p class="val" style="color:#fff">${n} x ${t[k]}</p></div><div style="flex:none;text-align:right"><p class="val" style="color:#B9BBD6">${n * PRET[k]} ${t.cur}</p></div></div>`).join("");
  const pay = r.platit_la
    ? `<div class="card don ok mt"><p class="lab">${t.paid}</p><p class="sum">${r.suma} ${t.cur}</p><p class="muted mt">${t.paid_p}</p></div>`
    : `<div class="card don mt"><p class="lab">${t.total}</p><p class="sum">${r.suma} ${t.cur}</p>
<a class="btn b-blue mt" href="${REVOLUT}" target="_blank" rel="noopener">${t.pay_btn}</a><p class="muted mt">${r.plata === "numerar" ? t.pay_cash : t.pay_rev}</p></div>`;
  return html(shell(`${t.h} ${nr(r)}`, `<p class="k">${t.k}</p><h1>${nou ? t.h_new : t.h}</h1>
<div class="card"><p class="lab">${t.nr} ${nr(r)}</p><p class="name" style="color:#fff">${esc(r.nume)}</p>${lines}</div>
${pay}
<div class="card mt"><p class="lab">${t.pick}</p><p class="val" style="color:#fff">${t.loc[r.preluare]}</p><p class="muted mt">${r.predat_la ? t.done : r.preluare === "brasov" ? t.pick_b : t.pick_z}</p></div>
<p class="muted mt">${t.keep} ${t.q}.</p><a class="btn b-ghost mt" href="${t.page}">${t.back}</a>`, r.lang === "en" ? "en" : "ro"), 200, { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
}

// ---------- echipa ----------
// Bucățile comandate în afara site-ului (la telefon sau direct), trecute de echipă în panou: setari, cheia cozonaci_offline.
async function offline(env) {
  const r = await env.DB.prepare("SELECT valoare FROM setari WHERE cheie='cozonaci_offline'").first().catch(() => null);
  const n = parseInt(r && r.valoare, 10);
  return n > 0 ? n : 0;
}
// Bara publică: bucăți comandate pe site (fără comenzile anulate) plus cele din afara site-ului, din ținta de 200.
async function stats(env) {
  await ensure(env);
  const r = await env.DB.prepare("SELECT COALESCE(SUM(simplu + babka), 0) AS n FROM cozonaci_comenzi WHERE anulat_la IS NULL").first();
  const site = Number(r && r.n) || 0, extra = await offline(env);
  return new Response(JSON.stringify({ comandati: site + extra, tinta: TINTA }), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=20" } });
}

async function staffAction(request, env, s) {
  if (!sameOrigin(request)) return new Response("Forbidden", { status: 403 });
  let d;
  try { d = await request.formData(); } catch { return new Response("Bad Request", { status: 400 }); }
  const token = clean(d.get("token"), 32), a = clean(d.get("a"), 12);
  if (a === "offline") {
    const n = parseInt(clean(d.get("n"), 5), 10);
    if (!(n >= 0 && n <= 2000)) return new Response("Bad Request", { status: 400 });
    const u = await env.DB.prepare("UPDATE setari SET valoare=? WHERE cheie='cozonaci_offline'").bind(String(n)).run();
    if (!(u.meta && u.meta.changes > 0)) await env.DB.prepare("INSERT INTO setari (cheie, valoare) VALUES ('cozonaci_offline', ?)").bind(String(n)).run();
    return Response.redirect(`${SITE}/checkin/cozonaci`, 303);
  }
  if (!TOKEN_RE.test(token)) return new Response("Not found", { status: 404 });
  await ensure(env);
  const q = {
    numerar: "UPDATE cozonaci_comenzi SET platit_la=datetime('now'), platit_prin='numerar', platit_de=?1 WHERE token=?2 AND platit_la IS NULL",
    revolut: "UPDATE cozonaci_comenzi SET platit_la=datetime('now'), platit_prin='revolut', platit_de=?1 WHERE token=?2 AND platit_la IS NULL",
    neplatit: "UPDATE cozonaci_comenzi SET platit_la=NULL, platit_prin=NULL, platit_de=?1 WHERE token=?2",
    predat: "UPDATE cozonaci_comenzi SET predat_la=datetime('now'), predat_de=?1 WHERE token=?2 AND predat_la IS NULL",
    nepredat: "UPDATE cozonaci_comenzi SET predat_la=NULL, predat_de=?1 WHERE token=?2",
    anulat: "UPDATE cozonaci_comenzi SET anulat_la=datetime('now'), anulat_de=?1 WHERE token=?2 AND anulat_la IS NULL",
    reactivat: "UPDATE cozonaci_comenzi SET anulat_la=NULL, anulat_de=?1 WHERE token=?2",
  }[a];
  if (!q) return new Response("Bad Request", { status: 400 });
  await env.DB.prepare(q).bind(s.who, token).run();
  const back = clean(d.get("back"), 80);
  return Response.redirect(`${SITE}/checkin/cozonaci${/^\?[a-z0-9=&%+.-]*$/i.test(back) ? back : ""}`, 303);
}

async function panel(env, url, s) {
  await ensure(env);
  const all = (await env.DB.prepare("SELECT * FROM cozonaci_comenzi ORDER BY id DESC").all()).results || [];
  if (url.searchParams.get("csv") === "1") {
    const cols = ["id", "creat", "nume", "telefon", "email", "simplu", "babka", "suma", "preluare", "plata", "mesaj", "platit_la", "platit_prin", "platit_de", "predat_la", "predat_de", "anulat_la", "anulat_de"];
    const csv = "﻿" + [cols.join(";"), ...all.map((r) => cols.map((c) => `"${String(noFormula(r[c] == null ? "" : r[c])).replace(/"/g, '""')}"`).join(";"))].join("\r\n");
    return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="comenzi-cozonaci.csv"', "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  }
  const live = all.filter((r) => !r.anulat_la);
  const extra = await offline(env);
  const sum = (f, rows = live) => rows.reduce((n, r) => n + f(r), 0);
  const at = (loc) => live.filter((r) => r.preluare === loc);
  const q = clean(url.searchParams.get("q"), 60).toLowerCase(), loc = clean(url.searchParams.get("loc"), 10);
  let rows = loc === "zarnesti" || loc === "brasov" ? all.filter((r) => r.preluare === loc) : all;
  if (q) rows = rows.filter((r) => [r.nume, r.email, r.telefon].some((v) => String(v || "").toLowerCase().includes(q)));
  const back = url.search && /^\?[a-z0-9=&%+.-]*$/i.test(url.search) ? url.search : "";
  const act = (r, a, label, cls = "") => `<form method="POST" action="/api/cozonaci/staff"><input type="hidden" name="token" value="${r.token}"><input type="hidden" name="a" value="${a}"><input type="hidden" name="back" value="${esc(back)}"><button class="${cls}" type="submit">${label}</button></form>`;
  const item = (r) => `<div class="it${r.anulat_la ? " x" : ""}"><b>${nr(r)}, ${esc(r.nume)}</b><span class="muted">${esc(ce(r))}, ${r.suma} lei. <a href="tel:${esc(r.telefon.replace(/[^\d+]/g, ""))}" style="color:#7FD3F7">${esc(r.telefon)}</a>${r.email ? ", " + esc(r.email) : ""}</span>${r.mesaj ? `<br><span class="muted">Observații: ${esc(r.mesaj)}</span>` : ""}<br>
<span class="tg">${r.preluare === "brasov" ? "Brașov" : "Zărnești, 19 dec."}</span>${r.anulat_la ? '<span class="tg r">Anulată</span>' : `<span class="tg ${r.platit_la ? "g" : "y"}">${r.platit_la ? `Plătit (${r.platit_prin})` : `De încasat (${r.plata})`}</span>${r.predat_la ? '<span class="tg g">Predat</span>' : ""}`}
<div class="acts">${r.anulat_la ? act(r, "reactivat", "Reactivează comanda") : `${r.platit_la ? act(r, "neplatit", "Anulează plata") : act(r, "revolut", "Plătit pe Revolut", "a-b") + act(r, "numerar", "Plătit numerar", "a-g")}${r.predat_la ? act(r, "nepredat", "Anulează predarea") : act(r, "predat", "Predat", "a-g")}${act(r, "anulat", "Anulează comanda")}`}</div></div>`;
  const tot = (rows2) => `${sum((r) => r.simplu, rows2)} simpli, ${sum((r) => r.babka, rows2)} babka`;
  const fil = (v, label) => `<a class="${loc === v || (!loc && !v) ? "on" : ""}" href="/checkin/cozonaci${v ? "?loc=" + v : ""}">${label}</a>`;
  return html(shell("Panou comenzi cozonaci", `<p class="k">Panoul echipei</p><h1>Comenzi cozonaci</h1>
<div class="card"><div class="row"><div><p class="lab">COZONAC SIMPLU</p><p class="big">${sum((r) => r.simplu)}</p></div><div><p class="lab">BABKA</p><p class="big">${sum((r) => r.babka)}</p></div></div>
<div class="row mt"><div><p class="lab">COMENZI</p><p class="val" style="color:#fff">${live.length}</p></div><div><p class="lab">VALOARE</p><p class="val" style="color:#fff">${sum((r) => r.suma)} lei</p></div></div>
<div class="row mt"><div><p class="lab">ÎNCASAT</p><p class="val" style="color:#fff">${sum((r) => (r.platit_la ? r.suma : 0))} lei</p></div><div><p class="lab">DE ÎNCASAT</p><p class="val" style="color:#fff">${sum((r) => (r.platit_la ? 0 : r.suma))} lei</p></div></div>
<div class="row mt"><div><p class="lab">ZĂRNEȘTI, 19 DEC.</p><p class="muted">${at("zarnesti").length} comenzi: ${tot(at("zarnesti"))}</p></div><div><p class="lab">BRAȘOV</p><p class="muted">${at("brasov").length} comenzi: ${tot(at("brasov"))}</p></div></div>
<p class="muted mt">Predați până acum: ${tot(live.filter((r) => r.predat_la))}. Pagina nu se actualizează singură; reîncarc-o.</p></div>
<form method="POST" action="/api/cozonaci/staff" class="card mt"><input type="hidden" name="a" value="offline">
<p class="lab">BARA DE PE SITE: ${sum((r) => r.simplu + r.babka) + extra} DIN ${TINTA} COZONACI</p>
<p class="muted">${sum((r) => r.simplu + r.babka)} comandați pe site, plus cei comandați în afara site-ului, trecuți mai jos.</p>
<label class="lab mt" for="off" style="display:block">COMANDAȚI ÎN AFARA SITE-ULUI (BUCĂȚI)</label><input id="off" name="n" type="number" min="0" max="2000" inputmode="numeric" class="mt" value="${extra}"><button class="btn b-blue mt" type="submit">Salvează</button></form>
<form method="GET" action="/checkin/cozonaci" class="card mt"><label class="lab" for="q">CAUTĂ DUPĂ NUME, E-MAIL SAU TELEFON</label><input id="q" name="q" class="mt" value="${esc(q)}" placeholder="ex. Popescu" autocomplete="off" enterkeyhint="search">${loc ? `<input type="hidden" name="loc" value="${esc(loc)}">` : ""}<button class="btn b-blue mt" type="submit">Caută</button></form>
<div class="card mt"><div class="fil">${fil("", "Toate")}${fil("zarnesti", "Zărnești")}${fil("brasov", "Brașov")}</div><p class="lab mt">${q ? "REZULTATE" : "COMENZI"} (${rows.length})</p>${rows.map(item).join("") || '<p class="muted mt">Nicio comandă.</p>'}</div>
<a class="btn b-ghost mt" href="/checkin/cozonaci?csv=1">Descarcă lista (Excel)</a><a class="btn b-ghost mt" href="/checkin">Panoul general</a>
<p class="muted mt" style="text-align:center">Conectat ca ${esc(s.who)}</p>`), 200, { "Cache-Control": "no-store" });
}

// ---------- rutare ----------
export async function handleCozonaci(request, env, url, ctx, H) {
  const p = url.pathname;
  if (!env.DB) return null;
  if (p === "/api/cozonaci/stats") return stats(env);
  if (p === "/api/cozonaci") {
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
    if (await H.overLimit(request, env, "cozonaci", 8, 20)) return H.tooMany(request);
    return order(request, env, ctx, H);
  }
  const m = p.match(/^\/cozonaci\/comanda\/([a-f0-9]{32})$/);
  if (m) return orderPage(env, m[1], url.searchParams.get("nou") === "1");
  if (p === "/checkin/cozonaci" || p === "/api/cozonaci/staff") {
    const s = await staffSession(request, env);
    if (!s) return Response.redirect(`${SITE}/checkin`, 302);
    if (p === "/checkin/cozonaci") return panel(env, url, s);
    if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
    return staffAction(request, env, s);
  }
  return null;
}
