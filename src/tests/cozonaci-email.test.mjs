// E-mailul „Ultima zi de precomenzi la cozonaci”: conținut, dezabonare, imagini, fără puncte de mijloc.
import assert from "node:assert/strict";
import { buildCozonaciEmail, CMAIL_BASE } from "../../worker/cozonaci-email.js";

const tok = "a".repeat(32);
const e = buildCozonaciEmail({ nume: "Ana", token: tok });
assert.equal(e.subject, "Ultima zi de precomenzi la cozonaci");
assert.ok(e.html.includes("Diseară, la 23:59, se închid precomenzile.") && e.html.includes("cozonac simplu 75 lei, babka cu nucă și cacao 90 lei"));
assert.ok(e.html.includes(`https://jci-brasov.com/dezabonare/${tok}`) && e.text.includes(`/dezabonare/${tok}`));
assert.ok(e.html.includes("https://jci-brasov.com/assets/img/cozonaci/email-clip-banca.jpg") && e.html.includes("https://jci-brasov.com/assets/img/logo-jci-brasov-invers.png"));
assert.ok(e.html.includes('href="https://jci-brasov.com/cozonaci"') && e.html.includes('href="https://jci-brasov.com/banca-dorintelor"'));
assert.ok(!(e.html + e.text).includes("\u00b7") && !e.html.includes("${"));
const c = buildCozonaciEmail({}, true);
assert.ok(c.html.includes("cid:logo") && c.html.includes("cid:hero") && c.inline.hero.endsWith("email-clip-banca.jpg") && c.html.includes("mailto:contact@jci-brasov.com?subject=Dezabonare"));
assert.ok(e.html.includes("te invităm și la un vin fiert. Un alt punct de preluare este în Brașov.") && e.html.includes("Azi e ultima zi pentru precomenzi.") && !e.html.includes("bei un vin fiert"));
assert.equal(CMAIL_BASE, 100000000);
console.log("cozonaci-email ok");
