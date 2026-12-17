# Campania „Dar din Dar” (cozonaci; comenzi prin formular până pe 19 decembrie 2026, preluare la Zărnești pe 19 decembrie) și trecerea evenimentului din 26 noiembrie la evenimente încheiate.
# Rulează pe public/, DUPĂ toate celelalte scripturi și ÎNAINTE de security.py (scoate și adaugă scripturi inline). Idempotent.
#   python3 src/cozonaci.py && python3 src/security.py
# Ce face:
#  1. pagina /cozonaci și /en/cozonaci (pe scheletul paginii Proiecte), cu assets/css/cozonaci.css și assets/js/cozonaci.js (fără script inline)
#  2. prima pagină: cardul din hero, butonul principal și cronometrul trec pe campanie (cronometrul vechi, inline, e scos)
#  3. pagina Eveniment devine arhivă: fără înscriere, bilete VIP, cronometru, întrebări frecvente, pachete și formular de sponsorizare
#  4. meniul („Cozonaci”, „Evenimente”), subsolul, mesajul asistentului, sitemap
# Imaginile și clipul (poze și filmări reale, din bucătărie) stau în public/assets/img/cozonaci și public/assets/video.
import os, re, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'public') + '/'
WA = 'https://chat.whatsapp.com/KAzFP6u8oMZDeslr1SfsNs'
REVOLUT = 'https://revolut.me/iustinmazarache'  # același link și în worker/cozonaci.js


def rd(p):
    return open(P + p, encoding='utf8').read()


def wr(p, s):
    open(P + p, 'w', encoding='utf8').write(s)


CSS = """/* Campania Dar din Dar (src/cozonaci.py) */
.coz-hero{background:radial-gradient(70% 110% at 85% 10%,rgba(239,196,15,.14),transparent 60%),radial-gradient(80% 120% at 10% 0%,rgba(0,151,215,.20),transparent 60%),#0B0920;color:#fff;padding:44px 0 64px}
.coz-grid{display:grid;grid-template-columns:1.05fr 1fr;gap:48px;align-items:center}
.coz-hero .crumb{font-size:14px;color:#A9ABC8;margin-bottom:18px}
.coz-hero .crumb a{color:inherit}
.coz-hero h1{text-transform:uppercase;font-weight:800;letter-spacing:-.03em;line-height:.98;font-size:clamp(44px,5.6vw,80px);margin:0 0 20px;white-space:nowrap}
.coz-hero .lead{max-width:34em}
.coz-prices{list-style:none;padding:0;margin:28px 0 10px;display:grid;grid-template-columns:1fr 1fr;gap:14px;max-width:460px}
.coz-prices li{background:#14113A;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:16px 18px}
.coz-prices span{display:block;font-size:14px;color:#B9BBD6;font-weight:600}
.coz-prices b{display:block;font-size:34px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;line-height:1.15}
.coz-prices li+li{border-color:rgba(239,196,15,.55)}
.coz-when{font-weight:700;color:#EFC40F;margin:14px 0 24px}
.coz-ctas{display:flex;gap:12px;flex-wrap:wrap}
.coz-media{margin:0;position:relative}
.coz-media video,.coz-media img{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:cover;border-radius:24px;box-shadow:0 40px 90px -30px rgba(0,0,0,.9),0 0 0 1px rgba(255,255,255,.10)}
.coz-media figcaption{font-size:14px;color:#B9BBD6;margin-top:12px}
.coz-pause{position:absolute;left:14px;top:14px;border:0;border-radius:999px;background:rgba(11,9,32,.72);color:#fff;font:inherit;font-size:13px;font-weight:700;padding:8px 14px;cursor:pointer}
.coz-pause:focus-visible{outline:2px solid #EFC40F;outline-offset:2px}
.coz-proverb{font-family:Arvo,Georgia,serif;font-size:clamp(20px,2.6vw,28px);line-height:1.4;text-align:center;max-width:26em;margin:0 auto;color:#fff}
.coz-gal{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-top:40px}
.coz-gal figure{margin:0}
.coz-gal img{display:block;width:100%;height:auto;aspect-ratio:4/5;object-fit:cover;border-radius:18px}
.coz-gal figcaption{font-size:14px;color:#B9BBD6;margin-top:10px}
.coz-sort{max-width:820px;margin-inline:auto;grid-template-columns:1fr 1fr}
.coz .steps{grid-template-columns:repeat(4,1fr)}
.coz-proverb{margin-top:48px}
.coz-note{color:#B9BBD6;font-size:15px;text-align:center;margin-top:22px}
.countdown .cta-row{justify-content:center;margin-top:22px}
.ev-next{display:block;margin:0 0 26px;padding:14px 18px;border-radius:14px;background:rgba(239,196,15,.10);border:1px solid rgba(239,196,15,.45);color:#fff;text-decoration:none;font-weight:600}
.ev-next b{color:#EFC40F}
.ev-done{color:#B9BBD6;margin:0 0 28px;max-width:44em}
.coz-sort .pack .btn{margin-top:22px;align-self:flex-start}
.coz-order{display:grid;grid-template-columns:.85fr 1.15fr;gap:48px;align-items:start;margin-top:36px}
.coz-info dl{margin:0;border-top:1px solid rgba(255,255,255,.14)}
.coz-info dl div{display:grid;grid-template-columns:7.5em minmax(0,1fr);gap:14px;padding:14px 0;border-bottom:1px solid rgba(255,255,255,.14)}
.coz-info dt{font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#57BCBC;padding-top:3px}
.coz-info dd{margin:0;font-weight:600;color:#fff}
.coz-pay{margin-top:24px;padding:20px;border-radius:16px;background:rgba(239,196,15,.08);border:1px solid rgba(239,196,15,.45)}
.coz-pay p{margin:12px 0 0;font-size:14px;color:#B9BBD6}
.coz-bar{margin:22px 0 6px;max-width:520px}
.coz-bar-top{margin:0 0 10px;font-size:16px;color:#D9DAEA}
.coz-bar-top b{font-size:22px;color:#fff;font-weight:800;margin-right:4px}
.coz-bar-track{height:14px;border-radius:99px;background:rgba(255,255,255,.14);overflow:hidden}
.coz-bar-track i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#57BCBC,#0097D7);transition:width .8s ease}
.coz-bar-note{margin:8px 0 0;font-size:13px;color:#A9ABC8}
.coz-form{display:grid;grid-template-columns:1fr 1fr;gap:18px;background:#14113A;border:1px solid rgba(255,255,255,.12);border-radius:20px;padding:28px}
.coz-form .full{grid-column:1/-1}
.coz-form fieldset{border:0;padding:0;margin:0;min-width:0}
.coz-form legend{font-weight:600;font-size:15px;color:#fff;padding:0;margin-bottom:8px}
.coz-form small{font-size:13px;color:#B9BBD6}
.coz-opts{display:grid;gap:8px}
.coz-opts label{display:grid;grid-template-columns:22px 1fr;gap:10px;align-items:start;padding:12px 14px;border:1px solid rgba(255,255,255,.18);border-radius:12px;background:#0F0C2C;color:#fff;font-size:15px;cursor:pointer}
.coz-opts input{width:20px;height:20px;margin:1px 0 0;accent-color:#0097D7}
.coz-opts label:has(input:checked){border-color:#0097D7;box-shadow:0 0 0 2px rgba(0,151,215,.3)}
.coz-total{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding:16px 18px;border-radius:14px;background:#0B0920;border:1px solid rgba(239,196,15,.45);color:#B9BBD6;font-weight:600}
.coz-total b{font-size:30px;font-weight:800;color:#fff;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.coz-form .btn{width:100%;justify-content:center;text-align:center}
.coz-form.closed{display:block}
@media(max-width:1100px){.coz .steps{grid-template-columns:1fr 1fr}}
@media(max-width:900px){.coz .steps,.coz-sort,.coz-order{grid-template-columns:1fr}.coz-order{gap:28px}.coz-grid{grid-template-columns:1fr;gap:28px}.coz-hero{padding:28px 0 44px}.coz-gal{grid-template-columns:1fr 1fr}.coz-gal figure:first-child{grid-column:1/-1}.coz-gal figure:first-child img{aspect-ratio:4/3}}
@media(max-width:560px){.coz-form{grid-template-columns:1fr;padding:20px}}
@media(max-width:420px){.coz-prices b{font-size:28px}}
"""

JS = """// Campania Dar din Dar: cronometru până la închiderea comenzilor, controlul clipului și formularul de comandă (src/cozonaci.py)
(function(){
var end=Date.UTC(2026,11,19,21,59,59); // 19 decembrie 2026, 23:59:59, ora României (același termen în worker/cozonaci.js)
function pad(n){return(n<10?'0':'')+n}
function tick(){var now=Date.now();
document.querySelectorAll('.cd-box[data-coz]').forEach(function(b){
if(now>=end){var c=b.querySelector('.cd-clock');if(c&&!b.dataset.fin){b.dataset.fin=1;var p=document.createElement('p');p.className='cd-msg';p.textContent=b.dataset.live;c.replaceWith(p);}return;}
var s=Math.floor((end-now)/1000),v={d:Math.floor(s/86400),h:Math.floor(s%86400/3600),m:Math.floor(s%3600/60),s:s%60};
b.querySelectorAll('.cd-num').forEach(function(e){e.textContent=pad(v[e.dataset.u]);});});}
if(document.querySelector('.cd-box[data-coz]')){tick();setInterval(tick,1000);}
var v=document.querySelector('.coz-media video'),btn=document.querySelector('.coz-pause');
if(v&&btn){
var calm=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var save=navigator.connection&&navigator.connection.saveData;
function lab(){btn.textContent=v.paused?btn.dataset.play:btn.dataset.pause;btn.setAttribute('aria-pressed',v.paused?'true':'false');}
btn.hidden=false;
if(calm||save){v.removeAttribute('autoplay');v.pause();}else{var p=v.play();if(p&&p.catch)p.catch(function(){});}
v.addEventListener('play',lab);v.addEventListener('pause',lab);lab();
btn.addEventListener('click',function(){if(v.paused){v.play();}else{v.pause();}});
}
var bar=document.getElementById('coz-bar');
if(bar&&window.fetch){
var bn=document.getElementById('coz-bar-n'),bt=document.getElementById('coz-bar-t'),tr=document.getElementById('coz-bar-track');
function load(){if(document.hidden){return;}
fetch('/api/cozonaci/stats',{headers:{Accept:'application/json'}}).then(function(r){return r.ok?r.json():null;}).then(function(d){
if(!d||!(d.tinta>0)){return;}
var n=Math.max(0,d.comandati|0);bn.textContent=n;bt.textContent=d.tinta;tr.setAttribute('aria-valuemax',d.tinta);tr.setAttribute('aria-valuenow',Math.min(n,d.tinta));
tr.firstElementChild.style.width=(n>0?Math.max(3,Math.min(100,n/d.tinta*100)):0)+'%';bar.hidden=false;}).catch(function(){});}
load();setInterval(load,30000);document.addEventListener('visibilitychange',load);
}
var f=document.getElementById('coz-form');
if(f){
if(Date.now()>end){var cl=document.createElement('p');cl.className='form-msg info show';cl.textContent=f.dataset.closed;f.className='coz-form closed';f.replaceChildren(cl);return;}
var qs=f.elements.simplu,qb=f.elements.babka,tot=document.getElementById('coz-sum'),msg=document.getElementById('coz-msg');
function num(e){var n=parseInt(e.value,10);return n>0?Math.min(n,20):0;}
function total(){tot.textContent=(num(qs)*75+num(qb)*90)+' '+f.dataset.cur;}
[qs,qb].forEach(function(e){e.addEventListener('input',total);});total();
document.querySelectorAll('[data-coz-add]').forEach(function(a){a.addEventListener('click',function(){var e=f.elements[a.dataset.cozAdd];if(num(e)<1){e.value=1;}total();setTimeout(function(){f.elements.nume.focus({preventScroll:true});},600);});});
function bad(el,on){var w=el.closest('.field,.check');if(w){w.classList.toggle('bad',on);}return on;}
f.addEventListener('submit',function(ev){
var first=null;function chk(el,on){if(bad(el,on)&&!first){first=el;}}
chk(f.elements.nume,f.elements.nume.value.trim().length<3);
chk(f.elements.telefon,f.elements.telefon.value.replace(/\\D/g,'').length<9);
chk(f.elements.email,f.elements.email.value.trim()!==''&&!f.elements.email.checkValidity());
var none=num(qs)+num(qb)<1;chk(qs,none);bad(qb,none);
chk(f.elements.acord,!f.elements.acord.checked);
if(first){ev.preventDefault();msg.textContent=none&&first===qs?f.dataset.none:f.dataset.err;msg.className='form-msg err show full';first.focus();return;}
var sb=f.querySelector('button[type=submit]');sb.disabled=true;sb.textContent=f.dataset.wait;
});
}
})();
"""


def ver(s):
    return hashlib.sha256(s.encode('utf8')).hexdigest()[:8]


T = {
 'ro': dict(
  title='Dar din Dar: cozonaci de casă, comenzi până pe 19 decembrie | JCI Brașov',
  desc='Campania caritabilă JCI Brașov: cozonac simplu 75 lei, babka 90 lei. Comenzi până pe 19 decembrie 2026, preluare la Zărnești pe 19 decembrie. O parte din fiecare cozonac devine cadou pentru copii.',
  crumb='Cozonaci', home='Acasă', nav='Cozonaci', events='Evenimente', foot_ev='Evenimente încheiate', foot_coz='Cozonaci de casă',
  tag='Campanie caritabilă JCI Brașov', h1='Dar din Dar',
  lead='Cozonaci de casă, făcuți într-o bucătărie profesională, cu ingrediente de calitate. O parte din fiecare cozonac comandat devine cadou pentru copii din familii defavorizate.',
  p1='Cozonac simplu', p2='Babka', cur='lei', when='Comenzi până sâmbătă, 19 decembrie 2026',
  bar_of='din', bar_txt='de cozonaci comandați', bar_aria='Cozonaci comandați din ținta campaniei', bar_note='Se actualizează în timp real, cu fiecare comandă.',
  cta1='Comandă acum', cta2='Cum funcționează', b1='Comandă cozonac simplu', b2='Comandă babka',
  cap='Babka, filmată în bucătărie', pause='Pauză', play='Redă', valt='Babka proaspăt coaptă, cu umplutură de nucă și cacao',
  kick='Până la închiderea comenzilor', live='Comenzile pentru această ediție s-au încheiat. Pentru detalii: +40 790 827 426.',
  cdl='Timp rămas până la închiderea comenzilor', u=('Zile', 'Ore', 'Min', 'Sec'), cddate='Sâmbătă, 19 decembrie 2026, ora 23:59',
  s_tag='Sortimente', s_h='Două sortimente, aceeași grijă',
  s1=('Tradițional, din aluat de casă', 'Făcut într-o bucătărie profesională', 'Ingrediente de calitate'),
  s2=('Împletită, cu umplutură de nucă și cacao', 'Făcută într-o bucătărie profesională', 'Ingrediente de calitate'),
  s_note='Prețul este per bucată. Comenzile se primesc până sâmbătă, 19 decembrie 2026.',
  c_tag='Cum funcționează', c_h='De la cuptor la un copil care primește un cadou',
  c=(('Alegi sortimentul', 'Cozonac simplu, la 75 lei, sau babka, la 90 lei.'),
     ('Trimiți comanda', 'Completezi formularul până sâmbătă, 19 decembrie. Plata se face pe Revolut sau în numerar, la preluare.'),
     ('Ridici cozonacii', 'Distribuirea are loc între 16 și 21 decembrie. În Brașov: 7:00 - 16:00 pe Strada N.D. Cocea nr. 5 și 18:00 - 21:00 pe Strada Graurului nr. 11. Sâmbătă, 19 decembrie, punctul de preluare este la Zărnești.'),
     ('Darul merge mai departe', 'O parte din fiecare cozonac devine cadou pentru copii din familii defavorizate.')),
  prov='O vorbă veche spune că dar din dar se face rai.',
  g_tag='Din bucătărie', g_h='Făcuți de mână, în serii mici',
  g=(('Babka împletită, în tăvi, înainte de cuptor', 'Împletite și așezate în tăvi'), ('Aluat de cozonac la dospit', 'Aluatul, la dospit'), ('Babka proaspăt coaptă, în tavă', 'Proaspăt scoasă din cuptor')),
  f_tag='Comandă', f_h='Comandă cozonacii tăi',
  f_lead='Completează formularul, ca să știm exact câți cozonaci pregătim și pentru cine. Durează un minut.',
  i=(('Comenzi', 'Până sâmbătă, 19 decembrie 2026'), ('Distribuire', 'Între 16 și 21 decembrie'), ('Zărnești', 'Punct de preluare sâmbătă, 19 decembrie'),
     ('Brașov', '7:00 - 16:00 pe Strada N.D. Cocea nr. 5<br><a href="https://maps.app.goo.gl/scCSPpeNXfTH3U3q8?g_st=ic" target="_blank" rel="noopener" style="color:#57BCBC;text-decoration:underline">Vezi pe hartă</a><br><br>18:00 - 21:00 pe Strada Graurului nr. 11<br><a href="https://maps.app.goo.gl/KhMfmg4RZEjTsfvC7?g_st=ic" target="_blank" rel="noopener" style="color:#57BCBC;text-decoration:underline">Vezi pe hartă</a>'), ('Plată', 'Pe Revolut sau în numerar, la preluare')),
  pay_btn='Plătește pe Revolut', pay_note='După ce trimiți comanda, poți plăti pe Revolut. La detaliile plății scrie „Dar din Dar” și numele de pe comandă.',
  l_nume='Nume și prenume', l_tel='Telefon', l_email='E-mail (opțional)', l_q1='Cozonac simplu, 75 lei', l_q2='Babka, 90 lei', l_qs='Număr de bucăți',
  l_total='Total', l_loc='De unde ridici cozonacii?', o_z='Zărnești, sâmbătă, 19 decembrie', o_b='Brașov: 7:00 - 16:00 pe Strada N.D. Cocea nr. 5, 18:00 - 21:00 pe Strada Graurului nr. 11',
  l_pay='Cum plătești?', o_rev='Pe Revolut, după trimiterea comenzii', o_cash='În numerar, la preluare', l_obs='Observații', ph_obs='Opțional',
  l_gdpr='Sunt de acord cu prelucrarea datelor pentru preluarea și livrarea comenzii, conform <a href="/confidentialitate">politicii de confidențialitate</a>.',
  l_send='Trimite comanda', l_wait='Se trimite…', m_err='Completează câmpurile marcate.', m_none='Alege cel puțin un cozonac.',
  m_closed='Comenzile pentru această ediție s-au încheiat pe 19 decembrie. Pentru detalii: +40 790 827 426.', hp='Nu completa',
  f_b2='Întrebări: +40 790 827 426',
  # prima pagină
  hero_cta='Comandă cozonaci de casă', hero_old=('Cozonaci de casă, din 3 decembrie',), t_aria='Campania Dar din Dar', t_tag='Campanie caritabilă', t_date='decembrie 2026<br>ultima zi de comenzi',
  t_h='Dar din Dar: cozonaci de casă', t_dl=(('Cozonac simplu', '75 lei'), ('Babka', '90 lei'), ('Preluare', 'Zărnești, 19 decembrie')), t_btn='Comandă cozonaci',
  cd_aria='Până la închiderea comenzilor de cozonaci', cd_btn='Comandă cozonaci',
  tz=('Comenzi până pe 19 decembrie', 'Dar din Dar', 'Cozonaci de casă: cozonac simplu la 75 lei și babka la 90 lei. O parte devine cadou pentru copii.', 'Comandă →'),
  step='Cunoaște oamenii și vezi cum lucrăm. Urmărește anunțurile din comunitate.',
  step_old='Cunoaște oamenii și vezi cum lucrăm. Primul pas: 26 noiembrie.',
  # arhiva evenimentului
  e_title='Beyond the Initiative, 26 noiembrie 2026 | Eveniment încheiat | JCI Brașov',
  e_desc='Evenimentul de lansare JCI Brașov a avut loc pe 26 noiembrie 2026, la CATTIA Brașov: două paneluri, opt invitați și Blitz Networking. Programul, invitații și partenerii.',
  e_tag='Eveniment încheiat', e_loc='26 noiembrie 2026',
  e_done='Evenimentul a avut loc joi, 26 noiembrie 2026. Mulțumim invitaților, partenerilor și tuturor celor care au fost alături de noi. Mai jos rămân programul, invitații și partenerii serii.',
  e_next='<b>În desfășurare:</b> Dar din Dar, cozonaci de casă. Comenzi până pe 19 decembrie.',
  e_part='Pentru parteneriate la proiectele și evenimentele viitoare, ne puteți scrie la <a href="mailto:contact@jci-brasov.com">contact@jci-brasov.com</a> sau ne puteți suna la <a href="tel:+40790827426">+40 790 827 426</a>.',
  tz_ev=('Eveniment încheiat', 'Evenimentul de lansare din 26 noiembrie 2026, de la CATTIA: două paneluri, opt invitați și Blitz Networking.', 'Vezi cum a fost →'),
  hello='Bună! Te pot ajuta cu informații despre campania de cozonaci Dar din Dar, proiecte, evenimente sau cum devii membru. Ce vrei să afli?',
  sug=('Cât costă cozonacii?', 'Cum comand cozonaci?', 'Cum devin membru JCI Brașov?', 'Ce proiecte are JCI Brașov?'),
 ),
 'en': dict(
  title='Dar din Dar: homemade cozonac, orders until 19 December | JCI Brașov',
  desc='JCI Brașov charity campaign: classic cozonac 75 RON, babka 90 RON. Orders until 19 December 2026, collection in Zărnești on 19 December. Part of every loaf becomes a gift for children.',
  crumb='Cozonac', home='Home', nav='Cozonac', events='Events', foot_ev='Past events', foot_coz='Homemade cozonac',
  tag='JCI Brașov charity campaign', h1='Dar din Dar',
  lead='Homemade cozonac, the Romanian festive sweet bread, baked in a professional kitchen with quality ingredients. Part of every loaf ordered becomes a gift for children from disadvantaged families.',
  p1='Classic cozonac', p2='Babka', cur='RON', when='Orders until Saturday, 19 December 2026',
  bar_of='of', bar_txt='cozonaci ordered', bar_aria='Cozonaci ordered out of the campaign target', bar_note='Updated live, with every order.',
  cta1='Order now', cta2='How it works', b1='Order classic cozonac', b2='Order babka',
  cap='Babka, filmed in the kitchen', pause='Pause', play='Play', valt='Freshly baked babka with walnut and cocoa filling',
  kick='Until orders close', live='Orders for this edition are closed. For details: +40 790 827 426.',
  cdl='Time left until orders close', u=('Days', 'Hours', 'Min', 'Sec'), cddate='Saturday, 19 December 2026, 23:59',
  s_tag='The range', s_h='Two loaves, the same care',
  s1=('Traditional, made from homemade dough', 'Baked in a professional kitchen', 'Quality ingredients'),
  s2=('Braided, with walnut and cocoa filling', 'Baked in a professional kitchen', 'Quality ingredients'),
  s_note='Prices are per loaf. Orders are accepted until Saturday, 19 December 2026.',
  c_tag='How it works', c_h='From the oven to a child who receives a gift',
  c=(('Choose your loaf', 'Classic cozonac at 75 RON or babka at 90 RON.'),
     ('Send your order', 'Fill in the form by Saturday, 19 December. Pay with Revolut or in cash on collection.'),
     ('Collect your order', 'Distribution runs from 16 to 21 December. In Brașov: 7:00 - 16:00 at Strada N.D. Cocea nr. 5 and 18:00 - 21:00 at Strada Graurului nr. 11. On Saturday, 19 December, the pick-up point is in Zărnești.'),
     ('The gift goes further', 'Part of every loaf becomes a gift for children from disadvantaged families.')),
  prov='An old Romanian saying goes: a gift made from a gift builds heaven.',
  g_tag='From the kitchen', g_h='Made by hand, in small batches',
  g=(('Braided babka in tins, before baking', 'Braided and set in the tins'), ('Cozonac dough proving', 'The dough, proving'), ('Freshly baked babka in its tin', 'Fresh out of the oven')),
  f_tag='Order', f_h='Order your cozonac',
  f_lead='Fill in the form, so that we know exactly how many loaves to prepare and for whom. It takes a minute.',
  i=(('Orders', 'Until Saturday, 19 December 2026'), ('Distribution', 'From 16 to 21 December'), ('Zărnești', 'Pick-up point on Saturday, 19 December'),
     ('Brașov', '7:00 - 16:00 at Strada N.D. Cocea nr. 5<br><a href="https://maps.app.goo.gl/scCSPpeNXfTH3U3q8?g_st=ic" target="_blank" rel="noopener" style="color:#57BCBC;text-decoration:underline">View on map</a><br><br>18:00 - 21:00 at Strada Graurului nr. 11<br><a href="https://maps.app.goo.gl/KhMfmg4RZEjTsfvC7?g_st=ic" target="_blank" rel="noopener" style="color:#57BCBC;text-decoration:underline">View on map</a>'), ('Payment', 'With Revolut or in cash on collection')),
  pay_btn='Pay with Revolut', pay_note='Once you have sent your order, you can pay with Revolut. In the payment note, write “Dar din Dar” and the name on the order.',
  l_nume='Full name', l_tel='Phone', l_email='Email (optional)', l_q1='Classic cozonac, 75 RON', l_q2='Babka, 90 RON', l_qs='Number of loaves',
  l_total='Total', l_loc='Where will you collect your order?', o_z='Zărnești, Saturday, 19 December', o_b='Brașov: 7:00 - 16:00 at Strada N.D. Cocea nr. 5, 18:00 - 21:00 at Strada Graurului nr. 11',
  l_pay='How will you pay?', o_rev='With Revolut, after sending the order', o_cash='In cash, on collection', l_obs='Notes', ph_obs='Optional',
  l_gdpr='I agree to the processing of my data for handling and delivering the order, in line with the <a href="/en/confidentialitate">privacy policy</a>.',
  l_send='Send the order', l_wait='Sending…', m_err='Please fill in the marked fields.', m_none='Please choose at least one loaf.',
  m_closed='Orders for this edition closed on 19 December. For details: +40 790 827 426.', hp='Leave empty',
  f_b2='Questions: +40 790 827 426',
  hero_cta='Order homemade cozonac', hero_old=('Homemade cozonac, from 3 December',), t_aria='The Dar din Dar campaign', t_tag='Charity campaign', t_date='December 2026<br>last day for orders',
  t_h='Dar din Dar: homemade cozonac', t_dl=(('Classic cozonac', '75 RON'), ('Babka', '90 RON'), ('Collection', 'Zărnești, 19 December')), t_btn='Order cozonac',
  cd_aria='Countdown to the close of cozonac orders', cd_btn='Order cozonac',
  tz=('Orders until 19 December', 'Dar din Dar', 'Homemade cozonac: classic at 75 RON and babka at 90 RON. Part becomes a gift for children.', 'Order →'),
  step='Meet the people and see how we work. Follow the announcements in the community.',
  step_old='Meet the people and see how we work. The first step is 26 November.',
  e_title='Beyond the Initiative, 26 November 2026 | Past event | JCI Brașov',
  e_desc='The JCI Brașov launch event took place on 26 November 2026 at CATTIA Brașov: two panels, eight speakers and Blitz Networking. Programme, speakers and partners.',
  e_tag='Past event', e_loc='26 November 2026',
  e_done='The event took place on Thursday, 26 November 2026. Thank you to our speakers, our partners and everyone who joined us. The programme, speakers and partners of the evening remain below.',
  e_next='<b>Under way:</b> Dar din Dar, homemade cozonac. Orders until 19 December.',
  e_part='For partnerships on future projects and events, please write to <a href="mailto:contact@jci-brasov.com">contact@jci-brasov.com</a> or call <a href="tel:+40790827426">+40 790 827 426</a>.',
  tz_ev=('Past event', 'Our launch event of 26 November 2026 at CATTIA: two panels, eight speakers and Blitz Networking.', 'See how it went →'),
  hello='Hi! I can help with the Dar din Dar cozonac campaign, projects, events or how to become a member. What would you like to know?',
  sug=('How much is the cozonac?', 'How do I order cozonac?', 'How do I become a member?', 'What projects does JCI Brașov run?'),
 ),
}


def clock(t, cls=''):
    u = ''.join('<div class="cd-unit"><span class="cd-num" data-u="%s">00</span><span class="cd-lab">%s</span></div>%s' % (k, l, '<span class="cd-sep" aria-hidden="true">:</span>' if k != 's' else '')
                for k, l in zip('dhms', t['u']))
    return ('<div class="cd-box" data-coz data-live="%s"><div class="kicker">%s</div><div class="cd-clock" role="timer" aria-label="%s">%s</div><p class="cd-date">%s</p>'
            % (t['live'], t['kick'], t['cdl'], u, t['cddate']))


def main_html(t, a, lang='ro'):
    """a = prefixul pentru resurse (gol în RO; paginile EN folosesc căi absolute)."""
    def pack(name, price, items, hi='', key='simplu', btn=''):
        return ('<div class="pack%s"><small>%s</small><div class="price">%s <span>%s</span></div><ul>%s</ul><a class="btn btn-blue" href="#comanda" data-coz-add="%s">%s</a></div>'
                % (hi, name, price, t['cur'], ''.join('<li>%s</li>' % i for i in items), key, btn))
    info = ''.join('<div><dt>%s</dt><dd>%s</dd></div>' % x for x in t['i'])
    form = '''<form class="coz-form" id="coz-form" method="POST" action="/api/cozonaci" novalidate data-cur="{cur}" data-err="{m_err}" data-none="{m_none}" data-wait="{l_wait}" data-closed="{m_closed}">
        <input type="hidden" name="lang" value="{lang}">
        <div class="field full"><label for="cz-nume">{l_nume}</label><input type="text" id="cz-nume" name="nume" autocomplete="name" maxlength="120" required></div>
        <div class="field"><label for="cz-tel">{l_tel}</label><input type="tel" id="cz-tel" name="telefon" autocomplete="tel" inputmode="tel" maxlength="40" placeholder="07xx xxx xxx" required></div>
        <div class="field"><label for="cz-email">{l_email}</label><input type="email" id="cz-email" name="email" autocomplete="email" maxlength="160"></div>
        <div class="field"><label for="cz-simplu">{l_q1}</label><input type="number" id="cz-simplu" name="simplu" min="0" max="20" step="1" value="0" inputmode="numeric" aria-describedby="cz-qs1"><small id="cz-qs1">{l_qs}</small></div>
        <div class="field"><label for="cz-babka">{l_q2}</label><input type="number" id="cz-babka" name="babka" min="0" max="20" step="1" value="0" inputmode="numeric" aria-describedby="cz-qs2"><small id="cz-qs2">{l_qs}</small></div>
        <div class="coz-total full" aria-live="polite"><span>{l_total}</span><b id="coz-sum">0 {cur}</b></div>
        <fieldset class="full"><legend>{l_loc}</legend><div class="coz-opts"><label><input type="radio" name="preluare" value="zarnesti" checked><span>{o_z}</span></label><label><input type="radio" name="preluare" value="brasov"><span>{o_b}</span></label></div></fieldset>
        <fieldset class="full"><legend>{l_pay}</legend><div class="coz-opts"><label><input type="radio" name="plata" value="revolut" checked><span>{o_rev}</span></label><label><input type="radio" name="plata" value="numerar"><span>{o_cash}</span></label></div></fieldset>
        <div class="field full"><label for="cz-obs">{l_obs}</label><textarea id="cz-obs" name="mesaj" maxlength="1000" placeholder="{ph_obs}"></textarea></div>
        <div class="hp" aria-hidden="true"><label for="cz-hp">{hp}</label><input type="text" id="cz-hp" name="_honey" tabindex="-1" autocomplete="off"></div>
        <label class="check full"><input type="checkbox" name="acord" value="1" required><span>{l_gdpr}</span></label>
        <div class="form-msg full" id="coz-msg" role="status" aria-live="polite"></div>
        <div class="full"><button class="btn btn-blue" type="submit">{l_send}</button></div>
      </form>'''.format(lang=lang, **{k: v for k, v in t.items() if isinstance(v, str)})
    gal = ''.join('<figure><img loading="lazy" decoding="async" src="/assets/img/cozonaci/%s.webp" alt="%s" width="960" height="1200"><figcaption>%s</figcaption></figure>' % (f, al, cp)
                  for f, (al, cp) in zip(('tavi', 'aluat', 'copt'), t['g']))
    steps = ''.join('<li><h3>%s</h3><p>%s</p></li>' % x for x in t['c'])
    return '''<main class="coz">
<section class="coz-hero">
  <div class="wrap coz-grid">
    <div class="coz-copy">
      <div class="crumb"><a href="./">{home}</a> / {crumb}</div>
      <span class="tag">{tag}</span>
      <h1>{h1}</h1>
      <p class="lead">{lead}</p>
      <ul class="coz-prices"><li><span>{p1}</span><b>75 {cur}</b></li><li><span>{p2}</span><b>90 {cur}</b></li></ul>
      <div class="coz-bar" id="coz-bar" hidden>
        <p class="coz-bar-top"><b><span id="coz-bar-n">0</span> {bar_of} <span id="coz-bar-t">200</span></b> {bar_txt}</p>
        <div class="coz-bar-track" id="coz-bar-track" role="progressbar" aria-valuemin="0" aria-valuemax="200" aria-valuenow="0" aria-label="{bar_aria}"><i></i></div>
        <p class="coz-bar-note">{bar_note}</p>
      </div>
      <p class="coz-when">{when}</p>
      <div class="coz-ctas"><a class="btn btn-blue" href="#comanda">{cta1}</a><a class="btn btn-ghost" href="#cum">{cta2}</a></div>
    </div>
    <figure class="coz-media">
      <video autoplay muted loop playsinline preload="metadata" poster="/assets/img/cozonaci/babka-poster.webp" width="960" height="720" aria-label="{valt}"><source src="/assets/video/babka.webm" type="video/webm"><source src="/assets/video/babka.mp4" type="video/mp4"></video>
      <button type="button" class="coz-pause" data-pause="{pause}" data-play="{play}" hidden>{pause}</button>
      <figcaption>{cap}</figcaption>
    </figure>
  </div>
</section>
<section class="countdown" aria-label="{kick}"><div class="wrap">{clock}</div></div></section>
<section class="section" id="sortimente">
  <div class="wrap">
    <span class="tag">{s_tag}</span>
    <h2>{s_h}</h2>
    <div class="packs two coz-sort">{k1}{k2}</div>
    <p class="coz-note">{s_note}</p>
  </div>
</section>
<section class="section mist" id="cum">
  <div class="wrap">
    <span class="tag blue">{c_tag}</span>
    <h2>{c_h}</h2>
    <ol class="steps">{steps}</ol>
    <p class="coz-proverb">{prov}</p>
  </div>
</section>
<section class="section" id="bucatarie">
  <div class="wrap">
    <span class="tag teal">{g_tag}</span>
    <h2>{g_h}</h2>
    <div class="coz-gal">{gal}</div>
  </div>
</section>
<section class="section mist" id="comanda">
  <div class="wrap">
    <span class="tag">{f_tag}</span>
    <h2>{f_h}</h2>
    <p class="lead">{f_lead}</p>
    <div class="coz-order">
      <div class="coz-info">
        <dl>{info}</dl>
        <div class="coz-pay"><a class="btn btn-blue" href="{revolut}" target="_blank" rel="noopener">{pay_btn}</a><p>{pay_note}</p></div>
        <div class="cta-row"><a class="btn btn-ghost on-light" href="tel:+40790827426">{f_b2}</a></div>
      </div>
      {form}
    </div>
  </div>
</section>
</main>'''.format(wa=WA, revolut=REVOLUT, info=info, form=form, clock=clock(t), k1=pack(t['p1'], '75', t['s1'], '', 'simplu', t['b1']), k2=pack(t['p2'], '90', t['s2'], ' hi', 'babka', t['b2']), steps=steps, gal=gal,
                 **{k: v for k, v in t.items() if isinstance(v, str)})


def cut_div(s, start):
    """Scoate blocul <div ...>...</div> care începe la poziția start."""
    i, depth = start, 0
    for m in re.finditer(r'<div\b|</div>', s[start:]):
        depth += 1 if m.group(0) != '</div>' else -1
        if depth == 0:
            return s[:start] + s[start + m.end():]
    return s


def cut_section(s, sid):
    m = re.search(r'<section\b[^>]*\bid="%s"[^>]*>' % sid, s)
    if not m:
        return s
    e = s.index('</section>', m.start()) + len('</section>')
    return s[:m.start()] + s[e:]


def page(lang):
    t = T[lang]
    d = '' if lang == 'ro' else 'en/'
    s = rd(d + 'proiecte.html')
    url_old, url_new = 'https://jci-brasov.com/' + d + 'proiecte', 'https://jci-brasov.com/' + d + 'cozonaci'
    s = s.replace('https://jci-brasov.com/proiecte', 'https://jci-brasov.com/cozonaci').replace('https://jci-brasov.com/en/proiecte', 'https://jci-brasov.com/en/cozonaci')
    old_title = re.search(r'<title>(.*?)</title>', s).group(1)
    old_desc = re.search(r'<meta name="description" content="(.*?)">', s).group(1)
    s = s.replace(old_title, t['title']).replace(old_desc, t['desc'])
    s = re.sub(r'https://jci-brasov\.com/assets/img/og-jci-brasov(-en)?\.jpg', 'https://jci-brasov.com/assets/img/cozonaci/og-cozonaci.jpg', s)
    s = re.sub(r'(<meta property="og:image:height" content=")\d+', r'\g<1>630', s)
    s = re.sub(r'(<meta property="og:image:alt" content=")[^"]*', r'\g<1>' + t['valt'], s)
    s = re.sub(r'<script type="application/ld\+json">.*?</script>',
               '<script type="application/ld+json">{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": 1, "name": "JCI Brașov", "item": "https://jci-brasov.com/%s"}, {"@type": "ListItem", "position": 2, "name": "%s", "item": "%s"}]}</script>' % (d, t['h1'], url_new),
               s, count=1, flags=re.S)
    css_v, js_v = ver(CSS), ver(JS)
    s = s.replace('</head>', '<link rel="stylesheet" href="/assets/css/cozonaci.css?v=%s">\n<link rel="preload" as="image" href="/assets/img/cozonaci/babka-poster.webp" fetchpriority="high">\n<script src="/assets/js/cozonaci.js?v=%s" defer></script>\n</head>' % (css_v, js_v), 1)
    s = re.sub(r'<main>.*?</main>', lambda m: main_html(t, '', lang), s, count=1, flags=re.S)
    s = s.replace(' aria-current="page"', '')
    wr(d + 'cozonaci.html', s)


def nav(s, lang, name):
    t = T[lang]
    old = 'Eveniment' if lang == 'ro' else 'Event'
    for pre in ('', '/'):
        s = s.replace('<li><a href="%seveniment">%s</a></li>' % (pre, old), '<li><a href="%seveniment">%s</a></li>' % (pre, t['events']))
        s = s.replace('<li><a href="%seveniment" aria-current="page">%s</a></li>' % (pre, old), '<li><a href="%seveniment" aria-current="page">%s</a></li>' % (pre, t['events']))
    if '>%s</a></li><li><a href="' % t['nav'] not in s and 'cozonaci">%s</a></li>' % t['nav'] not in s:
        s = re.sub(r'<li><a href="(/?)eveniment"( aria-current="page")?>(?=%s</a>)' % t['events'], lambda m: '<li><a href="%scozonaci">%s</a></li>' % (m.group(1), t['nav']) + m.group(0), s)
    if name == 'cozonaci.html':
        s = s.replace('cozonaci">%s</a></li>' % t['nav'], 'cozonaci" aria-current="page">%s</a></li>' % t['nav'])
    # subsol
    for old_f in ('Evenimentul din 26 noiembrie', 'The 26 November event'):
        s = re.sub(r'<li><a href="(/?)eveniment">%s</a></li>' % re.escape(old_f),
                   lambda m: '<li><a href="%scozonaci">%s</a></li>\n        <li><a href="%seveniment">%s</a></li>' % (m.group(1), t['foot_coz'], m.group(1), t['foot_ev']), s)
    # asistentul
    s = re.sub(r'(<div id="jchat" data-hello=")[^"]*', lambda m: m.group(1) + t['hello'], s)
    s = re.sub(r'<div class="jc-sug">.*?</div>', lambda m: '<div class="jc-sug">' + ''.join('<button type="button">%s</button>' % q for q in t['sug']) + '</div>', s, count=1, flags=re.S)
    return s


OLD_CD = re.compile(r'<script>\(function\(\)\{var start=Date\.UTC\(2026,10,26.*?</script>\n?', re.S)


def home(lang):
    t = T[lang]
    d = '' if lang == 'ro' else 'en/'
    s = rd(d + 'index.html')
    s = re.sub(r'<a class="btn btn-blue" href="eveniment#rezerva">(Vino pe 26 noiembrie|Join us on 26 November)</a>', '<a class="btn btn-blue" href="cozonaci">%s</a>' % t['hero_cta'], s)
    for old in t['hero_old']:
        s = s.replace('<a class="btn btn-blue" href="cozonaci">%s</a>' % old, '<a class="btn btn-blue" href="cozonaci">%s</a>' % t['hero_cta'])
    dl = ''.join('\n        <dt>%s</dt><dd>%s</dd>' % x for x in t['t_dl'])
    ticket = ('<aside class="ticket" aria-label="%s">\n      <span class="tag">%s</span>\n      <div class="date"><b>16</b><span>%s</span></div>\n      <h2 class="as-h3t">%s</h2>\n      <dl>%s\n      </dl>\n      <a class="btn btn-blue" href="cozonaci">%s</a>\n    </aside>'
              % (t['t_aria'], t['t_tag'], t['t_date'], t['t_h'], dl, t['t_btn']))
    s = re.sub(r'<aside class="ticket".*?</aside>', lambda m: ticket, s, count=1, flags=re.S)
    cd = '<section class="countdown" aria-label="%s"><div class="wrap">%s<div class="cta-row"><a class="btn btn-blue" href="cozonaci">%s</a></div></div></div></section>' % (t['cd_aria'], clock(t), t['cd_btn'])
    s = re.sub(r'<section class="countdown".*?</section>', lambda m: cd, s, count=1, flags=re.S)
    tz = '<a class="teaser" href="cozonaci"><small>%s</small><h3>%s</h3><p>%s</p><span class="go">%s</span></a>' % t['tz']
    ev = '<a class="teaser" href="eveniment"><small>%s</small><h3>Beyond the Initiative</h3><p>%s</p><span class="go">%s</span></a>' % t['tz_ev']
    s = re.sub(r'<a class="teaser" href="cozonaci">.*?</a>', lambda m: tz, s, count=1, flags=re.S)
    if 'class="teaser" href="cozonaci"' not in s:
        s = re.sub(r'<a class="teaser" href="eveniment">.*?</a>', lambda m: tz + '\n      ' + ev, s, count=1, flags=re.S)
        s = s.replace('<div class="teasers">', '<div class="teasers coz-four">', 1)
    s = s.replace(t['step_old'], t['step'])
    s = OLD_CD.sub('', s)
    s = re.sub(r'<script src="/assets/js/vip\.js[^>]*></script>\n?', '', s)
    if '/assets/js/cozonaci.js' not in s:
        s = s.replace('</head>', '<link rel="stylesheet" href="/assets/css/cozonaci.css?v=%s">\n<script src="/assets/js/cozonaci.js?v=%s" defer></script>\n</head>' % (ver(CSS), ver(JS)), 1)
    wr(d + 'index.html', s)


def event(lang):
    t = T[lang]
    d = '' if lang == 'ro' else 'en/'
    s = rd(d + 'eveniment.html')
    if 'class="ev-done"' in s:
        n = re.sub(r'(<a class="ev-next" href="cozonaci">).*?(</a>)', lambda m: m.group(1) + t['e_next'] + m.group(2), s, count=1, flags=re.S)
        if n != s:
            wr(d + 'eveniment.html', n)
        return
    old_title = re.search(r'<title>(.*?)</title>', s).group(1)
    old_desc = re.search(r'<meta name="description" content="(.*?)">', s).group(1)
    s = s.replace(old_title, t['e_title']).replace(old_desc, t['e_desc'])
    m = re.search(r'<!--toplive-->(<style>.*?</style>).*?<!--/toplive-->', s, re.S)
    top = ('<!--toplive-->%s<a class="ev-next" href="cozonaci">%s</a><div class="top-head"><span class="tag">%s</span><span class="tl-loc">%s</span><h1>JCI Brașov Beyond the Initiative</h1></div><p class="ev-done">%s</p><!--/toplive-->'
           % (m.group(1), t['e_next'], t['e_tag'], t['e_loc'], t['e_done']))
    s = s[:m.start()] + top + s[m.end():]
    for cls in ('<div class="countdown compact">', '<div class="cd-ctas"', '<div class="reg">'):
        i = s.find(cls)
        if i >= 0:
            s = cut_div(s, i)
    for sid in ('cu-ce-pleci', 'vip', 'rezerva', 'intrebari', 'formular-sponsor'):
        s = cut_section(s, sid)
    # pachetele de sponsorizare ale evenimentului: scoase; rămân partenerii
    a = s.find('<h2 style="margin-top:56px">')
    if a >= 0:
        b = s.index('</section>', a)
        s = s[:a] + '<p class="coz-note">%s</p>\n  </div>\n' % t['e_part'] + s[b:]
    s = re.sub(r'<a class="btn btn-blue sticky-cta"[^>]*>.*?</a>\n?', '', s)
    s = re.sub(r'<script type="application/ld\+json">(?:(?!</script>).)*"FAQPage".*?</script>\n?', '', s, flags=re.S)
    s = OLD_CD.sub('', s)
    for js in ('vip', 'formular'):
        s = re.sub(r'<script src="/assets/js/%s\.js[^>]*></script>\n?' % js, '', s)
    if '/assets/css/cozonaci.css' not in s:
        s = s.replace('</head>', '<link rel="stylesheet" href="/assets/css/cozonaci.css?v=%s">\n</head>' % ver(CSS), 1)
    wr(d + 'eveniment.html', s)


def sitemap():
    s = rd('sitemap.xml')
    if '/cozonaci' in s:
        return
    alt = '<xhtml:link rel="alternate" hreflang="ro" href="https://jci-brasov.com/cozonaci"/><xhtml:link rel="alternate" hreflang="en" href="https://jci-brasov.com/en/cozonaci"/>'
    add = ''.join('  <url><loc>https://jci-brasov.com/%scozonaci</loc><lastmod>2026-11-27</lastmod>%s</url>\n' % (d, alt) for d in ('', 'en/'))
    wr('sitemap.xml', s.replace('  <url><loc>https://jci-brasov.com/despre</loc>', add + '  <url><loc>https://jci-brasov.com/despre</loc>', 1))


def run():
    os.makedirs(P + 'assets/js', exist_ok=True)
    wr('assets/css/cozonaci.css', CSS + '.teasers.coz-four{grid-template-columns:repeat(4,1fr)}@media(max-width:1100px){.teasers.coz-four{grid-template-columns:1fr 1fr}}@media(max-width:640px){.teasers.coz-four{grid-template-columns:1fr}}\n')
    wr('assets/js/cozonaci.js', JS)
    for lang in ('ro', 'en'):
        event(lang)
        home(lang)
        page(lang)
        d = '' if lang == 'ro' else 'en/'
        for f in sorted(os.listdir(P + d)):
            if f.endswith('.html') and f != 'app.html':
                s = rd(d + f)
                n = nav(s, lang, f)
                n = re.sub(r'(/assets/css/cozonaci\.css\?v=)[a-f0-9]+', r'\g<1>' + ver(CSS), n)  # versiunea curentă pe toate paginile
                n = re.sub(r'(/assets/js/cozonaci\.js\?v=)[a-f0-9]+', r'\g<1>' + ver(JS), n)
                if n != s:
                    wr(d + f, n)
    sitemap()
    print('cozonaci: gata')


if __name__ == '__main__':
    run()
