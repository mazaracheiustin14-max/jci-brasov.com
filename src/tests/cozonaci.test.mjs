// Dar din Dar: comanda de cozonaci, confirmarea, panoul echipei. Bază SQLite în memorie (node >= 22).
//   node --no-warnings src/tests/cozonaci.test.mjs
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { writeFileSync } from "node:fs";
import { handleCozonaci, TERMEN } from "../../worker/cozonaci.js";
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE setari (cheie TEXT PRIMARY KEY, valoare TEXT); INSERT INTO setari VALUES ('cookie_secret','s3cret');
CREATE TABLE formulare (id INTEGER PRIMARY KEY, creat TEXT DEFAULT (datetime('now')), subiect TEXT, email TEXT, date TEXT, trimis INTEGER DEFAULT 0);`);
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a),
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
});
const env = { DB: { prepare: (sql) => stmt(sql) } };
const H = { overLimit: async () => false, tooMany: () => new Response("x", { status: 429 }), formErrorPage: (m, en, back, status = 400) => new Response(JSON.stringify([].concat(m)), { status }) };
const S = "https://jci-brasov.com";
const go = (path, init = {}) => handleCozonaci(new Request(S + path, { redirect: "manual", ...init }), env, new URL(S + path), null, H);
const post = (path, o, headers = {}) => go(path, { method: "POST", body: new URLSearchParams(o), headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers } });
const exp = String(TERMEN + 30 * 86400e3), who = "Ana";
const cookie = "jci_echipa=" + encodeURIComponent(exp + "." + who + "." + createHmac("sha256", "s3cret").update(exp + "." + who).digest("hex"));
const ok = { lang: "ro", nume: "Maria Popescu", telefon: "0722 111 222", email: "", simplu: "2", babka: "1", preluare: "zarnesti", plata: "revolut", mesaj: "", acord: "1" };
const realNow = Date.now;
Date.now = () => TERMEN - 86400e3; // cu o zi înainte de termen

// câmpuri lipsă: telefon, cantitate, acord
let r = await post("/api/cozonaci", { ...ok, telefon: "07", simplu: "0", babka: "", acord: "" });
assert.equal(r.status, 400); assert.equal((await r.json()).length, 3);
r = await post("/api/cozonaci", { ...ok, simplu: "21" }); assert.equal(r.status, 400);
r = await post("/api/cozonaci", { ...ok, babka: "-1" }); assert.equal(r.status, 400);
// capcana pentru roboți și cererile din alt site nu salvează nimic
r = await post("/api/cozonaci", { ...ok, _honey: "spam" }); assert.equal(r.status, 303);
r = await post("/api/cozonaci", ok, { Origin: "https://alt-site.example" }); assert.equal(r.status, 403);
assert.throws(() => db.prepare("SELECT COUNT(*) n FROM cozonaci_comenzi").get());
// comandă validă: 2 x 75 + 1 x 90 = 240 lei
r = await post("/api/cozonaci", ok);
assert.equal(r.status, 303);
const loc = r.headers.get("Location"); assert.match(loc, /\/cozonaci\/comanda\/[a-f0-9]{32}\?nou=1$/);
const token = loc.match(/[a-f0-9]{32}/)[0];
let row = db.prepare("SELECT * FROM cozonaci_comenzi").get();
assert.equal(row.suma, 240); assert.equal(row.simplu, 2); assert.equal(row.babka, 1); assert.equal(row.preluare, "zarnesti"); assert.equal(row.plata, "revolut");
assert.equal(db.prepare("SELECT COUNT(*) n FROM formulare").get().n, 1);
// confirmarea: totalul, butonul Revolut, preluarea
r = await go("/cozonaci/comanda/" + token + "?nou=1"); let t = await r.text();
assert.equal(r.status, 200);
assert.ok(t.includes("240 lei") && t.includes("revolut.me/iustinmazarache") && t.includes("Maria Popescu") && t.includes("DD-0001") && t.includes("Zărnești, sâmbătă, 19 decembrie"));
assert.ok(t.includes("2 x Cozonac simplu") && t.includes("1 x Babka") && !t.includes("·"));
writeFileSync("/tmp/cozonaci-comanda.html", t);
assert.equal((await go("/cozonaci/comanda/" + "0".repeat(32))).status, 404);
// a doua comandă, în engleză, numerar, Brașov
r = await post("/api/cozonaci", { ...ok, lang: "en", nume: "John Smith", email: "John@Example.com", simplu: "0", babka: "3", preluare: "brasov", plata: "numerar" });
const tok2 = r.headers.get("Location").match(/[a-f0-9]{32}/)[0];
t = await (await go("/cozonaci/comanda/" + tok2)).text();
assert.ok(t.includes("270 RON") && t.includes("Strada Graurului nr. 11") && t.includes("maps.app.goo.gl") && t.includes("cash on collection"));
// panoul: doar pentru echipă
r = await go("/checkin/cozonaci"); assert.equal(r.status, 302);
r = await go("/checkin/cozonaci", { headers: { Cookie: cookie } }); t = await r.text();
assert.equal(r.status, 200); assert.ok(t.includes("Maria Popescu") && t.includes("John Smith") && t.includes("510 lei"));
writeFileSync("/tmp/cozonaci-panou.html", t);
r = await go("/checkin/cozonaci?loc=brasov", { headers: { Cookie: cookie } }); t = await r.text();
assert.ok(!t.includes("Maria Popescu") && t.includes("John Smith"));
// acțiunile echipei
const staff = (a, tk = token, h = { Cookie: cookie }) => post("/api/cozonaci/staff", { token: tk, a }, h);
assert.equal((await staff("revolut", token, {})).status, 302);
assert.equal((await staff("altceva")).status, 400);
assert.equal((await staff("revolut")).status, 303);
row = db.prepare("SELECT * FROM cozonaci_comenzi WHERE token=?").get(token);
assert.ok(row.platit_la); assert.equal(row.platit_prin, "revolut"); assert.equal(row.platit_de, "Ana");
t = await (await go("/cozonaci/comanda/" + token)).text(); assert.ok(t.includes("PLATĂ PRIMITĂ") && !t.includes("revolut.me"));
await staff("predat"); assert.ok(db.prepare("SELECT predat_la FROM cozonaci_comenzi WHERE token=?").get(token).predat_la);
await staff("anulat", tok2);
assert.equal((await go("/cozonaci/comanda/" + tok2)).status, 404);
t = await (await go("/checkin/cozonaci", { headers: { Cookie: cookie } })).text();
assert.ok(t.includes("Anulată") && t.includes("Reactivează comanda"));
// export CSV
r = await go("/checkin/cozonaci?csv=1", { headers: { Cookie: cookie } }); t = await r.text();
assert.match(r.headers.get("Content-Type"), /text\/csv/); assert.ok(t.includes('"Maria Popescu"') && t.split("\r\n").length === 3);
// după termen nu se mai primesc comenzi
Date.now = () => TERMEN + 1000;
r = await post("/api/cozonaci", ok); assert.equal(r.status, 410);
Date.now = realNow;
// bara publică: bucăți de pe site (fără anulate) plus cele trecute de echipă din afara site-ului
{
  const site = db.prepare("SELECT COALESCE(SUM(simplu + babka),0) n FROM cozonaci_comenzi WHERE anulat_la IS NULL").get().n;
  let rr = await go("/api/cozonaci/stats"); let j = await rr.json();
  assert.equal(j.tinta, 200); assert.equal(j.comandati, site);
  rr = await post("/api/cozonaci/staff", { a: "offline", n: "6" }); assert.equal(rr.status, 302); // fără sesiune: la conectare
  assert.equal((await (await go("/api/cozonaci/stats")).json()).comandati, site);
  rr = await post("/api/cozonaci/staff", { a: "offline", n: "6" }, { Cookie: cookie }); assert.equal(rr.status, 303);
  assert.equal((await (await go("/api/cozonaci/stats")).json()).comandati, site + 6);
  rr = await post("/api/cozonaci/staff", { a: "offline", n: "9" }, { Cookie: cookie });
  assert.equal((await (await go("/api/cozonaci/stats")).json()).comandati, site + 9);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM setari WHERE cheie='cozonaci_offline'").get().n, 1);
  rr = await post("/api/cozonaci/staff", { a: "offline", n: "-3" }, { Cookie: cookie }); assert.equal(rr.status, 400);
  const pt = await (await go("/checkin/cozonaci", { headers: { Cookie: cookie } })).text();
  assert.ok(pt.includes(`BARA DE PE SITE: ${site + 9} DIN 200 COZONACI`));
}
console.log("cozonaci: toate verificările au trecut");
