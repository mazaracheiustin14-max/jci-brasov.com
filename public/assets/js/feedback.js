// Chestionarul de feedback (src/feedback.py): nota din e-mail (?n=1..5) se bifează la prima întrebare și se salvează imediat.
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
