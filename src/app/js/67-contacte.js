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
  if (S.ctEdit) return vCampEdit();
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
  h += ctCampHtml();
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

/* ---- Campanii de e-mail (server: POST /api/app/campaigns, worker/campanii.js) ----
   Etapa 1: ciornă scrisă de asistent, corectare, salvare, e-mail de test pe adresa celui care scrie.
   Scrie doar Vicepreședintele Marketing; președintele filialei doar citește. Dreptul e verificat pe server. */
var CT_FIELDS = { ce_brief: "brief", ce_sub: "subiect", ce_corp: "corp", ce_bt: "butonText", ce_bu: "butonUrl", ce_cer: "cerere", ce_html: "html" };
function canCamp() {
  return isMarketingVp();
}
async function ctCampLoad(force) {
  if (!S.server || S._cpBusy) return;
  if (!force && S.cpAt && Date.now() - S.cpAt < 60000) return;
  S._cpBusy = true;
  S.cpAt = Date.now();
  try {
    var r = await svPost("/api/app/campaigns", { op: "list" });
    if (r.status === 401) {
      location.reload();
      return;
    }
    S.camp = r.status === 200 && r.body && !r.body.error ? r.body : { err: true };
  } catch (e) {
    S.camp = { err: true };
  }
  S._cpBusy = false;
  schedule();
}
function ctArea(id, label, val, max, ro) {
  return (
    '<div class="field"><label for="' +
    id +
    '">' +
    esc(label) +
    '</label><textarea id="' +
    id +
    '" name="' +
    id +
    '" maxlength="' +
    max +
    '"' +
    (ro ? " readonly" : "") +
    ">" +
    esc(val || "") +
    "</textarea></div>"
  );
}
function ctCampHtml() {
  var h = uiSection("Campanii de e-mail");
  if (!S.server) return h + '<div class="notice">Campaniile funcționează doar în aplicația reală, nu în modul demonstrativ.</div>';
  ctCampLoad(false);
  var c = S.camp;
  if (!c) return h + '<div class="skel"></div>';
  if (c.err) return h + '<div class="notice">Nu am putut încărca campaniile. Verifică conexiunea la internet și redeschide fila.</div>';
  if (c.write) h += '<div class="acts" style="margin-top:0"><button class="btn" data-act="ctnew">Campanie nouă</button></div>';
  if (!c.items.length)
    return h + '<div class="notice">' + (c.write ? "Nu există încă nicio campanie. Începe cu „Campanie nouă”." : "Nu există încă nicio campanie.") + "</div>";
  c.items.forEach(function (x) {
    h += row({
      act: "ctopen",
      id: String(x.id),
      title: x.subiect || "Fără subiect",
      meta: "Ciornă | " + esc(dro(String(x.actualizat).slice(0, 10))) + (x.testLa ? " | test trimis" : ""),
    });
  });
  return h;
}
function ctSync() {
  var e = S.ctEdit;
  if (!e) return;
  Object.keys(CT_FIELDS).forEach(function (id) {
    var el = document.getElementById(id);
    if (el) e[CT_FIELDS[id]] = el.value;
  });
}
document.addEventListener("input", function (ev) {
  var t = ev.target;
  if (S.ctEdit && t && CT_FIELDS[t.id]) S.ctEdit[CT_FIELDS[t.id]] = t.value;
});
/* Previzualizarea: e-mailul salvat, într-un cadru cu derulare, cu indicațiile pentru asistent chiar dedesubt. */
function vCampPrev() {
  var e = S.ctEdit,
    w = !!(S.camp && S.camp.write),
    ai = !!(S.camp && S.camp.ai),
    dis = e.busy ? " disabled" : "";
  var h = '<div class="page-head"><h1>Cum arată e-mailul</h1></div>';
  h +=
    '<div class="acts" style="margin-top:0"><button class="btn sm sec" data-act="ctedit">Înapoi la editare</button><button class="btn sm sec" data-act="ctbig">' +
    (e.big ? "Micșorează" : "Mărește") +
    "</button></div>";
  if (e.busy) h += '<div class="notice info">' + esc(e.busy) + "</div>";
  if (e.msg) h += '<div class="notice">' + esc(e.msg) + "</div>";
  h += uiKV([["Subiect", e.subiect || "Fără subiect"]]);
  h += uiMailPrev("/api/app/campaigns/preview?id=" + encodeURIComponent(e.id) + "&v=" + e.pv, e.big);
  if (!w) return h;
  if (ai) {
    h += uiSection("Ce nu îți place");
    h += ctArea("ce_cer", "Spune-i asistentului ce să schimbe", e.cerere, 1000);
    h += '<div class="acts"><button class="btn" data-act="ctfix"' + dis + ">Rescrie cu modificările</button></div>";
  }
  h += '<div class="acts"><button class="btn sec" data-act="cttest"' + dis + ">Trimite test pe adresa mea</button></div>";
  return h;
}
function vCampEdit() {
  if (S.ctEdit.view === "prev" && S.ctEdit.id) return vCampPrev();
  var e = S.ctEdit,
    w = !!(S.camp && S.camp.write),
    ai = !!(S.camp && S.camp.ai),
    ro = w ? "" : "readonly",
    dis = e.busy ? " disabled" : "";
  var h = '<div class="page-head"><h1>' + (e.id ? "Campanie" : "Campanie nouă") + "</h1></div>";
  h +=
    '<div class="acts" style="margin-top:0"><button class="btn sm sec" data-act="ctback">Înapoi la contacte</button>' +
    (e.id && !w ? '<button class="btn sm" data-act="ctprev">Vezi cum arată</button>' : "") +
    "</div>";
  if (e.busy) h += '<div class="notice info">' + esc(e.busy) + "</div>";
  if (e.msg) h += '<div class="notice">' + esc(e.msg) + "</div>";
  if (w) {
    h += uiSection("1. Indicații pentru asistent");
    h += ctArea("ce_brief", "Ce anunți, pentru cine și ce vrei să facă cititorul, cu linkurile pentru butoane. Poți lipi aici și un e-mail gata făcut, în cod HTML.", e.brief, 30000);
    h += '<div class="acts"><button class="btn" data-act="ctgen"' + dis + ">" + (ai ? "Scrie ciorna" : "Folosește codul lipit") + "</button></div>";
    if (!ai) h += '<div class="notice">Asistentul nu este configurat încă. Până atunci, lipește un cod HTML gata făcut sau scrie textul de mână mai jos.</div>';
  }
  h += uiSection(w ? "2. Textul e-mailului" : "Textul e-mailului");
  h += inp("ce_sub", "Subiect", e.subiect, "text", "ce_sub", 'maxlength="150" ' + ro);
  if (e.html) {
    h +=
      '<div class="notice info">E-mailul este scris complet, cu titlu, imagini și butoane, și pleacă exact așa. Linkul de dezabonare îl adaugă sistemul.</div>';
    if (w) h += '<div class="acts" style="margin-top:0"><button class="btn" data-act="ctprev"' + dis + ">Vezi cum arată</button></div>";
    h += ctArea("ce_html", "Codul e-mailului (se poate corecta direct aici)", e.html, 30000, !w);
    if (w) h += '<div class="acts"><button class="btn sm sec" data-act="ctnohtml"' + dis + ">Renunț la acest cod și scriu text simplu</button></div>";
  } else {
    h += ctArea("ce_corp", "Text (fără salut și fără semnătură, le adaugă șablonul)", e.corp, 6000, !w);
    h += inp("ce_bt", "Textul butonului (opțional)", e.butonText, "text", "ce_bt", 'maxlength="40" ' + ro);
    h += inp("ce_bu", "Linkul butonului (opțional, începe cu https://)", e.butonUrl, "url", "ce_bu", 'maxlength="300" ' + ro);
    if (w) h += '<div class="acts"><button class="btn" data-act="ctprev"' + dis + ">Vezi cum arată</button></div>";
  }
  if (!w) return h;
  if (ai) {
    h += uiSection("3. Ce nu îți place");
    h += ctArea("ce_cer", "Spune-i asistentului ce să schimbe", e.cerere, 1000);
    h += '<div class="acts"><button class="btn sec" data-act="ctfix"' + dis + ">Rescrie cu modificările</button></div>";
  }
  h += uiSection((ai ? "4" : "3") + ". Salvare și test");
  h +=
    '<div class="acts" style="margin-top:0"><button class="btn" data-act="ctsave"' +
    dis +
    '>Salvează</button><button class="btn sec" data-act="cttest"' +
    dis +
    ">Trimite test pe adresa mea</button></div>";
  h +=
    '<div class="notice info">Testul ajunge doar la tine, în câteva minute, din contul de e-mail al JCI Brașov. Alegerea destinatarilor pe trepte și trimiterea către contacte se adaugă în etapa următoare.</div>';
  return h;
}
async function ctPost(body, busy) {
  var e = S.ctEdit;
  e.busy = busy;
  e.msg = "";
  render();
  var r;
  try {
    r = await svPost("/api/app/campaigns", body);
  } catch (x) {
    r = { status: 0, body: null };
  }
  if (S.ctEdit !== e) return null;
  e.busy = "";
  if (r.status === 401) {
    location.reload();
    return null;
  }
  if (r.status !== 200 || !r.body || r.body.error) {
    e.msg = (r.body && r.body.error) || "Serverul nu a răspuns. Verifică conexiunea la internet și încearcă din nou.";
    render();
    return null;
  }
  return r.body;
}
async function ctSave() {
  var e = S.ctEdit;
  var r = await ctPost(
    { op: "save", id: e.id || 0, brief: e.brief, subiect: e.subiect, corp: e.html ? "" : e.corp, butonText: e.html ? "" : e.butonText, butonUrl: e.html ? "" : e.butonUrl, html: e.html || "" },
    "Se salvează"
  );
  if (!r) return false;
  e.id = r.id;
  ctCampLoad(true);
  return true;
}
async function ctAct(act, id) {
  if (act === "ctnew" || act === "ctopen") {
    var src =
      act === "ctopen" && S.camp && S.camp.items
        ? S.camp.items.filter(function (x) {
            return String(x.id) === String(id);
          })[0]
        : null;
    S.ctEdit = {
      id: src ? src.id : 0,
      brief: src ? src.brief : "",
      subiect: src ? src.subiect : "",
      corp: src ? src.corp : "",
      butonText: src ? src.butonText : "",
      butonUrl: src ? src.butonUrl : "",
      html: src ? src.html || "" : "",
      cerere: "",
      busy: "",
      msg: "",
    };
    render();
    window.scrollTo(0, 0);
    return;
  }
  var e = S.ctEdit;
  if (!e) return;
  if (act === "ctback") {
    S.ctEdit = null;
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (e.busy) return;
  ctSync();
  if (act === "ctedit") {
    e.view = "";
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (act === "ctbig") {
    e.big = !e.big;
    render();
    return;
  }
  if (act === "ctprev") {
    if (S.camp && S.camp.write && !(await ctSave())) return;
    if (!e.id) return;
    e.view = "prev";
    e.pv = Date.now();
    e.msg = "";
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (act === "ctnohtml") {
    e.html = "";
    render();
    return;
  }
  if (act === "ctgen" || act === "ctfix") {
    var fix = act === "ctfix";
    var r = await ctPost(
      { op: "draft", brief: e.brief, subiect: fix ? e.subiect : "", corp: fix ? e.corp : "", html: fix ? e.html : "", cerere: fix ? e.cerere : "" },
      "Asistentul construiește e-mailul. Poate dura până la un minut."
    );
    if (!r) return;
    if (r.subiect) e.subiect = r.subiect;
    if (r.html) {
      e.html = r.html;
      e.corp = "";
      e.butonText = "";
      e.butonUrl = "";
      if (r.lipit) e.brief = "";
    } else e.corp = r.corp;
    if (fix) e.cerere = "";
    if (e.view === "prev") {
      if (!(await ctSave())) return;
      e.pv = Date.now();
    }
    render();
    toast(r.lipit ? "Cod preluat" : fix ? "E-mail rescris" : "Ciornă scrisă");
    return;
  }
  if (act === "ctsave") {
    if (await ctSave()) {
      render();
      toast("Campanie salvată");
    }
    return;
  }
  if (act === "cttest") {
    if (!(await ctSave())) return;
    var t = await ctPost({ op: "test", id: e.id }, "Se pregătește testul");
    if (!t) return;
    e.msg = "Testul a fost pus în coadă pentru " + t.to + ". Ajunge în câteva minute.";
    render();
    toast("Test trimis");
  }
}
