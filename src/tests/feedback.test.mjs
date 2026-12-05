// Chestionarul de feedback: test cu bază SQLite în memorie (node >= 22).
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { handleFeedback } from "../../worker/feedback.js";
const db = new DatabaseSync(":memory:");
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a),
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
});
const env = { DB: { prepare: (sql) => stmt(sql) } };
const noLimit = async () => false;
const U = "https://jci-brasov.com";
const rid = "ab".repeat(16);
const post = (path, body, json) => handleFeedback(new Request(U + path, { method: "POST", body: json ? JSON.stringify(body) : new URLSearchParams(body), headers: json ? { "Content-Type": "application/json" } : {} }), env, new URL(U + path), noLimit);

// nota din e-mail se salvează imediat
let r = await post("/api/feedback/nota", { rid, n: "4" }, true);
assert.equal(r.status, 200);
let row = db.prepare("SELECT * FROM feedback").get();
assert.equal(row.total, "4"); assert.equal(row.complet, 0);
// notă invalidă sau rid invalid
assert.equal((await post("/api/feedback/nota", { rid, n: "9" }, true)).status, 400);
assert.equal((await post("/api/feedback/nota", { rid: "x", n: "3" }, true)).status, 400);
// fără nota generală: eroare, nimic salvat complet
r = await post("/api/feedback", [["rid", rid], ["nps", "9"]]);
assert.equal(r.status, 400); assert.match(await r.text(), /Alege o notă/);
// formular complet: același rând, valorile necunoscute se ignoră
r = await post("/api/feedback", [["rid", rid], ["total", "5"], ["nps", "10"], ["panel1", "absent"], ["panel2", "7"], ["teme", "tehnologie"], ["teme", "finante"], ["teme", "hack"],
  ["contacte", "3-5"], ["locatie", "5"], ["idee", "  Okur  "], ["nume", "Ana Pop"], ["contact", "ana@x.ro"], ["implicare", "membru"]]);
assert.equal(r.status, 303); assert.equal(r.headers.get("Location"), U + "/feedback-multumim");
assert.equal(db.prepare("SELECT COUNT(*) n FROM feedback").get().n, 1);
row = db.prepare("SELECT * FROM feedback").get();
assert.equal(row.complet, 1); assert.equal(row.total, "5"); assert.equal(row.nps, "10"); assert.equal(row.panel1, "absent"); assert.equal(row.panel2, null);
assert.equal(row.teme, "tehnologie,finante"); assert.equal(row.idee, "Okur"); assert.equal(row.contacte, "3-5");
// contactul ajunge în coada de e-mailuri a echipei
const f = db.prepare("SELECT * FROM formulare").get();
assert.equal(f.email, "ana@x.ro"); assert.equal(f.trimis, 0); assert.match(f.date, /vrea să devină membru/);
// o notă sosită după trimitere nu strică răspunsul complet
await post("/api/feedback/nota", { rid, n: "1" }, true);
assert.equal(db.prepare("SELECT total FROM feedback").get().total, "5");
// fără rid (JavaScript oprit): rând nou; robot (honeypot): nimic salvat
r = await post("/api/feedback", [["total", "3"]]); assert.equal(r.status, 303);
r = await post("/api/feedback", [["total", "3"], ["_honey", "x"]]); assert.equal(r.status, 303);
assert.equal(db.prepare("SELECT COUNT(*) n FROM feedback").get().n, 2);
assert.equal(db.prepare("SELECT COUNT(*) n FROM formulare").get().n, 1);
console.log("feedback: ok");
