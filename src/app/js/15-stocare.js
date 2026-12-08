/* Stocare: server (/api/app), demonstrativ (memorie) și pilotul vechi de pe claude.ai */
function normSnap(s) {
  var out = [];
  var arr = [];
  if (Array.isArray(s)) arr = s;
  else if (s && s.docs) arr = s.docs;
  else if (s && typeof s.forEach === "function")
    s.forEach(function (d) {
      arr.push(d);
    });
  arr.forEach(function (d) {
    var data = typeof d.data === "function" ? d.data() : d.data && typeof d.data === "object" ? d.data : d;
    var id = d.id || (data && data.id);
    if (id == null) return;
    var o = {};
    for (var k in data) o[k] = data[k];
    o.id = id;
    out.push(o);
  });
  return out;
}
function makeLiveStore(db) {
  var unsubs = [];
  return {
    live: true,
    sub: function (path, cb) {
      try {
        var u = db.collection(path).onSnapshot(
          function (s) {
            cb(normSnap(s));
          },
          function (e) {
            cb(null, e);
          },
        );
        if (typeof u === "function") unsubs.push(u);
      } catch (e) {
        cb(null, e);
      }
    },
    set: function (path, id, obj) {
      return db.collection(path).doc(id).set(obj);
    },
    del: function (path, id) {
      return db.collection(path).doc(id).delete();
    },
    reset: function () {
      unsubs.forEach(function (u) {
        try {
          u();
        } catch (e) {}
      });
      unsubs = [];
    },
  };
}
function makeHttpStore() {
  var subs = {},
    revs = {},
    timer = 0,
    t0 = 0,
    inflight = false,
    again = false,
    started = false,
    gen = 0,
    lastPull = 0,
    lastAct = Date.now();
  /* Economie de cereri: actualizare la 60 s doar cât pagina e vizibilă și omul a fost activ în ultimele 3 minute. */
  var POLL_MS = 60000,
    IDLE_MS = 180000;
  function post(url, body) {
    return fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    }).then(function (r) {
      return r
        .json()
        .catch(function () {
          return {};
        })
        .then(function (j) {
          return { status: r.status, body: j };
        });
    });
  }
  function fireAll(paths, err) {
    paths.forEach(function (p) {
      delete revs[p];
      (subs[p] || []).forEach(function (cb) {
        cb(null, err);
      });
    });
  }
  /* Aplică un răspuns de citire. Un răspuns mai vechi decât ce avem deja (revizie mai mică) se ignoră, ca o citire
     pornită înaintea unei salvări să nu readucă pe ecran datele dinainte. */
  function applyPull(paths, body) {
    var d = body.data || {},
      er = body.errors || {},
      rv = body.rev || {};
    paths.forEach(function (p) {
      if (!subs[p]) return;
      if (er[p]) {
        delete revs[p];
        (subs[p] || []).forEach(function (cb) {
          cb(null, new Error("acces " + er[p]));
        });
        return;
      }
      if (rv[p] !== undefined && revs[p] !== undefined && rv[p] < revs[p]) return;
      if (rv[p] !== undefined) revs[p] = rv[p];
      if (d[p] !== undefined)
        (subs[p] || []).forEach(function (cb) {
          cb(d[p]);
        });
    });
  }
  function pull() {
    if (inflight) {
      again = true;
      return Promise.resolve();
    }
    var paths = Object.keys(subs);
    if (!paths.length) return Promise.resolve();
    inflight = true;
    lastPull = Date.now();
    var g = gen;
    return post("/api/app/pull", { paths: paths, revs: revs })
      .then(function (r) {
        inflight = false;
        if (g !== gen) return; /* abonările au fost refăcute între timp: răspunsul e depășit */
        if (r.status === 401 || (r.status === 403 && r.body && (r.body.excluded || r.body.needCred))) {
          location.reload();
          return;
        }
        if (r.status !== 200) {
          fireAll(paths, new Error("http " + r.status));
          return;
        }
        applyPull(paths, r.body);
      })
      .catch(function () {
        inflight = false;
        fireAll(paths, new Error("rețea"));
      })
      .then(function () {
        if (again) {
          again = false;
          return pull();
        }
      });
  }
  function loop() {
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (!document.hidden && Date.now() - lastAct < IDLE_MS) pull();
      loop();
    }, POLL_MS);
  }
  /* O salvare e un singur drum la server: cererea duce și lista căilor urmărite, iar răspunsul aduce datele proaspete.
     Doar dacă serverul nu le trimite (versiune mai veche) se face citirea separată, ca înainte. */
  function write(body) {
    var paths = Object.keys(subs),
      g = gen;
    body.paths = paths;
    body.revs = revs;
    return post("/api/app/write", body).then(function (r) {
      if (r.status === 401 || (r.status === 403 && r.body && r.body.needCred)) {
        location.reload();
        throw new Error("sesiune");
      }
      if (r.status !== 200) throw new Error((r.body && r.body.error) || "http " + r.status);
      if (r.body && r.body.pull && g === gen) {
        lastPull = Date.now();
        applyPull(paths, r.body.pull);
        return;
      }
      return pull();
    });
  }
  if (!window._jcibVis) {
    window._jcibVis = 1;
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && S.store && S.store.server) S.store.touch(15000);
    });
    ["pointerdown", "keydown"].forEach(function (ev) {
      document.addEventListener(
        ev,
        function () {
          if (S.store && S.store.server) S.store.touch(POLL_MS);
        },
        { passive: true },
      );
    });
  }
  return {
    live: true,
    server: true,
    sub: function (path, cb) {
      (subs[path] = subs[path] || []).push(cb);
      clearTimeout(t0);
      t0 = setTimeout(pull, 20);
      if (!started) {
        started = true;
        loop();
      }
    },
    set: function (path, id, obj) {
      return write({ path: path, id: id, data: obj });
    },
    del: function (path, id) {
      return write({ path: path, id: id, del: true });
    },
    refresh: function () {
      return pull();
    },
    /* semnal de activitate: reîmprospătează doar dacă ultima citire e mai veche de minAge ms */
    touch: function (minAge) {
      lastAct = Date.now();
      if (Date.now() - lastPull > minAge) pull();
    },
    reset: function () {
      gen++;
      subs = {};
      revs = {};
      clearTimeout(timer);
      clearTimeout(t0);
      started = false;
    },
  };
}
function makeMemStore(seed) {
  var data = {},
    subs = {};
  function list(p) {
    var m = data[p] || {};
    return Object.keys(m).map(function (k) {
      var o = JSON.parse(JSON.stringify(m[k]));
      o.id = k;
      return o;
    });
  }
  function emit(p) {
    (subs[p] || []).forEach(function (cb) {
      cb(list(p));
    });
  }
  var st = {
    live: false,
    sub: function (p, cb) {
      (subs[p] = subs[p] || []).push(cb);
      setTimeout(function () {
        cb(list(p));
      }, 0);
    },
    set: function (p, id, o) {
      (data[p] = data[p] || {})[id] = JSON.parse(JSON.stringify(o));
      emit(p);
      return Promise.resolve();
    },
    del: function (p, id) {
      if (data[p]) delete data[p][id];
      emit(p);
      return Promise.resolve();
    },
    reset: function () {
      subs = {};
    },
  };
  if (seed)
    seed(function (p, id, o) {
      (data[p] = data[p] || {})[id] = o;
    });
  return st;
}
function demoSeed(put) {
  var P = [
    ["m1", "Andrei Popescu", "Brașov", "Avocat", "Cabinet Popescu și Asociații", "Drept comercial și contracte"],
    ["m2", "Ioana Dumitrescu", "Brașov", "Fotograf", "Studio Lumină", "Foto de eveniment, reducere 15% pentru membri"],
    ["m3", "Radu Ionescu", "Brașov", "IT și tehnologie", "Nordic Soft", "Site-uri și automatizări, ofertă gratuită de audit"],
    ["m4", "Maria Stoica", "Cluj", "Marketing și comunicare", "Atelier Digital", "Strategie social media"],
    ["m5", "Vlad Munteanu", "Cluj", "Contabilitate și finanțe", "Cont Plus", "Contabilitate pentru ONG-uri"],
    ["m6", "Elena Barbu", "București", "Educație și training", "Skill Lab", "Traininguri pentru echipe"],
  ];
  var ids = {};
  [
    ["brasov", "Brașov"],
    ["cluj", "Cluj"],
    ["bucuresti", "București"],
  ].forEach(function (b) {
    put("branchlist", b[0], { name: b[1], createdAt: "2026-01-01", createdBy: "u-nat" });
  });
  P.forEach(function (p, i) {
    var id = "u-" + p[0];
    ids[p[0]] = id;
    put("profiles", id, {
      name: p[1],
      branch: p[2],
      domain: p[3],
      firm: p[4],
      offer: p[5],
      consent: { directory: true, phone: i % 2 === 0, email: true, offer: true, version: CONSENT_VERSION },
      phone: i % 2 === 0 ? "0722 000 00" + i : "",
      email: p[1].split(" ")[1].toLowerCase() + "@exemplu.ro",
    });
    put("badges", id, {
      verified: true,
      active: i !== 4,
      validUntil: i === 4 ? "2026-07-31" : "2027-12-31",
      excluded: false,
      branch: p[2],
    });
    put("branches/" + p[2] + "/members", "r" + p[0], {
      name: p[1],
      userId: id,
      branch: p[2],
      validUntil: i === 4 ? "2026-07-31" : "2027-12-31",
    });
  });
  ["Bianca Rusu", "Dan Pavel", "Sorin Matei", "Carmen Lupu", "Paul Georgescu"].forEach(function (n, i) {
    var mo = { name: n, branch: "Brașov", userId: "", validUntil: i === 0 ? "2026-09-30" : "2026-12-31" };
    if (i === 4) mo.excluded = true;
    put("branches/Brașov/members", "rb" + i, mo);
  });
  put("branches/Brașov/codes", "DEMOA2B3C4D5", {
    memberId: "rb0",
    createdAt: "2026-11-01",
    createdBy: "u-pres-bv",
    expiresAt: "2027-12-31",
    used: false,
  });
  ["Tudor Neagu", "Alina Preda"].forEach(function (n, i) {
    put("branches/Cluj/members", "rc" + i, { name: n, branch: "Cluj", userId: "" });
  });
  put("branches/București/members", "rx0", { name: "Cezar Vasile", branch: "București", userId: "" });
  var t = today();
  function fee(b, mid, st, extra) {
    var o = {
      memberId: mid,
      year: 2027,
      due: 30000,
      paid: st === "platita" || st === "avans" ? 30000 : 0,
      state: st,
      deadline: "2026-10-30",
      createdAt: t,
      anulat: false,
      branch: b,
    };
    for (var k in extra) o[k] = extra[k];
    return o;
  }
  put(
    "branches/Brașov/fees",
    "f1",
    fee("Brașov", "rm1", "avans", { paidOn: "2026-10-14", method: "transfer bancar", thirdParty: "Președinte", recovered: false }),
  );
  put(
    "branches/Brașov/fees",
    "f2",
    fee("Brașov", "rm2", "avans", { paidOn: "2026-10-14", method: "transfer bancar", thirdParty: "Președinte", recovered: true }),
  );
  put("branches/Brașov/fees", "f3", fee("Brașov", "rm3", "platita", { paidOn: "2026-10-20", method: "card" }));
  put("branches/Brașov/fees", "f4", fee("Brașov", "rb0", "neplatita", {}));
  put(
    "branches/Brașov/fees",
    "f5",
    fee("Brașov", "rb1", "avans", { paidOn: "2026-10-14", method: "transfer bancar", thirdParty: "Președinte", recovered: false }),
  );
  put("branches/Cluj/fees", "f6", fee("Cluj", "rm4", "platita", { paidOn: "2026-10-25", method: "transfer bancar" }));
  put("branches/Cluj/fees", "f7", fee("Cluj", "rc0", "neplatita", {}));
  put("branches/București/fees", "f8", fee("București", "rm6", "platita", { paidOn: "2026-10-28", method: "card" }));
  put("branches/Brașov/donations", "d1", {
    donor: "Anonim",
    anonymous: true,
    type: "persoană fizică",
    amount: 50000,
    date: "2026-10-02",
    purpose: "Beyond the Initiative",
    doc: "",
    anulat: false,
    branch: "Brașov",
  });
  put("branches/Brașov/donations", "d2", {
    donor: "Firma Exemplu SRL",
    anonymous: false,
    type: "persoană juridică",
    amount: 150000,
    date: "2026-10-18",
    purpose: "Nedestinat",
    doc: "Contract 12/2026",
    anulat: false,
    branch: "Brașov",
  });
  put("branches/Cluj/donations", "d3", {
    donor: "Maria Stoica",
    anonymous: false,
    type: "persoană fizică",
    amount: 20000,
    date: "2026-10-22",
    purpose: "Nedestinat",
    doc: "",
    anulat: false,
    branch: "Cluj",
  });
  function ex(b, cat, d, amt, date, sup, st, extra) {
    var o = {
      category: cat,
      desc: d,
      amount: amt,
      date: date,
      supplier: sup,
      cui: "",
      state: st,
      proposedBy: "u-trez-bv",
      docNo: "",
      anulat: false,
      branch: b,
    };
    for (var k in extra) o[k] = extra[k];
    return o;
  }
  put(
    "branches/Brașov/expenses",
    "e1",
    ex("Brașov", CATS[0], "Închiriere sală pentru evenimentul de lansare", 120000, "2026-10-20", "Sala CATTIA", "platita", {
      approvedBy: "u-pres-bv",
      decision: "HCC 7/2026",
      decisionDate: "2026-10-15",
      docNo: "F 2026/114",
      paidOn: "2026-10-22",
    }),
  );
  put(
    "branches/Brașov/expenses",
    "e2",
    ex("Brașov", CATS[3], "Materiale tipărite pentru eveniment", 32000, "2026-11-03", "Tipografia Demo", "platita", {
      docNo: "F 77",
      paidOn: "2026-11-04",
    }),
  );
  put(
    "branches/Brașov/expenses",
    "e3",
    ex("Brașov", CATS[0], "Catering pentru panelul de networking", 85000, "2026-11-09", "Catering Exemplu", "propusa", {}),
  );
  put(
    "branches/Cluj/expenses",
    "e4",
    ex("Cluj", CATS[1], "Training de comunicare pentru membrii noi", 45000, "2026-10-27", "Skill Lab", "platita", {
      docNo: "F 33",
      paidOn: "2026-10-28",
      proposedBy: "u-trez-cj",
    }),
  );
  put(
    "branches/București/expenses",
    "e5",
    ex("București", CATS[7], "Comision bancar anual pentru cont", 12000, "2026-10-30", "Bancă", "platita", {
      docNo: "Extras 10",
      paidOn: "2026-10-30",
      proposedBy: "u-trez-bu",
    }),
  );
  put("branches/Brașov/settings", "main", { opening: 0 });
  /* fișe de recrutare de probă: nume evident fictive, fără telefoane */
  function rec(type, id, name, daysAgo, o) {
    var d = Object.assign(
      {
        type: type,
        name: name,
        phone: "",
        email: "",
        answered: "da",
        status: "",
        age: null,
        nextDate: "",
        notes: "",
        callerId: "u-board-bv",
        callerName: "Conducere Brașov (probă)",
        date: addDays(t, -daysAgo),
        createdAt: addDays(t, -daysAgo) + "T10:00:00.000Z",
        updatedAt: addDays(t, -daysAgo) + "T10:20:00.000Z",
        updatedBy: "u-board-bv",
        updatedByName: "Conducere Brașov (probă)",
      },
      o,
    );
    put("branches/Brașov/recruit", id, d);
  }
  /* persoane de contactat de probă (în server vin din chestionarul de feedback și din formularele de aderare); telefoane evident fictive */
  [
    ["ld1", "members", "Radu Exemplar", "0700000001", "", ["feedback"], ["membru"], -2],
    ["ld2", "members", "Sofia Demonstrativă", "0700000002", "sofia.demo@exemplu.ro", ["aderare"], ["aderare"], -1],
    ["ld3", "volunteers", "Tudor Fictiv", "0700000003", "", ["feedback"], ["voluntar"], -2],
    ["ld4", "volunteers", "Irina Probescu", "", "irina.probescu@exemplu.ro", ["feedback"], ["voluntar"], -3],
  ].forEach(function (a) {
    put("branches/Brașov/leadsdemo", a[0], {
      list: a[1],
      name: a[2],
      phone: a[3],
      email: a[4],
      via: a[5],
      ans: a[6],
      date: addDays(t, a[7]),
      key: a[3] ? "p" + a[3] : "e" + a[4],
    });
  });
  rec("membri", "rc1", "Ion Exemplu", 3, {
    email: "ion.exemplu@exemplu.ro",
    source: "site",
    age: 27,
    city: "Brașov",
    occupation: "antreprenor",
    domain: "Servicii pentru firme",
    firm: "Firma Demonstrativă SRL",
    heard: "De pe site",
    prev: "nu",
    goals: ["afaceri", "dezvoltare"],
    areas: ["proiecte", "evenimente"],
    time: "5_10",
    evAttended: "nu",
    fee: "da",
    meet: "Joi seara",
    consentData: "da",
    consentInfo: "da",
    next: "intalnire",
    nextDate: addDays(t, 5),
    status: "interesat",
    notes: "Fișă de probă.",
  });
  rec("membri", "rc2", "Maria Testescu", 2, {
    source: "whatsapp",
    answered: "revenim",
    next: "apel",
    nextDate: addDays(t, 2),
    status: "recontactat",
  });
  rec("membri", "rc3", "Vasile Demonstrativ", 1, {
    source: "recomandare",
    age: 44,
    city: "Brașov",
    occupation: "angajat",
    fee: "detalii",
    consentData: "da",
    consentInfo: "nu",
    next: "niciun",
    status: "neindeplinit",
  });
  rec("voluntari", "rv1", "Ana Fictivă", 4, {
    source: "scoala",
    age: 16,
    city: "Brașov",
    occupation: "elev",
    occDetails: "Liceu de probă",
    prev: "nu",
    activities: ["intampinare", "foto"],
    projects: ["toystory"],
    avail: ["seara", "weekend"],
    hours: "3_6",
    period: "luni",
    travel: "da",
    contract: "da",
    member: "poate",
    consentData: "da",
    consentInfo: "da",
    next: "grup",
    status: "confirmat",
  });
  rec("voluntari", "rv2", "Mihai Probescu", 2, { source: "site", answered: "nu_a_raspuns" });
  rec("voluntari", "rv3", "Elena Demonstrativă", 1, {
    source: "eveniment",
    age: 22,
    city: "Zărnești",
    occupation: "student",
    activities: ["orice"],
    projects: ["toate"],
    avail: ["weekend"],
    hours: "sub3",
    period: "eveniment",
    consentData: "da",
    next: "apel",
    nextDate: addDays(t, 7),
    status: "indecis",
  });
  /* evenimente, participări și voturi de probă; datele sunt relative la azi */
  var ev1 = "ev-past",
    ev2 = "ev-next";
  put("branches/Brașov/events", ev1, {
    title: "Atelier de vorbit în public",
    date: addDays(t, -20),
    place: "Sediul filialei",
    note: "Exerciții de prezentare în fața grupului.",
    cancelled: false,
    createdBy: "u-pres-bv",
    createdAt: addDays(t, -40) + "T10:00:00.000Z",
  });
  put("branches/Brașov/events", ev2, {
    title: "Seară de networking",
    date: addDays(t, 10),
    place: "CATTIA Brașov",
    note: "",
    cancelled: false,
    createdBy: "u-board-bv",
    createdAt: addDays(t, -2) + "T10:00:00.000Z",
  });
  [
    [ev1, "u-m1", true, "Am moderat panelul de întrebări", 0],
    [ev1, "u-m2", true, "Am adus sponsorul pentru sală", 150000],
    [ev1, "u-pres-bv", true, "Am deschis evenimentul", 0],
    [ev1, "u-m3", false, "", 0],
    [ev2, "u-m2", true, "", 0],
  ].forEach(function (a) {
    var o = { eventId: a[0], memberId: a[1], going: a[2], did: a[3], at: t + "T09:00:00.000Z", by: a[1] };
    if (a[4]) o.amount = a[4];
    put("branches/Brașov/attend", a[0] + "_" + a[1], o);
  });
  put("branches/Brașov/polls", "pl-open", {
    title: "Aprobăm bugetul pentru evenimentul din primăvară?",
    options: [
      { id: "da", label: "Da" },
      { id: "nu", label: "Nu" },
      { id: "ab", label: "Mă abțin" },
    ],
    closes: addDays(t, 6),
    closed: false,
    cancelled: false,
    createdBy: "u-pres-bv",
    createdAt: addDays(t, -1) + "T10:00:00.000Z",
    votes: { "u-m2": "da" },
  });
  put("branches/Brașov/polls", "pl-closed", {
    title: "Data adunării generale de iarnă",
    options: [
      { id: "a", label: "12 decembrie" },
      { id: "b", label: "19 decembrie" },
    ],
    closes: addDays(t, -5),
    closed: false,
    cancelled: false,
    createdBy: "u-pres-bv",
    createdAt: addDays(t, -15) + "T10:00:00.000Z",
    votes: { "u-m1": "a", "u-m2": "a", "u-m3": "b" },
  });
  put("polls", "pn-open", {
    title: "Orașul conferinței naționale de anul viitor",
    options: [
      { id: "bv", label: "Brașov" },
      { id: "cj", label: "Cluj" },
      { id: "b", label: "București" },
    ],
    closes: addDays(t, 14),
    closed: false,
    cancelled: false,
    createdBy: "u-nat",
    createdAt: addDays(t, -1) + "T10:00:00.000Z",
    votes: {},
  });
  put("polls", "pn-closed", {
    title: "Cotizația națională pentru anul viitor",
    options: [
      { id: "keep", label: "Rămâne neschimbată" },
      { id: "up", label: "Crește" },
    ],
    closes: addDays(t, -9),
    closed: false,
    cancelled: false,
    createdBy: "u-nat",
    createdAt: addDays(t, -30) + "T10:00:00.000Z",
    votes: { "u-pres-bv": "keep", "u-pres-cj": "up" },
  });
  put("roles", "u-nat", { role: "national", branch: "Brașov", title: "Președinte național", since: "2026-11-01" });
  put("roles", "u-pres-bv", { role: "president", branch: "Brașov", title: "Președinte", since: "2026-11-01" });
  put("roles", "u-pres-cj", { role: "president", branch: "Cluj", title: "Președinte", since: "2026-11-01" });
  put("roles", "u-trez-bv", { role: "treasurer", branch: "Brașov", title: "Vicepreședinte trezorier", since: "2026-11-01" });
  put("roles", "u-board-bv", { role: "board", branch: "Brașov", title: "Vicepreședinte proiecte", since: "2026-11-01" });
  [
    ["u-nat", "Președinte național (probă)", "Brașov"],
    ["u-pres-cj", "Președinte Cluj (probă)", "Cluj"],
    ["u-board-bv", "Conducere Brașov (probă)", "Brașov"],
  ].forEach(function (x) {
    put("profiles", x[0], {
      name: x[1],
      branch: x[2],
      domain: "Alte domenii",
      firm: "",
      offer: "",
      consent: { directory: false, phone: false, email: false, offer: false, version: CONSENT_VERSION },
    });
    put("badges", x[0], { verified: true, active: true, validUntil: "2027-12-31", excluded: false, branch: x[2] });
  });
  put("profiles", "u-pres-bv", {
    name: "Iustin Măzărache",
    branch: "Brașov",
    domain: "Turism și HoReCa",
    firm: "Hillden",
    offer: "",
    consent: { directory: false, phone: false, email: false, offer: false, version: CONSENT_VERSION },
  });
  put("profiles", "u-trez-bv", {
    name: "Trezorier Brașov (probă)",
    branch: "Brașov",
    domain: "Contabilitate și finanțe",
    firm: "",
    offer: "",
    consent: { directory: false, phone: false, email: false, offer: false, version: CONSENT_VERSION },
  });
}
