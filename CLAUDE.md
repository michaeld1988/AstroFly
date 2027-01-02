# AstroFly – Projektwissen für Claude

## Was ist AstroFly?

AstroFly ist eine kostenlose Browser-App von Michael Döhler (GitHub:
michaeld1988, Instagram: @astrofly_app), die aus einem **Starless-Bild** und
einer **Sternmaske** (z. B. aus StarNet++/StarXTerminator) einen animierten
**3D-Kameraflug** durch Astrofotos erzeugt. Reines HTML/CSS/JS + WebGL2,
kein Build-Schritt, alles läuft lokal im Browser.

- **Live:** https://michaeld1988.github.io/AstroFly/
- **Beta:** https://michaeld1988.github.io/AstroFly/beta/ (Ordner `beta/` im Repo)
- Claude ist der alleinige Entwickler; Michael testet, gibt Feedback und
  entscheidet über Releases.

## Kern-Features (Stand: 28. Dezember 2026, live v2026-12-28-1)

**Neu mit v2026-12-23-1 (Beta b1/b2 = Alpha a14/a15 komplett live):**
Wolken-Objekte (Tiefen-Engine v3), Look-Regler in Lightroom-Gruppen mit
Temperatur/Toenung/Split-Tone/Halation/anamorphen Flares, Titelkarte,
Kamera-Traegheit und Schnitte im Flugplan, PWA (Manifest + Service Worker,
offline nutzbar), Export-Farbwandlung BT.709, Sterntrennung aus einem Bild.
Seitdem sind Root, `beta/` und `alpha/` in `app.js`, `objectinfo.js` und
`style.css` byteidentisch. Live gestellt mit
`python3 tools/beta-to-live.py <marke>` (kopiert `beta/` ins Root, stellt
Service Worker und Manifest auf den Live-Kanal um, bricht bei jeder nicht
passenden Ersetzung ab). Der Service Worker im Root ist dem Pfad nach auch
fuer `beta/` und `alpha/` zustaendig und laesst beide ausdruecklich in Ruhe
(`/\/(beta|alpha)\//` in `sw.js`); `beta/design/` wandert nicht nach live.

**Stand 7. Oktober 2026 (live v2026-10-07-1):**

**Neu mit v2026-10-07-1 (Beta v-58 bis v-94 komplett live):** Galaxien-Rotation
v2 (Auto-Erkennung mehrerer Galaxien, starre Drehung in der geneigten
Scheibenebene, Bulge-Schutz, 3D-Scheibe, Scheibensterne, Kern-Glühen,
Orbit-Flug, Spiegeln nimmt Galaxien/Zoomziel/Wegpunkte mit), saubere echte
Sternabbilder (Watershed-Segmentierung), Beugungsspikes + Airy-Kern,
Volumetrischer Nebel, KI-Tiefenkarte, Kino-Presets (u. a. Kubrick, Reveal,
Vertigo, Crane, Spiral, Arc, Schrägflug links/rechts mit Zoomfahrt),
Rückwärtsflug, Dolly, Filmic/HDR-Bloom/Korn/Dithering, Supersampling-Export,
Gaia-Abfrage über VizieR-ASU in parallelen Kacheln (~1°, max. 48) mit
GAVO-Heidelberg als Ausweichserver je Kachel (seit v2026-10-23-1).
Beta v-95: Begleitgalaxien (z. B. M32/M110 bei M31) werden automatisch
erkannt (`galFindSatellites`) und bleiben stehen, die Scheibe dreht darunter
weiter (Schalter `ctlGalSat`); Galaxien-Texturen werden vor dem Binden neu
aufgebaut (vorher konnte ein Bild im Export dunkel werden).


- 3D-Parallaxe aus automatischer Tiefenkarte; Zoom- und Lateral-Flugmodus,
  Loop-Modus, Zoomziel per Klick (tiefenbewusst)
- Sterne als GPU-Partikel mit eigener Tiefe (bis 25 000 Gaia-Matches),
  Funkeln, Sterngenerator, Geschwindigkeits-Streifen bei Bewegungsunschärfe;
  Sterne werden auf separater Ebene gerendert – Clarity/Structure/Sharpen
  wirken nur auf den Nebel; Sternfarb-Boost bis 300 %; „Sterne verankern"-
  Regler (Sci-Tab) fixiert Gaia-Sterne im Nebel
- **Nebelfarben (Look-Tab):** Hα/OIII/SII getrennt bearbeiten – je Band
  Erkennungs-Farbton, Erkennungs-Bereich (°), Sättigung, Farbton-Shift,
  dazu globaler Feather und eine einblendbare Erkennungsmaske; Shader mit
  flachem Kern + Kosinus-Auslauf und Monotonie-Clamp (artefaktfrei)
- Easy-Modus (8 Presets + eigene Preset-Karten + Effektstärkeregler) /
  Pro-Modus mit **sechs Gruppen in einer senkrechten Leiste** (`#proRail`:
  Projekte · Bild · Kamera · Look · Daten · Export) und Untergruppen
  (`#subTabs`), z. B. Kamera → Flug/Flugplan/Galaxie. Steuerung über
  `TAB_GROUPS`, `gotoTab(tab)`, `state.activeGroup`/`state.activeTab`
- **Projekte** (eigene Gruppe): Komplett-Speicherung in IndexedDB inklusive
  Bildern, WCS, Gaia-Daten und Flugplan – im Gegensatz zu eigenen Presets,
  die davon nichts speichern
- **Flugplan** mit Zeitachse unter der Vorschau (`#timeline`, Wegpunkte als
  Rauten, Etappendauer per Ziehen), Miniaturbild je Wegpunkt,
  Wegpunkt-Bearbeitung direkt im Bild mit Übernehmen-Knopf (`#wpApply`),
  zoom-kompensierte Wegführung (Schwenk mit gleichzeitigem Zoom läuft auf
  dem Schirm gleichmäßig)
- **Bedienkomfort:** Undo/Redo für alle Einstellungen (Strg+Z / Strg+Umschalt+Z,
  Verlauf mit 60 Schritten), Shift hält beim Ziehen jeden Regler auf ein
  Zehntel der Schrittweite, Reglerwerte antippen und eintippen,
  Abweichungspunkte plus Gruppen-Reset, Statusband über der Vorschau
  (`STATUS_CHIPS`) mit Sprung zur zuständigen Einstellung, feste
  Render-Fußleiste im Panel, mobil als hochziehbares Bedienblatt,
  geführter Einstieg beim ersten Start (`TOUR_STEPS`, 5 Schritte)
- **Stil-Code:** Einstellungen als kurzer Textblock kopieren und einfügen
  (`buildStyleCode`/`parseStyleCode`/`applyStyleCode`) – so tauscht Michael
  fertige Looks aus, ohne Screenshots zu vergleichen
- **Eigene Presets:** benennbar, Gruppen wählbar (Kamera/Sterne/Look/Format),
  localStorage `astrofly-user-presets`; speichert NIE Gaia-Daten, FITS-Header
  oder Bilddaten (explizite Vorgabe von Michael)
- **Wissenschaft:** Plate-Solve (FITS/WCS, Auto-Übernahme aus FITS-Headern),
  Gaia-DR3-Abgleich (echte Sternentfernungen/-farben, Eigenbewegungs-
  Zeitraffer, wissenschaftlicher Modus; Katalog-Cache übersteht Masken-
  Neuaufbau, inaktive Regler ausgegraut), SIMBAD-Objekterkennung mit
  Infokarte + Feld-Beschriftungen (6 wählbare Stile) inkl. Sharpless und
  markanter Einzelsterne (WR-Sterne u. a.) mit Gaia-Astrophysik (Teff,
  Entfernung, Radius/Masse relativ zur Sonne, Alter), Labels folgen dem
  jeweiligen Layer (Nebel-Labels dem Starless-Bild, Stern-Labels den
  Stern-Partikeln), Spiegeln H/V (wahlweise nur Starless), kuratierte
  Regionen (z. B. Cygnusbogen), Galaxienrotation (±10°/s in 0,1°-Schritten),
  Nebel-Okklusion
- **QoL:** Doppelklick setzt jeden Slider auf Standard zurück (wie
  Lightroom), Zoom ohne seitlichen Drift bei verschobenem Ausschnitt,
  JPEG-Warnhinweis bei der Bildauswahl; Klick in die Vorschau setzt den
  Fokuspunkt bzw. das Galaxie-Zentrum und zeigt dort einen Linien-Marker
  (`#i-mtarget` blau, `#i-mspin` violett), Doppelklick setzt das Ziel
  zurück in die Bildmitte
- Export: MP4 (WebCodecs) bis 4K, alle gängigen Seitenverhältnisse,
  9:16 mit Social-Media-Schutzzone für Overlays

## Arbeitsweise mit Michael (wichtig!)

1. **Sprache:** Mit Michael immer Deutsch; Instagram-Captions auf Englisch
   mit **maximal 5 Hashtags**.
2. **Todo-Regel:** Schreibt Michael Todos, nur sammeln/bestätigen – erst
   umsetzen, wenn er das Startsignal gibt („Leg los" o. ä.).
3. **Alpha → Beta → Live:** Neue Funktionen zuerst in `alpha/` (privater
   Teststand nur für Michael, nirgends verlinkt, `noindex`; Alpha-PRs sofort
   mergen), auf Michaels „rüber in die Beta“ nach `beta/` (für seine Tester),
   live erst nach seiner Freigabe (dann `python3 tools/beta-to-live.py
   <marke>`). Kleine, eindeutige **Bugfixes dürfen direkt live** (Michaels
   Ansage) – dann in allen drei Kanälen zugleich, damit sie gleich bleiben.
4. **Deploys:** GitHub Pages serviert `main` (Root = live, `beta/` = Beta,
   `alpha/` = Alpha). Der Deploy-Workflow stempelt das Cache-Busting
   automatisch (`tools/stamp-version.sh`: `?v=<datum>-<sha>` je Kanal aus
   dem letzten Commit des Kanals, `VERSION` im Service Worker ebenso) –
   die ausgelieferte `index.html` weicht darin vom Repo ab; JS/CSS sind
   byteidentisch. Manuelles Hochzählen im Repo bleibt erlaubt.
   Nach jedem Merge auf main das Deployment per curl verifizieren.
   `index.html` referenziert JS/CSS mit `?v=<Datum>` – bei jedem Release
   die Version hochzählen (Cache-Busting).
5. **Tests:** `node tests/run.js` (Playwright, echtes Chromium) prüft alle
   drei Kanäle: Seite lädt, Demo erkannt, jeder Flug-Preset rendert, Gaia
   gegen den echten Server, Offline-Export liefert eine Datei. Läuft als
   GitHub Action „Smoke tests“ auf jedem PR und Push auf `main`
   (`.github/workflows/smoke-tests.yml`); lokal mit
   `PW_CHROMIUM=<pfad> CHANNELS=alpha node tests/run.js`.
   Ad-hoc-Tests weiterhin als Playwright-Skripte (Chromium mit SwiftShader) gegen
   einen lokalen `python3 -m http.server`. Achtung: Der Server serviert die
   Arbeitskopie – vor Testläufen Branch prüfen. Jeder Test muss vorab
   `localStorage.setItem("astrofly-tour-seen", "1")` setzen, sonst legt sich
   der geführte Einstieg über die Bedienelemente. Für SIMBAD-Änderungen
   zusätzlich live gegen den echten TAP-Server testen (Mocks reichen nicht).
   Neue Katalogserver immer per `fetch` im echten Browser prüfen, nicht nur
   mit curl: CORS entscheidet erst der Browser.
6. **Monitoring:** ein täglicher Check-in um 07:00 UTC berichtet neue Issues
   und offene PRs. An Issues nichts fixen oder kommentieren, nur berichten –
   außer Michael bittet darum.

## Code-Landkarte

- `app.js` – Rendering (WebGL2-Shader), Kamera (`camAt`), Overlay
  (`drawOverlayTo`: Infokarte + Labels), FITS/WCS-Parser, UI-Verdrahtung
- `objectinfo.js` – SIMBAD-Abfrage, kuratierte Fakten (`OBJECT_FACTS`),
  Regionen (`OBJECT_REGIONS`), Größen-Fallbacks (`OBJ_ARCMIN`)
- `i18n.js` – alle UI-Texte EN/DE (`data-i18n`-Attribute)
- `index.html` / `style.css` – Gruppenleiste `#proRail` + Untergruppen
  `#subTabs`, Bühne mit `#stageInner` (Vorschau, Transport, Steuerkreuz),
  Statusband `#stageChips`, Zeitachse `#timeline`, Fußleiste `#panelFoot`,
  Symbolsammlung als SVG-Sprite (`#i-*`), Instrumenten-Look (monochrom,
  Akzent #8fb0ff, zweiter Akzent #b07aff)
- `beta/` – vollständige Kopie der App für den Beta-Kanal. Stand b1
  (21.11.2026) = Alpha a14. Übertragen wird mit
  `python3 tools/alpha-to-beta.py <marke>`: kopiert `alpha/` und stellt die
  kanal-eigenen Stellen um (Titel und Name ohne „Alpha", kein
  Alpha-Abzeichen, kein `noindex`, Cache-Namen im Service Worker,
  Manifest). `app.js`, `objectinfo.js`, `style.css` sind danach
  byteidentisch mit der Alpha. Kommt eine neue kanal-eigene Stelle dazu,
  gehört sie in das Skript (es bricht ab, wenn eine Ersetzung nicht passt)
- `alpha/` – privater Teststand (Kopie der Beta plus Alpha-Features):
  PWA (`manifest.webmanifest`, `sw.js`, `icons/`), Untertab Look →
  Bearbeiten (seit a14, `data-tab="look"`, ersetzt „Effects" und „Film")
  mit den Klappgruppen des Lightroom-Bearbeiten-Panels in dessen
  Reihenfolge: Licht, Farbe, Effekte, Details, Optik, dazu am Ende „Nebel &
  Sternlicht" für alles ohne Lightroom-Entsprechung. Neue Look-Regler dort
  einsortieren, wo Lightroom sie hätte. Klappzustände merkt
  `localStorage["astrofly-panels"]`. Temperatur und Tönung: `wbGains`,
  wirkt vor der Filmkurve. Kamera-Trägheit
  (`scenarioSmoothTable`), Ease „cine“/„settle“, Presets Dreiakter/Contact/
  Gravity/Tree of Life (`plan:`-Funktionen), Titelkarte, Diagnosebericht.
  Technik: `bgFS` schreibt die Tiefe in den Alphakanal der Szene (`dScr`),
  `compFS` nutzt sie für den Dunst.
  **Anamorphe Flares (seit a12)** sind ein Bild-Effekt statt eines Strichs
  im Stern-Sprite: eine Quell-Ebene auf grobem Raster, dann eine
  Oktavkette, die nur waagerecht halbiert und weichzeichnet (`flareBlurFS`,
  `flareAddFS`); `compFS` addiert das Ergebnis vor der Filmkurve. Quelle
  bei Stern-Partikeln: `starProg` zeichnet mit `uFlareSrc` weiche Punkte,
  gewichtet nach Helligkeitsrang (`aBright`). Quelle im Kino-Modus
  (Sternmaske als Bild): `flareDownFS` mittelt die Sternebene,
  `flareBrightFS` setzt die Schwelle auf den geglätteten Wert. Stellwerte
  in `FLARE`. Alle Maße hängen an `sqrt(w*h)/1440`, damit Vorschau und
  Export denselben Streifen zeigen (gemessen 540p bis 4K). Lehren: (1)
  Eine Schwelle auf Pixelwerte ist auflösungsabhängig, weil kleine Sterne
  in 4K voll aufgelöst sind und in der Vorschau nicht. (2) Eine Schwelle
  auf das gerenderte Sternbild hängt am Sternmodus: prozedurale Sterne
  sind viel heller als Foto-Abbilder und zogen breite, ausgebrannte
  Balken. Der Helligkeitsrang ist davon unabhängig. Entfernt in a12, weil
  ungenutzt: Korngröße, Kornfarbe, Bildstand, Flimmern, Verschluss,
  Schärfentiefe mit Fokusfahrt und Bokeh. Alte Projekte, Presets und
  Stil-Codes laden weiter, ihre Werte für diese Regler werden übergangen.
  **Wolken-Objekte (Tiefen-Engine v3, seit a8, ersetzt die Schichten-Tiefe):**
  `buildObjSeg` zerlegt das Starless in Klumpen/Inseln (Wasserscheiden der
  geglätteten Helligkeit, Inseln = alles über dem Himmel Zusammenhängende)
  und spannt eine Membran durch die Nähte; `objFindDust` findet Dunkelwolken
  (in ≥ 3 von 4 Richtungen von Hellem eingefasst) samt gespiegelter Füllung;
  `buildObjField` baut das Tiefenfeld (Klumpen-Tiefen, inhaltsabhängige
  Steilheitsgrenze `objEnvelope`, Staub-Abstand an den Flug gebunden).
  Gerendert wird als verschobenes Gitter (`objVS`/`objFS`, Pass 0 in
  `fbLay`): Membran, Objekte, Dunkelwolken; `bgFS` übernimmt das Ergebnis
  über `uLay`. Lehren aus der Entwicklung: Schnitte nur dort, wo kein Licht
  ist (sonst Kanten); freigelegte Füllung fällt sofort auf, deshalb
  benachbarte Wolken elastisch koppeln und Staub nur wenig verschieben;
  weiche Überblendungen zwischen Ebenen erzeugen Doppelbilder.
  **Relief (nur Alpha, seit a27):** Regler `ctlObjRelief` (Standard 60, 0 = aus
  und pixelgleich zur a26). `objReliefMap` findet Staubgebiete, die rundum von
  Hellerem eingefasst sind (obere Hülle der Helligkeit in drei Größen), und
  `buildObjField` hebt sie als Plateau ins Tiefenfeld, bevor `objEnvelope`
  die Steilheit begrenzt. Eine durchgehende Fläche, keine Ebenen. Lehre:
  Feine Staubbahnen als eigene Ebenen herauszulösen scheitert an der Füllung
  (glatte Flächen, sobald der Staub mehr als seine halbe Breite wandert);
  drei Ansätze dazu sind in `alpha/ALPHA.md` (Stand a27) festgehalten
  **Export-Farbwandlung (seit a10):** `yuvConverter` wandelt jedes
  Exportbild in einem eigenen kleinen WebGL-Kontext selbst nach I420
  (BT.709, begrenzter Bereich 16..235) und übergibt es mit fester
  Farbangabe `EXPORT_CS` an den Encoder; die `colr`-Angabe der MP4 wird
  darauf festgelegt. So hängt die Datei nicht vom RGB→YUV-Weg des Browsers
  ab (Hardware-Encoder, Treiber). Fällt die Wandlung aus, wandelt der
  Browser wie zuvor; der Diagnosebericht nennt den Weg („Export-Farbe“).
  Nur ein Hilfskontext für alle Exporte (Kontextlimit der Browser)
- `tests/run.js` – Smoke-Tests; `tools/stamp-version.sh` – Cache-Busting beim Deploy
- `demo/` – Orion-Demobilder + `orion.wcs` (Plate-Solve-Lösung, wird vom
  Demo-Button automatisch mitgeladen); `vendor/` – UTIF, mp4-muxer u. a.
- `tools/instagram-mcp/` – optionaler MCP-Server (Cloudflare Worker) für
  Instagram-Posts/Kommentare/Insights (geparkt, PR #52)

## Konventionen

- Kommentare im Code auf Deutsch, knapp, nur wo nötig
- Keine Emojis in Panel-Labels (Tofu-Boxen auf manchen Systemen)
- SIMBAD-TAP-Eigenheiten: `ORDER BY` ohne Tabellenpräfix (Spalten-Alias
  nutzen), `galdim_majaxis` darf NULL sein, Idents haben doppelte
  Leerzeichen („NGC  6960")
- Exportgröße: `exportDims()` begrenzt die längere Kante auf 3840 px. H.264
  kodiert nicht breiter als 4096; 21:9 in 4K ergab 5040 x 2160 und fiel
  still auf VP9/WebM zurück (Instagram und Schnitt-Apps nehmen kein WebM).
  Neue Formate oder Auflösungen immer gegen diese Grenze prüfen. Die
  Funktion läuft schon beim Laden (`refreshRenderFoot`): keine später im
  Skript deklarierten `const` darin verwenden
- CDS-Dienste (SIMBAD, VizieR) nie direkt mit festem Host abfragen, sondern
  über `fetchCds(service, pfad)` in `objectinfo.js`: fällt Straßburg aus,
  geht dieselbe Abfrage an die offiziellen Spiegel (Harvard, IDIA) und der
  erreichbare Server wird für die Sitzung gemerkt. Im Browser sieht ein
  CDS-Ausfall wie ein Netzwerkfehler aus (Fehlerseite ohne CORS-Header).
  VizieR-Spiegel melden Datenbankfehler dagegen als gültige Antwort
  (HTTP 200, „Status: STDB_ERR", leeres „#RESOURCE="): `fetchCds` wertet
  das als Fehler und geht zum nächsten Server. Eine echte leere
  Trefferliste nennt Katalog und Tabelle. Antworten also nie nur am
  HTTP-Status oder am Vorhandensein des Kopfs messen
- **Totalausfall von SIMBAD (23.12.2026):** Straßburg 404, Harvard 504 nach
  60 s, IDIA Verbindungsabbruch – kein Server lieferte. Die App wartete
  knapp vier Minuten und meldete dann „keine Objekte in diesem Feld“, weil
  `querySimbad` gescheiterte Teilabfragen als leere Antwort wertete. Seitdem:
  scheitern alle Teilabfragen, wirft `querySimbad` den Fehler; `fetchCds`
  kennzeichnet ihn mit `allDown`, fragt einen Server im Zeitlimit in der
  zweiten Runde nicht noch einmal an, und die Oberfläche meldet `objDown`
  („Server antworten nicht, liegt nicht an deiner Verbindung“). Lehre: Eine
  Fehlertoleranz für Teilabfragen braucht immer den Fall „alle gescheitert“.
  Der Smoke-Test wertet einen gemeldeten SIMBAD-Ausfall als übersprungen,
  nicht als Fehler der App
- **Ausweichquelle für Objektnamen (seit v2026-12-23-2 in allen Kanälen):** `queryFieldObjects` fragt
  zuerst SIMBAD und holt bei einem Ausfall die Objekte aus NGC 2000.0
  (VII/118) und Sharpless (VII/20) über `fetchCds("vizier", …)`. Gleiche
  Rückgabeform wie `querySimbad`, deshalb läuft der Rest der Erkennung
  unverändert. Details und Lehren in `alpha/ALPHA.md` (Stand a16). Ein
  ASU-Aufruf mit `-out.add=_RAJ,_DEJ` liefert J2000-Dezimalgrad für jeden
  Katalog, auch wenn dessen eigene Spalten B1900 oder Stunden/Minuten sind
- **Umzugspaket (seit v2026-12-28-1 in allen Kanälen):** Projekte und eigene
  Presets hängen im Browser an der Adresse der Seite. Für den geplanten Umzug
  auf `astrofly.michaeldoehler.com` gibt es die Sicherungsdatei `.astrofly`
  (`backupBuild`, `backupImport` in `app.js`, Knöpfe im Projekte-Tab) und den
  Umzugshinweis (`MOVE`, `moveUpdate`), der nur an der alten Adresse erscheint.
  Aufbau, Prüfungen und die Reihenfolge für den echten Umzug stehen in
  `alpha/ALPHA.md` (Stand a17). Die Domain-Einstellung bei GitHub macht Michael
  selbst (die Pages-API ist für Sitzungen gesperrt). Sobald der Umzug
  abgeschlossen ist und die Ankündigung nicht mehr gebraucht wird, bleibt der
  Hinweis für Nachzügler an der alten Adresse stehen; `MOVE.announce` steuert
  nur die Ankündigung vor dem Umzug
- **Plate-Solve-Leser (seit v2026-12-28-1 in allen Kanälen):** `readWcsFile`
  liest den Header bis END, die Textform von ASTAP (`.wcs` ohne `-wcs`, `.ini`),
  weitere Abschnitte (komprimierte FITS) und Zahlen mit Exponent "D"; Fehler
  tragen `kind` (`nosol`, `proj`, `notfits`) und werden als eigene Meldung
  gezeigt. Der synchrone `parseWcsHeader` (Bild-Lader, Demo) nutzt denselben
  Kern `wcsFromHeader`. Einzelheiten in `alpha/ALPHA.md` (Stand a18)
- **Plate-Solving in der App (seit v2026-12-28-1 in allen Kanälen):**
  `platesolve.js` (je Kanal) löst das Bild selbst, wenn ein grober Ort bekannt ist
  (Eingabe: Koordinaten, M/NGC/IC/Sh2, Eigenname; oder `RA`/`DEC` aus einem
  FITS-Kopf). Vierergruppen-Vergleich mit UCAC4, Tycho-2 oder Hipparcos über
  `fetchCds("vizier", …)`, Ergebnis ist eine WCS wie aus einer Datei
  (`state.wcs.solver` trägt die Kennzahlen). Neue Datei im Kanal: steht in
  `sw.js` (SHELL_FILES), `tools/stamp-version.sh` und `tools/beta-to-live.py`.
  Lehre: PixInsight schreibt seit 1.8.9-2 keine WCS mehr in FITS, nur noch die
  Bildmitte und Brennweite. Verfahren, Messwerte und offene Punkte (ROWORDER,
  XISF) in `alpha/ALPHA.md` (Stand a19)
- **Automatisch platesolven (seit v2026-12-28-1 in allen Kanälen):** Koordinaten
  aus dem Dateikopf stehen von selbst im Objektfeld (`psAutoFill`), ein Haken
  im Abschnitt "Bilder laden" loest nach dem Laden ohne Zutun (`autoSolve`).
  Ohne Ort wird nach dem Objekt gefragt. Welche Loesung bleibt und wann neu
  geloest wird, regelt `wcsIsCurrent`. Einzelheiten in `alpha/ALPHA.md`
  (Stand a23)
- **Durchflug-Sterne und filmischer Verschluss (nur Alpha, seit a24):** Zwei Regler
  im Sterne-Tab. `ctlShutter` (Standard 180°) streckt schnelle Sterne weich
  entlang ihres Wegs (`filmStretch`, energieerhaltend), solange der klassische
  Regler `ctlMblur` auf 0 steht. `ctlNearStars` (Standard 0) legt eine mit der
  Kamera wandernde Teilchenwolke naher Sterne an (zweiter Durchgang
  `uNearPass` über denselben Sternpuffer). Seit a26 sind sie immer da und
  bewegen sich nur mit der Kamera (kein Ein- oder Ausblenden mit dem
  Flugtempo, Michaels Entscheidung); Helligkeit und Größe fallen mit der
  Entfernung. Die Foto-Sterne bleiben unberührt, bei Regler 0 ändert sich
  nichts. Messwerte gegen das Referenzvideo und verworfene Ansätze in
  `alpha/ALPHA.md` (Stand a24 bis a26)
- **XISF (seit v2026-12-28-1 in allen Kanälen):** `decodeXisf` in `app.js` liest
  PixInsights Format direkt (alle Standard-Kompressionen, `vendor/fzstd.js` für
  Zstandard, eigener LZ4-Entpacker). Prüfdateien in `tests/fixtures/xisf/`,
  erzeugt mit dem Python-Paket `xisf` als unabhängiger Referenz. PixInsights
  gespeicherte Lösung wird bewusst noch nicht gelesen (keine echte Datei zum
  Prüfen). Einzelheiten in `alpha/ALPHA.md` (Stand a20)
- Katalogserver im Browser (Stand Oktober 2026): ESA-Gaia-TAP sendet keinen
  CORS-Header, TAPVizieR sendet ihn doppelt (`*, *`) – beides blockt der
  Browser. Funktionieren: VizieR-ASU (`vizier.cds.unistra.fr/viz-bin/asu-tsv`),
  SIMBAD-TAP, GAVO-TAP (`dc.zah.uni-heidelberg.de`, Sync-Limit ~20 s)
- Commits enden mit Co-Authored-By-Zeile von Claude
