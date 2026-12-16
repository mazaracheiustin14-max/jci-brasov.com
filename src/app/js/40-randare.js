/* Randarea paginii: antet, navigare, alegerea ecranului */
function tabsFor() {
  var rl = myRole().role;
  var ev = ["evenimente", "Evenimente", "cal"],
    vo = ["voturi", "Voturi", "vote"];
  if (rl === "mod") return [["structura", "Structură", "build"]];
  if (rl === "national") return [["director", "Director", "dir"], ev, vo, ["structura", "Structură", "build"]];
  var rc = canRecruit() ? [["recrutare", "Recrutare", "net"]] : [];
  var ct = canContacts() ? [["contacte", "Contacte", "dash"]] : [];
  if (rl === "board" || isLead()) return [["director", "Director", "dir"], ev, vo, ["filiala", "Filială", "build"]].concat(rc, ct);
  return [["director", "Director", "dir"], ev, vo, ["profil", "Profilul meu", "me"]];
}
function render() {
  var app = document.getElementById("app");
  if (S.mode === "login" || S.mode === "excluded" || S.mode === "needcred" || S.mode === "ui") return;
  if (rcHoldRender()) return;
  var ae = document.activeElement;
  if (ae && ae.closest && ae.closest("#main") && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) {
    S._stale = true;
    return;
  }
  if (document.getElementById("gateform") && S.D.profiles !== undefined && !myProfile() && needsGate()) {
    S._stale = true;
    return;
  }
  if (document.getElementById("loginform") && S.me && needsGate() && badgeState(badgeOf(S.me.id)) === "none" && !localClaim()) {
    S._stale = true;
    return;
  }
  S._stale = false;
  var waiting =
    S.mode === "ready" &&
    !S.err.profiles &&
    !S.err.roles &&
    (S.D.profiles === undefined ||
      (S.D.branchlist === undefined && !S.err.branchlist) ||
      S.D.roles === undefined ||
      S.D.badges === undefined ||
      (S.me && S.D["data/users/" + S.me.id] === undefined && !S.err["data/users/" + S.me.id]));
  if (S.mode === "loading" || waiting) {
    app.innerHTML =
      '<div class="gate"><div class="gate-top">' +
      logoHtml() +
      '</div><div class="gate-in"><h2>Se încarcă</h2><div class="skel" style="margin-top:16px"></div><div class="skel"></div><div class="skel"></div></div></div>';
    return;
  }
  if (S.mode === "error") {
    app.innerHTML =
      '<div class="gate"><div class="gate-top">' +
      logoHtml() +
      '</div><div class="gate-in" style="margin-top:120px"><h1>Nu am putut încărca datele</h1><p style="margin:12px 0">' +
      (S.server
        ? "Serverul nu a răspuns. Verifică conexiunea la internet, apoi încearcă din nou."
        : "Baza de date nu a răspuns. Verifică conexiunea la internet și că ești autentificat în claude.ai, apoi încearcă din nou.") +
      '</p><div class="sheet-acts"><button class="btn" data-act="restart">Reîncearcă</button>' +
      (S.server ? "" : '<button class="btn sec" data-act="demo">Mod demonstrativ</button>') +
      "</div></div></div>";
    return;
  }
  var r = myRole();
  var prof = myProfile();
  if (needsGate()) {
    var bd0 = badgeOf(S.me.id),
      bst = badgeState(bd0);
    if (bst === "excluded") {
      app.innerHTML = renderExcluded(bd0);
      return;
    }
    if (bst === "none" && S.server) {
      app.innerHTML =
        '<div class="gate"><div class="gate-top">' +
        logoHtml() +
        '</div><div class="gate-in" style="margin-top:120px"><h1>Contul nu este activ</h1><p style="margin:12px 0">Nu am găsit un cont activ pentru această sesiune. Ieși din cont și intră din nou cu un cod primit de la președintele filialei.</p><div class="sheet-acts"><button class="btn" data-act="logout">Ieși din cont</button></div></div></div>';
      return;
    }
    if (bst === "none") {
      var cl = localClaim();
      app.innerHTML = cl ? renderWaiting(cl) : renderLogin();
      if (!cl) bindLogin();
      return;
    }
    if (!prof) {
      app.innerHTML = renderGate();
      bindGate();
      return;
    }
  }
  var tabs = tabsFor();
  if (
    (S.tab !== "profil" || isMod()) &&
    !tabs.some(function (t) {
      return t[0] === S.tab;
    })
  )
    S.tab = tabs[0][0];
  var head = '<header class="top">' + logoHtml() + "";
  if (scopeBranches().length) head += '<span class="small" style="color:var(--hero-ink)">' + esc(r.branch) + "</span>";
  head +=
    '<button class="ibtn" data-act="theme" aria-label="Schimbă tema">' +
    svg("sun", 22) +
    "</button>" +
    (S.server ? '<button class="ibtn" data-act="logout" aria-label="Ieși din cont">' + svg("out", 22) + "</button>" : "") +
    (isMod()
      ? ""
      : '<button class="ibtn" data-act="goprofil" aria-label="Profilul meu"><span class="avatar">' +
        esc(initials(prof ? prof.name : roleTitle(r))) +
        "</span></button>") +
    "</header>";
  var demo = demoBarHtml();
  var nav =
    '<nav class="tabs" aria-label="Navigare">' +
    tabs
      .map(function (t) {
        return (
          '<button data-act="tab" data-id="' +
          t[0] +
          '"' +
          (S.tab === t[0] ? ' aria-current="page"' : "") +
          ">" +
          svg(t[2], 24) +
          "<span>" +
          esc(t[1]) +
          "</span></button>"
        );
      })
      .join("") +
    "</nav>";
  var body;
  if (S.tab === "director") body = vDirector();
  else if (S.tab === "profil") body = vProfile();
  else if (S.tab === "structura") body = vStructure();
  else if (S.tab === "evenimente") body = vEvents();
  else if (S.tab === "voturi") body = vVotes();
  else if (S.tab === "filiala") body = vBranch();
  else if (S.tab === "recrutare") body = vRecruit();
  else if (S.tab === "contacte") body = vContacts();
  else body = vDirector();
  var note =
    (S.note ? '<div class="notice">' + esc(S.note) + "</div>" : "") +
    (S.err.roles ? '<div class="notice">Nu am putut citi rolurile. Reîncarcă pagina; până atunci apari ca membru.</div>' : "");
  var prompt =
    isLead() && !prof && !(S.server && S.me.isOwner)
      ? '<div class="notice info">Profilul tău nu e completat. Deschide „Profilul meu” din avatarul din antet.</div>'
      : "";
  var scroll = window.scrollY;
  var inst = S.tab === "director" || S.tab === "profil" ? installHtml() : "";
  if (S.tab === "profil" && !isMod()) inst += pushHtml();
  app.innerHTML = head + demo + '<main id="main">' + note + prompt + inst + body + "</main>" + nav;
  window.scrollTo(0, scroll);
  bindMain();
  autoProcess();
}

/* ---- gate / profil ---- */
