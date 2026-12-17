# Surse site JCI Brașov

Folderul `public/` este ce se publică (Cloudflare Worker `jci-brasov-com`, auto-deploy la push pe `main`).
Aici sunt sursele din care se generează paginile.

- `source-onepage.html` – sursa principală RO (stiluri + toate secțiunile)
- `body-en.html` – corpul în engleză; `source-en.html` = antetul + `body-en.html`
- `build.py` – generează paginile RO și `assets/css/style.css`
- `build_en.py` – generează paginile EN în `/en/`
- `team3.py`, `spk.py` – prelucrarea pozelor (decupare rembg + fundal unificat bleumarin cu grilă)
- `esrgan.py` – mărire de rezoluție (neaprobată pentru poze, aspect artificial)

Notă: căile din scripturi sunt cele din mediul de lucru (/home/claude/tools, /home/claude/site);
la reluare se copiază `src/` în `/home/claude/tools` și `public/` în `/home/claude/site`.

Reguli: fără „·”, fără coduri ODD colorate, cercul din hero rămâne în spatele cardului,
poze netăiate pe același fundal, numele „Iustin Mazarache” fără diacritice.
Nu se publică: cursa de bărcuțe (2028), proiectul de depozitare bagaje, acțiunile inspirate de JCE Laval.

## Ordinea de build (actualizat 3 nov 2026)
1. `python3 build.py && python3 build_en.py && python3 post.py (rulează și countdown, theme, signup, chat, seo2) && python3 deploy.py && python3 security.py` (post.py: 404, noindex, h1, lazy; deploy.py copiază în public/ cu linkuri fără .html)
2. `icons.py` generează favicon, iconițe și imaginile de previzualizare (og-jci-brasov*.jpg); fontul Plus Jakarta Sans din @fontsource (npm)
3. Fișierele fixe din public/: `_headers` (antete de securitate), `robots.txt`, `sitemap.xml`, `site.webmanifest`, `.well-known/security.txt`, `favicon.ico`
4. Formularele trimit la `/api/form`, tratat de `worker/index.js` (același domeniu). Trimite prin Email Routing dacă variabila `DEST`
   e setată în Cloudflare (Worker → Settings → Variables), altfel prin FormSubmit, de pe server.
   Din 27 nov 2026, fiecare cerere se salvează întâi în D1 (tabelul `formulare`; `trimis`=1 dacă a plecat și emailul), deci vizitatorul
   primește confirmarea chiar dacă emailul eșuează. Adresa de destinație poate fi pusă și în D1: `setari.form_dest`.
   Din 1 dec 2026 destinația este `contact@jci-brasov.com` (implicit în cod, `DEST_DEFAULT`, și în `setari.form_dest`); coloanele `dest` și
   `eroare` din `formulare` arată pe ce cale a plecat emailul și de ce a eșuat, dacă a eșuat.
   Tot din 1 dec 2026: Cloudflare (plan gratuit) refuză trimiterea către adrese neverificate, iar FormSubmit limita cererile, deci emailul
   pleacă prin scriptul din Gmail (brasovjci@gmail.com, la 5 minute): `/api/invitatii/de-trimis` dă întâi rândurile `formulare` cu `trimis`=0,
   cu id `-(1000000000 + id)`, către `setari.form_dest` plus o copie la brasovjci@gmail.com; `/api/invitatii/trimis` pune `trimis`=1.
   `trimis`=2 înseamnă test, netrimis; 3 înseamnă adresă refuzată de Gmail. FormSubmit a fost scos. `notify()` folosește aceeași coadă.


security.py: calculează amprentele SHA-256 ale scripturilor inline și le pune în CSP din public/_headers. Orice script inline nou sau modificat cere rularea lui după deploy.py.

## Validarea formularelor (16 nov 2026)
- `src/formular.py` (după deploy.py, vip.py, checkin.py, parteneri.py, pixel.py și domenii.py, înainte de security.py; idempotent, fără scripturi inline, deci nu cere security.py):
  pune `assets/js/formular.js` (versiune din hash) pe eveniment și inscriere, RO/EN, și stilurile de eroare în style.css. Scriptul verifică la trimitere toate câmpurile obligatorii
  ale formularelor către /api/inscriere și /api/form (inclusiv cele cu novalidate), listează câmpurile lipsă în `.form-msg`, marchează câmpurile (aria-invalid, clasa `bad`) și blochează trimiterea.
- Worker: `formErrorPage` din `worker/index.js` întoarce o pagină HTML mică, cu link „Înapoi la formular”, în loc de text simplu.
- Chestionarul /q/<cod>: regulile sunt în `public/assets/js/chestionar.js` și oglindite în `chestionarSave` (worker/apeluri.js). Test: `node --no-warnings src/tests/formulare.test.mjs` (cere jsdom).

## Bilet VIP prin Stripe (7 nov 2026)
- `vip.py` (după deploy.py, înainte de security.py): biletul VIP e separat de sponsorizări (scos din pachete și din formularul de sponsori);
  secțiunea #vip pe pagina evenimentului (Gratuit / VIP, contor în timp real, buton Stripe), butoane VIP lângă înscriere și pe prima pagină,
  `assets/js/vip.js` (citește /api/stats la 15 s) și `vip-confirmat.html` (RO/EN).
- Locuri VIP: 40, dintre care 15 rezervate deja; constante VIP_TOTAL/VIP_PRESOLD în worker și TOTAL/PRESOLD în vip.py.
- În Stripe, Payment Link-ul redirecționează după plată la https://jci-brasov.com/vip-confirmat (pagina deschide calendarul automat pe telefon).
- Worker: `/api/stripe-webhook` (evenimentul checkout.session.completed). Cere secretul `STRIPE_WEBHOOK_SECRET` în Cloudflare.
  Salvează cumpărătorul în D1, tabelul `vip`, îl adaugă în `inscrieri` (sursa „Bilet VIP (Stripe)”) și trimite email organizatorilor.

## Bilete nominale cu QR și check-in (7 nov 2026)
- `worker/checkin.js`: fiecare înscriere are un cod secret (`inscrieri.token`, 32 de caractere hex). Coloane noi: `prezent_la`, `prezent_de`.
  Tabele noi în D1: `setari` (PIN-ul echipei: `pin_salt` + `pin_hash` = SHA-256(sare:PIN); `cookie_secret` pentru sesiune) și `checkin_log`.
- `/bilet/<cod>`: biletul public al participantului, cu QR (assets/js/qrcode.js, licență MIT, și bilet.js). QR-ul duce la `/c/<cod>`.
- `/c/<cod>`: pentru echipa conectată, fișa de check-in (invitație validă, deja folosită sau listă de așteptare, buton „Confirmă intrarea”);
  pentru oricine altcineva, redirecționează la bilet, fără să confirme nimic.
- `/checkin` (inițial /echipa, mutat pe 7 nov ca să nu ascundă pagina Echipa): autentificare cu nume + PIN (sesiune 16 ore, max. 10 încercări/oră), contor live, căutare după nume/email/telefon/companie,
  ultimele intrări cu anulare, export CSV (`/api/echipa/export.csv`). Script: assets/js/echipa.js.
- Înscrierile noi primesc codul la salvare; pagina de confirmare afișează cardul „Biletul tău” (assets/js/bilet-link.js, adăugat de `src/checkin.py`,
  care rulează după deploy.py și vip.py). Codurile lipsă (ex. biletele VIP din Stripe) se completează automat la fiecare încărcare a panoului.
- Schimbarea PIN-ului: se generează altă sare și alt hash și se actualizează rândurile `pin_salt` și `pin_hash` din `setari`.

## Invitații automate pe email, din Gmail (7 nov 2026)
- `worker/invitatii.js`: `/api/invitatii/de-trimis?key=` dă lista înscrierilor confirmate fără invitație (coloana `inscrieri.invitatie_trimisa`),
  cu subiect, HTML și text gata construite; `/api/invitatii/trimis` marchează trimiterea; `/bilet/<cod>/qr.png` dă QR-ul ca PNG (Gmail nu afișează SVG).
- Setări D1 (`setari`): `invit_key` (cheia scriptului), `invit_mod` = `test` (trimite doar adreselor din `invit_test`) sau `live` (tuturor).
  Rândurile de test se exclud cu `invitatie_trimisa = 'exclus-test'`.
- `src/gmail/Invitatii.gs`: Google Apps Script din contul Gmail care trimite; `instaleaza()` creează declanșatorul la 5 minute, `opreste()` îl șterge.
  Limita Gmail pentru cont personal: aproximativ 100 de destinatari pe zi; restul pleacă automat a doua zi.
- Butonul „Confirm primirea invitației” din email duce la `/confirma/<cod>`; confirmarea se salvează prin POST (automat în browser, prin assets/js/confirma.js),
  în coloana `inscrieri.primire_confirmata`. Panoul /echipa arată invitațiile trimise și confirmările; exportul CSV le include.
- Rânduri cu `status = 'test'`: primesc invitația (dacă adresa e în `invit_test`), au bilet valid, dar nu intră în numărul de înscriși.

## Parteneri confirmați și acordul BCR (8 nov 2026)
- `toplive.py` (după vip.py și checkin.py): capul paginii evenimentului (RO/EN): titlul, rapoartele în timp real de înscrieri și de bilete VIP ca butoane (duc la #rezerva și #vip) și cronometrul, pe primul ecran al telefonului. Titlul h1 e mutat aici din blocul de prezentare.
- `parteneri.py` (după deploy.py, vip.py și checkin.py, înainte de security.py): blocul „Partenerii evenimentului” pe pagina evenimentului (RO/EN),
  cu BCR Asigurări (Partenerul Panelului I) și CATTIA Brașov (partener de locație); bifa opțională „Doresc să fiu contactat de BCR Asigurări”
  în formularul de înscriere și întrebarea frecventă despre date actualizată.
- D1: coloana nouă `inscrieri.acord_bcr` (0/1), salvată de `/api/inscriere`; exportul CSV din /checkin are coloana „Acord BCR”.
  La BCR se transmit doar numele, emailul și telefonul celor cu `acord_bcr = 1`.

## Meta Pixel cu acord GDPR și politica de confidențialitate (9 nov 2026)
- Pixel ID 1646950960458698. Codul de bază Meta e INLINE în <head> (altfel verificatorul Meta nu recunoaște instalarea), cu fbq('consent','revoke')
  până la „Accept”; `public/assets/js/meta-pixel.js` face bannerul și fbq('consent','grant'). Alegerea se ține
  (6 luni în localStorage, cheia `jci_consent`; „Refuz” șterge _fbp/_fbc). Fără `<noscript>` (ar urmări fără acord).
  Evenimente: PageView; CompleteRegistration pe inscriere-confirmata și vip-confirmat; Lead pe multumim.
- 16 nov 2026, conversii fără dubluri (Meta arăta 75 de înscrieri față de 48 reale):
  - `inscriere-confirmata`: CompleteRegistration pleacă DOAR dacă adresa are `t` (token, existent doar la înscrieri noi confirmate) și `s` este
    `confirmat` sau `asteptare`, iar tokenul nu e în lista din localStorage `jci_reg_sent`. Primește `eventID: 'reg-' + token`.
    Reîncărcările, emailurile duplicate, roboții (honeypot) și `s=inchis` nu mai trimit nimic. Pe lista de așteptare nu se generează token, deci nu se trimite.
  - `vip-confirmat`: o singură dată pe adresă (cu parametri) în browser (localStorage `jci_vip_sent`); linkul Stripe nu aduce un identificator propriu.
  - `multumim`: Lead o dată pe sesiune (sessionStorage `jci_lead_sent`).
  - Versiunea `?v=` a `meta-pixel.js` e hash de conținut: după orice modificare rulează `python3 src/pixel.py` (apoi `security.py` doar dacă s-au atins scripturi inline).
- Conversions API (server): `worker/meta-capi.js`, apelat din `handleEventSignup` (`worker/index.js`) prin `ctx.waitUntil`, doar la înscriere nouă cu token.
  Trimite CompleteRegistration cu același `event_id` (`reg-` + token), deci Meta deduplică față de pixel. Date hashate SHA-256: email, telefon
  (format 40...), prenume, nume, țară; plus IP, user agent, `_fbp`, `_fbc`. Nu face nimic dacă secretul lipsește; erorile se scriu doar în log.
  - Secret obligatoriu `META_CAPI_TOKEN` (sau rândul `meta_capi_token` din tabelul D1 `setari`) (token de acces din Events Manager, pixelul 1646950960458698): `npx wrangler secret put META_CAPI_TOKEN`
    sau Cloudflare dashboard, Worker, Settings, Variables and Secrets.
  - Opțional `META_TEST_CODE` (codul din Events Manager, fila Test events): se adaugă ca `test_event_code`; se șterge după testare.
  - Înscrierile făcute de echipă prin apeluri/WhatsApp (`worker/apeluri.js`) nu trimit conversii (nu provin din reclame).
- `public/assets/css/consent.css`: bannerul (stânga jos, butoane egale) și stilul paginii de politică.
- `src/confidentialitate-ro.html` / `-en.html`: conținutul politicii. `pixel.py` generează /confidentialitate și /en/confidentialitate
  pe scheletul paginii multumim, adaugă în subsol „Politica de confidențialitate” și „Setări cookie-uri” (redeschide bannerul),
  leagă bifele de acord din formulare de politică, adaugă paginile în sitemap și domeniile Meta în CSP.
- Ordine: după parteneri.py, ÎNAINTE de security.py (`security.py` pune connect.facebook.net în script-src). Idempotent.
- Paginile private (/bilet, /c, /checkin, generate de worker) nu au pixel.
- 9 nov 2026: bannerul e SCOS temporar (BANNER = False în pixel.py și meta-pixel.js): pixelul pornește cu fbq('consent','grant'). Pentru revenire: True în ambele, apoi pixel.py + security.py.
- Unealta Meta „Configurează evenimente” (9 nov 2026): cere `Cross-Origin-Opener-Policy: unsafe-none` (fereastra Facebook comunică prin window.opener)
  și domeniile *.facebook.com, *.facebook.net, *.fbcdn.net în script/style/font/img/connect/frame-src. Le pune `pixel.py` (și `security.py` la script-src).

## Blitz Networking: bloc, număr și mese la check-in (11 nov 2026)
- La scanarea biletului (`/c/<cod>`) și la confirmarea manuală din panou, `worker/checkin.js` alocă automat blocul (A, B, C...),
  numărul de pe ecuson (1–25) și masa pentru fiecare dintre cele 6 runde (3 în Blitz #1, 3 în Blitz #2). Ecranul arată ce se scrie pe ecuson.
- Blocuri de câte 25, grila 5x5 peste Z5, cele 6 clase de drepte paralele = cele 6 runde: într-un bloc complet fiecare pereche se întâlnește
  exact o dată (24 de contacte noi). În bloc incomplet nu există repetări, dar sunt mai puține contacte și grupe de 2–5 persoane.
- Alocarea (regula din 26 nov 2026): rotație directă prin cele 6 blocuri mari. Fiecare scanare nouă merge în blocul următor
  (A, B, C, D, E, F, apoi iar A), deci cei scanați unul după altul ajung mereu în blocuri diferite și blocurile cresc egal.
  Contorul `blitz_rotatie` din `setari` crește atomic, așa că și scanările simultane primesc blocuri diferite. Blocul plin (25) e sărit;
  după ce A-F sunt pline se deschid pe rând G, H... Invitații VIP își păstrează locul rezervat din timp (preallocRun);
  ceilalți participanți nu mai sunt potriviți pe domenii (funcțiile din `blitz-match.js` rămân doar pentru prealocarea VIP).
  Pentru a reporni rotația de la A: `DELETE FROM setari WHERE cheie='blitz_rotatie'`.
- Coloane noi în `inscrieri`: `bloc`, `slot` (index unic pe eveniment, bloc, slot). Anularea intrării eliberează locul.
- Blocurile au nume (BLOC_NAMES: Scânteia, Busola, Puntea, Urcușul, Vârful, Orizontul, Farul, Zorii), doar ca etichetă; codurile rămân litera și numerele (persoana C7, mesele C1 până la C5). Panoul echipei arată câți oameni are fiecare bloc; exportul CSV conține blocul, numărul și cele 6 mese.
- `FILL_ORDER` din worker este ordinea de ocupare a grilei, aleasă ca grupele să rămână echilibrate la blocuri incomplete.

## JCI Business la /app: aplicația membrilor (11 nov 2026)
- Adresa: `https://jci-brasov.com/app`. Intrarea de pe site e butonul „Intră în JCI Business” din secțiunea „Acces echipă” a paginii Echipa (RO/EN),
  lângă cel de check-in. Legătura e într-un singur sens: site către aplicație. Aplicația nu conține niciun link către site (`src/app.py` verifică asta la build).
- Sursa e pe module, în `src/app/`: `index.html` (scheletul), `css/*.css`, `js/*.js`, `img/`. Ghidul pentru actualizări: `src/app/README.md`;
  ce urmează (roluri, drepturi, etape): `src/app/SPEC-ROLURI.md`. `python3 src/app.py` lipește modulele în `public/app.html`,
  `public/app/app.css` și `public/app/app.js` (fără script inline, din cauza CSP), copiază logoul și pictograma, pune fonturile site-ului din `/assets/fonts`
  și adaugă butonul pe Echipa. Fișierele au `?v=<amprentă>` și antet de cache de un an (îl pune `worker/index.js`); `app.html` se revalidează mereu.
  Pagina nu se indexează (meta robots noindex și antetul X-Robots-Tag din worker); robots.txt nu o blochează, ca interdicția să poată fi citită. Idempotent. Ordine: ULTIMUL înainte de `security.py` (după `pixel.py`). `pixel.py` exclude `app.html`: aplicația nu are pixel și nu încarcă nimic din afara site-ului.
- Viteză: paginile publice ale site-ului nu încarcă nimic din aplicație. În aplicație, datele se reîmprospătează la 60 s doar cât pagina e vizibilă
  și omul a fost activ în ultimele 3 minute, plus la revenirea în pagină și după fiecare scriere.
- `worker/app.js` (API la `/api/app/*`) și `worker/index.js` (antete noindex și no-cache pentru `/app`). Tabele D1, create automat la prima cerere:
  `app_docs` (path, id, data JSON), `app_meta` (revizii pe cale), `app_sessions`, `app_codes`, `app_state` (valabilitatea și suspendarea fiecărui cont),
  `app_auth` (e-mailul și amprenta parolei fiecărui cont).
- Autentificare (12 nov 2026, `src/app/etape/E1b-autentificare.md`):
  - codul de 12 caractere, de unică folosință, valabil 14 zile, deschide contul doar la PRIMA intrare. Imediat după, omul își pune e-mail și parolă
    și de acolo intră doar cu ele. Pentru un cont cu parolă nu se mai poate genera și nu se mai poate folosi niciun cod.
  - parola: PBKDF2 cu SHA-256, sare pe cont, 20.000 de iterații (limita de procesor a platformei); în bază nu există parola în clar.
  - parolă uitată: superiorul face „Resetează accesul” (președintele pentru membrii lui, președintele național pentru președinți, administratorul
    pentru președintele național și președinți). Resetarea șterge e-mailul, parola și sesiunile, întoarce un cod nou și rămâne în jurnal.
  - sesiunea ține 60 de zile (cookie `jci_app`, HttpOnly, Secure, SameSite=Strict, doar pe `/api/app`), maximum 5 dispozitive.
  - administratorul tehnic intră cu o cheie; în `setari` se țin doar `app_mod_salt` și `app_mod_hash` = SHA-256(sare:cheie). Sesiune de 14 zile.
    Schimbarea cheii: se rescriu cele două rânduri din `setari`, apoi `DELETE FROM app_sessions WHERE user_id='mod'`.
  - se numără doar încercările greșite (tabelul `rate_log`): 10 pe oră de la aceeași adresă la coduri și la parole, 8 pe oră pe același cont, 5 pe oră la cheia administratorului.
- Roluri și structură (etapa 1, `src/app/etape/E1.md`): administrator tehnic, președinte național, președinte de filială, vicepreședinte trezorier,
  alte funcții de conducere (cu titlu liber), membru. Filialele sunt o listă în baza de date (`branchlist`). Rolurile și filialele se schimbă doar prin
  operațiile de la `/api/app/admin`: `setNational`, `addBranch`, `setPresident`, `setRole`, `handover`, `exclude`, `reactivate`, `resetAccess`, `candidates`.
  Administratorul tehnic și președintele național nu citesc datele interne ale filialelor. Președintele poate suspenda și reactiva un membru.
- Evenimente și voturi (12 nov 2026, `src/app/etape/E3-E4-evenimente-voturi.md`): `branches/<b>/events` (le creează președintele și funcțiile de conducere),
  `branches/<b>/attend` (participarea și „ce am făcut”; conducerea filialei vede toate rândurile, membrul doar pe ale lui), `polls` și `branches/<b>/polls`
  cu `POST /api/app/vote`. Votul e secret: tabelul `app_votes` nu se citește niciodată pe om, totalurile pe opțiuni apar doar după închidere.
- Recrutare (decembrie 2026, `src/app/js/66-recrutare.js`): fila „Recrutare” cu două chestionare de apel (membri, voluntari); o persoană sunată = o fișă în
  `branches/<b>/recruit`. Le citesc și le scriu doar președintele filialei și titularul funcției „Vicepreședinte Proiecte” din aceeași filială, impus în
  `worker/app.js` (`recruitOf`). Funcția nu are rol propriu: e rolul `board` cu acest titlu (puse de președinte prin `setRole`). Fișele nu se șterg; apelantul
  și data se pun pe server; jurnalul nu conține numele persoanei.
- Excluderea automată: contul e suspendat când au trecut mai mult de 3 luni de la expirarea calității de membru (`valid_until`), fără cotizație achitată.
  Se calculează pe server la fiecare cerere, după data din Europe/Bucharest; plata cotizației sau prelungirea valabilității redă accesul. Se aplică și conducerii.
- Ce verifică serverul: filialele sunt izolate (conducerea unei filiale citește doar datele ei; un identificator de membru aparține unei singure filiale);
  membrii simpli nu citesc cotizații, donații, cheltuieli, evidență sau jurnal; profilul fără acord pentru director ajunge doar la titular și la președintele
  și trezorierul filialei lui; data de valabilitate a altui membru nu se trimite membrilor; numele donatorilor ajung doar la președintele și trezorierul filialei;
  jurnalul nu se rescrie și nu poate imita intrări de structură; cotizațiile, donațiile și cheltuielile nu se șterg, doar se anulează.
  Regulile de separare a atribuțiilor la cheltuieli (cine propune nu aprobă) sunt deocamdată doar în interfață.
- Mod demonstrativ, cu date fictive și fără server: `/app?demo`. Catalogul vizual al componentelor (referința grafică): `/app?ui`.
- Teste (`src/app/tests/`): `t_backend.mjs` (drepturile fiecărui rol și autentificarea, pe o bază SQLite locală), `t_demo.js`
  (interfața în mod demonstrativ, catalogul și un server simulat, în jsdom) și `e2e.py` (Playwright pe mediul local Cloudflare: fluxul complet
  administrator, președinte național, președinte, trezorier, membru; CSP și lipsa linkurilor către site). Comenzile sunt în `src/app/README.md`.

## Apeluri către contacte (12 nov 2026)
- Pagina `/checkin/apeluri` (la fiecare modificare a apeluri.js se schimbă `JS_VERSION` din worker/apeluri.js, altfel telefoanele păstrează scriptul vechi din cache) (PIN-ul echipei, buton „Apeluri și contacte” în panoul /checkin). Cod: `worker/apeluri.js`, interfața `public/assets/js/apeluri.js` (fără script inline, CSP).
- Înscrierea la eveniment e acum în `worker/inscriere-core.js` (eveniment, capacitate 150, termen 26 noiembrie 23:59, `registerPerson`), folosită și de formularul public, și de apeluri. Orice schimbare de capacitate sau termen se face doar acolo.
- D1, tabele noi (create automat, `CREATE TABLE IF NOT EXISTS`): `contacte` (o persoană = un rând, `inscriere_id` leagă de înscriere), `contact_surse` (toate sursele, cu dată), `call_logs` (apelurile, toate răspunsurile chestionarului), `posibile_duplicate`. `inscrieri` nu se modifică, în afară de înscrierile noi făcute prin apel (sursa „Telefon (Nume)”).
- Sincronizare la fiecare deschidere a listei: înscrierile reale (confirmat sau listă de așteptare, fără teste) devin contacte; dacă telefonul normalizat (+40...) există deja ca contact, se leagă și primesc sursa „Site”. Același telefon normalizat = aceeași persoană (se unesc automat, dacă nu au două înscrieri). Același email sau nume care se conțin, cu telefoane diferite = „posibile duplicate”, rezolvate manual (unire sau persoane diferite).
- Contactele din afara site-ului (WhatsApp, Meta Ads, parteneri) se încarcă direct în D1 (`INSERT INTO contacte (nume, telefon)` cu telefon +40..., apoi `INSERT INTO contact_surse`). NU se pun numere de telefon în cod: depozitul e public.
- Starea invitației pe Gmail: „trimis” = `invitatie_trimisa` completat (fără „exclus” sau „eroare”); „confirmat” = `primire_confirmata` (a apăsat butonul din email; nu există urmărire de deschidere). Întrebarea pentru invitați vine din `inscrieri.intrebare` sau din chestionar (`call_logs.intrebare_invitati`).
- Înscriere prin telefon: doar pentru contact neînscris, cu „Confirmat”, email valid și acord verbal; după termen cere confirmare; capacitate plină = listă de așteptare. Emailul de invitație pleacă prin scriptul Gmail existent (la 5 minute).
- Setări opționale în `setari`: `colegi` (nume separate prin virgulă, pentru „Cine a sunat”) și `surse_contact` (lista surselor, implicit Site, WhatsApp, Meta Ads, Partener, Contact personal, Telefon, Altă sursă).
- Chestionarul urmează formularul echipei (12 nov 2026): 23 de întrebări în 3 secțiuni, toate vizibile mereu, cu formulări către persoana sunată; obligatorii doar 1 (cine a sunat), 2 (nume), 6 (ați reușit să vorbiți) și 17 (status final). „Confirmat” se poate alege doar dacă s-a vorbit. Întrebarea 21 are trei bife separate (date eveniment, invitații viitoare, BCR). Coloana `call_logs.invitatie_trimisa` păstrează răspunsul la întrebarea 22 („I s-a trimis linkul de înscriere / invitația?”, da/nu). Întrebările 1, 2, 5, 6, 22 și 23 sunt pentru apelant, nu se citesc cu voce tare.
- Chestionarul completat de persoană (14 nov 2026): fiecare contact are un cod (`contacte.cod`, 12 caractere). Butonul „Trimite chestionarul” din panou
  deschide WhatsApp cu mesajul și linkul personal `/q/<cod>`; pagina publică (`chestionarPage`) arată doar numele, iar `POST /api/chestionar`
  (`chestionarSave`) salvează prin `saveCall`, cu apelantul „Chestionar online”. Cine răspunde că participă și nu e înscris este înscris cu sursa
  „WhatsApp”. Domeniile țintă se iau doar de la cine vrea bilet VIP sau are unul plătit. Interfața: `public/assets/js/chestionar.js`.
- Întrebarea 17 (statusul final) nu este obligatorie în chestionarul de apel (14 nov 2026).
- Teste: `node --no-warnings src/tests/apeluri.test.mjs` (backend) și `src/tests/apeluri-ui.test.mjs` (interfață, cere jsdom).

## Blitz Networking pe domenii și „Networking curatoriat” pentru VIP (13 nov 2026)
- Lista de domenii (14, inclusiv „Alt domeniu”, care nu intră în potrivire): `worker/domenii.js`. Copii în `public/assets/js/apeluri.js`,
  `src/domenii.py` (formularele publice); `src/tests/blitz.test.mjs` verifică faptul că listele coincid.
- D1: `inscrieri.domeniu` (cod), `inscrieri.tinte` (cel mult 3 coduri, cu virgulă), `call_logs.domeniu`, `call_logs.tinte`, tabelul `vip_domenii` (email, domeniu, tinte).
- De unde vin datele: câmp obligatoriu „Domeniul tău de activitate” în formularul de înscriere (`/api/inscriere`); formularul „Networking curatoriat”
  de pe `vip-confirmat` (`assets/js/vip-domenii.js`, `/api/vip-domenii`, legat de înscriere doar pentru bilete VIP plătite); întrebările 9a și 18a
  din chestionarul de apeluri (obligatorii la apel pentru cine are bilet VIP plătit și nu le are deja).
- `src/domenii.py` (după pixel.py; fără scripturi inline, deci nu cere security.py): pune câmpul în formularul de înscriere și formularul pe vip-confirmat, RO/EN.
- VIP pentru potrivire = bilet plătit (sursa „Bilet VIP (Stripe)” sau emailul în tabelul `vip`) sau orice înscriere cu domenii țintă completate
  (invitații VIP cu loc rezervat, completați de echipă la apel).
- Alocarea (`worker/blitz-match.js`, funcții pure; folosite de `worker/checkin.js`):
  1. Cu o zi înainte: pagina `/checkin/blitz` (buton în panoul echipei) așază VIP-ii în primele K blocuri, cei care se caută reciproc împreună.
     K se alege din pagină; recomandarea presupune că vin 70% dintre înscriși (`SHOW_RATE`, presupunere nemăsurată) și cel mult 12 VIP pe bloc.
     Dacă nu apasă nimeni, împărțirea se face singură la prima scanare de după 25 noiembrie, ora 00:00. Setări: `blitz_vip_blocuri`, `blitz_vip_prealoc`.
  2. La scanare: participantul merge în blocul deschis unde domeniul lui e cel mai cerut de cei de acolo (împărțit la câți din același domeniu sunt deja),
     dacă blocul nu depășește cu mai mult de 3 oameni cel mai liber bloc din val. Fără domeniu sau fără cerere: regula veche.
  3. Dacă VIP-ii stau în mai mult de 3 blocuri, primul val cuprinde toate blocurile lor. Cine e așezat după domeniu nu mai e mutat de `spreadFriends`.
  4. Anularea unui check-in eliberează locul, inclusiv pe cel rezervat al unui VIP; la rescanare primește loc după domeniu.
- Panoul /checkin: „Blocuri, câți au primit ecuson” numără doar persoanele intrate (locurile rezervate VIP nu se văd acolo, ci pe /checkin/blitz).
- Teste: `node --no-warnings src/tests/blitz.test.mjs`. Simulare cu date inventate: `node src/tests/blitz-sim.mjs`.

## Parteneri noi: OFA și Adorjan Balazs Fotograf (18 nov 2026)

- `parteneri2.py` (după parteneri.py, înainte de security.py; idempotent): cardurile Organizația Femeilor Antreprenor (partener de comunitate) și Adorjan Balazs Fotograf (partener foto), cu logo, în blocul „Partenerii evenimentului” (RO/EN), plus mențiunea în worker/kb.js. Logourile: public/assets/img/partener-ofa.webp și partener-adorjan-balazs.webp.

## Invitații neconfirmate pe WhatsApp (19 nov 2026)
- Pagina `/checkin/neconfirmate` (PIN-ul echipei, buton verde în panoul /checkin): înscrișii cu `status='confirmat'` și `primire_confirmata` gol.
- Fiecare persoană are buton care deschide wa.me cu mesajul nominal („Bună ziua, <nume>, am văzut că nu ați confirmat primirea invitației...”) și linkul biletului `/bilet/<cod>`.
  Cod: `worker/wa-invit.js`, interfața `public/assets/js/wa-invit.js` (la modificare se schimbă `JS_VERSION`).
- Coloane noi în `inscrieri`: `wa_invit_trimis`, `wa_invit_de` (cine a trimis), `confirmat_prin` („whatsapp: <nume>” când colega apasă „A confirmat pe WhatsApp”, care completează `primire_confirmata`).
- Pagina biletului are meta og (titlu nominal, data, QR ca imagine), ca linkul să apară cu previzualizare în WhatsApp.
- 20 nov 2026: mesaj nou (textul lui Iustin, cu emoticoane, „invitația să fi ajuns în SPAM”, confirmare până pe 21 noiembrie) și trei liste:
  Formular (ultimul chestionar, online sau la apel, are `status_final = 'confirmat'`), Gmail (`primire_confirmata`) și Restul (nici una, nici alta), care primesc mesajul.
  Trimiterile noi se notează în `wa_spam_trimis` / `wa_spam_de` (cele din 19 nov rămân în `wa_invit_trimis`).

## Mulțumiri pe WhatsApp (11 dec 2026)
- Pagina `/checkin/multumiri` (PIN-ul echipei, buton verde în panoul /checkin, `?cine=Iustin|Alexandra|Daria`): trei liste de câte 33 de contacte, fiecare cu mesajul complet afișat și buton wa.me.
  Date în `inscrieri` (`wa_mult_cui`, `wa_mult_prenume`, `wa_mult_tip` general/personal/invitat, `wa_mult_text`); apăsarea se marchează în `wa_mult_trimis` / `wa_mult_de` prin `/api/echipa/wa-mult-trimis`.
  Cod: `worker/wa-mult.js` (textele sunt în `waMultMessage`); interfața e `public/assets/js/wa-invit.js` (nemodificat, ia ruta din `data-api`). Linkuri în mesaje: `/feedback` și `/beyond-multumim`.
  Din 12 dec 2026 există și tipul `absent` (înscriși care nu au fost scanați la intrare, 58 de contacte împărțite la cei trei): mesaj fără paragrafele despre păreri, cu linkurile `/banca-dorintelor` și `/cozonaci`.

## Stația de printare a ecusoanelor (25 nov 2026)
- Pagina `/checkin/print` (PIN-ul echipei, buton în panoul /checkin), deschisă pe laptopul de la intrare, legat prin USB la imprimanta termică de etichete Printex X500 (100 x 70 mm).
- Fiecare check-in cu loc în bloc intră în coadă (`inscrieri.ecuson_la` NULL). Pagina cere la 2 secunde `/api/echipa/print-next` (preluare atomică, `UPDATE ... RETURNING`), desenează ecusonul (cod, simbolul blocului, nume, domeniu și companie, mesele celor 6 runde, VIP cu chenar dublu) și apelează `window.print()`.
- `/api/echipa/print-again` (căutare după nume, „Pune în coadă”) retipărește; `/api/echipa/print-skip` golește coada fără tipărire (de folosit înainte de deschiderea porților, după testele de check-in).
- Fără fereastra de confirmare: Chrome pornit cu `--kiosk-printing`, imprimanta de etichete setată ca implicită în Windows, cu hârtia 100 x 70 mm în preferințele driverului. Pagina are `@page { size: 100mm 70mm; margin: 0 }`.
- Interfața: `public/assets/js/print-station.js` și `public/assets/css/print-station.css` (fără script inline; la modificare se schimbă `PRINT_JS` din worker/checkin.js).
- 26 nov 2026, „Schimbă numele” în stația de printare: POST /api/echipa/nume {token, nume}; dacă persoana a intrat, ecusonul reintră în coadă.
- 26 nov 2026, check-in după nume în stația de printare: căutarea arată și înscrișii neintrați, cu „Check-in și tipărește” (POST /api/checkin), pentru cei fără QR.
- 26 nov 2026, participanți fără invitație: cardul „Participant fără invitație” din stație (nume, telefon, domeniu obligatorii; firmă și e-mail opționale)
  trimite la `/api/echipa/walkin`. Persoana se salvează în `inscrieri` (status confirmat, sursa „Fără invitație, înscris la intrare (<cine>)”), primește check-in,
  loc în bloc și intră în coada de printare. Dacă telefonul (ultimele 9 cifre) sau e-mailul există deja, se face check-in pe înscrierea existentă;
  dacă era deja intrat, ecusonul se retipărește. Test: `node --no-warnings src/tests/walkin.test.mjs`.

## Plecări și mutări la Blitz Networking (25 nov 2026)
- Pagina `/checkin/plecari` (telefon, PIN-ul echipei, buton roșu în panoul /checkin): căutare după nume sau telefon printre cei intrați.
- „A plecat” (`inscrieri.plecat_la`, `plecat_de`; „A revenit” anulează): persoana nu mai e numărată la mese și nu i se mai tipărește ecuson.
- „Mută”: la rundele (de la cea aleasă) în care persoana ar rămâne în grupă de 1–2 oameni primește altă masă din același bloc (cea mai mică grupă cu cel puțin 3, cel mult 6 la masă).
  Mesele noi stau în `inscrieri.mese` („2,2,3,4,5,1”), iar ecusonul reintră în coada stației de printare. Lista „Rămași în grupe prea mici” arată cine trebuie mutat.
- Cod: sfârșitul lui `worker/checkin.js`, interfața `public/assets/js/plecari.js`. Test: `node --no-warnings src/tests/plecari.test.mjs`.

## Reamintirea din ziua evenimentului (26 nov 2026)
- `buildReminder` din `worker/invitatii.js`: email scurt (ora 17:00, CATTIA, biletul cu QR). Pleacă prin același script Gmail (brasovjci@gmail.com):
  când nu mai sunt invitații de trimis și `setari.invit_reamintire = '1'`, `/api/invitatii/de-trimis` dă câte 40 de reamintiri cu id negativ,
  iar `/api/invitatii/trimis` cu id negativ completează `inscrieri.reamintire_trimisa`. Scriptul din Gmail nu s-a modificat.
- Primele 36 de reamintiri au plecat manual din iustinhillden@gmail.com (marcate în `reamintire_trimisa`). Oprire: `invit_reamintire = '0'`.
- Reamintirea pe WhatsApp: `/checkin/reamintire` (buton în panou), în `worker/wa-invit.js` (`handleReamintire`, `waReminder`). Lista: confirmați fără check-in,
  fără cei cu „Nu participă” în Apeluri sau `nu_participa` în chestionar. Apăsarea se marchează în `wa_rem_trimis` / `wa_rem_de`.
  Cei 7 care au spus că nu vin și nu primiseră încă emailul au `reamintire_trimisa = 'exclus: nu participă'`.

## Campania „Dar din Dar” și arhivarea evenimentului din 26 noiembrie (27 nov 2026)
- `cozonaci.py` (ULTIMUL înainte de `security.py`; idempotent; căi relative la depozit): generează `/cozonaci` și `/en/cozonaci` pe scheletul paginii Proiecte,
  cu `assets/css/cozonaci.css` și `assets/js/cozonaci.js` (cronometru până la 3 decembrie 2026, ora 00:00, și butonul de pauză al clipului; fără script inline).
  Prețuri: cozonac simplu 75 lei, babka 90 lei. Toate textele (RO/EN) sunt în dicționarul `T` din script.
- Imagini și clip: doar poze și filmări reale din bucătărie (`public/assets/img/cozonaci/`, `public/assets/video/babka.mp4|webm`). Varianta 3D modelată pe calculator a fost respinsă de Iustin (nu arăta realist) și nu se folosește.
- Prima pagină: butonul principal, cardul din hero, cronometrul și primul card din „Descoperă” duc la campanie; cronometrul inline al evenimentului e scos.
- Pagina Eveniment e arhivă („Eveniment încheiat”): rămân descrierea, invitații, programul și partenerii; scoase înscrierea, biletul VIP, cronometrul, întrebările frecvente,
  pachetele și formularul de sponsorizare. Meniul are „Cozonaci” și „Evenimente”. `worker/kb.js` și `llms.txt` sunt actualizate manual.
- Atenție: `toplive.py`, `vip.py`, `signup.py`, `countdown.py`, `parteneri*.py` ar readuce elementele evenimentului dacă lanțul vechi e rulat din nou; după ele se rulează mereu `cozonaci.py`.
- Când se deschid comenzile: se completează în `T` modalitatea de comandă (pasul 2 și secțiunea finală) și se rulează `python3 src/cozonaci.py && python3 src/security.py`.

## Pozele de la Beyond the Initiative (28 nov 2026)
- `galerie.py` (după `cozonaci.py`, înainte de `security.py`; idempotent): galerie pe pagina Eveniment (`#galerie`, înaintea partenerilor) și poza echipei pe prima pagină
  (`#echipa-foto`, imediat după cronometru), RO și EN. Originalele sunt în `src/galerie/`, variantele publicate în `public/assets/img/eveniment/` (webp, netăiate).
- Bara fixă de pe telefon de pe prima pagină duce acum la `/cozonaci` (înainte trimitea la înscrierea la eveniment).
- Poze noi: se adaugă în `src/galerie/`, în lista `PH` și în ordinea din `run()`, apoi `python3 src/galerie.py && python3 src/security.py`.
- După eveniment (28 nov 2026), tot în `galerie.py`: Ciprian Văcaru nu a participat și e scos de pe pagină (card și date structurate); Rareș Zlătaru apare cu „Panelul I și II”;
  „opt invitați” devine „șapte invitați”. Linkul înregistrării Panelului I (`YT1`) apare în program și deasupra galeriei. `spk.py`, `build*.py`, `seo2.py` l-ar readuce pe Văcaru; după ele se rulează `galerie.py`.
- Hero pe prima pagină (28 nov 2026, în `galerie.py`): titlul „Lideri tineri, impact real.” înlocuiește „JCI revine în Brașov.”; text actualizat (organizație cu drepturi depline din noiembrie 2026); titlu mai mic și cu interlinie 1.12, ca diacriticele să nu atingă rândul de sus. Poza echipei: `echipa-jci-brasov` (cadrul fără mâna mișcată).

## Formular de aderare nelistat (4 dec 2026)
- `src/aderare.py` (după `formular.py`; idempotent, fără scripturi inline noi, deci nu cere `security.py`): construiește din `public/inscriere.html`
  pagina `/aderare-k7m2x9qp`, trimisă personal celor care vor să intre în asociație. Nu apare în meniu, sitemap sau llms.txt, are meta robots noindex,
  nu încarcă pixelul Meta, iar `worker/index.js` pune `X-Robots-Tag: noindex` și `Cache-Control: no-cache` pe `/aderare-*`.
- Câmpuri: nume, vârstă, telefon, email, localitate, domeniu, firmă și funcție (opționale), arie de interes, motivație, contribuție și experiență
  (opționale), membrul care a trimis formularul, acordul pentru cotizație și cel pentru date. Trimite la `/api/form` (D1 `formulare` și email).
- Adresa se schimbă din constanta `SLUG`; fișierul vechi din `public/` se șterge de mână.

## Feedback și e-mailul de mulțumire după Beyond the Initiative (5 dec 2026)
- `src/feedback.py` (după formular.py și aderare.py; idempotent, fără scripturi inline): generează `/feedback` (din inscriere.html) și `/feedback-multumim`
  (din multumim.html), plus `assets/css/feedback.css` și `assets/js/feedback.js`. Pagini neindexate, fără pixel, în afara meniului și a sitemap-ului.
- `worker/feedback.js`: `POST /api/feedback` (formularul; doar nota generală e obligatorie) și `POST /api/feedback/nota` (nota 1-5 din e-mail, salvată imediat).
  D1, tabelul `feedback` (creat automat): un rând pe `rid` (cod aleator din pagină, fără legătură cu persoana); `complet`=1 după trimiterea formularului.
  Răspunsurile sunt anonime; cine completează contactul la întrebarea 15 intră și în coada `formulare`, deci ajunge pe e-mail la contact@jci-brasov.com.
- `worker/multumire.js`: e-mailul (`buildMultumire`), cu butoanele 1-5 către `/feedback?n=`, Panelul I pe YouTube, Dar din Dar și formularul Google al
  Corama Clinica Integrativă. Imaginile atașate: `public/assets/img/email/parteneri.png`, `sponsori.png` (Hillden și Digi Hub Marketing), `corama.png` și logoul site-ului.
- Trimiterea: prin scriptul Gmail existent, fără modificări în script. `/api/invitatii/de-trimis` dă mulțumirile când nu mai sunt invitații de trimis și
  `setari.multumire_mod` este `test` (doar adresele din `invit_test`) sau `live` (status confirmat, `prezent_la` completat, adresă reală, nedezabonat).
  Lipsa setării = oprit. Id în coadă: `-(500000000 + id)`; confirmarea scrie `inscrieri.multumire_trimisa`.
  Pentru a retrimite testul: `UPDATE inscrieri SET multumire_trimisa=NULL WHERE email='...'`.
- Pagina `/beyond-multumim` (worker): același e-mail ca pagină web, cu „Bună,” în loc de nume și fără dezabonare, pentru linkul din comunitatea de WhatsApp.
- Dezabonare: `/dezabonare/<cod>` (pagină cu buton, POST) scrie `inscrieri.dezabonat`; mulțumirile îi sar pe cei dezabonați.
- Reamintirea pentru chestionar (8 dec 2026): `worker/reamintire-feedback.js` (`buildFbReminder`, după macheta lui Iustin), în coada `/api/invitatii/de-trimis`
  după mulțumiri. Setarea `fb_reamintire_mod`: `test` (adresele din `invit_test`) sau `live` (cei cu `multumire_trimisa`, nedezabonați).
  Coloana `inscrieri.fb_reamintire`: data trimiterii sau `exclus: ...` (cei care au completat și și-au lăsat numele, echipa). Id în coadă: `-(700000000 + id)`.
- Invitația la Banca Dorințelor (11 dec 2026): `worker/banca-invitatie.js` (`buildBancaInvitatie`, după codul HTML trimis de Iustin), în coada
  `/api/invitatii/de-trimis` după reamintirea de feedback. Setarea `banca_inv_mod`: `test` (adresele din `invit_test`) `live-acord` (înscrișii confirmați
  la Beyond the Initiative cu acord de marketing, adresă reală, nedezabonați, neînscriși deja la Banca Dorințelor) sau `live-toti` (și cei fără acord). Coloana `inscrieri.banca_inv`: data trimiterii. Id în coadă: `-(300000000 + id)`.
  Pagina `/banca-invitatie` (worker): aceeași invitație ca pagină web, fără dezabonare, pentru linkul din comunitatea de WhatsApp.
  Pentru a retrimite testul: `UPDATE inscrieri SET banca_inv=NULL WHERE email='...'`. Test: `src/tests/banca-invitatie.test.mjs`.
- E-mailul „Ultima zi de precomenzi la cozonaci” (16 dec 2026): `worker/cozonaci-email.js` (`buildCozonaciEmail`, după codul HTML trimis de Iustin, plus rândul de dezabonare),
  în coada `/api/invitatii/de-trimis` după invitația la Banca Dorințelor. Setarea `coz_mail_mod`: `test` (adresele din `coz_mail_test`; dacă lipsește, cele din `invit_test`),
  `live-acord` sau `live-toti` (ca la invitația la Banca Dorințelor, fără excluderea celor înscriși acolo). Coloana `inscrieri.coz_mail`: data trimiterii. Id în coadă: `-(100000000 + id)`.
  Pentru a retrimite testul: `UPDATE inscrieri SET coz_mail=NULL WHERE email='...'`. Test: `src/tests/cozonaci-email.test.mjs`.
- Teste: `node --no-warnings src/tests/feedback.test.mjs` și `src/tests/multumire.test.mjs`.

## Banca Dorințelor, 19 decembrie 2026, ora 14:00 (8 dec 2026; anunțată inițial pentru 20 decembrie, ora 16:00)
- Sursa paginii este `src/banca-sursa.html`, macheta trimisă de Iustin, păstrată neschimbată. `banca.py` (idempotent, după `cozonaci.py`) scrie `/banca-dorintelor`
  din machetă, cu strictul necesar pentru site: fonturi locale (Arvo; pentru ă, ș, ț, pe care Arvo nu le are, urmează Roboto Slab), scriptul mutat în
  `assets/js/banca.js` (CSP nu admite script în pagină, deci nu e nevoie de `security.py`), formularul legat la `/api/banca` și elementele donației.
  Pagina are antetul și subsolul din machetă, nu pe cele ale site-ului: fără asistentul „Întreabă-ne”, fără pixel și fără comutatorul de limbă.
  Textele se schimbă în `banca-sursa.html`; adăugirile (donație, bilet) în `page()`.
- `banca.py` leagă pagina și în meniul, subsolul și prima pagină a site-ului (funcția `links`) și o pune în sitemap.
- Bilet: donație de 50 lei de adult, copiii gratuit, pe Revolut (revolut.me/iustinmazarache) sau numerar la intrare. Prețul și linkul stau în două locuri:
  `PRET` în `banca.py` și `PRET_ADULT`/`REVOLUT` în `worker/banca.js`.
- `worker/banca.js`, tabel propriu în D1, `banca_inscrieri`: `/api/banca` salvează înscrierea și duce la `/banca/bilet/<cod>` (cecul familiei: QR, suma, butonul Revolut).
  O adresă deja înscrisă nu vede biletul; i se retrimite pe e-mail. QR-ul duce la `/banca/c/<cod>`: pentru echipa conectată la `/checkin` e fișa de la intrare
  (donație primită în numerar sau pe Revolut, confirmarea intrării, anulări), pentru oricine altcineva duce la bilet. Panoul: `/checkin/banca` (totaluri, căutare, export CSV cu `?csv=1`).
- E-mailul cu biletul pleacă prin scriptul din Gmail: `/api/invitatii/de-trimis` dă, după formulare, rândurile cu `email_trimis` NULL (mod „banca”, id `-(2000000000 + id)`).
  Organizatorii primesc anunțul fiecărei înscrieri prin coada `formulare`.
- Biletul și e-mailul au forma cecului. Desenele (rozeta, semnătura, ștampila) sunt refăcute în `banca.py` după SVG-ul machetei: scriptul scrie `worker/banca-cec.js`
  (pentru bilet), iar `python3 src/banca_img.py` (cere playwright) reface PNG-urile din `public/assets/img/banca/` pentru e-mail, unde Gmail nu afișează SVG.
  Ștampila spune „ÎNSCRIS” până la primirea donației și „DEPUS” după. Numărul cecului: `2026-` plus id-ul înscrierii. `og-banca.jpg` este cecul, pentru distribuirea linkului.
- Locația: `MAPS` (linkul Google trimis de Iustin), în `banca.py` și `worker/banca.js`; buton pe pagină, pe bilet și în e-mail.
- Calendar: `/banca/calendar.ics` și linkul Google Calendar (`GCAL`) din `worker/banca.js`, cu ora de final presupusă 17:00. Imediat după înscriere,
  biletul (`?nou=1`) deschide singur calendarul după 3 secunde (`assets/js/banca-bilet.js`, cu „Nu acum”); un site nu poate scrie în calendar fără atingerea omului.
- Test: `node --no-warnings src/tests/banca.test.mjs`. De actualizat manual: `worker/kb.js` și `llms.txt`.

## Dar din Dar, comenzile de cozonaci (8 dec 2026)
- 13 dec 2026: punctele de preluare din Brașov sunt publicate (Strada N.D. Cocea nr. 5, 7:00 - 16:00; Strada Graurului nr. 11, 18:00 - 21:00, cu linkuri Google Maps) în `T`, `worker/cozonaci.js`, `worker/kb.js` și `llms.txt`.
- Pagina `/cozonaci` (RO/EN) are formular de comandă (`#comanda`): nume, telefon, e-mail opțional, bucăți din fiecare sortiment, punct de preluare, plată, acord.
  Butoanele „Comandă” de la sortimente pun o bucată în formular. Textele sunt în `T`, formularul în `main_html`, logica în `assets/js/cozonaci.js` (fără script inline).
- 17 dec 2026: Iustin a prelungit termenul comenzilor până sâmbătă, 19 decembrie 2026 (înainte: 16 decembrie); livrări până luni, 21 decembrie. Mesajul de WhatsApp aferent: `/checkin/cozonaci-wa` (`worker/wa-mult.js`).
- Date stabilite de Iustin: comenzi până pe 19 decembrie 2026 inclusiv; distribuire din 16 decembrie; 19 decembrie, punct de preluare la Zărnești; punctul din Brașov urmează
  să fie comunicat (când se află, se schimbă `o_b`, `i` și pasul 3 în `T`, plus `L.*.loc.brasov` și `pick_b` în `worker/cozonaci.js`, `worker/kb.js` și `llms.txt`).
- Termenul e în trei locuri: `end` în JS-ul din `cozonaci.py` (cronometrul și închiderea formularului), `TERMEN` în `worker/cozonaci.js` (refuză comenzile după), textele din `T`.
- `worker/cozonaci.js`, tabel propriu în D1, `cozonaci_comenzi` (se creează singur): `/api/cozonaci` salvează comanda și duce la `/cozonaci/comanda/<cod>`
  (ce s-a comandat, totalul, butonul Revolut, preluarea). Prețurile: `PRET`; linkul Revolut: `REVOLUT` (același și în `cozonaci.py`). Organizatorii primesc anunțul prin coada de formulare.
- Panoul echipei: `/checkin/cozonaci` (totaluri pe sortimente și pe puncte de preluare, cine a comandat, plătit pe Revolut sau numerar, predat, anulare, export CSV cu `?csv=1`).
- Test: `node --no-warnings src/tests/cozonaci.test.mjs`. Rulare: `python3 src/cozonaci.py && python3 src/galerie.py && python3 src/banca.py && python3 src/security.py`.

## Notificări push în aplicația /app (9 dec 2026)
- Detalii și tabelul cu destinatari: `src/app/README.md`, secțiunea „Notificări pe telefon”. Pe scurt: Web Push standard (VAPID), fără servicii terțe, cu `worker/push.js`.
- Declanșatoare în site: `worker/index.js` (formularele de înscriere și aderare, după salvare) și `worker/feedback.js` (prima trimitere completă cu contact), ambele prin `ctx.waitUntil`,
  în `try/catch`, fără efect asupra răspunsului. `worker/app.js` trimite la evenimente și voturi noi.
- Service worker-ul `/app/sw.js` are scope `/app/`, fără fetch și fără cache; paginile publice nu îl încarcă și nu pot fi afectate. `_headers` și `security.py` nu s-au schimbat
  (CSP `default-src 'self'` acoperă `worker-src`); `worker/index.js` pune `Cache-Control: no-cache` pe `/app/sw.js`, ca să se actualizeze la fiecare deschidere.
- Cheile VAPID se generează pe server la prima folosire (`setari`: `app_vapid_pub`, `app_vapid_jwk`). Nu se pun în depozit.
- Bara de comenzi (9 dec 2026): pe `/cozonaci` și `/en/cozonaci`, sub prețuri, „N din 200 de cozonaci comandați”. Scriptul paginii citește `/api/cozonaci/stats`
  la încărcare și apoi la 30 de secunde. Numărul este suma bucăților din comenzile de pe site (fără cele anulate) plus cele comandate în afara site-ului,
  pe care echipa le trece în `/checkin/cozonaci` (setari, cheia `cozonaci_offline`). Ținta: `TINTA` în `worker/cozonaci.js`.

## Securitate, runda din 9 decembrie 2026

- `worker/index.js`, funcția `harden`: orice răspuns al Worker-ului primește antetele de bază (HSTS, nosniff,
  X-Frame-Options, Referrer-Policy) dacă nu le are; paginile HTML fără politică proprie primesc o politică strictă;
  `/app` primește o politică fără niciun domeniu extern (nici cele ale pixelului). Test: `src/tests/antete.test.mjs`.
- `worker/checkin.js`: cererile marcate de browser ca venite de pe alt site (`Sec-Fetch-Site: cross-site`) sunt respinse;
  originea `localhost` nu mai este acceptată; cel mult 60 de încercări de PIN pe oră pe tot site-ul.
- Testele `apeluri`, `blitz` și `formulare` din `src/tests` picau și înainte de această rundă (țin de evenimentul arhivat).
