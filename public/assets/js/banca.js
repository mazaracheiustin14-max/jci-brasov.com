// Banca Dorințelor: totalul donației din formular și verificarea câmpurilor (src/banca.py)
(function () {
  var f = document.getElementById('bd-form');
  if (!f) return;
  var PRET = 50, a = f.elements.adulti, out = document.getElementById('bd-total'), msg = f.querySelector('.form-msg');
  function total() {
    var n = Math.max(1, Math.min(10, parseInt(a.value, 10) || 1));
    out.innerHTML = '<b>' + (n * PRET) + ' lei</b>' + n + (n === 1 ? ' adult' : ' adulți') + ' x ' + PRET + ' lei. Copiii intră gratuit.';
  }
  a.addEventListener('input', total);
  total();
  f.addEventListener('submit', function (e) {
    var bad = [];
    if (f.elements.nume.value.trim().length < 3) bad.push('numele părintelui');
    if (f.elements.telefon.value.replace(/\D/g, '').length < 9) bad.push('telefonul');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(f.elements.email.value.trim())) bad.push('adresa de e-mail');
    if ((parseInt(f.elements.copii.value, 10) || 0) > 0 && !f.elements.varste.value.trim()) bad.push('vârstele copiilor');
    if (!f.elements.acord.checked) bad.push('acordul pentru prelucrarea datelor');
    if (!bad.length) return;
    e.preventDefault();
    msg.textContent = 'Mai lipsesc: ' + bad.join(', ') + '.';
    msg.className = 'form-msg err show';
    msg.scrollIntoView({ block: 'center' });
  });
})();
