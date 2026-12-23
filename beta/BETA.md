# AstroFly Beta (Staging)

Testumgebung für neue Features vor dem Live-Gang:
https://michaeld1988.github.io/AstroFly/beta/

Dieser Ordner enthält den jeweils aktuellen Teststand und kann jederzeit
von der Live-Version abweichen. Die offizielle App liegt eine Ebene höher:
https://michaeld1988.github.io/AstroFly/

## Stand b4 (23.12.2026): Umzugspaket, zugleich live

Alpha a17 uebernommen und am selben Tag live gestellt (v2026-12-23-3), von
Michael freigegeben. Neu: die Sicherungsdatei `.astrofly` fuer Projekte und
eigene Presets (Projekte-Tab) und der Umzugshinweis an der alten Adresse,
als Vorbereitung fuer den Umzug auf `astrofly.michaeldoehler.com`.
Einzelheiten und die Reihenfolge fuer den echten Umzug in `alpha/ALPHA.md`
(Stand a17). Beta und Live sind in `app.js`, `objectinfo.js`, `style.css`
und `i18n.js` byteidentisch.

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
