// Banca Dorințelor: scriptul din macheta paginii (src/banca-sursa.html), mutat aici de src/banca.py. Nu se editează de mână.
{
  const hd = document.getElementById('hd'), mt = document.getElementById('mt');
  mt.addEventListener('click', () => {
    const o = hd.classList.toggle('open');
    mt.setAttribute('aria-expanded', o);
    mt.textContent = o ? 'Închide meniul' : 'Deschide meniul';
  });

  // rozeta guilloche din cec
  const g = document.getElementById('ros');
  let out = '';
  const cols = ['#0097D7', '#57BCBC'];
  for (let k = 0; k < 2; k++) {
    let pts = [];
    const R = k ? 62 : 82, r = k ? 9 : 13, n = k ? 22 : 30;
    for (let i = 0; i <= 720; i++) {
      const t = i / 720 * Math.PI * 2;
      const rad = R + r * Math.sin(n * t);
      pts.push((rad * Math.cos(t)).toFixed(1) + ',' + (rad * Math.sin(t)).toFixed(1));
    }
    out += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' + cols[k] + '" stroke-width="1"/>';
  }
  for (let a = 0; a < 36; a++) {
    out += '<ellipse rx="44" ry="16" transform="rotate(' + a * 5 + ')" fill="none" stroke="#130F2D" stroke-width=".45" opacity=".35"/>';
  }
  out += '<circle r="38" fill="#ffffff"/><circle r="38" fill="none" stroke="#130F2D" stroke-width="1"/>';
  g.innerHTML = out;

  // numărătoare inversă până duminică, 20 decembrie 2026, 16:00 ora României
  const target = new Date('2026-12-20T16:00:00+02:00').getTime();
  const el = id => document.getElementById(id);
  const pad = v => String(v).padStart(2, '0');
  const tick = () => {
    let diff = Math.max(0, target - Date.now());
    const d = Math.floor(diff / 864e5); diff -= d * 864e5;
    const h = Math.floor(diff / 36e5); diff -= h * 36e5;
    const m = Math.floor(diff / 6e4); diff -= m * 6e4;
    el('d').textContent = pad(d); el('h').textContent = pad(h);
    el('m').textContent = pad(m); el('s').textContent = pad(Math.floor(diff / 1e3));
    if (target - Date.now() <= 0) document.getElementById('cdh').textContent = 'Ghișeele sunt deschise';
  };
  tick(); setInterval(tick, 1000);

  // FORMULAR DE ÎNSCRIERE: validarea din machetă, apoi trimitere obișnuită la /api/banca, care răspunde cu biletul familiei.
  const frm = document.getElementById('frm'), msg = document.getElementById('msg'), sub = document.getElementById('sub');
  const setErr = (id, inp, text) => {
    document.getElementById(id).textContent = text || '';
    if (inp) inp.setAttribute('aria-invalid', text ? 'true' : 'false');
    return !text;
  };
  const check = () => {
    const f = frm.elements;
    let ok = true;
    ok = setErr('e-nume', f.nume, f.nume.value.trim().length < 3 ? 'Scrie numele complet.' : '') && ok;
    ok = setErr('e-tel', f.telefon, /^(\+?4?0)?7\d{8}$/.test(f.telefon.value.replace(/[\s.-]/g, '')) ? '' : 'Număr de mobil invalid.') && ok;
    ok = setErr('e-email', f.email, /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim()) ? '' : 'Adresă de e-mail invalidă.') && ok;
    const a = +f.adulti.value, c = +f.copii.value;
    ok = setErr('e-adulti', f.adulti, a >= 1 && a <= 10 ? '' : 'Între 1 și 10.') && ok;
    ok = setErr('e-copii', f.copii, c >= 0 && c <= 10 ? '' : 'Între 0 și 10.') && ok;
    ok = setErr('e-gdpr', f.acord, f.acord.checked ? '' : 'Bifează acordul ca să putem înregistra înscrierea.') && ok;
    return ok;
  };
  const don = document.getElementById('don');
  const total = () => {
    const n = Math.max(1, Math.min(10, parseInt(frm.elements.adulti.value, 10) || 1));
    don.innerHTML = '<b>' + n * 50 + ' lei</b>' + n + (n === 1 ? ' adult' : ' adulți') + ' x 50 lei. Copiii intră gratuit.';
  };
  frm.elements.adulti.addEventListener('input', total); total();
  frm.addEventListener('submit', e => {
    msg.className = 'msg full'; msg.textContent = '';
    if (!check()) { e.preventDefault(); frm.querySelector('[aria-invalid=true]')?.focus(); return; }
    sub.textContent = 'Se trimite…';
    setTimeout(() => { sub.disabled = true; }, 0);
  });
  window.addEventListener('pageshow', () => { sub.disabled = false; sub.textContent = 'Trimite înscrierea'; });
  frm.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') check(); });
}
