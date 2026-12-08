// Web Push standard, fără servicii terțe și fără dependențe: criptarea aes128gcm (RFC 8291) și antetul VAPID (RFC 8292, ES256), cu Web Crypto.
// Folosit doar de worker/app.js (notificările aplicației JCI Business). Cheile VAPID se generează o singură dată pe server, la prima folosire,
// și stau în tabelul `setari` (app_vapid_pub, app_vapid_jwk), niciodată în depozit.
const enc = new TextEncoder();
const SUBJECT = "mailto:contact@jci-brasov.com";
const TTL = 86400;
const RS = 4096;

export const b64u = (buf) => {
  let s = ""; const a = new Uint8Array(buf);
  for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
export const unb64u = (s) => {
  const t = String(s).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(t + "=".repeat((4 - (t.length % 4)) % 4));
  const a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
};
const concat = (...p) => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };

// Serviciile de push acceptate: adresa abonamentului vine de la browser, deci serverul nu trimite nimic către alte gazde (SSRF).
const PUSH_HOSTS = ["fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com"];
export function endpointOk(e) {
  if (typeof e !== "string" || e.length > 600) return false;
  let u; try { u = new URL(e); } catch (x) { return false; }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return false;
  const h = u.hostname.toLowerCase();
  return PUSH_HOSTS.some((d) => h === d || h.endsWith("." + d));
}
// cheia publică a abonatului: punct necomprimat P-256 (65 de octeți); secretul de autentificare: 16 octeți
export function keysOk(p256dh, auth) {
  try { const k = unb64u(p256dh), a = unb64u(auth); return k.length === 65 && k[0] === 4 && a.length === 16; } catch (e) { return false; }
}

// RFC 8291: întoarce corpul cererii (antet aes128gcm + o înregistrare criptată). `opt` (salt, asKeys) există doar pentru testul cu vectorul din RFC.
export async function encryptPayload(plain, uaPubB64, authB64, opt = {}) {
  const uaPub = unb64u(uaPubB64), auth = unb64u(authB64);
  const as = opt.asKeys || await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const hkdf = async (salt, ikm, info, bytes) => {
    const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, bytes * 8));
  };
  const ikm = await hkdf(auth, ecdh, concat(enc.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = opt.salt || crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const data = concat(plain, new Uint8Array([2])); // 0x02 = ultima (și singura) înregistrare, fără umplutură
  if (data.length > RS - 16) throw new Error("payload prea mare");
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, data));
  const hdr = new Uint8Array(21); hdr.set(salt, 0); new DataView(hdr.buffer).setUint32(16, RS); hdr[20] = asPub.length;
  return concat(hdr, asPub, ct);
}

// RFC 8292: JWT ES256 (semnătura Web Crypto e deja în formatul r||s cerut de JWS)
export async function vapidHeader(endpoint, jwk, pubB64) {
  const aud = new URL(endpoint).origin;
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT })));
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + body)));
  return "vapid t=" + head + "." + body + "." + b64u(sig) + ", k=" + pubB64;
}

// Cheile VAPID: se citesc din `setari`; dacă lipsesc, se generează o singură dată (două cereri simultane: câștigă prima scriere)
export async function getVapid(env) {
  const read = async () => {
    const r = await env.DB.prepare("SELECT cheie, valoare FROM setari WHERE cheie IN ('app_vapid_pub','app_vapid_jwk')").all();
    const m = {}; for (const x of (r.results || [])) m[x.cheie] = x.valoare;
    return m.app_vapid_pub && m.app_vapid_jwk ? { pub: m.app_vapid_pub, jwk: JSON.parse(m.app_vapid_jwk) } : null;
  };
  const have = await read();
  if (have) return have;
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const pub = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  await env.DB.batch([
    env.DB.prepare("INSERT OR IGNORE INTO setari (cheie, valoare) VALUES ('app_vapid_pub', ?)").bind(pub),
    env.DB.prepare("INSERT OR IGNORE INTO setari (cheie, valoare) VALUES ('app_vapid_jwk', ?)").bind(JSON.stringify(jwk)),
  ]);
  return await read();
}

// Trimite un mesaj unui abonament. Întoarce: "ok", "gone" (404 sau 410: abonamentul se șterge) sau "err".
export async function sendPush(sub, payloadObj, vapid, info) {
  if (!endpointOk(sub.endpoint)) return "gone";
  const body = await encryptPayload(enc.encode(JSON.stringify(payloadObj)), sub.p256dh, sub.auth);
  const r = await fetch(sub.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidHeader(sub.endpoint, vapid.jwk, vapid.pub),
      "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: String(TTL), Urgency: "normal",
    },
    body,
    signal: AbortSignal.timeout(8000),
  });
  if (info) info.status = r.status; // doar pentru testul de pe Profil: codul de stare al serviciului de push
  if (r.status === 404 || r.status === 410) return "gone";
  return r.status >= 200 && r.status < 300 ? "ok" : "err";
}
