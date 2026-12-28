# AstroFly Beta (Staging)

Testumgebung für neue Features vor dem Live-Gang:
https://michaeld1988.github.io/AstroFly/beta/

Dieser Ordner enthält den jeweils aktuellen Teststand und kann jederzeit
von der Live-Version abweichen. Die offizielle App liegt eine Ebene höher:
https://michaeld1988.github.io/AstroFly/

## Stand b9 (28.12.2026): alles aus Alpha a23, zugleich live

Alpha a23 komplett uebernommen und am selben Tag live gestellt (v2026-12-28-1),
von Michael freigegeben. Neu in der Beta ist damit das Umzugspaket
(Sicherungsdatei `.astrofly` und Umzugshinweis als Vorbereitung fuer
`astrofly.michaeldoehler.com`). Live bekommt zusaetzlich, was die Beta schon
hatte: den neuen Plate-Solve-Leser, das Plate-Solving in der App, XISF und
das automatische Loesen beim Laden. Einzelheiten in `alpha/ALPHA.md` (Stand
a17 bis a23). Beta und Live sind in `app.js`, `objectinfo.js`,
`platesolve.js`, `style.css` und `i18n.js` byteidentisch.

## Stand b8 (28.12.2026): Koordinaten eintragen, automatisch platesolven

Nur die Aenderung aus Alpha a23, von Michael fuer die Beta freigegeben; das
Umzugspaket (a17) ist weiterhin nicht enthalten. Bringt eine Datei RA/Dec im
Kopf mit, stehen die Koordinaten von selbst im Objektfeld. Ein Haken im
Abschnitt "Bilder laden" loest das Bild nach dem Laden ohne Zutun; ohne Ort
fragt die App nach dem Objekt, zu wenige Sterne geben eine Fehlermeldung.
Dazu bleibt die Ueberschrift "Bilder laden" einzeilig. Uebertragen als Patch
der Alpha-Aenderung (`app.js`, `i18n.js`, `platesolve.js`, `style.css`) plus
dem neuen Block in `index.html`. Einzelheiten in `alpha/ALPHA.md` (Stand a23).
Live hat es noch nicht.

## Stand b7 (27.12.2026): Fertig-Meldung nennt die gewaehlte Bildrate

Kleiner Fehler, in allen drei Kanaelen zugleich behoben (live v2026-12-27-1,
Beta b7, Alpha a22): Nach einem Export mit 24, 25 oder 60 fps stand in der
Meldung trotzdem "30 fps". Die Datei hatte schon immer die gewaehlte
Bildrate, nur der Text war fest. `doneFps` bekommt die Bildrate jetzt
uebergeben.

## Stand b6 (27.12.2026): XISF direkt lesen

Nur die XISF-Unterstuetzung aus Alpha a20, von Michael fuer die Beta
freigegeben; das Umzugspaket (a17) ist weiterhin nicht enthalten. PixInsights
Format laesst sich jetzt wie FITS oder TIFF laden (Starless, Sternmaske,
einzelnes Bild, "Plate-Solve laden"); die Bildposition aus dem Kopf reicht dem
eigenen Plate-Solving. Uebertragen als Patch der Alpha-Aenderung (`app.js`,
`i18n.js`) plus `vendor/fzstd.js`, Dateiauswahl und Service Worker. Dabei
auch die geradegezogenen Hinweise aus a20 ("im Feld Objekt" statt "unten")
und die Formatliste ueber den Ladeknoepfen, die jetzt XISF nennt.
Einzelheiten in `alpha/ALPHA.md` (Stand a20). Noch nicht mit einer echten
Datei aus PixInsight geprueft. Live hat es noch nicht.

## Stand b5 (27.12.2026): Plate-Solving in der App

Nur das Plate-Solving aus Alpha a19, von Michael fuer die Beta freigegeben;
das Umzugspaket (a17) ist weiterhin nicht enthalten. Im Daten-Tab loest
"Bild in AstroFly loesen" das geladene Bild selbst: Ort aus der Eingabe
(Koordinaten, M/NGC/IC/Sharpless, gaengige Eigennamen) oder aus dem FITS-Kopf.
Anlass war ein Beta-Nutzer mit PixInsight 1.9.6, dessen FITS keine Loesung
enthaelt. Uebertragen als Patch der Alpha-Aenderung (`app.js`, `i18n.js`)
plus `platesolve.js`, Oberflaeche und Service Worker; Einzelheiten in
`alpha/ALPHA.md` (Stand a19). Live hat es noch nicht.

## Stand b4 (27.12.2026): Plate-Solve-Leser

Nur der Fix aus Alpha a18, von Michael fuer die Beta freigegeben; das
Umzugspaket (a17) ist nicht enthalten. Der Leser fuer Plate-Solve-Dateien
versteht jetzt lange Header, die Textdatei von ASTAP (`.wcs`, `.ini`),
komprimierte FITS und Zahlen mit Exponent "D", und die Meldung sagt, was
fehlt. Einzelheiten in `alpha/ALPHA.md` (Stand a18). Live hat den Fix noch
nicht: `app.js` und `i18n.js` weichen bis dahin von der Live-Version ab.

## Stand b3 (23.12.2026): Ausweichquelle fuer Objektnamen, zugleich live

Alpha a16 uebernommen und am selben Tag live gestellt (v2026-12-23-2), von
Michael freigegeben. Antwortet kein SIMBAD-Server, kommen die Objektnamen
aus NGC 2000.0 und Sharpless bei VizieR. Einzelheiten in `alpha/ALPHA.md`
(Stand a16). Beta und Live sind in `app.js`, `objectinfo.js`, `style.css`
und `i18n.js` byteidentisch.

## Stand b2 (23.12.2026): live gestellt

Der Beta-Stand ist seit dem 23.12.2026 die Live-Version (v2026-12-23-1,
uebernommen mit `python3 tools/beta-to-live.py <marke>`). Beta und Live
sind in `app.js`, `objectinfo.js` und `style.css` byteidentisch.

Neu in b2 (in allen drei Kanaelen): Faellt SIMBAD komplett aus, meldet die
Objekt-Erkennung den Ausfall der Server, statt nach langer Wartezeit "keine
Objekte in diesem Feld" zu behaupten; ein Server im Zeitlimit wird in
derselben Abfrage kein zweites Mal abgewartet.

## Stand b1 (21.11.2026): Alpha a14 uebernommen

Die Beta entspricht jetzt dem Stand der Alpha. Uebernommen mit
`python3 tools/alpha-to-beta.py <marke>`; das Skript kopiert `alpha/` und
stellt die kanal-eigenen Stellen um (Name, Abzeichen, Service Worker,
Manifest). `app.js`, `objectinfo.js` und `style.css` sind danach
byteidentisch mit der Alpha.

Neu gegenueber dem bisherigen Beta-Stand:
- Wolken-Objekte (Tiefen-Engine v3): der Nebel wird in Wolken mit eigener
  Tiefe zerlegt, Dunkelwolken schweben vor dem Leuchten. Deutlich mehr
  Parallaxe ohne Verzerrung und ohne Doppelbilder. Dazu die Flug-Presets
  "Raum-Orbit" und "Tiefenflug".
- Look -> Bearbeiten: Regler gruppiert wie in Lightroom (Licht, Farbe,
  Effekte, Details, Optik). Neu darin: Temperatur, Toenung, Schwaerzen
  anheben, Split-Tone, Tiefendunst, Halation, anamorphe Flares,
  Kinobalken, Nebel-Stroemung, Roetung hinter Staub, Sternlicht auf dem
  Nebel. Look-Preset "Film (35 mm)".
- Kamera: Traegheit im Flugplan, Beschleunigungen "cine" und "settle",
  Schnitte im Flugplan, Presets Dreiakter, Contact, Gravity, Tree of Life.
- Titelkarte am Videoanfang (passt sich dem Format an).
- Ein-Bild-Workflow: fertiges Bild laden, die App trennt die Sterne selbst.
- Export: Bildrate waehlbar (24, 25, 30, 60), Stereo-Export
  (Side-by-Side, Anaglyph), eigene Farbwandlung (BT.709, begrenzter
  Bereich), damit die Datei aussieht wie die Vorschau.
- Als App installierbar (PWA), laeuft nach dem ersten Laden offline.
- Diagnosebericht im Export-Bereich.
