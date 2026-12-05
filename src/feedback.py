"""Chestionarul de feedback după Beyond the Initiative (5 dec 2026).

Generează public/feedback.html (din public/inscriere.html: același antet, subsol și scripturi inline, deci aceleași amprente CSP)
și public/feedback-multumim.html (din public/multumim.html), plus assets/css/feedback.css și assets/js/feedback.js.
Paginile nu apar în meniu sau în sitemap și nu se indexează. Fără pixel Meta.
Rulează după formular.py și aderare.py. Idempotent. Nu cere security.py (nu adaugă scripturi inline).
Formularul trimite la /api/feedback (worker/feedback.js); răspunsurile stau în D1, tabelul feedback.
Linkurile din e-mail: /feedback?n=1 ... /feedback?n=5 (nota precompletată la prima întrebare).
"""
import hashlib
import os
import re

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..') + '/'
P = R + 'public/'
TITLE = 'Chestionar de feedback: Beyond the Initiative | JCI Brașov'
DESC = 'Chestionar de feedback pentru participanții la JCI Brașov Beyond the Initiative, 26 noiembrie 2026.'

INTRO = ('<section class="page-intro"><div class="wrap"><h1>Cum ți s-a părut seara?</h1>'
         '<p>Mulțumim că ai fost cu noi la CATTIA. Durează în jur de trei minute, iar răspunsurile ne ajută să alegem invitații, '
         'temele și formatul următorului eveniment.</p></div></section>')


def scale(name, lo, hi, left, right, required=False, extra=''):
    opts = ''.join('<label class="fb-pill"><input type="radio" name="%s" value="%d"%s><span>%d</span></label>'
                   % (name, i, ' required' if required and i == lo else '', i) for i in range(lo, hi + 1))
    return ('<div class="fb-scale%s" role="radiogroup">%s</div><div class="fb-ends"><span>%s</span><span>%s</span></div>%s'
            % (' fb-wide' if hi - lo > 5 else '', opts, left, right, extra))


def choice(name, options, kind='radio'):
    return '<div class="fb-opts">' + ''.join(
        '<label class="fb-opt"><input type="%s" name="%s" value="%s"><span>%s</span></label>' % (kind, name, v, t)
        for v, t in options) + '</div>'


def q(n, text, body, hint=''):
    return ('<fieldset class="fb-q"><legend><span class="fb-n">%s</span>%s%s</legend>%s</fieldset>'
            % (n, text, ' <span class="optl">%s</span>' % hint if hint else '', body))


ABSENT = '<label class="fb-opt fb-absent"><input type="radio" name="%s" value="absent"><span>Nu am fost prezent(ă)</span></label>'
GRID = [('locatie', 'Locația (CATTIA Brașov)'), ('checkin', 'Check-in-ul și primirea'), ('ritm', 'Ritmul și durata programului'),
        ('bufet', 'Bufetul și pauzele'), ('comunicare', 'Comunicarea înainte de eveniment (WhatsApp, e-mail, social media)')]
grid = '<div class="fb-grid">' + ''.join(
    '<div class="fb-row"><div class="fb-rl">%s</div><div class="fb-scale fb-sm" role="radiogroup" aria-label="%s">%s</div></div>'
    % (t, t, ''.join('<label class="fb-pill"><input type="radio" name="%s" value="%d"><span>%d</span></label>' % (k, i, i) for i in range(1, 6)))
    for k, t in GRID) + '<div class="fb-ends"><span>1 = slab</span><span>5 = excelent</span></div></div>'

FORM = ('<form class="signup fb" id="feedback" method="POST" action="/api/feedback">'
        '<input type="hidden" name="rid" value=""><input type="text" name="_honey" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">'
        '<h2 class="fb-h">Per total</h2>'
        + q(1, 'Cum ți s-a părut evenimentul, per total?', scale('total', 1, 5, 'Dezamăgitor', 'Excelent', required=True), '(obligatoriu)')
        + q(2, 'Cât de probabil este să recomanzi un eveniment JCI Brașov unui prieten sau coleg?', scale('nps', 0, 10, 'Deloc probabil', 'Foarte probabil'))
        + '<h2 class="fb-h">Conținut</h2>'
        + q(3, 'Cât de util ți s-a părut Panelul I, „Puterea comunității”?', scale('panel1', 1, 5, 'Deloc util', 'Foarte util', extra=ABSENT % 'panel1'))
        + q(4, 'Cât de util ți s-a părut Panelul II, „Tehnologia care ne schimbă viața”?', scale('panel2', 1, 5, 'Deloc util', 'Foarte util', extra=ABSENT % 'panel2'))
        + q(5, 'Ce idee sau ce invitat ți-a rămas în minte?', '<div class="field"><input name="idee" maxlength="600" aria-label="Ce idee sau ce invitat ți-a rămas în minte"></div>', '(opțional)')
        + '<h2 class="fb-h">Networking</h2>'
        + q(6, 'Câte contacte noi, pe care chiar vrei să le păstrezi, ai făcut în seara aceea?',
            choice('contacte', [('0', 'Niciunul'), ('1-2', '1–2'), ('3-5', '3–5'), ('6+', '6 sau mai multe')]))
        + q(7, 'Cât de bine a funcționat formatul Blitz Networking pentru tine?', scale('blitz', 1, 5, 'Deloc', 'Foarte bine'))
        + q(8, 'A apărut deja o colaborare, o întâlnire sau o oportunitate concretă din contactele de la eveniment?',
            choice('oportunitate', [('da', 'Da'), ('discutie', 'Încă nu, dar e în discuție'), ('nu', 'Nu')]))
        + '<h2 class="fb-h">Organizare</h2>'
        + q(9, 'Cum evaluezi:', grid)
        + q(10, 'Ce ar trebui să îmbunătățim data viitoare?', '<div class="field"><textarea name="imbunatatiri" maxlength="2000" aria-label="Ce ar trebui să îmbunătățim data viitoare"></textarea></div>', '(opțional)')
        + '<h2 class="fb-h">Ce urmează</h2>'
        + q(11, 'Ce teme vrei la următoarele evenimente?',
            choice('teme', [('antreprenoriat', 'Antreprenoriat și business'), ('leadership', 'Leadership și dezvoltare personală'),
                            ('tehnologie', 'Tehnologie și AI'), ('vanzari', 'Vânzări și negociere'),
                            ('finante', 'Finanțe personale și protecție financiară'), ('comunitate', 'Proiecte pentru comunitate'),
                            ('altceva', 'Altceva')], kind='checkbox')
            + '<div class="field fb-alt"><input name="teme_alt" maxlength="200" placeholder="Altceva: scrie tema" aria-label="Altă temă"></div>', '(mai multe alegeri posibile)')
        + q(12, 'Cât de des ai vrea să participi la evenimente JCI Brașov?',
            choice('frecventa', [('lunar', 'Lunar'), ('2-3 luni', 'O dată la 2–3 luni'), ('mari', 'Doar la evenimentele mari')]))
        + q(13, 'Vrei să te implici în JCI Brașov?',
            choice('implicare', [('membru', 'Da, vreau să devin membru'), ('afla', 'Vreau să aflu mai multe întâi'),
                                 ('voluntar', 'Aș vrea să fiu voluntar la un eveniment'), ('nu', 'Nu acum')]))
        + q(14, 'Ai vorbit la eveniment cu echipa BCR Asigurări de Viață sau ai făcut evaluarea deficitului de protecție?',
            choice('bcr', [('evaluare', 'Da, am făcut evaluarea'), ('stand', 'Am trecut pe la stand'), ('nu', 'Nu')]), '(opțional)')
        + '<h2 class="fb-h">Contact</h2>'
        + q(15, 'Numele tău și un e-mail sau telefon, dacă vrei să te contactăm.',
            '<div class="row2"><div class="field"><input name="nume" maxlength="120" autocomplete="name" placeholder="Nume și prenume" aria-label="Nume și prenume"></div>'
            '<div class="field"><input name="contact" maxlength="160" placeholder="E-mail sau telefon" aria-label="E-mail sau telefon"></div></div>', '(opțional)')
        + '<div class="form-msg" role="status"></div>'
        '<button class="btn btn-blue" type="submit" style="justify-content:center">Trimite răspunsurile</button>'
        '<p class="form-note">Răspunsurile sunt anonime. Numele și contactul ajung la echipa JCI Brașov doar dacă le completezi la ultima întrebare. '
        'Detalii în <a href="/confidentialitate" target="_blank">politica de confidențialitate</a>.</p>'
        '</form>')

SECTION = '<section class="section"><div class="wrap fb-wrap">' + FORM + '</div></section>'

DONE = ('<main>\n<section class="section"><div class="wrap" style="max-width:720px">\n  <span class="tag teal">Mulțumim</span>\n'
        '  <h2>Am primit răspunsurile tale</h2>\n'
        '  <p class="lead">Ne vedem la următoarea întâlnire. Între timp, nu rata Dar din Dar: un cozonac pe masa ta, un dar pentru un copil.</p>\n'
        '  <div class="cta-row"><a class="btn btn-blue" href="/cozonaci">Vezi Dar din Dar</a>'
        '<a class="btn btn-ghost on-light" href="https://chat.whatsapp.com/KAzFP6u8oMZDeslr1SfsNs" target="_blank" rel="noopener">Intră în comunitate</a></div>\n'
        '</div></section>\n</main>')

CSS = '''/* Chestionarul de feedback (src/feedback.py) */
.fb-wrap{max-width:820px}
.signup.fb{background:transparent;border:0;padding:0;gap:22px}
.fb-h{font-size:13px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#57BCBC;margin:18px 0 -6px;text-align:left}
.fb-q{border:1px solid rgba(255,255,255,.14);border-radius:18px;padding:22px;margin:0;background:#17133A;min-width:0}
.fb-q legend{float:left;width:100%;padding:0;margin:0 0 16px;font-weight:700;font-size:18px;line-height:1.35;color:#fff}
.fb-q legend+*{clear:both}
.fb-n{display:inline-block;color:#0097D7;font-weight:800;margin-right:10px}
.fb-q .optl{font-weight:400;color:#B9BBD6;font-size:14px}
.fb-scale{display:flex;gap:10px;flex-wrap:wrap}
.fb-scale.fb-wide{gap:6px}
.fb-pill{position:relative;flex:1 1 0;min-width:44px;max-width:72px}
.fb-wide .fb-pill{min-width:40px;max-width:none}
.fb-pill input,.fb-opt input{position:absolute;opacity:0;width:100%;height:100%;inset:0;margin:0;cursor:pointer}
.fb-pill span{display:flex;align-items:center;justify-content:center;height:52px;border-radius:999px;border:1.5px solid rgba(255,255,255,.28);font-weight:700;font-size:17px;color:#fff;background:#0F0C2C;transition:background .15s,border-color .15s}
.fb-wide .fb-pill span{height:46px;border-radius:12px;font-size:16px}
.fb-pill input:checked+span{background:#0097D7;border-color:#0097D7}
.fb-pill input:focus-visible+span,.fb-opt input:focus-visible+span{outline:3px solid rgba(0,151,215,.5);outline-offset:2px}
.fb-ends{display:flex;justify-content:space-between;font-size:13px;color:#B9BBD6;margin-top:10px}
.fb-opts{display:grid;gap:10px}
.fb-opt{position:relative;display:block}
.fb-opt span{display:block;padding:14px 16px;border-radius:12px;border:1.5px solid rgba(255,255,255,.22);background:#0F0C2C;color:#fff;font-size:16px;transition:background .15s,border-color .15s}
.fb-opt input:checked+span{background:rgba(0,151,215,.22);border-color:#0097D7;font-weight:600}
.fb-absent{margin-top:14px}
.fb-alt{margin-top:10px}
.fb-grid{display:grid;gap:16px}
.fb-row{display:grid;grid-template-columns:1fr 300px;gap:14px;align-items:center}
.fb-rl{font-size:16px;color:#E3E5EE}
.fb-sm .fb-pill span{height:44px;font-size:16px}
.fb .btn{min-height:56px;font-size:17px}
@media (max-width:640px){.fb-q{padding:18px 16px}.fb-row{grid-template-columns:1fr;gap:8px}.fb-pill{max-width:none}.fb-wide{display:grid;grid-template-columns:repeat(6,1fr)}.fb-scale{gap:8px}}
'''

JS = '''// Chestionarul de feedback (src/feedback.py): nota din e-mail (?n=1..5) se bifează la prima întrebare și se salvează imediat.
(function () {
  var f = document.getElementById('feedback');
  if (!f) return;
  var rid = '';
  try { rid = sessionStorage.getItem('jci_fb_rid') || ''; } catch (e) {}
  if (!/^[a-f0-9]{32}$/.test(rid)) {
    var a = new Uint8Array(16);
    (window.crypto || window.msCrypto).getRandomValues(a);
    rid = Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    try { sessionStorage.setItem('jci_fb_rid', rid); } catch (e) {}
  }
  f.elements.rid.value = rid;
  var n = new URLSearchParams(location.search).get('n');
  if (/^[1-5]$/.test(n || '')) {
    var r = f.querySelector('input[name="total"][value="' + n + '"]');
    if (r) r.checked = true;
    try {
      fetch('/api/feedback/nota', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rid: rid, n: n }), keepalive: true });
    } catch (e) {}
  }
  var alt = f.querySelector('input[name="teme_alt"]');
  if (alt) alt.addEventListener('input', function () {
    var c = f.querySelector('input[name="teme"][value="altceva"]');
    if (c && alt.value.trim()) c.checked = true;
  });
})();
'''


def write_asset(rel, content):
    os.makedirs(os.path.dirname(P + rel), exist_ok=True)
    open(P + rel, 'w', encoding='utf-8').write(content)
    return hashlib.sha256(content.encode('utf-8')).hexdigest()[:8]


def head(s, title, desc):
    s = re.sub(r'<link rel="(?:canonical|alternate)"[^>]*>\n?', '', s)
    s = re.sub(r'<script type="application/ld\+json">.*?</script>\n?', '', s, flags=re.S)
    s = re.sub(r'<meta property="og:url"[^>]*>\n?', '', s)
    s = re.sub(r'<meta name="robots"[^>]*>\n?', '', s)
    s = s.replace('<meta name="viewport"', '<meta name="robots" content="noindex, nofollow">\n<meta name="viewport"', 1)
    s = re.sub(r'<title>.*?</title>', '<title>%s</title>' % title, s, count=1, flags=re.S)
    s = re.sub(r'(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*', r'\g<1>' + title, s)
    s = re.sub(r'(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*', r'\g<1>' + desc, s)
    s = re.sub(r'<script src="/assets/js/meta-pixel\.js[^>]*></script>\n?', '', s)
    return s


def run():
    vc = write_asset('assets/css/feedback.css', CSS)
    vj = write_asset('assets/js/feedback.js', JS)
    s = head(open(P + 'inscriere.html', encoding='utf-8').read(), TITLE, DESC)
    s, n1 = re.subn(r'<section class="page-intro">.*?</section>', lambda m: INTRO, s, count=1, flags=re.S)
    s, n2 = re.subn(r'<section class="section">\s*<div class="wrap form-wrap">.*?</aside>\s*</div>\s*</section>', lambda m: SECTION, s, count=1, flags=re.S)
    assert n1 == 1 and n2 == 1, 'structura paginii inscriere.html s-a schimbat'
    s = re.sub(r'<script src="/assets/js/formular\.js[^>]*></script>\n?', '', s)
    s = s.replace('</head>', '<link rel="stylesheet" href="/assets/css/feedback.css?v=%s">\n</head>' % vc, 1)
    s = s.replace('</body>', '<script src="/assets/js/feedback.js?v=%s" defer></script>\n</body>' % vj, 1)
    open(P + 'feedback.html', 'w', encoding='utf-8').write(s)

    t = head(open(P + 'multumim.html', encoding='utf-8').read(), 'Mulțumim pentru feedback | JCI Brașov', 'Am primit răspunsurile tale.')
    t, n3 = re.subn(r'<main>.*?</main>', lambda m: DONE, t, count=1, flags=re.S)
    assert n3 == 1, 'structura paginii multumim.html s-a schimbat'
    open(P + 'feedback-multumim.html', 'w', encoding='utf-8').write(t)
    print('feedback: /feedback și /feedback-multumim')


if __name__ == '__main__':
    run()
