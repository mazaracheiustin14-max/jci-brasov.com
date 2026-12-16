/* Contacte: situația persoanelor din afara aplicației, pe trepte (server: POST /api/app/contacts). Doar totaluri, fără nume și fără date de contact.
   O văd președintele filialei și titularul funcției „Vicepreședinte Marketing” (rol board cu acest titlu; aceeași regulă ca în worker/app.js). */
function isMarketingVp() {
  var r = myRole();
  return r.role === "board" && !!r.branch && rcSlug(r.title) === "vicepresedinte-marketing";
}
function canContacts() {
  var r = myRole();
  return !!r.branch && (r.role === "president" || isMarketingVp());
}
/* Cifre fictive pentru modul demonstrativ. */
var CT_DEMO = {
  tiers: { hot: 4, warm: 2, att: 30, clk: 6, cold: 18 },
  base: { consent: 40, unsub: 1, noreg: 5, noemail: 7 },
  mails: { invit: 60, conf: 15, remind: 45, thanks: 30, fbStart: 10, fbDone: 8, banca: 40, bancaReg: 2 },
  events: { reg: 60, pres: 34, vip: 2, coz: 4, cozPaid: 2, banca: 2, bancaPaid: 1 },
};
async function ctLoad(force) {
  if (!S.server || S._ctBusy) return;
  if (!force && S.ctAt && Date.now() - S.ctAt < 60000) return;
  S._ctBusy = true;
  S.ctAt = Date.now();
  try {
    var r = await svPost("/api/app/contacts", {});
    if (r.status === 401) {
      location.reload();
      return;
    }
    S.contacts = r.status === 200 && r.body && !r.body.error ? r.body : { err: true };
  } catch (e) {
    S.contacts = { err: true };
  }
  S._ctBusy = false;
  schedule();
}
function ctTier(title, n, total, text, stripe) {
  var pct = total ? Math.round((n * 1000) / total) / 10 : 0;
  return row({
    title: title,
    meta: esc(text) + uiBar(pct),
    right: "<b>" + esc(String(n)) + "</b>",
    stripe: stripe,
  });
}
function ctLine(title, text, right) {
  return row({ title: title, meta: esc(text), right: right ? "<b>" + esc(String(right)) + "</b>" : "" });
}
function vContacts() {
  var h = '<div class="page-head"><h1>Contacte</h1></div>';
  if (!canContacts())
    return h + emptyBox("Acces restricționat", "Situația contactelor este pentru Vicepreședintele Marketing și pentru președinte.", "", "");
  var d;
  if (S.server) {
    ctLoad(false);
    d = S.contacts;
    if (!d) return h + '<div class="skel" style="margin-top:16px"></div><div class="skel"></div><div class="skel"></div>';
    if (d.err) return h + emptyBox("Nu am putut încărca cifrele", "Verifică conexiunea la internet și încearcă din nou.", "Reîncarcă", "ctreload");
    if (d.empty) return h + emptyBox("Încă nu există date", "Situația contactelor există deocamdată doar pentru filiala Brașov.", "", "");
  } else d = CT_DEMO;
  var t = d.tiers,
    b = d.base,
    m = d.mails,
    e = d.events;
  var mild = t.att + t.clk,
    total = t.hot + t.warm + mild + t.cold;
  h +=
    '<div class="notice info">' +
    (S.server ? "" : "Cifre fictive, pentru modul demonstrativ. ") +
    "Ecranul arată doar totaluri, fără nume și fără date de contact. Îl văd Vicepreședintele Marketing și președintele filialei.</div>";
  h += uiSection("Trepte", uiTag(total + " persoane", "brand"));
  h += ctTier("Fierbinte", t.hot, total, "Au plătit: bilet VIP sau comandă achitată", "good");
  h += ctTier("Cald", t.warm, total, "Au comandat, fără plată încă", "warn");
  h += ctTier("Călduț", mild, total, t.att + " au participat la eveniment, " + t.clk + " au confirmat primirea invitației", "");
  h += ctTier("Rece", t.cold, total, "Înscriși, absenți, fără nicio reacție", "");
  h += uiSection("Baza de contacte");
  h += uiStats([
    { l: "Cu acord de comunicare", n: String(b.consent) },
    { l: "Sunați, neînscriși", n: String(b.noreg) },
    { l: "Fără e-mail", n: String(b.noemail) },
    { l: "Dezabonați", n: String(b.unsub) },
  ]);
  h += uiSection("E-mailuri trimise");
  h += ctLine("Invitație la eveniment", m.conf + " au confirmat primirea prin buton", m.invit);
  h += ctLine("Reamintire", "Fără rezultat măsurat", m.remind);
  h += ctLine("Mulțumire cu chestionar", m.fbStart + " chestionare începute, " + m.fbDone + " terminate", m.thanks);
  h += ctLine("Invitație Banca Dorințelor", m.bancaReg + " înscrieri", m.banca);
  h +=
    '<div class="notice">Deschiderile și apăsările nu au fost măsurate la e-mailurile de până acum. Se vor măsura de la prima campanie cu linkuri personale.</div>';
  h += uiSection("Evenimente");
  h += ctLine("Beyond the Initiative", e.pres + " prezenți, " + e.vip + " bilete VIP plătite", e.reg);
  h += ctLine("Dar din Dar, cozonaci", e.cozPaid + " comenzi plătite", e.coz);
  h += ctLine("Banca Dorințelor", e.bancaPaid + " plătite", e.banca);
  return h;
}
