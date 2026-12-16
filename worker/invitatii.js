// Invitații automate pe email pentru Beyond the Initiative.
// Modelul „pull”: un Google Apps Script din contul Gmail al JCI Brașov întreabă la câteva minute
// GET /api/invitatii/de-trimis?key=..., trimite fiecare email din Gmail și confirmă cu POST /api/invitatii/trimis.
// Emailul (subiect, HTML, text simplu) se construiește aici, deci designul se schimbă fără a modifica scriptul din Gmail.
// /bilet/<cod>/qr.png servește codul QR ca imagine PNG (Gmail nu afișează SVG).
// Setări în D1 (tabelul setari): invit_key (cheia scriptului), invit_mod („test” sau „live”), invit_test (adrese permise în modul test).
import qrcode from "./qrcode.mjs";
import { paidVipCond } from "./domenii.js";
import { buildMultumire, MULT_BASE } from "./multumire.js";
import { buildFbReminder, FBR_BASE } from "./reamintire-feedback.js";
import { pendingBanca, markBanca, BANCA_BASE } from "./banca.js";
import { buildBancaInvitatie, BINV_BASE } from "./banca-invitatie.js";
import { buildCozonaciEmail, CMAIL_BASE } from "./cozonaci-email.js";
import { pendingCamp, markCamp, CAMP_BASE } from "./campanii.js";

const EVENT = "beyond-2026";
const SITE = "https://jci-brasov.com";
const BATCH = 15;
// Formularele de pe site (tabelul formulare, trimis=0) pleacă prin același script, înaintea invitațiilor.
// Id-ul lor este -(FORM_BASE + id), ca scriptul din Gmail să le confirme fără nicio modificare.
const FORM_BASE = 1000000000;
const FORM_DEST = "contact@jci-brasov.com";
// Copie în căsuța din care trimite scriptul: dacă contact@ se redirecționează chiar în acest Gmail, Gmail nu mai arată
// mesajul în Inbox, așa că a doua adresă garantează sosirea.
const FORM_COPY = "brasovjci@gmail.com";
async function pendingForms(env) {
  let rows = [];
  try { rows = (await env.DB.prepare("SELECT id, creat, subiect, email, date FROM formulare WHERE trimis=0 ORDER BY id LIMIT 10").all()).results || []; } catch (e) { return []; }
  let dest = FORM_DEST;
  try { const r = await env.DB.prepare("SELECT valoare FROM setari WHERE cheie='form_dest'").first(); if (r && r.valoare) dest = r.valoare; } catch (e) {}
  const to = dest.toLowerCase() === FORM_COPY ? dest : dest + "," + FORM_COPY;
  return rows.map((x) => {
    let d = {}; try { d = JSON.parse(x.date || "{}"); } catch (e) {}
    const lines = Object.entries(d).filter(([, v]) => v !== "" && v != null);
    const text = lines.map(([k, v]) => `${k}: ${v}`).join("\n") + `\n\nRăspundeți la: ${x.email}\nPrimit pe ${SITE} la ${x.creat} UTC (cererea nr. ${x.id})`;
    const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#130F2D"><table cellpadding="8" cellspacing="0" style="border-collapse:collapse">` +
      lines.map(([k, v]) => `<tr><td style="border:1px solid #d9dbe8;background:#f4f6fb;font-weight:bold;vertical-align:top">${esc(k)}</td><td style="border:1px solid #d9dbe8">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("") +
      `</table><p>Răspundeți la: <a href="mailto:${esc(x.email)}">${esc(x.email)}</a></p><p style="color:#6b6e85;font-size:13px">Primit pe jci-brasov.com la ${esc(x.creat)} UTC (cererea nr. ${x.id})</p></div>`;
    return { id: -(FORM_BASE + x.id), email: to, nume: "Formular site", subject: x.subiect || "Mesaj nou de pe jci-brasov.com", text, html };
  });
}
const REM_BATCH = 40; // reamintiri pe rulare (scriptul rulează la 5 minute, cu limita de 6 minute)

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
function eqConst(a, b) {
  a = String(a || ""); b = String(b || "");
  if (!a || a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
async function setting(env, k) {
  const r = await env.DB.prepare("SELECT valoare FROM setari WHERE cheie=?").bind(k).first();
  return r ? r.valoare : null;
}

// ---------- PNG pentru QR ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(bytes) { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const out = new Uint8Array(12 + data.length), dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  const td = new Uint8Array(4 + data.length);
  for (let i = 0; i < 4; i++) td[i] = type.charCodeAt(i);
  td.set(data, 4);
  out.set(td, 4);
  dv.setUint32(8 + data.length, crc32(td));
  return out;
}
async function deflate(bytes) {
  const cs = new CompressionStream("deflate");
  const w = cs.writable.getWriter(); w.write(bytes); w.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}
export async function qrPng(text, scale = 10, margin = 3) {
  const qr = qrcode(0, "M"); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), size = (n + margin * 2) * scale;
  const raw = new Uint8Array(size * (size + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size + 1)] = 0;
    const my = Math.floor(y / scale) - margin;
    for (let x = 0; x < size; x++) {
      const mx = Math.floor(x / scale) - margin;
      const dark = my >= 0 && my < n && mx >= 0 && mx < n && qr.isDark(my, mx);
      raw[y * (size + 1) + 1 + x] = dark ? 0 : 255;
    }
  }
  const ihdr = new Uint8Array(13), dv = new DataView(ihdr.buffer);
  dv.setUint32(0, size); dv.setUint32(4, size); ihdr[8] = 8; ihdr[9] = 0; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", await deflate(raw)), chunk("IEND", new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// ---------- emailul ----------
export function buildEmail(row, cid = false) {
  const en = row.limba === "en";
  const t = row.token;
  const bilet = `${SITE}/bilet/${t}`;
  const qr = `${SITE}/bilet/${t}/qr.png`;
  const nume = esc(row.nume);
  const L = en ? {
    subject: "Your invitation to Beyond the Initiative, 26 November",
    pre: "Your seat is confirmed. Your personal QR code for check-in is inside.",
    hi: `Dear ${nume},`,
    p1: "Thank you for registering for <b>Beyond the Initiative</b>, the evening on which JCI Brașov becomes a full member organisation of JCI Romania. Your seat is confirmed.",
    kd: "DATE", vd: "Thursday, 26 November 2026", ko: "TIME", vo: "17:00", kl: "VENUE", vl: "CATTIA Brașov, Strada Institutului 35",
    pk: "WHAT AWAITS YOU", p1n: "2", p1l: "panels with business and public sector leaders", p2n: "2", p2l: "Blitz Networking sessions", p3n: "24+", p3l: "new business contacts", prog: "Two panels with leaders from business and public administration, two Blitz Networking sessions and at least 24 new business contacts.",
    qrt: "Check-in code", qrp: "Show this code at check-in. It is personal and valid once.",
    btn: "Open your ticket", cbtn: "I confirm I received the invitation", cnote: "One click lets us know the invitation reached you.", hill: "Everything offered at the Hillden stand is free. Drinks from the bar are paid separately.",
    tip: "Bring business cards and prepare a one-minute introduction of your work.",
    sign: "We look forward to welcoming you,", role: "President, JCI Brașov",
    foot: "You are receiving this email because you registered for Beyond the Initiative on jci-brasov.com.",
  } : {
    subject: "Locul dumneavoastră la Beyond the Initiative, joi 26 noiembrie",
    pre: "Locul dumneavoastră este confirmat. În email găsiți codul QR personal pentru check-in.",
    hi: `Bună ziua, ${nume},`,
    p1: "Vă mulțumim pentru înscrierea la <b>Beyond the Initiative</b>, seara în care JCI Brașov devine organizație cu drepturi depline în JCI România. Locul dumneavoastră este confirmat.",
    kd: "DATA", vd: "Joi, 26 noiembrie 2026", ko: "ORA", vo: "17:00", kl: "LOCAȚIA", vl: "CATTIA Brașov, Strada Institutului 35",
    pk: "CE VĂ AȘTEAPTĂ", p1n: "2", p1l: "paneluri cu lideri din business și administrație", p2n: "2", p2l: "sesiuni de Blitz Networking", p3n: "24+", p3l: "contacte noi de business", prog: "Două paneluri cu lideri din mediul de afaceri și din administrație, două sesiuni de Blitz Networking și cel puțin 24 de contacte noi de business.",
    qrt: "Codul check-in", qrp: "Prezentați acest cod la check-in. Este personal și valabil o singură dată.",
    btn: "Deschideți biletul", cbtn: "Confirm primirea invitației", cnote: "Un singur click ne arată că invitația a ajuns la dumneavoastră.", hill: "Tot ce se oferă la standul Hillden este gratuit. Consumația de la bar se achită separat.",
    tip: "Vă recomandăm să aduceți cărți de vizită și să pregătiți o prezentare de un minut despre activitatea dumneavoastră.",
    sign: "Vă așteptăm cu drag,", role: "Președinte, JCI Brașov",
    foot: "Primiți acest email pentru că v-ați înscris la Beyond the Initiative pe jci-brasov.com.",
  };
  const vip = !!row.vip;
  if (vip) Object.assign(L, en ? {
    subject: "Your VIP ticket to Beyond the Initiative, 26 November",
    pre: "Your VIP access is confirmed. Your personal QR code for check-in is inside.",
    p1: "Thank you for choosing VIP access to <b>Beyond the Initiative</b>, the evening on which JCI Brașov becomes a full member organisation of JCI Romania. Your payment has been registered and your personal ticket is now a VIP ticket.",
    btn: "Open your VIP ticket", vk: "YOUR VIP ACCESS INCLUDES",
    perks: ["Reserved seats in the front rows", "A direct meeting with the panel guests", "Priority access to networking and curated Blitz Networking, based on the profile of the participants present", "Wine and food tasting"],
  } : {
    subject: "Biletul dumneavoastră VIP la Beyond the Initiative, joi 26 noiembrie",
    pre: "Accesul dumneavoastră VIP este confirmat. În email găsiți codul QR personal pentru check-in.",
    p1: "Vă mulțumim că ați ales accesul VIP la <b>Beyond the Initiative</b>, seara în care JCI Brașov devine organizație cu drepturi depline în JCI România. Plata a fost înregistrată, iar biletul dumneavoastră nominal este acum bilet VIP.",
    btn: "Deschideți biletul VIP", vk: "ACCESUL VIP INCLUDE",
    perks: ["Locuri rezervate în primele rânduri", "Întâlnire directă cu invitații din paneluri", "Acces prioritar la networking și Networking curatoriat la Blitz Networking, în funcție de profilul participanților prezenți", "Degustare de vin și mâncare"],
  });
  const F = "font-family:'Plus Jakarta Sans',Segoe UI,Helvetica,Arial,sans-serif";
  const lab = (s) => `<div style="${F};font-size:11px;font-weight:800;letter-spacing:2px;color:#0097D7">${s}</div>`;
  const val = (s) => `<div style="${F};font-size:18px;font-weight:800;color:#130F2D;margin-top:3px">${s}</div>`;
  const html = `<!DOCTYPE html><html lang="${en ? "en" : "ro"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(L.subject)}</title></head>
<body style="margin:0;padding:0;background:#ECEFF5">
${cid ? "" : `<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(L.pre)}</div>`}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ECEFF5"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:18px;overflow:hidden">
<tr><td style="background:#130F2D;padding:28px 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td><img src="${cid ? "cid:logo" : SITE + "/assets/img/logo-jci-brasov-invers.png"}" width="120" alt="JCI Brașov" style="display:block;border:0;height:auto"></td>
<td align="right" style="${F};font-size:11px;font-weight:800;letter-spacing:3px;color:#EFC40F">${vip ? (en ? "VIP INVITATION" : "INVITAȚIE VIP") : (en ? "INVITATION" : "INVITAȚIE")}</td></tr></table>
<div style="${F};font-size:12px;font-weight:800;letter-spacing:3px;color:#57BCBC;margin-top:30px">${en ? "JCI BRAȘOV LAUNCH EVENT" : "EVENIMENTUL DE LANSARE JCI BRAȘOV"}</div>
<div style="${F};font-size:38px;line-height:1.05;font-weight:800;color:#FFFFFF;margin-top:10px">BEYOND<br>THE INITIATIVE</div>
</td></tr>
<tr><td style="padding:30px 32px 6px;${F};font-size:16px;line-height:1.6;color:#2A2F45">
<p style="margin:0 0 14px">${L.hi}</p><p style="margin:0">${L.p1}</p></td></tr>
<tr><td align="center" style="padding:20px 32px 4px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#1FA463;border-radius:12px">
<a href="${SITE}/confirma/${t}" style="display:inline-block;padding:15px 30px;${F};font-size:16px;font-weight:800;color:#FFFFFF;text-decoration:none">${L.cbtn}</a></td></tr></table>
<div style="${F};font-size:13px;color:#4A5068;margin-top:8px">${L.cnote}</div></td></tr>
<tr><td style="padding:18px 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F7FB;border-radius:14px;border-left:5px solid ${vip ? "#EFC40F" : "#1F4789"}"><tr><td style="padding:20px 22px">
${lab(vip ? (en ? "VIP TICKET" : "BILET VIP") : (en ? "PERSONAL TICKET" : "BILET NOMINAL"))}<div style="${F};font-size:22px;font-weight:800;color:#1F4789;margin:4px 0 16px">${nume}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td valign="top" style="padding-bottom:12px">${lab(L.kd)}${val(L.vd)}</td><td valign="top" style="padding-bottom:12px">${lab(L.ko)}${val(L.vo)}</td></tr>
<tr><td colspan="2">${lab(L.kl)}${val(L.vl)}</td></tr></table>
</td></tr></table></td></tr>
${vip ? `<tr><td style="padding:0 32px 18px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#130F2D;border-radius:14px;border:2px solid #EFC40F"><tr><td style="padding:18px 22px">
<div style="${F};font-size:11px;font-weight:800;letter-spacing:2px;color:#EFC40F;margin-bottom:10px">${L.vk}</div>
${L.perks.map((x) => `<div style="${F};font-size:15px;line-height:1.5;color:#FFFFFF;margin:0 0 8px"><span style="color:#EFC40F;font-weight:800">✓</span>&nbsp; ${esc(x)}</div>`).join("")}
<div style="${F};font-size:12px;color:#BFC3D6;margin-top:6px">${en ? "Drinks from the bar are paid separately." : "Consumația de la bar se achită separat."}</div>
</td></tr></table></td></tr>` : ""}
<tr><td align="center" style="padding:10px 32px 4px">
<div style="${F};font-size:13px;font-weight:800;letter-spacing:2px;color:#130F2D">${L.qrt.toUpperCase()}</div>
<img src="${cid ? "cid:qr" : `${SITE}/bilet/${t}/qr.png`}" width="200" height="200" alt="${esc(L.qrt)}" style="display:block;margin:12px auto;border:0">
<div style="${F};font-size:13px;color:#4A5068">${L.qrp}</div>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px auto 0"><tr><td style="background:#0097D7;border-radius:12px">
<a href="${bilet}" style="display:inline-block;padding:14px 28px;${F};font-size:16px;font-weight:800;color:#FFFFFF;text-decoration:none">${L.btn}</a></td></tr></table>
</td></tr>
<tr><td style="padding:24px 32px 8px;${F};font-size:15px;line-height:1.6;color:#2A2F45">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#130F2D;border-radius:14px;margin:0 0 14px"><tr><td style="padding:18px 16px 16px">
<div style="${F};font-size:11px;font-weight:800;letter-spacing:2px;color:#57BCBC;text-align:center;margin-bottom:12px">${L.pk}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
${[[L.p1n, L.p1l], [L.p2n, L.p2l], [L.p3n, L.p3l]].map(([n, l]) => `<td width="33%" valign="top" align="center" style="padding:0 6px">
<div style="${F};font-size:30px;line-height:1;font-weight:800;color:#EFC40F">${n}</div>
<div style="${F};font-size:12px;line-height:1.4;color:#E3E5EE;margin-top:6px">${l}</div></td>`).join("")}
</tr></table></td></tr></table>
<p style="margin:0 0 12px;background:#FFF8DC;border-radius:10px;padding:12px 14px"><b>Hillden:</b> ${L.hill}</p>
<p style="margin:0 0 20px">${L.tip}</p>
<p style="margin:0">${L.sign}<br><b>Iustin Mazarache</b><br>${L.role}</p></td></tr>
<tr><td style="padding:22px 32px 28px;${F};font-size:12px;line-height:1.6;color:#7A7F96;border-top:1px solid #E3E7EF">
contact@jci-brasov.com | +40 790 827 426 | jci-brasov.com<br>${L.foot}</td></tr>
</table></td></tr></table></body></html>`;
  const strip = (s) => s.replace(/<[^>]+>/g, "");
  const text = [strip(L.hi), "", strip(L.p1), "", `${L.cbtn}: ${SITE}/confirma/${t}`, "", `${L.kd}: ${L.vd}`, `${L.ko}: ${L.vo}`, `${L.kl}: ${L.vl}`, "",
    `${L.qrt}: ${bilet}`, strip(L.qrp), "", ...(vip ? [L.vk + ":", ...L.perks.map((x) => "- " + x), ""] : []), L.prog, "", `Hillden: ${L.hill}`, L.tip, "", L.sign, "Iustin Mazarache", L.role, "",
    "contact@jci-brasov.com | +40 790 827 426 | jci-brasov.com"].join("\n");
  const out = { subject: L.subject, html, text, qr };
  if (cid) out.inline = { logo: `${SITE}/assets/img/logo-jci-brasov-invers.png`, qr: `${SITE}/bilet/${t}/qr.png` };
  return out;
}

// ---------- Reamintirea din ziua evenimentului (26 nov 2026) ----------
// Se trimite prin același script Gmail: după ce nu mai sunt invitații de trimis și setarea invit_reamintire = 1,
// /api/invitatii/de-trimis dă reamintirile, cu id negativ (-id), ca scriptul să le confirme fără modificări.
export function buildReminder(row, cid = false) {
  const t = row.token, bilet = `${SITE}/bilet/${t}`;
  let nume = String(row.nume || "").replace(/[^\p{L}\p{M}\s.\-]/gu, "").replace(/\s+/g, " ").trim();
  if (nume === nume.toUpperCase() || nume === nume.toLowerCase()) nume = nume.toLowerCase().replace(/(^|[\s\-])\p{L}/gu, (m) => m.toUpperCase());
  const hi = nume ? `Bună ziua, ${esc(nume)},` : "Bună ziua,";
  const subject = "Vă așteptăm diseară la Beyond the Initiative, ora 17:00";
  const F = "font-family:'Plus Jakarta Sans',Segoe UI,Helvetica,Arial,sans-serif";
  const html = `<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#ECEFF5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ECEFF5"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:18px;overflow:hidden">
<tr><td style="background:#130F2D;padding:26px 32px">
<img src="${cid ? "cid:logo" : SITE + "/assets/img/logo-jci-brasov-invers.png"}" width="120" alt="JCI Brașov" style="display:block;border:0;height:auto">
<div style="${F};font-size:12px;font-weight:800;letter-spacing:3px;color:#57BCBC;margin-top:24px">DISEARĂ, DE LA ORA 17:00</div>
<div style="${F};font-size:34px;line-height:1.05;font-weight:800;color:#FFFFFF;margin-top:8px">BEYOND<br>THE INITIATIVE</div></td></tr>
<tr><td style="padding:28px 32px 8px;${F};font-size:16px;line-height:1.6;color:#2A2F45">
<p style="margin:0 0 14px">${hi}</p>
<p style="margin:0 0 14px">Vă reamintim că în această seară, de la ora 17:00, vă așteptăm la <b>Beyond the Initiative</b>, la <b>CATTIA Brașov, Strada Institutului 35</b>.</p>
<p style="margin:0">Mai jos găsiți biletul dumneavoastră nominal, cu codul QR pentru check-in.</p></td></tr>
<tr><td align="center" style="padding:14px 32px 4px">
<img src="${cid ? "cid:qr" : `${SITE}/bilet/${t}/qr.png`}" width="200" height="200" alt="Codul check-in" style="display:block;margin:6px auto;border:0">
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:12px auto 0"><tr><td style="background:#0097D7;border-radius:12px">
<a href="${bilet}" style="display:inline-block;padding:14px 28px;${F};font-size:16px;font-weight:800;color:#FFFFFF;text-decoration:none">Deschideți biletul</a></td></tr></table></td></tr>
<tr><td style="padding:22px 32px 8px;${F};font-size:15px;line-height:1.6;color:#2A2F45">
<p style="margin:0 0 18px">Vă recomandăm să ajungeți cu 10–15 minute mai devreme și să aveți la îndemână cărți de vizită.</p>
<p style="margin:0">Vă așteptăm cu drag,<br><b>Iustin Mazarache</b><br>Președinte, JCI Brașov</p></td></tr>
<tr><td style="padding:20px 32px 26px;${F};font-size:12px;line-height:1.6;color:#7A7F96;border-top:1px solid #E3E7EF">
contact@jci-brasov.com | +40 790 827 426 | jci-brasov.com<br>Primiți acest email pentru că v-ați înscris la Beyond the Initiative pe jci-brasov.com.</td></tr>
</table></td></tr></table></body></html>`;
  const text = [hi.replace(/&[a-z#0-9]+;/g, ""), "", "Vă reamintim că în această seară, de la ora 17:00, vă așteptăm la Beyond the Initiative, la CATTIA Brașov, Strada Institutului 35.", "",
    "Biletul dumneavoastră nominal, cu codul QR pentru check-in:", bilet, "",
    "Vă recomandăm să ajungeți cu 10–15 minute mai devreme și să aveți la îndemână cărți de vizită.", "",
    "Vă așteptăm cu drag,", "Iustin Mazarache", "Președinte, JCI Brașov"].join("\n");
  const out = { subject, html, text };
  if (cid) out.inline = { logo: `${SITE}/assets/img/logo-jci-brasov-invers.png`, qr: `${SITE}/bilet/${t}/qr.png` };
  return out;
}

// ---------- rutare ----------
export async function handleInvitatii(request, env, url) {
  const p = url.pathname;
  let m = p.match(/^\/bilet\/([a-f0-9]{32})\/qr\.png$/);
  if (m) {
    const row = await env.DB.prepare("SELECT 1 AS x FROM inscrieri WHERE token=?").bind(m[1]).first();
    if (!row) return new Response("Not found", { status: 404 });
    const png = await qrPng(`${SITE}/c/${m[1]}`);
    return new Response(png, { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400", "X-Robots-Tag": "noindex" } });
  }
  // Dezabonarea din e-mailurile JCI Brașov: pagina cere o apăsare (POST), ca verificările automate de linkuri să nu dezaboneze pe nimeni.
  m = p.match(/^\/dezabonare\/([a-f0-9]{32})$/);
  if (m) {
    const page = (t, body) => new Response(`<!doctype html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${t} | JCI Brașov</title>
<style>body{margin:0;background:#130F2D;color:#fff;font:17px/1.55 "Plus Jakarta Sans",system-ui,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px}
main{max-width:520px;width:100%;background:#1F4789;border-radius:18px;padding:28px}h1{font-size:24px;margin:0 0 10px}p{margin:0 0 18px}
button,a.b{display:inline-block;background:#0097D7;color:#fff;text-decoration:none;font:700 16px "Plus Jakarta Sans",system-ui,sans-serif;border:0;border-radius:12px;padding:13px 20px;cursor:pointer}</style></head>
<body><main><h1>${t}</h1>${body}</main></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
    const row = await env.DB.prepare("SELECT id FROM inscrieri WHERE token=?").bind(m[1]).first();
    if (!row) return page("Link nevalid", `<p>Scrie-ne la contact@jci-brasov.com și te scoatem noi din listă.</p>`);
    if (request.method === "POST") {
      try { await env.DB.prepare("ALTER TABLE inscrieri ADD COLUMN dezabonat TEXT").run(); } catch (e) { /* există */ }
      await env.DB.prepare("UPDATE inscrieri SET dezabonat=datetime('now') WHERE id=? AND dezabonat IS NULL").bind(row.id).run();
      return page("Te-am dezabonat", `<p>Nu vei mai primi e-mailuri de informare de la JCI Brașov pe această adresă.</p><a class="b" href="/">Înapoi la site</a>`);
    }
    return page("Dezabonare", `<p>Confirmi că nu mai vrei să primești e-mailuri de informare de la JCI Brașov?</p><form method="POST"><button type="submit">Da, dezabonează-mă</button></form>`);
  }
  if (p !== "/api/invitatii/de-trimis" && p !== "/api/invitatii/trimis") return null;

  const key = await setting(env, "invit_key");
  const given = url.searchParams.get("key") || request.headers.get("X-Invit-Key");
  const ok = eqConst(given, key);
  // Jurnal scurt, pentru diagnoză: cine a întrebat și dacă cheia a fost corectă (fără cheie, fără date personale)
  try {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS invit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, creat TEXT DEFAULT (datetime('now')), cale TEXT, cheie_ok INTEGER, agent TEXT)").run();
    await env.DB.prepare("INSERT INTO invit_log (cale, cheie_ok, agent) VALUES (?,?,?)").bind(p, ok ? 1 : 0, (request.headers.get("User-Agent") || "").slice(0, 120)).run();
  } catch (e) {}
  if (!ok) return json({ error: "auth" }, 401);

  if (p === "/api/invitatii/de-trimis") {
    const forms = await pendingForms(env);
    if (forms.length) return json({ mod: "formulare", items: forms });
    // Biletele Banca Dorințelor (worker/banca.js): pleacă imediat după formulare, indiferent de modul invitațiilor.
    const banca = await pendingBanca(env, url.searchParams.get("v") === "2");
    if (banca.length) return json({ mod: "banca", items: banca });
    // E-mailurile de test ale campaniilor din JCI Business (worker/campanii.js): pleacă doar către adresa celui care a cerut testul.
    const camp = await pendingCamp(env);
    if (camp.length) return json({ mod: "campanie-test", items: camp });
    await env.DB.prepare("UPDATE inscrieri SET token = lower(hex(randomblob(16))) WHERE token IS NULL").run();
    const mod = (await setting(env, "invit_mod")) || "test";
    const allowed = ((await setting(env, "invit_test")) || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
    const vc = await paidVipCond(env, EVENT);
    const r = await env.DB.prepare(
      "SELECT id, nume, email, limba, token, status, (CASE WHEN " + vc + " THEN 1 ELSE 0 END) AS vip FROM inscrieri WHERE eveniment=? AND status IN ('confirmat','test') AND invitatie_trimisa IS NULL ORDER BY id LIMIT 200"
    ).bind(EVENT).all();
    let rows = r.results || [];
    if (mod !== "live") rows = rows.filter((x) => allowed.includes(String(x.email).toLowerCase()));
    else rows = rows.filter((x) => x.status === "confirmat" || allowed.includes(String(x.email).toLowerCase()));
    rows = rows.slice(0, BATCH);
    // E-mailul de mulțumire de după eveniment (worker/multumire.js): doar când nu mai sunt invitații de trimis.
    // multumire_mod = test: doar adresele din invit_test; live: toți cei scanați la intrare, cu adresă reală, nedezabonați.
    const mm = rows.length ? null : await setting(env, "multumire_mod");
    if (mm === "test" || mm === "live") {
      for (const c of ["multumire_trimisa", "dezabonat"]) { try { await env.DB.prepare("ALTER TABLE inscrieri ADD COLUMN " + c + " TEXT").run(); } catch (e) { /* există */ } }
      let mr = (await env.DB.prepare(
        "SELECT id, nume, email, token, status, prezent_la FROM inscrieri WHERE eveniment=? AND status IN ('confirmat','test') AND multumire_trimisa IS NULL AND dezabonat IS NULL AND email LIKE '%_@_%._%' AND email NOT LIKE '%@invitatie.jci-brasov.com' ORDER BY id LIMIT 400"
      ).bind(EVENT).all()).results || [];
      if (mm === "test") mr = mr.filter((x) => allowed.includes(String(x.email).toLowerCase()));
      else mr = mr.filter((x) => x.status === "confirmat" && x.prezent_la);
      mr = mr.slice(0, BATCH);
      if (mr.length) return json({ mod: "multumire-" + mm, items: mr.map((x) => ({ id: -(MULT_BASE + x.id), email: x.email, nume: x.nume, ...buildMultumire(x, url.searchParams.get("v") === "2") })) });
    }
    // Reamintirea pentru chestionarul de feedback (worker/reamintire-feedback.js), după mulțumiri.
    // fb_reamintire_mod = test: doar adresele din invit_test; live: cei care au primit mulțumirea, nedezabonați, neexcluși.
    const fm = rows.length ? null : await setting(env, "fb_reamintire_mod");
    if (fm === "test" || fm === "live") {
      try { await env.DB.prepare("ALTER TABLE inscrieri ADD COLUMN fb_reamintire TEXT").run(); } catch (e) { /* există */ }
      let fr = (await env.DB.prepare(
        "SELECT id, nume, email, token FROM inscrieri WHERE eveniment=? AND status='confirmat' AND multumire_trimisa IS NOT NULL AND multumire_trimisa NOT LIKE 'eroare%' AND fb_reamintire IS NULL AND dezabonat IS NULL AND email NOT LIKE '%@invitatie.jci-brasov.com' ORDER BY id LIMIT 400"
      ).bind(EVENT).all()).results || [];
      if (fm === "test") fr = fr.filter((x) => allowed.includes(String(x.email).toLowerCase()));
      fr = fr.slice(0, BATCH);
      if (fr.length) return json({ mod: "fb-reamintire-" + fm, items: fr.map((x) => ({ id: -(FBR_BASE + x.id), email: x.email, nume: x.nume, ...buildFbReminder(x) })) });
    }
    // Invitația la Banca Dorințelor (worker/banca-invitatie.js), după reamintirea de feedback.
    // banca_inv_mod = test: doar adresele din invit_test; live-acord: înscrișii confirmați cu acord de marketing; live-toti: și cei fără acord.
    const bm = rows.length ? null : await setting(env, "banca_inv_mod");
    if (bm === "test" || bm === "live-acord" || bm === "live-toti") {
      for (const c of ["banca_inv", "dezabonat"]) { try { await env.DB.prepare("ALTER TABLE inscrieri ADD COLUMN " + c + " TEXT").run(); } catch (e) { /* există */ } }
      let br = (await env.DB.prepare(
        "SELECT id, nume, email, token, status, acord_marketing FROM inscrieri WHERE eveniment=? AND status IN ('confirmat','test') AND banca_inv IS NULL AND dezabonat IS NULL AND email LIKE '%_@_%._%' AND email NOT LIKE '%@invitatie.jci-brasov.com' ORDER BY id LIMIT 400"
      ).bind(EVENT).all()).results || [];
      if (bm === "test") br = br.filter((x) => allowed.includes(String(x.email).toLowerCase()));
      else {
        // cei deja înscriși la Banca Dorințelor nu mai primesc invitația; fără acord de marketing doar în modul live-toti
        let ins = [];
        try { ins = ((await env.DB.prepare("SELECT lower(email) AS e FROM banca_inscrieri").all()).results || []).map((x) => x.e); } catch (e) { /* tabelul lipsește */ }
        br = br.filter((x) => allowed.includes(String(x.email).toLowerCase()) || (x.status === "confirmat" && !ins.includes(String(x.email).toLowerCase()) && (bm === "live-toti" || x.acord_marketing === 1)));
      }
      br = br.slice(0, BATCH);
      if (br.length) return json({ mod: "banca-invitatie-" + bm, items: br.map((x) => ({ id: -(BINV_BASE + x.id), email: x.email, nume: x.nume, ...buildBancaInvitatie(x, url.searchParams.get("v") === "2") })) });
    }
    // E-mailul „Ultima zi de precomenzi la cozonaci” (worker/cozonaci-email.js), după invitația la Banca Dorințelor.
    // coz_mail_mod = test: doar adresele din coz_mail_test (sau invit_test); live-acord: înscrișii confirmați cu acord de marketing; live-toti: și cei fără acord.
    const cm = rows.length ? null : await setting(env, "coz_mail_mod");
    if (cm === "test" || cm === "live-acord" || cm === "live-toti") {
      for (const c of ["coz_mail", "dezabonat"]) { try { await env.DB.prepare("ALTER TABLE inscrieri ADD COLUMN " + c + " TEXT").run(); } catch (e) { /* există */ } }
      const ct = ((await setting(env, "coz_mail_test")) || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
      const okTest = ct.length ? ct : allowed;
      let cr = (await env.DB.prepare(
        "SELECT id, nume, email, token, status, acord_marketing FROM inscrieri WHERE eveniment=? AND status IN ('confirmat','test') AND coz_mail IS NULL AND dezabonat IS NULL AND email LIKE '%_@_%._%' AND email NOT LIKE '%@invitatie.jci-brasov.com' ORDER BY id LIMIT 400"
      ).bind(EVENT).all()).results || [];
      if (cm === "test") cr = cr.filter((x) => okTest.includes(String(x.email).toLowerCase()));
      else cr = cr.filter((x) => okTest.includes(String(x.email).toLowerCase()) || (x.status === "confirmat" && (cm === "live-toti" || x.acord_marketing === 1)));
      cr = cr.slice(0, BATCH);
      if (cr.length) return json({ mod: "cozonaci-email-" + cm, items: cr.map((x) => ({ id: -(CMAIL_BASE + x.id), email: x.email, nume: x.nume, ...buildCozonaciEmail(x) })) });
    }
    if (!rows.length && mod === "live" && (await setting(env, "invit_reamintire")) === "1") {
      try { await env.DB.prepare("ALTER TABLE inscrieri ADD COLUMN reamintire_trimisa TEXT").run(); } catch (e) { /* există */ }
      const rr = (await env.DB.prepare(
        "SELECT id, nume, email, token FROM inscrieri WHERE eveniment=? AND status='confirmat' AND prezent_la IS NULL AND reamintire_trimisa IS NULL AND invitatie_trimisa IS NOT NULL AND invitatie_trimisa NOT LIKE 'exclus%' AND invitatie_trimisa NOT LIKE 'eroare%' ORDER BY id LIMIT ?"
      ).bind(EVENT, REM_BATCH).all()).results || [];
      return json({ mod, items: rr.map((x) => ({ id: -x.id, email: x.email, nume: x.nume, ...buildReminder(x, url.searchParams.get("v") === "2") })) });
    }
    return json({ mod, items: rows.map((x) => ({ id: x.id, email: x.email, nume: x.nume, ...buildEmail(x, url.searchParams.get("v") === "2") })) });
  }

  // POST /api/invitatii/trimis  { id, ok, eroare }
  if (request.method !== "POST") return json({ error: "method" }, 405);
  const b = await request.json().catch(() => ({}));
  const id = Number(b.id);
  if (!Number.isInteger(id)) return json({ error: "id" }, 400);
  const val = b.ok ? new Date().toISOString().slice(0, 19).replace("T", " ") : "eroare: " + String(b.eroare || "").slice(0, 200);
  if (id <= -BANCA_BASE) {
    await markBanca(env, id, val);
    return json({ ok: true });
  }
  if (id <= -FORM_BASE) {
    // trimis=1: a plecat; trimis=3: Gmail a refuzat adresa (nu se mai reîncearcă)
    await env.DB.prepare("UPDATE formulare SET trimis=?, dest=?, eroare=? WHERE id=? AND trimis=0").bind(b.ok ? 1 : 3, "gmail, " + val, b.ok ? null : String(b.eroare || "").slice(0, 200), -id - FORM_BASE).run();
    return json({ ok: true });
  }
  if (id <= -FBR_BASE) {
    await env.DB.prepare("UPDATE inscrieri SET fb_reamintire=? WHERE id=? AND fb_reamintire IS NULL").bind(val, -id - FBR_BASE).run();
    return json({ ok: true });
  }
  if (id <= -MULT_BASE) {
    await env.DB.prepare("UPDATE inscrieri SET multumire_trimisa=? WHERE id=? AND multumire_trimisa IS NULL").bind(val, -id - MULT_BASE).run();
    return json({ ok: true });
  }
  if (id <= -BINV_BASE) {
    await env.DB.prepare("UPDATE inscrieri SET banca_inv=? WHERE id=? AND banca_inv IS NULL").bind(val, -id - BINV_BASE).run();
    return json({ ok: true });
  }
  if (id <= -CMAIL_BASE) {
    await env.DB.prepare("UPDATE inscrieri SET coz_mail=? WHERE id=? AND coz_mail IS NULL").bind(val, -id - CMAIL_BASE).run();
    return json({ ok: true });
  }
  if (id <= -CAMP_BASE) {
    await markCamp(env, id, val);
    return json({ ok: true });
  }
  if (id < 0) {
    await env.DB.prepare("UPDATE inscrieri SET reamintire_trimisa=? WHERE id=? AND reamintire_trimisa IS NULL").bind(val, -id).run();
    return json({ ok: true });
  }
  await env.DB.prepare("UPDATE inscrieri SET invitatie_trimisa=? WHERE id=? AND invitatie_trimisa IS NULL").bind(val, id).run();
  return json({ ok: true });
}
