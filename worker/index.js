// JCI Brașov: servește site-ul static și primește formularele pe același domeniu (/api/form).
// Trimitere (din 1 dec 2026): cererea se salvează în D1 (tabelul formulare), iar scriptul din Gmail (worker/invitatii.js,
// src/gmail/Invitatii.gs) o trimite pe email în cel mult 5 minute. FormSubmit a fost scos (limita de cereri, 18 s de așteptare).
// Dacă variabila DEST e setată în Cloudflare (adresă verificată în Email Routing), se încearcă întâi trimiterea directă.
import { EmailMessage } from "cloudflare:email";
import { systemPrompt } from "./kb.js";
import { handleCheckin } from "./checkin.js";
import { handleInvitatii } from "./invitatii.js";
import { handleApp, notifyNewLead, LEAD_FORMS } from "./app.js";
import { handleFeedback } from "./feedback.js";
import { handleBanca } from "./banca.js";
import { handleCozonaci } from "./cozonaci.js";
import { buildMultumire } from "./multumire.js";
import { buildBancaInvitatie } from "./banca-invitatie.js";
import { EVENT, CAPACITY, DEADLINE, EMAIL_RE, countRegistrations, registerPerson } from "./inscriere-core.js";
import { sendRegistration } from "./meta-capi.js";
import { domClean, domLabel, parseTinte, ensureDomCols, syncVipDomenii, paidVipCond } from "./domenii.js";

const SITE = "https://jci-brasov.com";
const FROM = "formular@jci-brasov.com";
// Toate formularele ajung la contact@jci-brasov.com (1 dec 2026).
const DEST_DEFAULT = "contact@jci-brasov.com";

// Adresa la care ajung toate formularele: variabila DEST din Cloudflare sau setarea form_dest din D1 (tabelul setari).
async function formDest(env) {
  if (env.DEST) return env.DEST;
  if (!env.DB) return DEST_DEFAULT;
  try { const r = await env.DB.prepare("SELECT valoare FROM setari WHERE cheie='form_dest'").first(); return (r && r.valoare) || DEST_DEFAULT; } catch (e) { return DEST_DEFAULT; }
}

// ===== Antete de securitate pe orice răspuns (9 dec 2026) =====
// Fișierul public/_headers acoperă doar paginile statice. Răspunsurile construite de Worker (API, pagini de eroare,
// redirecționări) primesc aici aceleași antete de bază, dacă nu le au deja. Paginile HTML fără politică proprie primesc
// una strictă, iar aplicația /app primește o politică fără niciun domeniu extern (nici măcar cele ale pixelului de pe site).
const BASE_SEC = {
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Permitted-Cross-Domain-Policies": "none",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};
const STRICT_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests";
const APP_CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests";
export function harden(res, request) {
  if (!res || res.status === 101) return res;
  const p = new URL(request.url).pathname;
  const set = {};
  for (const k in BASE_SEC) if (!res.headers.has(k)) set[k] = BASE_SEC[k];
  if ((res.headers.get("Content-Type") || "").includes("text/html")) {
    if (p === "/app" || p.startsWith("/app/")) {
      set["Content-Security-Policy"] = APP_CSP;
      set["Cross-Origin-Opener-Policy"] = "same-origin";
    } else if (!res.headers.has("Content-Security-Policy")) set["Content-Security-Policy"] = STRICT_CSP;
  }
  if (!Object.keys(set).length) return res;
  const out = new Response(res.body, res);
  for (const k in set) out.headers.set(k, set[k]);
  return out;
}

export default {
  async fetch(request, env, ctx) { return harden(await route(request, env, ctx), request); },
};

async function route(request, env, ctx) {
    const url = new URL(request.url);
    // O singură adresă oficială: www.jci-brasov.com și jci-brasov.ro (când e atașat) trimit permanent către jci-brasov.com
    const host = url.hostname.toLowerCase();
    if (host === "www.jci-brasov.com" || host === "jci-brasov.ro" || host === "www.jci-brasov.ro") {
      return Response.redirect("https://jci-brasov.com" + url.pathname + url.search, 301);
    }
    if (url.pathname.startsWith("/api/")) {
      const tooBig = Number(request.headers.get("Content-Length") || 0) > (url.pathname === "/api/chat" ? 24000 : 64000);
      if (tooBig) return new Response("Payload Too Large", { status: 413 });
    }
    // JCI Business (worker/app.js): API-ul aplicației, la /api/app/*; pagina /app e statică, cu antete de confidențialitate
    if (url.pathname.startsWith("/api/app/")) return handleApp(request, env, url, ctx);
    if (url.pathname === "/app" || url.pathname.startsWith("/app/")) {
      const r = await env.ASSETS.fetch(request);
      const h = new Response(r.body, r);
      h.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      h.headers.set("Referrer-Policy", "same-origin");
      if ((h.headers.get("Content-Type") || "").includes("text/html") || url.pathname === "/app/sw.js") h.headers.set("Cache-Control", "no-cache");
      // fișierele aplicației au ?v=<amprentă>: se schimbă adresa la fiecare modificare, deci pot sta în cache un an
      else if (r.status === 200 && url.searchParams.has("v")) h.headers.set("Cache-Control", "public, max-age=31536000, immutable");
      return h;
    }
    // Formularul de aderare nelistat (src/aderare.py): se trimite personal, nu se indexează și nu rămâne în cache
    if (url.pathname.startsWith("/aderare-")) {
      const r = await env.ASSETS.fetch(request);
      const h = new Response(r.body, r);
      h.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      h.headers.set("Referrer-Policy", "same-origin");
      h.headers.set("Cache-Control", "no-cache");
      return h;
    }
    // Invitații automate pe email (worker/invitatii.js): coada pentru Gmail și imaginea QR a biletului
    if (/^\/bilet\/[a-f0-9]{32}\/qr\.png$|^\/api\/invitatii\/|^\/dezabonare\/[a-f0-9]{32}$/.test(url.pathname) && env.DB) {
      const r = await handleInvitatii(request, env, url);
      if (r) return r;
    }
    // Banca Dorințelor, 20 decembrie 2026 (worker/banca.js): înscriere, bilet cu QR, donație, intrare
    if (/^\/banca\/|^\/api\/banca(\/staff)?$|^\/checkin\/banca$/.test(url.pathname)) {
      const r = await handleBanca(request, env, url, ctx, { overLimit, tooMany, formErrorPage });
      if (r) return r;
    }
    // Dar din Dar (worker/cozonaci.js): comenzile de cozonaci, confirmarea cu plata pe Revolut, panoul echipei
    if (/^\/cozonaci\/comanda\/|^\/api\/cozonaci(\/staff|\/stats)?$|^\/checkin\/cozonaci$/.test(url.pathname)) {
      const r = await handleCozonaci(request, env, url, ctx, { overLimit, tooMany, formErrorPage });
      if (r) return r;
    }
    // Bilete nominale cu QR și check-in la intrare (worker/checkin.js)
    if (/^\/(bilet|c|confirma|q)\/|^\/checkin(\/apeluri|\/blitz|\/neconfirmate|\/multumiri|\/cozonaci-wa|\/reamintire|\/print|\/plecari)?\/?$|^\/api\/(echipa\/|checkin$|chestionar$)/.test(url.pathname)) {
      const r = await handleCheckin(request, env, url, overLimit);
      if (r) return r;
    }
    if (url.pathname === "/api/inscriere") {
      if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      if (await overLimit(request, env, "inscriere", 8, 20)) return tooMany(request);
      return handleEventSignup(request, env, ctx);
    }
    if (url.pathname === "/api/vip-domenii") {
      if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      if (await overLimit(request, env, "vipdom", 8, 20)) return tooMany(request);
      return handleVipDomenii(request, env);
    }
    // E-mailul de mulțumire ca pagină, pentru distribuire pe WhatsApp (fără nume și fără dezabonare)
    if (url.pathname === "/beyond-multumim") {
      return new Response(buildMultumire({}, false, true).html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Robots-Tag": "noindex" } });
    }
    // Invitația la Banca Dorințelor ca pagină, pentru comunitatea de WhatsApp (11 dec 2026)
    if (url.pathname === "/banca-invitatie") {
      return new Response(buildBancaInvitatie({}, false, true).html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Robots-Tag": "noindex" } });
    }
    // Chestionarul de feedback de după eveniment (worker/feedback.js); paginile /feedback nu se indexează
    if (url.pathname === "/api/feedback" || url.pathname === "/api/feedback/nota") {
      const r = await handleFeedback(request, env, url, overLimit, ctx);
      if (r) return r;
    }
    if (url.pathname === "/feedback" || url.pathname === "/feedback-multumim") {
      const r = await env.ASSETS.fetch(request);
      const h = new Response(r.body, r);
      h.headers.set("X-Robots-Tag", "noindex, nofollow");
      return h;
    }
    if (url.pathname === "/api/stats") return handleStats(request, env, ctx);
    if (url.pathname === "/api/chat") {
      if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      return handleChat(request, env, ctx);
    }
    if (url.pathname === "/api/stripe-webhook") {
      if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      return handleStripe(request, env, ctx);
    }
    if (url.pathname === "/api/form") {
      if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
      if (await overLimit(request, env, "form", 5, 15)) return tooMany(request);
      return handleForm(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
}

// ===== Protecții comune =====

async function visitorId(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "0";
  const day = new Date().toISOString().slice(0, 10);
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "|" + day + "|" + (env.HASH_SALT || "jci")));
  return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Limitează trimiterile per vizitator (IP anonimizat, valabil o zi). Dacă baza nu răspunde, nu blochează vizitatorul.
async function overLimit(request, env, bucket, perHour, perDay) {
  if (!env.DB) return false;
  try {
    const who = await visitorId(request, env);
    const r = await env.DB.prepare(
      "SELECT SUM(CASE WHEN creat > datetime('now','-1 hour') THEN 1 ELSE 0 END) AS h, COUNT(*) AS d FROM rate_log WHERE bucket=? AND ip=? AND creat > datetime('now','-1 day')"
    ).bind(bucket, who).first();
    if (r && ((r.h || 0) >= perHour || (r.d || 0) >= perDay)) return true;
    await env.DB.prepare("INSERT INTO rate_log (bucket, ip) VALUES (?, ?)").bind(bucket, who).run();
    if (Math.random() < 0.02) env.DB.prepare("DELETE FROM rate_log WHERE creat < datetime('now','-2 days')").run().catch(() => {});
  } catch (e) { console.log("rate limit:", e && e.message); }
  return false;
}

function tooMany(request) {
  const en = (request.headers.get("Referer") || "").includes("/en/");
  return new Response(en ? "Too many submissions from your connection. Please try again later or email contact@jci-brasov.com."
    : "Prea multe trimiteri de pe conexiunea ta. Încearcă din nou mai târziu sau scrie-ne la contact@jci-brasov.com.",
    { status: 429, headers: { "Content-Type": "text/plain; charset=utf-8", "Retry-After": "3600" } });
}

// Valorile care încep cu = + - @ pot fi interpretate ca formule când lista e deschisă în Excel.
function noFormula(v) { return /^[=+\-@\t\r]/.test(v) ? "'" + v : v; }

function safeNext(v, lang) {
  const fallback = lang === "en" ? "/en/multumim.html" : "/multumim.html";
  if (typeof v !== "string") return fallback;
  return /^\/(en\/)?multumim\.html$/.test(v) ? v : fallback;
}

function b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/.{1,76}/g, "$&\r\n").trim();
}

// Pagină mică de eroare pentru formulare (în loc de text simplu), cu link normal înapoi: history.back nu e permis de CSP.
const escHtml = (v) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function formErrorPage(msgs, en, back, status = 400) {
  const list = (Array.isArray(msgs) ? msgs : [msgs]).filter(Boolean);
  const title = en ? "The form was not sent" : "Formularul nu a fost trimis";
  const lead = en ? "Please correct the following and try again:" : "Corectați următoarele și încercați din nou:";
  const link = en ? "Back to the form" : "Înapoi la formular";
  const html = `<!doctype html><html lang="${en ? "en" : "ro"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escHtml(title)} | JCI Brașov</title>
<style>body{margin:0;background:#130F2D;color:#fff;font:17px/1.5 "Plus Jakarta Sans",system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px}
main{max-width:520px;width:100%;background:#1F4789;border-radius:18px;padding:28px}h1{font-size:24px;margin:0 0 10px}ul{margin:10px 0 22px;padding-left:20px}
a{display:inline-block;background:#0097D7;color:#fff;text-decoration:none;font-weight:700;border-radius:12px;padding:13px 20px}</style></head>
<body><main><h1>${escHtml(title)}</h1><p>${escHtml(lead)}</p><ul>${list.map((m) => `<li>${escHtml(m)}</li>`).join("")}</ul><a href="${escHtml(back)}">${escHtml(link)}</a></main></body></html>`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
// Înapoi la pagina de unde a plecat formularul: doar Referer de pe același site, altfel pagina de contact.
function backFromReferer(request, en) {
  try {
    const u = new URL(request.headers.get("Referer") || "");
    if (u.origin === SITE || u.origin === "https://www.jci-brasov.com") return (u.pathname || "/") + u.search;
  } catch { /* fără Referer valid */ }
  return en ? "/en/contact" : "/contact";
}

async function handleForm(request, env, ctx) {
  const origin = request.headers.get("Origin");
  if (origin && !/^https:\/\/(www\.)?jci-brasov\.com$/.test(origin)) return new Response("Forbidden", { status: 403 });

  let data;
  try { data = await request.formData(); } catch { return new Response("Bad Request", { status: 400 }); }

  const next = safeNext(data.get("_next"), (data.get("_next") || "").startsWith("/en/") ? "en" : "ro");
  const redirect = () => Response.redirect(SITE + next, 303);

  if ((data.get("_honey") || "").toString().trim() !== "") return redirect(); // robot

  const email = (data.get("email") || "").toString().trim();
  if (!EMAIL_RE.test(email)) {
    const enF = next.startsWith("/en/");
    return formErrorPage(enF ? "The email address is not valid." : "Adresa de email nu este validă.", enF, backFromReferer(request, enF));
  }

  const subject = (data.get("_subject") || "Mesaj nou de pe jci-brasov.com").toString().slice(0, 150);
  const fields = [];
  for (const [k, v] of data.entries()) {
    if (k.startsWith("_") || typeof v !== "string") continue;
    fields.push([k.slice(0, 60), v.slice(0, 4000)]);
  }
  if (fields.length > 40) return new Response("Bad Request", { status: 400 });
  const body = fields.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\n--\nTrimis de pe ${SITE}${next.includes("/en/") ? "/en/" : "/"}`;

  // 0) Cererea se salvează întâi în baza de date (tabelul formulare), ca să nu se piardă dacă emailul nu pleacă.
  let savedId = 0;
  if (env.DB) {
    try {
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS formulare (id INTEGER PRIMARY KEY AUTOINCREMENT, creat TEXT NOT NULL DEFAULT (datetime('now')), subiect TEXT, email TEXT, date TEXT, trimis INTEGER NOT NULL DEFAULT 0, dest TEXT, eroare TEXT)").run();
      const ins = await env.DB.prepare("INSERT INTO formulare (subiect, email, date) VALUES (?, ?, ?)").bind(subject, email, JSON.stringify(Object.fromEntries(fields))).run();
      savedId = (ins.meta && ins.meta.last_row_id) || 0;
      // cerere nouă de înscriere sau aderare: notificare către cei cu drept de recrutare (după răspuns, fără să poată strica formularul)
      if (savedId && LEAD_FORMS.includes(subject) && ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(notifyNewLead(env));
    } catch (e) { console.log("formulare save:", e && e.message); }
  }
  const dest = await formDest(env);
  const errs = []; // de ce nu a plecat emailul, salvat lângă cerere (coloana eroare)
  const sent = async (cale) => {
    if (savedId) { try { await env.DB.prepare("UPDATE formulare SET trimis=1, dest=?, eroare=? WHERE id=?").bind(cale + " -> " + dest, errs.join(" | ") || null, savedId).run(); } catch (e) {} }
    return redirect();
  };

  // 1) Cloudflare Email Routing
  if (env.MAIL && env.DEST) {
    try {
      const raw = [
        `From: "Formular JCI Brasov" <${FROM}>`,
        `To: <${dest}>`,
        `Reply-To: <${email}>`,
        `Subject: =?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(subject)))}?=`,
        `Message-ID: <${crypto.randomUUID()}@jci-brasov.com>`,
        `Date: ${new Date().toUTCString()}`,
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8",
        "Content-Transfer-Encoding: base64",
        "",
        b64(body),
      ].join("\r\n");
      await env.MAIL.send(new EmailMessage(FROM, dest, raw));
      return sent("email routing");
    } catch (e) {
      console.log("email routing failed, falling back:", e && e.message);
      errs.push("email routing: " + String((e && e.message) || e).slice(0, 300));
    }
  }

  if (savedId && errs.length) { try { await env.DB.prepare("UPDATE formulare SET eroare=? WHERE id=?").bind(errs.join(" | "), savedId).run(); } catch (e) {} }
  // 2) Cererea e salvată (trimis=0): pleacă pe email prin scriptul din Gmail, la următoarea rulare. Vizitatorul primește confirmarea.
  if (savedId) return redirect();
  return new Response(
    "Mesajul nu a putut fi trimis acum. Vă rugăm să ne scrieți la contact@jci-brasov.com sau să ne sunați la +40 790 827 426.",
    { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } }
  );
}


// ===== Înscrieri la Beyond the Initiative (D1: jci-brasov-inscrieri) =====
// Bilete VIP: 40 de locuri, dintre care 15 rezervate deja (invitați VIP). Vândute = VIP_PRESOLD + plățile din tabelul vip.
const VIP_TOTAL = 40;
const VIP_PRESOLD = 15;
// Membri JCI Brașov și invitații lor, confirmați în afara formularului (7 nov 2026).
// Contorul public arată cel puțin acest număr; peste el, numărul real din baza de date.
// Contorul public de înscrieri (19 nov 2026): înscrierile din baza de date plus persoanele care au anunțat că vin direct
// la eveniment, fără formular. La 80 de înscrieri reale, contorul arată 120; fiecare înscriere nouă îl crește cu 1.
// 24 nov 2026: contorul ajunsese la 150 (plin). La cererea lui Iustin, scăzut la 126 ca să rămână locuri de rezervă:
// la 111 înscrieri reale arată 126; fiecare înscriere nouă îl crește cu 1.
// 26 nov 2026: la cererea lui Iustin, contorul arată exact înscrierile confirmate din baza de date.
const COUNT_EXTRA = 0;
const PROFILES = ["Antreprenor", "Manager", "Angajat", "Student", "Freelancer sau consultant", "ONG sau sector public", "Altul",
  "Entrepreneur", "Employee", "Freelancer or consultant", "NGO or public sector", "Other"];

async function handleStats(request, env, ctx) {
  const cache = caches.default;
  const key = new Request(new URL("/api/stats", SITE).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  let count = 0, vipSold = 0, vipLast = null;
  try { count = await countRegistrations(env); } catch (e) { console.log("stats:", e && e.message); }
  try {
    const v = await env.DB.prepare("SELECT COUNT(*) AS n, MAX(creat) AS last FROM vip WHERE eveniment = ?").bind(EVENT).first();
    vipSold = (v && v.n) || 0; vipLast = (v && v.last) || null;
  } catch (e) { /* tabelul vip apare la prima plată */ }
  const sold = Math.min(VIP_TOTAL, VIP_PRESOLD + vipSold);
  count = Math.min(CAPACITY, count + COUNT_EXTRA);
  const body = { count, capacity: CAPACITY, left: Math.max(0, CAPACITY - count), closed: Date.now() > DEADLINE, deadline: new Date(DEADLINE).toISOString(),
    vip: { total: VIP_TOTAL, sold, left: VIP_TOTAL - sold, last: vipLast } };
  const res = new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=10" } });
  if (ctx && ctx.waitUntil) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

function clean(v, max) { return (typeof v === "string" ? v : "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max); }

async function handleEventSignup(request, env, ctx) {
  const origin = request.headers.get("Origin");
  if (origin && !/^https:\/\/(www\.)?jci-brasov\.com$/.test(origin)) return new Response("Forbidden", { status: 403 });
  let data;
  try { data = await request.formData(); } catch { return new Response("Bad Request", { status: 400 }); }
  const en = clean(data.get("limba"), 2) === "en";
  const base = SITE + (en ? "/en" : "");
  const ok = (status, token) => Response.redirect(`${base}/inscriere-confirmata?s=${status}${token ? "&t=" + token : ""}`, 303);
  if (clean(data.get("_honey"), 100) !== "") return ok("confirmat");

  const f = {
    nume: clean(data.get("nume"), 120), email: clean(data.get("email"), 160).toLowerCase(), telefon: clean(data.get("telefon"), 40),
    companie: clean(data.get("companie"), 160), functie: clean(data.get("functie"), 120), profil: clean(data.get("profil"), 60),
    intrebare: clean(data.get("intrebare"), 1500), sursa: clean(data.get("sursa"), 80),
    domeniu: domClean(data.get("domeniu")),
  };
  // Se adună toate problemele, nu doar prima, ca persoana să le corecteze dintr-o dată.
  const errs = [];
  if (f.nume.length < 3) errs.push(en ? "Please enter your full name." : "Vă rugăm să completați numele complet.");
  if (!EMAIL_RE.test(f.email)) errs.push(en ? "Please enter a valid email address." : "Adresa de email nu este validă.");
  if (f.telefon.replace(/\D/g, "").length < 9) errs.push(en ? "Please enter a valid phone number." : "Numărul de telefon nu este valid.");
  if (f.profil && !PROFILES.includes(f.profil)) f.profil = "";
  if (!f.sursa) errs.push(en ? "Please tell us how you heard about the event." : "Vă rugăm să alegeți de unde ați aflat de eveniment.");
  if (!f.domeniu) errs.push(en ? "Please choose your field of activity." : "Vă rugăm să alegeți domeniul de activitate.");
  if (!data.get("acord")) errs.push(en ? "Please accept the data processing terms." : "Este necesar acordul pentru prelucrarea datelor.");
  if (errs.length) return formErrorPage(errs, en, (en ? "/en" : "") + "/eveniment#rezerva");
  for (const k of ["nume", "companie", "functie", "intrebare", "sursa"]) f[k] = noFormula(f[k]);
  if (Date.now() > DEADLINE) return Response.redirect(`${base}/inscriere-confirmata?s=inchis`, 303);

  let status = "confirmat";
  let newToken = null;
  try {
    const r = await registerPerson(env, f, {
      limba: en ? "en" : "ro", acord_marketing: data.get("acord_marketing") ? 1 : 0, acord_bcr: data.get("acord_bcr") ? 1 : 0,
      tara: (request.cf && request.cf.country) || null,
    });
    status = r.status; newToken = r.token;
    if (!r.inserted) {
      // Adresa e deja înscrisă: răspundem la fel ca la o înscriere nouă, ca să nu se poată verifica cine s-a înscris.
      return ok(r.existingStatus || "confirmat");
    }
  } catch (e) {
    console.log("d1 insert failed:", e && e.message);
    // dacă baza de date nu răspunde, nu pierdem înscrierea: ajunge oricum pe email
  }

  // Conversions API: doar pentru înscrieri noi cu token (aceeași condiție ca pixelul din browser)
  if (newToken) {
    const capi = sendRegistration(env, request, f, newToken, SITE);
    if (ctx && ctx.waitUntil) ctx.waitUntil(capi);
  }

  const lines = [
    ["Nume", f.nume], ["Email", f.email], ["Telefon", f.telefon], ["Companie", f.companie], ["Funcție", f.functie],
    ["Profil", f.profil], ["Domeniu", domLabel(f.domeniu)], ["Întrebare pentru invitați", f.intrebare], ["De unde a aflat", f.sursa], ["Status", status], ["Bilet", newToken ? `${SITE}/bilet/${newToken}` : ""], ["Limba", en ? "EN" : "RO"],
  ].filter(([, v]) => v);
  // Emailul către organizatori pleacă în fundal: vizitatorul primește confirmarea imediat.
  const mail = notify(env, `Înscriere nouă Beyond the Initiative: ${f.nume}`, lines, f.email);
  if (ctx && ctx.waitUntil) ctx.waitUntil(mail); else await mail;
  return ok(status, newToken);
}

async function notify(env, subject, lines, replyTo) {
  // Notificările către organizatori intră în aceeași coadă (tabelul formulare) și pleacă prin scriptul din Gmail.
  try {
    await env.DB.prepare("INSERT INTO formulare (subiect, email, date) VALUES (?, ?, ?)").bind(String(subject).slice(0, 150), String(replyTo || ""), JSON.stringify(Object.fromEntries(lines))).run();
    return true;
  } catch (e) { console.log("notify:", e && e.message); return false; }
}


// ===== Asistentul de pe site (Workers AI) =====
// Răspunde doar din worker/kb.js. Întrebările se păstrează anonim 90 de zile în D1 (chat_log), ca să îmbunătățim răspunsurile.
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const CHAT_PER_HOUR = 20;   // mesaje pe vizitator pe oră
const CHAT_PER_DAY = 600;   // plafon zilnic pe tot site-ul, ca să nu apară costuri neprevăzute
const FALLBACK = {
  ro: "Momentan nu pot răspunde. Ne poți scrie la contact@jci-brasov.com sau ne poți suna la +40 790 827 426.",
  en: "I can't answer right now. Please email contact@jci-brasov.com or call +40 790 827 426.",
};

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}

function roDate(lang) {
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "ro-RO", { timeZone: "Europe/Bucharest", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
}

function cleanAnswer(t) {
  return String(t || "").replace(/·/g, ",").replace(/https?:\/\/(www\.)?jci-brasov\.com(?=\/)/g, "").trim().slice(0, 1800);
}

async function handleChat(request, env, ctx) {
  const origin = request.headers.get("Origin");
  if (origin && !/^https:\/\/(www\.)?jci-brasov\.com$/.test(origin) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return json({ error: "forbidden" }, 403);

  let body;
  try { body = await request.json(); } catch { return json({ error: "bad request" }, 400); }
  const lang = body.lang === "en" ? "en" : "ro";
  const page = String(body.page || "").slice(0, 80);
  const history = Array.isArray(body.messages) ? body.messages : [];
  const msgs = history.slice(-8)
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, m.role === "user" ? 500 : 900) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ error: "bad request" }, 400);
  const question = msgs[msgs.length - 1].content;

  const who = await visitorId(request, env);

  // limitare abuz
  if (env.DB) {
    try {
      const r = await env.DB.prepare(
        "SELECT SUM(CASE WHEN ip=? AND creat > datetime('now','-1 hour') THEN 1 ELSE 0 END) AS h, COUNT(*) AS d FROM chat_log WHERE creat > datetime('now','start of day')"
      ).bind(who).first();
      if (r && (r.h || 0) >= CHAT_PER_HOUR) return json({ answer: lang === "en" ? "You have sent many questions in a short time. Please try again in an hour or email contact@jci-brasov.com." : "Ai trimis multe întrebări într-un timp scurt. Încearcă din nou peste o oră sau scrie-ne la contact@jci-brasov.com.", limited: true });
      if (r && (r.d || 0) >= CHAT_PER_DAY) return json({ answer: FALLBACK[lang], limited: true });
    } catch (e) { console.log("chat limit:", e && e.message); }
  }

  let seats = "";
  try {
    const n = await countRegistrations(env);
    const left = Math.max(0, CAPACITY - n);
    if (Date.now() > DEADLINE) seats = " Înscrierile la Beyond the Initiative s-au închis.";
    else if (n >= 20) seats = ` Locuri rămase acum la Beyond the Initiative: ${left} din ${CAPACITY}.`;
  } catch {}

  let answer = "", ok = 1;
  try {
    if (!env.AI) throw new Error("no AI binding");
    const out = await env.AI.run(MODEL, {
      messages: [{ role: "system", content: systemPrompt(lang, roDate(lang), seats) }, ...msgs],
      max_tokens: 380,
      temperature: 0.2,
    });
    answer = cleanAnswer(typeof out === "string" ? out : out && (out.response ?? (out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content)));
    if (!answer) throw new Error("empty answer");
  } catch (e) {
    console.log("chat ai:", e && e.message);
    answer = FALLBACK[lang]; ok = 0;
  }

  if (env.DB) {
    const save = env.DB.prepare("INSERT INTO chat_log (ip,limba,pagina,intrebare,raspuns,ok) VALUES (?,?,?,?,?,?)")
      .bind(who, lang, page, question, answer, ok).run()
      .then(() => (Math.random() < 0.02 ? env.DB.prepare("DELETE FROM chat_log WHERE creat < datetime('now','-90 days')").run() : null))
      .catch((e) => console.log("chat log:", e && e.message));
    if (ctx && ctx.waitUntil) ctx.waitUntil(save); else await save;
  }
  return json({ answer });
}


// ===== Formularul de după plata biletului VIP: domeniul propriu și domeniile țintă pentru Blitz Networking =====
// Răspunsul se salvează pe email (tabelul vip_domenii) și se leagă de înscriere. Răspunsul către vizitator este același
// indiferent dacă adresa există sau nu, ca să nu se poată verifica cine a cumpărat bilet.
async function handleVipDomenii(request, env) {
  const origin = request.headers.get("Origin");
  if (origin && !/^https:\/\/(www\.)?jci-brasov\.com$/.test(origin)) return new Response("Forbidden", { status: 403 });
  const b = await request.json().catch(() => null);
  const bad = (error) => new Response(JSON.stringify({ ok: false, error }), { status: 400, headers: { "Content-Type": "application/json; charset=utf-8" } });
  if (!b || typeof b !== "object") return bad("date");
  const email = clean(b.email, 160).toLowerCase();
  const domeniu = domClean(b.domeniu);
  const tinte = parseTinte(b.tinte);
  if (!EMAIL_RE.test(email)) return bad("email");
  if (!domeniu) return bad("domeniu");
  if (!tinte.length || (Array.isArray(b.tinte) && b.tinte.length > 3)) return bad("tinte");
  try {
    await ensureDomCols(env);
    await env.DB.prepare("INSERT INTO vip_domenii (email, domeniu, tinte) VALUES (?,?,?) ON CONFLICT(email) DO UPDATE SET domeniu=excluded.domeniu, tinte=excluded.tinte, creat=datetime('now')")
      .bind(email, domeniu, tinte.join(",")).run();
    // Răspunsul cel mai nou îl înlocuiește pe cel vechi, dar numai pentru cine are bilet VIP plătit.
    await env.DB.prepare("UPDATE inscrieri SET domeniu=?, tinte=? WHERE eveniment=? AND lower(email)=? AND " + (await paidVipCond(env, EVENT))).bind(domeniu, tinte.join(","), EVENT, email).run();
  } catch (e) {
    console.log("vip-domenii:", e && e.message);
    return new Response(JSON.stringify({ ok: false, error: "server" }), { status: 500, headers: { "Content-Type": "application/json; charset=utf-8" } });
  }
  return json({ ok: true });
}

// ===== Bilete VIP plătite prin Stripe (Payment Link) =====
// Stripe trimite evenimentul checkout.session.completed la /api/stripe-webhook. Semnătura se verifică cu secretul
// STRIPE_WEBHOOK_SECRET (Cloudflare: Worker, Settings, Variables and Secrets). Cumpărătorul se salvează în D1 (tabelul vip),
// apare și în lista de înscrieri (pentru check-in și locuri), iar organizatorii primesc email.
async function verifyStripe(raw, header, secret) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(",").map((x) => x.split("=")).filter((x) => x.length === 2 && x[0] === "t").map((x) => [x[0], x[1]]));
  const sigs = header.split(",").filter((x) => x.startsWith("v1=")).map((x) => x.slice(3));
  const t = Number(parts.t);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 600) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${raw}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((sig) => {
    if (sig.length !== hex.length) return false;
    let d = 0;
    for (let i = 0; i < hex.length; i++) d |= hex.charCodeAt(i) ^ sig.charCodeAt(i);
    return d === 0;
  });
}

async function handleStripe(request, env, ctx) {
  if (!env.STRIPE_WEBHOOK_SECRET) return new Response("Webhook not configured", { status: 503 });
  const raw = await request.text();
  if (!(await verifyStripe(raw, request.headers.get("Stripe-Signature"), env.STRIPE_WEBHOOK_SECRET))) return new Response("Bad signature", { status: 400 });
  let ev;
  try { ev = JSON.parse(raw); } catch { return new Response("Bad Request", { status: 400 }); }
  if (ev.type !== "checkout.session.completed" && ev.type !== "checkout.session.async_payment_succeeded") return json({ received: true });
  const o = (ev.data && ev.data.object) || {};
  if (o.payment_status !== "paid") return json({ received: true });
  const c = o.customer_details || {};
  const f = {
    sesiune: clean(o.id, 120), nume: noFormula(clean(c.name, 120)), email: clean(c.email, 160).toLowerCase(), telefon: clean(c.phone, 40),
    suma: (o.amount_total || 0) / 100, moneda: clean(o.currency, 8).toUpperCase(), cantitate: 1,
  };
  if (env.DB) {
    try {
      await env.DB.prepare(
        "CREATE TABLE IF NOT EXISTS vip (id INTEGER PRIMARY KEY AUTOINCREMENT, sesiune TEXT UNIQUE, eveniment TEXT, nume TEXT, email TEXT, telefon TEXT, suma REAL, moneda TEXT, creat TEXT DEFAULT (datetime('now')))"
      ).run();
      const r = await env.DB.prepare("INSERT OR IGNORE INTO vip (sesiune,eveniment,nume,email,telefon,suma,moneda) VALUES (?,?,?,?,?,?,?)")
        .bind(f.sesiune, EVENT, f.nume, f.email, f.telefon, f.suma, f.moneda).run();
      if (r.meta && r.meta.changes === 0) return json({ received: true, duplicate: true }); // Stripe poate retrimite același eveniment
      try { await caches.default.delete(new Request(new URL("/api/stats", SITE).toString())); } catch (e) {} // contorul VIP se actualizează imediat
      if (f.email) {
        await env.DB.prepare(
          "INSERT OR IGNORE INTO inscrieri (eveniment,nume,email,telefon,companie,functie,profil,intrebare,sursa,limba,acord_marketing,status,tara) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)"
        ).bind(EVENT, f.nume || f.email, f.email, f.telefon, "", "", "", "", "Bilet VIP (Stripe)", "ro", 0, "confirmat", null).run();
        // Dacă formularul de după plată a fost trimis înaintea acestui mesaj de la Stripe, domeniile se leagă acum de înscriere.
        try { await syncVipDomenii(env, EVENT); } catch (e) { console.log("vip domenii:", e && e.message); }
      }
    } catch (e) { console.log("vip d1:", e && e.message); }
  }
  const lines = [["Bilet", "Acces VIP, Beyond the Initiative"], ["Nume", f.nume], ["Email", f.email], ["Telefon", f.telefon],
    ["Sumă", `${f.suma} ${f.moneda}`], ["Plată Stripe", f.sesiune]].filter(([, v]) => v);
  const mail = notify(env, `Bilet VIP plătit: ${f.nume || f.email}`, lines, f.email || "contact@jci-brasov.com");
  if (ctx && ctx.waitUntil) ctx.waitUntil(mail); else await mail;
  return json({ received: true });
}
