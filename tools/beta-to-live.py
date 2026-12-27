#!/usr/bin/env python3
"""Stand der Beta live stellen (nur nach Michaels Freigabe).

Aufruf:  python3 tools/beta-to-live.py [marke]     (marke z. B. 2026-12-23-1)

Kopiert die App aus beta/ ins Root und stellt die wenigen kanal-eigenen
Stellen um: Cache-Namen und Zustaendigkeit des Service Workers, Manifest.
Jede Ersetzung wird gezaehlt - passt eine nicht mehr, bricht das Skript ab,
statt still etwas auszulassen. Nicht uebernommen werden beta/BETA.md und
beta/design/ (Entwurfsseite, gehoert nicht zur App).
"""
import datetime
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
B = ROOT / "beta"
MARK = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat() + "-1"
FILES = ["index.html", "app.js", "i18n.js", "objectinfo.js", "style.css", "sw.js", "manifest.webmanifest"]
# platesolve.js gibt es erst ab dem Stand mit eigenem Plate-Solving
OPTIONAL = [name for name in ["platesolve.js"] if (B / name).exists()]
FILES += OPTIONAL
DIRS = ["vendor", "demo", "icons"]

# 1. Dateien uebernehmen (Ordner vollstaendig ersetzen, damit Entfallenes verschwindet)
for name in FILES:
    shutil.copy2(B / name, ROOT / name)
for name in DIRS:
    if (ROOT / name).exists():
        shutil.rmtree(ROOT / name)
    shutil.copytree(B / name, ROOT / name)


def edit(name, steps):
    p = ROOT / name
    s = p.read_text(encoding="utf-8")
    for old, new, count in steps:
        n = s.count(old)
        if n != count:
            sys.exit(f"{name}: erwartet {count}x, gefunden {n}x: {old[:70]!r}")
        s = s.replace(old, new)
    p.write_text(s, encoding="utf-8")
    return s


# 2. Kanal-eigene Stellen
html = (ROOT / "index.html").read_text(encoding="utf-8")
html, n = re.subn(r"\?v=[0-9A-Za-z.-]+", "?v=" + MARK, html)
if n != 4 + len(OPTIONAL):
    sys.exit(f"index.html: {n} Versionsmarken statt {4 + len(OPTIONAL)}")
(ROOT / "index.html").write_text(html, encoding="utf-8")

# Der Service Worker im Root ist fuer /AstroFly/ zustaendig und damit auch fuer
# die Unterordner beta/ und alpha/, solange deren eigener noch nicht angemeldet
# ist. Er laesst sie deshalb ausdruecklich in Ruhe: nichts beantworten, nichts
# zwischenspeichern - jeder Kanal bleibt fuer sich.
sw = edit("sw.js", [
    ("// AstroFly Beta - Service Worker", "// AstroFly - Service Worker", 1),
    ("astrofly-beta-", "astrofly-live-", 3),
    ("  if (url.origin === self.location.origin) {\n",
     "  if (url.origin === self.location.origin) {\n"
     "    // beta/ und alpha/ sind eigene Kanaele mit eigenem Service Worker\n"
     "    if (/\\/(beta|alpha)\\//.test(url.pathname)) return;\n", 1),
    ('if (res.ok && url.pathname.includes("/beta/")) {', "if (res.ok) {", 1),
])
sw, n = re.subn(r'const VERSION = "[0-9A-Za-z.-]+";', f'const VERSION = "{MARK}";', sw)
if n != 1:
    sys.exit("sw.js: VERSION nicht gefunden")
(ROOT / "sw.js").write_text(sw, encoding="utf-8")

edit("manifest.webmanifest", [
    ('"name": "AstroFly Beta"', '"name": "AstroFly"', 1),
    ('"short_name": "AstroFly β"', '"short_name": "AstroFly"', 1),
    (" – beta channel", "", 1),
])

# 3. Gegenprobe: ausser dem Dank an die Beta-Tester und der Kanal-Weiche im
# Service Worker darf im Root kein Beta-Bezug mehr stehen
left = []
for name in ["index.html", "i18n.js", "sw.js", "manifest.webmanifest"]:
    for i, line in enumerate((ROOT / name).read_text(encoding="utf-8").split("\n"), 1):
        if re.search(r"beta", line, re.I) and not re.search(r"creditsBeta|\(beta\|alpha\)|beta/ und alpha/", line):
            left.append(f"{name}:{i}: {line.strip()[:100]}")
if left:
    sys.exit("Noch Beta-Bezuege in der Live-Kopie:\n" + "\n".join(left))
for name in ["app.js", "i18n.js", "objectinfo.js", "style.css"] + OPTIONAL:
    if (ROOT / name).read_bytes() != (B / name).read_bytes():
        sys.exit(f"{name}: weicht von der Beta ab")
print(f"Live = Beta, Marke {MARK}")
