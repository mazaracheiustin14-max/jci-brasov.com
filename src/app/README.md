# JCI Business (/app): ghid pentru actualizări

Aplicația membrilor, la `https://jci-brasov.com/app`. Ghidul e scris ca o actualizare să se poată face citind puține fișiere.
Ce urmează să se construiască: `SPEC-ROLURI.md`. Istoricul și detaliile de server: `../README.md`, secțiunea JCI Business.

## Reguli fixe

1. Texte în română, cu diacritice, registru business. Fără emoticoane și fără simboluri decorative.
2. Fără puncte de mijloc ca separator, nicăieri. Separatorul din rânduri e ` | `; build-ul oprește orice punct de mijloc.
3. Legătura e într-un singur sens: site către aplicație. Aplicația nu are niciun link către site (build-ul verifică).
4. Aplicația nu încarcă nimic din afara site-ului și nu are script sau atribute de eveniment inline (CSP).
5. Culori, fonturi și spații doar prin variabilele din `css/10-tokens.css` (manualul JCI: albastru #0097D7, negru #130F2D,
   navy #1F4789, teal #57BCBC, galben #EFC40F doar ca accent, Plus Jakarta Sans).
6. Un ecran nou se compune din piesele setului de componente. Stil nou doar dacă nicio piesă nu se potrivește, și atunci
   piesa se adaugă în `js/12-ui-module.js`, `css/45-componente-module.css` și în catalog.
7. Drepturile se verifică pe server (`worker/app.js`). Interfața doar ascunde ce nu e permis.
   Intrarea: codul deschide contul doar prima dată; apoi e-mail și parolă. Parola nu se ține în starea aplicației și nu se scrie nicăieri.
8. Sumele se țin în bani (întregi) și se afișează cu `fmt(bani)`. Tot textul venit din date trece prin `esc()`.
9. Nimic nu se șterge din evidențe: se anulează, cu urmă în jurnal.
10. Aplicația nu trebuie să încarce site-ul: fără interogări periodice mai dese de 60 s, fără biblioteci externe,
    imaginile ca fișiere cu `?v=`.

## Structură

```
src/app/index.html        scheletul paginii (fără stil și fără script)
src/app/css/10-tokens.css        culori, fonturi, spații (teme deschisă și închisă)
            20-baza.css          elemente de bază
            30-structura.css     antet, navigare, pagină
            40-componente.css    butoane, câmpuri, rânduri, etichete, cifre
            45-componente-module.css   piese pentru modulele noi
            50-foaie-ecrane.css  foaia de jos, mesaje, ecranele de intrare
src/app/js/00-util.js            constante, formatare, date
           10-ui.js              setul de componente, partea 1
           12-ui-module.js       setul de componente, partea 2 (module noi)
           15-stocare.js         makeHttpStore (server), makeMemStore (demo), pilotul vechi
           20-stare.js           starea S, roluri, abonări, jurnal, put()
           30-calcule.js         rapoarte, valabilitate
           40-randare.js         tabsFor(), render()
           45-acces.js           intrare cu cod, acorduri, formular de profil
           50-director-profil.js ecrane: director, profil
           55-finante.js         ecrane: tablou, cotizații, donații, cheltuieli
           58-structura.js       structură (filiale, președinți), conducerea filialei, predarea funcției, excluderea
           62-evenimente.js      evenimente, participare, contorul pe persoană
           64-voturi.js          voturi naționale și de adunare generală
           60-foi-finante.js     foi: membri, cotizații, donații, cheltuieli
           70-actiuni.js         onAct(act, id): toate butoanele
           80-catalog.js         catalogul vizual /app?ui
           90-pornire.js         start()
src/app/img/                     logo.png, icon.png
src/app/etape/                   proiectul tehnic al fiecărei etape (E1.md, E1b-autentificare.md, E3-E4-evenimente-voturi.md ...)
src/app/tests/                   teste (vezi mai jos)
worker/app.js                    API-ul /api/app/* și regulile de acces
```

Fișierele din `css/` și `js/` se lipesc în ordine alfabetică într-un singur `app.css` și un singur `app.js`.
Totul e în același spațiu global: o funcție nouă se pune în fișierul temei ei sau într-un fișier nou, numerotat.

## Cum se adaugă ceva

- Ecran nou: o funcție `vNume()` care întoarce HTML, o filă în `tabsFor()` (`40-randare.js`) și ramura ei în `render()`.
- Buton: `data-act="nume"` și, opțional, `data-id`; tratarea e un `case "nume":` în `onAct` (`70-actiuni.js`).
- Formular: `openSheet(html, async function (fd) { ... })`; erorile cu `fieldErr("...")`; la final `closeSheet()` și `toast("...")`.
- Date: `col("cale")` citește, `S.store.set(cale, id, obiect)` scrie, `put(cale, id, obiect, acțiune, rezumat)` scrie și
  trece în jurnal. Abonarea la o cale nouă: `sub("cale")` în `subscribeAll()` sau `ensureLeadSubs()` (`20-stare.js`).
- Operație de structură (roluri, filiale, excluderi): `adminOp({ op, ... })` în interfață, `admin()` în `worker/app.js`.
  Rolurile și lista filialelor nu se scriu niciodată direct.
- Colecție nouă pe server: se adaugă în `COLLS` și în `canRead` / `canWrite` din `worker/app.js`, cu teste în
  `tests/t_backend.mjs` pentru fiecare rol care are voie și fiecare rol care nu are voie.
- Date de probă pentru modul demonstrativ: `demoSeed` în `15-stocare.js`.

## Recrutare (chestionare de apel)

Ecranul `vRecruit()` din `js/66-recrutare.js`, fila „Recrutare”, vizibil doar pentru președintele filialei și pentru titularul funcției
„Vicepreședinte Proiecte” (rolul `board` cu acest titlu, fără majuscule sau diacritice: `canRecruit()` în client, `recruitOf` în `worker/app.js`).
Chestionarele sunt date în `RC_FORMS`; fișele stau în `branches/<filiala>/recruit` (fără ștergere, apelantul și data le pune serverul).
Formularul e un ecran, nu o foaie: `render()` nu îl reface cât e deschis (`rcHoldRender`), iar ce se scrie se păstrează în localStorage până la salvare.
Se compune din `inp`, `uiSection`, `uiTag`, `uiKV`, `uiChips`, `uiStats`, `row`, `.notice`, `.opt`, fără stil nou. Dacă se schimbă o întrebare cu
opțiuni de status sau răspuns, se schimbă și `RC_STATUS` / `RC_ANSWERED` din worker.

### De contactat (în fila Recrutare)

`POST /api/app/leads` (worker/app.js, `leads()`) întoarce două liste, „Vor să devină membri” și „Vor să fie voluntari”, cu același drept ca fișele
(`recruitOf`) și doar pentru filiala Brașov (datele sunt ale site-ului; alte filiale primesc liste goale). Surse, doar citire, interogări parametrizate:
tabelul `feedback` (`implicare` membru, afla sau voluntar, și doar dacă omul a lăsat un contact; chestionarul e anonim, deci fără contact nu există persoană)
și tabelul `formulare` cu exact cele trei subiecte de aderare (RO public, EN public, formularul nelistat); niciodată „TEST”, „Feedback ...: cerere de contact”
sau alte subiecte. Aceeași persoană (telefon sau e-mail normalizat) apare o dată pe listă; o persoană cu fișă salvată în chestionarul potrivit (telefon, e-mail
sau referința `leadKey` din fișă) dispare din lista aceea. Ecranul cere lista la intrarea în fila (cel mult o dată pe minut) și după fiecare salvare;
în modul demo lista vine din `branches/Brașov/leadsdemo`.

## Contacte (situația pe trepte)

Ecranul `vContacts()` din `js/67-contacte.js`, fila „Contacte”, vizibil doar pentru președintele filialei și pentru titularul funcției
„Vicepreședinte Marketing” (rolul `board` cu acest titlu, fără majuscule sau diacritice: `canContacts()` în client, `contactsOf` în `worker/app.js`).
`POST /api/app/contacts` (`contacts()`) citește tabelele site-ului (`inscrieri`, `vip`, `cozonaci_comenzi`, `contacte`, `feedback`, `banca_inscrieri`) și
întoarce DOAR totaluri: niciun nume, telefon sau e-mail. Doar filiala Brașov are date; celelalte primesc `empty`. Tabel lipsă: răspuns gol, nu eroare.
Treptele (stabilite de președinte, 16 dec 2026), fiecare persoană o singură dată, pe cea mai înaltă: Fierbinte = a plătit (bilet VIP, comandă de cozonac achitată);
Cald = a comandat, fără plată; Călduț = a participat la eveniment sau a confirmat primirea invitației; Rece = înscris, absent, fără reacție.
Ecranul cere cifrele la intrarea în filă, cel mult o dată pe minut; în modul demo arată `CT_DEMO` (cifre fictive). Se compune din `row`, `uiBar`, `uiSection`,
`uiTag`, `uiStats`, `.notice`, fără stil nou și fără niciun link. Teste: blocul „C” din `t_backend.mjs` și blocul „CONTACTE” din `t_demo.js`.

### Campanii de e-mail (în fila Contacte)

Etapa 1 (16 dec 2026), proiect în `etape/E5-campanii.md`. Secțiunea „Campanii de e-mail” și editorul `vCampEdit()` sunt tot în `js/67-contacte.js`.
Scrie doar titularul funcției „Vicepreședinte Marketing” din Brașov (`canCamp()` în client, `marketingVpOf` în `worker/app.js`); președintele doar citește.
`POST /api/app/campaigns` (`worker/campanii.js`) cu `op`: `list`, `save`, `draft` (asistentul), `test`. Tabele create automat: `app_campaigns`, `app_camp_sends`.
Asistentul este Claude, apelat de pe server cu secretul Cloudflare `ANTHROPIC_API_KEY` (niciodată în depozit, în D1 sau în răspunsuri); modelul se poate schimba
din rândul `camp_model` al tabelului `setari`. Rândul `camp_pres` = 1 din același tabel îi dă temporar președintelui din Brașov drept de scriere (pentru teste); fără rând, doar citește. Fără cheie, editorul rămâne folosibil cu text scris de mână. Limite: 30 de cereri către asistent și 10 teste pe oră, pe cont.
E-mailul poate fi text simplu (șablonul adaugă antet, salut, buton și semnătură) sau un document HTML complet (coloana `html`), care pleacă așa cum e:
asistentul scrie implicit HTML complet, în designul JCI, cu titlu, secțiuni, imagini și butoane; un cod HTML lipit la indicații devine e-mailul fără niciun apel
la asistent. Codul trece prin `htmlBad()` (fără script, formulare, cadre, atribute `on...`; linkuri și imagini doar https, mailto, tel). Serverul adaugă banda de
test, înlocuiește `{{prenume}}` și `{{dezabonare}}` și pune un rând de dezabonare la final dacă lipsește din cod.
Previzualizarea: „Vezi cum arată” salvează ciorna și deschide `vCampPrev()`, cu e-mailul într-un cadru (`uiMailPrev`, `.mail-prev`, buton Mărește) și
indicațiile pentru asistent dedesubt. Cadrul încarcă `GET /api/app/campaigns/preview?id=` (`campPreview()`), care întoarce e-mailul exact cum pleacă, cu politică
proprie: `sandbox`, `default-src 'none'`, doar stiluri inline și imagini https, încadrabil numai de aplicație. HTML-ul are cel mult 30.000 de caractere (limita cererii).
Testul pleacă doar către adresa celui care îl cere, prin coada existentă din `worker/invitatii.js` (id `-(CAMP_BASE + id)`, subiect cu „[TEST]”).
În etapa 1 coada servește exclusiv rândurile de tip `test`. Editorul e un ecran (`S.ctEdit`), nu o foaie; ce se scrie se ține în stare la fiecare tastă,
deci `render()` nu pierde textul. Teste: blocul „K” din `t_backend.mjs` și „campanii” din `t_demo.js`.

## Instalare pe telefon

`manifest.webmanifest` (name „JCI Business”, short_name „JIB”, start_url și scope `/app`, standalone, culorile JCI) și pictogramele `icon-192.png`,
`icon-512.png`, `icon-512-maskable.png`, `apple-touch-icon.png` din `img/` sunt copiate de `python3 src/app.py` în `public/app/`; `index.html` le leagă
(plus meta-urile iOS). Pictogramele se regenerează cu `python3 src/app_icons.py` din logoul JIB al aplicației (`logo-sursa.png`) pe fundal navy.
Doar `/app` le încarcă; paginile publice nu. CSP: `manifest-src` și `worker-src` cad pe `default-src 'self'`, deci nu s-a schimbat nimic în `_headers`.
Pentru instalare nu e nevoie de service worker (Chrome nu îl mai cere) și nu se pune niciun cache pe `/app`, ca să nu rămână date personale sau sesiuni pe telefon;
singurul service worker e cel de notificări, descris mai jos. Elementul
„Instalează aplicația” (`js/68-instalare.js`, din `.notice` și `.btn`) apare pe Director și Profil: buton cu `beforeinstallprompt` pe Android, instrucțiunea
instrucțiunea în 3 pași (meniul din bara de adresă Safari, Partajare, Adaugă pe ecranul principal) pe iPhone; se ascunde în `display-mode: standalone` și 30 de zile după „Ascunde”.
Pe iPhone aplicația instalată are cookie-uri separate de Safari: omul intră o dată în ea cu e-mail și parolă.

## Notificări pe telefon (Web Push)

Anunțuri nu există în aplicație (nu s-a inventat un modul). Se trimit trei feluri de notificări, toate cu text generic, fără nume și fără date de contact:

| Notificare | Când | Cine o primește |
|---|---|---|
| „Cerere nouă de contactat” | formular de aderare sau înscriere nou (subiectele din `LEAD_FORMS`) sau prima trimitere completă a chestionarului de feedback cu contact și implicare membru, afla sau voluntar; o singură dată pe cerere | președintele și Vicepreședintele Proiecte din Brașov (aceiași ca la `recruitOf`), cu contul activ sau în grație |
| „Eveniment nou” (titlul și data) | la crearea unui eveniment, nu la modificare | membrii activi ai filialei, în afară de cel care l-a creat |
| „Vot nou” (titlul votului) | la crearea unui vot, nu la modificare | vot național: președinții de filială; vot de filială: membrii activi ai filialei, fără președintele național; creatorul nu primește |

- Serverul: `worker/push.js` (criptare aes128gcm RFC 8291 și VAPID ES256 RFC 8292 cu Web Crypto, fără dependențe; doar gazdele FCM, Mozilla, Apple și Windows),
  `worker/app.js` (`POST /api/app/push` cu `key`, `subscribe`, `unsubscribe`; funcțiile `notifyNewLead`, `notifyEvent`, `notifyPoll`). Nu există nicio cale de trimis
  notificări arbitrare. Declanșatoarele rulează în `ctx.waitUntil`, cu erorile înghițite și logate; formularul public și chestionarul nu așteaptă și nu pică din cauza lor.
- Chei: perechea VAPID se generează o singură dată, la prima folosire, și stă în tabelul `setari` (`app_vapid_pub`, `app_vapid_jwk`), niciodată în depozit.
  Dacă se șterg rândurile, se generează altele, iar telefoanele trebuie să activeze din nou notificările.
- Abonamente: tabelul `app_push` (se creează singur), cel mult 5 pe cont. Se șterg la ieșirea din cont (doar cel al sesiunii respective), la excludere, la resetarea
  accesului și când serviciul de push răspunde 404 sau 410. O notificare pleacă la cel mult 45 de abonamente (limita de subcereri a unei invocări Worker).
- Clientul: `sw.js` (scope `/app/`, copiat de `app.py` în `public/app/sw.js`) are DOAR `push` și `notificationclick`, fără fetch, fără cache, fără `skipWaiting`.
  `js/69-notificari.js` pune elementul „Activează notificările” pe Profil (din `.notice`, `.acts`, `.btn`); permisiunea se cere doar la apăsarea butonului.
  Pe iPhone în Safari (neinstalat) apare textul că aplicația trebuie instalată mai întâi (iOS 16.4 sau mai nou). Pagina `/app` e în afara scope-ului `/app/`, de aceea
  codul nu folosește `navigator.serviceWorker.ready`.
- Test de pe Profil: butonul „Trimite o notificare de test” (doar cu notificările active) apelează `op: "test"` pe `/api/app/push`; text fix, doar către abonamentele contului care îl cere, cel mult 3 pe oră per cont (`rate_log`, bucket `apptest`), răspuns `{ sent, status? }`.
- Teste: blocul „P” din `t_backend.mjs` (cine primește ce, abonare, ștergeri, 410, formular și feedback cu push căzut, decriptare independentă cu `node:crypto`)
  și blocul „notificari” din `t_demo.js`. Pentru `worker/index.js` testul folosește `tests/cf-hook.mjs` (înlocuiește `cloudflare:email`).

## Setul de componente

Catalog vizual, cu date fictive: `/app?ui`. Funcțiile întorc HTML.

| Funcție | La ce folosește |
|---|---|
| `row({ act, id, avatar, title, meta, right, stripe })` | rând de listă; `meta` și `right` sunt HTML; `stripe`: good, warn, crit |
| `emptyBox(titlu, text, buton, act)` | stare goală |
| `inp(name, etichetă, valoare, tip, id, extra)`, `sel(name, opțiuni, valoare, etichetă, id)` | câmpuri de formular |
| `openSheet(html, onSubmit)`, `closeSheet()`, `fieldErr(msg)`, `toast(msg)` | foaie, erori, mesaje |
| `svg(nume, mărime)`, `pill(hartă, cheie)` | pictograme din `ICON`, etichete de stare |
| `uiAvatar(nume, poză, mărime)` | inițiale sau poză; mărime: "", "lg", "xl" |
| `uiTag(text, ton, pictogramă)` | etichetă; ton: good, warn, crit, neutral, brand |
| `uiSection(titlu, dreaptaHtml)` | titlu de secțiune |
| `uiHero(etichetă, bani, subtext)` | cifra principală a ecranului |
| `uiStats([{ l, n, unit, s }])` | grilă de cifre |
| `uiKV([[etichetă, valoare]])` | perechi pe un rând |
| `uiBar(procent)` | bară de procent |
| `uiChips([[id, etichetă]], curent, act)` | filtre, comutare între vederi |
| `uiPoll(p)` | vot: deschis, votat, închis cu rezultat |
| `uiEvent(e)` | eveniment, cu participare și sume |
| `uiMoney(m)` | rând de încasare sau cheltuială |
| `uiThanks(t)` | mulțumire de networking |
| `uiSwitch(name, etichetă, ajutor, pornit, blocat)` | comutator pentru reguli |
| `uiPhotoPicker(nume, poză)` | alegerea pozei de profil |
| `uiWatermark(text)` | filigran peste datele de contact |

Câmpurile fiecărei piese sunt descrise în comentariul de deasupra funcției, în `js/12-ui-module.js`.
Clase utile: `.list` (grup de rânduri), `.acts` (rând de butoane), `.btn`, `.btn.sec`, `.btn.sm`, `.btn.crit`,
`.notice`, `.notice.info`, `.small`, `.num`, `.sep`, `.page-head`.

## Build, teste, publicare

```
python3 src/app.py                          # construiește public/app.html și public/app/
cd src/app && npx --yes prettier@3 --write "js/*.js" "css/*.css"     # formatare, înainte de build
cd src/app/tests && npm i --no-package-lock && node t_demo.js        # interfața în mod demonstrativ și catalogul
cd src/app/tests && node --no-warnings t_backend.mjs                 # API-ul și drepturile pe roluri
```

Testul complet în browser (`tests/e2e.py`, Playwright) cere mediul local Cloudflare, pe o bază goală:

```
npx wrangler d1 execute jci-test --local --config src/app/tests/wrangler.test.jsonc --file src/app/tests/init.sql
npx wrangler dev --local --config src/app/tests/wrangler.test.jsonc --port 8787 &
python3 src/app/tests/e2e.py                # apoi se șterge src/app/tests/.wrangler
```

Publicare: commit pe `main` și push. Cloudflare construiește singur; rezultatul se vede la verificările commit-ului
(`gh api repos/<repo>/commits/<sha>/check-runs`). După orice modificare în `public/*.html` cu script inline se rulează
`python3 src/security.py`; aplicația nu are script inline, deci nu cere asta.

Înainte de push: build fără erori, `t_demo.js` și `t_backend.mjs` trecute, niciun punct de mijloc, catalogul verificat
vizual dacă s-a atins grafica.
