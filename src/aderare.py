"""Formular de aderare nelistat (4 dec 2026).

Pagină trimisă personal de echipă celor care vor să intre în asociație. Nu apare în meniu, în sitemap sau în llms.txt
și nu se indexează (meta robots aici, antet X-Robots-Tag în worker/index.js pentru /aderare-*).

Se construiește din public/inscriere.html (același antet, subsol, stiluri și scripturi inline, deci aceleași amprente CSP:
security.py nu trebuie rulat din cauza lui). Rulează după formular.py. Idempotent.
Trimite la /api/form: cererea se salvează în D1 (tabelul formulare) și pleacă pe email la contact@jci-brasov.com.
"""
import os
import re

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
P = R + 'public/'
SLUG = 'aderare-k7m2x9qp'  # adresa se schimbă de aici dacă linkul ajunge unde nu trebuie
TITLE = 'Formular de aderare | JCI Brașov'
DESC = 'Formular de aderare la JCI Brașov, transmis personal de echipa organizației.'

INTRO = ('<section class="page-intro"><div class="wrap"><h1>Formular de aderare</h1>'
         '<p>Ai primit acest formular de la un membru al echipei JCI Brașov. Completează-l, iar noi revenim cu pașii următori.</p>'
         '</div></section>')

FORM = '''<form class="signup" id="signup" method="POST" action="/api/form" novalidate>
      <input type="hidden" name="_subject" value="Formular de aderare JCI Brașov (link direct)">
      <input type="hidden" name="_next" value="/multumim.html">
      <input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="row2">
        <div class="field"><label for="f-nume">Nume și prenume</label><input id="f-nume" name="Nume" required autocomplete="name"></div>
        <div class="field"><label for="f-varsta">Vârsta</label><input id="f-varsta" name="Varsta" type="number" min="18" max="40" required inputmode="numeric"></div>
      </div>
      <div class="row2">
        <div class="field"><label for="f-tel">Număr de telefon</label><input id="f-tel" name="Telefon" type="tel" required autocomplete="tel"></div>
        <div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" required autocomplete="email"></div>
      </div>
      <div class="row2">
        <div class="field"><label for="f-oras">Localitatea</label><input id="f-oras" name="Localitate" required autocomplete="address-level2"></div>
        <div class="field"><label for="f-domeniu">Domeniul de activitate</label><input id="f-domeniu" name="Domeniu" required></div>
      </div>
      <div class="row2">
        <div class="field"><label for="f-firma">Firma sau instituția (opțional)</label><input id="f-firma" name="Firma" autocomplete="organization"></div>
        <div class="field"><label for="f-functie">Funcția (opțional)</label><input id="f-functie" name="Functie" autocomplete="organization-title"></div>
      </div>
      <div class="field"><label for="f-arie">Ce te interesează cel mai mult</label>
        <select id="f-arie" name="Arie de interes"><option>Dezvoltare personală</option><option>Afaceri și antreprenoriat</option><option>Proiecte pentru comunitate</option><option>Oportunități internaționale</option></select></div>
      <div class="field"><label for="f-motiv">De ce vrei să te alături JCI Brașov?</label><textarea id="f-motiv" name="Motivatie" required></textarea></div>
      <div class="field"><label for="f-contributie">Cu ce ai vrea să contribui în organizație (opțional)</label><textarea id="f-contributie" name="Contributie"></textarea></div>
      <div class="field"><label for="f-exp">Experiență în alte organizații sau proiecte de voluntariat (opțional)</label><input id="f-exp" name="Experienta"></div>
      <div class="field"><label for="f-recomandat">Membrul JCI care ți-a trimis formularul</label><input id="f-recomandat" name="Recomandat de" required></div>
      <label class="check" for="f-cotizatie"><input id="f-cotizatie" name="Accept cotizatie" type="checkbox" value="da" required><span>Am luat la cunoștință cotizația anuală de 300 lei și contribuția de 15 lei pe lună pentru sediul social.</span></label>
      <label class="check" for="f-gdpr"><input id="f-gdpr" name="Acord date" type="checkbox" value="da" required><span>Sunt de acord ca JCI Brașov să folosească datele mele doar pentru procesul de aderare și pentru a mă contacta în legătură cu activitatea organizației. Detalii în <a href="/confidentialitate" target="_blank">politica de confidențialitate</a>.</span></label>
      <div class="form-msg" role="status"></div>
      <button class="btn btn-blue" type="submit" style="justify-content:center">Trimite formularul</button>
      <p class="form-note">Datele ajung doar la conducerea JCI Brașov.</p>
    </form>'''


def run():
    s = open(P + 'inscriere.html', encoding='utf-8').read()
    # cap: fără canonical, hreflang, date structurate și adresă de distribuire; noindex
    s = re.sub(r'<link rel="(?:canonical|alternate)"[^>]*>\n?', '', s)
    s = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', '', s, flags=re.S)
    s = re.sub(r'<meta property="og:url"[^>]*>\n?', '', s)
    s = re.sub(r'<meta name="robots"[^>]*>\n?', '', s)
    s = s.replace('<meta name="viewport"', '<meta name="robots" content="noindex, nofollow, noarchive">\n<meta name="viewport"', 1)
    s = re.sub(r'<title>.*?</title>', '<title>%s</title>' % TITLE, s, count=1, flags=re.S)
    s = re.sub(r'(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*', r'\g<1>' + TITLE, s)
    s = re.sub(r'(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*', r'\g<1>' + DESC, s)
    # fără pixelul Meta pe o pagină trimisă personal
    s = re.sub(r'<script src="/assets/js/meta-pixel\.js[^>]*></script>\n?', '', s)
    # conținut
    s, n1 = re.subn(r'<section class="page-intro">.*?</section>', lambda m: INTRO, s, count=1, flags=re.S)
    s, n2 = re.subn(r'<form class="signup".*?</form>', lambda m: FORM, s, count=1, flags=re.S)
    assert n1 == 1 and n2 == 1, 'structura paginii inscriere.html s-a schimbat'
    open(P + SLUG + '.html', 'w', encoding='utf-8').write(s)
    print('aderare: pagina nelistată /' + SLUG)


if __name__ == '__main__':
    run()
