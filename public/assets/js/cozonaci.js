// Campania Dar din Dar: cronometru până la închiderea comenzilor, controlul clipului și formularul de comandă (src/cozonaci.py)
(function(){
var end=Date.UTC(2026,11,16,21,59,59); // 16 decembrie 2026, 23:59:59, ora României (același termen în worker/cozonaci.js)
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
chk(f.elements.telefon,f.elements.telefon.value.replace(/\D/g,'').length<9);
chk(f.elements.email,f.elements.email.value.trim()!==''&&!f.elements.email.checkValidity());
var none=num(qs)+num(qb)<1;chk(qs,none);bad(qb,none);
chk(f.elements.acord,!f.elements.acord.checked);
if(first){ev.preventDefault();msg.textContent=none&&first===qs?f.dataset.none:f.dataset.err;msg.className='form-msg err show full';first.focus();return;}
var sb=f.querySelector('button[type=submit]');sb.disabled=true;sb.textContent=f.dataset.wait;
});
}
})();
