// E-mailul de mulțumire: coada pentru Gmail și dezabonarea. Bază SQLite în memorie (node >= 22).
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { handleInvitatii } from "../../worker/invitatii.js";
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE inscrieri (id INTEGER PRIMARY KEY, eveniment TEXT, token TEXT, nume TEXT, email TEXT, limba TEXT, status TEXT, sursa TEXT, prezent_la TEXT, invitatie_trimisa TEXT);
CREATE TABLE setari (cheie TEXT PRIMARY KEY, valoare TEXT);
CREATE TABLE vip (email TEXT);
INSERT INTO setari VALUES ('invit_key','k'),('invit_mod','live'),('invit_test','test@x.ro');`);
const T = (c) => c.repeat(32);
const ins = db.prepare("INSERT INTO inscrieri (eveniment,token,nume,email,status,prezent_la,invitatie_trimisa) VALUES ('beyond-2026',?,?,?,?,?,'2026-11-20')");
ins.run(T("a"), "ANA POPESCU", "ana@x.ro", "confirmat", "2026-11-26 15:10:00");   // prezentă
ins.run(T("b"), "Dan Absent", "dan@x.ro", "confirmat", null);                       // înscris, nu a venit
ins.run(T("c"), "Fara Email", "manual-x@invitatie.jci-brasov.com", "confirmat", "2026-11-26 15:12:00");
ins.run(T("d"), "Test Intern", "test@x.ro", "test", null);
ins.run(T("e"), "Eva Ionescu", "eva@x.ro", "confirmat", "2026-11-26 15:20:00");
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a),
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
});
const env = { DB: { prepare: (sql) => stmt(sql) } };
const U = "https://jci-brasov.com";
const req = (path, init) => { const u = new URL(U + path); return handleInvitatii(new Request(u, init), env, u); };
const list = async () => (await req("/api/invitatii/de-trimis?v=2&key=k")).json();
const done = (id) => req("/api/invitatii/trimis?key=k", { method: "POST", body: JSON.stringify({ id, ok: true }) });

// oprit implicit
let d = await list(); assert.equal(d.items.length, 0);
// test: doar adresa de test
db.prepare("INSERT INTO setari VALUES ('multumire_mod','test')").run();
d = await list(); assert.equal(d.mod, "multumire-test"); assert.deepEqual(d.items.map((x) => x.email), ["test@x.ro"]);
assert.match(d.items[0].html, /feedback\?n=5/); assert.match(d.items[0].html, /cid:parteneri/); assert.ok(d.items[0].inline.corama);
assert.match(d.items[0].html, new RegExp("/dezabonare/" + T("d")));
await done(d.items[0].id);
assert.ok(db.prepare("SELECT multumire_trimisa m FROM inscrieri WHERE email='test@x.ro'").get().m);
assert.equal((await list()).items.length, 0);
// dezabonare: GET nu schimbă nimic, POST dezabonează
let r = await req("/dezabonare/" + T("e")); assert.match(await r.text(), /dezabonează-mă/);
assert.equal(db.prepare("SELECT dezabonat z FROM inscrieri WHERE email='eva@x.ro'").get().z, null);
r = await req("/dezabonare/" + T("e"), { method: "POST" }); assert.match(await r.text(), /Te-am dezabonat/);
assert.match(await (await req("/dezabonare/" + T("f"))).text(), /Link nevalid/);
// live: doar cei prezenți, cu adresă reală, nedezabonați
db.prepare("UPDATE setari SET valoare='live' WHERE cheie='multumire_mod'").run();
d = await list(); assert.equal(d.mod, "multumire-live"); assert.deepEqual(d.items.map((x) => x.email), ["ana@x.ro"]);
assert.match(d.items[0].html, /Dragă Ana Popescu,/);
await done(d.items[0].id);
assert.equal((await list()).items.length, 0);
assert.equal(db.prepare("SELECT COUNT(*) n FROM inscrieri WHERE multumire_trimisa IS NOT NULL").get().n, 2);
console.log("multumire: ok");
