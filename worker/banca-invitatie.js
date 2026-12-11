// Invitația la Banca Dorințelor (19 decembrie 2026, Zărnești), după codul HTML trimis de Iustin pe 11 dec 2026.
// Imaginea de sus (decupată din afișul trimis de Iustin pe 11 dec 2026, 1200 x 800; ?v= se schimbă la fiecare înlocuire, Gmail ține imaginile în memorie): public/assets/img/banca/email-banca-dorintelor-cec.jpg.
// Pleacă prin scriptul din Gmail al contului JCI (worker/invitatii.js, coada /api/invitatii/de-trimis), după reamintirea de feedback.
// Setarea D1 `banca_inv_mod`: lipsă = oprit; `test` = doar adresele din `invit_test`; `live-acord` = înscrișii confirmați la
// Beyond the Initiative cu acord de marketing, adresă reală, nedezabonați, neînscriși deja la Banca Dorințelor; `live-toti` = și cei fără acord.
// Textul: cel trimis de Iustin pe 11 dec 2026, ora 15:52 (locația rămâne „sucursala BCR”, decizia lui din 8 dec). Coloana `inscrieri.banca_inv` ține data trimiterii.
const SITE = "https://jci-brasov.com";
export const BINV_BASE = 300000000; // id în coadă: -(BINV_BASE + id); sub mulțumiri (-5e8)

// web = true: aceeași invitație ca pagină (/banca-invitatie), pentru linkul din comunitatea de WhatsApp: fără dezabonare, cu previzualizare la distribuire.
export function buildBancaInvitatie(row, cid = false, web = false) {
  const subject = "Moș Crăciun și-a deschis sucursală la Zărnești \u{1F385}";
  const titlu = "Moș Crăciun și-a deschis sucursală la Zărnești";
  const pre = "Sâmbătă, 19 decembrie. Scrisori către Moș Crăciun, globulețe pictate, vin fiert și cozonac.";
  const img = (k, f) => (cid ? "cid:" + k : SITE + "/assets/img/" + f);
  const dez = row && row.token ? SITE + "/dezabonare/" + row.token : "mailto:contact@jci-brasov.com?subject=Dezabonare";
  const page = SITE + "/banca-dorintelor?utm_source=newsletter&utm_medium=email&utm_campaign=banca-dorintelor";
  const html = `<!DOCTYPE html>
<html lang="ro" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${titlu}</title>${web ? `<meta name="robots" content="noindex"><meta name="description" content="${pre}"><meta property="og:type" content="website"><meta property="og:title" content="${titlu}"><meta property="og:description" content="${pre}"><meta property="og:url" content="${SITE}/banca-invitatie"><meta property="og:image" content="${SITE}/assets/img/banca/email-banca-dorintelor-cec.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="800"><link rel="icon" href="/favicon.ico">` : ""}
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;800&family=Arvo:ital@0;1&display=swap" rel="stylesheet">
<style>
  body{margin:0;padding:0;background:#EEF1F5;}
  a{color:#0097D7;}
  @media only screen and (max-width:620px){
    .wrap{width:100% !important;}
    .px{padding-left:24px !important;padding-right:24px !important;}
    .h1{font-size:30px !important;line-height:36px !important;}
    .stack{display:block !important;width:100% !important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:#EEF1F5;">

<!-- Preheader (ascuns) -->
<div style="display:none;max-height:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#EEF1F5;">
${pre}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
</div>

<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EEF1F5" style="background:#EEF1F5;">
<tr><td align="center" style="padding:24px 12px;">

<!--[if mso]><table role="presentation" width="600" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" class="wrap" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#FFFFFF;">

  <!-- HEADER -->
  <tr>
    <td bgcolor="#130F2D" align="center" style="background:#130F2D;padding:22px 40px;">
      <img src="${img("logo", "logo-jci-brasov-invers.png")}" alt="JCI Brașov" height="40" style="display:block;height:40px;width:auto;border:0;">
    </td>
  </tr>

  <!-- HERO -->
  <tr>
    <td style="padding:0;">
      <a href="https://jci-brasov.com/banca-dorintelor?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=banca-dorintelor&amp;utm_content=hero">
        <img src="${img("hero", "banca/email-banca-dorintelor-cec.jpg?v=2")}" width="600" height="400" alt="Depune o dorință. Retrage o amintire. Cecul Băncii Dorințelor, aprobat de Moș Crăciun" style="display:block;width:100%;max-width:600px;height:auto;border:0;">
      </a>
    </td>
  </tr>

  <!-- TITLU -->
  <tr>
    <td class="px" style="padding:44px 56px 8px 56px;">
      <p style="margin:0 0 14px 0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:13px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#0097D7;">Banca Dorințelor, sâmbătă, 19 decembrie</p>
      <h1 class="h1" style="margin:0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:34px;line-height:42px;font-weight:800;color:#130F2D;">${titlu}</h1>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;"><tr><td width="56" height="3" bgcolor="#EFC40F" style="background:#EFC40F;font-size:0;line-height:0;">&nbsp;</td></tr></table>
    </td>
  </tr>

  <!-- TEXT EMOȚIONAL -->
  <tr>
    <td class="px" style="padding:24px 56px 0 56px;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:17px;line-height:28px;color:#2B2840;">
      <p style="margin:0 0 18px 0;">Decembrie e luna în care toată lumea vrea ceva de la voi: închideri de an, termene, cadouri, liste. Și printre toate, copiii întreabă de trei ori pe zi când vine Moș Crăciun.</p>
      <p style="margin:0 0 18px 0;">Sunt doar câțiva ani în care mai cred în el cu toată inima. Iar anii ăștia trec mai repede decât orice termen din calendar.</p>
      <p style="margin:0 0 18px 0;">Așa că am deschis o bancă doar pentru ei. Pe <strong style="color:#130F2D;">19 decembrie</strong>, sucursala BCR din Zărnești devine <strong style="color:#130F2D;">Banca Dorințelor</strong>, iar ghișeele se deschid doar pentru cei mici.</p>
      <p style="margin:0 0 18px 0;">Copiii își depun scrisoarea către Moș Crăciun și primesc chitanță cu ștampilă, apoi își pictează propriul globuleț. Voi vă ridicați cozonacul, luați un vin fiert și stați de vorbă cu alți părinți din comunitate.</p>
      <p style="margin:0 0 18px 0;">O după-amiază fără mailuri și fără ședințe. Doar voi, copiii și cel mai neobișnuit ghișeu din Brașov.</p>
    </td>
  </tr>

  <!-- CITAT -->
  <tr>
    <td class="px" style="padding:14px 56px 8px 56px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="3" bgcolor="#57BCBC" style="background:#57BCBC;font-size:0;line-height:0;">&nbsp;</td>
          <td style="padding:6px 0 6px 22px;font-family:Arvo,Georgia,'Times New Roman',serif;font-style:italic;font-size:19px;line-height:30px;color:#130F2D;">
            Peste ani, globulețul pictat de ei va atârna tot în bradul vostru. Și o să vă amintiți exact ziua în care l-au făcut.
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <!-- CE FACE COPILUL -->
  <tr>
    <td class="px" style="padding:36px 56px 6px 56px;">
      <h2 style="margin:0 0 6px 0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:22px;line-height:30px;font-weight:800;color:#130F2D;">Ce găsiți la bancă</h2>
      <p style="margin:0 0 18px 0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:15px;line-height:24px;color:#5A5770;">La intrare, fiecare copil își deschide propriul cont. Strânge câte o ștampilă la fiecare ghișeu, iar la ieșire îl așteaptă o surpriză.</p>
    </td>
  </tr>
  <tr>
    <td class="px" style="padding:0 56px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;">
        <tr>
          <td valign="top" width="44" style="padding:16px 0;border-top:1px solid #E3E6EE;font-size:20px;font-weight:800;color:#0097D7;">01</td>
          <td valign="top" style="padding:16px 0;border-top:1px solid #E3E6EE;">
            <p style="margin:0;font-size:16px;font-weight:800;color:#130F2D;">Ghișeul de Depuneri</p>
            <p style="margin:4px 0 0 0;font-size:15px;line-height:23px;color:#2B2840;">Copiii își scriu scrisoarea către Moș Crăciun și o depun la ghișeu. Primesc chitanță cu ștampilă, ca la bancă.</p>
          </td>
        </tr>
        <tr>
          <td valign="top" width="44" style="padding:16px 0;border-top:1px solid #E3E6EE;font-size:20px;font-weight:800;color:#0097D7;">02</td>
          <td valign="top" style="padding:16px 0;border-top:1px solid #E3E6EE;">
            <p style="margin:0;font-size:16px;font-weight:800;color:#130F2D;">Monetăria de globulețe</p>
            <p style="margin:4px 0 0 0;font-size:15px;line-height:23px;color:#2B2840;">Atelier creativ în care fiecare copil își pictează propriul globuleț și îl ia acasă, pentru bradul vostru. Materialele le pregătim noi.</p>
          </td>
        </tr>
        <tr>
          <td valign="top" width="44" style="padding:16px 0;border-top:1px solid #E3E6EE;font-size:20px;font-weight:800;color:#0097D7;">03</td>
          <td valign="top" style="padding:16px 0;border-top:1px solid #E3E6EE;">
            <p style="margin:0;font-size:16px;font-weight:800;color:#130F2D;">Ghișeul de Retrageri</p>
            <p style="margin:4px 0 0 0;font-size:15px;line-height:23px;color:#2B2840;">Pentru părinți: ridicați cozonacul comandat prin campania Dar din Dar.</p>
          </td>
        </tr>
        <tr>
          <td valign="top" width="44" style="padding:16px 0;border-top:1px solid #E3E6EE;border-bottom:1px solid #E3E6EE;font-size:20px;font-weight:800;color:#0097D7;">04</td>
          <td valign="top" style="padding:16px 0;border-top:1px solid #E3E6EE;border-bottom:1px solid #E3E6EE;">
            <p style="margin:0;font-size:16px;font-weight:800;color:#130F2D;">Salonul Consiliului</p>
            <p style="margin:4px 0 0 0;font-size:15px;line-height:23px;color:#2B2840;">Un colț pentru adulți, cu vin fiert și discuții relaxate cu alți antreprenori și părinți din comunitate.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <!-- DE CE ACUM -->
  <tr>
    <td class="px" style="padding:40px 56px 0 56px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F3F9FC" style="background:#F3F9FC;">
        <tr>
          <td style="padding:28px 30px;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;">
            <h2 style="margin:0 0 10px 0;font-size:20px;line-height:28px;font-weight:800;color:#130F2D;">Rezervați-vă locul la ghișeu</h2>
            <p style="margin:0;font-size:16px;line-height:26px;color:#2B2840;">Pregătim atelierul pentru fiecare copil în parte: globuleț, pensulă și loc la masă. Înscrieți familia <strong style="color:#130F2D;">până miercuri, 16 decembrie</strong>, și ne ocupăm noi de restul.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <!-- CTA -->
  <tr>
    <td align="center" class="px" style="padding:34px 56px 10px 56px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td align="center" bgcolor="#0097D7" style="background:#0097D7;">
            <a href="https://jci-brasov.com/banca-dorintelor?utm_source=newsletter&amp;utm_medium=email&amp;utm_campaign=banca-dorintelor&amp;utm_content=cta#inscriere" style="display:inline-block;padding:18px 44px;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:17px;font-weight:800;color:#FFFFFF;text-decoration:none;letter-spacing:0.3px;mso-padding-alt:0;"><!--[if mso]><i style="letter-spacing:44px;mso-font-width:-100%;mso-text-raise:30pt;">&nbsp;</i><![endif]--><span style="mso-text-raise:15pt;">Înscrieți familia&nbsp;&rarr;</span><!--[if mso]><i style="letter-spacing:44px;mso-font-width:-100%;">&nbsp;</i><![endif]--></a>
          </td>
        </tr>
      </table>
      <p style="margin:14px 0 0 0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#5A5770;">Biletul cu cod QR vă vine pe email imediat după înscriere.</p>
    </td>
  </tr>

  <!-- DETALII -->
  <tr>
    <td class="px" style="padding:34px 56px 0 56px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:15px;line-height:23px;color:#2B2840;">
        <tr>
          <td class="stack" width="50%" valign="top" style="padding:0 12px 18px 0;">
            <p style="margin:0;font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#57BCBC;">Când</p>
            <p style="margin:4px 0 0 0;font-weight:600;color:#130F2D;">Sâmbătă, 19 decembrie<br>de la ora 14:00</p>
          </td>
          <td class="stack" width="50%" valign="top" style="padding:0 0 18px 0;">
            <p style="margin:0;font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#57BCBC;">Unde</p>
            <p style="margin:4px 0 0 0;font-weight:600;color:#130F2D;">Sucursala BCR, Zărnești</p>
            <p style="margin:2px 0 0 0;"><a href="https://share.google/p5r0pgFc3Oh4AcxTB" style="color:#0097D7;font-size:14px;">Cum ajungeți la locație</a></p>
          </td>
        </tr>
        <tr>
          <td colspan="2" valign="top" style="padding:0 0 4px 0;">
            <p style="margin:0;font-size:12px;font-weight:600;letter-spacing:1.5px;text-transform:uppercase;color:#57BCBC;">Contribuție</p>
            <p style="margin:4px 0 0 0;"><strong style="color:#130F2D;">Copiii intră gratuit.</strong> Pentru adulți, o donație de 50 de lei.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <!-- SEMNĂTURĂ + PS -->
  <tr>
    <td class="px" style="padding:34px 56px 44px 56px;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:16px;line-height:26px;color:#2B2840;">
      <p style="margin:0 0 4px 0;">Ne vedem la bancă,</p>
      <p style="margin:0;font-weight:800;color:#130F2D;">Alexandra Văcărețiu</p>
      <p style="margin:0;font-size:14px;color:#5A5770;">Vicepreședinte Marketing, JCI Brașov</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:26px;"><tr><td height="1" bgcolor="#E3E6EE" style="background:#E3E6EE;font-size:0;line-height:0;">&nbsp;</td></tr></table>
      <p style="margin:20px 0 0 0;font-size:15px;line-height:24px;"><strong style="color:#130F2D;">P.S.</strong> Ați comandat cozonac prin Dar din Dar? Îl ridicați tot de acolo, de la Ghișeul de Retrageri. Bifați asta în formular și vi-l pregătim cu drag.</p>
    </td>
  </tr>

  <!-- FOOTER -->
  <tr>
    <td bgcolor="#130F2D" style="background:#130F2D;background-image:linear-gradient(180deg,#130F2D 0%,#130F2D 55%,#0097D7 100%);padding:34px 40px 40px 40px;" align="center">
      <img src="${img("logo", "logo-jci-brasov-invers.png")}" alt="JCI Brașov" height="32" style="display:block;height:32px;width:auto;border:0;margin:0 auto 18px auto;">
      <p style="margin:0 0 10px 0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:14px;line-height:22px;color:#FFFFFF;">
        <a href="https://chat.whatsapp.com/KAzFP6u8oMZDeslr1SfsNs" style="color:#FFFFFF;text-decoration:underline;">Comunitatea WhatsApp</a>
        &nbsp;&nbsp;&nbsp;&nbsp;
        <a href="https://www.instagram.com/jcibrasov" style="color:#FFFFFF;text-decoration:underline;">Instagram</a>
        &nbsp;&nbsp;&nbsp;&nbsp;
        <a href="https://www.facebook.com/share/1G4xX5D4Mi/" style="color:#FFFFFF;text-decoration:underline;">Facebook</a>
      </p>
      <p style="margin:0 0 14px 0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:13px;line-height:20px;color:#C9CCE0;">
        +40 790 827 426<br><a href="mailto:contact@jci-brasov.com" style="color:#C9CCE0;">contact@jci-brasov.com</a>
      </p>
      <p style="margin:0;font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif;font-size:12px;line-height:18px;color:#E6F4FB;">
        ${web ? "Junior Chamber International Brașov" : `Primiți acest email pentru că faceți parte din comunitatea JCI Brașov.<br>
        <a href="${dez}" style="color:#E6F4FB;">Dezabonare</a>`}
      </p>
    </td>
  </tr>

</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
  const text = [titlu, "",
    "Decembrie e luna în care toată lumea vrea ceva de la voi: închideri de an, termene, cadouri, liste. Și printre toate, copiii întreabă de trei ori pe zi când vine Moș Crăciun.", "",
    "Sunt doar câțiva ani în care mai cred în el cu toată inima. Iar anii ăștia trec mai repede decât orice termen din calendar.", "",
    "Așa că am deschis o bancă doar pentru ei. Pe 19 decembrie, sucursala BCR din Zărnești devine Banca Dorințelor, iar ghișeele se deschid doar pentru cei mici.", "",
    "Copiii își depun scrisoarea către Moș Crăciun și primesc chitanță cu ștampilă, apoi își pictează propriul globuleț. Voi vă ridicați cozonacul, luați un vin fiert și stați de vorbă cu alți părinți din comunitate.", "",
    "O după-amiază fără mailuri și fără ședințe. Doar voi, copiii și cel mai neobișnuit ghișeu din Brașov.", "",
    "Peste ani, globulețul pictat de ei va atârna tot în bradul vostru. Și o să vă amintiți exact ziua în care l-au făcut.", "",
    "Ce găsiți la bancă",
    "La intrare, fiecare copil își deschide propriul cont. Strânge câte o ștampilă la fiecare ghișeu, iar la ieșire îl așteaptă o surpriză.",
    "01 Ghișeul de Depuneri: copiii își scriu scrisoarea către Moș Crăciun și o depun la ghișeu. Primesc chitanță cu ștampilă, ca la bancă.",
    "02 Monetăria de globulețe: fiecare copil își pictează propriul globuleț și îl ia acasă, pentru bradul vostru. Materialele le pregătim noi.",
    "03 Ghișeul de Retrageri: pentru părinți, ridicați cozonacul comandat prin campania Dar din Dar.",
    "04 Salonul Consiliului: un colț pentru adulți, cu vin fiert și discuții relaxate cu alți antreprenori și părinți din comunitate.", "",
    "Rezervați-vă locul la ghișeu",
    "Pregătim atelierul pentru fiecare copil în parte: globuleț, pensulă și loc la masă. Înscrieți familia până miercuri, 16 decembrie, și ne ocupăm noi de restul.",
    "Înscrieți familia: " + page + "&utm_content=text#inscriere",
    "Biletul cu cod QR vă vine pe email imediat după înscriere.", "",
    "Când: sâmbătă, 19 decembrie, de la ora 14:00",
    "Unde: Sucursala BCR, Zărnești",
    "Cum ajungeți la locație: https://share.google/p5r0pgFc3Oh4AcxTB",
    "Contribuție: copiii intră gratuit. Pentru adulți, o donație de 50 de lei.", "",
    "Ne vedem la bancă,", "Alexandra Văcărețiu", "Vicepreședinte Marketing, JCI Brașov", "",
    "P.S. Ați comandat cozonac prin Dar din Dar? Îl ridicați tot de acolo, de la Ghișeul de Retrageri. Bifați asta în formular și vi-l pregătim cu drag.", "",
    "contact@jci-brasov.com | +40 790 827 426 | jci-brasov.com", "", "Dezabonare: " + dez].join("\n");
  const out = { subject, html: web ? html.replaceAll("utm_source=newsletter&amp;utm_medium=email", "utm_source=whatsapp&amp;utm_medium=comunitate") : html, text };
  if (cid) out.inline = { logo: SITE + "/assets/img/logo-jci-brasov-invers.png", hero: SITE + "/assets/img/banca/email-banca-dorintelor-cec.jpg" };
  return out;
}
