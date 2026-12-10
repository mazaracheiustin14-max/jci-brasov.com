/* Notificări pe telefon (Web Push). Cererea de permisiune se face doar la apăsarea butonului. Pe iPhone merg doar în aplicația instalată
   pe ecranul principal (iOS 16.4 sau mai nou). Service worker-ul (sw.js, scope /app/) are doar push și notificationclick.
   Abonamentul se leagă de cont pe server (POST /api/app/push); ieșirea din cont îl șterge. Piese: .notice, .acts, .btn. */
function pnSupported() {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}
function pnKey(b64) {
  var t = b64.replace(/-/g, "+").replace(/_/g, "/");
  var bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  var a = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
}
async function pnReg() {
  return navigator.serviceWorker.getRegistration("/app/");
}
/* Pagina /app nu e sub scope-ul /app/, deci navigator.serviceWorker.ready nu s-ar rezolva: se așteaptă activarea direct. */
function pnActive(reg) {
  return new Promise(function (res) {
    var w = reg.installing || reg.waiting || reg.active;
    if (!w || w.state === "activated") return res();
    w.addEventListener("statechange", function () {
      if (w.state === "activated") res();
    });
  });
}
/* Starea: demo | ios | none | denied | off | on. Se stabilește o dată și se reîmprospătează după acțiuni. */
async function pnCheck() {
  S._pnState = "none";
  if (!S.server) S._pnState = "demo";
  else if (!pnSupported()) S._pnState = instIos() && !instStandalone() ? "ios" : "none";
  else if (Notification.permission === "denied") S._pnState = "denied";
  else {
    try {
      var reg = await pnReg();
      var sub = reg ? await reg.pushManager.getSubscription() : null;
      S._pnState = sub ? "on" : "off";
      if (sub) svPost("/api/app/push", { op: "subscribe", sub: sub.toJSON() }); /* leagă din nou abonamentul de sesiunea curentă */
    } catch (e) {
      S._pnState = "off";
    }
  }
  schedule();
}
function pushHtml() {
  if (S._pnState === undefined) {
    S._pnState = "none";
    pnCheck();
    return "";
  }
  var st = S._pnState,
    txt,
    btn = "";
  if (st === "none") return "";
  var what = "voturi și evenimente noi din filială" + (canRecruit() ? " și cereri noi de contactat" : "");
  if (st === "ios")
    txt =
      "Notificările pe iPhone funcționează doar în aplicația instalată pe ecranul principal. Instalați mai întâi aplicația: în Safari, apăsați butonul de meniu din bara de adresă, apoi Partajare și Adaugă pe ecranul principal.";
  else if (st === "denied")
    txt = "Notificările sunt blocate în setările telefonului sau ale browserului. Permiteți-le de acolo, apoi reveniți aici.";
  else if (st === "on") {
    txt = "Notificările sunt active pe acest telefon: " + what + ".";
    btn = '<button class="btn sm sec" data-act="pushtest">Trimite o notificare de test</button><button class="btn sm sec" data-act="pushoff">Dezactivează notificările</button>';
  } else {
    txt = "Primiți o notificare pe telefon pentru " + what + ".";
    btn = '<button class="btn sm" data-act="pushon">Activează notificările</button>';
  }
  return (
    '<div class="notice info" id="pushbox"><b>Notificări pe telefon</b><p style="margin-top:4px">' +
    esc(txt) +
    "</p>" +
    (btn ? '<div class="acts">' + btn + "</div>" : "") +
    "</div>"
  );
}
async function pnOn() {
  if (!S.server) {
    toast("În modul demonstrativ, notificările nu se pot activa.");
    return;
  }
  try {
    var perm = await Notification.requestPermission();
    if (perm !== "granted") {
      S._pnState = perm === "denied" ? "denied" : "off";
      render();
      return;
    }
    var reg = await navigator.serviceWorker.register("/app/sw.js", { scope: "/app/" });
    await pnActive(reg);
    var k = await svPost("/api/app/push", { op: "key" });
    if (k.status !== 200 || !k.body || !k.body.key) throw new Error("cheie");
    var old = await reg.pushManager.getSubscription();
    if (old) await old.unsubscribe();
    var sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pnKey(k.body.key) });
    var r = await svPost("/api/app/push", { op: "subscribe", sub: sub.toJSON() });
    if (r.status !== 200) {
      await sub.unsubscribe();
      throw new Error("abonare");
    }
    S._pnState = "on";
    toast("Notificările sunt active pe acest telefon.");
  } catch (e) {
    toast("Nu am putut activa notificările. Încearcă din nou.");
  }
  render();
}
async function pnTest() {
  var r;
  try {
    r = await svPost("/api/app/push", { op: "test" });
  } catch (e) {
    r = { status: 0 };
  }
  var b = r.body || {};
  if (r.status === 429) toast("Prea multe încercări. Reveniți peste o oră.");
  else if (r.status === 200 && b.sent > 0) toast("Notificarea a fost trimisă. Ar trebui să apară în câteva secunde.");
  else toast("Notificarea nu a putut fi trimisă (cod " + (b.status != null ? b.status : r.status === 200 ? 0 : r.status || 0) + ").");
}
async function pnOff() {
  try {
    var reg = await pnReg();
    var sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      await svPost("/api/app/push", { op: "unsubscribe", endpoint: sub.endpoint });
      await sub.unsubscribe();
    }
    S._pnState = "off";
    toast("Notificările au fost dezactivate.");
  } catch (e) {
    toast("Nu am putut dezactiva notificările. Încearcă din nou.");
  }
  render();
}
/* La ieșirea din cont, abonamentul din browser se renunță (serverul îl șterge oricum după sesiune). */
async function pnDropLocal() {
  try {
    if (!S.server || !pnSupported()) return;
    var reg = await pnReg();
    var sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) await sub.unsubscribe();
  } catch (e) {}
}
async function pnAct(act) {
  if (act === "pushon") {
    await pnOn();
    return true;
  }
  if (act === "pushtest") {
    await pnTest();
    return true;
  }
  if (act === "pushoff") {
    await pnOff();
    return true;
  }
  return false;
}
/* Apăsarea pe o notificare cu aplicația deja deschisă: service worker-ul trimite fila dorită (de exemplu /app#voturi). */
try {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", function (ev) {
      var go = ev.data && typeof ev.data.go === "string" ? ev.data.go.split("#")[1] : "";
      if (
        go &&
        S.mode === "ready" &&
        tabsFor().some(function (t) {
          return t[0] === go;
        })
      ) {
        S.tab = go;
        location.hash = go;
        render();
      }
    });
    if (navigator.serviceWorker.startMessages) navigator.serviceWorker.startMessages();
  }
} catch (e) {}
