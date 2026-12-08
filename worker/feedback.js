import { notifyNewLead } from "./app.js";
// Chestionarul de feedback după Beyond the Initiative (5 dec 2026). Pagina: /feedback (src/feedback.py).
// Răspunsurile sunt anonime: linkul din e-mail nu poartă niciun cod personal. Numele și contactul se salvează doar dacă
// omul le scrie singur la ultima întrebare.
//  POST /api/feedback/nota  { rid, n }  nota 1-5 aleasă din e-mail, salvată imediat (JSON, trimis de assets/js/feedback.js)
//  POST /api/feedback       formularul complet; același rid actualizează rândul creat de notă
const EVENT = "beyond-2026";
const DONE = "/feedback-multumim";

const SCALE5 = ["1", "2", "3", "4", "5"];
const PANEL = [...SCALE5, "absent"];
const NPS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const TEME = ["antreprenoriat", "leadership", "tehnologie", "vanzari", "finante", "comunitate", "altceva"];
export const FIELDS = {
  total: SCALE5, nps: NPS, panel1: PANEL, panel2: PANEL, contacte: ["0", "1-2", "3-5", "6+"], blitz: SCALE5,
  oportunitate: ["da", "discutie", "nu"], locatie: SCALE5, checkin: SCALE5, ritm: SCALE5, bufet: SCALE5, comunicare: SCALE5,
  frecventa: ["lunar", "2-3 luni", "mari"], implicare: ["membru", "afla", "voluntar", "nu"], bcr: ["evaluare", "stand", "nu"],
};
const TEXT = { idee: 600, imbunatatiri: 2000, teme_alt: 200, nume: 120, contact: 160 };
const COLS = ["total", "nps", "panel1", "panel2", "idee", "contacte", "blitz", "oportunitate", "locatie", "checkin", "ritm", "bufet", "comunicare",
  "imbunatatiri", "teme", "teme_alt", "frecventa", "implicare", "bcr", "nume", "contact"];

const clean = (v, max) => (typeof v === "string" ? v : "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const ridOk = (r) => /^[a-f0-9]{24,40}$/.test(r);

async function ensure(env) {
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY AUTOINCREMENT, creat TEXT NOT NULL DEFAULT (datetime('now')), actualizat TEXT, eveniment TEXT NOT NULL, rid TEXT UNIQUE, complet INTEGER NOT NULL DEFAULT 0, " +
    COLS.map((c) => c + " TEXT").join(", ") + ")"
  ).run();
}

function errorPage(msgs) {
  const html = `<!doctype html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Chestionarul nu a fost trimis | JCI Brașov</title>
<style>body{margin:0;background:#130F2D;color:#fff;font:17px/1.5 "Plus Jakarta Sans",system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px}
main{max-width:520px;width:100%;background:#1F4789;border-radius:18px;padding:28px}h1{font-size:24px;margin:0 0 10px}ul{margin:10px 0 22px;padding-left:20px}
a{display:inline-block;background:#0097D7;color:#fff;text-decoration:none;font-weight:700;border-radius:12px;padding:13px 20px}</style></head>
<body><main><h1>Chestionarul nu a fost trimis</h1><p>Corectează următoarele și încearcă din nou:</p><ul>${msgs.map((m) => `<li>${esc(m)}</li>`).join("")}</ul><a href="/feedback">Înapoi la chestionar</a></main></body></html>`;
  return new Response(html, { status: 400, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

// Întoarce { vals, errs } din datele formularului: valorile necunoscute se ignoră, doar nota generală este obligatorie.
export function parse(get, getAll) {
  const vals = {}, errs = [];
  for (const [k, allowed] of Object.entries(FIELDS)) {
    const v = clean(get(k), 20);
    vals[k] = allowed.includes(v) ? v : null;
  }
  for (const [k, max] of Object.entries(TEXT)) vals[k] = clean(get(k), max) || null;
  const teme = [...new Set(getAll("teme").map((x) => clean(x, 20)).filter((x) => TEME.includes(x)))];
  vals.teme = teme.length ? teme.join(",") : null;
  if (!vals.total) errs.push("Alege o notă la prima întrebare: cum ți s-a părut evenimentul, per total.");
  return { vals, errs };
}

export async function handleFeedback(request, env, url, overLimit, ctx) {
  const p = url.pathname;
  if (request.method !== "POST") return new Response("Method Not Allowed", { status: 405, headers: { Allow: "POST" } });
  if (!env.DB) return new Response("Indisponibil", { status: 503 });

  if (p === "/api/feedback/nota") {
    const b = await request.json().catch(() => ({}));
    const rid = clean(b.rid, 40), n = String(b.n || "");
    if (!ridOk(rid) || !SCALE5.includes(n)) return json({ ok: false }, 400);
    if (await overLimit(request, env, "feedback-nota", 20, 60)) return json({ ok: false }, 429);
    await ensure(env);
    // nu atinge un chestionar deja trimis complet
    await env.DB.prepare("INSERT INTO feedback (eveniment, rid, total) VALUES (?,?,?) ON CONFLICT(rid) DO UPDATE SET total=excluded.total, actualizat=datetime('now') WHERE complet=0").bind(EVENT, rid, n).run();
    return json({ ok: true });
  }

  if (p !== "/api/feedback") return null;
  const data = await request.formData().catch(() => null);
  if (!data) return errorPage(["Formularul nu a putut fi citit."]);
  if (clean(data.get("_honey"), 50)) return Response.redirect(new URL(DONE, url).toString(), 303); // robot
  const { vals, errs } = parse((k) => data.get(k), (k) => data.getAll(k));
  if (errs.length) return errorPage(errs);
  if (await overLimit(request, env, "feedback", 6, 15)) return errorPage(["Prea multe trimiteri de pe conexiunea ta. Încearcă din nou mai târziu."]);
  await ensure(env);
  let rid = clean(data.get("rid"), 40);
  if (!ridOk(rid)) rid = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
  // cerere nouă de contactat: prima trimitere completă a unui chestionar cu contact și cu dorința de a deveni membru sau voluntar (nu și la actualizări)
  let wantsContact = false;
  if (vals.contact && ["membru", "afla", "voluntar"].includes(vals.implicare)) {
    const prev = await env.DB.prepare("SELECT complet FROM feedback WHERE rid=?").bind(rid).first().catch(() => null);
    wantsContact = !(prev && prev.complet === 1);
  }
  const args = COLS.map((c) => vals[c]);
  await env.DB.prepare(
    `INSERT INTO feedback (eveniment, rid, complet, ${COLS.join(", ")}) VALUES (?,?,1,${COLS.map(() => "?").join(",")}) ` +
    `ON CONFLICT(rid) DO UPDATE SET complet=1, actualizat=datetime('now'), ${COLS.map((c) => `${c}=excluded.${c}`).join(", ")}`
  ).bind(EVENT, rid, ...args).run();

  // Cine a lăsat un contact ajunge și pe e-mailul echipei, prin coada formularelor (worker/invitatii.js).
  if (vals.contact) {
    const IMPL = { membru: "Da, vrea să devină membru", afla: "Vrea să afle mai multe întâi", voluntar: "Ar vrea să fie voluntar la un eveniment", nu: "Nu acum" };
    const d = { Nume: vals.nume || "", Contact: vals.contact, "Implicare în JCI Brașov": IMPL[vals.implicare] || "", "Nota generală": vals.total, "Ce ar trebui îmbunătățit": vals.imbunatatiri || "" };
    try {
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS formulare (id INTEGER PRIMARY KEY AUTOINCREMENT, creat TEXT NOT NULL DEFAULT (datetime('now')), subiect TEXT, email TEXT, date TEXT, trimis INTEGER NOT NULL DEFAULT 0, dest TEXT, eroare TEXT)").run();
      await env.DB.prepare("INSERT INTO formulare (subiect, email, date) VALUES (?,?,?)").bind("Feedback Beyond the Initiative: cerere de contact", vals.contact, JSON.stringify(d)).run();
    } catch (e) { console.log("feedback contact:", e && e.message); }
  }
  if (wantsContact && ctx && typeof ctx.waitUntil === "function") ctx.waitUntil(notifyNewLead(env));
  return Response.redirect(new URL(DONE, url).toString(), 303);
}
