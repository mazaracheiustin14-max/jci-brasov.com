# Banca Dorințelor (duminică, 20 decembrie 2026, Zărnești): pagina evenimentului pentru familii, legat de campania Dar din Dar.
# Rulează pe public/, DUPĂ cozonaci.py (folosește scheletul paginii /cozonaci). Idempotent, fără script inline nou, deci nu cere security.py.
#   python3 src/banca.py
# Generează /banca-dorintelor, assets/css/banca.css și assets/js/banca.js și adaugă pagina în sitemap.
# Formularul trimite la /api/banca (worker/banca.js): bilet cu QR, donație de 50 lei de adult (copiii gratuit), pe Revolut sau numerar la intrare.
# Prețul și linkul de Revolut se schimbă în două locuri: aici (PRET, REVOLUT) și în worker/banca.js (PRET_ADULT, REVOLUT).
# Titlurile folosesc Roboto Slab (assets/fonts/roboto-slab-*): Arvo, fontul de citate al site-ului, nu are ă, ș și ț.
import os, re, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'public') + '/'
WA = 'https://chat.whatsapp.com/KAzFP6u8oMZDeslr1SfsNs'
REVOLUT = 'https://revolut.me/iustinmazarache'
PRET = 50
URL = 'https://jci-brasov.com/banca-dorintelor'
TITLE = 'Banca Dorințelor: Crăciun pentru familii, 20 decembrie, Zărnești | JCI Brașov'
DESC = 'Duminică, 20 decembrie 2026, de la ora 16:00, în clădirea istorică a fostei BCR din Zărnești: scrisori pentru Moș Crăciun, atelier de globulețe și vin fiert pentru părinți. Bilet: donație de 50 lei de adult, copiii intră gratuit.'


def rd(p):
    return open(P + p, encoding='utf8').read()


def wr(p, s):
    open(P + p, 'w', encoding='utf8').write(s)


def ver(s):
    return hashlib.sha256(s.encode('utf8')).hexdigest()[:8]


CSS = """/* Banca Dorințelor (src/banca.py) */
@font-face{font-family:'Roboto Slab';src:url(/assets/fonts/roboto-slab-latin-wght-normal.woff2) format('woff2');font-weight:100 900;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F,U+20AC}
@font-face{font-family:'Roboto Slab';src:url(/assets/fonts/roboto-slab-latin-ext-wght-normal.woff2) format('woff2');font-weight:100 900;font-display:swap;unicode-range:U+0100-02AF,U+0218-021B,U+1E00-1EFF}
.bd{--ink:#130F2D;--body:#3F3D56;--mist:#F2F7FA;--edge:#D5E3EC;--teal-ink:#2F9C9C;background:#fff;color:var(--body);font-size:19px;line-height:1.6}
.bd section{padding:72px 0}
.bd .wrap{max-width:1080px}
.bd h1,.bd h2,.bd h3{font-family:'Roboto Slab',Georgia,serif;font-weight:800;color:var(--ink);letter-spacing:-.01em;text-transform:none;text-align:left;margin:0}
.bd h2{font-size:clamp(34px,4.4vw,48px);line-height:1.08;margin-bottom:22px}
.bd h2::before{content:"";display:block;width:72px;height:4px;background:#EFC40F;margin-bottom:28px}
.bd h3{font-size:clamp(25px,3vw,30px);line-height:1.15;margin-bottom:12px}
.bd p{margin:0 0 16px;color:inherit}
.bd a{color:inherit}
.bd .lead{font-size:20px;max-width:36em}
.bd-mist{background:var(--mist)}
.bd-dark{background:#130F2D;color:#E7E8F3}
.bd-dark h1,.bd-dark h2,.bd-dark h3{color:#fff}
.bd .btn{font-size:18px;font-weight:700;padding:18px 30px;border-radius:14px;justify-content:center;text-decoration:none}
.bd .btn-blue{background:#0097D7;color:#fff}
.bd .btn-line{background:transparent;border:2px solid #0097D7;color:var(--ink)}
.bd-dark .btn-line{color:#fff}
.bd-hero{padding:56px 0 72px}
.bd-hero .crumb{font-size:14px;color:#A9ABC8;margin-bottom:22px}
.bd-hero .when{font-weight:700;color:#57BCBC;letter-spacing:.02em;margin-bottom:14px}
.bd-hero h1{font-size:clamp(46px,7vw,84px);line-height:1;margin-bottom:22px}
.bd-hero .lead{color:#D9DAEA}
.bd-facts{list-style:none;padding:0;margin:30px 0;display:grid;grid-template-columns:repeat(3,1fr);gap:14px;max-width:820px}
.bd-facts li{border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:16px 18px;background:rgba(255,255,255,.04)}
.bd-facts span{display:block;font-size:13px;font-weight:700;letter-spacing:.06em;color:#57BCBC;text-transform:uppercase}
.bd-facts b{display:block;color:#fff;font-size:18px;line-height:1.3;margin-top:4px}
.bd-ctas{display:flex;gap:14px;flex-wrap:wrap}
.bd-cards{display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:40px}
.bd-card{background:#fff;border:1px solid var(--edge);border-radius:22px;padding:40px 36px}
.bd-card svg{width:60px;height:60px;display:block;margin-bottom:22px}
.bd-card small{display:block;font-size:17px;font-weight:700;color:var(--teal-ink);margin-bottom:6px}
.bd-card p{margin:0}
.bd-quote{font-family:'Roboto Slab',Georgia,serif;font-weight:400;font-size:clamp(22px,2.8vw,28px);line-height:1.4;color:#D9DAEA;border-left:4px solid #EFC40F;padding:4px 0 4px 26px;margin:30px 0 40px;max-width:28em}
.bd-steps{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:1fr 1fr;gap:22px}
.bd-steps li{display:flex;gap:26px;align-items:center;border:1px solid rgba(255,255,255,.16);border-radius:20px;padding:28px}
.bd-stamp{flex:none;width:92px;height:92px;border:2px solid #57BCBC;border-radius:50%;display:grid;place-items:center;color:#57BCBC;font-size:13px;font-weight:800;letter-spacing:.04em;transform:rotate(-8deg)}
.bd-steps h3{font-size:24px;margin-bottom:6px}
.bd-steps p{margin:0;color:#D9DAEA;font-size:18px}
.bd-don{display:grid;grid-template-columns:1.1fr 1fr;gap:40px;align-items:start}
.bd-price{background:#130F2D;color:#fff;border-radius:22px;padding:34px;border:1px solid #130F2D}
.bd-price .n{font-family:'Roboto Slab',Georgia,serif;font-weight:800;font-size:64px;line-height:1;color:#fff}
.bd-price .n small{font-size:22px;font-weight:600;font-family:inherit}
.bd-price p{color:#D9DAEA;font-size:17px;margin:12px 0 0}
.bd-price .free{color:#EFC40F;font-weight:700}
.bd-ways{list-style:none;padding:0;margin:22px 0 0;display:grid;gap:14px}
.bd-ways li{background:#fff;border:1px solid var(--edge);border-radius:16px;padding:18px 20px}
.bd-ways b{display:block;color:var(--ink)}
.bd-fine{font-size:16px;color:#5C5A72}
.bd-list{padding-left:22px;margin:0 0 30px}
.bd-list li{margin:8px 0}
.bd-form{background:#fff;border:1px solid var(--edge);border-radius:22px;padding:36px;max-width:760px;display:grid;gap:26px}
.bd-form label,.bd-form legend{display:block;font-weight:700;color:var(--ink);font-size:20px;margin-bottom:10px;padding:0}
.bd-form input[type=text],.bd-form input[type=tel],.bd-form input[type=email],.bd-form input[type=number],.bd-form textarea{width:100%;font:inherit;color:var(--ink);background:#fff;border:2px solid var(--edge);border-radius:14px;padding:16px 18px}
.bd-form input:focus,.bd-form textarea:focus{outline:none;border-color:#0097D7}
.bd-form textarea{min-height:120px;resize:vertical}
.bd-form .hint{font-size:16px;color:#5C5A72;margin:8px 0 0}
.bd-form fieldset{border:0;padding:0;margin:0}
.bd-form label.bd-opt{display:inline-flex;align-items:center;gap:14px;border:2px solid var(--edge);border-radius:14px;padding:14px 22px;margin:0 12px 12px 0;font-weight:500;font-size:19px;cursor:pointer;color:var(--ink)}
.bd-form label.bd-opt input{width:24px;height:24px;flex:none;accent-color:#0097D7;margin:0;padding:0}
.bd-form label.bd-chk{display:flex;gap:16px;align-items:flex-start;font-weight:400;font-size:18px;color:var(--body);margin:0}
.bd-form label.bd-chk input{width:26px;height:26px;flex:none;margin:3px 0 0;padding:0;accent-color:#0097D7}
.bd-total{background:var(--mist);border:1px solid var(--edge);border-radius:16px;padding:18px 20px;color:var(--ink)}
.bd-total b{font-family:'Roboto Slab',Georgia,serif;font-size:30px;display:block;line-height:1.2}
.bd-form .btn{width:100%;border:0;cursor:pointer;font-family:inherit}
.bd-form .hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.bd-info{margin:0}
.bd-info div{border-bottom:1px solid var(--edge);padding:26px 0}
.bd-info dt{color:#0087C1;font-weight:700;font-size:21px;margin-bottom:6px}
.bd-info dd{margin:0;color:var(--ink);font-size:21px}
.bd-faq{margin-top:10px}
.bd-faq details{border-bottom:1px solid var(--edge);padding:26px 0}
.bd-faq details:first-child{border-top:1px solid var(--edge)}
.bd-faq summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;gap:20px;font-weight:700;font-size:21px;color:var(--ink)}
.bd-faq summary::-webkit-details-marker{display:none}
.bd-faq summary::after{content:"+";color:#0097D7;font-size:30px;line-height:1;font-weight:400}
.bd-faq details[open] summary::after{content:"\\2013"}
.bd-faq p{margin:14px 0 0;max-width:40em}
.bd-end{text-align:center}
.bd-end h2{text-align:center;max-width:16em;margin-inline:auto}
.bd-end h2::before{display:none}
.bd-end p{max-width:32em;margin-inline:auto}
.bd-end .bd-ctas{flex-direction:column;align-items:center;margin:34px 0 28px}
.bd-end .contact{font-size:19px;margin:0}
.bd-end .contact a{display:block;text-decoration:none;padding:4px 0}
@media(max-width:860px){.bd section{padding:52px 0}.bd-cards,.bd-steps,.bd-don,.bd-facts{grid-template-columns:1fr}.bd-card{padding:34px 26px}.bd-form{padding:24px 20px}.bd-hero{padding:36px 0 52px}.bd-hero .btn{width:100%}}
@media(max-width:420px){.bd-steps li{gap:18px;padding:22px}.bd-stamp{width:78px;height:78px;font-size:11px}.bd-form label.bd-opt{display:flex;margin-right:0}}
"""

JS = """// Banca Dorințelor: totalul donației din formular și verificarea câmpurilor (src/banca.py)
(function () {
  var f = document.getElementById('bd-form');
  if (!f) return;
  var PRET = %d, a = f.elements.adulti, out = document.getElementById('bd-total'), msg = f.querySelector('.form-msg');
  function total() {
    var n = Math.max(1, Math.min(10, parseInt(a.value, 10) || 1));
    out.innerHTML = '<b>' + (n * PRET) + ' lei</b>' + n + (n === 1 ? ' adult' : ' adulți') + ' x ' + PRET + ' lei. Copiii intră gratuit.';
  }
  a.addEventListener('input', total);
  total();
  f.addEventListener('submit', function (e) {
    var bad = [];
    if (f.elements.nume.value.trim().length < 3) bad.push('numele părintelui');
    if (f.elements.telefon.value.replace(/\\D/g, '').length < 9) bad.push('telefonul');
    if (!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}$/.test(f.elements.email.value.trim())) bad.push('adresa de e-mail');
    if ((parseInt(f.elements.copii.value, 10) || 0) > 0 && !f.elements.varste.value.trim()) bad.push('vârstele copiilor');
    if (!f.elements.acord.checked) bad.push('acordul pentru prelucrarea datelor');
    if (!bad.length) return;
    e.preventDefault();
    msg.textContent = 'Mai lipsesc: ' + bad.join(', ') + '.';
    msg.className = 'form-msg err show';
    msg.scrollIntoView({ block: 'center' });
  });
})();
""" % PRET

S = 'fill="none" stroke="#0097D7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"'
ICO = {
    'plic': '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y="12" width="52" height="38" rx="5" %s/><path d="M8 16l24 20 24-20" %s/><circle cx="50" cy="48" r="8" fill="#57BCBC"/></svg>' % (S, S),
    'glob': '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="26" y="6" width="12" height="9" rx="2" fill="#57BCBC"/><circle cx="32" cy="37" r="21" %s/><path d="M12 36c12 9 28 9 40 0" fill="none" stroke="#57BCBC" stroke-width="3" stroke-linecap="round"/></svg>' % S,
    'cozonac': '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M6 46c0-18 10-30 26-30s26 12 26 30z" %s/><path d="M4 52h56" %s/><path d="M18 36c5-5 9 5 14 0s9 5 14 0" fill="none" stroke="#57BCBC" stroke-width="3" stroke-linecap="round"/></svg>' % (S, S),
    'pahar': '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M16 8h32l-4 24a12 12 0 0 1-24 0z" %s/><path d="M32 44v14M22 58h20" %s/><path d="M19 20h26" fill="none" stroke="#57BCBC" stroke-width="3" stroke-linecap="round"/></svg>' % (S, S),
}

CARDS = [
    ('plic', 'Pentru copii', 'Ghișeul de Depuneri', 'Copiii scriu scrisoarea pentru Moș Crăciun și o depun la ghișeu. Primesc o chitanță ștampilată, iar scrisoarea pleacă spre Polul Nord.'),
    ('glob', 'Pentru copii', 'Monetăria de globulețe', 'Un atelier de creație unde fiecare copil își pictează globulețul. Fiecare iese o monedă de colecție unică, de pus în brad acasă.'),
    ('cozonac', 'Pentru părinți', 'Ghișeul de Retrageri', 'Aici îți ridici cozonacul comandat prin campania <a href="cozonaci">Dar din Dar</a>. Ai deja comanda pregătită, doar o încasezi.'),
    ('pahar', 'Pentru părinți', 'Salonul Consiliului', 'Un colț pentru adulți, cu vin fiert și networking. Cât timp cei mici pictează, voi cunoașteți alți părinți și antreprenori din zonă.'),
]
STEPS = [
    ('INTRARE', 'Deschizi contul', 'Primești libretul și numele tău trece în registrul băncii.'),
    ('DEPUS', 'Depui dorința', 'Scrisoarea pentru Moș Crăciun intră la ghișeu și primește ștampila.'),
    ('EMIS', 'Bați moneda', 'Pictezi globulețul la monetărie și îl iei acasă.'),
    ('APROBAT', 'Încasezi amintirea', 'Cu libretul plin primești o surpriză la ieșire.'),
]
INFO = [
    ('Data', 'Duminică, 20 decembrie 2026'),
    ('Intrare', 'De la ora 16:00'),
    ('Locul', 'Clădirea istorică a fostei BCR, Zărnești'),
    ('Bilet', 'Donație de %d lei de adult. Copiii intră gratuit.' % PRET),
    ('Pentru cine', 'Părinți și copii, familii din Zărnești, Brașov și împrejurimi'),
    ('Organizator', 'JCI Brașov'),
]
FAQ = [
    ('Cât costă biletul?', 'Biletul este o donație de %d lei pentru fiecare adult. Copiii intră gratuit. Donezi pe Revolut, după înscriere, sau în numerar, la intrare.' % PRET),
    ('Trebuie să am cozonac comandat ca să vin?', 'Nu. Evenimentul este deschis tuturor familiilor înscrise. Dacă ai comandat cozonac prin Dar din Dar, îl ridici la Ghișeul de Retrageri.'),
    ('Ce vârstă trebuie să aibă copiii?', 'Nu există o limită de vârstă. Scrie vârstele în formular, ca să pregătim atelierul pe măsura lor. Copiii rămân în grija părinților pe toată durata evenimentului.'),
    ('Trebuie să aduc materiale pentru atelier?', 'Nu. Globulețele, culorile și pensulele sunt pregătite de noi.'),
    ('Trebuie să mă înscriu?', 'Da. Locurile la atelier sunt limitate, iar libretele se pregătesc pe baza înscrierilor. După înscriere primești biletul cu cod QR, pe care îl arăți la intrare.'),
    ('Cum aflu noutățile?', 'Intră în comunitatea JCI Brașov de pe WhatsApp. Acolo anunțăm programul atelierelor și detaliile despre ridicarea cozonacilor.'),
]


def main_html():
    cards = ''.join('<article class="bd-card">%s<small>%s</small><h3>%s</h3><p>%s</p></article>' % (ICO[i], k, h, p) for i, k, h, p in CARDS)
    steps = ''.join('<li><span class="bd-stamp" aria-hidden="true">%s</span><div><h3>%s</h3><p>%s</p></div></li>' % s for s in STEPS)
    info = ''.join('<div><dt>%s</dt><dd>%s</dd></div>' % x for x in INFO)
    faq = ''.join('<details><summary>%s</summary><p>%s</p></details>' % x for x in FAQ)
    return '''<main class="bd">
<section class="bd-dark bd-hero"><div class="wrap">
  <p class="crumb"><a href="./">JCI Brașov</a> / Banca Dorințelor</p>
  <p class="when">Duminică, 20 decembrie 2026, de la ora 16:00, Zărnești</p>
  <h1>Banca Dorințelor</h1>
  <p class="lead">Pentru o singură după-amiază, clădirea istorică a fostei BCR din Zărnești se redeschide ca bancă de Crăciun. Copiii depun scrisori și bat globulețe, părinții își retrag cozonacii și se cunosc la un vin fiert.</p>
  <ul class="bd-facts"><li><span>Când</span><b>20 decembrie, de la 16:00</b></li><li><span>Unde</span><b>Fosta BCR, Zărnești</b></li><li><span>Bilet</span><b>Donație de %(pret)d lei de adult, copiii gratuit</b></li></ul>
  <div class="bd-ctas"><a class="btn btn-blue" href="#inscriere">Înscrie familia</a><a class="btn btn-line" href="#libret">Cum funcționează</a></div>
</div></section>
<section class="bd-mist" id="ghisee"><div class="wrap">
  <h2>Patru ghișee, o singură după-amiază</h2>
  <p class="lead">Fiecare ghișeu are rolul lui: două pentru cei mici, două pentru părinți.</p>
  <div class="bd-cards">%(cards)s</div>
</div></section>
<section class="bd-dark" id="libret"><div class="wrap">
  <h2>Cum funcționează libretul</h2>
  <p class="lead">La intrare, fiecare copil primește un libret de economii al dorințelor. Îl duce de la un ghișeu la altul și strânge ștampile. Un libret plin înseamnă o după-amiază de Crăciun trăită până la capăt.</p>
  <p class="bd-quote">Ca într-o bancă adevărată, doar că dobânda se plătește în bucurie.</p>
  <ol class="bd-steps">%(steps)s</ol>
</div></section>
<section id="donatie"><div class="wrap bd-don">
  <div>
    <h2>Biletul este o donație</h2>
    <p class="lead">Intrarea la Banca Dorințelor se face pe baza unei donații, care susține campania <a href="cozonaci">Dar din Dar</a>. Alegi cum donezi atunci când înscrii familia.</p>
    <ul class="bd-ways">
      <li><b>Pe Revolut</b>După înscriere primești biletul, cu butonul de donație. La detaliile plății scrii „Banca Dorințelor” și numele de pe bilet.</li>
      <li><b>În numerar, la intrare</b>Arăți codul QR de pe bilet și donezi pe loc, la primul ghișeu.</li>
    </ul>
  </div>
  <div class="bd-price"><p class="n">%(pret)d <small>lei de adult</small></p><p class="free">Copiii intră gratuit.</p><p>Donațiile sunt colectate de JCI Brașov, prin președintele organizației, Iustin Mazarache.</p></div>
</div></section>
<section class="bd-mist" id="inscriere"><div class="wrap">
  <h2>Deschide-ți contul la Banca Dorințelor</h2>
  <p class="lead">Înscrie familia ca să știm câte librete, globulețe și căni de vin fiert pregătim. Durează un minut.</p>
  <ul class="bd-list"><li>Primești pe e-mail biletul cu cod QR.</li><li>Fiecare copil înscris are libretul gata la intrare.</li><li>Locurile la atelier sunt limitate, așa că înscrierea contează.</li></ul>
  <form class="bd-form" id="bd-form" method="POST" action="/api/banca" novalidate>
    <div class="form-msg" role="alert"></div>
    <div><label for="bd-nume">Numele părintelui</label><input type="text" id="bd-nume" name="nume" autocomplete="name" maxlength="120" required></div>
    <div><label for="bd-tel">Telefon</label><input type="tel" id="bd-tel" name="telefon" autocomplete="tel" placeholder="07xx xxx xxx" maxlength="40" required></div>
    <div><label for="bd-email">E-mail</label><input type="email" id="bd-email" name="email" autocomplete="email" maxlength="160" required><p class="hint">Aici primești biletul cu cod QR.</p></div>
    <div><label for="bd-adulti">Câți adulți vin?</label><input type="number" id="bd-adulti" name="adulti" min="1" max="10" value="1" inputmode="numeric" required></div>
    <div><label for="bd-copii">Câți copii vin?</label><input type="number" id="bd-copii" name="copii" min="0" max="10" value="1" inputmode="numeric" required></div>
    <div><label for="bd-varste">Vârstele copiilor</label><input type="text" id="bd-varste" name="varste" placeholder="ex. 5 și 8 ani" maxlength="120"><p class="hint">Ne ajută să pregătim atelierul pe măsura lor.</p></div>
    <fieldset><legend>Ai comandat cozonac prin Dar din Dar?</legend>
      <label class="bd-opt"><input type="radio" name="cozonac" value="da"> Da, îl ridic la eveniment</label>
      <label class="bd-opt"><input type="radio" name="cozonac" value="nu" checked> Nu</label></fieldset>
    <fieldset><legend>Cum donezi pentru bilet?</legend>
      <label class="bd-opt"><input type="radio" name="plata" value="revolut" checked> Pe Revolut, după înscriere</label>
      <label class="bd-opt"><input type="radio" name="plata" value="numerar"> În numerar, la intrare</label>
      <div class="bd-total" id="bd-total" aria-live="polite"><b>%(pret)d lei</b>1 adult x %(pret)d lei. Copiii intră gratuit.</div></fieldset>
    <div><label for="bd-mesaj">Ceva ce ar trebui să știm?</label><textarea id="bd-mesaj" name="mesaj" placeholder="Opțional" maxlength="1000"></textarea></div>
    <label class="bd-chk"><input type="checkbox" name="acord" value="1" required><span>Sunt de acord cu prelucrarea datelor pentru organizarea evenimentului, conform <a href="/confidentialitate">politicii de confidențialitate</a>.</span></label>
    <label class="bd-chk"><input type="checkbox" name="acord_marketing" value="1"><span>Vreau să aflu și despre alte evenimente JCI Brașov.</span></label>
    <div class="hp" aria-hidden="true"><label for="bd-hp">Nu completa</label><input type="text" id="bd-hp" name="_honey" tabindex="-1" autocomplete="off"></div>
    <button class="btn btn-blue" type="submit">Trimite înscrierea</button>
  </form>
</div></section>
<section id="informatii"><div class="wrap">
  <h2>Informații practice</h2>
  <dl class="bd-info">%(info)s</dl>
</div></section>
<section id="intrebari" style="padding-top:0"><div class="wrap">
  <h2>Întrebări frecvente</h2>
  <div class="bd-faq">%(faq)s</div>
</div></section>
<section class="bd-mist bd-end"><div class="wrap">
  <h2>Ghișeele se deschid o singură zi</h2>
  <p class="lead">Înscrie familia acum și intră în comunitatea JCI Brașov ca să afli primul programul atelierelor și cum îți ridici cozonacul.</p>
  <div class="bd-ctas"><a class="btn btn-blue" href="#inscriere">Înscrie familia</a><a class="btn btn-line" href="%(wa)s" target="_blank" rel="noopener">Intră în comunitate</a></div>
  <p class="contact"><a href="tel:+40790827426">+40 790 827 426</a><a href="mailto:contact@jci-brasov.com">contact@jci-brasov.com</a></p>
</div></section>
</main>''' % {'pret': PRET, 'cards': cards, 'steps': steps, 'info': info, 'faq': faq, 'wa': WA}


def page():
    s = rd('cozonaci.html')
    old_title = re.search(r'<title>(.*?)</title>', s).group(1)
    old_desc = re.search(r'<meta name="description" content="(.*?)">', s).group(1)
    s = s.replace(old_title, TITLE).replace(old_desc, DESC)
    s = s.replace('https://jci-brasov.com/cozonaci', URL)
    s = re.sub(r'<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n', '', s)
    s = s.replace('<meta property="og:locale:alternate" content="en_GB">\n', '')
    s = re.sub(r'https://jci-brasov\.com/assets/img/cozonaci/og-cozonaci\.jpg', 'https://jci-brasov.com/assets/img/og-jci-brasov.jpg', s)
    s = re.sub(r'(<meta property="og:image:alt" content=")[^"]*', r'\g<1>JCI Brașov', s)
    ld = ('<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Event", "name": "Banca Dorințelor", "startDate": "2026-12-20T16:00:00+02:00", '
          '"eventStatus": "https://schema.org/EventScheduled", "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode", '
          '"location": {"@type": "Place", "name": "Clădirea istorică a fostei BCR", "address": {"@type": "PostalAddress", "addressLocality": "Zărnești", "addressRegion": "Brașov", "addressCountry": "RO"}}, '
          '"description": "%s", "organizer": {"@type": "Organization", "name": "JCI Brașov", "url": "https://jci-brasov.com/"}, "url": "%s", '
          '"offers": {"@type": "Offer", "price": "%d", "priceCurrency": "RON", "url": "%s#inscriere", "availability": "https://schema.org/InStock"}}</script>' % (DESC, URL, PRET, URL))
    s = re.sub(r'<script type="application/ld\+json">.*?</script>', lambda m: ld, s, count=1, flags=re.S)
    s = re.sub(r'<link rel="stylesheet" href="/assets/css/cozonaci\.css[^>]*>\n', '', s)
    s = re.sub(r'<link rel="preload" as="image" href="/assets/img/cozonaci/[^>]*>\n', '', s)
    s = re.sub(r'<script src="/assets/js/cozonaci\.js[^>]*></script>\n', '', s)
    s = s.replace('</head>', '<link rel="preload" href="/assets/fonts/roboto-slab-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>\n'
                  '<link rel="stylesheet" href="/assets/css/banca.css?v=%s">\n<script src="/assets/js/banca.js?v=%s" defer></script>\n</head>' % (ver(CSS), ver(JS)), 1)
    s = s.replace(' aria-current="page"', '')
    s = s.replace('href="en/proiecte"', 'href="en/"')
    s = re.sub(r'<main.*?</main>', lambda m: main_html(), s, count=1, flags=re.S)
    wr('banca-dorintelor.html', s)


def sitemap():
    s = rd('sitemap.xml')
    if '/banca-dorintelor' in s:
        return
    add = '  <url><loc>%s</loc><lastmod>2026-12-08</lastmod></url>\n' % URL
    wr('sitemap.xml', s.replace('  <url><loc>https://jci-brasov.com/despre</loc>', add + '  <url><loc>https://jci-brasov.com/despre</loc>', 1))


if __name__ == '__main__':
    wr('assets/css/banca.css', CSS)
    wr('assets/js/banca.js', JS)
    page()
    sitemap()
    print('banca: gata')
