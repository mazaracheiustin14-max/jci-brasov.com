// E-mailul „Ultima zi de precomenzi la cozonaci” (Dar din Dar), după codul HTML trimis de Iustin pe 16 dec 2026.
// Singura adăugire față de codul lui: rândul de dezabonare din subsol. Tot pe 16 dec a cerut două schimbări de text și poza din clip
// (public/assets/img/cozonaci/email-clip.gif: imagine animată din 9 cadre ale clipului de pe Facebook, primul fiind copilul la ghișeu cu cecul;
// Gmail nu redă video în e-mail, deci animația ține loc de redare, iar atingerea ei deschide clipul).
// Pleacă prin scriptul din Gmail al contului JCI (worker/invitatii.js, coada /api/invitatii/de-trimis), după invitația la Banca Dorințelor.
// Setarea D1 `coz_mail_mod`: lipsă = oprit; `test` = doar adresele din `coz_mail_test` (dacă lipsește, cele din `invit_test`);
// `live-acord` = înscrișii confirmați la Beyond the Initiative cu acord de marketing, adresă reală, nedezabonați; `live-toti` = și cei fără acord.
// Coloana `inscrieri.coz_mail` ține data trimiterii. Pentru a retrimite testul: UPDATE inscrieri SET coz_mail=NULL WHERE email='...'.
const SITE = "https://jci-brasov.com";
export const CMAIL_BASE = 100000000; // id în coadă: -(CMAIL_BASE + id); sub invitația la Banca Dorințelor (-3e8)

// Imaginile se încarcă de pe site, ca în codul lui Iustin, nu atașate în e-mail: atașat, logoul apărea în Mail pe iPhone ca fișier „logo.png”, nu ca imagine.
export function buildCozonaciEmail(row) {
  const subject = "Ultima zi de precomenzi la cozonaci";
  const img = (k, f) => SITE + "/assets/img/" + f;
  const dez = row && row.token ? SITE + "/dezabonare/" + row.token : "mailto:contact@jci-brasov.com?subject=Dezabonare";
  const html = `<!DOCTYPE html>
<html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ultima zi de precomenzi la cozonaci</title></head>
<body style="margin:0;padding:0;background:#EEF3F7;">
<div style="display:none;max-height:0;overflow:hidden;">Ultima zi la preț special. Precomenzile se închid diseară, la 23:59.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EEF3F7"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" bgcolor="#130F2D" style="width:100%;max-width:560px;background:#130F2D;">

<!-- LOGO -->
<tr><td style="padding:28px 32px 0;font-family:Arial,sans-serif;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td><a href="https://jci-brasov.com"><img src="${img("logo", "logo-jci-brasov-invers.png")}" width="112" alt="JCI Brașov" style="display:block;border:0;color:#ffffff;"></a></td><td align="right" style="font-family:Arial,sans-serif;font-size:15px;color:#57BCBC;">Dar din Dar</td></tr></table></td></tr>

<!-- TITLU -->
<tr><td style="padding:24px 32px 0;font-family:Arial,sans-serif;"><h1 style="margin:0;font-size:32px;line-height:1.2;font-weight:700;color:#ffffff;">Există un cozonac care nu ajunge doar pe masa ta.<br><span style="color:#0097D7;">Diseară, la 23:59, se închid precomenzile.</span></h1></td></tr>

<!-- TEXT -->
<tr><td style="padding:16px 32px 0;font-family:Arial,sans-serif;">
<p style="margin:0;font-size:17px;line-height:1.55;color:#ffffff;">Tu te bucuri de un cozonac de casă. Din profit, noi cumpărăm cadouri de sărbători pentru copii din familii defavorizate.</p>
<p style="margin:14px 0 0;font-size:17px;line-height:1.55;color:#ffffff;">Documentăm tot, ca să vezi bucuria din ochii copiilor.</p>
<p style="margin:14px 0 0;font-size:17px;line-height:1.55;font-weight:700;color:#ffffff;">Ia unul pentru acasă și unul pentru colegii din echipă. Azi e ultima zi pentru precomenzi.</p>
</td></tr>

<!-- BUTON COZONACI -->
<tr><td style="padding:24px 32px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#0097D7" style="background:#0097D7;"><a href="https://jci-brasov.com/cozonaci" style="display:block;padding:18px 12px;font-family:Arial,sans-serif;font-size:18px;font-weight:700;color:#ffffff;text-decoration:none;">Precomandă acum</a></td></tr></table></td></tr>
<tr><td style="padding:12px 32px 0;font-family:Arial,sans-serif;"><p style="margin:0;font-size:15px;line-height:1.5;color:#C9D3E0;text-align:center;">Preț de precomandă: cozonac simplu 75 lei, babka cu nucă și cacao 90 lei.</p></td></tr>

<!-- CLIP -->
<tr><td style="padding:28px 32px 0;font-family:Arial,sans-serif;"><a href="https://www.facebook.com/reel/2218045505771438"><img src="${img("hero", "cozonaci/email-clip.gif")}" width="496" alt="Vezi clipul Dar din Dar pe Facebook" style="display:block;width:100%;height:auto;border:0;"></a><p style="margin:12px 0 0;text-align:center;"><a href="https://www.facebook.com/reel/2218045505771438" style="font-size:16px;font-weight:700;color:#ffffff;">&#9654; Vezi clipul pe Facebook</a></p></td></tr>

<!-- BANCA DORINTELOR -->
<tr><td style="padding:32px 32px 0;font-family:Arial,sans-serif;"><div style="border-top:2px solid #EFC40F;font-size:1px;line-height:1px;">&nbsp;</div>
<h2 style="margin:24px 0 8px;font-size:23px;line-height:1.25;color:#ffffff;">Există o bancă unde nu se depun bani</h2>
<p style="margin:0;font-size:16px;line-height:1.55;color:#ffffff;">Aici se depun dorințe. Copiii vin cu scrisoarea către Moș Crăciun, pictează un globuleț și pleacă cu o amintire. Tu îți ridici cozonacul și te invităm și la un vin fiert. Un alt punct de preluare este în Brașov.</p>
<p style="margin:12px 0 0;font-size:16px;line-height:1.55;color:#ffffff;"><b>Banca Dorințelor, sâmbătă, 19 decembrie</b>, în clădirea istorică BCR din Zărnești. Copiii intră gratuit. Locurile la ateliere sunt limitate.</p></td></tr>

<!-- BUTON INSCRIERE -->
<tr><td style="padding:20px 32px 0;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#0097D7" style="background:#0097D7;"><a href="https://jci-brasov.com/banca-dorintelor" style="display:block;padding:18px 12px;font-family:Arial,sans-serif;font-size:18px;font-weight:700;color:#ffffff;text-decoration:none;">Înscrie familia</a></td></tr></table></td></tr>

<!-- CONTACT -->
<tr><td style="padding:32px 32px 28px;font-family:Arial,sans-serif;"><p style="margin:0;font-size:13px;line-height:1.5;color:#C9D3E0;">JCI Brașov, +40 790 827 426, <a href="mailto:contact@jci-brasov.com" style="color:#C9D3E0;">contact@jci-brasov.com</a></p><p style="margin:10px 0 0;font-size:12px;line-height:1.5;color:#C9D3E0;">Primești acest e-mail pentru că faci parte din comunitatea JCI Brașov. <a href="${dez}" style="color:#C9D3E0;">Dezabonare</a></p></td></tr>

</table></td></tr></table></body></html>`;
  const text = [
    "Există un cozonac care nu ajunge doar pe masa ta. Diseară, la 23:59, se închid precomenzile.", "",
    "Tu te bucuri de un cozonac de casă. Din profit, noi cumpărăm cadouri de sărbători pentru copii din familii defavorizate.", "",
    "Documentăm tot, ca să vezi bucuria din ochii copiilor.", "",
    "Ia unul pentru acasă și unul pentru colegii din echipă. Azi e ultima zi pentru precomenzi.", "",
    "Precomandă acum: " + SITE + "/cozonaci",
    "Preț de precomandă: cozonac simplu 75 lei, babka cu nucă și cacao 90 lei.", "",
    "Vezi clipul pe Facebook: https://www.facebook.com/reel/2218045505771438", "",
    "Există o bancă unde nu se depun bani",
    "Aici se depun dorințe. Copiii vin cu scrisoarea către Moș Crăciun, pictează un globuleț și pleacă cu o amintire. Tu îți ridici cozonacul și te invităm și la un vin fiert. Un alt punct de preluare este în Brașov.", "",
    "Banca Dorințelor, sâmbătă, 19 decembrie, în clădirea istorică BCR din Zărnești. Copiii intră gratuit. Locurile la ateliere sunt limitate.",
    "Înscrie familia: " + SITE + "/banca-dorintelor", "",
    "JCI Brașov, +40 790 827 426, contact@jci-brasov.com", "", "Dezabonare: " + dez].join("\n");
  const out = { subject, html, text };
  return out;
}
