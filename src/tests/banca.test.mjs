// Banca Dorințelor: înscriere, bilet, donație, intrare și coada de e-mail. Bază SQLite în memorie (node >= 22).
//   node --no-warnings src/tests/banca.test.mjs
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { writeFileSync } from "node:fs";
import { handleBanca, pendingBanca, markBanca, BANCA_BASE } from "../../worker/banca.js";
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
const go = (path, init = {}) => handleBanca(new Request(S + path, { redirect: "manual", ...init }), env, new URL(S + path), null, H);
const post = (path, o, headers = {}) => go(path, { method: "POST", body: new URLSearchParams(o), headers: { "Content-Type": "application/x-www-form-urlencoded", ...headers } });
const exp = String(Date.now() + 3600e3), who = "Ana";
const cookie = "jci_echipa=" + encodeURIComponent(exp + "." + who + "." + createHmac("sha256", "s3cret").update(exp + "." + who).digest("hex"));
const ok = { nume: "Maria Popescu", telefon: "0722 111 222", email: "Maria@Example.com", adulti: "2", copii: "2", varste: "5 și 8 ani", cozonac: "da", plata: "revolut", mesaj: "", acord: "1" };

// câmpuri lipsă
let r = await post("/api/banca", { ...ok, email: "x", acord: "" });
assert.equal(r.status, 400); assert.equal((await r.json()).length, 2);
// capcana pentru roboți nu salvează nimic
r = await post("/api/banca", { ...ok, _honey: "spam" }); assert.equal(r.status, 303);
assert.throws(() => db.prepare("SELECT COUNT(*) n FROM banca_inscrieri").get());
// înscriere validă: 2 adulți x 50 lei, copiii gratuit
r = await post("/api/banca", ok);
assert.equal(r.status, 303);
const loc = r.headers.get("Location"); assert.match(loc, /\/banca\/bilet\/[a-f0-9]{32}\?nou=1$/);
const token = loc.match(/[a-f0-9]{32}/)[0];
let row = db.prepare("SELECT * FROM banca_inscrieri").get();
assert.equal(row.suma, 100); assert.equal(row.email, "maria@example.com"); assert.equal(row.cozonac, 1); assert.equal(row.plata, "revolut");
assert.equal(db.prepare("SELECT COUNT(*) n FROM formulare").get().n, 1);
// biletul: QR, suma, butonul Revolut
r = await go("/banca/bilet/" + token + "?nou=1"); let t = await r.text();
assert.equal(r.status, 200); assert.ok(t.includes("100 lei") && t.includes("revolut.me/iustinmazarache") && t.includes(`/banca/c/${token}`) && t.includes("Maria Popescu"));
assert.ok(t.includes(">ÎNSCRIS<") && t.includes("Nr. 2026-0001"));
writeFileSync("/tmp/banca-bilet.html", t);
assert.equal((await go("/banca/bilet/" + "0".repeat(32))).status, 404);
r = await go(`/banca/bilet/${token}/qr.png`); assert.equal(r.headers.get("Content-Type"), "image/png");
// aceeași adresă a doua oară: nu arată biletul, îl retrimite
db.prepare("UPDATE banca_inscrieri SET email_trimis='2026-12-01 10:00:00'").run();
r = await post("/api/banca", { ...ok, nume: "Altcineva" });
assert.match(r.headers.get("Location"), /inscriere-primita\?s=existent$/);
assert.equal(db.prepare("SELECT COUNT(*) n FROM banca_inscrieri").get().n, 1);
assert.equal(db.prepare("SELECT email_trimis FROM banca_inscrieri").get().email_trimis, null);
// coada de e-mail
let q = await pendingBanca(env, true);
assert.equal(q.length, 1); assert.equal(q[0].id, -(BANCA_BASE + row.id)); assert.ok(q[0].html.includes("cid:rozeta") && q[0].inline.stampila.endsWith("stampila-inscris.png") && q[0].html.includes("cid:qr") && q[0].text.includes("100 lei") && q[0].inline.qr.endsWith("/qr.png"));
writeFileSync("/tmp/banca-email.html", (await pendingBanca(env, false))[0].html);
await markBanca(env, q[0].id, "2026-12-08 12:00:00");
assert.equal((await pendingBanca(env, true)).length, 0);
// scanarea fără sesiune duce la bilet; panoul cere conectare
r = await go("/banca/c/" + token); assert.equal(r.status, 302); assert.ok(r.headers.get("Location").endsWith("/banca/bilet/" + token));
r = await go("/checkin/banca"); assert.equal(r.status, 302); assert.ok(r.headers.get("Location").endsWith("/checkin"));
r = await post("/api/banca/staff", { token, a: "numerar" }); assert.equal(r.status, 302);
assert.equal(db.prepare("SELECT platit_la FROM banca_inscrieri").get().platit_la, null);
// echipa: donație în numerar, intrare, anulări
const C = { Cookie: cookie };
r = await go("/banca/c/" + token, { headers: C }); t = await r.text();
assert.ok(t.includes("BILET VALID") && t.includes("DONAȚIE DE ÎNCASAT") && t.includes("Ridică un cozonac"));
writeFileSync("/tmp/banca-scan.html", t);
r = await post("/api/banca/staff", { token, a: "numerar" }, C); assert.equal(r.status, 303);
row = db.prepare("SELECT * FROM banca_inscrieri").get(); assert.ok(row.platit_la); assert.equal(row.platit_prin, "numerar"); assert.equal(row.platit_de, "Ana");
r = await post("/api/banca/staff", { token, a: "prezent" }, C);
row = db.prepare("SELECT * FROM banca_inscrieri").get(); assert.ok(row.prezent_la); assert.equal(row.prezent_de, "Ana");
t = await (await go("/banca/c/" + token, { headers: C })).text(); assert.ok(t.includes("INTRARE CONFIRMATĂ") && t.includes("DONAȚIE PRIMITĂ (NUMERAR)"));
t = await (await go("/banca/bilet/" + token)).text(); assert.ok(t.includes("DONAȚIE PRIMITĂ") && !t.includes("revolut.me") && t.includes(">DEPUS<"));
writeFileSync("/tmp/banca-bilet-platit.html", t);
r = await go("/checkin/banca", { headers: C }); t = await r.text();
assert.ok(t.includes("Maria Popescu") && t.includes("Donație primită, 100 lei (numerar)"));
writeFileSync("/tmp/banca-panou.html", t);
r = await go("/checkin/banca?csv=1", { headers: C }); assert.match(await r.text(), /"Maria Popescu";"0722 111 222"/);
await post("/api/banca/staff", { token, a: "neplatit" }, C); await post("/api/banca/staff", { token, a: "absent" }, C);
row = db.prepare("SELECT * FROM banca_inscrieri").get(); assert.equal(row.platit_la, null); assert.equal(row.prezent_la, null);
r = await post("/api/banca/staff", { token, a: "altceva" }, C); assert.equal(r.status, 400);
// cerere de pe alt site: refuzată
r = await post("/api/banca/staff", { token, a: "prezent" }, { ...C, Origin: "https://rau.example" }); assert.equal(r.status, 403);
// calendarul și locația
r = await go("/banca/calendar.ics"); t = await r.text();
assert.match(r.headers.get("Content-Type"), /text\/calendar/); assert.ok(t.includes("DTSTART:20261219T120000Z") && t.includes("\r\nEND:VCALENDAR\r\n"));
t = await (await go("/banca/bilet/" + token + "?nou=1")).text();
assert.ok(t.includes("share.google/p5r0pgFc3Oh4AcxTB") && t.includes("dates=20261219T120000Z/20261219T150000Z") && t.includes('data-auto="1"') && t.includes("Sâmbătă, 19 decembrie 2026") && t.includes("De la 14:00"));
assert.ok(!(await (await go("/banca/bilet/" + token)).text()).includes("data-auto"));
q = (await pendingBanca(env, false));
console.log("banca: toate testele au trecut");
