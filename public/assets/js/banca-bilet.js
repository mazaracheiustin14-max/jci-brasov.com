// Banca Dorințelor, biletul familiei (worker/banca.js): butonul de calendar potrivit telefonului și, imediat după înscriere,
// deschiderea calendarului după 3 secunde, o singură dată. Un site nu poate scrie în calendar fără confirmarea omului.
(function () {
  var b = document.getElementById('cal-main'), alt = document.getElementById('cal-alt');
  if (!b) return;
  var ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && !/Chrome|Firefox|Edg/.test(ua));
  var gcal = b.href, ics = b.getAttribute('data-ics');
  if (apple) {
    b.href = ics; b.removeAttribute('target');
    alt.href = gcal; alt.target = '_blank'; alt.rel = 'noopener'; alt.textContent = 'Google Calendar';
  }
  var box = document.getElementById('cal-auto'), key = 'banca-cal:' + location.pathname, seen = false;
  try { seen = !!sessionStorage.getItem(key); } catch (e) {}
  if (!box || !b.getAttribute('data-auto') || seen) return;
  try { sessionStorage.setItem(key, '1'); } catch (e) {}
  var n = 3, out = document.getElementById('cal-n'), t;
  box.hidden = false;
  document.getElementById('cal-stop').addEventListener('click', function (e) { e.preventDefault(); clearInterval(t); box.hidden = true; });
  t = setInterval(function () {
    n -= 1; out.textContent = n;
    if (n > 0) return;
    clearInterval(t); box.hidden = true;
    location.href = apple ? ics : gcal;
  }, 1000);
})();
