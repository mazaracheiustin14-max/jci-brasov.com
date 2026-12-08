// Reamintirea pentru chestionarul de feedback Beyond the Initiative (8 dec 2026), după macheta trimisă de Iustin.
// Pleacă prin scriptul din Gmail al contului JCI (worker/invitatii.js, coada /api/invitatii/de-trimis), după mulțumiri.
// Setarea D1 `fb_reamintire_mod`: lipsă = oprit; `test` = doar adresele din `invit_test`; `live` = toți cei care au primit
// mulțumirea, nedezabonați. Cine a completat și și-a lăsat numele se exclude înainte, cu inscrieri.fb_reamintire = 'exclus: ...'.
import { numeCurat } from "./multumire.js";

const SITE = "https://jci-brasov.com";
export const FBR_BASE = 700000000; // id în coadă: -(FBR_BASE + id); între mulțumiri (-5e8) și formulare (-1e9)

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function buildFbReminder(row) {
  const nume = numeCurat(row.nume);
  const hi = nume ? `Bună, ${esc(nume)},` : "Bună,";
  const subject = "Cum a fost Beyond the Initiative pentru tine?";
  const pre = "Trei minute din timpul tău ne ajută să construim următoarea întâlnire. Chestionarul rămâne deschis până miercuri, 9 decembrie.";
  const fb = `${SITE}/feedback`;
  const dez = row.token ? `${SITE}/dezabonare/${row.token}` : `mailto:contact@jci-brasov.com?subject=Dezabonare`;
  const F = "font-family:'Plus Jakarta Sans',Arial,Helvetica,sans-serif";
  const item = (n, t) => `<tr><td width="56" valign="middle" style="padding:18px 0;border-bottom:1px solid #E6E7EE;${F};font-size:13px;font-weight:800;color:#0097D7;letter-spacing:1px">${n}</td>
<td valign="middle" style="padding:18px 0;border-bottom:1px solid #E6E7EE;${F};font-size:16px;font-weight:500;color:#130F2D">${t}</td></tr>`;

  const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(subject)}</title></head>
<body bgcolor="#F3F4F7" style="margin:0;padding:0;background-color:#F3F4F7">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F3F4F7" style="background-color:#F3F4F7"><tr><td align="center" style="padding:40px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="width:100%;max-width:600px;background-color:#FFFFFF">
<tr><td bgcolor="#0097D7" style="height:4px;background-color:#0097D7;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td bgcolor="#130F2D" style="background-color:#130F2D;padding:56px 40px 52px;${F}">
<p style="margin:0 0 22px;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#57BCBC;font-weight:700">Beyond the Initiative</p>
<h1 style="margin:0;font-size:34px;line-height:40px;color:#FFFFFF;font-weight:800">Următorul capitol<br>îl scriem împreună</h1>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:28px"><tr><td bgcolor="#EFC40F" style="width:40px;height:2px;background-color:#EFC40F;font-size:0;line-height:0">&nbsp;</td></tr></table>
</td></tr>
<tr><td style="padding:48px 40px 12px;${F};font-size:16px;line-height:27px;color:#2B2840">
<p style="margin:0 0 20px">${hi}</p>
<p style="margin:0 0 20px">Îți mulțumim că ai ales să fii alături de noi pe 26 noiembrie. A fost o seară despre comunitate, inițiativă și oameni care construiesc, iar prezența ta a făcut parte din ea.</p>
<p style="margin:0 0 28px">Revenim cu o scurtă reamintire: ne-ar prinde bine perspectiva ta. În doar trei minute ne poți spune ce a funcționat și ce putem face mai bine.</p>
</td></tr>
<tr><td style="padding:0 40px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #E6E7EE">
${item("01", "Cele două paneluri")}${item("02", "Experiența Blitz Networking")}${item("03", "Locația și organizarea")}${item("04", "Temele pe care ți le dorești în continuare")}
</table></td></tr>
<tr><td align="left" style="padding:40px 40px 16px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#0097D7" style="background-color:#0097D7;border-radius:2px">
<a href="${fb}" target="_blank" style="display:inline-block;padding:0 36px;line-height:56px;${F};font-size:14px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#FFFFFF;text-decoration:none">Completează chestionarul</a>
</td></tr></table></td></tr>
<tr><td style="padding:0 40px 44px;${F};font-size:14px;line-height:22px;color:#6B6880">
Chestionarul rămâne deschis până <strong style="color:#130F2D">miercuri, 9 decembrie</strong>. Dacă l-ai completat deja, îți mulțumim și poți ignora acest mesaj.
</td></tr>
<tr><td style="padding:0 40px 52px;${F};font-size:16px;line-height:27px;color:#2B2840">
<p style="margin:0 0 28px">Fiecare răspuns este citit cu atenție și ne ghidează în alegerea invitaților și a formatului pentru următoarea întâlnire JCI Brașov.</p>
<p style="margin:0">Cu drag,<br><span style="font-weight:800;color:#130F2D">Echipa JCI Brașov</span></p>
</td></tr>
<tr><td bgcolor="#130F2D" style="background-color:#130F2D;padding:32px 40px;${F};font-size:13px;line-height:22px;color:#B9B7C8">
<p style="margin:0 0 4px;font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#FFFFFF;font-weight:700">JCI Brașov</p>
<p style="margin:0 0 16px"><a href="${SITE}" style="color:#57BCBC;text-decoration:none">jci-brasov.com</a><br>
<a href="mailto:contact@jci-brasov.com" style="color:#B9B7C8;text-decoration:none">contact@jci-brasov.com</a><br>+40 790 827 426</p>
<p style="margin:0;font-size:12px;line-height:19px;color:#8F8CA3">Primești acest e-mail pentru că ai participat la Beyond the Initiative, 26 noiembrie 2026.<br><a href="${dez}" style="color:#57BCBC;text-decoration:underline">Dezabonare</a></p>
</td></tr>
</table></td></tr></table></body></html>`;

  const text = [nume ? `Bună, ${nume},` : "Bună,", "",
    "Îți mulțumim că ai ales să fii alături de noi pe 26 noiembrie. A fost o seară despre comunitate, inițiativă și oameni care construiesc, iar prezența ta a făcut parte din ea.", "",
    "Revenim cu o scurtă reamintire: ne-ar prinde bine perspectiva ta. În doar trei minute ne poți spune ce a funcționat și ce putem face mai bine.", "",
    "01 Cele două paneluri", "02 Experiența Blitz Networking", "03 Locația și organizarea", "04 Temele pe care ți le dorești în continuare", "",
    "Completează chestionarul: " + fb, "",
    "Chestionarul rămâne deschis până miercuri, 9 decembrie. Dacă l-ai completat deja, îți mulțumim și poți ignora acest mesaj.", "",
    "Fiecare răspuns este citit cu atenție și ne ghidează în alegerea invitaților și a formatului pentru următoarea întâlnire JCI Brașov.", "",
    "Cu drag,", "Echipa JCI Brașov", "jci-brasov.com | contact@jci-brasov.com | +40 790 827 426", "", "Dezabonare: " + dez].join("\n");
  return { subject, html, text };
}
