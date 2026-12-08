# Banca Dorințelor (duminică, 20 decembrie 2026, Zărnești): pagina evenimentului pentru familii, legat de campania Dar din Dar.
# Rulează pe public/, DUPĂ cozonaci.py (folosește scheletul paginii /cozonaci). Idempotent, fără script inline nou, deci nu cere security.py.
#   python3 src/banca.py
# Generează /banca-dorintelor, worker/banca-cec.js (desenele cecului pentru bilet), assets/css/banca.css și assets/js/banca.js și adaugă pagina în sitemap.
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
.bd-hero{padding:48px 0 72px}
.bd-hero .wrap{display:grid;grid-template-columns:1fr 1.05fr;gap:56px;align-items:center}
.bd-hero .crumb{font-size:16px;color:#B9BBD6;margin-bottom:26px}
.bd-hero .crumb a{text-decoration:none}
.bd-hero .when{font-weight:700;color:#57BCBC;font-size:22px;margin-bottom:14px}
.bd-hero h1{font-size:clamp(52px,7vw,88px);line-height:1;margin-bottom:22px}
.bd-hero .sub{font-family:'Roboto Slab',Georgia,serif;font-weight:400;font-size:clamp(24px,3vw,32px);line-height:1.3;color:#fff;margin-bottom:20px}
.bd-hero .lead{color:#D9DAEA}
.bd-cec{container-type:inline-size;margin:0;align-self:start;margin-top:70px}
.bd-cec-in{position:relative;aspect-ratio:960/474;background:#EEF6FA;border-radius:2.4cqw;padding:1.7cqw;box-shadow:0 30px 70px -30px rgba(0,0,0,.8);color:#130F2D}
.bd-cec-b{position:relative;height:100%;border:.45cqw solid #3B8FCB;outline:.3cqw solid #7CC7C7;outline-offset:.25cqw;border-radius:1.2cqw;overflow:hidden;
 background:repeating-radial-gradient(circle at 0 50%,transparent 0 1.9cqw,rgba(87,188,188,.10) 1.9cqw 2.1cqw),linear-gradient(135deg,#F7FBFD,#E6F1F6)}
.bd-cec-b::before{content:"";position:absolute;inset:1cqw;border:.12cqw dashed #8E99A8;border-radius:.6cqw}
.bd-cec-b::after{content:"";position:absolute;left:34%;right:4.5%;bottom:5.5%;height:.3cqw;background:#EFC40F}
.bd-cec svg.ros{position:absolute;left:1.5%;top:17%;width:31%;height:auto;margin:0}
.bd-cec .zi{position:absolute;left:10.3%;top:38%;width:13.4%;aspect-ratio:1;border-radius:50%;background:#fff;border:.25cqw solid #130F2D;box-shadow:0 0 0 .5cqw #EEF6FA,0 0 0 .62cqw #8E99A8;display:grid;place-items:center;font-weight:800;font-size:3cqw;letter-spacing:-.02em}
.bd-cec .c{position:absolute;left:34%;right:4.5%;line-height:1.2}
.bd-cec .t{top:11%;font-family:'Roboto Slab',Georgia,serif;font-weight:800;font-size:3.7cqw;letter-spacing:.01em}
.bd-cec .nr{top:13.5%;left:auto;font-size:2cqw;color:#4A4862}
.bd-cec .suc{top:22.5%;font-size:2.15cqw;font-weight:700;color:#2F8FCF}
.bd-cec .l1{top:38%;font-size:2cqw;color:#4A4862}
.bd-cec .ord{top:42%;font-family:'Roboto Slab',Georgia,serif;font-style:italic;font-size:3.3cqw;color:#2B7FBF;padding:0 0 .5cqw 1.5cqw;border-bottom:.2cqw solid #130F2D}
.bd-cec .sum{top:55.5%;display:flex;align-items:center;gap:1.4cqw;font-size:2.1cqw;color:#4A4862}
.bd-cec .sum b{flex:1;background:#130F2D;color:#fff;font-family:'Roboto Slab',Georgia,serif;font-weight:500;font-size:2.5cqw;padding:.9cqw 1.6cqw;border-radius:.5cqw}
.bd-cec svg.sem{position:absolute;left:35%;top:66%;width:15%;height:auto;margin:0}
.bd-cec .semn{top:79%;right:auto;width:28%;border-top:.2cqw solid #130F2D;padding-top:.9cqw;font-size:1.75cqw;color:#4A4862}
.bd-cec svg.st{position:absolute;right:5.5%;top:56%;width:17.5%;height:auto;margin:0;transform:rotate(-9deg)}
.bd-facts{list-style:none;padding:0;margin:30px 0;display:grid;grid-template-columns:1fr;gap:12px;max-width:520px}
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
@media(max-width:860px){.bd section{padding:52px 0}.bd-cards,.bd-steps,.bd-don,.bd-facts{grid-template-columns:1fr}.bd-card{padding:34px 26px}.bd-form{padding:24px 20px}.bd-hero{padding:28px 0 52px}.bd-hero .wrap{grid-template-columns:1fr;gap:34px}.bd-cec{order:-1;margin-top:0}.bd-hero .when{font-size:19px}.bd-hero .btn{width:100%}}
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


CEC = '''<figure class="bd-cec" role="img" aria-label="Cec simbolic emis de Banca Dorințelor, sucursala Zărnești, pentru o după-amiază de Crăciun, 20 decembrie"><div class="bd-cec-in"><div class="bd-cec-b"><svg class="ros" viewBox="0 0 200 200" aria-hidden="true" fill="none" stroke-width="1.1" stroke-linejoin="round"><path d="M174.0,100.0 L176.9,100.7 L179.9,101.4 L182.8,102.2 L185.7,103.0 L188.6,103.9 L191.5,104.8 L194.4,105.8 L194.3,106.6 L191.3,107.2 L188.3,107.7 L185.3,108.2 L182.3,108.7 L179.4,109.0 L176.4,109.4 L173.4,109.7 L170.4,109.9 L167.4,110.1 L164.4,110.2 L161.4,110.3 L158.4,110.3 L155.5,110.3 L152.5,110.2 L152.4,110.7 L155.2,111.7 L157.9,112.8 L160.7,114.0 L163.4,115.2 L166.1,116.5 L168.8,117.8 L171.5,119.2 L174.1,120.6 L176.8,122.0 L179.4,123.5 L182.0,125.1 L184.6,126.7 L187.1,128.3 L189.6,130.0 L189.4,130.8 L186.3,130.6 L183.3,130.3 L180.3,130.0 L177.3,129.7 L174.3,129.3 L171.3,128.8 L168.4,128.3 L165.4,127.8 L162.5,127.2 L159.6,126.5 L156.7,125.8 L153.8,125.1 L150.9,124.3 L148.1,123.4 L147.8,123.9 L150.3,125.6 L152.6,127.4 L155.0,129.2 L157.3,131.1 L159.6,133.0 L161.9,135.0 L164.1,137.0 L166.3,139.0 L168.5,141.1 L170.6,143.3 L172.7,145.4 L174.8,147.6 L176.8,149.9 L178.8,152.2 L178.4,152.9 L175.5,151.9 L172.6,150.9 L169.8,149.8 L167.0,148.7 L164.2,147.5 L161.4,146.3 L158.7,145.0 L156.0,143.8 L153.3,142.4 L150.7,141.0 L148.0,139.6 L145.5,138.1 L142.9,136.6 L140.4,135.1 L140.0,135.4 L141.9,137.7 L143.7,140.1 L145.5,142.5 L147.3,144.9 L149.0,147.3 L150.7,149.8 L152.3,152.3 L153.9,154.9 L155.5,157.5 L157.0,160.1 L158.5,162.7 L159.9,165.4 L161.3,168.1 L162.6,170.8 L162.0,171.3 L159.5,169.7 L157.0,167.9 L154.5,166.2 L152.1,164.3 L149.7,162.5 L147.4,160.6 L145.0,158.7 L142.8,156.8 L140.5,154.8 L138.3,152.7 L136.2,150.7 L134.0,148.6 L131.9,146.5 L129.9,144.3 L129.5,144.6 L130.7,147.3 L131.9,150.0 L133.0,152.8 L134.1,155.6 L135.1,158.4 L136.1,161.2 L137.0,164.1 L137.9,167.0 L138.7,169.9 L139.5,172.8 L140.2,175.7 L140.9,178.6 L141.6,181.6 L142.2,184.6 L141.4,185.0 L139.4,182.7 L137.5,180.4 L135.6,178.0 L133.7,175.6 L131.8,173.2 L130.1,170.8 L128.3,168.4 L126.6,165.9 L125.0,163.4 L123.4,160.9 L121.8,158.3 L120.3,155.8 L118.8,153.2 L117.4,150.6 L117.0,150.7 L117.4,153.6 L117.8,156.6 L118.2,159.5 L118.5,162.5 L118.8,165.5 L119.0,168.5 L119.2,171.5 L119.3,174.5 L119.3,177.5 L119.3,180.5 L119.3,183.5 L119.2,186.6 L119.0,189.6 L118.8,192.6 L118.0,192.8 L116.7,190.1 L115.4,187.3 L114.2,184.6 L113.0,181.8 L111.8,179.0 L110.7,176.2 L109.7,173.4 L108.7,170.5 L107.7,167.7 L106.8,164.8 L106.0,162.0 L105.2,159.1 L104.4,156.2 L103.7,153.3 L103.3,153.4 L103.0,156.3 L102.6,159.3 L102.2,162.2 L101.7,165.2 L101.2,168.1 L100.6,171.1 L100.0,174.0 L99.3,176.9 L98.6,179.9 L97.8,182.8 L97.0,185.7 L96.1,188.6 L95.2,191.5 L94.2,194.4 L93.4,194.3 L92.8,191.3 L92.3,188.3 L91.8,185.3 L91.3,182.3 L91.0,179.4 L90.6,176.4 L90.3,173.4 L90.1,170.4 L89.9,167.4 L89.8,164.4 L89.7,161.4 L89.7,158.4 L89.7,155.5 L89.8,152.5 L89.3,152.4 L88.3,155.2 L87.2,157.9 L86.0,160.7 L84.8,163.4 L83.5,166.1 L82.2,168.8 L80.8,171.5 L79.4,174.1 L78.0,176.8 L76.5,179.4 L74.9,182.0 L73.3,184.6 L71.7,187.1 L70.0,189.6 L69.2,189.4 L69.4,186.3 L69.7,183.3 L70.0,180.3 L70.3,177.3 L70.7,174.3 L71.2,171.3 L71.7,168.4 L72.2,165.4 L72.8,162.5 L73.5,159.6 L74.2,156.7 L74.9,153.8 L75.7,150.9 L76.6,148.1 L76.1,147.8 L74.4,150.3 L72.6,152.6 L70.8,155.0 L68.9,157.3 L67.0,159.6 L65.0,161.9 L63.0,164.1 L61.0,166.3 L58.9,168.5 L56.7,170.6 L54.6,172.7 L52.4,174.8 L50.1,176.8 L47.8,178.8 L47.1,178.4 L48.1,175.5 L49.1,172.6 L50.2,169.8 L51.3,167.0 L52.5,164.2 L53.7,161.4 L55.0,158.7 L56.2,156.0 L57.6,153.3 L59.0,150.7 L60.4,148.0 L61.9,145.5 L63.4,142.9 L64.9,140.4 L64.6,140.0 L62.3,141.9 L59.9,143.7 L57.5,145.5 L55.1,147.3 L52.7,149.0 L50.2,150.7 L47.7,152.3 L45.1,153.9 L42.5,155.5 L39.9,157.0 L37.3,158.5 L34.6,159.9 L31.9,161.3 L29.2,162.6 L28.7,162.0 L30.3,159.5 L32.1,157.0 L33.8,154.5 L35.7,152.1 L37.5,149.7 L39.4,147.4 L41.3,145.0 L43.2,142.8 L45.2,140.5 L47.3,138.3 L49.3,136.2 L51.4,134.0 L53.5,131.9 L55.7,129.9 L55.4,129.5 L52.7,130.7 L50.0,131.9 L47.2,133.0 L44.4,134.1 L41.6,135.1 L38.8,136.1 L35.9,137.0 L33.0,137.9 L30.1,138.7 L27.2,139.5 L24.3,140.2 L21.4,140.9 L18.4,141.6 L15.4,142.2 L15.0,141.4 L17.3,139.4 L19.6,137.5 L22.0,135.6 L24.4,133.7 L26.8,131.8 L29.2,130.1 L31.6,128.3 L34.1,126.6 L36.6,125.0 L39.1,123.4 L41.7,121.8 L44.2,120.3 L46.8,118.8 L49.4,117.4 L49.3,117.0 L46.4,117.4 L43.4,117.8 L40.5,118.2 L37.5,118.5 L34.5,118.8 L31.5,119.0 L28.5,119.2 L25.5,119.3 L22.5,119.3 L19.5,119.3 L16.5,119.3 L13.4,119.2 L10.4,119.0 L7.4,118.8 L7.2,118.0 L9.9,116.7 L12.7,115.4 L15.4,114.2 L18.2,113.0 L21.0,111.8 L23.8,110.7 L26.6,109.7 L29.5,108.7 L32.3,107.7 L35.2,106.8 L38.0,106.0 L40.9,105.2 L43.8,104.4 L46.7,103.7 L46.6,103.3 L43.7,103.0 L40.7,102.6 L37.8,102.2 L34.8,101.7 L31.9,101.2 L28.9,100.6 L26.0,100.0 L23.1,99.3 L20.1,98.6 L17.2,97.8 L14.3,97.0 L11.4,96.1 L8.5,95.2 L5.6,94.2 L5.7,93.4 L8.7,92.8 L11.7,92.3 L14.7,91.8 L17.7,91.3 L20.6,91.0 L23.6,90.6 L26.6,90.3 L29.6,90.1 L32.6,89.9 L35.6,89.8 L38.6,89.7 L41.6,89.7 L44.5,89.7 L47.5,89.8 L47.6,89.3 L44.8,88.3 L42.1,87.2 L39.3,86.0 L36.6,84.8 L33.9,83.5 L31.2,82.2 L28.5,80.8 L25.9,79.4 L23.2,78.0 L20.6,76.5 L18.0,74.9 L15.4,73.3 L12.9,71.7 L10.4,70.0 L10.6,69.2 L13.7,69.4 L16.7,69.7 L19.7,70.0 L22.7,70.3 L25.7,70.7 L28.7,71.2 L31.6,71.7 L34.6,72.2 L37.5,72.8 L40.4,73.5 L43.3,74.2 L46.2,74.9 L49.1,75.7 L51.9,76.6 L52.2,76.1 L49.7,74.4 L47.4,72.6 L45.0,70.8 L42.7,68.9 L40.4,67.0 L38.1,65.0 L35.9,63.0 L33.7,61.0 L31.5,58.9 L29.4,56.7 L27.3,54.6 L25.2,52.4 L23.2,50.1 L21.2,47.8 L21.6,47.1 L24.5,48.1 L27.4,49.1 L30.2,50.2 L33.0,51.3 L35.8,52.5 L38.6,53.7 L41.3,55.0 L44.0,56.2 L46.7,57.6 L49.3,59.0 L52.0,60.4 L54.5,61.9 L57.1,63.4 L59.6,64.9 L60.0,64.6 L58.1,62.3 L56.3,59.9 L54.5,57.5 L52.7,55.1 L51.0,52.7 L49.3,50.2 L47.7,47.7 L46.1,45.1 L44.5,42.5 L43.0,39.9 L41.5,37.3 L40.1,34.6 L38.7,31.9 L37.4,29.2 L38.0,28.7 L40.5,30.3 L43.0,32.1 L45.5,33.8 L47.9,35.7 L50.3,37.5 L52.6,39.4 L55.0,41.3 L57.2,43.2 L59.5,45.2 L61.7,47.3 L63.8,49.3 L66.0,51.4 L68.1,53.5 L70.1,55.7 L70.5,55.4 L69.3,52.7 L68.1,50.0 L67.0,47.2 L65.9,44.4 L64.9,41.6 L63.9,38.8 L63.0,35.9 L62.1,33.0 L61.3,30.1 L60.5,27.2 L59.8,24.3 L59.1,21.4 L58.4,18.4 L57.8,15.4 L58.6,15.0 L60.6,17.3 L62.5,19.6 L64.4,22.0 L66.3,24.4 L68.2,26.8 L69.9,29.2 L71.7,31.6 L73.4,34.1 L75.0,36.6 L76.6,39.1 L78.2,41.7 L79.7,44.2 L81.2,46.8 L82.6,49.4 L83.0,49.3 L82.6,46.4 L82.2,43.4 L81.8,40.5 L81.5,37.5 L81.2,34.5 L81.0,31.5 L80.8,28.5 L80.7,25.5 L80.7,22.5 L80.7,19.5 L80.7,16.5 L80.8,13.4 L81.0,10.4 L81.2,7.4 L82.0,7.2 L83.3,9.9 L84.6,12.7 L85.8,15.4 L87.0,18.2 L88.2,21.0 L89.3,23.8 L90.3,26.6 L91.3,29.5 L92.3,32.3 L93.2,35.2 L94.0,38.0 L94.8,40.9 L95.6,43.8 L96.3,46.7 L96.7,46.6 L97.0,43.7 L97.4,40.7 L97.8,37.8 L98.3,34.8 L98.8,31.9 L99.4,28.9 L100.0,26.0 L100.7,23.1 L101.4,20.1 L102.2,17.2 L103.0,14.3 L103.9,11.4 L104.8,8.5 L105.8,5.6 L106.6,5.7 L107.2,8.7 L107.7,11.7 L108.2,14.7 L108.7,17.7 L109.0,20.6 L109.4,23.6 L109.7,26.6 L109.9,29.6 L110.1,32.6 L110.2,35.6 L110.3,38.6 L110.3,41.6 L110.3,44.5 L110.2,47.5 L110.7,47.6 L111.7,44.8 L112.8,42.1 L114.0,39.3 L115.2,36.6 L116.5,33.9 L117.8,31.2 L119.2,28.5 L120.6,25.9 L122.0,23.2 L123.5,20.6 L125.1,18.0 L126.7,15.4 L128.3,12.9 L130.0,10.4 L130.8,10.6 L130.6,13.7 L130.3,16.7 L130.0,19.7 L129.7,22.7 L129.3,25.7 L128.8,28.7 L128.3,31.6 L127.8,34.6 L127.2,37.5 L126.5,40.4 L125.8,43.3 L125.1,46.2 L124.3,49.1 L123.4,51.9 L123.9,52.2 L125.6,49.7 L127.4,47.4 L129.2,45.0 L131.1,42.7 L133.0,40.4 L135.0,38.1 L137.0,35.9 L139.0,33.7 L141.1,31.5 L143.3,29.4 L145.4,27.3 L147.6,25.2 L149.9,23.2 L152.2,21.2 L152.9,21.6 L151.9,24.5 L150.9,27.4 L149.8,30.2 L148.7,33.0 L147.5,35.8 L146.3,38.6 L145.0,41.3 L143.8,44.0 L142.4,46.7 L141.0,49.3 L139.6,52.0 L138.1,54.5 L136.6,57.1 L135.1,59.6 L135.4,60.0 L137.7,58.1 L140.1,56.3 L142.5,54.5 L144.9,52.7 L147.3,51.0 L149.8,49.3 L152.3,47.7 L154.9,46.1 L157.5,44.5 L160.1,43.0 L162.7,41.5 L165.4,40.1 L168.1,38.7 L170.8,37.4 L171.3,38.0 L169.7,40.5 L167.9,43.0 L166.2,45.5 L164.3,47.9 L162.5,50.3 L160.6,52.6 L158.7,55.0 L156.8,57.2 L154.8,59.5 L152.7,61.7 L150.7,63.8 L148.6,66.0 L146.5,68.1 L144.3,70.1 L144.6,70.5 L147.3,69.3 L150.0,68.1 L152.8,67.0 L155.6,65.9 L158.4,64.9 L161.2,63.9 L164.1,63.0 L167.0,62.1 L169.9,61.3 L172.8,60.5 L175.7,59.8 L178.6,59.1 L181.6,58.4 L184.6,57.8 L185.0,58.6 L182.7,60.6 L180.4,62.5 L178.0,64.4 L175.6,66.3 L173.2,68.2 L170.8,69.9 L168.4,71.7 L165.9,73.4 L163.4,75.0 L160.9,76.6 L158.3,78.2 L155.8,79.7 L153.2,81.2 L150.6,82.6 L150.7,83.0 L153.6,82.6 L156.6,82.2 L159.5,81.8 L162.5,81.5 L165.5,81.2 L168.5,81.0 L171.5,80.8 L174.5,80.7 L177.5,80.7 L180.5,80.7 L183.5,80.7 L186.6,80.8 L189.6,81.0 L192.6,81.2 L192.8,82.0 L190.1,83.3 L187.3,84.6 L184.6,85.8 L181.8,87.0 L179.0,88.2 L176.2,89.3 L173.4,90.3 L170.5,91.3 L167.7,92.3 L164.8,93.2 L162.0,94.0 L159.1,94.8 L156.2,95.6 L153.3,96.3 L153.4,96.7 L156.3,97.0 L159.3,97.4 L162.2,97.8 L165.2,98.3 L168.1,98.8 L171.1,99.4 L174.0,100.0Z" stroke="#2F8FCF"/><path d="M170.0,100.0 L167.6,100.6 L165.2,101.1 L162.8,101.6 L160.4,102.1 L157.9,102.5 L155.5,102.9 L153.1,103.2 L153.1,103.7 L155.4,104.4 L157.8,105.1 L160.1,105.8 L162.5,106.6 L164.8,107.4 L167.1,108.2 L169.4,109.1 L171.7,110.1 L174.0,111.1 L176.2,112.1 L178.5,113.1 L180.8,114.2 L183.0,115.4 L185.2,116.6 L185.1,117.3 L182.6,117.5 L180.1,117.7 L177.6,117.9 L175.1,118.0 L172.6,118.1 L170.1,118.1 L167.6,118.1 L165.1,118.1 L162.7,118.0 L160.2,117.8 L157.8,117.7 L155.3,117.4 L152.9,117.2 L150.5,116.9 L150.3,117.3 L152.4,118.6 L154.5,119.8 L156.6,121.2 L158.6,122.5 L160.7,123.9 L162.7,125.3 L164.7,126.8 L166.6,128.3 L168.6,129.8 L170.5,131.4 L172.4,133.0 L174.3,134.7 L176.2,136.3 L178.0,138.1 L177.7,138.7 L175.2,138.3 L172.7,137.9 L170.3,137.4 L167.8,136.8 L165.4,136.3 L163.0,135.7 L160.6,135.0 L158.2,134.3 L155.9,133.6 L153.5,132.8 L151.2,132.0 L148.9,131.2 L146.6,130.3 L144.4,129.4 L144.1,129.7 L145.8,131.5 L147.5,133.3 L149.2,135.1 L150.8,136.9 L152.4,138.8 L154.0,140.7 L155.5,142.6 L157.1,144.6 L158.5,146.6 L160.0,148.6 L161.4,150.6 L162.8,152.7 L164.2,154.8 L165.5,156.9 L165.0,157.5 L162.7,156.5 L160.5,155.4 L158.2,154.3 L156.0,153.1 L153.8,152.0 L151.6,150.7 L149.5,149.5 L147.4,148.2 L145.3,146.9 L143.2,145.6 L141.2,144.2 L139.2,142.8 L137.2,141.3 L135.3,139.8 L134.9,140.2 L136.1,142.3 L137.3,144.4 L138.4,146.6 L139.5,148.8 L140.6,151.0 L141.6,153.3 L142.6,155.5 L143.6,157.8 L144.5,160.1 L145.4,162.5 L146.2,164.8 L147.0,167.2 L147.8,169.6 L148.5,172.0 L147.9,172.4 L146.0,170.8 L144.1,169.2 L142.2,167.5 L140.3,165.8 L138.5,164.1 L136.7,162.4 L135.0,160.6 L133.3,158.8 L131.6,157.0 L130.0,155.2 L128.4,153.3 L126.8,151.4 L125.2,149.5 L123.7,147.6 L123.3,147.8 L123.9,150.2 L124.5,152.6 L125.0,155.0 L125.5,157.4 L126.0,159.8 L126.4,162.2 L126.8,164.7 L127.1,167.1 L127.4,169.6 L127.7,172.1 L127.9,174.6 L128.0,177.1 L128.2,179.6 L128.3,182.1 L127.5,182.3 L126.1,180.3 L124.7,178.2 L123.3,176.1 L121.9,174.0 L120.6,171.9 L119.3,169.8 L118.1,167.6 L116.9,165.4 L115.8,163.3 L114.7,161.1 L113.6,158.9 L112.6,156.6 L111.6,154.4 L110.6,152.1 L110.2,152.2 L110.1,154.7 L110.1,157.1 L110.0,159.6 L109.8,162.0 L109.6,164.5 L109.4,166.9 L109.1,169.4 L108.8,171.9 L108.5,174.3 L108.1,176.8 L107.6,179.2 L107.1,181.7 L106.6,184.1 L106.1,186.6 L105.3,186.6 L104.4,184.3 L103.6,181.9 L102.8,179.6 L102.0,177.2 L101.3,174.8 L100.6,172.4 L100.0,170.0 L99.4,167.6 L98.9,165.2 L98.4,162.8 L97.9,160.4 L97.5,157.9 L97.1,155.5 L96.8,153.1 L96.3,153.1 L95.6,155.4 L94.9,157.8 L94.2,160.1 L93.4,162.5 L92.6,164.8 L91.8,167.1 L90.9,169.4 L89.9,171.7 L88.9,174.0 L87.9,176.2 L86.9,178.5 L85.8,180.8 L84.6,183.0 L83.4,185.2 L82.7,185.1 L82.5,182.6 L82.3,180.1 L82.1,177.6 L82.0,175.1 L81.9,172.6 L81.9,170.1 L81.9,167.6 L81.9,165.1 L82.0,162.7 L82.2,160.2 L82.3,157.8 L82.6,155.3 L82.8,152.9 L83.1,150.5 L82.7,150.3 L81.4,152.4 L80.2,154.5 L78.8,156.6 L77.5,158.6 L76.1,160.7 L74.7,162.7 L73.2,164.7 L71.7,166.6 L70.2,168.6 L68.6,170.5 L67.0,172.4 L65.3,174.3 L63.7,176.2 L61.9,178.0 L61.3,177.7 L61.7,175.2 L62.1,172.7 L62.6,170.3 L63.2,167.8 L63.7,165.4 L64.3,163.0 L65.0,160.6 L65.7,158.2 L66.4,155.9 L67.2,153.5 L68.0,151.2 L68.8,148.9 L69.7,146.6 L70.6,144.4 L70.3,144.1 L68.5,145.8 L66.7,147.5 L64.9,149.2 L63.1,150.8 L61.2,152.4 L59.3,154.0 L57.4,155.5 L55.4,157.1 L53.4,158.5 L51.4,160.0 L49.4,161.4 L47.3,162.8 L45.2,164.2 L43.1,165.5 L42.5,165.0 L43.5,162.7 L44.6,160.5 L45.7,158.2 L46.9,156.0 L48.0,153.8 L49.3,151.6 L50.5,149.5 L51.8,147.4 L53.1,145.3 L54.4,143.2 L55.8,141.2 L57.2,139.2 L58.7,137.2 L60.2,135.3 L59.8,134.9 L57.7,136.1 L55.6,137.3 L53.4,138.4 L51.2,139.5 L49.0,140.6 L46.7,141.6 L44.5,142.6 L42.2,143.6 L39.9,144.5 L37.5,145.4 L35.2,146.2 L32.8,147.0 L30.4,147.8 L28.0,148.5 L27.6,147.9 L29.2,146.0 L30.8,144.1 L32.5,142.2 L34.2,140.3 L35.9,138.5 L37.6,136.7 L39.4,135.0 L41.2,133.3 L43.0,131.6 L44.8,130.0 L46.7,128.4 L48.6,126.8 L50.5,125.2 L52.4,123.7 L52.2,123.3 L49.8,123.9 L47.4,124.5 L45.0,125.0 L42.6,125.5 L40.2,126.0 L37.8,126.4 L35.3,126.8 L32.9,127.1 L30.4,127.4 L27.9,127.7 L25.4,127.9 L22.9,128.0 L20.4,128.2 L17.9,128.3 L17.7,127.5 L19.7,126.1 L21.8,124.7 L23.9,123.3 L26.0,121.9 L28.1,120.6 L30.2,119.3 L32.4,118.1 L34.6,116.9 L36.7,115.8 L38.9,114.7 L41.1,113.6 L43.4,112.6 L45.6,111.6 L47.9,110.6 L47.8,110.2 L45.3,110.1 L42.9,110.1 L40.4,110.0 L38.0,109.8 L35.5,109.6 L33.1,109.4 L30.6,109.1 L28.1,108.8 L25.7,108.5 L23.2,108.1 L20.8,107.6 L18.3,107.1 L15.9,106.6 L13.4,106.1 L13.4,105.3 L15.7,104.4 L18.1,103.6 L20.4,102.8 L22.8,102.0 L25.2,101.3 L27.6,100.6 L30.0,100.0 L32.4,99.4 L34.8,98.9 L37.2,98.4 L39.6,97.9 L42.1,97.5 L44.5,97.1 L46.9,96.8 L46.9,96.3 L44.6,95.6 L42.2,94.9 L39.9,94.2 L37.5,93.4 L35.2,92.6 L32.9,91.8 L30.6,90.9 L28.3,89.9 L26.0,88.9 L23.8,87.9 L21.5,86.9 L19.2,85.8 L17.0,84.6 L14.8,83.4 L14.9,82.7 L17.4,82.5 L19.9,82.3 L22.4,82.1 L24.9,82.0 L27.4,81.9 L29.9,81.9 L32.4,81.9 L34.9,81.9 L37.3,82.0 L39.8,82.2 L42.2,82.3 L44.7,82.6 L47.1,82.8 L49.5,83.1 L49.7,82.7 L47.6,81.4 L45.5,80.2 L43.4,78.8 L41.4,77.5 L39.3,76.1 L37.3,74.7 L35.3,73.2 L33.4,71.7 L31.4,70.2 L29.5,68.6 L27.6,67.0 L25.7,65.3 L23.8,63.7 L22.0,61.9 L22.3,61.3 L24.8,61.7 L27.3,62.1 L29.7,62.6 L32.2,63.2 L34.6,63.7 L37.0,64.3 L39.4,65.0 L41.8,65.7 L44.1,66.4 L46.5,67.2 L48.8,68.0 L51.1,68.8 L53.4,69.7 L55.6,70.6 L55.9,70.3 L54.2,68.5 L52.5,66.7 L50.8,64.9 L49.2,63.1 L47.6,61.2 L46.0,59.3 L44.5,57.4 L42.9,55.4 L41.5,53.4 L40.0,51.4 L38.6,49.4 L37.2,47.3 L35.8,45.2 L34.5,43.1 L35.0,42.5 L37.3,43.5 L39.5,44.6 L41.8,45.7 L44.0,46.9 L46.2,48.0 L48.4,49.3 L50.5,50.5 L52.6,51.8 L54.7,53.1 L56.8,54.4 L58.8,55.8 L60.8,57.2 L62.8,58.7 L64.7,60.2 L65.1,59.8 L63.9,57.7 L62.7,55.6 L61.6,53.4 L60.5,51.2 L59.4,49.0 L58.4,46.7 L57.4,44.5 L56.4,42.2 L55.5,39.9 L54.6,37.5 L53.8,35.2 L53.0,32.8 L52.2,30.4 L51.5,28.0 L52.1,27.6 L54.0,29.2 L55.9,30.8 L57.8,32.5 L59.7,34.2 L61.5,35.9 L63.3,37.6 L65.0,39.4 L66.7,41.2 L68.4,43.0 L70.0,44.8 L71.6,46.7 L73.2,48.6 L74.8,50.5 L76.3,52.4 L76.7,52.2 L76.1,49.8 L75.5,47.4 L75.0,45.0 L74.5,42.6 L74.0,40.2 L73.6,37.8 L73.2,35.3 L72.9,32.9 L72.6,30.4 L72.3,27.9 L72.1,25.4 L72.0,22.9 L71.8,20.4 L71.7,17.9 L72.5,17.7 L73.9,19.7 L75.3,21.8 L76.7,23.9 L78.1,26.0 L79.4,28.1 L80.7,30.2 L81.9,32.4 L83.1,34.6 L84.2,36.7 L85.3,38.9 L86.4,41.1 L87.4,43.4 L88.4,45.6 L89.4,47.9 L89.8,47.8 L89.9,45.3 L89.9,42.9 L90.0,40.4 L90.2,38.0 L90.4,35.5 L90.6,33.1 L90.9,30.6 L91.2,28.1 L91.5,25.7 L91.9,23.2 L92.4,20.8 L92.9,18.3 L93.4,15.9 L93.9,13.4 L94.7,13.4 L95.6,15.7 L96.4,18.1 L97.2,20.4 L98.0,22.8 L98.7,25.2 L99.4,27.6 L100.0,30.0 L100.6,32.4 L101.1,34.8 L101.6,37.2 L102.1,39.6 L102.5,42.1 L102.9,44.5 L103.2,46.9 L103.7,46.9 L104.4,44.6 L105.1,42.2 L105.8,39.9 L106.6,37.5 L107.4,35.2 L108.2,32.9 L109.1,30.6 L110.1,28.3 L111.1,26.0 L112.1,23.8 L113.1,21.5 L114.2,19.2 L115.4,17.0 L116.6,14.8 L117.3,14.9 L117.5,17.4 L117.7,19.9 L117.9,22.4 L118.0,24.9 L118.1,27.4 L118.1,29.9 L118.1,32.4 L118.1,34.9 L118.0,37.3 L117.8,39.8 L117.7,42.2 L117.4,44.7 L117.2,47.1 L116.9,49.5 L117.3,49.7 L118.6,47.6 L119.8,45.5 L121.2,43.4 L122.5,41.4 L123.9,39.3 L125.3,37.3 L126.8,35.3 L128.3,33.4 L129.8,31.4 L131.4,29.5 L133.0,27.6 L134.7,25.7 L136.3,23.8 L138.1,22.0 L138.7,22.3 L138.3,24.8 L137.9,27.3 L137.4,29.7 L136.8,32.2 L136.3,34.6 L135.7,37.0 L135.0,39.4 L134.3,41.8 L133.6,44.1 L132.8,46.5 L132.0,48.8 L131.2,51.1 L130.3,53.4 L129.4,55.6 L129.7,55.9 L131.5,54.2 L133.3,52.5 L135.1,50.8 L136.9,49.2 L138.8,47.6 L140.7,46.0 L142.6,44.5 L144.6,42.9 L146.6,41.5 L148.6,40.0 L150.6,38.6 L152.7,37.2 L154.8,35.8 L156.9,34.5 L157.5,35.0 L156.5,37.3 L155.4,39.5 L154.3,41.8 L153.1,44.0 L152.0,46.2 L150.7,48.4 L149.5,50.5 L148.2,52.6 L146.9,54.7 L145.6,56.8 L144.2,58.8 L142.8,60.8 L141.3,62.8 L139.8,64.7 L140.2,65.1 L142.3,63.9 L144.4,62.7 L146.6,61.6 L148.8,60.5 L151.0,59.4 L153.3,58.4 L155.5,57.4 L157.8,56.4 L160.1,55.5 L162.5,54.6 L164.8,53.8 L167.2,53.0 L169.6,52.2 L172.0,51.5 L172.4,52.1 L170.8,54.0 L169.2,55.9 L167.5,57.8 L165.8,59.7 L164.1,61.5 L162.4,63.3 L160.6,65.0 L158.8,66.7 L157.0,68.4 L155.2,70.0 L153.3,71.6 L151.4,73.2 L149.5,74.8 L147.6,76.3 L147.8,76.7 L150.2,76.1 L152.6,75.5 L155.0,75.0 L157.4,74.5 L159.8,74.0 L162.2,73.6 L164.7,73.2 L167.1,72.9 L169.6,72.6 L172.1,72.3 L174.6,72.1 L177.1,72.0 L179.6,71.8 L182.1,71.7 L182.3,72.5 L180.3,73.9 L178.2,75.3 L176.1,76.7 L174.0,78.1 L171.9,79.4 L169.8,80.7 L167.6,81.9 L165.4,83.1 L163.3,84.2 L161.1,85.3 L158.9,86.4 L156.6,87.4 L154.4,88.4 L152.1,89.4 L152.2,89.8 L154.7,89.9 L157.1,89.9 L159.6,90.0 L162.0,90.2 L164.5,90.4 L166.9,90.6 L169.4,90.9 L171.9,91.2 L174.3,91.5 L176.8,91.9 L179.2,92.4 L181.7,92.9 L184.1,93.4 L186.6,93.9 L186.6,94.7 L184.3,95.6 L181.9,96.4 L179.6,97.2 L177.2,98.0 L174.8,98.7 L172.4,99.4 L170.0,100.0Z" stroke="#57BCBC"/><circle cx="100" cy="100" r="47" stroke="#8E99A8" stroke-width=".6" stroke-dasharray="1 1.4"/></svg><span class="zi">20.12</span><span class="c t">BANCA DORINȚELOR</span><span class="c nr">Nr. 2026-1220</span><span class="c suc">Sucursala Zărnești, emis de JCI Brașov</span><span class="c l1">Plătiți la ordinul</span><span class="c ord">comunității JCI Brașov</span><span class="c sum">Suma de <b>o după-amiază de Crăciun</b></span><svg class="sem" viewBox="0 0 120 40" aria-hidden="true" fill="none" stroke="#130F2D" stroke-width="2" stroke-linecap="round"><path d="M4 28c10-10 18-12 22-2s12-4 20-14 10 12 18 14 14-22 24-20 6 8 8 10"/></svg><span class="c semn">Semnătura casierului</span><svg class="st" viewBox="0 0 120 120" aria-hidden="true"><defs><path id="bd-arc" d="M60 60m-44 0a44 44 0 1 1 88 0"/></defs><circle cx="60" cy="60" r="56" fill="none" stroke="#3B8FCB" stroke-width="3"/><circle cx="60" cy="60" r="40" fill="none" stroke="#3B8FCB" stroke-width="1.2"/><text font-family="Plus Jakarta Sans,sans-serif" font-size="7.6" font-weight="800" fill="#3B8FCB" letter-spacing=".3"><textPath href="#bd-arc" startOffset="50%" text-anchor="middle">APROBAT DE MOȘ CRĂCIUN</textPath></text><text x="60" y="70" text-anchor="middle" font-family="Roboto Slab,Georgia,serif" font-size="23" font-weight="800" fill="#3B8FCB">DEPUS</text></svg></div></div></figure>'''


def main_html():
    cards = ''.join('<article class="bd-card">%s<small>%s</small><h3>%s</h3><p>%s</p></article>' % (ICO[i], k, h, p) for i, k, h, p in CARDS)
    steps = ''.join('<li><span class="bd-stamp" aria-hidden="true">%s</span><div><h3>%s</h3><p>%s</p></div></li>' % s for s in STEPS)
    info = ''.join('<div><dt>%s</dt><dd>%s</dd></div>' % x for x in INFO)
    faq = ''.join('<details><summary>%s</summary><p>%s</p></details>' % x for x in FAQ)
    return '''<main class="bd">
<section class="bd-dark bd-hero"><div class="wrap">
  <div>
  <p class="crumb"><a href="./">Acasă</a> / <a href="eveniment">Evenimente</a> / Banca Dorințelor</p>
  <p class="when">Eveniment de Crăciun JCI Brașov</p>
  <h1>Banca Dorințelor</h1>
  <p class="sub">Depune o dorință. Retrage o amintire.</p>
  <p class="lead">Pentru o singură zi, clădirea istorică a fostei bănci din Zărnești își redeschide ghișeele. Copiii depun scrisori pentru Moș Crăciun și își pictează globulețul, iar părinții își ridică cozonacii și se cunosc la un vin fiert.</p>
  <ul class="bd-facts"><li><span>Când</span><b>Duminică, 20 decembrie, de la 16:00</b></li><li><span>Unde</span><b>Fosta BCR, Zărnești</b></li><li><span>Bilet</span><b>Donație de %(pret)d lei de adult, copiii gratuit</b></li></ul>
  <div class="bd-ctas"><a class="btn btn-blue" href="#inscriere">Înscrie familia</a><a class="btn btn-line" href="#libret">Cum funcționează</a></div>
  </div>
  %(cec)s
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
</main>''' % {'pret': PRET, 'cec': CEC, 'cards': cards, 'steps': steps, 'info': info, 'faq': faq, 'wa': WA}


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
    s = s.replace('banca-dorintelor">Banca Dorințelor</a></li><li>', 'banca-dorintelor" aria-current="page">Banca Dorințelor</a></li><li>')
    wr('banca-dorintelor.html', s)


def sitemap():
    s = rd('sitemap.xml')
    if '/banca-dorintelor' in s:
        return
    add = '  <url><loc>%s</loc><lastmod>2026-12-08</lastmod></url>\n' % URL
    wr('sitemap.xml', s.replace('  <url><loc>https://jci-brasov.com/despre</loc>', add + '  <url><loc>https://jci-brasov.com/despre</loc>', 1))


def links():
    # Meniul, subsolul și prima pagină (RO): legături către eveniment. Idempotent.
    for f in sorted(os.listdir(P)):
        if not f.endswith('.html') or f in ('app.html', 'aderare-k7m2x9qp.html'):
            continue
        s = rd(f)
        o = s
        cur = ' aria-current="page"' if f == 'banca-dorintelor.html' else ''
        if 'banca-dorintelor">Banca Dorințelor</a></li><li>' not in s and 'banca-dorintelor" aria-current="page">Banca Dorințelor</a></li><li>' not in s:
            s = re.sub(r'<li><a href="(/?)cozonaci"( aria-current="page")?>Cozonaci</a></li>',
                       lambda m: m.group(0) + '<li><a href="%sbanca-dorintelor"%s>Banca Dorințelor</a></li>' % (m.group(1), cur), s)
        if 'banca-dorintelor">Banca Dorințelor, 20 decembrie</a></li>' not in s:
            s = re.sub(r'<li><a href="(/?)cozonaci">Cozonaci de casă</a></li>',
                       lambda m: m.group(0) + '\n        <li><a href="%sbanca-dorintelor">Banca Dorințelor, 20 decembrie</a></li>' % m.group(1), s)
        if f == 'index.html' and 'href="banca-dorintelor">Banca Dorințelor, 20 decembrie</a></div>' not in s:
            s = s.replace('<a class="btn btn-blue" href="cozonaci">Vezi campania Dar din Dar</a></div>',
                          '<a class="btn btn-blue" href="cozonaci">Vezi campania Dar din Dar</a><a class="btn btn-ghost" href="banca-dorintelor">Banca Dorințelor, 20 decembrie</a></div>', 1)
        if s != o:
            wr(f, s)


def worker_parts():
    ros = re.search(r'<svg class="ros".*?</svg>', CEC, re.S).group(0)
    sem = re.search(r'<svg class="sem".*?</svg>', CEC, re.S).group(0)
    st = re.search(r'<svg class="st".*?</svg>', CEC, re.S).group(0)
    js = ('// Generat de src/banca.py: desenele cecului (rozeta, semnătura, ștampila) pentru biletul din worker/banca.js. Nu se editează de mână.\n'
          'export const ROS = %r;\nexport const SEM = %r;\n'
          'export const stamp = (t) => %r.replace("DEPUS", t).replace(/bd-arc/g, "bd-arc-" + t.length).replace(\'font-size="23"\', \'font-size="\' + (t.length > 5 ? 19 : 23) + \'"\');\n' % (ros, sem, st))
    open(os.path.join(ROOT, 'worker', 'banca-cec.js'), 'w', encoding='utf8').write(js)


if __name__ == '__main__':
    worker_parts()
    wr('assets/css/banca.css', CSS)
    wr('assets/js/banca.js', JS)
    page()
    links()
    sitemap()
    print('banca: gata')
