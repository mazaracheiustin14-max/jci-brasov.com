// Test de încărcare pentru paginile publice ale jci-brasov.com (Grafana k6). Rulare: Actions, „Stres k6”.
// Doar citiri: nu trimite formulare, nu atinge check-in-ul și nici aplicația. Fiecare vizitator simulat deschide o pagină
// și cele trei fișiere pe care le încarcă orice pagină, apoi așteaptă o secundă, ca un om care citește.
import http from "k6/http";
import { check, sleep } from "k6";
import { Rate } from "k6/metrics";

const SITE = "https://jci-brasov.com";
const VU = Math.min(100, Math.max(1, Number(__ENV.VIZITATORI) || 40));
const SEC = Math.min(180, Math.max(10, Number(__ENV.SECUNDE) || 60));
const PAGINI = ["/", "/despre", "/eveniment", "/proiecte", "/echipa", "/implica-te", "/cozonaci", "/banca-dorintelor", "/contact", "/en/"];
const limitat = new Rate("raspunsuri_limitate"); // 429 sau 1027: plafonul platformei, nu o eroare a site-ului

export const options = {
  stages: [
    { duration: "20s", target: VU },
    { duration: SEC + "s", target: VU },
    { duration: "10s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<1200"],
    raspunsuri_limitate: ["rate<0.01"],
  },
  userAgent: "k6-test-incarcare-jci-brasov (rulat de proprietarul site-ului)",
};

export default function () {
  const p = PAGINI[Math.floor(Math.random() * PAGINI.length)];
  const r = http.get(SITE + p);
  limitat.add(r.status === 429 || (r.body || "").includes("1027"));
  check(r, { "pagina raspunde 200": (x) => x.status === 200, "are continut": (x) => (x.body || "").length > 2000 });
  const s = http.get(SITE + "/api/stats");
  check(s, { "statistica raspunde 200": (x) => x.status === 200 });
  sleep(1);
}
