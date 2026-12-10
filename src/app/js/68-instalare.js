/* Instalare pe ecranul principal. Android/Chrome: evenimentul beforeinstallprompt; iPhone: nu există prompt, deci doar instrucțiunea.
   Ascuns când aplicația rulează deja instalată (display-mode standalone) și după „Ascunde” (30 de zile). Piese: .notice, .acts, .btn. */
function instStandalone() {
  try {
    return !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;
  } catch (e) {
    return false;
  }
}
function instIos() {
  var ua = window.navigator.userAgent || "";
  return /iPhone|iPad|iPod/.test(ua) || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
}
function instHidden() {
  var t = parseInt(lsGet("jcib-install-hide") || "0", 10);
  return t > 0 && Date.now() - t < 30 * 86400000;
}
function installHtml() {
  if (instStandalone() || instHidden()) return "";
  var prompt = !!S._ip;
  if (!prompt && !instIos()) return "";
  return (
    '<div class="notice info" id="install"><b>Instalează aplicația</b><p style="margin-top:4px">' +
    (prompt ? "Pictograma JIB pe ecranul principal deschide direct aplicația." : '1. În Safari, apăsați butonul de meniu din bara de adresă (trei linii sau trei puncte).<br>2. Apăsați Partajare.<br>3. Derulați și alegeți Adaugă pe ecranul principal.<br>Dacă opțiunea lipsește, deschideți întâi pagina în Safari.') +
    '</p><div class="acts">' +
    (prompt ? '<button class="btn sm" data-act="install">Instalează aplicația</button>' : "") +
    '<button class="btn sm sec" data-act="installhide">Ascunde</button></div></div>'
  );
}
window.addEventListener("beforeinstallprompt", function (ev) {
  ev.preventDefault();
  S._ip = ev;
  schedule();
});
window.addEventListener("appinstalled", function () {
  S._ip = null;
  schedule();
});
async function instAct(act) {
  if (act === "installhide") {
    lsSet("jcib-install-hide", String(Date.now()));
    render();
    return true;
  }
  if (act !== "install") return false;
  var ev = S._ip;
  if (!ev) return true;
  S._ip = null;
  try {
    ev.prompt();
    await ev.userChoice;
  } catch (e) {}
  render();
  return true;
}
