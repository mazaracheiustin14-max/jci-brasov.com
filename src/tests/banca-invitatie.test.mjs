// Invitația la Banca Dorințelor: conținut, dezabonare, imagini, fără puncte de mijloc.
import assert from "node:assert/strict";
import { buildBancaInvitatie, BINV_BASE } from "../../worker/banca-invitatie.js";

const tok = "a".repeat(32);
const e = buildBancaInvitatie({ nume: "Ana", token: tok });
assert.equal(e.subject, "Moș Crăciun și-a deschis sucursală la Zărnești \u{1F385}");
assert.ok(e.html.includes("Ne vedem la bancă,") && e.html.includes("Rezervați-vă locul la ghișeu") && e.html.includes("vin fiert și cozonac.&nbsp;") && !e.html.includes("Câte Crăciunuri"));
assert.ok(e.html.includes(`https://jci-brasov.com/dezabonare/${tok}`) && e.text.includes(`/dezabonare/${tok}`));
assert.ok(e.html.includes("Sucursala BCR, Zărnești") && !/fost(a|ei) b[aă]nc/i.test(e.html + e.text));
assert.ok(e.html.includes("https://jci-brasov.com/assets/img/banca/email-banca-dorintelor-cec.jpg?v=2"));
assert.ok(e.html.includes("utm_content=cta#inscriere") && e.text.includes("#inscriere"));
assert.ok(!/[·{}]|\$\{|undefined/.test(e.html.replace(/<style>[\s\S]*?<\/style>/, "")) && !/·|undefined/.test(e.text));
assert.ok(e.html.includes("19 decembrie") && e.html.includes("16 decembrie") && e.html.includes("50 de lei"));
const c = buildBancaInvitatie({}, true);
assert.ok(c.html.includes('src="cid:logo"') && c.html.includes('src="cid:hero"') && c.inline.hero.endsWith("email-banca-dorintelor-cec.jpg"));
assert.ok(c.html.includes("mailto:contact@jci-brasov.com?subject=Dezabonare"));
assert.ok(BINV_BASE < 500000000 && BINV_BASE > 100000000);
const w = buildBancaInvitatie({}, false, true);
assert.ok(!/ezabonare|Primiți acest email|undefined/.test(w.html) && w.html.includes("og:image") && w.html.includes("utm_source=whatsapp&amp;utm_medium=comunitate") && !w.html.includes("utm_source=newsletter"));
assert.ok(e.html.includes("utm_source=newsletter") && !e.html.includes("og:image"));
console.log("banca-invitatie: ok");
