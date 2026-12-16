// JCI Business: aplicația pentru membri, la /app. Datele stau în D1 (tabelele app_*), iar accesul se verifică aici, pe server.
//  - Codul de unică folosință (generat de președintele filialei sau întors de operațiile de structură) deschide contul doar la prima intrare;
//    imediat după, omul își pune e-mail și parolă (/api/app/setcred) și de acolo intră doar cu ele (/api/app/passlogin).
//    Parola uitată: superiorul face resetAccess (șterge e-mailul, parola și sesiunile și întoarce un cod nou). Administratorul tehnic intră cu cheia.
//  - Sesiune în cookie HttpOnly (Path=/api/app), stocată în D1 doar ca amprentă SHA-256.
//  - Reguli: membrii văd directorul; conducerea unei filiale vede doar filiala ei; administratorul tehnic (mod) și președintele național
//    (national) nu văd datele interne ale filialelor, doar structura (filiale, președinți). Rolurile se schimbă doar prin /api/app/admin.
//  - Un membru a cărui valabilitate a expirat de peste 3 luni este exclus automat (nu mai primește date).
//  - Evenimente și participare (branches/<b>/events, attend) și voturi (polls, branches/<b>/polls, POST /api/app/vote).
//    Votul e secret: tabelul app_votes nu se citește niciodată pe om, iar totalurile pe opțiuni se dau doar după închidere.
//  - Fișele de recrutare (branches/<b>/recruit): conțin date personale ale unor persoane din afara aplicației. Le citesc și le scriu doar
//    președintele filialei și titularul funcției „Vicepreședinte Proiecte” (rol board, cu acest titlu) din aceeași filială. Nu se șterg.
//  - Notificări pe telefon (Web Push, worker/push.js): abonamentele sunt în app_push, legate de cont și de sesiune; trimiterea e doar efectul unor acțiuni
//    (cerere nouă de contactat, eveniment nou, vot nou), niciodată o cerere liberă a cuiva. Conținutul e generic, fără date personale.
//  - Persoane de contactat (POST /api/app/leads): doar citire din tabelele site-ului (feedback, formulare), cu același drept ca fișele; vezi leads().
// Aplicația nu face legătura înapoi spre site; singura legătură este butonul de pe pagina Echipa.

import { getVapid, sendPush, endpointOk, keysOk } from "./push.js";
import { campaigns, campPreview } from "./campanii.js";

const COOKIE = "jci_app";
const SESSION_DAYS = 60;
const MOD_SESSION_DAYS = 14;
const MAX_SESSIONS = 5;
const CODE_DAYS = 14;
const SEED_BRANCHES = ["Brașov", "Cluj", "București"];
const ROLES = ["national", "president", "treasurer", "board"];
const DEFAULT_TITLE = { national: "Președinte național", president: "Președinte", treasurer: "Vicepreședinte trezorier", board: "Conducere" };
const COLLS = ["members", "fees", "donations", "expenses", "settings", "codes", "events", "attend", "polls", "recruit"];
const CODE_ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_DOC = 6000;
const PBKDF2_ITER = 20000; // limita de procesor a platformei nu permite mult mai mult; numărul se ține pe rând, ca să poată crește
const DUMMY_SALT = "00112233445566778899aabbccddeeff"; // pentru un e-mail necunoscut se face același calcul, ca timpul să nu-l trădeze

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
async function sha256(s) { return hex(await crypto.subtle.digest("SHA-256", enc.encode(s))); }
function randHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); }
function eqConst(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function genCode() {
  const a = new Uint8Array(12); crypto.getRandomValues(a);
  let o = ""; for (let i = 0; i < 12; i++) o += CODE_ALPHA[a[i] % 32]; // 256 % 32 = 0, fără părtinire
  return o;
}
const normCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
async function pbkdf2(password, saltHex, iter) {
  const key = await crypto.subtle.importKey("raw", enc.encode(String(password)), "PBKDF2", false, ["deriveBits"]);
  const salt = new Uint8Array(saltHex.match(/../g).map((h) => parseInt(h, 16)));
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, key, 256));
}
function cleanEmail(v) {
  if (typeof v !== "string") return "";
  const e = v.trim().toLowerCase();
  return e.length <= 120 && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(e) ? e : "";
}
const okPassword = (p) => typeof p === "string" && p.length >= 8 && p.length <= 100;

const HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
};
function json(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...HEADERS, ...extra } });
}
const fail = (status, error, more) => json({ error, ...(more || {}) }, status);

// ---------- date ----------
function today() { return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Bucharest" }); }
function addMonths(ds, n) {
  const p = String(ds).split("-"); const y = +p[0]; const m = +p[1] - 1 + n; const d = +p[2];
  const ny = y + Math.floor(m / 12); const nm = ((m % 12) + 12) % 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return ny + "-" + String(nm + 1).padStart(2, "0") + "-" + String(Math.min(d, last)).padStart(2, "0");
}
function addDays(ds, n) { const d = new Date(ds + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
const defaultValid = () => today().slice(0, 4) + "-12-31";
function stateOf(row) { // none | active | grace | excluded
  if (!row) return "none";
  if (row.excluded) return "excluded"; // suspendat de președinte
  if (!row.active) return "none";
  const t = today(); const vu = row.valid_until || "";
  if (!vu) return "active";
  if (addMonths(vu, 3) < t) return "excluded";
  if (vu < t) return "grace";
  return "active";
}

// ---------- limitarea încercărilor greșite ----------
// Se numără doar eșecurile (tabelul rate_log al site-ului), ca membrii care se conectează
// de pe aceeași rețea, de exemplu la o adunare generală, să nu se blocheze între ei.
async function visitor(request, env) {
  const ip = request.headers.get("CF-Connecting-IP") || "0";
  const day = new Date().toISOString().slice(0, 10);
  return (await sha256(ip + "|" + day + "|" + (env.HASH_SALT || "jci"))).slice(0, 24);
}
async function tooManyFails(request, env, bucket, perHour, perDay) {
  try {
    const r = await env.DB.prepare(
      "SELECT SUM(CASE WHEN creat > datetime('now','-1 hour') THEN 1 ELSE 0 END) AS h, COUNT(*) AS d FROM rate_log WHERE bucket=? AND ip=? AND creat > datetime('now','-1 day')"
    ).bind(bucket, await visitor(request, env)).first();
    return !!(r && ((r.h || 0) >= perHour || (r.d || 0) >= perDay));
  } catch (e) { console.log("app rate:", e && e.message); return false; }
}
async function noteFail(request, env, bucket) {
  try { await env.DB.prepare("INSERT INTO rate_log (bucket, ip) VALUES (?, ?)").bind(bucket, await visitor(request, env)).run(); }
  catch (e) { console.log("app rate:", e && e.message); }
}

// ---------- schema ----------
let schemaReady = null;
function ensureSchema(env) {
  if (!schemaReady) {
    const q = [
      "CREATE TABLE IF NOT EXISTS app_docs (path TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, at TEXT, by_user TEXT, PRIMARY KEY (path, id))",
      "CREATE TABLE IF NOT EXISTS app_meta (path TEXT PRIMARY KEY, rev INTEGER NOT NULL DEFAULT 0)",
      "CREATE TABLE IF NOT EXISTS app_sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, created TEXT NOT NULL, expires TEXT NOT NULL)",
      "CREATE INDEX IF NOT EXISTS app_sessions_user ON app_sessions (user_id)",
      "CREATE TABLE IF NOT EXISTS app_codes (hash TEXT PRIMARY KEY, member_id TEXT NOT NULL, branch TEXT NOT NULL, created_by TEXT, created TEXT, expires TEXT NOT NULL, used TEXT)",
      "CREATE TABLE IF NOT EXISTS app_state (member_id TEXT PRIMARY KEY, branch TEXT NOT NULL, valid_until TEXT, active INTEGER NOT NULL DEFAULT 0)",
      "CREATE TABLE IF NOT EXISTS app_votes (path TEXT NOT NULL, poll_id TEXT NOT NULL, voter_id TEXT NOT NULL, option_id TEXT NOT NULL, at TEXT, PRIMARY KEY (path, poll_id, voter_id))",
      "CREATE TABLE IF NOT EXISTS app_push (endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL, session TEXT, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created TEXT NOT NULL)",
      "CREATE INDEX IF NOT EXISTS app_push_user ON app_push (user_id)",
      "CREATE TABLE IF NOT EXISTS app_auth (member_id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL, iter INTEGER NOT NULL, updated TEXT NOT NULL)",
    ];
    schemaReady = (async () => {
      await env.DB.batch(q.map((s) => env.DB.prepare(s)));
      // coloana de suspendare, într-un pas separat; dacă există deja, eroarea se ignoră
      try { await env.DB.prepare("ALTER TABLE app_state ADD COLUMN excluded INTEGER NOT NULL DEFAULT 0").run(); }
      catch (e) { if (!/duplicate column/i.test(String(e && e.message))) throw e; }
      // lista filialelor: la prima pornire se pun cele trei existente
      const c = await env.DB.prepare("SELECT COUNT(*) AS n FROM app_docs WHERE path='branchlist'").first();
      if (!c || !c.n) {
        const now = new Date().toISOString();
        for (const name of SEED_BRANCHES) {
          await env.DB.prepare("INSERT OR IGNORE INTO app_docs (path, id, data, at, by_user) VALUES ('branchlist', ?, ?, ?, 'sistem')")
            .bind(slugOf(name), JSON.stringify({ name, createdAt: now, createdBy: "sistem" }), now).run();
        }
        await bump(env, "branchlist");
      }
    })().catch((e) => { schemaReady = null; throw e; });
  }
  return schemaReady;
}

// ---------- filiale ----------
const slugOf = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
let branchCache = null; // { at, list }
async function getBranches(env) {
  const now = Date.now();
  if (branchCache && now - branchCache.at < 30000) return branchCache.list;
  const r = await env.DB.prepare("SELECT data FROM app_docs WHERE path='branchlist'").all();
  const list = [];
  for (const x of (r.results || [])) { try { const o = JSON.parse(x.data); if (o && typeof o.name === "string" && o.name) list.push(o.name); } catch (e) { /* ignorat */ } }
  list.sort((a, b) => a.localeCompare(b, "ro"));
  branchCache = { at: now, list };
  return list;
}

// ---------- căi și reguli ----------
function parsePath(p, branches) {
  if (typeof p !== "string" || p.length > 120) return null;
  if (p === "profiles" || p === "badges" || p === "roles" || p === "audit" || p === "claims" || p === "branchlist" || p === "polls") return { kind: p };
  let m = /^data\/users\/([A-Za-z0-9_-]{1,64})$/.exec(p);
  if (m) return { kind: "private", uid: m[1] };
  m = /^branches\/([^/]+)\/([a-z]+)$/.exec(p);
  if (m && branches.includes(m[1]) && COLLS.includes(m[2])) return { kind: "branch", b: m[1], coll: m[2] };
  return null;
}
const inApp = (u) => u && (u.mod || u.state === "active" || u.state === "grace");
const membersPath = (b) => "branches/" + b + "/members";
// funcții de conducere legate de o filială (mod și national nu au niciodată filială de conducere)
const presOf = (u, b) => u.role === "president" && !!u.branch && u.branch === b;
const leadOf = (u, b) => (u.role === "president" || u.role === "treasurer") && !!u.branch && u.branch === b;
// membru al filialei: orice cont activ cu filiala proprie egală cu b, indiferent de rol (mod nu are filială)
const memberOf = (u, b) => !u.mod && !!u.branch && u.branch === b;
const leadBoardOf = (u, b) => (u.role === "president" || u.role === "board") && !!u.branch && u.branch === b;
// „Vicepreședinte Proiecte” nu are rol propriu: e o funcție de conducere de tip board al cărei titlu (ales de președinte) este exact acesta
// (fără diferențe de majuscule, diacritice sau spații). Titlul se schimbă doar prin setRole, deci doar președintele filialei poate da acest drept.
const PROJECTS_VP = "vicepresedinte-proiecte";
const projectsVpOf = (u, b) => u.role === "board" && !!u.branch && u.branch === b && slugOf(u.title || "") === PROJECTS_VP;
// fișele de recrutare: președintele filialei și Vicepreședintele Proiecte al aceleiași filiale
const recruitOf = (u, b) => !u.mod && (presOf(u, b) || projectsVpOf(u, b));
// situația contactelor (doar totaluri): președintele filialei și funcția board cu titlul „Vicepreședinte Marketing”, aceeași regulă de titlu ca la Proiecte
const MARKETING_VP = "vicepresedinte-marketing";
const marketingVpOf = (u, b) => u.role === "board" && !!u.branch && u.branch === b && slugOf(u.title || "") === MARKETING_VP;
const contactsOf = (u, b) => !u.mod && (presOf(u, b) || marketingVpOf(u, b));
const boardOf = (u, b) => (u.role === "president" || u.role === "treasurer" || u.role === "board") && !!u.branch && u.branch === b;

function canRead(u, pp) {
  if (!inApp(u)) return false;
  switch (pp.kind) {
    case "profiles": case "badges": case "roles": case "branchlist": return true;
    case "audit": return u.mod || u.role === "national" || u.role === "president" || u.role === "treasurer";
    case "private": return pp.uid === u.id;
    case "polls": return !u.mod && (u.role === "national" || u.role === "president");
    case "branch":
      if (pp.coll === "codes") return false;
      if (pp.coll === "events" || pp.coll === "attend") return memberOf(u, pp.b);
      if (pp.coll === "polls") return memberOf(u, pp.b) && u.role !== "national";
      if (pp.coll === "donations" || pp.coll === "expenses") return boardOf(u, pp.b);
      if (pp.coll === "recruit") return recruitOf(u, pp.b);
      return leadOf(u, pp.b); // members, fees, settings
    default: return false;
  }
}
function canWrite(u, pp, id, del) {
  if (!inApp(u)) return false;
  switch (pp.kind) {
    case "profiles": return (id === u.id && !u.mod) || (u.mod && del);
    case "audit": return (u.role === "president" || u.role === "treasurer") && !del;
    case "private": return pp.uid === u.id && !u.mod;
    case "polls": return !del && !u.mod && u.role === "national";
    case "branch":
      if (del) return false;
      if (pp.coll === "events") return leadBoardOf(u, pp.b);
      if (pp.coll === "attend") return memberOf(u, pp.b); // dreptul pe rând (propriul rând sau al altuia) se verifică în write
      if (pp.coll === "polls") return presOf(u, pp.b);
      if (pp.coll === "recruit") return recruitOf(u, pp.b); // conținutul și autorul se stabilesc în checkRecruit
      if (pp.coll === "members" || pp.coll === "settings") return presOf(u, pp.b);
      if (pp.coll === "fees" || pp.coll === "donations" || pp.coll === "expenses") return leadOf(u, pp.b);
      return false; // codes
    default: return false; // roles, branchlist, badges: doar serverul, prin /api/app/admin
  }
}

// ---------- sesiune ----------
function readCookie(request, name) {
  const c = request.headers.get("Cookie") || "";
  for (const part of c.split(";")) { const i = part.indexOf("="); if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim(); }
  return "";
}
function cookieHeader(token, days) {
  return COOKIE + "=" + token + "; Path=/api/app; Max-Age=" + (days * 86400) + "; HttpOnly; Secure; SameSite=Strict";
}
const clearCookie = () => COOKIE + "=; Path=/api/app; Max-Age=0; HttpOnly; Secure; SameSite=Strict";

async function getUser(request, env) {
  const tok = readCookie(request, COOKIE);
  if (!/^[a-f0-9]{64}$/.test(tok)) return null;
  const h = await sha256("jci-app-session:" + tok);
  // o singură călătorie la baza de date pentru sesiune, stare, rol și e-mail (înainte erau patru, una după alta, la fiecare cerere)
  const SUB = "(SELECT user_id FROM app_sessions WHERE hash=?)";
  const Q = [
    "SELECT user_id, expires FROM app_sessions WHERE hash=?",
    "SELECT branch, valid_until, active, excluded FROM app_state WHERE member_id=" + SUB,
    "SELECT data FROM app_docs WHERE path='roles' AND id=" + SUB,
    "SELECT email FROM app_auth WHERE member_id=" + SUB,
  ];
  let b4 = null;
  try { b4 = await env.DB.batch(Q.map((q) => env.DB.prepare(q).bind(h))); } catch (e) { console.log("app getUser batch:", e && e.message); }
  // plasă de siguranță: dacă răspunsul grupat lipsește sau are altă formă, se citește ca înainte, pe rând
  if (!Array.isArray(b4) || b4.length !== 4 || !b4.every((x) => x && Array.isArray(x.results))) {
    b4 = [];
    for (const q of Q) b4.push(await env.DB.prepare(q).bind(h).all());
  }
  const one = (i) => ((b4[i] && b4[i].results) || [])[0] || null;
  const s = one(0);
  if (!s || s.expires < new Date().toISOString()) return null;
  if (s.user_id === "mod") return { id: "mod", mod: true, state: "active", role: "mod", title: "Administrator", branch: "", hasCred: true, hash: h };
  const st = one(1), rr = one(2), au = one(3);
  const own = st ? st.branch : "";
  let role = "member", title = "Membru";
  if (rr) {
    try {
      const o = JSON.parse(rr.data);
      // funcțiile de filială contează doar dacă filiala din rol coincide cu filiala omului
      if (ROLES.includes(o.role) && (o.role === "national" || (own && o.branch === own))) {
        role = o.role;
        title = typeof o.title === "string" && o.title.trim() ? o.title.trim().slice(0, 60) : DEFAULT_TITLE[o.role];
      }
    } catch (e) { /* rol invalid: rămâne membru */ }
  }
  return { id: s.user_id, mod: false, state: stateOf(st), reason: st && st.excluded ? "manual" : "expired", role, title, branch: own, ownBranch: own, validUntil: st ? st.valid_until : "", hasCred: !!au, email: au ? au.email : "", hash: h };
}
async function newSession(env, userId, days) {
  const tok = randHex(32); const h = await sha256("jci-app-session:" + tok);
  const now = new Date(); const exp = new Date(now.getTime() + days * 86400000);
  await env.DB.prepare("DELETE FROM app_sessions WHERE user_id=? AND hash NOT IN (SELECT hash FROM app_sessions WHERE user_id=? ORDER BY created DESC LIMIT ?)").bind(userId, userId, MAX_SESSIONS - 1).run();
  await env.DB.prepare("INSERT INTO app_sessions (hash, user_id, created, expires) VALUES (?,?,?,?)").bind(h, userId, now.toISOString(), exp.toISOString()).run();
  if (Math.random() < 0.05) env.DB.prepare("DELETE FROM app_sessions WHERE expires < ?").bind(now.toISOString()).run().catch(() => {});
  return tok;
}

// ---------- date: stare membri, revizii ----------
async function bump(env, path) {
  await env.DB.prepare("INSERT INTO app_meta (path, rev) VALUES (?,1) ON CONFLICT(path) DO UPDATE SET rev = rev + 1").bind(path).run();
}
async function getDoc(env, path, id) {
  const r = await env.DB.prepare("SELECT data FROM app_docs WHERE path=? AND id=?").bind(path, id).first();
  if (!r) return null;
  try { return JSON.parse(r.data); } catch (e) { return null; }
}
async function putDoc(env, path, id, obj, by) {
  await env.DB.prepare("INSERT INTO app_docs (path, id, data, at, by_user) VALUES (?,?,?,?,?) ON CONFLICT(path,id) DO UPDATE SET data=excluded.data, at=excluded.at, by_user=excluded.by_user")
    .bind(path, id, JSON.stringify(obj), new Date().toISOString(), by).run();
  await bump(env, path);
}
async function recomputeState(env, b, memberId) {
  const m = await getDoc(env, "branches/" + b + "/members", memberId);
  // membrul nu e în această filială: se șterge doar starea legată de ea (un id din altă filială rămâne neatins)
  if (!m) { await env.DB.prepare("DELETE FROM app_state WHERE member_id=? AND branch=?").bind(memberId, b).run(); return; }
  let vu = typeof m.validUntil === "string" ? m.validUntil : "";
  const fees = await env.DB.prepare("SELECT data FROM app_docs WHERE path=? AND json_extract(data,'$.memberId')=?").bind("branches/" + b + "/fees", memberId).all();
  for (const r of (fees.results || [])) {
    let f; try { f = JSON.parse(r.data); } catch (e) { continue; }
    if (f.anulat) continue;
    if (f.state === "platita" || f.state === "avans" || f.state === "scutita") {
      const y = parseInt(f.year, 10);
      if (y >= 2020 && y <= 2100) { const e = y + "-12-31"; if (e > vu) vu = e; }
    }
  }
  await env.DB.prepare("INSERT INTO app_state (member_id, branch, valid_until, active, excluded) VALUES (?,?,?,?,?) ON CONFLICT(member_id) DO UPDATE SET branch=excluded.branch, valid_until=excluded.valid_until, active=excluded.active, excluded=excluded.excluded")
    .bind(memberId, b, vu, m.userId ? 1 : 0, m.excluded ? 1 : 0).run();
  await bump(env, "badges");
}
async function auditLog(env, by, byName, path, docId, action, summary, branch) {
  const id = randHex(12);
  await putDoc(env, "audit", id, { at: new Date().toISOString(), by, byName, path, docId, action, summary, branch: branch || "", changes: [] }, by);
}

// ---------- puncte de intrare ----------
export async function handleApp(request, env, url, ctx) {
  const p = url.pathname;
  if (!env.DB) return fail(503, "Baza de date nu este disponibilă.");
  try { await ensureSchema(env); } catch (e) { console.log("app schema:", e && e.message); return fail(503, "Baza de date nu este disponibilă."); }

  if (request.method === "POST") {
    const origin = request.headers.get("Origin");
    if (origin !== url.origin) return fail(403, "Cerere respinsă.");
    if (Number(request.headers.get("Content-Length") || 0) > 40000) return fail(413, "Cerere prea mare.");
  }
  let body = {};
  if (request.method === "POST") {
    try { const raw = await request.text(); body = raw.trim() ? JSON.parse(raw) : {}; } catch (e) { return fail(400, "Cerere invalidă."); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return fail(400, "Cerere invalidă.");
  }

  if (p === "/api/app/login" && request.method === "POST") return login(request, env, body);
  if (p === "/api/app/passlogin" && request.method === "POST") return passLogin(request, env, body);
  if (p === "/api/app/modlogin" && request.method === "POST") return modLogin(request, env, body);

  const u = await getUser(request, env);
  if (!u) return fail(401, "Neautentificat.");
  if (p === "/api/app/logout" && request.method === "POST") {
    await env.DB.prepare("DELETE FROM app_sessions WHERE hash=?").bind(u.hash).run();
    await env.DB.prepare("DELETE FROM app_push WHERE session=?").bind(u.hash).run(); // ieșirea din cont oprește notificările acelui dispozitiv
    return json({ ok: true }, 200, { "Set-Cookie": clearCookie() });
  }
  if (u.state === "excluded") return fail(403, "Acces suspendat.", { excluded: true, reason: u.reason, validUntil: u.validUntil, branch: u.ownBranch });
  if (!inApp(u)) return fail(401, "Neautentificat.");
  // fără e-mail și parolă nu se poate face nimic în afară de me, setcred și logout (logout e tratat mai sus)
  const isMe = p === "/api/app/me" && request.method === "GET";
  if (!u.mod && !u.hasCred && !isMe && !(p === "/api/app/setcred" && request.method === "POST"))
    return fail(403, "Setează mai întâi e-mailul și parola.", { needCred: true });

  if (isMe) return me(env, u);
  if (p === "/api/app/setcred" && request.method === "POST") return setCred(env, u, body);
  if (p === "/api/app/pull" && request.method === "POST") return pull(env, u, body);
  if (p === "/api/app/write" && request.method === "POST") {
    const wr = await write(env, u, body, ctx);
    // clientul poate cere, în aceeași cerere, și datele proaspete ale căilor la care e abonat: o salvare = un singur drum la server
    if (wr.status === 200 && Array.isArray(body.paths)) {
      try {
        const pl = await (await pull(env, u, { paths: body.paths, revs: body.revs })).json();
        const o = await wr.clone().json();
        o.pull = pl;
        return json(o);
      } catch (e) { console.log("app write+pull:", e && e.message); }
    }
    return wr;
  }
  if (p === "/api/app/push" && request.method === "POST") return pushApi(env, u, body);
  if (p === "/api/app/code" && request.method === "POST") return makeCode(env, u, body);
  if (p === "/api/app/vote" && request.method === "POST") return vote(env, u, body);
  if (p === "/api/app/leads" && request.method === "POST") return leads(env, u);
  if (p === "/api/app/contacts" && request.method === "POST") return contacts(env, u);
  // campanii de e-mail (worker/campanii.js): citesc președintele și Vicepreședintele Marketing din Brașov, scrie doar Vicepreședintele Marketing
  if (p === "/api/app/campaigns/preview" && request.method === "GET")
    return campPreview(env, url, { read: u.branch === LEAD_BRANCH && contactsOf(u, u.branch) }, fail);
  if (p === "/api/app/campaigns" && request.method === "POST")
    return campaigns(env, u, body, { read: u.branch === LEAD_BRANCH && contactsOf(u, u.branch), write: u.branch === LEAD_BRANCH && !u.mod && marketingVpOf(u, u.branch), pres: u.branch === LEAD_BRANCH && !u.mod && presOf(u, u.branch) }, json, fail);
  if (p === "/api/app/admin" && request.method === "POST") return admin(env, u, body);
  return fail(404, "Negăsit.");
}

async function login(request, env, body) {
  if (await tooManyFails(request, env, "applogin", 10, 40)) return fail(429, "Prea multe încercări greșite. Încearcă din nou peste o oră.");
  const code = normCode(body.code);
  const bad = async () => { await noteFail(request, env, "applogin"); return fail(400, "Cod invalid sau expirat. Cere președintelui filialei un cod nou."); };
  if (code.length !== 12) return bad();
  const h = await sha256("jci-app-code:" + code);
  const c = await env.DB.prepare("SELECT member_id, branch, expires, used FROM app_codes WHERE hash=?").bind(h).first();
  if (!c || c.used || c.expires < today()) return bad();
  const path = "branches/" + c.branch + "/members";
  const m = await getDoc(env, path, c.member_id);
  if (!m) return bad();
  if (m.excluded) return fail(403, "Acces suspendat.", { excluded: true, reason: "manual", validUntil: m.validUntil || "", branch: c.branch });
  // contul cu e-mail și parolă nu se mai deschide cu cod
  if (await env.DB.prepare("SELECT member_id FROM app_auth WHERE member_id=?").bind(c.member_id).first())
    return fail(400, "Contul are deja e-mail și parolă. Intră cu ele.");
  // starea după recalculare, înainte să consumăm codul
  const fut = Object.assign({}, m);
  if (!fut.validUntil) fut.validUntil = defaultValid();
  let vu = fut.validUntil;
  const fees = await env.DB.prepare("SELECT data FROM app_docs WHERE path=? AND json_extract(data,'$.memberId')=?").bind("branches/" + c.branch + "/fees", c.member_id).all();
  for (const r of (fees.results || [])) { try { const f = JSON.parse(r.data); if (!f.anulat && (f.state === "platita" || f.state === "avans" || f.state === "scutita")) { const e = parseInt(f.year, 10) + "-12-31"; if (e > vu) vu = e; } } catch (e) { /* ignorat */ } }
  if (stateOf({ active: 1, valid_until: vu }) === "excluded")
    return fail(403, "Acces suspendat.", { excluded: true, reason: "expired", validUntil: vu, branch: c.branch });
  const used = await env.DB.prepare("UPDATE app_codes SET used=? WHERE hash=? AND used IS NULL").bind(new Date().toISOString(), h).run();
  if (!used.meta || used.meta.changes !== 1) return bad();
  const first = !m.userId;
  if (first || !m.validUntil) {
    const mo = Object.assign({}, m, { userId: c.member_id, validUntil: m.validUntil || defaultValid() });
    await putDoc(env, path, c.member_id, mo, c.member_id);
  }
  await recomputeState(env, c.branch, c.member_id);
  const mname = String(m.name || "").slice(0, 100);
  await auditLog(env, c.member_id, mname, path, c.member_id, first ? "activate" : "relogin", (first ? "Cont activat prin cod: " : "Intrare cu un cod nou: ") + mname, c.branch);
  const tok = await newSession(env, c.member_id, SESSION_DAYS);
  return json({ ok: true, needCred: true }, 200, { "Set-Cookie": cookieHeader(tok, SESSION_DAYS) });
}

// ---------- e-mail și parolă ----------
const acctKey = async (email) => sha256("jci-app-email:" + String(email).slice(0, 200));
async function acctLocked(env, key) {
  try {
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_log WHERE bucket='appacct' AND ip=? AND creat > datetime('now','-1 hour')").bind(key).first();
    return !!(r && (r.n || 0) >= 8);
  } catch (e) { console.log("app rate:", e && e.message); return false; }
}
async function noteAcct(env, key) {
  try { await env.DB.prepare("INSERT INTO rate_log (bucket, ip) VALUES ('appacct', ?)").bind(key).run(); }
  catch (e) { console.log("app rate:", e && e.message); }
}

async function passLogin(request, env, body) {
  if (await tooManyFails(request, env, "apppass", 10, 40)) return fail(429, "Prea multe încercări greșite. Încearcă din nou peste o oră.");
  const rawEmail = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const email = cleanEmail(body.email);
  const pw = typeof body.password === "string" && body.password.length <= 100 ? body.password : "";
  const key = await acctKey(rawEmail);
  if (await acctLocked(env, key)) return fail(429, "Prea multe încercări greșite pe acest cont. Încearcă din nou peste o oră.");
  const bad = async () => { await noteFail(request, env, "apppass"); await noteAcct(env, key); return fail(400, "E-mail sau parolă greșită."); };
  const row = email ? await env.DB.prepare("SELECT member_id, salt, hash, iter FROM app_auth WHERE email=?").bind(email).first() : null;
  // același calcul și pentru un e-mail necunoscut
  const calc = await pbkdf2(pw, row ? row.salt : DUMMY_SALT, row ? row.iter : PBKDF2_ITER);
  if (!row || !pw || !eqConst(calc, row.hash)) return bad();
  const st = await env.DB.prepare("SELECT branch, valid_until, active, excluded FROM app_state WHERE member_id=?").bind(row.member_id).first();
  if (!st) return bad();
  if (stateOf(st) === "excluded") return fail(403, "Acces suspendat.", { excluded: true, reason: st.excluded ? "manual" : "expired", validUntil: st.valid_until || "", branch: st.branch });
  if (!inApp({ state: stateOf(st) })) return bad();
  const tok = await newSession(env, row.member_id, SESSION_DAYS);
  return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(tok, SESSION_DAYS) });
}

async function setCred(env, u, body) {
  if (u.mod) return fail(403, "Administratorul tehnic intră cu cheia.");
  const row = await env.DB.prepare("SELECT member_id, email, salt, hash, iter FROM app_auth WHERE member_id=?").bind(u.id).first();
  if (row) { // schimbare: cere parola actuală
    const key = await acctKey(row.email);
    if (await acctLocked(env, key)) return fail(429, "Prea multe încercări greșite pe acest cont. Încearcă din nou peste o oră.");
    const cur = typeof body.current === "string" && body.current.length <= 100 ? body.current : "";
    if (!cur || !eqConst(await pbkdf2(cur, row.salt, row.iter), row.hash)) { await noteAcct(env, key); return fail(403, "Parola actuală nu este corectă."); }
  }
  const email = cleanEmail(body.email);
  if (!email) return fail(400, "Introdu o adresă de e-mail validă.");
  if (!okPassword(body.password)) return fail(400, "Parola trebuie să aibă între 8 și 100 de caractere.");
  const other = await env.DB.prepare("SELECT member_id FROM app_auth WHERE email=? AND member_id<>?").bind(email, u.id).first();
  if (other) return fail(400, "Această adresă de e-mail este folosită de alt cont.");
  const salt = randHex(16); const hash = await pbkdf2(body.password, salt, PBKDF2_ITER); const now = new Date().toISOString();
  try {
    if (row) await env.DB.prepare("UPDATE app_auth SET email=?, salt=?, hash=?, iter=?, updated=? WHERE member_id=?").bind(email, salt, hash, PBKDF2_ITER, now, u.id).run();
    else await env.DB.prepare("INSERT INTO app_auth (member_id, email, salt, hash, iter, updated) VALUES (?,?,?,?,?,?)").bind(u.id, email, salt, hash, PBKDF2_ITER, now).run();
  } catch (e) { return fail(400, "Această adresă de e-mail este folosită de alt cont."); }
  if (!row) await env.DB.prepare("DELETE FROM app_codes WHERE member_id=? AND used IS NULL").bind(u.id).run();
  else await env.DB.prepare("DELETE FROM app_sessions WHERE user_id=? AND hash<>?").bind(u.id, u.hash).run();
  return json({ ok: true });
}

async function modLogin(request, env, body) {
  if (await tooManyFails(request, env, "appmod", 5, 15)) return fail(429, "Prea multe încercări greșite. Încearcă din nou peste o oră.");
  const key = String(body.key || "");
  const salt = await env.DB.prepare("SELECT valoare FROM setari WHERE cheie='app_mod_salt'").first();
  const hash = await env.DB.prepare("SELECT valoare FROM setari WHERE cheie='app_mod_hash'").first();
  const badKey = async () => { await noteFail(request, env, "appmod"); return fail(400, "Cheie invalidă."); };
  if (!salt || !hash || key.length < 8 || key.length > 80) return badKey();
  const calc = await sha256(salt.valoare + ":" + key);
  if (!eqConst(calc, hash.valoare)) return badKey();
  const tok = await newSession(env, "mod", MOD_SESSION_DAYS);
  return json({ ok: true }, 200, { "Set-Cookie": cookieHeader(tok, MOD_SESSION_DAYS) });
}

async function me(env, u) {
  if (u.mod) return json({ id: "mod", isOwner: true, name: "Moderator", role: "mod", title: "Administrator", needCred: false, email: "" });
  const m = await getDoc(env, membersPath(u.ownBranch), u.id);
  return json({ id: u.id, isOwner: false, name: m ? String(m.name || "") : "", state: u.state, validUntil: u.validUntil, branch: u.ownBranch, role: u.role, title: u.title, needCred: !u.hasCred, email: u.email || "" });
}

async function pull(env, u, body) {
  const paths = Array.isArray(body.paths) ? body.paths.slice(0, 40) : [];
  const revs = body.revs && typeof body.revs === "object" ? body.revs : {};
  const out = { rev: {}, data: {}, errors: {} };
  const known = [];
  const branches = await getBranches(env);
  for (const p of paths) {
    const pp = parsePath(p, branches);
    if (!pp) { out.errors[p] = 400; continue; }
    if (pp.kind === "claims" || (pp.kind === "branch" && pp.coll === "codes")) { out.data[p] = []; out.rev[p] = 0; continue; }
    if (!canRead(u, pp)) { out.errors[p] = 403; continue; }
    known.push([p, pp]);
  }
  if (!known.length) return json(out);
  const ph = known.map(() => "?").join(",");
  const rv = await env.DB.prepare("SELECT path, rev FROM app_meta WHERE path IN (" + ph + ")").bind(...known.map((k) => k[0])).all();
  const cur = {}; for (const r of (rv.results || [])) cur[r.path] = r.rev;
  const t = today();
  for (const [p, pp] of known) {
    const rev = cur[p] || 0;
    out.rev[p] = rev;
    const isPoll = pp.kind === "polls" || (pp.kind === "branch" && pp.coll === "polls");
    if (revs[p] === rev && !isPoll) continue; // neschimbat (voturile se recalculează mereu: starea lor depinde de data de azi)
    let rows = [];
    if (isPoll) {
      rows = await pollRows(env, u, p, pp, t);
    } else if (pp.kind === "branch" && pp.coll === "events") {
      rows = await eventRows(env, p, pp);
    } else if (pp.kind === "branch" && pp.coll === "attend") {
      rows = await attendRows(env, u, p, pp);
    } else if (pp.kind === "badges") {
      const r = await env.DB.prepare("SELECT member_id, branch, valid_until, excluded FROM app_state WHERE active=1").all();
      // ceilalți membri văd doar dacă insigna e activă; data de valabilitate o văd titularul și președintele sau trezorierul filialei lui
      rows = (r.results || []).map((x) => {
        const susp = x.excluded === 1;
        const o = { id: x.member_id, verified: true, active: !susp && (x.valid_until ? x.valid_until >= t : true), excluded: susp || (x.valid_until ? addMonths(x.valid_until, 3) < t : false), branch: x.branch };
        if (x.member_id === u.id || leadOf(u, x.branch)) o.validUntil = x.valid_until || "";
        return o;
      });
    } else if (pp.kind === "roles") {
      // numele vine din evidența filialei din rol: conducerea e publică în aplicație, restul evidenței nu
      const r = await env.DB.prepare("SELECT r.id AS id, r.data AS data, m.data AS mdata FROM app_docs r LEFT JOIN app_docs m ON m.id = r.id AND m.path = 'branches/' || json_extract(r.data,'$.branch') || '/members' WHERE r.path='roles'").all();
      for (const x of (r.results || [])) {
        try {
          const o = JSON.parse(x.data); if (!ROLES.includes(o.role)) continue;
          o.id = x.id; o.name = "";
          if (x.mdata) { try { o.name = String(JSON.parse(x.mdata).name || "").slice(0, 100); } catch (e) { /* fără nume */ } }
          rows.push(o);
        } catch (e) { /* ignorat */ }
      }
    } else if (pp.kind === "profiles") {
      // profilurile celor excluși dispar din director, pentru oricine în afară de titular
      const r = await env.DB.prepare("SELECT d.id AS id, d.data AS data, s.valid_until AS vu, s.active AS act, s.excluded AS ex FROM app_docs d LEFT JOIN app_state s ON s.member_id = d.id WHERE d.path='profiles'").all();
      for (const x of (r.results || [])) {
        const st = stateOf(x.act == null && x.ex == null ? null : { active: x.act, valid_until: x.vu, excluded: x.ex });
        if (st === "none" || st === "excluded") { if (x.id !== u.id) continue; }
        try {
          const o = JSON.parse(x.data); o.id = x.id;
          // fără acordul pentru director, profilul îl văd doar titularul și președintele sau trezorierul filialei lui
          const inDir = !!(o.consent && o.consent.directory);
          if (!inDir && x.id !== u.id && !leadOf(u, String(o.branch || ""))) continue;
          rows.push(o);
        } catch (e) { /* ignorat */ }
      }
    } else {
      const q = pp.kind === "audit"
        ? "SELECT id, data FROM app_docs WHERE path=? ORDER BY at DESC LIMIT 1500"
        : "SELECT id, data FROM app_docs WHERE path=?";
      const r = await env.DB.prepare(q).bind(p).all();
      // jurnalul: mod și national văd doar intrările de structură; președintele și trezorierul văd filiala lor și propriile acțiuni
      const auditStruct = pp.kind === "audit" && (u.mod || u.role === "national");
      const auditPrefix = "branches/" + u.branch + "/";
      const hideDonor = pp.kind === "branch" && pp.coll === "donations" && !leadOf(u, pp.b);
      for (const x of (r.results || [])) {
        try {
          const o = JSON.parse(x.data); o.id = x.id;
          if (pp.kind === "audit") {
            const ap = String(o.path || "");
            if (auditStruct) { if (ap !== "roles" && ap !== "branchlist") continue; }
            else if (o.by !== u.id && !ap.startsWith(auditPrefix) && !(ap === "roles" && o.branch === u.branch)) continue;
            if (rows.length >= 300) break;
          }
          if (hideDonor && !o.anonymous) o.donor = "";
          if (hideDonor && o.anonymous) o.donor = "Anonim";
          rows.push(o);
        } catch (e) { /* ignorat */ }
      }
    }
    out.data[p] = rows;
  }
  return json(out);
}

function cleanDoc(o) {
  if (!o || typeof o !== "object" || Array.isArray(o)) return null;
  const d = {}; for (const k of Object.keys(o)) { if (k === "id" || k === "__proto__" || k === "constructor") continue; d[k] = o[k]; }
  const s = JSON.stringify(d);
  if (s.length > MAX_DOC) return null;
  return d;
}

async function write(env, u, body, ctx) {
  const path = body.path, id = body.id, del = body.del === true;
  const pp = parsePath(path, await getBranches(env));
  if (!pp || !ID_RE.test(String(id || ""))) return fail(400, "Cerere invalidă.");
  if (!canWrite(u, pp, id, del)) return fail(403, "Nu ai dreptul să modifici aceste date.");
  if (del) {
    await env.DB.prepare("DELETE FROM app_docs WHERE path=? AND id=?").bind(path, id).run();
    await bump(env, path);
    if (pp.kind === "profiles") { /* starea contului nu se schimbă */ }
    return json({ ok: true });
  }
  let d = cleanDoc(body.data);
  if (!d) return fail(400, "Date invalide sau prea mari.");
  const str = (v, n) => String(v == null ? "" : v).slice(0, n);
  let isNewRecruit = false, isNewEvent = false, isNewPoll = false;

  if (pp.kind === "profiles") {
    d.branch = u.ownBranch || "";
  } else if (pp.kind === "audit") {
    const ex = await getDoc(env, "audit", id);
    if (ex) return fail(403, "Jurnalul nu se modifică.");
    const own = "branches/" + u.branch + "/";
    if (!str(d.path, 120).startsWith(own)) d.path = own;
    d = { at: new Date().toISOString(), by: u.id, byName: str(d.byName, 100), path: str(d.path, 120), branch: u.branch, docId: str(d.docId, 64), action: str(d.action, 40), summary: str(d.summary, 300), changes: Array.isArray(d.changes) ? d.changes.slice(0, 12).map((c) => ({ f: str(c && c.f, 40), o: str(c && c.o, 60), n: str(c && c.n, 60) })) : [] };
  } else if (pp.kind === "polls" || (pp.kind === "branch" && pp.coll === "polls")) {
    const r0 = await checkPoll(env, path, id, d, u); if (r0.err) return r0.err;
    d = r0.doc; isNewPoll = r0.isNew;
  } else if (pp.kind === "branch" && pp.coll === "events") {
    const r0 = await checkEvent(env, path, id, d, u); if (r0.err) return r0.err;
    d = r0.doc; isNewEvent = r0.isNew;
  } else if (pp.kind === "branch" && pp.coll === "attend") {
    const r0 = await checkAttend(env, pp.b, path, id, d, u); if (r0.err) return r0.err;
    d = r0.doc;
  } else if (pp.kind === "branch" && pp.coll === "recruit") {
    const r0 = await checkRecruit(env, path, id, d, u); if (r0.err) return r0.err;
    d = r0.doc; isNewRecruit = r0.isNew;
  } else if (pp.kind === "branch") {
    if (pp.coll === "members") {
      const ex = await getDoc(env, path, id);
      // un identificator aparține unei singure filiale: altfel un președinte ar putea „muta” la el contul cuiva din altă filială
      const owner = await env.DB.prepare("SELECT branch FROM app_state WHERE member_id=?").bind(id).first();
      if (owner && owner.branch !== pp.b) return fail(403, "Acest identificator aparține altei filiale.");
      d.name = str(d.name, 100).trim();
      if (!d.name) return fail(400, "Completează numele.");
      d.branch = pp.b;
      d.userId = ex && ex.userId ? ex.userId : ""; // activarea o face doar serverul, prin cod
      // suspendarea o face doar serverul, prin operația exclude
      delete d.excluded; delete d.excludedAt; delete d.excludedBy;
      if (ex && ex.excluded) { d.excluded = true; d.excludedAt = ex.excludedAt; d.excludedBy = ex.excludedBy; }
      if (d.validUntil != null && !/^\d{4}-\d{2}-\d{2}$/.test(String(d.validUntil))) delete d.validUntil;
      if (ex && !(ex.userId) && body.data && body.data.userId) { /* ignorat: nu se leagă conturi de mână */ }
    } else if (pp.coll === "fees" || pp.coll === "donations" || pp.coll === "expenses") {
      d.branch = pp.b;
    }
  }
  await putDoc(env, path, id, d, u.id);
  // notificări: un eveniment sau un vot NOU (nu o modificare) ajunge la cei care îl pot vedea sau vota; push-ul nu întârzie și nu poate strica scrierea
  if (isNewEvent) await inBackground(ctx, notifyEvent(env, pp.b, u.id, d));
  if (isNewPoll) await inBackground(ctx, notifyPoll(env, pp, u.id, d));
  // jurnal pentru fișele de recrutare, fără date personale în rezumat
  if (pp.kind === "branch" && pp.coll === "recruit")
    await auditLog(env, u.id, await actorName(env, u), path, id, isNewRecruit ? "create" : "update", (isNewRecruit ? "Fișă de recrutare creată (" : "Fișă de recrutare modificată (") + (d.type === "membri" ? "membri" : "voluntari") + ")", pp.b);
  // un rând de participare schimbă și numărul de pe eveniment; o schimbare în evidență schimbă numele din participare
  if (pp.kind === "branch" && pp.coll === "attend") await bump(env, "branches/" + pp.b + "/events");
  if (pp.kind === "branch" && pp.coll === "members") await bump(env, "branches/" + pp.b + "/attend");
  if (pp.kind === "branch" && pp.coll === "members") await recomputeState(env, pp.b, id);
  if (pp.kind === "branch" && pp.coll === "fees" && d.memberId && ID_RE.test(String(d.memberId))) await recomputeState(env, pp.b, String(d.memberId));
  return json({ ok: true });
}

// ---------- evenimente, participare, voturi ----------
const isDate = (v) => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};
// text opțional (lipsă înseamnă gol); întoarce null dacă nu e text sau e prea lung
const optText = (v, max) => (v == null ? "" : typeof v === "string" && v.trim().length <= max ? v.trim() : null);

async function checkEvent(env, path, id, d, u) {
  const ex = await getDoc(env, path, id);
  const title = typeof d.title === "string" ? d.title.trim() : "";
  if (title.length < 2 || title.length > 120) return { err: fail(400, "Denumirea evenimentului are între 2 și 120 de caractere.") };
  if (!isDate(d.date)) return { err: fail(400, "Data evenimentului nu este validă (AAAA-LL-ZZ).") };
  const place = optText(d.place, 120); if (place === null) return { err: fail(400, "Locul are cel mult 120 de caractere.") };
  const note = optText(d.note, 500); if (note === null) return { err: fail(400, "Descrierea are cel mult 500 de caractere.") };
  if (d.cancelled != null && typeof d.cancelled !== "boolean") return { err: fail(400, "Cerere invalidă.") };
  return { isNew: !ex, doc: { title, date: d.date, place, note, cancelled: d.cancelled === true, createdBy: ex && ex.createdBy ? ex.createdBy : u.id, createdAt: ex && ex.createdAt ? ex.createdAt : new Date().toISOString() } };
}

// ---------- notificări pe telefon ----------
const PUSH_MAX_SUBS = 5; // per cont, ca la sesiuni
const PUSH_MAX_SEND = 45; // o notificare nu trece de limita de subcereri a unei invocări
const inBackground = (ctx, p) => (ctx && typeof ctx.waitUntil === "function" ? (ctx.waitUntil(p), null) : p);

async function pushApi(env, u, body) {
  if (u.mod) return fail(403, "Administratorul tehnic nu primește notificări.");
  const op = String(body.op || "");
  try {
    if (op === "key") return json({ ok: true, key: (await getVapid(env)).pub });
    if (op === "subscribe") {
      const sub = body.sub && typeof body.sub === "object" ? body.sub : {};
      const k = sub.keys && typeof sub.keys === "object" ? sub.keys : {};
      if (!endpointOk(sub.endpoint) || !keysOk(k.p256dh, k.auth)) return fail(400, "Abonament invalid.");
      const now = new Date().toISOString();
      const mine = (await env.DB.prepare("SELECT endpoint FROM app_push WHERE user_id=? AND endpoint<>? ORDER BY created DESC").bind(u.id, sub.endpoint).all()).results || [];
      for (const old of mine.slice(PUSH_MAX_SUBS - 1)) await env.DB.prepare("DELETE FROM app_push WHERE endpoint=?").bind(old.endpoint).run();
      // aceeași adresă de abonament aparține unui singur cont: dacă telefonul trece la alt cont, se mută
      await env.DB.prepare("INSERT INTO app_push (endpoint, user_id, session, p256dh, auth, created) VALUES (?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id, session=excluded.session, p256dh=excluded.p256dh, auth=excluded.auth, created=excluded.created")
        .bind(sub.endpoint, u.id, u.hash, k.p256dh, k.auth, now).run();
      return json({ ok: true });
    }
    if (op === "unsubscribe") {
      if (typeof body.endpoint !== "string") return fail(400, "Cerere invalidă.");
      await env.DB.prepare("DELETE FROM app_push WHERE endpoint=? AND user_id=?").bind(body.endpoint, u.id).run();
      return json({ ok: true });
    }
    if (op === "test") return pushTest(env, u);
  } catch (e) { console.log("app push:", e && e.message); return fail(503, "Notificările nu sunt disponibile acum."); }
  return fail(400, "Operație necunoscută.");
}

// notificare de test: doar către abonamentele contului care o cere; textul e fix, clientul nu trimite nici destinatar, nici conținut; cel mult 3 pe oră per cont
const PUSH_TEST_PER_HOUR = 3;
async function pushTest(env, u) {
  const key = await sha256("jci-app-pushtest:" + u.id);
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_log WHERE bucket='apptest' AND ip=? AND creat > datetime('now','-1 hour')").bind(key).first();
  if ((n && n.n || 0) >= PUSH_TEST_PER_HOUR) return fail(429, "Prea multe încercări. Reveniți peste o oră.");
  await env.DB.prepare("INSERT INTO rate_log (bucket, ip) VALUES ('apptest', ?)").bind(key).run();
  const subs = ((await env.DB.prepare("SELECT endpoint, p256dh, auth FROM app_push WHERE user_id=? LIMIT ?").bind(u.id, PUSH_MAX_SUBS).all()).results) || [];
  if (!subs.length) return json({ ok: true, sent: 0 });
  const vapid = await getVapid(env);
  const payload = { title: "JCI Business", body: "Notificările funcționează pe acest telefon.", url: "/app#profil", tag: "test" };
  let sent = 0, status = null;
  await Promise.all(subs.map(async (sub) => {
    const info = {};
    try {
      const res = await sendPush(sub, payload, vapid, info);
      if (res === "ok") sent++;
      else if (res === "gone") await env.DB.prepare("DELETE FROM app_push WHERE endpoint=?").bind(sub.endpoint).run();
      if (res !== "ok" && status === null) status = info.status || 410;
    } catch (e) { console.log("app push test:", e && e.message); if (status === null) status = 0; }
  }));
  return json(status !== null && !sent ? { ok: true, sent: 0, status } : { ok: true, sent });
}

// trimite aceeași notificare tuturor abonamentelor conturilor date; erorile se înghit (se loghează), 404 și 410 șterg abonamentul
async function pushToUsers(env, ids, payload) {
  try {
    ids = [...new Set(ids)];
    if (!ids.length) return;
    const subs = [];
    for (let i = 0; i < ids.length; i += 80) {
      const part = ids.slice(i, i + 80);
      const r = await env.DB.prepare("SELECT endpoint, p256dh, auth FROM app_push WHERE user_id IN (" + part.map(() => "?").join(",") + ")").bind(...part).all();
      subs.push(...(r.results || []));
    }
    if (!subs.length) return;
    const vapid = await getVapid(env);
    const list = subs.slice(0, PUSH_MAX_SEND);
    if (subs.length > list.length) console.log("app push: prea multe abonamente, trimise " + list.length + " din " + subs.length);
    for (let i = 0; i < list.length; i += 10) {
      await Promise.all(list.slice(i, i + 10).map(async (sub) => {
        try {
          const res = await sendPush(sub, payload, vapid);
          if (res === "gone") await env.DB.prepare("DELETE FROM app_push WHERE endpoint=?").bind(sub.endpoint).run();
          else if (res === "err") console.log("app push: serviciul a refuzat mesajul");
        } catch (e) { console.log("app push send:", e && e.message); }
      }));
    }
  } catch (e) { console.log("app push:", e && e.message); }
}
// conturi active (inclusiv în perioada de grație) dintr-o listă de rânduri app_state
const activeIds = (rows) => rows.filter(voterOk).map((x) => x.member_id);
async function branchMemberIds(env, b) {
  const r = await env.DB.prepare("SELECT member_id, valid_until, active, excluded FROM app_state WHERE branch=?").bind(b).all();
  return activeIds(r.results || []);
}

// (a) cerere nouă de contactat: doar cei cu drept de recrutare din Brașov; conținut generic, fără nume
export async function notifyNewLead(env) {
  try {
    await ensureSchema(env);
    const r = await env.DB.prepare("SELECT r.id AS member_id, r.data AS data, s.valid_until, s.active, s.excluded FROM app_docs r JOIN app_state s ON s.member_id=r.id WHERE r.path='roles' AND json_extract(r.data,'$.branch')=s.branch AND s.branch=? AND json_extract(r.data,'$.role') IN ('president','board')").bind(LEAD_BRANCH).all();
    const ids = [];
    for (const x of (r.results || [])) {
      let o; try { o = JSON.parse(x.data); } catch (e) { continue; }
      if (!voterOk(x)) continue;
      if (o.role === "president" || (o.role === "board" && slugOf(String(o.title || "")) === PROJECTS_VP)) ids.push(x.member_id);
    }
    await pushToUsers(env, ids, { title: "Cerere nouă de contactat", body: "O persoană nouă așteaptă să fie contactată. Deschideți fila Recrutare.", url: "/app#recrutare", tag: "lead" });
  } catch (e) { console.log("app push lead:", e && e.message); }
}
// eveniment nou în filială: toți membrii activi ai filialei, în afară de cel care l-a creat
async function notifyEvent(env, b, by, ev) {
  try {
    const ids = (await branchMemberIds(env, b)).filter((x) => x !== by);
    await pushToUsers(env, ids, { title: "Eveniment nou", body: String(ev.title).slice(0, 100) + ", " + dro(ev.date), url: "/app#evenimente" });
  } catch (e) { console.log("app push event:", e && e.message); }
}
// vot nou: doar cei care au drept de vot la acel vot (aceleași reguli ca mayVote și countVoters)
async function notifyPoll(env, pp, by, poll) {
  try {
    let ids;
    if (pp.kind === "polls") {
      const r = await env.DB.prepare("SELECT s.member_id AS member_id, s.valid_until AS valid_until, s.active AS active, s.excluded AS excluded FROM app_docs r JOIN app_state s ON s.member_id=r.id WHERE r.path='roles' AND json_extract(r.data,'$.role')='president' AND json_extract(r.data,'$.branch')=s.branch").all();
      ids = activeIds(r.results || []);
    } else {
      const nat = new Set(await rolesWhere(env, "national"));
      ids = (await branchMemberIds(env, pp.b)).filter((x) => !nat.has(x));
    }
    await pushToUsers(env, ids.filter((x) => x !== by), { title: "Vot nou", body: String(poll.title).slice(0, 120), url: "/app#voturi" });
  } catch (e) { console.log("app push poll:", e && e.message); }
}
const dro = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d).split("-").reverse().join(".") : String(d));

// ---------- persoane de contactat ----------
// Din chestionarul de feedback (tabelul feedback: doar rândurile cu un contact lăsat de om la ultima întrebare; chestionarul e anonim, deci
// fără contact nu există nicio persoană de găsit) și din formularele de aderare ale site-ului (tabelul formulare, strict subiectele de mai jos;
// rândurile din „Feedback ...: cerere de contact” sunt aceleași persoane ca în feedback și nu se iau a doua oară).
// Datele sunt ale site-ului JCI Brașov, deci doar pentru filiala Brașov. Se trimit doar nume, telefon, e-mail, sursa, răspunsul și data.
const LEAD_BRANCH = "Brașov";
export const LEAD_FORMS = ["Cerere nouă de înscriere JCI Brașov", "Formular de aderare JCI Brașov (link direct)", "New membership application JCI Brașov (EN)"];
const LEAD_IMPL = ["membru", "afla", "voluntar"];
const LEAD_MAX = 300;
function normPhone(v) {
  let d = String(v == null ? "" : v).replace(/\D/g, "");
  if (d.startsWith("0040")) d = "0" + d.slice(4);
  else if (d.startsWith("40") && d.length === 11) d = "0" + d.slice(2);
  else if (d.length === 9 && d[0] === "7") d = "0" + d;
  return d.length >= 9 && d.length <= 15 ? d : "";
}
// câmpul „contact” din feedback e text liber: un e-mail, un telefon sau ambele
function splitContact(t) {
  const m = /[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>()]+/.exec(t);
  const email = m ? cleanEmail(m[0]) : "";
  return { email, phone: normPhone(m ? t.replace(m[0], " ") : t) };
}
// cheia de nume: fără diacritice, fără majuscule, cuvintele în ordine alfabetică („Micu Adrian” = „Adrian Micu”); minimum două cuvinte
function nameKey(v) {
  const w = String(v == null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return w.length >= 2 ? w.sort().join(" ") : "";
}
const leadDate = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10) : "");
const leadKeys = (x) => [x.phone && "p" + x.phone, x.email && "e" + x.email].filter(Boolean);
function mergeLeads(cands) {
  const items = [], idx = new Map();
  for (const c of cands) {
    const ks = leadKeys(c);
    if (!ks.length) continue;
    let it = null;
    for (const k of ks) { if (idx.has(k)) { it = idx.get(k); break; } }
    if (!it) { it = { name: "", phone: "", email: "", via: [], ans: [], date: "" }; items.push(it); }
    if (!it.name) it.name = c.name;
    if (!it.phone) it.phone = c.phone;
    if (!it.email) it.email = c.email;
    if (!it.via.includes(c.via)) it.via.push(c.via);
    if (!it.ans.includes(c.ans)) it.ans.push(c.ans);
    if (c.date > it.date) it.date = c.date;
    for (const k of leadKeys(it)) idx.set(k, it);
  }
  return items;
}
// Situația contactelor pe trepte (POST /api/app/contacts): doar citire din tabelele site-ului și doar totaluri, niciun nume, telefon sau e-mail.
// Trepte (stabilite de președinte, 16 dec 2026): Fierbinte = a plătit (bilet VIP, comandă de cozonac achitată); Cald = a comandat, fără plată;
// Călduț = a participat la eveniment sau a confirmat primirea invitației; Rece = înscris, absent, fără reacție. Fiecare persoană o singură dată,
// pe treapta cea mai înaltă. Doar filiala Brașov are date; celelalte primesc empty.
const CT_ONE = async (env, sql) => { try { return (await env.DB.prepare(sql).first()) || null; } catch (e) { return null; } };
const CT_SET = (c) => "(" + c + " IS NOT NULL AND " + c + " <> '')";
async function contacts(env, u) {
  if (!contactsOf(u, u.branch)) return fail(403, "Nu ai dreptul să vezi aceste date.");
  if (u.branch !== LEAD_BRANCH) return json({ ok: true, empty: true });
  const t = await CT_ONE(env,
    "WITH b AS (SELECT lower(trim(email)) e, 1 p FROM vip WHERE email IS NOT NULL AND trim(email) <> '' " +
    "UNION ALL SELECT COALESCE(NULLIF(lower(trim(email)), ''), 'tel:' || telefon), CASE WHEN " + CT_SET("platit_la") + " THEN 1 ELSE 0 END FROM cozonaci_comenzi WHERE anulat_la IS NULL OR anulat_la = ''), " +
    "h AS (SELECT e, MAX(p) p FROM b GROUP BY e), " +
    "i AS (SELECT lower(trim(email)) e, " + CT_SET("prezent_la") + " prez, " + CT_SET("primire_confirmata") + " conf, acord_marketing a, " + CT_SET("dezabonat") + " dez, " +
    CT_SET("invitatie_trimisa") + " m1, " + CT_SET("reamintire_trimisa") + " m2, " + CT_SET("multumire_trimisa") + " m3, " + CT_SET("banca_inv") + " m4 FROM inscrieri WHERE status <> 'test') " +
    "SELECT (SELECT COUNT(*) FROM h WHERE p = 1) hot, (SELECT COUNT(*) FROM h WHERE p = 0) warm, " +
    "(SELECT COUNT(*) FROM i WHERE prez = 1 AND e NOT IN (SELECT e FROM h)) att, " +
    "(SELECT COUNT(*) FROM i WHERE prez = 0 AND conf = 1 AND e NOT IN (SELECT e FROM h)) clk, " +
    "(SELECT COUNT(*) FROM i WHERE prez = 0 AND conf = 0 AND e NOT IN (SELECT e FROM h)) cold, " +
    "(SELECT COUNT(*) FROM i) reg, (SELECT COUNT(*) FROM i WHERE prez = 1) pres, (SELECT COUNT(*) FROM i WHERE a = 1) consent, (SELECT COUNT(*) FROM i WHERE dez = 1) unsub, " +
    "(SELECT COUNT(*) FROM i WHERE conf = 1) conf, (SELECT COUNT(*) FROM i WHERE m1 = 1) m1, (SELECT COUNT(*) FROM i WHERE m2 = 1) m2, (SELECT COUNT(*) FROM i WHERE m3 = 1) m3, (SELECT COUNT(*) FROM i WHERE m4 = 1) m4, " +
    "(SELECT COUNT(*) FROM vip) vip, (SELECT COUNT(*) FROM cozonaci_comenzi WHERE anulat_la IS NULL OR anulat_la = '') coz, " +
    "(SELECT COUNT(*) FROM cozonaci_comenzi WHERE (anulat_la IS NULL OR anulat_la = '') AND " + CT_SET("platit_la") + ") cozp");
  if (!t) return json({ ok: true, empty: true });
  const c = (await CT_ONE(env, "SELECT (SELECT COUNT(*) FROM contacte WHERE inscriere_id IS NULL) noreg, (SELECT COUNT(*) FROM contacte WHERE email IS NULL OR trim(email) = '') noemail")) || {};
  const f = (await CT_ONE(env, "SELECT COUNT(*) n, COALESCE(SUM(complet = 1), 0) d FROM feedback")) || {};
  const k = (await CT_ONE(env, "SELECT COUNT(*) n, COALESCE(SUM(" + CT_SET("platit_la") + "), 0) p FROM banca_inscrieri")) || {};
  const N = (v) => Number(v) || 0;
  return json({
    ok: true,
    at: new Date().toISOString(),
    tiers: { hot: N(t.hot), warm: N(t.warm), att: N(t.att), clk: N(t.clk), cold: N(t.cold) },
    base: { consent: N(t.consent), unsub: N(t.unsub), noreg: N(c.noreg), noemail: N(c.noemail) },
    mails: { invit: N(t.m1), conf: N(t.conf), remind: N(t.m2), thanks: N(t.m3), fbStart: N(f.n), fbDone: N(f.d), banca: N(t.m4), bancaReg: N(k.n) },
    events: { reg: N(t.reg), pres: N(t.pres), vip: N(t.vip), coz: N(t.coz), cozPaid: N(t.cozp), banca: N(k.n), bancaPaid: N(k.p) },
  });
}
async function leads(env, u) {
  if (!recruitOf(u, u.branch)) return fail(403, "Nu ai dreptul să vezi aceste date.");
  if (u.branch !== LEAD_BRANCH) return json({ ok: true, members: [], volunteers: [] });
  let fb = [], fm = [], done = [];
  try { fb = (await env.DB.prepare("SELECT implicare, nume, contact, COALESCE(actualizat, creat) AS dt FROM feedback WHERE implicare IN (?,?,?) AND contact IS NOT NULL AND TRIM(contact) <> '' ORDER BY id DESC LIMIT 1000").bind(...LEAD_IMPL).all()).results || []; }
  catch (e) { /* tabel lipsă: listă goală */ }
  try { fm = (await env.DB.prepare("SELECT email, date, creat FROM formulare WHERE subiect IN (?,?,?) ORDER BY id DESC LIMIT 1000").bind(...LEAD_FORMS).all()).results || []; }
  catch (e) { /* tabel lipsă: listă goală */ }
  try { done = (await env.DB.prepare("SELECT data FROM app_docs WHERE path=?").bind("branches/" + LEAD_BRANCH + "/recruit").all()).results || []; }
  catch (e) { done = []; }
  const mem = [], vol = [];
  for (const r of fb) {
    const c = splitContact(String(r.contact || ""));
    const x = { name: String(r.nume || "").trim().slice(0, 100), phone: c.phone, email: c.email, via: "feedback", ans: r.implicare, date: leadDate(r.dt) };
    (r.implicare === "voluntar" ? vol : mem).push(x);
  }
  for (const r of fm) {
    let d = {}; try { d = JSON.parse(r.date) || {}; } catch (e) { d = {}; }
    mem.push({ name: String(d.Nume || "").trim().slice(0, 100), phone: normPhone(d.Telefon), email: cleanEmail(String(r.email || d.email || "")), via: "aderare", ans: "aderare", date: leadDate(r.creat) });
  }
  // Telefonul lipsă: cine a lăsat în feedback doar e-mailul și s-a înscris la eveniment cu același e-mail (sau cu același nume, dacă numele
  // duce la o singură înscriere) primește telefonul din înscriere. Doar pentru persoanele care au cerut ele însele să fie contactate.
  if ([...mem, ...vol].some((x) => x.via === "feedback" && !x.phone)) {
    let ins = [];
    try { ins = (await env.DB.prepare("SELECT nume, email, telefon FROM inscrieri WHERE telefon IS NOT NULL AND TRIM(telefon) <> '' ORDER BY id DESC LIMIT 3000").all()).results || []; }
    catch (e) { ins = []; }
    const byMail = new Map(), byName = new Map();
    for (const r of ins) {
      const ph = normPhone(r.telefon); if (!ph) continue;
      const em = cleanEmail(String(r.email || "")); if (em && !byMail.has(em)) byMail.set(em, ph);
      const nk = nameKey(r.nume); if (nk) { if (!byName.has(nk)) byName.set(nk, new Set()); byName.get(nk).add(ph); }
    }
    for (const x of [...mem, ...vol]) {
      if (x.via !== "feedback" || x.phone) continue;
      const a = x.email && byMail.get(x.email);
      const set = byName.get(nameKey(x.name));
      x.phone = a || (set && set.size === 1 ? [...set][0] : "");
    }
  }
  // cine are deja o fișă în chestionarul potrivit (telefon, e-mail sau referința păstrată în fișă) nu mai e de contactat
  const had = { membri: new Set(), voluntari: new Set() };
  for (const r of done) {
    let d; try { d = JSON.parse(r.data); } catch (e) { continue; }
    if (!d || !had[d.type]) continue;
    for (const k of [...leadKeys({ phone: normPhone(d.phone), email: cleanEmail(String(d.email || "")) }), d.leadKey]) if (k) had[d.type].add(k);
  }
  const pack = (cands, type) => mergeLeads(cands)
    .filter((it) => !leadKeys(it).some((k) => had[type].has(k)))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, LEAD_MAX)
    .map((it) => ({ key: leadKeys(it)[0], name: it.name, phone: it.phone, email: it.email, via: it.via, ans: it.ans, date: it.date }));
  return json({ ok: true, members: pack(mem, "membri"), volunteers: pack(vol, "voluntari") });
}

// ---------- fișe de recrutare ----------
// Fiecare completare a unui chestionar de apel e o fișă (o persoană sunată). Câmpurile de alegere se păstrează ca identificatori scurți
// (etichetele sunt în interfață); aici se verifică forma, lungimile și valorile care contează pentru listă (răspuns, status).
// „Cine a sunat” și data apelului le pune serverul din contul autentificat; la modificare rămân cele de la creare.
const RC_ANSWERED = ["da", "nu_a_raspuns", "revenim", "gresit"];
const RC_STATUS = { membri: ["interesat", "recontactat", "indecis", "nu_interesat", "neindeplinit"], voluntari: ["confirmat", "recontactat", "indecis", "nu_interesat"] };
const RC_TEXT = { leadKey: 80, name: 100, phone: 30, email: 120, city: 100, heard: 200, prevDetails: 300, questions: 500, notes: 1000 };
const RC_TYPE = {
  membri: { text: { domain: 120, firm: 120, evDetails: 300, meet: 200 }, choice: ["source", "occupation", "prev", "evAttended", "time", "fee", "consentData", "consentInfo", "next"], multi: ["goals", "areas"] },
  voluntari: { text: { occDetails: 200, skills: 400 }, choice: ["source", "occupation", "prev", "hours", "period", "travel", "contract", "member", "consentData", "consentInfo", "next"], multi: ["activities", "projects", "avail"] },
};
const RC_ID = /^[a-z0-9_]{1,24}$/;
async function checkRecruit(env, path, id, d, u) {
  const bad = (m) => ({ err: fail(400, m) });
  const type = d.type;
  if (type !== "membri" && type !== "voluntari") return bad("Tipul fișei nu este valid.");
  const ex = await getDoc(env, path, id);
  if (ex && ex.type !== type) return bad("Tipul unei fișe nu se schimbă.");
  const sch = RC_TYPE[type];
  const out = { type };
  const texts = Object.assign({}, RC_TEXT, sch.text);
  for (const k of Object.keys(texts)) {
    const v = optText(d[k], texts[k]);
    if (v === null) return bad("Câmpul „" + k + "” are cel mult " + texts[k] + " de caractere.");
    out[k] = v;
  }
  if (!out.name) return bad("Completează numele și prenumele persoanei.");
  if (!RC_ANSWERED.includes(d.answered)) return bad("Alege dacă ați reușit să vorbiți.");
  out.answered = d.answered;
  for (const k of sch.choice) {
    const v = d[k] == null ? "" : d[k];
    if (v !== "" && !(typeof v === "string" && RC_ID.test(v))) return bad("Valoare nevalidă la „" + k + "”.");
    out[k] = v;
  }
  for (const k of sch.multi) {
    const v = d[k] == null ? [] : d[k];
    if (!Array.isArray(v) || v.length > 12 || !v.every((x) => typeof x === "string" && RC_ID.test(x))) return bad("Valoare nevalidă la „" + k + "”.");
    out[k] = [...new Set(v)];
  }
  const st = d.status == null ? "" : d.status;
  if (st !== "" && !RC_STATUS[type].includes(st)) return bad("Statusul final nu este valid.");
  out.status = st;
  if (d.age != null && d.age !== "") {
    if (!Number.isInteger(d.age) || d.age < 0 || d.age > 120) return bad("Vârsta trebuie să fie un număr întreg între 0 și 120.");
    out.age = d.age;
  } else out.age = null;
  const nd = d.nextDate == null ? "" : d.nextDate;
  if (nd !== "" && !isDate(nd)) return bad("Data pasului următor nu este validă (AAAA-LL-ZZ).");
  out.nextDate = nd;
  const now = new Date().toISOString();
  const who = await actorName(env, u);
  out.callerId = ex && ex.callerId ? ex.callerId : u.id;
  out.callerName = ex && ex.callerName ? ex.callerName : who;
  out.date = ex && isDate(ex.date) ? ex.date : today();
  out.createdAt = ex && ex.createdAt ? ex.createdAt : now;
  out.updatedAt = now;
  out.updatedBy = u.id;
  out.updatedByName = who;
  if (JSON.stringify(out).length > MAX_DOC) return bad("Fișa este prea mare.");
  return { doc: out, isNew: !ex };
}

async function checkAttend(env, b, path, id, d, u) {
  const evId = d.eventId, mid = d.memberId;
  if (typeof evId !== "string" || !ID_RE.test(evId) || typeof mid !== "string" || !ID_RE.test(mid)) return { err: fail(400, "Cerere invalidă.") };
  // dreptul pe rând: omul pentru el însuși; președintele și funcția de conducere (board) pentru oricine din evidență
  if (mid !== u.id && !leadBoardOf(u, b)) return { err: fail(403, "Poți consemna participarea doar pentru tine.") };
  if (id !== evId + "_" + mid) return { err: fail(400, "Identificatorul nu corespunde evenimentului și membrului.") };
  const ev = await getDoc(env, "branches/" + b + "/events", evId);
  if (!ev) return { err: fail(400, "Evenimentul nu există în această filială.") };
  if (ev.cancelled) return { err: fail(400, "Evenimentul a fost anulat.") };
  if (mid !== u.id) {
    const m = await getDoc(env, membersPath(b), mid);
    if (!m) return { err: fail(400, "Membrul nu există în evidența filialei.") };
    if (m.excluded) return { err: fail(400, "Membrul este exclus din aplicație.") };
  }
  if (typeof d.going !== "boolean") return { err: fail(400, "Cerere invalidă.") };
  const did = optText(d.did, 300); if (did === null) return { err: fail(400, "Textul „Ce am făcut” are cel mult 300 de caractere.") };
  const out = { eventId: evId, memberId: mid, going: d.going, did };
  if (d.amount != null && d.amount !== "") {
    if (!Number.isSafeInteger(d.amount) || d.amount < 0) return { err: fail(400, "Suma trebuie să fie un număr întreg, zero sau mai mare.") };
    out.amount = d.amount;
  }
  // un id de forma a_b_c poate fi citit în două feluri: nu se suprascrie rândul altui eveniment sau membru
  const ex = await getDoc(env, path, id);
  if (ex && (ex.eventId !== evId || ex.memberId !== mid)) return { err: fail(400, "Identificator în conflict.") };
  out.at = new Date().toISOString(); out.by = u.id;
  return { doc: out };
}

const pollClosedByTime = (d, t) => d.closed === true || String(d.closes || "") < t;
async function checkPoll(env, path, id, d, u) {
  const ex = await getDoc(env, path, id);
  const title = typeof d.title === "string" ? d.title.trim() : "";
  if (title.length < 4 || title.length > 200) return { err: fail(400, "Întrebarea are între 4 și 200 de caractere.") };
  if (!Array.isArray(d.options) || d.options.length < 2 || d.options.length > 8) return { err: fail(400, "Votul are între 2 și 8 opțiuni.") };
  const options = []; const seen = new Set();
  for (const o of d.options) {
    const oid = o && typeof o.id === "string" ? o.id : "", label = o && typeof o.label === "string" ? o.label.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(oid) || seen.has(oid) || label.length < 1 || label.length > 80) return { err: fail(400, "Opțiunile au identificator unic și text de 1 până la 80 de caractere.") };
    seen.add(oid); options.push({ id: oid, label });
  }
  if (!isDate(d.closes)) return { err: fail(400, "Data închiderii nu este validă (AAAA-LL-ZZ).") };
  if ((d.closed != null && typeof d.closed !== "boolean") || (d.cancelled != null && typeof d.cancelled !== "boolean")) return { err: fail(400, "Cerere invalidă.") };
  const doc = { title, options, closes: d.closes, closed: d.closed === true, cancelled: d.cancelled === true, createdBy: ex && ex.createdBy ? ex.createdBy : u.id, createdAt: ex && ex.createdAt ? ex.createdAt : new Date().toISOString() };
  if (ex) {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM app_votes WHERE path=? AND poll_id=?").bind(path, id).first();
    const exOpts = Array.isArray(ex.options) ? ex.options.map((o) => ({ id: o.id, label: o.label })) : [];
    if (n && n.n > 0 && (ex.title !== title || JSON.stringify(exOpts) !== JSON.stringify(options)))
      return { err: fail(400, "După primul vot, întrebarea și opțiunile nu se mai pot schimba.") };
    // un vot ale cărui totaluri au putut fi văzute nu se redeschide
    const t = today();
    if (pollClosedByTime(ex, t) && !pollClosedByTime(doc, t)) return { err: fail(400, "Un vot închis nu se mai redeschide.") };
  }
  return { doc, isNew: !ex };
}

async function eventRows(env, p, pp) {
  const r = await env.DB.prepare("SELECT id, data FROM app_docs WHERE path=?").bind(p).all();
  const c = await env.DB.prepare("SELECT json_extract(data,'$.eventId') AS e, COUNT(*) AS n FROM app_docs WHERE path=? AND json_extract(data,'$.going')=1 GROUP BY e").bind("branches/" + pp.b + "/attend").all();
  const cnt = {}; for (const x of (c.results || [])) cnt[x.e] = x.n;
  const rows = [];
  for (const x of (r.results || [])) { try { const o = JSON.parse(x.data); o.id = x.id; o.count = cnt[x.id] || 0; rows.push(o); } catch (e) { /* ignorat */ } }
  return rows;
}

async function attendRows(env, u, p, pp) {
  const all = boardOf(u, pp.b); // conducerea filialei vede tot, cu numele; membrul simplu doar rândurile lui
  const r = await env.DB.prepare("SELECT a.id AS id, a.data AS data, m.data AS mdata FROM app_docs a LEFT JOIN app_docs m ON m.path=? AND m.id=json_extract(a.data,'$.memberId') WHERE a.path=?").bind(membersPath(pp.b), p).all();
  const rows = [];
  for (const x of (r.results || [])) {
    try {
      const o = JSON.parse(x.data); o.id = x.id;
      if (!all && o.memberId !== u.id) continue;
      if (all) { o.name = ""; if (x.mdata) { try { o.name = String(JSON.parse(x.mdata).name || "").slice(0, 100); } catch (e) { /* fără nume */ } } }
      rows.push(o);
    } catch (e) { /* ignorat */ }
  }
  return rows;
}

const voterOk = (x) => { const s = stateOf(x); return s === "active" || s === "grace"; };
// câți au drept de vot acum (conturi active; la votul național doar președinții, la cel de filială membrii fără președintele național)
async function countVoters(env, pp) {
  if (pp.kind === "polls") {
    const r = await env.DB.prepare("SELECT s.valid_until AS valid_until, s.active AS active, s.excluded AS excluded FROM app_docs r JOIN app_state s ON s.member_id=r.id WHERE r.path='roles' AND json_extract(r.data,'$.role')='president' AND json_extract(r.data,'$.branch')=s.branch").all();
    return (r.results || []).filter(voterOk).length;
  }
  const r = await env.DB.prepare("SELECT member_id, valid_until, active, excluded FROM app_state WHERE branch=?").bind(pp.b).all();
  const nat = new Set(await rolesWhere(env, "national"));
  return (r.results || []).filter((x) => voterOk(x) && !nat.has(x.member_id)).length;
}
const mayVote = (u, pp) => !u.mod && (pp.kind === "polls" ? u.role === "president" : memberOf(u, pp.b) && u.role !== "national");

async function pollRows(env, u, p, pp, t) {
  const r = await env.DB.prepare("SELECT id, data FROM app_docs WHERE path=?").bind(p).all();
  // totaluri pe opțiune și votul propriu; votul altcuiva nu se citește niciodată pe om
  const tot = await env.DB.prepare("SELECT poll_id, option_id, COUNT(*) AS n FROM app_votes WHERE path=? GROUP BY poll_id, option_id").bind(p).all();
  const mine = await env.DB.prepare("SELECT poll_id, option_id FROM app_votes WHERE path=? AND voter_id=?").bind(p, u.id).all();
  const per = {}; for (const x of (tot.results || [])) { (per[x.poll_id] = per[x.poll_id] || {})[x.option_id] = x.n; }
  const my = {}; for (const x of (mine.results || [])) my[x.poll_id] = x.option_id;
  const voters = await countVoters(env, pp);
  const eligible = mayVote(u, pp);
  const rows = [];
  for (const x of (r.results || [])) {
    let o; try { o = JSON.parse(x.data); } catch (e) { continue; }
    const byOpt = per[x.id] || {};
    const closed = pollClosedByTime(o, t);
    const isClosed = closed || o.cancelled === true;
    const total = Object.values(byOpt).reduce((a, b) => a + b, 0);
    const out = { id: x.id, title: o.title, closes: o.closes, closed: o.closed === true, cancelled: o.cancelled === true, createdBy: o.createdBy, createdAt: o.createdAt,
      state: isClosed ? "closed" : "open", mine: my[x.id] || "", canVote: eligible && !isClosed && !my[x.id], total, voters };
    // totalurile pe opțiuni doar după închidere; un vot anulat nu le arată (altfel anularea ar scoate la iveală totaluri parțiale)
    out.options = (Array.isArray(o.options) ? o.options : []).map((op) => (closed && o.cancelled !== true ? { id: op.id, label: op.label, votes: byOpt[op.id] || 0 } : { id: op.id, label: op.label }));
    if (o.createdBy === u.id) {
      const v = await env.DB.prepare("SELECT d.data AS data FROM app_votes v LEFT JOIN app_state s ON s.member_id=v.voter_id LEFT JOIN app_docs d ON d.path = 'branches/' || s.branch || '/members' AND d.id = v.voter_id WHERE v.path=? AND v.poll_id=?").bind(p, x.id).all();
      const names = [];
      for (const y of (v.results || [])) { try { names.push(String(JSON.parse(y.data).name || "").slice(0, 100)); } catch (e) { names.push(""); } }
      out.votedNames = names.filter(Boolean).sort((a, b) => a.localeCompare(b, "ro")); // în ordine alfabetică, nu în ordinea votării
    }
    rows.push(out);
  }
  return rows;
}

async function vote(env, u, body) {
  const pp = parsePath(body.path, await getBranches(env));
  const pollId = body.pollId, optionId = body.optionId;
  if (!pp || !(pp.kind === "polls" || (pp.kind === "branch" && pp.coll === "polls")) || typeof pollId !== "string" || !ID_RE.test(pollId) || typeof optionId !== "string" || !optionId)
    return fail(400, "Cerere invalidă.");
  if (!mayVote(u, pp)) return fail(403, "Nu ai drept de vot la acest vot.");
  const d = await getDoc(env, body.path, pollId);
  if (!d) return fail(404, "Votul nu există.");
  if (d.cancelled === true) return fail(400, "Votul a fost anulat.");
  if (pollClosedByTime(d, today())) return fail(400, "Votul este închis.");
  if (!Array.isArray(d.options) || !d.options.some((o) => o && o.id === optionId)) return fail(400, "Opțiunea nu există.");
  const had = await env.DB.prepare("SELECT voter_id FROM app_votes WHERE path=? AND poll_id=? AND voter_id=?").bind(body.path, pollId, u.id).first();
  if (had) return fail(400, "Ai votat deja.");
  try { await env.DB.prepare("INSERT INTO app_votes (path, poll_id, voter_id, option_id, at) VALUES (?,?,?,?,?)").bind(body.path, pollId, u.id, optionId, today()).run(); }
  catch (e) { return fail(400, "Ai votat deja."); }
  await bump(env, body.path);
  return json({ ok: true });
}

// cod de unică folosință; un singur cod activ pe membru
async function issueCode(env, createdBy, b, mid) {
  const code = genCode(); const h = await sha256("jci-app-code:" + code);
  const exp = addDays(today(), CODE_DAYS);
  await env.DB.prepare("DELETE FROM app_codes WHERE member_id=? AND used IS NULL").bind(mid).run();
  await env.DB.prepare("INSERT INTO app_codes (hash, member_id, branch, created_by, created, expires) VALUES (?,?,?,?,?,?)").bind(h, mid, b, createdBy, today(), exp).run();
  return { code, expires: exp };
}
const hasCredOf = async (env, id) => !!(await env.DB.prepare("SELECT member_id FROM app_auth WHERE member_id=?").bind(id).first());
async function actorName(env, u) {
  if (u.mod) return "Administrator";
  const m = await getDoc(env, membersPath(u.ownBranch), u.id);
  return m ? String(m.name || "").slice(0, 100) : "";
}

async function makeCode(env, u, body) {
  const b = body.branch, mid = body.memberId;
  if (!(await getBranches(env)).includes(b) || !ID_RE.test(String(mid || ""))) return fail(400, "Cerere invalidă.");
  if (!presOf(u, b)) return fail(403, "Codurile le generează președintele filialei.");
  const path = membersPath(b);
  const m = await getDoc(env, path, mid);
  if (!m) return fail(404, "Membrul nu există.");
  if (m.excluded) return fail(400, "Membrul este exclus din aplicație.");
  if (await hasCredOf(env, mid)) return fail(400, "Contul are deja e-mail și parolă. Folosește «Resetează accesul» dacă membrul nu mai poate intra.");
  const { code, expires } = await issueCode(env, u.id, b, mid);
  await auditLog(env, u.id, await actorName(env, u), path, mid, "code", "Cod de înscriere generat pentru " + String(m.name || "").slice(0, 100), b);
  return json({ ok: true, code, expires });
}

// ---------- operații de structură ----------
const NAME_RE = /^[\p{L}\p{N} -]+$/u;
const trimName = (v) => String(v).trim().replace(/ {2,}/g, " ");
const ROLE_LEAD = ["national", "president", "treasurer", "board"];

async function rawRole(env, id) {
  const o = await getDoc(env, "roles", id);
  return o && ROLES.includes(o.role) ? o : null;
}
async function dropRole(env, id) {
  await env.DB.prepare("DELETE FROM app_docs WHERE path='roles' AND id=?").bind(id).run();
  await bump(env, "roles");
}
async function giveRole(env, id, role, branch, title, by) {
  await putDoc(env, "roles", id, { role, branch, title, since: today() }, by);
}
async function rolesWhere(env, role, branch) {
  const r = branch == null
    ? await env.DB.prepare("SELECT id FROM app_docs WHERE path='roles' AND json_extract(data,'$.role')=?").bind(role).all()
    : await env.DB.prepare("SELECT id FROM app_docs WHERE path='roles' AND json_extract(data,'$.role')=? AND json_extract(data,'$.branch')=?").bind(role, branch).all();
  return (r.results || []).map((x) => x.id);
}
// „alege persoana”: memberId existent și neexclus, sau name pentru un membru nou (creat abia după validări, cu ensureMember)
async function pickPerson(env, b, body) {
  if (body.memberId != null && body.memberId !== "") {
    const id = String(body.memberId);
    if (!ID_RE.test(id)) return { err: fail(400, "Cerere invalidă.") };
    const m = await getDoc(env, membersPath(b), id);
    if (!m) return { err: fail(404, "Persoana nu există în evidența filialei.") };
    if (m.excluded) return { err: fail(400, "Persoana este exclusă din aplicație.") };
    return { id, m, name: String(m.name || "").slice(0, 100) };
  }
  if (typeof body.name !== "string") return { err: fail(400, "Alege persoana sau completează numele.") };
  const name = trimName(body.name);
  if (name.length < 2 || name.length > 100) return { err: fail(400, "Numele trebuie să aibă între 2 și 100 de caractere.") };
  return { id: randHex(8), m: null, name };
}
async function ensureMember(env, b, pr, by) {
  if (pr.m) return;
  pr.m = { name: pr.name, branch: b, userId: "", validUntil: defaultValid() };
  await putDoc(env, membersPath(b), pr.id, pr.m, by);
  await recomputeState(env, b, pr.id);
}
// „întoarce cod”: doar dacă persoana nu are e-mail și parolă
async function codeIfNew(env, u, b, pr, out) {
  if (pr.m && await hasCredOf(env, pr.id)) return out;
  const c = await issueCode(env, u.id, b, pr.id);
  out.code = c.code; out.expires = c.expires;
  return out;
}
// ținta unei predări: cont activat, neexclus, neexpirat de peste 3 luni
const handoverOk = (st) => !!st && st.active === 1 && st.excluded !== 1 && stateOf(st) !== "excluded" && stateOf(st) !== "none";

async function admin(env, u, body) {
  const op = String(body.op || "");
  const branches = await getBranches(env);
  const by = u.id;
  const who = await actorName(env, u);
  const okJ = (o) => json(Object.assign({ ok: true }, o || {}));
  const nat = u.mod || u.role === "national";
  const rolePerson = (v) => (v && ID_RE.test(String(v)) ? String(v) : "");

  if (op === "setNational") {
    if (!u.mod) return fail(403, "Doar administratorul tehnic numește președintele național.");
    const b = String(body.branch || "");
    if (!branches.includes(b)) return fail(400, "Alege filiala.");
    const pr = await pickPerson(env, b, body); if (pr.err) return pr.err;
    await ensureMember(env, b, pr, by);
    for (const id of await rolesWhere(env, "national")) if (id !== pr.id) await dropRole(env, id);
    await giveRole(env, pr.id, "national", b, DEFAULT_TITLE.national, by);
    await auditLog(env, by, who, "roles", pr.id, "setNational", "Președinte național: " + pr.name, b);
    return okJ(await codeIfNew(env, u, b, pr, { memberId: pr.id, branch: b }));
  }

  if (op === "addBranch") {
    if (!nat) return fail(403, "Filialele le adaugă administratorul tehnic sau președintele național.");
    if (typeof body.name !== "string" || typeof body.presidentName !== "string") return fail(400, "Completează denumirea filialei și numele președintelui.");
    const name = trimName(body.name);
    if (name.length < 2 || name.length > 40 || !NAME_RE.test(name)) return fail(400, "Denumirea filialei are 2 până la 40 de caractere: litere, cifre, spațiu și cratimă.");
    const slug = slugOf(name);
    if (!slug) return fail(400, "Denumirea filialei nu este validă.");
    if (branches.some((x) => slugOf(x) === slug)) return fail(400, "Există deja o filială cu această denumire.");
    const pname = trimName(body.presidentName);
    if (pname.length < 2 || pname.length > 100) return fail(400, "Numele președintelui trebuie să aibă între 2 și 100 de caractere.");
    await putDoc(env, "branchlist", slug, { name, createdAt: new Date().toISOString(), createdBy: by }, by);
    branchCache = null;
    const pr = { id: randHex(8), m: null, name: pname };
    await ensureMember(env, name, pr, by);
    await giveRole(env, pr.id, "president", name, DEFAULT_TITLE.president, by);
    await auditLog(env, by, who, "branchlist", slug, "addBranch", "Filială nouă: " + name + ", președinte " + pname, name);
    return okJ(await codeIfNew(env, u, name, pr, { branch: name, memberId: pr.id }));
  }

  if (op === "setPresident") {
    if (!nat) return fail(403, "Președintele filialei îl schimbă administratorul tehnic sau președintele național.");
    const b = String(body.branch || "");
    if (!branches.includes(b)) return fail(400, "Alege filiala.");
    const pr = await pickPerson(env, b, body); if (pr.err) return pr.err;
    if (pr.m) { const r0 = await rawRole(env, pr.id); if (r0 && r0.role === "national") return fail(400, "Președintele național nu poate fi președinte de filială."); }
    await ensureMember(env, b, pr, by);
    for (const id of await rolesWhere(env, "president", b)) if (id !== pr.id) await dropRole(env, id);
    await giveRole(env, pr.id, "president", b, DEFAULT_TITLE.president, by);
    await auditLog(env, by, who, "roles", pr.id, "setPresident", "Președinte de filială: " + pr.name, b);
    return okJ(await codeIfNew(env, u, b, pr, { memberId: pr.id, branch: b }));
  }

  if (op === "resetAccess") {
    if (!(u.mod || u.role === "national" || u.role === "president")) return fail(403, "Nu ai dreptul să resetezi accesul.");
    const mid = rolePerson(body.memberId);
    if (!mid) return fail(400, "Cerere invalidă.");
    const st = await env.DB.prepare("SELECT branch FROM app_state WHERE member_id=?").bind(mid).first();
    if (!st || (u.role === "president" && st.branch !== u.branch)) return fail(404, "Membrul nu există în filiala ta.");
    const rr = await rawRole(env, mid);
    const cat = rr ? rr.role : "member";
    if (cat === "national") { if (!u.mod) return fail(403, "Accesul președintelui național îl resetează administratorul tehnic."); }
    else if (cat === "president") { if (!(u.mod || u.role === "national")) return fail(403, "Accesul unui președinte îl resetează președintele național sau administratorul tehnic."); }
    else {
      if (u.role !== "president") return fail(403, "Accesul unui membru îl resetează președintele filialei lui.");
      if (mid === u.id) return fail(403, "Nu îți poți reseta propriul acces.");
    }
    const path = membersPath(st.branch);
    const m = await getDoc(env, path, mid);
    if (!m) return fail(404, "Membrul nu există în evidența filialei.");
    if (m.excluded) return fail(400, "Membrul este exclus din aplicație.");
    await env.DB.prepare("DELETE FROM app_auth WHERE member_id=?").bind(mid).run();
    await env.DB.prepare("DELETE FROM app_sessions WHERE user_id=?").bind(mid).run();
    await env.DB.prepare("DELETE FROM app_push WHERE user_id=?").bind(mid).run();
    const c = await issueCode(env, by, st.branch, mid); // șterge și codurile nefolosite
    await auditLog(env, by, who, cat === "president" || cat === "national" ? "roles" : path, mid, "resetAccess", "Acces resetat: " + String(m.name || "").slice(0, 100), st.branch);
    return okJ({ memberId: mid, code: c.code, expires: c.expires });
  }

  if (op === "setRole") {
    if (u.role !== "president") return fail(403, "Funcțiile le numește președintele filialei.");
    const mid = rolePerson(body.memberId);
    const role = String(body.role || "");
    if (!mid || !["treasurer", "board", "member"].includes(role)) return fail(400, "Cerere invalidă.");
    if (mid === u.id) return fail(403, "Nu îți poți schimba propria funcție.");
    const m = await getDoc(env, membersPath(u.branch), mid);
    if (!m) return fail(404, "Membrul nu există în filiala ta.");
    const cur = await rawRole(env, mid);
    if (cur && (cur.role === "national" || cur.role === "president")) return fail(403, "Funcția acestei persoane nu se schimbă de aici.");
    const nm = String(m.name || "").slice(0, 100);
    if (role === "member") {
      if (cur) await dropRole(env, mid);
      await auditLog(env, by, who, "roles", mid, "setRole", "Funcție retrasă: " + nm, u.branch);
      return okJ();
    }
    if (m.excluded) return fail(400, "Membrul este exclus din aplicație.");
    let title = DEFAULT_TITLE[role];
    if (role === "board" || (body.title != null && body.title !== "")) {
      if (typeof body.title !== "string") return fail(400, "Completează titlul funcției.");
      const t = trimName(body.title);
      if (t.length < 2 || t.length > 60) return fail(400, "Titlul funcției trebuie să aibă între 2 și 60 de caractere.");
      title = t;
    }
    await giveRole(env, mid, role, u.branch, title, by);
    await auditLog(env, by, who, "roles", mid, "setRole", title + ": " + nm, u.branch);
    return okJ();
  }

  if (op === "handover") {
    if (!ROLE_LEAD.includes(u.role)) return fail(403, "Nu ai o funcție pe care să o predai.");
    const to = rolePerson(body.to);
    if (!to) return fail(400, "Alege persoana căreia îi predai funcția.");
    if (to === u.id) return fail(400, "Nu îți poți preda funcția ție însuți.");
    const st = await env.DB.prepare("SELECT branch, valid_until, active, excluded FROM app_state WHERE member_id=?").bind(to).first();
    if (!st) return fail(404, "Persoana nu există.");
    if (u.role !== "national" && st.branch !== u.branch) return fail(403, "Funcția se predă doar unui membru din aceeași filială.");
    if (!handoverOk(st)) return fail(400, "Persoana trebuie să aibă cont activat, neexclus și valabil.");
    const tr = await rawRole(env, to);
    if (tr && (tr.role === "national" || tr.role === "president")) return fail(400, "Persoana are deja o funcție de președinte.");
    const mine = await rawRole(env, u.id);
    const title = mine && typeof mine.title === "string" && mine.title ? mine.title : DEFAULT_TITLE[u.role];
    const tm = await getDoc(env, membersPath(st.branch), to);
    await giveRole(env, to, u.role, st.branch, title, by);
    await dropRole(env, u.id);
    await auditLog(env, by, who, "roles", to, "handover", title + " predată către " + String(tm && tm.name || "").slice(0, 100), st.branch);
    return okJ();
  }

  if (op === "exclude" || op === "reactivate") {
    if (u.role !== "president") return fail(403, "Excluderea o face președintele filialei.");
    const mid = rolePerson(body.memberId);
    if (!mid) return fail(400, "Cerere invalidă.");
    if (mid === u.id) return fail(403, "Nu te poți exclude pe tine însuți.");
    const path = membersPath(u.branch);
    const m = await getDoc(env, path, mid);
    if (!m) return fail(404, "Membrul nu există în filiala ta.");
    const nm = String(m.name || "").slice(0, 100);
    if (op === "exclude") {
      const cur = await rawRole(env, mid);
      if (cur && (cur.role === "national" || cur.role === "president")) return fail(403, "Această persoană nu poate fi exclusă de președintele filialei.");
      if (m.excluded) return fail(400, "Membrul este deja exclus.");
      await putDoc(env, path, mid, Object.assign({}, m, { excluded: true, excludedAt: new Date().toISOString(), excludedBy: by }), by);
      await recomputeState(env, u.branch, mid);
      // sesiunile rămân: orice cerere a celui exclus primește 403 cu reason "manual", iar aplicația îi arată ecranul de suspendare
      await env.DB.prepare("DELETE FROM app_codes WHERE member_id=? AND used IS NULL").bind(mid).run();
      await env.DB.prepare("DELETE FROM app_push WHERE user_id=?").bind(mid).run(); // un cont exclus nu mai primește notificări
      if (cur) await dropRole(env, mid);
    } else {
      if (!m.excluded) return fail(400, "Membrul nu este exclus.");
      const d = Object.assign({}, m); delete d.excluded; delete d.excludedAt; delete d.excludedBy;
      await putDoc(env, path, mid, d, by);
      await recomputeState(env, u.branch, mid);
    }
    await bump(env, "profiles");
    // intrarea ține de evidența filialei, ca să o vadă conducerea ei și nu administratorul sau președintele național
    await auditLog(env, by, who, path, mid, op, (op === "exclude" ? "Exclus din aplicație: " : "Reactivat în aplicație: ") + nm, u.branch);
    return okJ();
  }

  if (op === "candidates") {
    const f = String(body.for || "");
    if (f === "handover") {
      if (!ROLE_LEAD.includes(u.role)) return fail(403, "Nu ai o funcție pe care să o predai.");
      const out = [];
      for (const b of (u.role === "national" ? branches : [u.branch])) {
        const r = await env.DB.prepare("SELECT d.id AS id, d.data AS data, s.valid_until AS valid_until, s.active AS active, s.excluded AS excluded FROM app_docs d JOIN app_state s ON s.member_id = d.id WHERE d.path=?").bind(membersPath(b)).all();
        for (const x of (r.results || [])) {
          if (x.id === u.id || !handoverOk(x)) continue;
          const tr = await rawRole(env, x.id);
          if (tr && (tr.role === "national" || tr.role === "president")) continue;
          try { out.push({ id: x.id, name: String(JSON.parse(x.data).name || ""), branch: b, active: true }); } catch (e) { /* ignorat */ }
        }
      }
      out.sort((a, c) => a.name.localeCompare(c.name, "ro"));
      return okJ({ list: out });
    }
    if (f === "president") {
      if (!nat) return fail(403, "Lista o văd administratorul tehnic și președintele național.");
      const b = String(body.branch || "");
      if (!branches.includes(b)) return fail(400, "Alege filiala.");
      const r = await env.DB.prepare("SELECT id, data FROM app_docs WHERE path=?").bind(membersPath(b)).all();
      const out = [];
      for (const x of (r.results || [])) {
        try { const m = JSON.parse(x.data); if (m.excluded) continue; out.push({ id: x.id, name: String(m.name || ""), branch: b, active: !!m.userId }); } catch (e) { /* ignorat */ }
      }
      out.sort((a, c) => a.name.localeCompare(c.name, "ro"));
      return okJ({ list: out });
    }
    return fail(400, "Cerere invalidă.");
  }

  return fail(400, "Operație necunoscută.");
}
