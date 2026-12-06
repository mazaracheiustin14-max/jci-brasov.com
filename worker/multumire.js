// E-mailul de mulțumire de după Beyond the Initiative (5 dec 2026): feedback, Panelul I, Dar din Dar, evaluarea Corama.
// Pleacă prin scriptul din Gmail (worker/invitatii.js, coada /api/invitatii/de-trimis), doar către cei scanați la intrare.
// Setarea D1 `multumire_mod`: lipsă = oprit; `test` = doar adresele din `invit_test`; `live` = toți cei prezenți.
// Imaginile stau în public/assets/img/email/ și se atașează în e-mail (cid), ca la invitații.
const SITE = "https://jci-brasov.com";
const WA = "https://chat.whatsapp.com/KAzFP6u8oMZDeslr1SfsNs";
// Comenzile de cozonaci: WhatsApp-ul lui Iustin, cu mesaj precompletat pe fiecare produs (cerut pe 6 dec 2026)
const waCozonac = (t) => "https://wa.me/40741059061?text=" + encodeURIComponent(t);
const WA_TRADITIONAL = waCozonac("Bună ziua! Aș dori să comand un cozonac tradițional (75 lei) din proiectul Dar din Dar.");
const WA_BABKA = waCozonac("Bună ziua! Aș dori să comand o babka (90 lei) din proiectul Dar din Dar.");
const YT = "https://youtu.be/vVvcE72qQ74";
const YT2 = "https://youtu.be/9VKBMc5N24Q";
const YT_SENATORI = "https://youtu.be/PdW2Zlbyy28";
const CORAMA = "https://docs.google.com/forms/d/e/1FAIpQLScbA5xM8C2VCtPTxMTYJMhb8RLn3NgUKwT0vBk5QcCvSWfOiw/viewform";
// Varianta de pagină a e-mailului, pentru distribuire pe WhatsApp: /beyond-multumim (fără nume și fără dezabonare)
const WEB_HEAD = `<meta name="robots" content="noindex"><meta name="description" content="Panelurile pe YouTube, chestionarul de feedback, proiectul Dar din Dar și un dar pentru participanți."><meta property="og:type" content="website"><meta property="og:title" content="Mulțumim că ai fost alături de noi la Beyond the Initiative"><meta property="og:description" content="Panelurile pe YouTube, chestionarul de feedback, proiectul Dar din Dar și un dar pentru participanți."><meta property="og:url" content="${SITE}/beyond-multumim"><meta property="og:image" content="${SITE}/assets/img/beyond-og-ro.jpg"><link rel="icon" href="/favicon.ico">`;
export const MULT_BASE = 500000000; // id în coadă: -(MULT_BASE + id); formularele încep de la -1000000000

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export function numeCurat(n) {
  let nume = String(n || "").replace(/[\uFE00-\uFE0F\u200D]/g, "").replace(/[^\p{L}\p{M}\s.\-]/gu, "").replace(/\s+/g, " ").trim();
  if (nume && (nume === nume.toUpperCase() || nume === nume.toLowerCase())) nume = nume.toLowerCase();
  // fiecare cuvânt începe cu majusculă („Ana brinzea” devine „Ana Brinzea”)
  return nume.replace(/\s*-\s*/g, "-").replace(/(^|[\s\-])\p{L}/gu, (m) => m.toUpperCase());
}

export function buildMultumire(row, cid = false, web = false) {
  const nume = numeCurat(row.nume);
  const hi = nume ? `Dragă ${esc(nume)},` : "Bună,";
  const subject = "Mulțumim că ai fost alături de noi la Beyond the Initiative";
  const pre = "Trei minute pentru părerea ta, panelurile pe YouTube, proiectul Dar din Dar și un dar pentru tine.";
  const img = (k, f) => (cid ? "cid:" + k : `${SITE}/assets/img/${f}`);
  const F = "font-family:'Plus Jakarta Sans','Segoe UI',Helvetica,Arial,sans-serif";
  const INK = "#130F2D", BLUE = "#0097D7", TEAL = "#57BCBC", TXT = "#130F2D", NAVY = "#1F4789";
  const P = `${F};font-size:16px;line-height:1.65;color:${TXT}`;
  const num = (n, label) => `<div style="${F};font-size:34px;line-height:1;font-weight:300;color:${BLUE}">${n}</div>
<div style="${F};font-size:11px;font-weight:700;letter-spacing:3px;color:${NAVY};margin-top:10px">${label}</div>`;
  const h2 = (t) => `<div style="${F};font-size:26px;line-height:1.2;font-weight:700;color:${INK};margin-top:14px">${t}</div>`;
  const btn = (href, t, bg) => `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${bg};border-radius:4px">
<a href="${href}" style="display:inline-block;padding:15px 28px;${F};font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none">${t}</a></td></tr></table>`;
  const fb = (n) => `${SITE}/feedback${n ? "?n=" + n : ""}`;
  const nota = [1, 2, 3, 4, 5].map((n) => `<td width="20%" align="center" style="padding:0 2px"><a href="${fb(n)}" style="display:block;width:44px;height:44px;line-height:44px;border-radius:22px;border:1px solid ${BLUE};background:#FFFFFF;${F};font-size:17px;font-weight:700;color:${INK};text-decoration:none;text-align:center">${n}</a></td>`).join("");
  const acopera = ["Panelul I, „Puterea comunității”", "Panelul II, „Tehnologia care ne schimbă viața”", "Blitz Networking și legăturile pe care le-ai creat", "Locația, programul și organizarea", "Temele pe care ți le dorești în continuare"];
  const produs = (t, d, pret, c, wa) => `<td width="50%" valign="top" style="padding:0 5px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border:1px solid ${c};border-top:3px solid ${c}"><tr><td style="padding:18px 14px 20px">
<div style="${F};font-size:16px;font-weight:700;color:${INK}">${t}</div>
<div style="${F};font-size:13px;color:${NAVY};margin-top:6px">${d}</div>
<div style="${F};font-size:28px;font-weight:300;color:${INK};margin-top:14px">${pret} <span style="font-size:14px;font-weight:600">lei</span></div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:14px"><tr><td style="background:${BLUE};border-radius:4px"><a href="${wa}" style="display:inline-block;padding:11px 18px;${F};font-size:14px;font-weight:700;color:#FFFFFF;text-decoration:none">Comandă</a></td></tr></table></td></tr></table></td>`;
  const pas = (n, t) => `<tr><td valign="top" width="26" style="${F};font-size:16px;font-weight:700;color:${BLUE};padding:0 0 12px">${n}</td><td style="${P};padding:0 0 12px">${t}</td></tr>`;
  const line = `<tr><td style="padding:0 32px"><div style="border-top:1px solid ${TEAL};font-size:0;line-height:0">&nbsp;</div></td></tr>`;
  const flink = (href, t) => `<a href="${href}" style="${F};font-size:14px;color:${TEAL};text-decoration:none;margin-right:22px">${t}</a>`;
  const dez = row.token ? `${SITE}/dezabonare/${row.token}` : `mailto:contact@jci-brasov.com?subject=Dezabonare`;

  const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(subject)}</title>${web ? WEB_HEAD : ""}</head>
<body style="margin:0;padding:0;background:#FFFFFF">
${cid ? "" : `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(pre)}</div>`}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF"><tr><td align="center" style="padding:24px 8px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#FFFFFF">
<tr><td style="background:${INK};padding:30px 32px 44px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td><a href="${SITE}"><img src="${img("logo", "logo-jci-brasov-invers.png")}" width="118" alt="JCI Brașov" style="display:block;border:0;height:auto"></a></td>
<td align="right" style="${F};font-size:10px;font-weight:700;letter-spacing:2px;color:${TEAL}">BEYOND THE INITIATIVE</td></tr></table>
<div style="${F};font-size:12px;font-weight:700;letter-spacing:3px;line-height:1.8;color:${TEAL};margin-top:38px">26 NOIEMBRIE 2026<br>CATTIA BRAȘOV</div>
<div style="${F};font-size:36px;line-height:1.15;font-weight:300;color:#FFFFFF;margin-top:14px">Mulțumim că ai fost<br><b style="font-weight:800">alături de noi.</b></div>
<div style="width:56px;border-top:3px solid #EFC40F;margin:24px 0;font-size:0;line-height:0">&nbsp;</div>
<div style="${F};font-size:16px;line-height:1.65;color:#FFFFFF">Seara de 26 noiembrie a marcat lansarea JCI Brașov, iar prezența ta i-a dat greutate. Peste 100 de oameni, două paneluri, două runde de Blitz Networking și conversații care, credem noi, abia au început.</div>
</td></tr>
<tr><td style="padding:40px 32px 30px">
<div style="${F};font-size:18px;color:${INK};margin-bottom:16px">${hi}</div>
<div style="${P}">Am adunat aici câteva lucruri pe care ți le-am promis, un proiect nou de care suntem mândri și o rugăminte mică, dar foarte importantă pentru noi.</div></td></tr>

<tr><td style="padding:0 24px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border:1px solid ${BLUE}"><tr><td style="padding:32px 22px 34px">
${num("01", "PĂREREA TA")}${h2("Cum ți s-a părut seara?")}
<div style="${P};margin-top:14px">Răspunsul tău ne arată ce merită păstrat și ce putem rafina: invitații, temele, ritmul serii și felul în care facilităm networkingul. Alege o notă și te ducem direct la chestionar. Durează în jur de trei minute.</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="250" style="margin-top:22px"><tr>${nota}</tr></table>
<table role="presentation" cellpadding="0" cellspacing="0" width="250" style="margin-top:10px"><tr><td style="${F};font-size:12px;color:${NAVY}">Dezamăgitor</td><td align="right" style="${F};font-size:12px;color:${NAVY}">Excelent</td></tr></table>
<div style="${F};font-size:15px;font-weight:700;color:${INK};margin:26px 0 12px">Chestionarul acoperă</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td style="border-left:2px solid ${BLUE};padding:2px 0 2px 16px">
${acopera.map((t) => `<div style="${F};font-size:15px;line-height:1.5;color:${TXT};padding:5px 0">${t}</div>`).join("")}</td></tr></table>
<div style="margin-top:26px">${btn(fb(0), "Completează chestionarul", BLUE)}</div>
</td></tr></table></td></tr>

<tr><td align="center" style="padding:44px 44px 40px">
<div style="font-family:Arvo,Georgia,'Times New Roman',serif;font-size:23px;line-height:1.45;color:${INK}">„Un oraș se schimbă atunci când oamenii lui aleg să se întâlnească.”</div>
<div style="width:40px;border-top:2px solid ${BLUE};margin:22px auto 0;font-size:0;line-height:0">&nbsp;</div></td></tr>

<tr><td style="padding:10px 32px 40px">
${num("02", "CE ȚI-AM PROMIS")}${h2("Retrăiește discuția")}
<div style="${P};margin-top:14px">Ambele paneluri sunt disponibile integral pe YouTube, pentru cei care vor să revadă discuțiile sau au ratat o parte din ele. În Panelul I, „Puterea comunității”, îi regăsești pe Mădălina Okur, Sorin Peligrad și Rareș Zlătaru, alături de Ana Feodot, invitat special din partea BCR Asigurări de Viață. În Panelul II, „Tehnologia care ne schimbă viața”, pe Florin Dragoslav, Alexandru Chirilă, Bogdan Costaș și Rareș Zlătaru. Am adăugat și momentul senatorilor JCI. Programul complet te așteaptă pe pagina evenimentului.</div>
<div style="margin-top:24px">${btn(YT, "Urmărește Panelul I", INK)}</div>
<div style="margin-top:12px">${btn(YT2, "Urmărește Panelul II", INK)}</div>
<div style="margin-top:12px">${btn(YT_SENATORI, "Momentul senatorilor JCI", BLUE)}</div>
<div style="margin-top:22px"><a href="${SITE}/eveniment" style="${F};font-size:15px;font-weight:700;color:${BLUE};text-decoration:none;border-bottom:1px solid ${BLUE};padding-bottom:5px">Pagina evenimentului &rarr;</a></div></td></tr>
${line}
<tr><td style="padding:40px 32px 14px">
${num("03", "PROIECT NOU: DAR DIN DAR")}${h2("Un cozonac pe masa ta,<br>un dar pentru un copil")}
<div style="${P};margin-top:14px">Primul nostru proiect după lansare are gust de sărbătoare. Pregătim cozonaci de casă, într-o bucătărie profesională și cu ingrediente alese, iar o parte din fiecare comandă devine cadou pentru copii din familii defavorizate. Un gest mic la masa ta, o bucurie mare pentru ei.</div></td></tr>
<tr><td style="padding:10px 19px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
${produs("Cozonac tradițional", "Aluat de casă, rețetă clasică", "75", BLUE, WA_TRADITIONAL)}${produs("Babka", "Împletită, cu nucă și cacao", "90", TEAL, WA_BABKA)}</tr></table></td></tr>
<tr><td style="padding:22px 32px 40px"><div style="${P}">Apasă pe „Comandă” la produsul dorit: se deschide WhatsApp, cu mesajul gata scris.</div></td></tr>
${line}
<tr><td style="padding:40px 32px 18px">${num("04", "UN DAR PENTRU TINE")}</td></tr>
<tr><td style="padding:0 32px 36px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${TEAL}"><tr><td style="padding:26px 26px 30px">
<div style="text-align:center"><img src="${img("corama", "email/corama.png")}" width="150" alt="Corama Clinica Integrativă" style="border:0;height:auto"></div>
<div style="${F};font-size:23px;line-height:1.25;font-weight:700;color:${INK};margin-top:18px">Ce fel de oboseală porți, de fapt?</div>
<div style="${P};margin:12px 0 18px">Antonela Coroama, de la Corama Clinica Integrativă, le oferă participanților <b style="color:${INK}">Beyond the Initiative</b> o evaluare personală, fără niciun cost.</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%">${pas(1, "Completezi un formular scurt.")}${pas(2, "În 48 de ore, Antonela îți scrie personal, pe WhatsApp sau pe e-mail, cu tipul tău de oboseală și un prim pas.")}${pas(3, "Urmează 15 minute doar ale tale, în care te ascultă.")}</table>
<div style="margin-top:10px">${btn(CORAMA, "Primește evaluarea", INK)}</div>
</td></tr></table></td></tr>

<tr><td style="padding:0 32px 44px">
<div style="${P}">Îți mulțumim încă o dată pentru energia pe care ai adus-o în sală. Rămâi aproape de comunitatea noastră de WhatsApp: acolo afli primul ce pregătim mai departe.</div>
<div style="${P};margin-top:22px">Cu drag,<br><b style="color:${INK};font-size:17px">Echipa JCI Brașov</b></div></td></tr>

<tr><td style="background:${INK};padding:34px 32px 30px;border-bottom:4px solid ${BLUE}">
<img src="${img("parteneri", "email/parteneri.png")}" width="536" alt="Parteneri: CATTIA, Primăria Municipiului Brașov, ICEBERG. Eveniment susținut de BCR Asigurări de Viață" style="display:block;border:0;width:100%;max-width:536px;height:auto">
<img src="${img("sponsori", "email/sponsori.png")}" width="206" alt="Hillden Boutique Hotel &amp; Restaurant, Digi Hub Marketing" style="display:block;border:0;height:auto;margin-top:22px">
<div style="border-top:1px solid ${NAVY};margin:26px 0;font-size:0;line-height:0">&nbsp;</div>
<div style="${F};font-size:17px;font-weight:700;color:#FFFFFF">JCI Brașov</div>
<div style="${F};font-size:14px;line-height:1.9;color:#FFFFFF;margin-top:6px"><a href="mailto:contact@jci-brasov.com" style="color:#FFFFFF;text-decoration:none">contact@jci-brasov.com</a><br>+40 790 827 426</div>
<div style="margin-top:18px">${flink(SITE, "Website")}${flink("https://www.instagram.com/jcibrasov", "Instagram")}${flink("https://www.facebook.com/share/1G4xX5D4Mi/", "Facebook")}${flink(WA, "WhatsApp")}</div>
${web ? "" : `<div style="${F};font-size:12px;line-height:1.7;color:#FFFFFF;margin-top:22px">Primești acest e-mail pentru că ai participat la Beyond the Initiative, 26 noiembrie 2026.<br><a href="${dez}" style="color:${TEAL};text-decoration:underline">Dezabonare</a></div>`}
</td></tr>
</table></td></tr></table></body></html>`;

  // Fundalurile se dau și ca atribut bgcolor, și ca background-color: unele căi de trimitere și unii clienți de e-mail
  // elimină proprietatea scurtă „background”, iar textul alb rămâne pe alb.
  const solid = (h) => h.replace(/<(body|table|td)([^>]*?) style="background:(#[0-9A-Fa-f]{6})/g, '<$1$2 bgcolor="$3" style="background-color:$3').replace(/background:(#[0-9A-Fa-f]{6})/g, "background-color:$1");
  const text = [hi, "", "Mulțumim că ai fost alături de noi la Beyond the Initiative, pe 26 noiembrie, la CATTIA Brașov. Seara a marcat lansarea JCI Brașov, iar prezența ta i-a dat greutate.", "",
    "01 PĂREREA TA", "Cum ți s-a părut seara? Chestionarul durează în jur de trei minute:", fb(0), "",
    "02 CE ȚI-AM PROMIS", "Ambele paneluri sunt disponibile integral pe YouTube.", "Panelul I, „Puterea comunității”: " + YT, "Panelul II, „Tehnologia care ne schimbă viața”: " + YT2, "Momentul senatorilor JCI: " + YT_SENATORI, "Pagina evenimentului: " + SITE + "/eveniment", "",
    "03 PROIECT NOU: DAR DIN DAR", "Un cozonac pe masa ta, un dar pentru un copil. Cozonac tradițional 75 lei, babka 90 lei. O parte din fiecare comandă devine cadou pentru copii din familii defavorizate.", "Comandă cozonacul tradițional: " + WA_TRADITIONAL, "Comandă babka: " + WA_BABKA, "",
    "04 UN DAR PENTRU TINE", "Antonela Coroama, de la Corama Clinica Integrativă, le oferă participanților o evaluare personală, fără niciun cost:", CORAMA, "",
    "Cu drag,", "Echipa JCI Brașov", "contact@jci-brasov.com | +40 790 827 426 | jci-brasov.com", "", "Dezabonare: " + dez].join("\n");
  const out = { subject, html: solid(html), text };
  if (cid) out.inline = { logo: `${SITE}/assets/img/logo-jci-brasov-invers.png`, parteneri: `${SITE}/assets/img/email/parteneri.png`, sponsori: `${SITE}/assets/img/email/sponsori.png`, corama: `${SITE}/assets/img/email/corama.png` };
  return out;
}
