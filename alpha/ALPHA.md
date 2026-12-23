# AstroFly Alpha (privater Teststand)

Privater Teststand des Entwicklers, vor der Beta:
https://michaeld1988.github.io/AstroFly/alpha/

Nirgends verlinkt und fuer Suchmaschinen gesperrt (noindex). Hier landen
neue Funktionen zuerst; was sich bewaehrt, wandert in die Beta
(`beta/`) und nach Freigabe in die Live-Version (Root).

Die App ist hier als PWA installierbar (Manifest + Service Worker) und
laeuft nach dem ersten Laden auch offline; nur Katalogabfragen (Gaia,
SIMBAD) brauchen das Netz.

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
