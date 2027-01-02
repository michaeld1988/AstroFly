# AstroFly Alpha (privater Teststand)

Privater Teststand des Entwicklers, vor der Beta:
https://michaeld1988.github.io/AstroFly/alpha/

Nirgends verlinkt und fuer Suchmaschinen gesperrt (noindex). Hier landen
neue Funktionen zuerst; was sich bewaehrt, wandert in die Beta
(`beta/`) und nach Freigabe in die Live-Version (Root).

Die App ist hier als PWA installierbar (Manifest + Service Worker) und
laeuft nach dem ersten Laden auch offline; nur Katalogabfragen (Gaia,
SIMBAD) brauchen das Netz.

## Stand a27 (02.01.2027): Relief im Nebel

Wunsch von Michael nach zwei Referenzvideos (Nebel mit sichtbarem Relief):
so einen 3D-Effekt im Gas, aber ohne Verzerrung. Sein Vorschlag: ein Relief
erstellen und es maskieren.

**Was jetzt drin ist.** Regler "Relief" bei den Wolken-Objekten
(`ctlObjRelief`, Standard 60, 0 = aus). `objReliefMap` sucht Staubgebiete,
die rundum von hellerem Nebel eingefasst sind: Die obere Huelle der
Helligkeit (morphologisches Schliessen mit 1,2 / 2,5 / 4,5 % der Bildhoehe)
ueberbrueckt nur, was schmaler ist als ihr doppelter Radius und auf allen
Seiten Licht hat. Staub ist, was deutlich darunter liegt. Die Gebiete
werden samt hellem Saum zu einem Plateau geweitet (`OBJ_RELIEF_RIM`), das
weich auslaeuft (`OBJ_RELIEF_SOFT`), und in `buildObjField` auf das
Tiefenfeld gelegt. Hoehe: bei Regler 100 wandert ein Staubgebiet hoechstens
3 % der Bildhoehe gegen fernes Leuchten (`OBJ_RELIEF_SHIFT`), an den Flug
gebunden wie der Staub-Abstand. Danach greift die unveraenderte
Dehnungsgrenze (`objEnvelope`): Das Plateau faellt nur so steil ab, wie der
Inhalt es vertraegt. Zonen der grossen Dunkelwolken bleiben aussen vor, sie
haben ihre eigene Ebene.

- Eine durchgehende Flaeche: nichts wird ausgeschnitten, nichts aufgedeckt,
  nichts gefuellt. Das Ruhebild bleibt das Foto.
- Relief 0 ist pixelgleich zur a26 (Demo, Orbit, drei Zeitpunkte, groesste
  Abweichung 0).
- Die Zerlegung wird nur neu gebaut, wenn das Relief zwischen 0 und > 0
  wechselt; sonst nur das schnelle Tiefenfeld.

**Messung gegen die Vorlage.** Ein Bild aus dem Referenzvideo, Orbit-Flug,
zwei gegenueberliegende Phasen: Die dunkle Globule wandert gegen den hellen
Knoten um 3,3 % der Bildhoehe, schon ohne Relief. In der Vorlage sind es
rund 3 %. Die grossraeumige Tiefenbewegung war also bereits gleich stark.
Mit Relief 60 sind es 3,8 %, mit 100 3,9 %; der Zugewinn liegt oertlich bei
den Staubgebieten.

**Verworfen (nicht wieder versuchen, ohne die Fuellung zu loesen).**

1. Feine Staubbahnen als Gitter-Ebene wie die grossen Dunkelwolken
   (Bewegungsfreiheit je Rand, gespiegelte Fuellung): gestreckte Streifen,
   kantige Fuellflaechen, ein dunkler Keil an einer Zonengrenze.
2. Feine Staubbahnen als STARRE Schattenschichten (je Schicht eine ebene
   Platte, Fuellung aus der oberen Huelle je Farbkanal, Versatz an die
   Breite gebunden): keine Dehnung mehr, aber sobald der Staub mehr als
   etwa seine halbe Breite wandert, liegt die Fuellung als glatte Flaeche
   ohne Zeichnung frei. Sauber nur bei so kleinem Versatz, dass man ihn
   kaum sieht. Der Versuch liegt als Patch nur im Arbeitsverzeichnis der
   Sitzung, nicht im Repo.
3. Dehnungsgrenze nach Zeichnung lockern (strukturloses helles Leuchten
   darf sich staerker neigen): brachte kaum mehr Bewegung (3,9 gegen
   4,0 %), die Karte der Zeichnung folgt vor allem dem Bildrauschen.

Grundsatz dahinter: Soll sich der Umriss einer Staubbahn gegen das Leuchten
direkt daneben bewegen, muss entweder etwas aufgedeckt werden (Fuellung)
oder das helle Umfeld sich dehnen. Beides faellt auf. Ohne Fuellung bleibt
ein Relief in mittlerer Groesse: Staubgebiet samt Saum gegen entferntere
Gebiete.

Test: Standard 60, bei 0 keine Reliefkarte, Ruhebild unveraendert, im Flug
aendert das Relief das Bild, Regler steht im Projekt.

## Stand a26 (01.01.2027): nahe Sterne sind immer da

Rueckmeldung von Michael: Bei weichem Anfahren und Abbremsen blendeten die
zusaetzlichen Sterne am Anfang und Ende ein und aus. Das wirkte kuenstlich.
Im Referenzvideo sind sie die ganze Zeit da und stehen am Anfang und Ende
nur fast still. Entscheidung: Ein- und Ausblenden entfernen.

- Die Sichtbarkeit haengt nur noch an der Lage des Teilchens, nie am Tempo
  der Kamera (`wMove` und `camV` sind weg). Steht die Kamera, stehen die
  nahen Sterne als ruhige Punkte im Bild. Das erste und letzte Bild eines
  Flugs enthaelt damit hinzugefuegte Sterne; bei Regler 0 bleibt alles
  unberuehrt.
- Damit sie im Stand nicht wie gleich helle Punkte ueber dem Foto liegen,
  faellt die Helligkeit mit der Entfernung wie bei echten Sternen
  (`wFar`: 1 / Abstand^2 ab 42 % der Schachteltiefe, ganz hinten auf null)
  und ferne Teilchen sind kleiner. Ergebnis: wenige nahe helle, viele ferne
  schwache, die sich ins Sternfeld des Fotos fuegen.
- Nur extrem schnelle Striche verlieren sich weiter (`wLong`).
- **Messwerte** (Demo, Tempo 100, Regler 50, 180 Grad, `gain` 1,05): Weg je
  Bild 16,4 px (Referenz 13,6), Strich 6,8 px (8,6), Strich / Weg 0,43
  (0,52), quer 1,01 px (0,97), Spitzenhelligkeit 157 (166), rund 21
  verfolgte schnelle Sterne je Bild (Referenz 25 bis 30).
- Test: Im Stand muessen die nahen Sterne da sein (nur aufhellend, mindestens
  40 % der aufgehellten Flaeche im Flug, dort sind sie gestreckt); die
  fruehere Pruefung "im Stand kein Pixel" gilt nicht mehr.

## Stand a25 (31.12.2026): nahe Sterne bei jedem Flugtempo gleich viele

Beim Standardtempo 40 zeigte a24 nur einen Bruchteil der nahen Sterne von
Tempo 100, weil die Sichtbarkeit an einem festen Bildschirmtempo hing.

- `wMove` misst das Tempo eines Teilchens jetzt am Tempo der Kamera selbst
  (`camV`: vorwaerts, seitlich, Drehung). Welche Teilchen sich zeigen, ist
  damit eine Frage ihrer Lage: nahe der Flugachse und weit hinten bleibt das
  Motiv frei, aussen ziehen sie vorbei. Bei jedem Flugtempo sind es gleich
  viele, ein ruhiger Flug laesst sie nur ruhiger vorbeiziehen (kuerzere
  Striche, eher weiche Punkte).
- Steht die Kamera fast (unter etwa Tempo 11, voll ab etwa Tempo 33), blendet
  die ganze Wolke aus. Im Stand aendert sich weiter kein Pixel.
- Tempo 100 ist unveraendert (Abweichung hoechstens 5 von 255, Messwerte
  gegen das Referenzvideo wie in a24).
- Test: die Pruefung der Durchflug-Sterne vergleicht jetzt auch Tempo 40.

## Stand a24 (31.12.2026): Durchflug-Sterne und filmischer Verschluss

Wunsch von Michael nach einem Referenzvideo: Sterne, die nah an der Kamera
vorbeiziehen, mit dezenter Bewegungsunschaerfe, "mehr mittendrin". Die
bisherige Unschaerfe (Regler im Look-Tab) ist ihm zu praesent.

Gemessen am Referenzvideo (720 x 1280, 30 fps): Fahrt um etwa das 1,8-fache
mit weichem Anfahren; schnelle nahe Sterne nur in der schnellen Phase; ihr
Strich ist halb so lang wie ihr Weg je Bild (180 Grad Verschluss), quer etwa
1 px (Sigma), Spitzenhelligkeit um 166 von 255, Tempo im Mittel 2,7 % ihres
Abstands vom Fluchtpunkt je Bild. Form: weiche Ellipsen, keine Staebchen.

- **Verschluss** (`ctlShutter`, Sterne-Tab, 0 bis 360 Grad, Standard 180):
  Belichtung = Winkel / 360 der Bildzeit des Exports (`state.exportFps`).
  Gilt, solange der klassische Regler (`ctlMblur`) auf 0 steht
  (`uStreakMode` = 1). Der Stern wird entlang seines Wegs weich gestreckt
  (`filmStretch`: Varianz der Glocke plus Weg^2 / 12, in beiden Shadern
  dieselbe Formel, `FILM_SG`) und um denselben Faktor dunkler. Kein
  Kometenkopf, der Strich liegt mittig. Unter etwa 1 px Weg bleibt der Stern
  ein Punkt. Echte Sternabbilder (Atlas) bleiben unveraendert.
- **Nahe Sterne (Durchflug)** (`ctlNearStars`, Sterne-Tab, Standard 0 = aus):
  zweiter Zeichendurchgang ueber denselben Sternpuffer (`uNearPass`). Jedes
  Teilchen sitzt in einer Schachtel vor der Kamera (Tiefe `NEAR_STARS.depth`),
  die mit der Kamera wandert: was vorbei ist, beginnt hinten neu. Abbildung
  perspektivisch (Ort / Abstand). Der Kameraweg ist `ln(Zoom)`: gleiches
  Zoomtempo ergibt ueber den ganzen Flug dasselbe Vorbeiziehen. Mit echtem
  Abstand zur Bildebene (`1 - 1/Zoom`) wurde die Kamera immer langsamer und
  die nahen Sterne verloren sich in der zweiten Flughaelfte. Der Strich ist
  der exakte Weg zwischen offenem und geschlossenem Verschluss. Sichtbar nur
  in Bewegung (Tempo in Bildhoehen je Sekunde, `wMove`), sehr schnelle
  verlieren sich (`wLong`). Farben von den eigenen Sternen. Die Foto-Sterne bleiben alle an
  ihrem Platz; im Stand aendert der Regler kein Pixel. Die nahen Sterne
  belichten immer filmisch, mindestens mit 90 Grad (`NEAR_STARS.minShutter`).
- **Verworfen:** Foto-Sterne selbst nach vorn zu stellen (echte Perspektive
  am Stern). Die schnellen verlassen das Bild sofort, es bleibt fast nichts
  zu sehen, und das Foto verliert Sterne.
- **Messwerte der Alpha** (Demo, Tempo 100, Regler 50, 180 Grad, gleiche
  Auswertung wie beim Referenzvideo): Weg je Bild 13,5 px (Referenz 13,6),
  Strich 6,3 px (8,6), Strich / Weg 0,46 (0,52), quer 0,98 px (0,97),
  Spitzenhelligkeit 162 (166), Tempo 2,8 % (2,7 %).
- **Unveraendert:** Beide Regler aus (0 und 0 Grad) ergibt bitgleich das Bild
  von a23, ebenso der klassische Regler. Standard 180 Grad aendert bei
  vollem Tempo nur wenige Randsterne (unter 200 von 921 600 Pixeln).
- Beide Regler stehen in Projekten und in der Preset-Gruppe Sterne.
- Tests: zwei neue Pruefungen in `tests/run.js` (nur wo die Regler da sind).

## Stand a23 (27.12.2026): Koordinaten eintragen, automatisch platesolven

Wunsch von Michael: Stehen Koordinaten in der Datei, sollen sie von selbst im
Feld stehen, und ein Haken beim Laden soll das Bild ohne Zutun loesen.

- **Objektfeld:** Bringt eine Datei RA/Dec im Kopf mit (FITS, XISF, auch ueber
  "Plate-Solve laden"), traegt `psAutoFill` sie ein, zum Beispiel
  "05h 35m 26.4s −04° 46′ 35″" (`psFormatCoords`, wird von `psParseCoords`
  wieder gelesen). Steht kein Ort da, aber ein Objektname (`OBJECT`, in XISF
  auch `Observation:Object:Name`), kommt der ins Feld; Platzhalter der
  Aufnahmeprogramme ("Light", "Snapshot" ...) gelten nicht. Eine Datei mit Ort
  ueberschreibt das Feld, sonst weicht nur ein frueherer automatischer Eintrag.
  Steht der Eintrag unveraendert da, rechnet der Loeser mit dem genauen Wert
  aus der Datei.
- **Haken "Bild nach dem Laden automatisch platesolven"** im Abschnitt "Bilder
  laden" (`ctlAutoSolve`, Standard aus, je Browser gemerkt unter
  `astrofly-autosolve`). Darunter erscheinen das Objektfeld (Spiegel von
  `psName`), der Loesen-Knopf und eine Statuszeile. `autoSolve()` laeuft nach
  jedem Laden durch den Nutzer (Dateiknoepfe, Ablegen), nicht bei Projekten
  und nicht beim Beispielbild.
- **Reihenfolge:** Ort aus dem Kopf, sonst der Eintrag im Feld. Fehlt beides:
  "In der Datei stehen keine Koordinaten. Gib das Objekt ein ...", das Feld
  bekommt den Fokus. Fehlt die Sternmaske: Hinweis, dass danach geloest wird.
  Weniger als 8 Sterne: Fehlermeldung. RA/Dec genuegen; Brennweite und
  Pixelgroesse sparen nur Versuche.
- **Wann eine Loesung bleibt** (`wcsIsCurrent`, `state.wcsFrom`,
  `state.slotSeq`): eine von Hand geladene, eine aus Projekt oder Demo immer;
  eine aus einem Dateikopf, solange diese Datei geladen ist; eine selbst
  geloeste, solange die Sternmaske dieselbe ist. Sonst wird neu geloest.
  Wird waehrend des Loesens ein Bild geladen, verfaellt das Ergebnis und es
  geht fuer den neuen Stand von vorn.
- Haken und Spiegel-Feld stehen nicht in Projekten, im Rueckgaengig-Verlauf
  oder in der Aenderungsmarke der Ueberschrift.
- Nebenbei: Die Ueberschrift "Bilder laden" bleibt einzeilig, wenn rechts die
  Aenderungsmarke steht (der Zusatz in Klammern wird gekuerzt). Seit "XISF"
  in der Klammer steht, brach sie auf dem Handy in zwei Zeilen um.

Geprueft im Browser: JPG-Paar ohne Kopfdaten (Frage nach dem Objekt, "M 42",
geloest mit 226 Sternen), das FITS eines Nutzers mit RA/DEC im Kopf als ein
Bild mit Sternen (Koordinaten eingetragen, ohne Zutun geloest, 94 Sterne),
Datei mit eigener Loesung, Sternmaske ohne Sterne, neu geladene Maske.

## Stand a22 (27.12.2026): Fertig-Meldung nennt die gewaehlte Bildrate

Kleiner Fehler, in allen drei Kanaelen zugleich behoben (live v2026-12-27-1,
Beta b7, Alpha a22): Nach einem Export mit 24, 25 oder 60 fps stand in der
Meldung trotzdem "30 fps". Die Datei hatte schon immer die gewaehlte
Bildrate, nur der Text war fest. `doneFps` bekommt die Bildrate jetzt
uebergeben.

## Stand a21 (27.12.2026): Formatliste nennt XISF

Nur ein Wort: Die Zeile ueber den Ladeknoepfen lautet jetzt "(TIFF, FITS,
XISF, PNG, JPG)". Zugleich ging XISF als Beta b6 in die Beta.

## Stand a20 (27.12.2026): XISF direkt lesen

PixInsights eigenes Format laesst sich jetzt wie FITS oder TIFF laden: als
Starless-Bild, Sternmaske, einzelnes Bild mit Sternen und ueber "Plate-Solve
laden" (dann wird nur der Kopf gelesen). `decodeXisf`, `xisfParseHeader`,
`xisfDecompress`, `lz4Block` in `app.js`.

- **Format:** XISF 1.0, monolithisch. Kennung `XISF0100`, Kopflaenge (uint32
  LE), 4 Byte reserviert, XML-Kopf, Datenbloecke. Bild als `<Image
  geometry="B:H:K" sampleFormat location="attachment:pos:laenge">`, Zeilen von
  oben nach unten.
- **Gelesen werden:** UInt8/16/32, Float32/64; Grau und RGB (ein Alphakanal
  wird uebergangen); planar und verschachtelt; beide Byte-Reihenfolgen;
  Kompression zlib (pako), LZ4 und LZ4HC (eigener Entpacker fuer das
  Blockformat), Zstandard (`vendor/fzstd.js`, 8 KB, MIT), jeweils mit
  Byte-Shuffling und mit Teilbloecken (`subblocks`, auch unkomprimierte
  Teilbloecke gleicher Laenge - bei LZ4 immer als Kopie, wie PixInsight).
- **Kopfdaten:** `<FITSKeyword>` wie ein FITS-Header. Daraus kommt eine
  WCS-Loesung (aeltere PixInsight-Versionen) oder der Ort fuer das eigene
  Plate-Solving; fehlen die Schluesselwoerter, greifen die XISF-Eigenschaften
  `Observation:Center:RA/Dec`, `Instrument:Telescope:FocalLength` (Meter),
  `Instrument:Sensor:XPixelSize`.
- **Nicht gelesen:** PixInsights gespeicherte Loesung
  (`PCL:AstrometricSolution:*`). Ohne echte Datei aus PixInsight laesst sich
  nicht pruefen, wie Bezugspunkt und Matrix abgelegt sind; das eigene
  Plate-Solving liefert die Loesung in Sekunden. Pruefsummen (`checksum`)
  werden nicht nachgerechnet.

Geprueft: 17 Pruefdateien in `tests/fixtures/xisf/` - 14 aus dem
unabhaengigen Python-Paket `xisf` 1.1, drei Sonderfaelle von Hand gebaut und
von diesem Paket zurueckgelesen; Bildinhalt nach fester Formel, der Test
rechnet jeden Wert nach. Das Bild des Nutzers (2717 x 2798, RGB, Float32) als
XISF in vier Kompressionen: Ladezeit 0,9 bis 2,0 s (FITS 1,6 s), danach ohne
Eingabe geloest, 0,4 Bogensekunden neben PixInsights Bildmitte.

Dabei bestaetigt: dasselbe Bild erscheint aus dem FITS senkrecht gespiegelt
(`ROWORDER = 'TOP-DOWN'` wird nicht beachtet), aus dem XISF richtig herum. Die
Korrektur fuer FITS steht weiter aus (siehe a19).

## Stand a19 (27.12.2026): Plate-Solving in der App

Anlass: derselbe Nutzer wie bei a18. Seine Datei kam aus PixInsight 1.9.6 und
enthielt keine Loesung - **PixInsight schreibt seit 1.8.9-2 keine
WCS-Schluesselwoerter mehr in FITS**, die Loesung liegt nur noch in XISF. Im
Kopf standen aber `RA`, `DEC`, `OBJCTRA`, `OBJCTDEC`, `FOCALLEN`, `XPIXSZ`
(Bildmitte und Massstab aus PixInsights eigener Loesung). Unser Hilfetext
("als FITS speichern") war damit falsch und ist korrigiert.

Neu: `alpha/platesolve.js` (Rechenkern, Katalog, Namen) und der Knopf "Bild in
AstroFly loesen" im Daten-Tab (`solveImage` in `app.js`).

- **Verfahren:** Vierergruppen aus Nachbarsternen mit einem Formcode, der sich
  bei Verschieben, Drehen, Skalieren nicht aendert (Lang et al. 2010, wie
  astrometry.net); Spiegelung = x/y des Codes vertauscht. Kandidat aus einer
  Gruppe, dann dreistufig pruefen und anpassen (Toleranz 1,2 %, 0,6 %, 0,3 % der
  Bildhoehe), zum Schluss affine Anpassung und TAN-Loesung. Annahme, wenn die
  Trefferzahl weit ueber dem Zufall liegt (`6 * zufall + 6`, mindestens 8 und
  12 % der hellen Sterne).
- **Massstab unbekannt:** Leiter von Feldhoehen 1,6 / 0,6 / 4,5 / 12 / 0,22 /
  30 Grad, jede Stufe deckt etwa Faktor 0,5 bis 1,6 ab. Mit Massstab aus dem
  FITS-Kopf (`FOCALLEN` + `XPIXSZ`) reicht eine Stufe.
- **Kataloge (VizieR ASU, ueber `fetchCds`):** UCAC4 `I/322A/out` fuer kleine
  Felder (Suchradius unter 1,1 Grad), Tycho-2 `I/259/tyc2` bis 5,2 Grad,
  Hipparcos `I/239/hip_main` darueber. Gemessen am 27.12.: Gaia braucht in der
  Milchstrasse 20 s fuer 0,6 Grad (auch mit Helligkeitsgrenze), UCAC4 1,3 s;
  Tycho-2 0,6 s (1,5 Grad) bis 5 s (6 Grad), bei 20 Grad keine Antwort;
  Hipparcos unter 1 s.
- **Ort:** Eingabe als Koordinaten (Grad oder Stunden/Grad), Katalognummer
  (M, NGC, IC, Sharpless - aufgeloest ueber NGC 2000.0 `VII/118` und `VII/20`
  bei VizieR, also ohne SIMBAD) oder Eigenname (`PS_ALIASES`, deutsch und
  englisch). Alles andere geht an den Namensdienst Sesame; der haengt an
  SIMBAD und war am 27.12. nicht erreichbar, dieser Weg ist deshalb nur gegen
  das bekannte Antwortformat gebaut, nicht live geprueft.
  NGC 2000.0 fuehrt `Name` fuenfstellig: `" 1976"`, `"  224"`, `"I 434"`,
  `"I4715"` - nur die exakte Form trifft.
- **Hinweis aus dem FITS-Kopf** (`psHintFromHeader`): beim Laden eines
  FITS-Bildes ohne Loesung und beim Knopf "Plate-Solve laden" mit einer Datei
  ohne Loesung. Dann genuegt ein Klick, ohne Eingabe.
- **Datenschutz:** an den Katalogserver gehen nur Koordinaten und Suchradius.

Geprueft: 82 kuenstliche Aufnahmen aus echten Katalogsternen (10 Himmelsgegenden,
Feldhoehe 0,25 bis 25 Grad, gedreht, gespiegelt, Hochformat, mit Verzeichnung)
auf Zehntelpixel geloest, Rechenzeit unter 0,2 s. Das Demo-Bild mit "M 42":
6,8 Bogensekunden neben der Loesung von astrometry.net (1,3 Pixel), Gaia-Abgleich
danach 99 %. Die Datei des Nutzers ohne Eingabe: 0,2 Bogensekunden neben
PixInsights Bildmitte, Massstab auf 0,02 % gleich. Nicht geloest wurden nur
kuenstliche Aufnahmen mit unter 16 Sternen (Dunkelwolke, Katalog des
Pruefstands zu flach).

Offen, nicht Teil von a19:
- PixInsight schreibt `ROWORDER = 'TOP-DOWN'`; `decodeFits` spiegelt trotzdem
  senkrecht. Solche FITS erscheinen in AstroFly gespiegelt (der Loeser meldet
  bei der Nutzerdatei "gespiegelt"). Eine Korrektur dreht bestehende Projekte
  um und braucht deshalb eine Uebergangsregel.
- XISF direkt lesen (dort liegt PixInsights Loesung) - braucht eine echte
  Beispieldatei zum Pruefen.

## Stand a18 (27.12.2026): Plate-Solve-Leser

Anlass: Ein Nutzer bekam "Could not read a TAN plate-solve solution from this
file", waehrend nova.astrometry.net nicht erreichbar war. Der Leser verstand
nur die Form von astrometry.net sicher. Jetzt (`readWcsFile`, `wcsFromHeader`,
`parseHeaderCards` in `app.js`, in Alpha und Beta identisch):

- Der Header wird bis zur END-Karte gelesen, wie lang er auch ist (vorher nur
  die ersten 720 Karten - lange HISTORY-Listen schoben die Loesung dahinter).
- Textform mit Zeilenumbruechen: so schreibt ASTAP seine `.wcs`-Datei, wenn
  die Option `-wcs` fehlt, und seine `.ini`. Unsere Hilfe empfiehlt genau diese
  `.wcs`-Datei, gelesen wurde sie bisher nicht.
- Traegt der erste Abschnitt keine Loesung, folgen die naechsten Abschnitte
  (komprimierte FITS: Bild und Loesung liegen im zweiten, Bildgroesse in ZNAXIS).
- Zahlen mit Exponent "D" (`1.5D-04`) wurden bisher still falsch gelesen.
- PC-Matrix mit Eintrag 0 (Bild um genau 90 Grad gedreht) wurde falsch
  zusammengesetzt, vertauschte Achsen (CTYPE1 = DEC) werden umgestellt.
- Die Meldung sagt, was fehlt: keine Loesung in der Datei (`gaiaWcsNoSol`),
  andere Projektion mit Namen (`gaiaWcsProj`), kein FITS/WCS (`gaiaWcsNotFits`).

Geprueft mit 21 Kopf-Varianten; die Demo-Loesung liefert bitgleich dasselbe wie
vorher. Lehre: Ein Leser fuer fremde Dateien gehoert gegen das getestet, was
die empfohlenen Programme wirklich schreiben, nicht nur gegen eine Beispieldatei.

## Stand a17 (23.12.2026): Umzugspaket (Sicherungsdatei, Umzugshinweis)

AstroFly soll auf die eigene Adresse `astrofly.michaeldoehler.com` umziehen.
Projekte (IndexedDB `astrofly-projects`) und eigene Presets (localStorage)
haengen im Browser an der Adresse der Seite und kommen nicht von selbst mit.
Deshalb zwei Bausteine, beide im Abschnitt hinter den Projekten in `app.js`:

**Sicherungsdatei (`.astrofly`)** im Projekte-Tab: "Sicherungsdatei
speichern" (alle Projekte und eigenen Presets), "Sicherungsdatei laden",
dazu je Projektkarte "Als Datei".

- Aufbau: 16 Byte Kennung `ASTROFLY-BACKUP\n`, 4 Byte Laenge (uint32 LE),
  Verzeichnis als JSON, danach die Binaerteile. Bilddateien und Zahlenfelder
  stehen im Verzeichnis nur als Verweis (`$file`, `$ta`, `$ab`) - kein Base64,
  und beim Schreiben wie beim Lesen liegt nichts Grosses komplett im Speicher
  (`Blob` aus Teilen, `file.slice`).
- Laden schreibt in die IndexedDB und nutzt danach den normalen Weg
  `loadProject`. Vorhandenes bleibt: Projekte mit gleichem Namen und Datum
  und Presets mit gleichem Namen werden uebersprungen.
- Die Datei ist fremde Eingabe: Kennung, Laengen und Verweise werden geprueft
  (`backupOpen`), ein Vorschaubild muss eine `data:image/`-Adresse sein, und
  Presets gehen durch `backupCleanPreset` (nur bekannte Regler der gewaehlten
  Gruppen, nur einfache Werte). Die Regel "Presets tragen nie Gaia-, FITS-
  oder Bilddaten" gilt damit auch fuer geladene Dateien.
- Kein `accept` am Datei-Feld: eine eigene Endung sperrt auf Handys die
  Auswahl. Geprueft wird der Inhalt.

**Umzugshinweis** (`MOVE`, `moveUpdate`), nur an der alten Adresse
`michaeld1988.github.io`:

- vorher (`MOVE.announce`): wer Projekte oder Presets hat, sieht die neue
  Adresse und den Knopf fuer die Sicherungsdatei; "Spaeter erinnern" und eine
  gespeicherte Sicherung vertagen den Hinweis um 14 Tage.
- nachher: GitHub leitet die alte Adresse um. Die App startet dort aber weiter
  aus dem Cache des Service Workers (cache-first, und ein umgeleitetes `sw.js`
  kann ihn nicht ersetzen). Sie erkennt den Umzug daran, dass
  `sw.js?moved=...` mit `redirect: "manual"` als `opaqueredirect` zurueckkommt,
  merkt sich das (`astrofly-moved`, gilt dann auch offline) und zeigt:
  Sicherungsdatei speichern, neue Adresse oeffnen.
- Der Service Worker laesst Anfragen mit `cache: "no-store"` unberuehrt.
- Reihenfolge fuer den echten Umzug: erst dieses Paket live, dann in einem Zug
  GitHub (Settings, Pages, Custom domain) und danach der DNS-Eintrag (CNAME
  `astrofly` auf `michaeld1988.github.io`), zuletzt "Enforce HTTPS".
  Wer die Seite vor dem Paket zuletzt besucht hat und keinen Service Worker
  hat, kommt nach dem Umzug nicht mehr an seine alten Projekte.
- Die App selbst haengt an keiner Adresse (alle Pfade relativ), sie laeuft
  unter der neuen Domain ohne Aenderung.

## Stand a16 (23.12.2026): Ausweichquelle fuer Objektnamen

Antwortet kein SIMBAD-Server, holt die Objekt-Erkennung die Namen aus zwei
Katalogen bei VizieR: NGC 2000.0 (NGC und IC mit Typ und Groesse, VII/118)
und Sharpless (VII/20). `queryFieldObjects` in `objectinfo.js` fragt zuerst
SIMBAD, laesst nach 8 s ohne Antwort die Kataloge mitlaufen und nimmt deren
Ergebnis, wenn SIMBAD nach 25 s immer noch schweigt oder endgueltig
scheitert. Danach wird SIMBAD fuenf Minuten lang nicht erneut gefragt.
Gemessen im Ausfall vom 23.12.2026: erster Klick 27 s, jeder weitere rund 5 s
(vorher knapp vier Minuten und eine falsche Meldung).

- Messier-Nummern stehen in keinem der beiden Kataloge: feste Zuordnung
  `MESSIER_OF` (aus VII/118/names), M 45 als eigener Eintrag.
- Sharpless-Region = bekannter NGC/IC-Nebel: der NGC/IC-Name zaehlt, wie bei
  SIMBAD. Umschliesst eine Sharpless-Region nur ein deutlich kleineres Objekt
  (IC 405 in Sh2-230), bleibt sie in der Liste, aber ohne Groesse - sonst
  wuerde sie zum Hauptobjekt der Infokarte.
- Groessen: die kuratierten (`OBJ_ARCMIN`) vor denen aus NGC 2000.0.
- Was fehlt, solange SIMBAD ausfaellt: die Stern-Ebene (Wolf-Rayet-Sterne,
  helle Sterne mit Eigennamen). Die Statuszeile sagt das.
- Die Quellenangabe unter der Infokarte nennt dann VizieR statt SIMBAD
  (`state.objSource`, wird im Projekt gespeichert).
- Der VizieR-Spiegel bei Harvard beantwortete am 23.12. etwa jede zweite
  Anfrage mit einem Datenbankfehler oder einem leeren `#RESOURCE=`; `fetchCds`
  faengt das ab (naechster Spiegel, zweite Runde). Eine echte leere
  Trefferliste nennt Katalog und Tabelle.

Geprueft gegen den echten Server an 28 Feldern (u. a. Loewennebel,
Nordamerika, Iris, Crescent, Pferdekopf, IC 1396, Flaming Star, California,
Herz und Seele, Cirrus, M 31, M 51, Markarian-Kette, Plejaden).

## Stand a15 (23.12.2026): SIMBAD-Ausfall richtig melden

Faellt SIMBAD komplett aus, meldet die Objekt-Erkennung den Ausfall der
Server (`objDown`), statt nach knapp vier Minuten "keine Objekte in diesem
Feld" zu behaupten. `fetchCds` wartet einen Server im Zeitlimit in derselben
Abfrage kein zweites Mal ab. Gleichzeitig in Beta (b2) und live.

## Stand a8: Wolken-Objekte (Tiefen-Engine v3)

Ersetzt die Schichten-Tiefe (Multiplane), die den Nebel in Ringe zerschnitt.
Schalter und Regler: Bild -> Tiefenkarte -> Wolken-Objekte.

- Der Nebel wird an seinen dunklen Senken in Wolken zerlegt. Jede Wolke hat
  eine eigene Tiefe und bleibt fast starr; gedehnt wird nur der dunkle Raum
  dazwischen (inhaltsabhaengige Dehnungsgrenze). Gegen den leeren Himmel
  darf sich der Nebel loesen.
- Dunkelwolken, die von hellem Nebel eingefasst sind, werden automatisch
  erkannt und schweben als eigene Schicht vor dem Leuchten (Regler
  "Dunkelwolken im Vordergrund"). Ihr heller Saum und Sterne davor wandern
  mit; wo sie in dunkle Umgebung uebergehen, bleiben sie verbunden.
- Im Ruhebild exakt das Foto. Nicht aktiv bei drehenden Galaxien, im
  Mond-Modus und bei "Objekt in echte Tiefe".

Zum Testen: Parallaxe und Raeumlichkeit duerfen deutlich hoeher als bisher
(auch 100/100), vor allem mit Orbit- und Seitflug. Vergleich: Haken
"Wolken-Objekte" aus = bisherige Engine.

Stand a9: zwei Flug-Presets, die die Engine mit einem Klick zeigen:
"Raum-Orbit" (um den Nebel kreisen) und "Tiefenflug" (kraeftiger Anflug),
beide mit voller Parallaxe und Raeumlichkeit.

Stand a10: Export mit eigener Farbwandlung. Der Encoder bekommt fertige
YUV-Bilder (BT.709, begrenzter Bereich 16 bis 235) statt des RGB-Canvas,
damit die Datei nicht mehr vom Wandlungsweg des Browsers abhaengt
(Hardware-Encoder, Grafiktreiber). Anlass: ein Export sah in der Windows
Medienwiedergabe kontrastreicher und satter aus als die Vorschau; die
Abweichung entsprach genau einer Dehnung von 16..235 auf 0..255.
Zum Testen: dasselbe Projekt neu exportieren und mit der Vorschau
vergleichen. Gegenprobe: die MP4 in einen Browser-Tab ziehen. Der
Diagnosebericht nennt unter "Export-Farbe", welcher Weg benutzt wurde.

Stand a11: Objekt-Erkennung und Gaia-Sterndaten weichen automatisch auf die
Spiegelserver des CDS aus (Harvard, IDIA), wenn Strassburg nicht antwortet.
Gilt fuer alle drei Kanaele.

Stand a12: Film-Panel aufgeraeumt und Flares neu gebaut.
- Entfernt, weil ungenutzt: Korngroesse, Kornfarbe, Bildstand, Flimmern,
  Verschluss, Schaerfentiefe (samt Fokus am Anfang und am Ende und
  anamorphem Bokeh). Das Korn hat jetzt feste Werte, die
  Bewegungsunschaerfe laeuft wieder allein ueber ihren Regler. Alte
  Projekte, Presets und Stil-Codes laden weiter.
- Anamorphe Flares neu gebaut. Bisher bekam jeder mittelhelle Stern
  denselben duennen blauen Strich. Jetzt bekommen nur die hellsten Sterne
  einen Streifen, und je heller der Stern, desto laenger. Der Streifen ist
  an der Quelle dicker, laeuft spitz aus, hat nahe am Stern dessen Farbe
  und wird zum Ende hin blau. Er kommt vor der Filmkurve dazu und bekommt
  Korn und Vignette wie der Rest. Vorschau und Export zeigen denselben
  Streifen, mit Foto-Abbildern, prozeduralen Sternen und im Kino-Modus.
- Farben: neue Regler Temperatur und Toenung (Look -> Farbe und Detail).
- Titelkarte: passt sich der Bildbreite an (Hochformat), lange Namen
  brechen auf zwei Zeilen um.
- Die Statuszeile unter der Objektliste wechselt beim Sprachwechsel mit.

Stand a13: 21:9 in 4K exportiert wieder als MP4. Bisher ergab das 5040 x 2160
Pixel; so breit kodiert H.264 nicht, der Export wich still auf WebM aus.
Die laengere Kante bleibt jetzt bei 3840 Pixeln (3840 x 1646). Gilt fuer alle
drei Kanaele, alle anderen Formate und Aufloesungen sind unveraendert.
Ebenfalls a13, alle Kanaele: Der Gaia-Abgleich wertet einen
Datenbankfehler des VizieR-Spiegels nicht mehr als "keine Sterne". Der
Harvard-Spiegel meldet solche Fehler zeitweise als gueltige leere Antwort;
die Abfrage geht dann an den naechsten Server.

Stand a14: Look-Regler wie in Lightroom gruppiert. Die Bereiche "Effects"
und "Film" sind zu einem Bereich "Bearbeiten" zusammengelegt, mit den
Gruppen und der Reihenfolge des Bearbeiten-Panels von Lightroom:
- Licht: Belichtung, Kontrast, Filmische Kurve, Schwaerzen anheben
- Farbe: Temperatur, Toenung, Saettigung, Split-Tone
- Effekte: Struktur, Klarheit, Tiefendunst, Dunstfarbe, Vignette, Filmkorn,
  Bloom, Halation
- Details: Schaerfe
- Optik: Anamorphe Flares, Warp, Bewegungsunschaerfe, Kinobalken
- Nebel & Sternlicht (gibt es in Lightroom nicht): Nebel-Stroemung, Roetung
  hinter Staub, Sternlicht auf dem Nebel
Der Look-Preset steht oben. Kein Regler ist entfallen oder umbenannt,
Projekte, Presets und Stil-Codes passen weiter. Auf- und zugeklappte
Gruppen werden gemerkt. Eigene Presets speichern in der Gruppe "Look" jetzt
auch die frueheren Film-Regler mit.
