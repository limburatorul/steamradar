# Istoric versiuni

Formatul urmează [Keep a Changelog](https://keepachangelog.com/ro/1.1.0/),
versionarea e [SemVer](https://semver.org/lang/ro/).

## [0.9.6] — 2026-12-26

### Schimbat

- **După o actualizare, SteamRadar revine cum era:** cu fereastra dacă era deschisă, sau doar lângă ceas dacă nu era.
- `--hidden` pornește aplicația doar în tray și fără „Start minimized”, iar primul clic pe iconiță deschide acum fereastra după o astfel de pornire.

## [0.9.5] — 2026-12-24

### Schimbat

- **Actualizarea se descarcă singură** și așteaptă într-o bară mică jos în lateral („Install and restart” sau „Later”), cu „Install version” în tray. Actualizarea nu mai apare niciodată într-o fereastră peste ce lucrezi.
- **Notificările au înfățișarea aplicației** în locul celor de la Windows, se pot trage de titlu și așteaptă cât rulează un joc pe tot ecranul. Întrebarea de la ștergerea istoricului e tot a aplicației.
- După o actualizare, aplicația repornește cu drepturile obișnuite, prin Explorer.
- **Toate fișierele instalate sunt semnate digital**, nu doar aplicația și instalerul.

## [0.9.4] — 2026-12-23

### Schimbat

- **SteamRadar e semnat digital.** Windows arată acum numele dezvoltatorului, Bogdan Tucu, în loc de „Unknown publisher”. Mesajul albastru „Windows protected your PC” mai poate apărea o vreme, până când certificatul, care e nou, câștigă încredere: alege **More info**, apoi **Run anyway**.

## [0.9.3] — 2026-11-03

### Schimbat

- **Buy me a pizza** s-a mutat din Settings în bara laterală, chiar sub Scan now, ca să fie la vedere pe orice pagină. E roșu acum și pulsează ușor la fiecare 10 secunde; rămâne opțional.

## [0.9.2] — 2026-11-01

### Adăugat

- **Buy me a pizza** în Settings: opțional, merge spre semnarea codului și o pagină pe Steam.

## [0.9.1] — 2026-10-25

### Schimbat

- **Icon nou**, mai luminos și mai ușor de găsit în taskbar: în exe, în
  fereastră, în tray și sus în bara laterală, în locul semnului ◎.
- **What's new arată o imagine pentru fiecare versiune**, deasupra notelor ei.

## [0.9.0] — 2026-10-23

### Schimbat

- **Se instalează pentru toți utilizatorii PC-ului**, în
  `C:\Program Files\ProtagonistLabs\SteamRadar`, lângă celelalte aplicații
  Protagonist Labs. Windows cere permisiunea la instalare și la fiecare
  actualizare.
- **Datele se mută singure** din `%APPDATA%\steamradar` în
  `%APPDATA%\ProtagonistLabs\SteamRadar`, o singură dată, prin redenumire:
  instalatorul o face, iar aplicația o face la pornire dacă n-a apucat.
  Un folder nou care are deja date nu e amestecat; un fișier blocat lasă
  mutarea pentru pornirea următoare. Nimic nu se copiază pe jumătate.
- Copia veche per-utilizator (`%LOCALAPPDATA%\Programs\SteamRadar`) și
  scurtăturile ei se șterg; scurtăturile noi sunt în Start Menu pentru toți.
  Copia instalată nu-și mai scrie singură scurtătura din Start Menu (ar fi
  apărut de două ori); portabilul o scrie în continuare.
- Actualizarea pornește instalatorul prin fereastra de permisiune a Windows;
  dacă e refuzată, SteamRadar merge mai departe și spune „Update not installed”.
- Cartea din `ProtagonistLabs\apps\steamradar.json` are câmpul `data`.

### Adăugat

- **What's new**: toate versiunile, pe luni, în aplicație (merge și offline).
  Se deschide o dată după o actualizare și oricând din meniul din tray sau din
  Settings → Updates.

## [0.8.0] — 2026-10-20

### Adăugat

- Listele de oferte (Radar, pragurile Steam și GOG, Top discounts, Alert history)
  marchează discret „In your Shelf” jocurile Steam pe care le ai deja în Shelf
  (același appid). Nu le ascund; până acum eticheta era doar în lista de urmărire.

### Schimbat

- Jocurile din Shelf contează doar când Shelf e instalat: cartea lui din
  `ProtagonistLabs\apps\shelf.json` există și exe-ul ei e pe disc. Un
  `shelf.games.json` rămas de la un Shelf dezinstalat nu mai oprește alerte.
- `shelf.games.json` e citit cu bănuială: BOM tolerat, `schema` diferită de 1,
  `updated` lipsă, invalid sau în viitor cu mai mult de o zi, fișier peste
  16 MB, tipuri greșite pe jocuri, nume peste 500 de caractere = ignorate.
  Vechimea fișierului nu contează: Shelf îl rescrie doar la pornire și când
  biblioteca se schimbă, iar un joc deținut rămâne deținut.
- `steamradar.watch.json` se rescrie și la fiecare 12 ore cât rulează aplicația,
  chiar fără schimbări (Shelf 3.65 ignoră fișierul după 48 h), iar `appid` e scris
  doar ca număr întreg pozitiv.

### Securitate

- O cale de exe dintr-o carte de aplicație care nu e locală (UNC `\\server\...`,
  `\\?\`, `\\.\`) e refuzată înainte de orice acces la disc, ca „Works with”
  să nu facă Windows să contacteze un server din rețea.

## [0.7.3] — 2026-10-18

### Schimbat

- Executabilele spun ale cui sunt: compania e Protagonist Labs (era „tucu”),
  descrierea e „SteamRadar” (era o frază lungă în română, fără diacritice),
  iar copyright-ul e „Copyright © 2026 Protagonist Labs”. Portabilul 0.7.2 era
  semnalat de 2 din 67 de antivirusuri pe VirusTotal (McAfee, Trapmine), ambele
  euristici; aplicația face exact ce făcea.
- Pachetul nu mai conține `elevate.exe`, ajutorul de ridicare al lui
  electron-builder: SteamRadar nu l-a folosit niciodată (se instalează per
  utilizator și se actualizează cu propriul updater).

## [0.7.2] — 2026-10-17

### Schimbat

- Meniul din tray are ordinea comună aplicațiilor Protagonist Labs: întâi
  acțiunile (Open SteamRadar, Scan everything now, Check free games only),
  apoi numărătorile, apoi Quit. Meniul urmează tema Windows (închis sau
  deschis), iar rândul de sub mouse își păstrează culoarea textului.

## [0.7.1] — 2026-10-16

### Schimbat

- Verificarea de actualizări rulează acum la fiecare oră (înainte la 45 de
  minute), plus una la câteva secunde după pornire. Cine avea vechiul implicit
  de 45 de minute trece singur pe 60.
- „Check for updates” din Settings spune, când verificarea eșuează (fără
  conexiune, GitHub ocupat), „Couldn't check for updates — no connection or
  GitHub is busy. Try again later.”, nu eroarea brută.

### Securitate

- Actualizarea descarcă doar versiunea găsită de verificarea făcută chiar de
  aplicație (adresa și suma SHA-256 rămân în procesul principal), nu ce îi
  trimite fereastra.
- O versiune fără sumă SHA-256 publicată nu mai e oferită, iar un fișier fără
  sumă e refuzat, nu acceptat doar pe mărime.

## [0.7.0] — 2026-10-15

### Adăugat

- **Merge împreună cu Shelf.** Dacă ai Shelf, un joc pe care îl ai deja în
  bibliotecă (același appid Steam, altfel același nume) nu mai trimite
  notificări, nici din praguri, nici din lista de urmărire, iar în lista de
  urmărire apare „In your Shelf”. Intrările rămân în istoric.
- Lista de urmărire, cu prețul de acum, e pusă la dispoziția Shelf, ca să-ți
  arate acolo jocurile urmărite care sunt la reducere.
- **Works with** în Settings: ce adaugă Shelf la SteamRadar și, dacă lipsește,
  unde îl găsești.

## [0.6.0] — 2026-10-04

### Adăugat

- **Instalator** (`SteamRadar-0.6.0-setup.exe`): instalare per-utilizator, fără
  drepturi de administrator, cu scurtături în Start Menu și pe desktop.
- **Auto-actualizare prin instalator**, după modelul din File Labs și Shelf:
  descarcă instalatorul, îi verifică mărimea și suma SHA-256 publicată de GitHub,
  închide aplicația, rulează instalatorul silențios peste cea instalată și o
  pornește la loc (~10 s). Verificarea rulează acum și pe copia instalată, nu doar
  pe cea portabilă.

### Schimbat

- Varianta portabilă rămâne în release, dar la prima actualizare i se oferă
  instalatorul (vizibil, o singură dată); datele din `SteamRadar-Date/` se copiază
  în `%APPDATA%\steamradar`, deci istoricul și setările se păstrează.

## [0.5.0] — 2026-10-04

### Adăugat

- **Filtre noi în listele de oferte**: scor minim al recenziilor (70/80/90%),
  număr minim de recenzii, preț maxim (1/2/3 în moneda ta), platformă (Windows,
  macOS, Linux) și „games only” care scoate DLC-urile, pachetele și bundle-urile.
  Se combină între ele și se resetează când schimbi secțiunea.
- **Teste automate** (`npm test`, fără dependențe noi) pentru pragurile de preț,
  diff-ul care produce alerte, filtrele și ferestrele Epic — exact locurile unde
  s-au stricat lucruri până acum.
- **Capturi reale în README**, generate de `npm run screenshots` din datele tale.
- **Release automat**: împingerea unui tag `vX.Y.Z` construiește exe-ul pe GitHub
  Actions și publică release-ul cu notele din acest fișier; fiecare push rulează
  verificarea tipurilor și testele.

### Schimbat

- `tierOf` și `diff` s-au mutat din `scanner.ts` în `diff.ts` iar logica ofertelor Epic în
  `shared/epic.ts`, ca să poată fi testate fără Electron. Comportament neschimbat.

## [0.4.3] — 2026-09-27

### Schimbat

- **Linkurile Website și More apps din Settings spun site-ului că vin din
  SteamRadar**, ca vizitele să poată fi numărate pe surse.

## [0.4.2] — 2026-09-26

### Adăugat

- **Send feedback și Website în Settings → Updates.** „Send feedback” deschide
  un mail către feedback@protagonistlabs.app, „Website” pagina SteamRadar, iar
  „More apps from Protagonist Labs” celelalte aplicații.

## [0.4.1] — 2026-09-14

### Adăugat

- **Jocurile pentru adulți sunt ascunse implicit.** Cele mai ieftine liste Steam
  începeau cu ele — zeci de „puzzle-uri hentai” la 0,49 €. Filtrul folosește
  marcajul Adult Only pe care Steam îl pune el însuși pe joc (descriptorul de
  conținut 4), nu un cuvânt din titlu, iar interogarea îl aducea deja: nu costă
  nicio cerere în plus. Jocurile marcate dispar din liste, din cifrele de pe
  Radar și din alerte; cele puse de mână în lista de urmărire rămân. Se pot
  arăta din Settings → Thresholds → „Show adult games”.
- Marcajul se citește la prima scanare completă după actualizare (cel mult o
  oră, sau imediat cu Scan now). GOG nu dă informația, deci filtrul e doar pentru
  Steam.

### Reparat

- **Cartelele Epic nu mai arată ca gratuite jocuri a căror ofertă a expirat.**
  Starea „gratis acum” și ferestrele se scriau la scanare și se afișau ca atare,
  deci după ce trecea data de sfârșit cartela rămânea „Claim on Epic” până la
  următoarea scanare reușită. Acum se evaluează față de ceasul de acum: ofertele
  expirate dispar, iar una anunțată devine „gratis” exact la ora de început.
  Același lucru pentru cifrele din bara laterală, de pe Radar și din tooltip-ul
  din tray.
- Textul „Free for another a moment” (ultima jumătate de oră) e acum „Free for
  another moment”.

## [0.4.0] — 2026-08-23

### Adăugat

- **Trei secțiuni în loc de una: Steam, Epic și GOG**, comutate din bara
  laterală. Radar-ul le arată pe toate trei deodată; paginile de praguri sunt
  ale magazinului ales.
- **Jocurile gratuite de pe Epic**, cu poză, nume și fereastra exactă în care pot
  fi luate — și cele revendicabile acum, și cele anunțate pentru săptămânile
  următoare. Trei anunțuri separate, fiecare pornit sau oprit din Settings: a
  devenit revendicabil, s-a anunțat ce urmează, mai e o zi până expiră.
- **Reducerile de pe GOG**, în același catalog cu cele de pe Steam: aceleași
  praguri, același istoric de preț, aceeași listă de urmărire. Plus verificarea
  giveaway-ului lor la fiecare scanare rapidă.

### Schimbat

- Notificările de prag spun acum din ce magazin vine jocul.
- Butonul din dreapta rândului deschide clientul Steam doar pentru jocurile de pe
  Steam; pentru GOG și Epic deschide pagina din magazin.
- Bara de progres numără cererile din toată scanarea, nu doar pe cele de la
  Steam. O măturare completă înseamnă acum ~53 de cereri, în jur de un minut.

### Note despre surse

- **Reducerile Epic nu se pot citi.** GraphQL-ul magazinului răspunde 403 cu
  provocare Cloudflare și pe POST, și pe GET. Doar hostul static cu jocurile
  gratuite e liber, iar ocolirea provocării ar fi evitare de detecție de boți.
- **GOG ignoră `countryCode` când alege moneda** — fără `currencyCode` explicit,
  RO primește prețuri în USD, iar amestecate cu cele în EUR de la Steam ar strica
  pragurile. Moneda se deduce din țară, iar `npm run probe` verifică potrivirea.
- O măturare GOG întreruptă la mijloc nu se salvează parțial: se păstrează
  fotografia precedentă. Un catalog GOG incomplet ar face scanarea următoare să
  creadă că tot ce lipsește tocmai a intrat la reducere.

## [0.3.0] — 2026-08-17

### Adăugat

- **Istoric de preț per joc, salvat local**, cu grafic în fereastra jocului
  (clic pe nume, pe capsulă sau pe butonul ▤). Graficul e desenat în **trepte**,
  nu cu linii oblice: un preț nu urcă lin de la 20 la 40 într-o săptămână, stă la
  20 până în clipa în care sare. Arată prețul de listă cu linie întreruptă,
  minimul văzut vreodată și fiecare schimbare.
  - Se ține doar pentru jocurile care au ajuns măcar o dată într-un prag sau
    sunt urmărite. Pentru toate cele ~5900 de oferte ar însemna sute de mii de
    puncte pe zi la jocuri la care nu se uită nimeni.
  - Punctele se scriu doar când prețul chiar se schimbă. Un joc care iese din
    reducere primește un punct la prețul de listă, altfel graficul ar arăta
    reducerea ca și cum ar ține la nesfârșit.
- **Tema vizuală din Game Browser**, portată întreagă: paleta, cele trei stiluri
  de sticlă (glass / acrylic / frosted) cu aceeași rețetă de patru variabile,
  granulația fină pe suprafețele mari, barele de derulare și fundalul rotativ —
  construit aici din capsulele celor mai bine cotate oferte, ca sticla să aibă ce
  estompa.
- **Verificare periodică de versiune**, la 45 de minute implicit, configurabilă.
  Aplicația stă zile în tray, deci o verificare doar la pornire ar însemna să
  afli de o versiune nouă abia la următoarea repornire a calculatorului.

### Schimbat

- Butonul **Steam** din listă deschide jocul în **clientul Steam**
  (`steam://store/<appid>`), nu pagina din browser. Pentru pachete și bundle-uri,
  care n-au appid, cade pe pagina web. Comportamentul se poate inversa din
  Settings, iar fereastra jocului are oricum ambele butoane.

## [0.2.0] — 2026-08-17

### Adăugat

- **Auto-actualizare** pentru varianta portabilă, după tiparul din Game Browser:
  verificare la pornire (tăcută dacă nu e nimic nou) și buton în Settings,
  descărcarea `.exe`-ului nou în `PORTABLE_EXECUTABLE_DIR`, verificarea mărimii
  față de ce anunță GitHub, pornire detașată și ștergerea versiunilor vechi la
  următoarea pornire, cu reîncercări la 5 și 20 de secunde.
- **Notificările apar sub numele aplicației**, nu „electron.app.Electron".
  Windows ia numele din scurtătura de Start Menu a cărei AppUserModelID se
  potrivește cu cea declarată de proces, deci aplicația își scrie singură
  scurtătura la prima pornire. Settings arată dacă a reușit.

### Schimbat

- Interfața, notificările și meniul din tray sunt în engleză.

## [0.1.0] — 2026-08-17

Prima versiune.

### Adăugat

- Scanarea tuturor jocurilor la reducere de pe Steam prin
  `IStoreQueryService/Query`, câte 500 pe cerere: ~5900 de jocuri în 12 cereri și
  30 de secunde.
- Verificare separată a jocurilor devenite gratis, printr-o singură cerere la
  căutarea veche (`maxprice=free&specials=1`), rulată mult mai des.
- Trei praguri de alertă — gratis, sub 5 și sub 10 — cu praguri configurabile.
  Alerta se dă doar când un joc coboară într-un prag mai bun decât cel în care
  era, deci nu se repetă cât timp stă la reducere.
- Notificări Windows, grupate implicit (o notificare pe prag) sau individuale.
  Jocurile devenite gratis primesc notificare proprie în ambele moduri.
- Listă de urmărire care alertează la orice scădere de preț, nu doar la trecerea
  unui prag, cu preț țintă opțional per joc.
- Interfață cu radar, listele celor trei praguri, top reduceri, istoric de alerte
  și setări; filtre după reducere, scor recenzii și nume.
- Rulare în tray, cu pornire la boot și pornire minimizată, opționale.
- `npm run probe` pentru verificarea surselor pe viu și `scripts/scan-once.mjs`
  pentru o scanare fără interfață.

### Măsurat, nu presupus

- Endpointul vechi de căutare limitează la ~20 de cereri, cu completare de
  ~0,4/s; peste asta răspunde 429 și își revine în 15–30 de secunde. Ambele surse
  trec prin același mecanism de reîncercare.
- Fără `sort` explicit, interogarea nouă nu e repetabilă: două cereri identice
  n-au niciun element comun, iar paginarea pierdea 1112 jocuri din 5858.
  `sort: 1` (alfabetic) aduce exact câte declară `total_matching_records`.
- `sort_by=Discount_DESC` la căutarea veche e acceptat, dar ignorat — magazinul
  nu mai are sortare după reducere. Topul reducerilor se calculează local.
- `min_discount_percent: 100` nu filtrează jocurile gratis, ci întoarce tot
  magazinul (240.000 de rezultate); de aceea pragul „gratis" rămâne pe căutarea
  veche.
