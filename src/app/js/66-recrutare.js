/* Recrutare: două chestionare de apel (membri, voluntari), completate la telefon de Vicepreședintele Proiecte al filialei
   (președintele filialei le vede și le poate edita). O persoană sunată = o fișă, în branches/<filiala>/recruit.
   Fișele conțin date personale: drepturile le verifică serverul (worker/app.js, recruitOf). Aici doar se ascunde ce nu e permis.
   Formularul e un ecran, nu o foaie: se compune din câmpurile setului de componente (inp, uiSection, uiTag, notice, opt).
   Ce se scrie se păstrează automat pe telefon (localStorage) până la salvare, ca o reîncărcare sau o schimbare de filă să nu piardă apelul. */
function rcPath() {
  return "branches/" + myBranchName() + "/recruit";
}
function rcSlug(s) {
  return norm(s)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
/* Vicepreședintele Proiecte nu are rol propriu: e funcția de conducere (board) cu acest titlu. Aceeași regulă ca în worker/app.js. */
function isProjectsVp() {
  var r = myRole();
  return r.role === "board" && !!r.branch && rcSlug(r.title) === "vicepresedinte-proiecte";
}
function canRecruit() {
  var r = myRole();
  return !!r.branch && (r.role === "president" || isProjectsVp());
}

/* ---- chestionarele ---- */
/* Întrebare: k = cheia în fișă, n = numărul, q = textul citit persoanei, t = text | tel | email | num | date | area | one | many,
   opts = [[id, etichetă]], det = cheia câmpului de detalii (Da / Nu, cu detalii), max = lungimea maximă, req = obligatoriu.
   Grupuri: caller = pentru apelant, nu se citește cu voce tare; talk = se ascunde dacă persoana nu a vorbit. */
var RC_ANS = [
  ["da", "Da"],
  ["nu_a_raspuns", "Nu a răspuns"],
  ["revenim", "A cerut să revenim"],
  ["gresit", "Număr greșit"],
];
var RC_YN = [
  ["da", "Da"],
  ["nu", "Nu"],
];
function rcHead(src) {
  return [
    { k: "name", n: 1, q: "Numele și prenumele persoanei", t: "text", max: 100, req: true },
    { k: "phone", n: 2, q: "Telefon", t: "tel", max: 30 },
    { k: "email", n: 3, q: "E-mail", t: "email", max: 120 },
    { k: "source", n: 4, q: "Sursa contactului", t: "one", opts: src },
    { k: "answered", n: 5, q: "Ați reușit să vorbiți?", t: "one", opts: RC_ANS, req: true },
  ];
}
var RC_FORMS = {
  membri: {
    title: "Recrutare membri",
    ageNote: function (a) {
      return a < 18 || a > 40 ? "Calitatea de membru JCI se adresează persoanelor între 18 și 40 de ani" : "";
    },
    groups: [
      {
        head: "Date apel",
        caller: true,
        qs: rcHead([
          ["site", "Site"],
          ["formular", "Formular de aderare"],
          ["whatsapp", "WhatsApp"],
          ["eveniment", "Eveniment JCI"],
          ["recomandare", "Recomandare a unui membru"],
          ["retele", "Rețele sociale"],
          ["alta", "Altă sursă"],
        ]),
      },
      {
        head: "Discuția",
        talk: true,
        qs: [
          { k: "age", n: 6, q: "Ce vârstă aveți?", t: "num" },
          { k: "city", n: 7, q: "În ce localitate locuiți?", t: "text", max: 100 },
          {
            k: "occupation",
            n: 8,
            q: "Cu ce vă ocupați în prezent?",
            t: "one",
            opts: [
              ["antreprenor", "Antreprenor"],
              ["angajat", "Angajat"],
              ["liber", "Liber profesionist"],
              ["student", "Student"],
              ["alta", "Altă situație"],
            ],
          },
          { k: "domain", n: 9, q: "În ce domeniu activați?", t: "text", max: 120 },
          { k: "firm", n: 0, q: "Firma sau instituția (opțional)", t: "text", max: 120 },
          { k: "heard", n: 10, q: "Cum ați aflat despre JCI Brașov?", t: "text", max: 200 },
          {
            k: "prev",
            n: 11,
            q: "Ați mai făcut parte dintr-o organizație de tineret, profesională sau de voluntariat?",
            t: "one",
            opts: RC_YN,
            det: "prevDetails",
            detMax: 300,
          },
          {
            k: "goals",
            n: 12,
            q: "Ce vă doriți să obțineți ca membru JCI?",
            t: "many",
            opts: [
              ["dezvoltare", "Dezvoltare personală și leadership"],
              ["afaceri", "Relații de afaceri"],
              ["comunitate", "Implicare în proiecte pentru comunitate"],
              ["international", "Experiență internațională"],
              ["formare", "Formare și cursuri"],
              ["altceva", "Altceva"],
            ],
          },
          {
            k: "areas",
            n: 13,
            q: "În ce zonă ați dori să vă implicați?",
            t: "many",
            opts: [
              ["proiecte", "Proiecte"],
              ["evenimente", "Evenimente"],
              ["marketing", "Marketing și comunicare"],
              ["parteneriate", "Parteneriate și sponsorizări"],
              ["financiar", "Financiar"],
              ["nustiu", "Nu știu încă"],
            ],
          },
          {
            k: "time",
            n: 14,
            q: "Cât timp puteți dedica lunar organizației?",
            t: "one",
            opts: [
              ["sub5", "Sub 5 ore"],
              ["5_10", "5–10 ore"],
              ["peste10", "Peste 10 ore"],
            ],
          },
          {
            k: "evAttended",
            n: 15,
            q: "Ați participat până acum la un eveniment JCI Brașov?",
            t: "one",
            opts: RC_YN,
            det: "evDetails",
            detMax: 300,
          },
          {
            k: "fee",
            n: 16,
            q: "Calitatea de membru presupune o cotizație de 300 lei pe an, la care se adaugă 15 lei pe lună pentru sediul social. Sunteți de acord cu aceste condiții?",
            t: "one",
            opts: [
              ["da", "Da"],
              ["detalii", "Dorește detalii"],
              ["nu", "Nu"],
            ],
          },
          { k: "meet", n: 17, q: "Când ați fi disponibil pentru o întâlnire de cunoaștere cu echipa?", t: "text", max: 200 },
          { k: "questions", n: 18, q: "Aveți întrebări pentru noi?", t: "area", max: 500 },
        ],
      },
      { head: "Încheiere", qs: [] },
      {
        talk: true,
        qs: [
          {
            k: "consentData",
            n: 19,
            q: "Sunteți de acord ca JCI Brașov să păstreze datele pe care ni le-ați comunicat, în scopul procesului de aderare?",
            t: "one",
            opts: RC_YN,
          },
          {
            k: "consentInfo",
            n: 20,
            q: "Doriți să primiți informări despre evenimentele și proiectele JCI Brașov?",
            t: "one",
            opts: RC_YN,
          },
        ],
      },
      {
        caller: true,
        qs: [
          {
            k: "next",
            n: 21,
            q: "Pasul următor",
            t: "one",
            opts: [
              ["formular", "I s-a trimis formularul de aderare"],
              ["intalnire", "Întâlnire programată"],
              ["apel", "Revenim cu un apel"],
              ["niciun", "Niciun pas"],
            ],
            date: true,
          },
          {
            k: "status",
            n: 22,
            q: "Status final",
            t: "one",
            opts: [
              ["interesat", "Interesat, continuă"],
              ["recontactat", "De recontactat"],
              ["indecis", "Indecis"],
              ["nu_interesat", "Nu este interesat"],
              ["neindeplinit", "Nu îndeplinește condițiile"],
            ],
          },
          { k: "notes", n: 23, q: "Observații", t: "area", max: 1000 },
        ],
      },
    ],
  },
  voluntari: {
    title: "Recrutare voluntari",
    ageNote: function (a) {
      return a < 18 ? "Pentru minori este necesar acordul scris al părintelui sau al tutorelui" : "";
    },
    groups: [
      {
        head: "Date apel",
        caller: true,
        qs: rcHead([
          ["site", "Site"],
          ["whatsapp", "WhatsApp"],
          ["eveniment", "Eveniment JCI"],
          ["recomandare", "Recomandare"],
          ["retele", "Rețele sociale"],
          ["scoala", "Școală sau universitate"],
          ["alta", "Altă sursă"],
        ]),
      },
      {
        head: "Discuția",
        talk: true,
        qs: [
          { k: "age", n: 6, q: "Ce vârstă aveți?", t: "num" },
          { k: "city", n: 7, q: "În ce localitate locuiți?", t: "text", max: 100 },
          {
            k: "occupation",
            n: 8,
            q: "Cu ce vă ocupați în prezent?",
            t: "one",
            opts: [
              ["elev", "Elev"],
              ["student", "Student"],
              ["angajat", "Angajat"],
              ["antreprenor", "Antreprenor"],
              ["alta", "Altă situație"],
            ],
            det: "occDetails",
            detMax: 200,
            detLabel: "Școala, facultatea sau locul de muncă (opțional)",
          },
          { k: "heard", n: 9, q: "Cum ați aflat despre JCI Brașov?", t: "text", max: 200 },
          {
            k: "prev",
            n: 10,
            q: "Ați mai făcut voluntariat?",
            t: "one",
            opts: RC_YN,
            det: "prevDetails",
            detMax: 300,
            detLabel: "Detalii: unde și ce anume (opțional)",
          },
          {
            k: "activities",
            n: 11,
            q: "La ce tip de activitate ați dori să contribuiți?",
            t: "many",
            opts: [
              ["logistica", "Organizare și logistică"],
              ["intampinare", "Întâmpinarea participanților"],
              ["promovare", "Promovare și rețele sociale"],
              ["foto", "Foto și video"],
              ["fonduri", "Strângere de fonduri"],
              ["copii", "Activități cu copii"],
              ["orice", "Orice este nevoie"],
            ],
          },
          {
            k: "projects",
            n: 12,
            q: "Ce proiecte vă interesează?",
            t: "many",
            opts: [
              ["caritabile", "Campanii caritabile"],
              ["evenimente", "Evenimente și conferințe"],
              ["toystory", "Toy Story"],
              ["podcast", "Podcast"],
              ["toate", "Toate"],
            ],
          },
          { k: "skills", n: 13, q: "Ce abilități sau experiență ați dori să puneți în valoare?", t: "area", max: 400 },
          {
            k: "avail",
            n: 14,
            q: "Când sunteți disponibil?",
            t: "many",
            opts: [
              ["zi", "Zile lucrătoare, ziua"],
              ["seara", "Zile lucrătoare, seara"],
              ["weekend", "Weekend"],
            ],
          },
          {
            k: "hours",
            n: 15,
            q: "Câte ore pe săptămână puteți oferi?",
            t: "one",
            opts: [
              ["sub3", "Sub 3 ore"],
              ["3_6", "3–6 ore"],
              ["peste6", "Peste 6 ore"],
            ],
          },
          {
            k: "period",
            n: 16,
            q: "Pentru ce perioadă doriți să vă implicați?",
            t: "one",
            opts: [
              ["eveniment", "Un singur eveniment"],
              ["luni", "Câteva luni"],
              ["termen_lung", "Pe termen lung"],
            ],
          },
          {
            k: "travel",
            n: 17,
            q: "Vă puteți deplasa în afara Brașovului (de exemplu Zărnești sau Bran)?",
            t: "one",
            opts: RC_YN,
          },
          {
            k: "contract",
            n: 18,
            q: "Doriți contract de voluntariat și certificat la finalul activității?",
            t: "one",
            opts: RC_YN,
          },
          {
            k: "member",
            n: 19,
            q: "V-ar interesa, în timp, să deveniți membru JCI Brașov?",
            t: "one",
            opts: [
              ["da", "Da"],
              ["poate", "Poate"],
              ["nu", "Nu"],
            ],
          },
          { k: "questions", n: 20, q: "Aveți întrebări pentru noi?", t: "area", max: 500 },
        ],
      },
      { head: "Încheiere", qs: [] },
      {
        talk: true,
        qs: [
          {
            k: "consentData",
            n: 21,
            q: "Sunteți de acord ca JCI Brașov să păstreze datele pe care ni le-ați comunicat, în scopul activității de voluntariat?",
            t: "one",
            opts: RC_YN,
          },
          {
            k: "consentInfo",
            n: 22,
            q: "Doriți să primiți informări despre evenimentele și proiectele JCI Brașov?",
            t: "one",
            opts: RC_YN,
          },
        ],
      },
      {
        caller: true,
        qs: [
          {
            k: "next",
            n: 23,
            q: "Pasul următor",
            t: "one",
            opts: [
              ["grup", "Adăugat în grupul de voluntari"],
              ["actiune", "Invitat la următoarea acțiune"],
              ["apel", "Revenim cu un apel"],
              ["niciun", "Niciun pas"],
            ],
            date: true,
          },
          {
            k: "status",
            n: 24,
            q: "Status final",
            t: "one",
            opts: [
              ["confirmat", "Confirmat ca voluntar"],
              ["recontactat", "De recontactat"],
              ["indecis", "Indecis"],
              ["nu_interesat", "Nu este interesat"],
            ],
          },
          { k: "notes", n: 25, q: "Observații", t: "area", max: 1000 },
        ],
      },
    ],
  },
};
var RC_TYPE_LABEL = { membri: "Recrutare membri", voluntari: "Recrutare voluntari" };
/* Starea afișată în listă: statusul final, altfel rezultatul apelului, altfel „Fără status”. [etichetă, ton, pictogramă] */
var RC_ST = {
  interesat: ["Interesat, continuă", "good", "check"],
  confirmat: ["Confirmat ca voluntar", "good", "check"],
  recontactat: ["De recontactat", "warn", "clock"],
  indecis: ["Indecis", "warn", "clock"],
  nu_interesat: ["Nu este interesat", "neutral", "x"],
  neindeplinit: ["Nu îndeplinește condițiile", "neutral", "x"],
  x_nu_a_raspuns: ["Nu a răspuns", "neutral", "clock"],
  x_revenim: ["A cerut să revenim", "warn", "clock"],
  x_gresit: ["Număr greșit", "neutral", "x"],
  fara: ["Fără status", "neutral", "clock"],
};
function rcStatusKey(r) {
  if (r.status) return r.status;
  if (r.answered && r.answered !== "da") return "x_" + r.answered;
  return "fara";
}

/* ---- valorile unei fișe ---- */
function rcQs(type) {
  var out = [];
  RC_FORMS[type].groups.forEach(function (g) {
    g.qs.forEach(function (q) {
      out.push(q);
    });
  });
  return out;
}
/* Cheile și felul lor: text (șir), many (listă). Vârsta și data se țin ca șir în formular. */
function rcKeys(type) {
  var ks = [];
  rcQs(type).forEach(function (q) {
    ks.push([q.k, q.t === "many" ? "many" : "str"]);
    if (q.det) ks.push([q.det, "str"]);
    if (q.date) ks.push(["nextDate", "str"]);
  });
  ks.push(["leadKey", "str"]);
  return ks;
}
function rcEmptyVals(type) {
  var v = {};
  rcKeys(type).forEach(function (k) {
    v[k[0]] = k[1] === "many" ? [] : "";
  });
  return v;
}
function rcDocToVals(type, d) {
  var v = rcEmptyVals(type);
  rcKeys(type).forEach(function (k) {
    var x = d[k[0]];
    if (k[1] === "many") v[k[0]] = Array.isArray(x) ? x.slice() : [];
    else v[k[0]] = x == null ? "" : String(x);
  });
  return v;
}
function rcValsToDoc(type, v) {
  var o = { type: type };
  rcKeys(type).forEach(function (k) {
    if (k[1] === "many") o[k[0]] = v[k[0]].slice();
    else o[k[0]] = String(v[k[0]] || "").trim();
  });
  o.age = o.age === "" ? null : parseInt(o.age, 10);
  return o;
}
function rcReadForm(f, type) {
  var fd = new FormData(f);
  var v = {};
  rcKeys(type).forEach(function (k) {
    v[k[0]] = k[1] === "many" ? fd.getAll(k[0]).map(String) : String(fd.get(k[0]) || "");
  });
  return v;
}

/* ---- ciorna locală ---- */
function rcDraftKey() {
  return "jcib-rc-" + (S.me ? S.me.id : "");
}
function rcGetDraft() {
  var raw = lsGet(rcDraftKey());
  if (!raw) return null;
  try {
    var d = JSON.parse(raw);
    if (!d || !RC_FORMS[d.type] || !d.vals || Date.now() - (d.at || 0) > 7 * 86400000) return null;
    return d;
  } catch (e) {
    return null;
  }
}
function rcClearDraft() {
  try {
    localStorage.removeItem(rcDraftKey());
  } catch (e) {}
}
function rcSaved(id) {
  return (
    col(rcPath()).filter(function (x) {
      return x.id === id;
    })[0] || null
  );
}
/* Scrie ciorna din formularul deschis; o fișă nouă goală sau o fișă neschimbată nu lasă ciornă. */
function rcDraftNow() {
  clearTimeout(S._rcT);
  var f = document.getElementById("rcform");
  if (!f || !S.rcForm) return;
  var type = S.rcForm.type,
    vals = rcReadForm(f, type);
  var base = S.rcForm.id && rcSaved(S.rcForm.id) ? rcDocToVals(type, rcSaved(S.rcForm.id)) : S.rcForm.base || rcEmptyVals(type);
  if (JSON.stringify(vals) === JSON.stringify(base)) rcClearDraft();
  else lsSet(rcDraftKey(), JSON.stringify({ id: S.rcForm.id || "", type: type, vals: vals, at: Date.now() }));
}
function rcDraftSoon() {
  clearTimeout(S._rcT);
  S._rcT = setTimeout(rcDraftNow, 300);
}

/* ---- ecranul ---- */
function recStatusChips(list) {
  var keys = [];
  Object.keys(RC_ST).forEach(function (k) {
    if (
      list.some(function (r) {
        return rcStatusKey(r) === k;
      })
    )
      keys.push(k);
  });
  return keys;
}
function vRecruit() {
  if (S.rcForm) return rcFormHtml();
  var h = '<div class="page-head"><h1>Recrutare</h1></div>';
  if (!canRecruit())
    return h + emptyBox("Acces restricționat", "Fișele de recrutare sunt pentru Vicepreședintele Proiecte și pentru președinte.", "", "");
  if (S.err[rcPath()])
    return h + emptyBox("Nu am putut încărca fișele", "Verifică conexiunea la internet și încearcă din nou.", "Reîncarcă", "retry");
  var all = col(rcPath());
  h +=
    '<div class="notice info">Fișele conțin date personale ale unor persoane din afara aplicației. Le văd doar Vicepreședintele Proiecte și președintele filialei.</div>';
  var dr = rcGetDraft();
  if (dr) {
    var nm = String(dr.vals.name || "").trim();
    h +=
      '<div class="notice">Ai o fișă nesalvată: ' +
      esc(RC_TYPE_LABEL[dr.type] + (nm ? ", " + nm : "")) +
      '.<div class="acts"><button class="btn sm" data-act="recresume">Continuă</button><button class="btn sm sec" data-act="recdiscard">Renunț la ea</button></div></div>';
  }
  h +=
    uiSection("Apel nou") +
    '<div class="acts" style="margin-top:0"><button class="btn" data-act="recnew" data-id="membri">Recrutare membri</button><button class="btn" data-act="recnew" data-id="voluntari">Recrutare voluntari</button></div>';
  h += rcLeadsHtml();
  var nM = all.filter(function (r) {
    return r.type === "membri";
  }).length;
  h += uiSection("Fișe completate");
  h += uiStats([
    { l: "Membri", n: String(nM), s: "fișe" },
    { l: "Voluntari", n: String(all.length - nM), s: "fișe" },
  ]);
  if (!all.length)
    return h + emptyBox("Nicio fișă", "Fișele completate în timpul apelurilor apar aici, cu data și statusul final.", "", "");
  var ty = S.rcType || "Toate";
  var inType = all.filter(function (r) {
    return ty === "Toate" || r.type === ty;
  });
  var keys = recStatusChips(inType);
  var st = keys.indexOf(S.rcSt) >= 0 ? S.rcSt : "Toate";
  var shown = inType
    .filter(function (r) {
      return st === "Toate" || rcStatusKey(r) === st;
    })
    .sort(function (a, c) {
      return a.date < c.date ? 1 : a.date > c.date ? -1 : String(c.updatedAt || "") < String(a.updatedAt || "") ? -1 : 1;
    });
  h += uiChips(
    [
      ["Toate", "Toate"],
      ["membri", "Membri"],
      ["voluntari", "Voluntari"],
    ],
    ty,
    "rectype",
  );
  h += uiChips(
    [["Toate", "Toate statusurile (" + inType.length + ")"]].concat(
      keys.map(function (k) {
        return [
          k,
          RC_ST[k][0] +
            " (" +
            inType.filter(function (r) {
              return rcStatusKey(r) === k;
            }).length +
            ")",
        ];
      }),
    ),
    st,
    "recst",
  );
  h += shown.length
    ? '<div class="list">' +
      shown
        .map(function (r) {
          var k = rcStatusKey(r),
            tone = RC_ST[k][1];
          return row({
            act: "recopen",
            id: r.id,
            avatar: r.name,
            title: r.name,
            meta:
              "<b>" +
              esc(RC_ST[k][0]) +
              "</b> | " +
              esc(RC_TYPE_LABEL[r.type] || "") +
              " | " +
              dro(r.date) +
              " | " +
              esc(r.callerName || ""),
            stripe: tone === "good" || tone === "warn" ? tone : "",
          });
        })
        .join("") +
      "</div>"
    : emptyBox("Nicio fișă cu această alegere", "Schimbă filtrele de mai sus.", "", "");
  return h;
}

/* Formularul: grupurile din RC_FORMS, cu valorile din S.rcForm.vals */
function rcLabel(q) {
  return esc((q.n ? q.n + ". " : "") + q.q) + (q.req ? " *" : "");
}
function rcOpts(q, v, multi) {
  return (
    '<div class="field" role="group" aria-labelledby="rcl_' +
    q.k +
    '"><span class="lab" id="rcl_' +
    q.k +
    '">' +
    rcLabel(q) +
    "</span>" +
    q.opts
      .map(function (o) {
        var on = multi ? v.indexOf(o[0]) >= 0 : v === o[0];
        return (
          '<label class="opt"><input type="' +
          (multi ? "checkbox" : "radio") +
          '" name="' +
          q.k +
          '" value="' +
          esc(o[0]) +
          '"' +
          (on ? ' checked data-was="1"' : "") +
          "><span>" +
          esc(o[1]) +
          "</span></label>"
        );
      })
      .join("") +
    "</div>"
  );
}
function rcQHtml(q, vals) {
  var v = vals[q.k];
  var id = "rc_" + q.k;
  if (q.t === "area")
    return (
      '<div class="field"><label for="' +
      id +
      '">' +
      rcLabel(q) +
      '</label><textarea id="' +
      id +
      '" name="' +
      q.k +
      '" maxlength="' +
      q.max +
      '">' +
      esc(v) +
      "</textarea></div>"
    );
  if (q.t === "one" || q.t === "many") {
    var h = rcOpts(q, v, q.t === "many");
    if (q.det)
      h += inp(
        q.det,
        esc(q.detLabel || "Detalii (opțional)"),
        vals[q.det],
        "text",
        "rc_" + q.det,
        'maxlength="' + q.detMax + '" autocomplete="off"',
      );
    if (q.date) h += inp("nextDate", "Data revenirii sau a întâlnirii (opțional)", vals.nextDate, "date", "rc_nextDate");
    return h;
  }
  var type = q.t === "num" ? "number" : q.t;
  var extra =
    q.t === "num"
      ? 'inputmode="numeric" min="0" max="120" step="1"'
      : 'maxlength="' +
        q.max +
        '" autocomplete="off"' +
        (q.t === "tel" ? ' inputmode="tel"' : q.k === "name" ? ' autocapitalize="words"' : "");
  return inp(q.k, rcLabel(q), v, type, id, extra);
}
function rcAgeHidden(type, vals) {
  var a = vals.age === "" ? NaN : parseInt(vals.age, 10);
  return isNaN(a) || !RC_FORMS[type].ageNote(a);
}
function rcFormHtml() {
  var type = S.rcForm.type,
    def = RC_FORMS[type],
    vals = S.rcForm.vals;
  var rec = S.rcForm.id ? rcSaved(S.rcForm.id) : null;
  var noTalk = !!vals.answered && vals.answered !== "da";
  var who = rec ? rec.callerName : nameOf(S.me.id);
  var when = rec ? rec.date : today();
  var h =
    '<div class="page-head"><h1>' +
    esc(def.title) +
    '</h1><button class="btn sm sec" type="button" data-act="recback">Înapoi la listă</button></div>' +
    uiKV([
      ["Sunat de", who],
      ["Data", dro(when)],
    ]) +
    '<div class="notice info">Câmpurile cu * sunt singurele obligatorii; restul se pot completa și ulterior. Blocurile marcate Apelant nu se citesc cu voce tare. Ce scrieți se păstrează automat pe acest telefon până la salvare.</div>' +
    '<form id="rcform" novalidate autocomplete="off"><input type="hidden" name="leadKey" value="' +
    esc(vals.leadKey) +
    '"><div class="acts" style="margin-top:0"><button class="btn" type="submit">Salvează fișa</button></div><div class="err" id="sheeterr"></div>';
  def.groups.forEach(function (g) {
    var inner = "";
    if (g.head) inner += uiSection(g.head);
    if (g.head === "Încheiere")
      inner +=
        '<div class="notice info" id="rc_notalk"' +
        (noTalk ? "" : " hidden") +
        ">Persoana nu a vorbit cu dumneavoastră: întrebările discuției sunt ascunse. Completați mai jos pasul următor, statusul final și observațiile.</div>";
    if (g.caller)
      inner += '<div class="notice info"><p style="margin-bottom:12px">' + uiTag("Apelant: nu se citește cu voce tare", "brand") + "</p>";
    g.qs.forEach(function (q) {
      inner += rcQHtml(q, vals);
      if (q.k === "age")
        inner +=
          '<div class="notice info" id="rc_agenote"' +
          (rcAgeHidden(type, vals) ? " hidden" : "") +
          ">Notă pentru apelant: " +
          esc(vals.age === "" || isNaN(parseInt(vals.age, 10)) ? "" : def.ageNote(parseInt(vals.age, 10))) +
          "</div>";
    });
    if (g.caller) inner += "</div>";
    h += g.talk ? '<div data-talk="1"' + (noTalk ? " hidden" : "") + ">" + inner + "</div>" : inner;
  });
  h +=
    '<div class="sheet-acts"><button class="btn" type="submit">Salvează fișa</button><button class="btn sec" type="button" data-act="recback">Înapoi la listă</button></div>';
  if (rec && rec.updatedByName && rec.updatedAt)
    h +=
      '<p class="small" style="margin-top:12px">Ultima modificare: ' + esc(rec.updatedByName) + ", " + esc(fmtAt(rec.updatedAt)) + ".</p>";
  return h + "</form>";
}

/* Lucruri care depind de ce s-a bifat, fără a reface formularul */
function rcSyncForm() {
  var f = document.getElementById("rcform");
  if (!f || !S.rcForm) return;
  var type = S.rcForm.type;
  var an = f.querySelector('input[name="answered"]:checked');
  var noTalk = !!an && an.value !== "da";
  f.querySelectorAll("[data-talk]").forEach(function (el) {
    el.hidden = noTalk;
  });
  var nt = document.getElementById("rc_notalk");
  if (nt) nt.hidden = !noTalk;
  var ageEl = f.querySelector('input[name="age"]');
  var note = document.getElementById("rc_agenote");
  if (ageEl && note) {
    var a = ageEl.value === "" ? NaN : parseInt(ageEl.value, 10);
    var msg = isNaN(a) ? "" : RC_FORMS[type].ageNote(a);
    note.hidden = !msg;
    note.textContent = msg ? "Notă pentru apelant: " + msg : "";
  }
}
function rcOnEdit(ev) {
  var t = ev.target;
  if (!t || !t.closest || !t.closest("#rcform")) return;
  if (t.type === "radio") {
    var g = t.form.querySelectorAll('input[type="radio"][name="' + t.name + '"]');
    g.forEach(function (x) {
      if (x === t) x.setAttribute("data-was", "1");
      else x.removeAttribute("data-was");
    });
  }
  rcSyncForm();
  rcDraftSoon();
}
/* A doua apăsare pe o opțiune deja bifată o debifează (un răspuns bifat din greșeală se poate retrage) */
function rcOnClick(ev) {
  var t = ev.target;
  if (!t || t.type !== "radio" || !t.closest || !t.closest("#rcform")) return;
  if (t.getAttribute("data-was") === "1") {
    t.checked = false;
    t.removeAttribute("data-was");
    rcSyncForm();
    rcDraftSoon();
  }
}
function rcOnKey(ev) {
  var t = ev.target;
  /* Enter într-un câmp scurt nu salvează și nu închide fișa din greșeală; salvarea e doar prin buton */
  if (ev.key === "Enter" && t && t.tagName === "INPUT" && t.closest && t.closest("#rcform")) ev.preventDefault();
}
document.addEventListener("input", rcOnEdit);
document.addEventListener("change", rcOnEdit);
document.addEventListener("click", rcOnClick);
document.addEventListener("keydown", rcOnKey);

/* render() nu are voie să refacă formularul cât timp e deschis (ar șterge ce s-a scris); la schimbarea filei ciorna se păstrează */
function rcHoldRender() {
  if (!S.rcForm) return false;
  if (S.tab !== "recrutare") {
    rcDraftNow();
    S.rcForm = null;
    return false;
  }
  if (S.rcRedraw) {
    S.rcRedraw = false;
    return false;
  }
  return !!document.getElementById("rcform");
}
function rcRedraw() {
  S.rcRedraw = true;
  render();
  window.scrollTo(0, 0);
}

function rcErr(msg, id) {
  fieldErr(msg);
  toast(msg);
  var el = document.getElementById(id);
  if (el) {
    try {
      el.scrollIntoView({ block: "center" });
      el.focus();
    } catch (e) {}
  }
  return false;
}
async function rcSave(f) {
  if (S._rcBusy || !S.rcForm) return;
  var type = S.rcForm.type;
  var v = rcReadForm(f, type);
  if (!v.name.trim()) return rcErr("Completează numele și prenumele persoanei.", "rc_name");
  if (!v.answered) return rcErr("Alege dacă ați reușit să vorbiți.", "rcl_answered");
  if (v.age !== "" && !/^\d{1,3}$/.test(v.age.trim())) return rcErr("Vârsta trebuie să fie un număr întreg.", "rc_age");
  if (v.nextDate && !/^\d{4}-\d{2}-\d{2}$/.test(v.nextDate)) return rcErr("Data nu este validă.", "rc_nextDate");
  var o = rcValsToDoc(type, v);
  if (o.age != null && o.age > 120) return rcErr("Vârsta trebuie să fie între 0 și 120.", "rc_age");
  var id = S.rcForm.id || uid();
  var prev = S.rcForm.id ? rcSaved(S.rcForm.id) : null;
  if (!S.server) {
    /* în server, aceste câmpuri le pune serverul din contul autentificat */
    var now = new Date().toISOString();
    o.callerId = prev ? prev.callerId : S.me.id;
    o.callerName = prev ? prev.callerName : nameOf(S.me.id);
    o.date = prev ? prev.date : today();
    o.createdAt = prev ? prev.createdAt : now;
    o.updatedAt = now;
    o.updatedBy = S.me.id;
    o.updatedByName = nameOf(S.me.id);
  }
  S._rcBusy = true;
  try {
    await S.store.set(rcPath(), id, o);
  } catch (e) {
    S._rcBusy = false;
    saveErr(e);
    toast("Fișa nu s-a salvat. Ce ați scris rămâne în formular; încercați din nou.");
    return;
  }
  S._rcBusy = false;
  rcClearDraft();
  S.rcForm = null;
  rcRedraw();
  toast("Fișa a fost salvată.");
  rcLoadLeads(true);
}
function rcOpenForm(id, type, vals, base) {
  S.rcForm = { id: id || "", type: type, vals: vals, base: base || null };
  rcRedraw();
}
/* Acțiunile ecranului; întoarce true dacă acțiunea e a lui */
function recAct(act, id) {
  if (!canRecruit()) {
    toast("Fișele de recrutare sunt pentru Vicepreședintele Proiecte și pentru președinte.");
    return true;
  }
  var dr = rcGetDraft();
  switch (act) {
    case "recnew":
      if (!RC_FORMS[id]) return true;
      if (dr) {
        toast("Ai o fișă nesalvată. Continuă cu ea sau renunță la ea, apoi începe alta.");
        return true;
      }
      rcOpenForm("", id, rcEmptyVals(id));
      return true;
    case "recopen": {
      var r = rcSaved(id);
      if (!r || !RC_FORMS[r.type]) return true;
      if (dr && dr.id !== id) {
        toast("Ai o fișă nesalvată. Continuă cu ea sau renunță la ea, apoi deschide alta.");
        return true;
      }
      rcOpenForm(id, r.type, dr && dr.id === id ? dr.vals : rcDocToVals(r.type, r));
      return true;
    }
    case "recresume":
      if (dr) rcOpenForm(dr.id, dr.type, Object.assign(rcEmptyVals(dr.type), dr.vals));
      return true;
    case "recdiscard":
      rcClearDraft();
      render();
      return true;
    case "recback":
      rcDraftNow();
      S.rcForm = null;
      rcRedraw();
      return true;
    case "reclead": {
      var pr = String(id).split("|"),
        ty = pr[0],
        lead = rcLeadByKey(ty, pr.slice(1).join("|"));
      if (!lead || !RC_FORMS[ty]) return true;
      if (dr) {
        toast("Ai o fișă nesalvată. Continuă cu ea sau renunță la ea, apoi începe alta.");
        return true;
      }
      var lv = rcEmptyVals(ty);
      lv.name = lead.name || "";
      lv.phone = lead.phone || "";
      lv.email = lead.email || "";
      lv.source = ty === "membri" && lead.via.indexOf("aderare") >= 0 ? "formular" : "eveniment";
      lv.leadKey = lead.key;
      rcOpenForm("", ty, lv, Object.assign({}, lv));
      return true;
    }
    case "recleads":
      rcLoadLeads(true);
      return true;
    case "rectype":
      S.rcType = id;
      render();
      return true;
    case "recst":
      S.rcSt = id;
      render();
      return true;
  }
  return false;
}

/* ---- De contactat: persoane care au cerut, pe site, să devină membri sau voluntari (server: POST /api/app/leads) ---- */
var RC_LEAD_ANS = {
  membru: "Da, vreau să devin membru",
  afla: "Vreau să aflu mai multe întâi",
  voluntar: "Aș vrea să fiu voluntar la un eveniment",
  aderare: "Formular de aderare completat",
};
var RC_LEAD_SRC = { feedback: "Chestionar de feedback", aderare: "Formular de aderare" };
function rcDigits(v) {
  return String(v || "").replace(/\D/g, "");
}
/* În modul demonstrativ lista vine din date de probă; fișa o scoate din listă după referința păstrată, telefon sau e-mail (pe server face același lucru). */
function rcLeadDone(x, type) {
  return col(rcPath()).some(function (f) {
    return (
      f.type === type &&
      ((f.leadKey && f.leadKey === x.key) ||
        (x.phone && rcDigits(f.phone) === rcDigits(x.phone)) ||
        (x.email &&
          String(f.email || "")
            .trim()
            .toLowerCase() === x.email))
    );
  });
}
function rcLeads() {
  if (S.server) return S.leads || null;
  var d = col("branches/" + myBranchName() + "/leadsdemo");
  function pick(list, type) {
    return d
      .filter(function (x) {
        return x.list === list && !rcLeadDone(x, type);
      })
      .sort(function (a, c) {
        return a.date < c.date ? 1 : -1;
      });
  }
  return { members: pick("members", "membri"), volunteers: pick("volunteers", "voluntari") };
}
function rcLeadByKey(type, key) {
  var L = rcLeads();
  if (!L || L.err) return null;
  return (
    (type === "membri" ? L.members : L.volunteers).filter(function (x) {
      return x.key === key;
    })[0] || null
  );
}
async function rcLoadLeads(force) {
  if (!S.server || S._leadsBusy) return;
  if (!force && S.leadsAt && Date.now() - S.leadsAt < 60000) return;
  S._leadsBusy = true;
  S.leadsAt = Date.now();
  try {
    var r = await svPost("/api/app/leads", {});
    if (r.status === 401) {
      location.reload();
      return;
    }
    S.leads = r.status === 200 && r.body && !r.body.error ? r.body : { err: true };
  } catch (e) {
    S.leads = { err: true };
  }
  S._leadsBusy = false;
  schedule();
}
function rcLeadRow(x, type) {
  var contact = [];
  if (x.phone) contact.push('<a href="tel:' + esc(x.phone) + '">' + esc(x.phone) + "</a>");
  if (x.email) contact.push(esc(x.email));
  var ans = x.ans.map(function (a) {
    return RC_LEAD_ANS[a] || a;
  });
  var src = x.via.map(function (a) {
    return RC_LEAD_SRC[a] || a;
  });
  return (
    '<div data-act="reclead" data-id="' +
    esc(type + "|" + x.key) +
    '">' +
    row({
      avatar: x.name || "?",
      title: x.name || "Nume necompletat",
      meta:
        esc(ans.join("; ")) +
        "<br>" +
        esc(src.join(", ")) +
        (x.date ? " | " + dro(x.date) : "") +
        (contact.length ? "<br>" + contact.join(" | ") : ""),
    }) +
    "</div>"
  );
}
function rcLeadsHtml() {
  rcLoadLeads(false);
  var h = uiSection("De contactat");
  var L = rcLeads();
  if (!L) return h + '<p class="small">Se încarcă lista.</p>';
  if (L.err)
    return (
      h +
      '<p class="small">Nu am putut încărca lista de contact.</p><div class="acts"><button class="btn sm sec" data-act="recleads">Reîncearcă</button></div>'
    );
  function part(title, list, type) {
    return (
      '<p class="lab">' +
      esc(title + " (" + list.length + ")") +
      "</p>" +
      (list.length
        ? '<div class="list">' +
          list
            .map(function (x) {
              return rcLeadRow(x, type);
            })
            .join("") +
          "</div>"
        : '<p class="small" style="margin-bottom:16px">Nimeni de contactat.</p>')
    );
  }
  return (
    h +
    '<p class="small" style="margin-bottom:12px">Apăsați pe un număr pentru a suna, pe restul rândului pentru a începe chestionarul cu datele precompletate.</p>' +
    part("Vor să devină membri", L.members, "membri") +
    part("Vor să fie voluntari", L.volunteers, "voluntari")
  );
}
