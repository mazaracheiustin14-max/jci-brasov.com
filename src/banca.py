# Banca Dorințelor (sâmbătă, 19 decembrie 2026, ora 14:00, Zărnești): pagina evenimentului pentru familii, legat de campania Dar din Dar.
#   python3 src/banca.py        (idempotent; rulează după cozonaci.py, fiindcă leagă pagina în meniul celorlalte pagini)
# Sursa paginii este src/banca-sursa.html, macheta trimisă de Iustin pe 8 dec 2026; s-a schimbat în ea doar data (inițial 20 decembrie, ora 16:00). Pagina publicată e macheta
# plus strictul necesar ca să meargă pe site (vezi page()): fonturi găzduite local, scriptul mutat în assets/js/banca.js (regulile de
# securitate ale site-ului nu admit script în pagină), formularul legat la /api/banca și elementele donației (50 lei de adult, copiii gratuit).
# Pagina are antetul și subsolul ei, din machetă, nu pe cele ale site-ului.
# Scrie și worker/banca-cec.js: desenele cecului (rozeta, semnătura, ștampila) pentru biletul din worker/banca.js. PNG-urile pentru
# e-mail se refac cu src/banca_img.py. Prețul și linkul de Revolut stau în două locuri: aici (PRET) și în worker/banca.js.
# Arvo, fontul machetei, nu are ă, ș și ț: pentru aceste litere urmează în listă Roboto Slab (assets/fonts/roboto-slab-*).
import os, re, math, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'public') + '/'
PRET = 50
MAPS = 'https://share.google/p5r0pgFc3Oh4AcxTB'  # locația, linkul trimis de Iustin; același în worker/banca.js
URL = 'https://jci-brasov.com/banca-dorintelor'
DESC = 'Banca Dorințelor: eveniment de Crăciun pentru părinți și copii, sâmbătă 19 decembrie, de la ora 14:00, în clădirea istorică a fostei BCR din Zărnești.'
SERIF = "Arvo,'Roboto Slab',Georgia,serif"


def rd(p):
    return open(P + p, encoding='utf8').read()


def wr(p, s):
    open(P + p, 'w', encoding='utf8').write(s)


def ver(s):
    return hashlib.sha256(s.encode('utf8')).hexdigest()[:8]


def sub1(s, a, b):
    assert s.count(a) == 1, (a[:70], s.count(a))
    return s.replace(a, b)


FONTS = """<style>
@font-face{font-family:Arvo;src:url(/assets/fonts/arvo-latin-400-normal.woff2) format('woff2');font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:Arvo;src:url(/assets/fonts/arvo-latin-400-italic.woff2) format('woff2');font-weight:400;font-style:italic;font-display:swap}
@font-face{font-family:Arvo;src:url(/assets/fonts/arvo-latin-700-normal.woff2) format('woff2');font-weight:700;font-style:normal;font-display:swap}
@font-face{font-family:'Roboto Slab';src:url(/assets/fonts/roboto-slab-latin-ext-wght-normal.woff2) format('woff2');font-weight:100 900;font-display:swap;unicode-range:U+0100-02AF,U+0218-021B,U+1E00-1EFF}
@font-face{font-family:'Roboto Slab';src:url(/assets/fonts/roboto-slab-latin-wght-normal.woff2) format('woff2');font-weight:100 900;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F,U+20AC}
@font-face{font-family:'Plus Jakarta Sans';src:url(/assets/fonts/plus-jakarta-sans-latin-wght-normal.woff2) format('woff2');font-weight:200 800;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F,U+20AC}
@font-face{font-family:'Plus Jakarta Sans';src:url(/assets/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2) format('woff2');font-weight:200 800;font-display:swap;unicode-range:U+0100-02AF,U+0218-021B,U+1E00-1EFF}
.don{border:1.5px solid var(--line);border-radius:8px;padding:12px 16px;margin-top:10px;color:var(--mut);font-size:15px}
.don b{display:block;font:700 26px/1.2 %s;color:var(--blue)}
.hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
</style>""" % SERIF


def page():
    s = open(os.path.join(ROOT, 'src', 'banca-sursa.html'), encoding='utf8').read()
    # 1. Fonturi locale în loc de Google Fonts; literele românești ale titlurilor din Roboto Slab
    s = re.sub(r'<link rel="preconnect" href="https://fonts\.googleapis\.com">\n<link rel="preconnect"[^\n]*\n<link href="https://fonts\.googleapis\.com[^\n]*\n', lambda m: FONTS + '\n', s)
    assert 'fonts.googleapis' not in s
    s = s.replace('Arvo,Georgia,serif', SERIF).replace('font-family="Arvo,serif"', 'font-family="Arvo,Roboto Slab,serif"')
    s = re.sub(r'Arvo,serif', lambda m: SERIF, s)
    # 2. Antetul documentului: adresă canonică, imagine de distribuire, iconiță, date structurate
    ld = ('<script type="application/ld+json">{"@context": "https://schema.org", "@type": "Event", "name": "Banca Dorințelor", "startDate": "2026-12-19T14:00:00+02:00", '
          '"eventStatus": "https://schema.org/EventScheduled", "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode", '
          '"location": {"@type": "Place", "name": "Clădirea istorică a fostei BCR", "address": {"@type": "PostalAddress", "addressLocality": "Zărnești", "addressRegion": "Brașov", "addressCountry": "RO"}}, '
          '"description": "%s", "organizer": {"@type": "Organization", "name": "JCI Brașov", "url": "https://jci-brasov.com/"}, "url": "%s", '
          '"offers": {"@type": "Offer", "price": "%d", "priceCurrency": "RON", "url": "%s#inscriere", "availability": "https://schema.org/InStock"}}</script>' % (DESC, URL, PRET, URL))
    s = sub1(s, '<meta property="og:locale" content="ro_RO">',
             '<meta property="og:locale" content="ro_RO">\n<meta property="og:type" content="website">\n<meta property="og:url" content="%s">\n'
             '<meta property="og:image" content="https://jci-brasov.com/assets/img/banca/og-banca.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
             '<meta name="twitter:card" content="summary_large_image">\n<link rel="canonical" href="%s">\n'
             '<link rel="icon" href="/favicon.ico" sizes="any">\n<link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png">\n<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">\n%s' % (URL, URL, ld))
    # 3. Fără cod executat din atribute (regulile de securitate ale site-ului)
    s, n = re.subn(r' onerror="[^"]*"', '', s)
    assert n == 2
    # 4. Meniul: pagina are intrarea ei, ca pe restul site-ului
    s = sub1(s, '      <a href="https://jci-brasov.com/eveniment" aria-current="page">Evenimente</a>',
             '      <a href="https://jci-brasov.com/banca-dorintelor" aria-current="page">Banca Dorințelor</a>\n      <a href="https://jci-brasov.com/eveniment">Evenimente</a>')
    # 5. Donația: 50 lei de adult, copiii gratuit
    s = sub1(s, '        <li><b>Unde</b>Fosta BCR, Zărnești</li>', '        <li><b>Unde</b>Fosta BCR, Zărnești</li>\n        <li><b>Bilet</b>Donație de %d lei de adult, copiii gratuit</li>' % PRET)
    s = sub1(s, '        <div><dt>Locul</dt><dd>Clădirea istorică a fostei BCR, Zărnești</dd></div>',
             '        <div><dt>Locul</dt><dd>Clădirea istorică a fostei BCR, Zărnești<br><a href="%s" target="_blank" rel="noopener">Cum ajung la locație</a></dd></div>\n        <div><dt>Bilet</dt><dd>Donație de %d lei de adult. Copiii intră gratuit.</dd></div>' % (MAPS, PRET))
    s = sub1(s, '      <details><summary>Trebuie să am cozonac comandat ca să vin?</summary>',
             '      <details><summary>Cât costă biletul?</summary><p>Biletul este o donație de %d lei pentru fiecare adult, iar copiii intră gratuit. Donezi pe Revolut, după înscriere, sau în numerar, la intrare. '
             'Donațiile sunt colectate de JCI Brașov, prin președintele organizației, Iustin Mazarache.</p></details>\n'
             '      <details><summary>Trebuie să am cozonac comandat ca să vin?</summary>' % PRET)
    s = sub1(s, '        <li>Primești confirmarea pe e-mail.</li>', '        <li>Primești confirmarea pe e-mail, cu biletul și codul QR.</li>')
    s = sub1(s, '      <a class="btn g" href="https://chat.whatsapp.com/KAzFP6u8oMZDeslr1SfsNs">Intră în comunitate</a>',
             '      <a class="btn g" href="https://chat.whatsapp.com/KAzFP6u8oMZDeslr1SfsNs">Intră în comunitate</a>\n      <a class="btn g" href="%s" target="_blank" rel="noopener">Cum ajung la locație</a>' % MAPS)
    s = sub1(s, '        <a class="btn g" href="#ghisee">Ce găsești la bancă</a>',
             '        <a class="btn g" href="#ghisee">Ce găsești la bancă</a>\n        <a class="btn g" href="%s" target="_blank" rel="noopener">Cum ajung la locație</a>' % MAPS)
    # 6. Formularul: trimite la /api/banca (worker/banca.js), care răspunde cu biletul
    s = sub1(s, '<form class="frm" id="frm" novalidate>', '<form class="frm" id="frm" method="POST" action="/api/banca" novalidate>')
    for a, b in (('name="varste_copii"', 'name="varste" maxlength="120"'), ('name="observatii"', 'name="mesaj" maxlength="1000"'),
                 ('name="acord_date" required', 'name="acord" value="1" required'), ('name="newsletter"', 'name="acord_marketing" value="1"')):
        s = sub1(s, a, b)
    s = sub1(s, '      <div class="fl full"><label for="f-obs">',
             '      <fieldset class="fl full"><legend>Cum donezi pentru bilet?</legend>\n'
             '        <div class="opts"><label><input type="radio" name="plata" value="revolut" checked> Pe Revolut, după înscriere</label><label><input type="radio" name="plata" value="numerar"> În numerar, la intrare</label></div>\n'
             '        <div class="don" id="don" aria-live="polite"><b>%d lei</b>1 adult x %d lei. Copiii intră gratuit.</div>\n'
             '      </fieldset>\n'
             '      <div class="hp" aria-hidden="true"><label for="f-hp">Nu completa</label><input type="text" id="f-hp" name="_honey" tabindex="-1" autocomplete="off"></div>\n'
             '      <div class="fl full"><label for="f-obs">' % (PRET, PRET))
    # 7. Scriptul din pagină trece în assets/js/banca.js
    m = re.search(r'<script>\n(\{\n.*\n\})\n</script>\n</body>', s, re.S)
    js = script(m.group(1))
    wr('assets/js/banca.js', js)
    s = s[:m.start()] + '<script src="/assets/js/banca.js?v=%s"></script>\n</body>' % ver(js) + s[m.end():]
    assert '<script>' not in s
    wr('banca-dorintelor.html', s)


def script(js):
    """Scriptul machetei, neschimbat până la formular; partea de formular validează ca în machetă și lasă trimiterea obișnuită către /api/banca."""
    a = js.index('  // FORMULAR DE ÎNSCRIERE')
    b = js.index('  const frm = document.getElementById')
    c = js.index("  frm.addEventListener('submit'")
    d = js.index("  frm.addEventListener('input'")
    form = '''  // FORMULAR DE ÎNSCRIERE: validarea din machetă, apoi trimitere obișnuită la /api/banca, care răspunde cu biletul familiei.
''' + js[b:c].replace('f.acord_date', 'f.acord') + '''  const don = document.getElementById('don');
  const total = () => {
    const n = Math.max(1, Math.min(10, parseInt(frm.elements.adulti.value, 10) || 1));
    don.innerHTML = '<b>' + n * %d + ' lei</b>' + n + (n === 1 ? ' adult' : ' adulți') + ' x %d lei. Copiii intră gratuit.';
  };
  frm.elements.adulti.addEventListener('input', total); total();
  frm.addEventListener('submit', e => {
    msg.className = 'msg full'; msg.textContent = '';
    if (!check()) { e.preventDefault(); frm.querySelector('[aria-invalid=true]')?.focus(); return; }
    sub.textContent = 'Se trimite…';
    setTimeout(() => { sub.disabled = true; }, 0);
  });
  window.addEventListener('pageshow', () => { sub.disabled = false; sub.textContent = 'Trimite înscrierea'; });
''' % (PRET, PRET) + js[d:]
    out = '// Banca Dorințelor: scriptul din macheta paginii (src/banca-sursa.html), mutat aici de src/banca.py. Nu se editează de mână.\n' + js[:a] + form + '\n'
    assert 'ENDPOINT' not in out and 'acord_date' not in out
    return out


# ---------- desenele cecului, pentru bilet (worker/banca-cec.js) și pentru PNG-urile din e-mail (src/banca_img.py) ----------
def rozeta():
    out = ''
    for k, col in enumerate(('#0097D7', '#57BCBC')):
        R, r, n = (62, 9, 22) if k else (82, 13, 30)
        pts = []
        for i in range(721):
            t = i / 720 * math.pi * 2
            rad = R + r * math.sin(n * t)
            pts.append('%.1f,%.1f' % (rad * math.cos(t), rad * math.sin(t)))
        out += '<polyline points="%s" fill="none" stroke="%s" stroke-width="1"/>' % (' '.join(pts), col)
    for a in range(36):
        out += '<ellipse rx="44" ry="16" transform="rotate(%d)" fill="none" stroke="#130F2D" stroke-width=".45" opacity=".35"/>' % (a * 5)
    out += '<circle r="38" fill="#ffffff"/><circle r="38" fill="none" stroke="#130F2D" stroke-width="1"/>'
    out += '<text y="7" text-anchor="middle" font-family="Arvo,Roboto Slab,serif" font-weight="700" font-size="20" fill="#130F2D">19.12</text>'
    return '<svg class="ros" viewBox="-97 -97 194 194" aria-hidden="true">%s</svg>' % out


SEM = '<svg class="sem" viewBox="230 224 100 26" aria-hidden="true"><path d="M236 244 c10 -18 18 6 28 -6 s14 -14 22 0 s12 6 22 -8 s10 4 18 2" fill="none" stroke="#130F2D" stroke-width="1.6"/></svg>'
STAMP = ('<svg class="st" viewBox="-56 -56 112 112" aria-hidden="true"><g transform="rotate(-14)" opacity=".9"><circle r="50" fill="none" stroke="#0097D7" stroke-width="3"/>'
         '<circle r="40" fill="none" stroke="#0097D7" stroke-width="1"/><path id="bd-arc" d="M-45 0 A45 45 0 0 1 45 0" fill="none"/>'
         '<text font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="8.2" fill="#0097D7" letter-spacing=".5"><textPath href="#bd-arc" startOffset="50%" text-anchor="middle">APROBAT DE MOȘ CRĂCIUN</textPath></text>'
         '<text y="8" text-anchor="middle" font-family="Arvo,Roboto Slab,serif" font-weight="700" font-size="22" fill="#0097D7">DEPUS</text></g></svg>')


def stamp(t):
    return STAMP.replace('DEPUS', t).replace('bd-arc', 'bd-arc-%d' % len(t)).replace('font-size="22"', 'font-size="%d"' % (17 if len(t) > 5 else 22))


def worker_parts():
    js = ('// Generat de src/banca.py: desenele cecului (rozeta, semnătura, ștampila) pentru biletul din worker/banca.js. Nu se editează de mână.\n'
          'export const ROS = %r;\nexport const SEM = %r;\n'
          'export const stamp = (t) => %r.replace("DEPUS", t).replace(/bd-arc/g, "bd-arc-" + t.length).replace(\'font-size="22"\', \'font-size="\' + (t.length > 5 ? 17 : 22) + \'"\');\n' % (rozeta(), SEM, STAMP))
    open(os.path.join(ROOT, 'worker', 'banca-cec.js'), 'w', encoding='utf8').write(js)


HOME = """<section class="section ev2" id="evenimente-decembrie" aria-labelledby="ev2h">
<style>
.ev2{padding-top:56px;padding-bottom:56px}
.ev2 h2{margin:0 0 30px}
.ev2-grid{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.ev2-card{display:flex;flex-direction:column;gap:12px;border:1px solid rgba(255,255,255,.16);border-radius:22px;padding:30px;background:rgba(255,255,255,.04)}
.ev2-k{text-align:center;color:#57BCBC;font-weight:700;letter-spacing:.14em;text-transform:uppercase;font-size:14px;margin:0 0 14px}
.ev2-card .ev2-tag{align-self:flex-start;font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#57BCBC}
.ev2-card h3{font-size:clamp(24px,2.6vw,32px);line-height:1.1;margin:0;color:#fff}
.ev2-card p{margin:0;color:#D9DAEA}
.ev2-card dl{display:grid;grid-template-columns:auto 1fr;gap:8px 18px;margin:6px 0 10px;padding:16px 0;border-top:1px solid rgba(255,255,255,.14);border-bottom:1px solid rgba(255,255,255,.14)}
.ev2-card dt{color:#A9ABC8}.ev2-card dd{margin:0;color:#fff;font-weight:700}
.ev2-card .btn{margin-top:auto;align-self:flex-start}
@media(max-width:860px){.ev2-grid{grid-template-columns:1fr}.ev2-card{padding:24px}.ev2-card .btn{align-self:stretch;justify-content:center}}
</style>
<div class="wrap">
  <p class="ev2-k">Decembrie la JCI Brașov</p>
  <h2 id="ev2h">Două moduri de a fi parte din Crăciun</h2>
  <div class="ev2-grid">
    <article class="ev2-card">
      <span class="ev2-tag">Campanie caritabilă</span>
      <h3>Dar din Dar: cozonaci de casă</h3>
      <p>Cozonaci făcuți în casă, din care o parte devine cadou pentru copii din familii defavorizate.</p>
      <dl><dt>Când</dt><dd>Comenzile sunt deschise</dd><dt>Cozonac simplu</dt><dd>75 lei</dd><dt>Babka</dt><dd>90 lei</dd></dl>
      <a class="btn btn-blue" href="cozonaci">Comandă un cozonac</a>
    </article>
    <article class="ev2-card">
      <span class="ev2-tag">Eveniment pentru familii</span>
      <h3>Banca Dorințelor</h3>
      <p>Pentru o singură zi, fosta bancă din Zărnești își redeschide ghișeele: scrisori pentru Moș Crăciun, globulețe pictate și vin fiert pentru părinți.</p>
      <dl><dt>Când</dt><dd>Sâmbătă, 19 decembrie, de la 14:00</dd><dt>Unde</dt><dd>Fosta BCR, Zărnești</dd><dt>Bilet</dt><dd>Donație de %d lei de adult, copiii gratuit</dd></dl>
      <a class="btn btn-blue" href="banca-dorintelor#inscriere">Înscrie familia</a>
    </article>
  </div>
</div>
</section>
""" % PRET


def home(s):
    """Prima pagină (RO): ambele evenimente din decembrie, imediat sub hero, și câte un buton pentru fiecare în hero. Idempotent."""
    s = re.sub(r'<section class="section ev2" id="evenimente-decembrie".*?</section>\n', '', s, flags=re.S)
    s = s.replace('<section class="countdown"', HOME + '<section class="countdown"', 1)
    s = s.replace('<a class="btn btn-ghost" href="banca-dorintelor">Banca Dorințelor, 19 decembrie</a></div>', '</div>')
    if 'href="banca-dorintelor">Banca Dorințelor, 19 decembrie</a>\n        <a class="btn btn-ghost" href="implica-te">' not in s:
        s = s.replace('        <a class="btn btn-ghost" href="implica-te">Devino membru</a>\n      </div>',
                      '        <a class="btn btn-blue" href="banca-dorintelor">Banca Dorințelor, 19 decembrie</a>\n        <a class="btn btn-ghost" href="implica-te">Devino membru</a>\n      </div>', 1)
    return s


def links():
    # Meniul, subsolul și prima pagină (RO): legături către eveniment. Idempotent.
    for f in sorted(os.listdir(P)):
        if not f.endswith('.html') or f in ('app.html', 'aderare-k7m2x9qp.html', 'banca-dorintelor.html'):
            continue
        s = rd(f)
        o = s
        if 'banca-dorintelor">Banca Dorințelor</a></li><li>' not in s:
            s = re.sub(r'<li><a href="(/?)cozonaci"( aria-current="page")?>Cozonaci</a></li>',
                       lambda m: m.group(0) + '<li><a href="%sbanca-dorintelor">Banca Dorințelor</a></li>' % m.group(1), s)
        if 'banca-dorintelor">Banca Dorințelor, 19 decembrie</a></li>' not in s:
            s = re.sub(r'<li><a href="(/?)cozonaci">Cozonaci de casă</a></li>',
                       lambda m: m.group(0) + '\n        <li><a href="%sbanca-dorintelor">Banca Dorințelor, 19 decembrie</a></li>' % m.group(1), s)
        if f == 'index.html':
            s = home(s)
        if s != o:
            wr(f, s)


def sitemap():
    s = rd('sitemap.xml')
    if '/banca-dorintelor' in s:
        return
    add = '  <url><loc>%s</loc><lastmod>2026-12-08</lastmod></url>\n' % URL
    wr('sitemap.xml', s.replace('  <url><loc>https://jci-brasov.com/despre</loc>', add + '  <url><loc>https://jci-brasov.com/despre</loc>', 1))


if __name__ == '__main__':
    worker_parts()
    page()
    links()
    sitemap()
    print('banca: gata')
