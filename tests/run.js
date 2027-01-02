// AstroFly Smoke-Tests: laden die App in einem echten Chromium (Playwright)
// und pruefen je Kanal (live, beta, alpha), was ein Nutzer als Erstes merkt:
// Seite laedt fehlerfrei, Demo wird erkannt, jeder Flug-Preset rendert ein
// Bild, Gaia-Abgleich gegen den echten Katalogserver, Offline-Export liefert
// eine Datei. Aufruf: node tests/run.js  (CHANNELS=root,beta,alpha NETWORK=1)
"use strict";
const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const CHANNELS = (process.env.CHANNELS || "root,beta,alpha").split(",").map((s) => s.trim()).filter(Boolean);
const NETWORK = process.env.NETWORK !== "0";
const MIME = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json",
  webmanifest: "application/manifest+json", png: "image/png", jpg: "image/jpeg", wcs: "application/octet-stream" };

// Umzugs-Pruefung: solange gesetzt, leitet der Testserver die Probe-Anfrage der App weiter -
// so wie GitHub Pages die alte Adresse nach dem Umzug auf die eigene Domain
let MOVED = false;

function serve() {
  const srv = http.createServer((req, res) => {
    if (MOVED && /[?&]moved=/.test(req.url)) {
      res.writeHead(301, { Location: "http://127.0.0.1:9/umgezogen" }); res.end(); return;
    }
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p.endsWith("/")) p += "index.html";
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end("not found"); return;
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file).slice(1)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((ok) => srv.listen(0, "127.0.0.1", () => ok({ srv, port: srv.address().port })));
}

const results = [];
function check(channel, name, pass, detail) {
  results.push({ channel, name, pass: !!pass, detail: detail === undefined ? "" : String(detail) });
  console.log(`${pass ? "PASS" : "FAIL"}  [${channel}] ${name}${detail !== undefined ? "  (" + detail + ")" : ""}`);
}

async function testChannel(browser, base, channel) {
  const url = base + (channel === "root" ? "/" : `/${channel}/`) + "index.html";
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // Katalogserver (CDS, GAVO) antworten unter Last mit Fehlerseiten ohne
  // CORS-Header - der Browser meldet das als Konsolenfehler, die App faengt
  // es ab (Ausweichserver). Das ist kein Fehler der App. Dasselbe gilt, wenn
  // ein Katalogserver gar nicht antwortet (Zeitueberschreitung in fetchTapCsv)
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|ERR_CERT|Failed to load resource|vizier|simbad|uni-heidelberg|esac\.esa|Error: Timeout\s+at fetchTapCsv/.test(m.text())) errors.push("console: " + m.text().slice(0, 200)); });
  await page.addInitScript(() => {
    localStorage.setItem("astrofly-tour-seen", "1");
    localStorage.setItem("astrofly-mode", "pro");
    // Export: statt Download die Groesse merken
    window.__savedBlob = null;
    window.addEventListener("DOMContentLoaded", () => { window.saveBlob = (blob) => { window.__savedBlob = blob.size; }; });
  });
  try {
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(800);
    check(channel, "Seite laedt ohne JS-Fehler", errors.length === 0, errors[0]);

    // Demo laden
    await page.click("#btnDemo");
    await page.waitForFunction(() => typeof state !== "undefined" && state.starless && state.maskStarCount > 0 && state.wcs, null, { timeout: 240000 });
    const demo = await page.evaluate(() => ({ stars: state.maskStarCount, w: state.starless.width }));
    check(channel, "Demo erkannt (Sterne, WCS)", demo.stars > 2000 && demo.w > 1000, `${demo.stars} Sterne`);

    // Durchflug-Sterne und filmischer Verschluss (nur in Kanaelen, die die Regler schon haben)
    if (await page.evaluate(() => !!document.getElementById("ctlNearStars"))) {
      const nf = await page.evaluate(() => {
        const set = (id, v) => { const el = $(id); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
        const keep = { speed: $("ctlSpeed").value, w: canvas.width, h: canvas.height };
        const out = { std: [state.nearStars, state.shutter, $("outShutter").textContent] };
        canvas.width = 640; canvas.height = 360;
        const shot = (t) => { render(t); gl.finish(); const px = new Uint8Array(640 * 360 * 4); gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
        // [deutlich heller, deutlich dunkler, ueberhaupt anders]
        const diff = (a, b) => { let up = 0, down = 0, any = 0; for (let i = 0; i < a.length; i += 4) { const d = (b[i] + b[i + 1] + b[i + 2]) - (a[i] + a[i + 1] + a[i + 2]); if (d !== 0) any++; if (d > 24) up++; else if (d < -24) down++; } return [up, down, any]; };
        const tm = state.duration / 2;
        set("ctlSpeed", 100);
        set("ctlNearStars", 0); const m0 = shot(tm);
        set("ctlNearStars", 60); out.flug = diff(m0, shot(tm));
        // ruhiger Flug: gleich viele nahe Sterne, sie ziehen nur langsamer vorbei
        set("ctlSpeed", 40); const r1 = shot(tm); set("ctlNearStars", 0); out.ruhig = diff(shot(tm), r1);
        set("ctlSpeed", 100);
        // Kamera steht (kein Unterschied zum naechsten Augenblick): die nahen Sterne bleiben da, als
        // ruhige Punkte. Sie blenden nicht mit dem Flugtempo ein oder aus
        const ahead = camAhead; camAhead = (lt, cam) => ({ ...cam });
        set("ctlNearStars", 0); const s0 = shot(tm);
        set("ctlNearStars", 60); out.stand = diff(s0, shot(tm));
        camAhead = ahead;
        // Verschlusswinkel: laenger belichtet = mehr Flaeche; unter 90 Grad bleiben die nahen Sterne bei 90
        for (const sh of [0, 90, 180, 360]) { set("ctlShutter", sh); out["v" + sh] = diff(m0, shot(tm))[2]; }
        set("ctlShutter", 180);
        const c = captureControls();
        out.projekt = "ctlNearStars" in c && "ctlShutter" in c;
        out.glErr = gl.getError();
        set("ctlNearStars", 0); set("ctlSpeed", keep.speed); canvas.width = keep.w; canvas.height = keep.h;
        return out;
      });
      check(channel, "Durchflug-Sterne: aus als Standard, nur aufhellend, bei jedem Tempo und im Stand gleich da (kein Ein- oder Ausblenden)",
        nf.std[0] === 0 && nf.std[1] === 180 && nf.std[2] === "180\u00b0" && nf.flug[0] > 100 && nf.flug[1] === 0 && nf.ruhig[0] > nf.flug[0] * 0.6 && nf.ruhig[1] === 0 && nf.stand[0] > nf.flug[0] * 0.4 && nf.stand[1] === 0 && nf.glErr === 0,
        JSON.stringify({ standard: nf.std, flug: nf.flug, ruhig: nf.ruhig, stand: nf.stand, glErr: nf.glErr }));
      check(channel, "Verschluss: laengere Belichtung streckt die nahen Sterne, unter 90 Grad bleibt es bei 90; beide Regler stehen im Projekt",
        nf.v0 === nf.v90 && nf.v180 > nf.v90 && nf.v360 > nf.v180 && nf.projekt,
        JSON.stringify({ grad0: nf.v0, grad90: nf.v90, grad180: nf.v180, grad360: nf.v360, projekt: nf.projekt }));
    }

    // Jeder Flug-Preset rendert ein nicht-schwarzes Bild ohne GL-Fehler
    const presets = await page.evaluate(() => {
      const out = {};
      canvas.width = 640; canvas.height = 360;
      for (const name of Object.keys(FLIGHT_PRESETS)) {
        applyFlightPreset(name);
        render(Math.min(2, state.duration / 2)); gl.finish();
        const px = new Uint8Array(640 * 360 * 4);
        gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let sum = 0; for (let i = 0; i < px.length; i += 4) sum += px[i] + px[i + 1] + px[i + 2];
        out[name] = { glErr: gl.getError(), mean: sum / (640 * 360 * 3) };
      }
      return out;
    });
    const bad = Object.entries(presets).filter(([, r]) => r.glErr !== 0 || r.mean < 2);
    check(channel, `Alle ${Object.keys(presets).length} Flug-Presets rendern`, bad.length === 0, bad.map(([n, r]) => `${n}: glErr=${r.glErr} mean=${r.mean.toFixed(1)}`).join("; "));
    check(channel, "Presets ohne JS-Fehler", errors.length === 0, errors[0]);

    // Spiegelserver: VizieR meldet Datenbankfehler als "gueltige" leere Antwort (HTTP 200).
    // Das darf nicht als "keine Sterne" durchgehen, sondern muss zum naechsten Server fuehren
    const mir = await page.evaluate(async () => {
      if (typeof fetchCds !== "function") return { skipped: true };
      const orig = window.fetchTapCsv, keep = { ...cdsHost }, calls = [];
      const dbErr = "#\n#   VizieR Astronomical Server\n# Report from: stdb_pg_conn,     Status: STDB_ERR\n#Couldn't connect with server\n#\n\n#RESOURCE=\n#Name:\n#Title:\n";
      const empty = "#\n#RESOURCE=yCat_1355\n#Name: I/355\n#Table\tI_355_gaiadr3:\n#Name: I/355/gaiadr3\n";
      window.fetchTapCsv = async (url) => { calls.push(new URL(url).host); return calls.length === 1 ? dbErr : empty; };
      let txt = "", err = null;
      try { txt = await fetchCds("vizier", "/viz-bin/asu-tsv?test"); } catch (e) { err = e.message; }
      window.fetchTapCsv = orig; Object.assign(cdsHost, keep);
      return { calls, switched: calls.length === 2 && calls[0] !== calls[1], gotEmpty: /yCat_1355/.test(txt), err };
    });
    check(channel, "Spiegelserver: Datenbankfehler von VizieR gilt nicht als leeres Ergebnis", mir.skipped || (mir.switched && mir.gotEmpty && !mir.err), JSON.stringify(mir));

    // Ausfall aller SIMBAD-Server: das ist ein Fehler ("Server antworten nicht") und keine leere
    // Trefferliste - sonst meldet die App "keine Objekte in diesem Feld". Liefert wenigstens eine
    // der drei Teilabfragen, zaehlt deren Ergebnis
    const dn = await page.evaluate(async () => {
      const orig = window.fetchTapCsv, keep = { ...cdsHost };
      const out = {};
      let calls = 0;
      window.fetchTapCsv = async () => { calls++; throw new TypeError("Failed to fetch"); };
      const t0 = performance.now();
      try { await querySimbad(83.8, -5.4, 1); out.allFail = "keine Ausnahme"; } catch (e) { out.allFail = e.allDown === true ? "allDown" : "Fehler ohne Kennung"; }
      out.ms = Math.round(performance.now() - t0); out.calls = calls;
      // Zeitlimit: derselbe Server wird in der zweiten Runde nicht noch einmal abgewartet
      const hosts = [];
      window.fetchTapCsv = async (url) => { const h = new URL(url).host; hosts.push(h); if (/harvard/.test(h)) throw Object.assign(new Error("Timeout"), { timeout: true }); throw new TypeError("Failed to fetch"); };
      try { await fetchCds("simbad", "/x"); } catch (e) { out.slowDown = e.allDown === true; }
      out.harvard = hosts.filter((h) => /harvard/.test(h)).length; out.tries = hosts.length;
      // eine Teilabfrage liefert: Ergebnis zaehlt, keine Ausnahme
      let n = 0;
      window.fetchTapCsv = async () => { n++; if (n % 3 !== 1) throw new TypeError("Failed to fetch"); return 'main_id,ra,dec,otype_txt,majaxis,id\n"M  42",83.82,-5.39,"HII",66,"M  42"\n'; };
      try { out.partial = (await querySimbad(83.8, -5.4, 1)).map((o) => o.id).join(","); } catch (e) { out.partial = "Ausnahme: " + e.message; }
      window.fetchTapCsv = orig; Object.assign(cdsHost, keep);
      return out;
    });
    check(channel, "Ausfall aller SIMBAD-Server gilt als Fehler, nicht als leeres Feld",
      dn.allFail === "allDown" && dn.slowDown === true && dn.harvard === 1 && dn.tries === 5 && /M\s*42/.test(dn.partial), JSON.stringify(dn));

    // Ausweichquelle (ab Alpha a16): antwortet kein SIMBAD-Server, kommen die Objektnamen aus
    // NGC 2000.0 und Sharpless bei VizieR. Messier-Nummern werden zugeordnet, Einzelsterne
    // entfallen, Sharpless-Dubletten bekannter Nebel entfallen, und fuenf Minuten lang wird
    // SIMBAD nicht erneut gefragt
    const fb = await page.evaluate(async () => {
      if (typeof queryFieldObjects !== "function") return { skipped: true };
      const orig = window.fetchTapCsv, keep = { ...cdsHost }, keepDown = simbadDownAt;
      const tab = (cols, rows) => cols.join("\t") + "\n" + cols.map(() => "x").join("\t") + "\n" + cols.map(() => "-----").join("\t") + "\n" + rows.map((r) => r.join("\t")).join("\n") + "\n\n";
      const ngc = "#RESOURCE=yCat_7118\n#Table\tVII_118_ngc2000:\n" + tab(["_RAJ2000", "_DEJ2000", "Name", "Type", "size", "mag"], [
        ["083.8502", " -5.4500", " 1976", " Nb", " 66.0", " 4.0"], ["083.9002", " -5.2667", " 1982", " Nb", " 20.0", " 9.0"],
        ["083.8752", " -4.8667", " 1977", " Nb", " 20.0", ""], ["083.8002", " -4.4333", " 1981", " OC", " 25.0", " 4.6"],
        ["083.9000", " -5.5000", " 1990", " *", "", ""], ["084.2000", " -5.9000", "I 430", " Nb", " 11.0", ""]]);
      const sh = "#RESOURCE=yCat_7020\n#Table\tVII_20_catalog:\n" + tab(["_RAJ2000", "_DEJ2000", "Sh2", "Diam"], [
        ["083.727577", " -5.466568", " 281", "  60"], ["083.834046", " -4.800897", " 279", "  20"], ["084.900000", " -4.700000", " 999", "  30"], ["084.900000", " -5.600000", " 998", " 120"]]);
      let simbad = 0;
      window.fetchTapCsv = async (url) => {
        const h = new URL(url).host;
        if (/simbad/.test(h)) { simbad++; throw new TypeError("Failed to fetch"); }
        if (!/harvard/.test(h)) throw new TypeError("Failed to fetch");
        return /VII%2F118|VII\/118/.test(url) ? ngc : sh;
      };
      const out = {};
      try {
        simbadDownAt = 0;
        const stages = [];
        const r1 = await queryFieldObjects(83.82, -5.39, 1, () => stages.push("alt"));
        out.alt = r1.alt; out.ids = r1.objs.map((o) => `${o.id}:${o.sizeArcmin}`).join(" | "); out.stages = stages.length; out.simbad1 = simbad;
        const r2 = await queryFieldObjects(83.82, -5.39, 1);
        out.alt2 = r2.alt; out.simbad2 = simbad - out.simbad1;
        // ganze Erkennung ueber den Knopf: Quelle, Statuszeile, Hauptobjekt, keine Stern-Marker
        document.getElementById("btnObjects").click();
        for (let i = 0; i < 300 && document.getElementById("btnObjects").disabled; i++) await new Promise((r) => setTimeout(r, 100));
        out.src = state.objSource; out.key = objStatusMsg && objStatusMsg.key; out.main = state.objInfo && state.objInfo.id;
        out.stars = (state.objChoices || []).filter((o) => o.star).length; out.n = (state.objChoices || []).length;
        // scheitert auch VizieR, gilt der SIMBAD-Fehler (Ausfall), keine leere Liste
        window.fetchTapCsv = async () => { throw new TypeError("Failed to fetch"); };
        simbadDownAt = 0;
        try { await queryFieldObjects(83.82, -5.39, 1); out.both = "keine Ausnahme"; } catch (e) { out.both = e.allDown === true ? "allDown" : "Fehler ohne Kennung"; }
      } catch (e) { out.err = e.message; }
      window.fetchTapCsv = orig; Object.assign(cdsHost, keep); simbadDownAt = keepDown;
      return out;
    });
    check(channel, "Ausweichquelle fuer Objektnamen (NGC 2000.0, Sharpless), wenn SIMBAD ausfaellt",
      fb.skipped || (!fb.err && fb.alt === true && fb.ids === "M 42:85 | SH 2-999:30 | NGC 1981:25 | M 43:20 | NGC 1977:20 | IC 430:11 | SH 2-998:0" &&
        fb.stages === 1 && fb.simbad1 > 0 && fb.alt2 === true && fb.simbad2 === 0 && fb.src === "vizier" && fb.key === "objFoundAlt" && fb.main === "M 42" && fb.stars === 0 && fb.n >= 4 && fb.both === "allDown"),
      fb.skipped ? "noch nicht in diesem Kanal (uebersprungen)" : JSON.stringify(fb));

    // Gaia-Abgleich gegen den echten Server
    if (NETWORK) {
      const gaiaRun = async () => {
        await page.evaluate(() => { applyFlightPreset("cineKubrick"); document.getElementById("btnGaia").click(); });
        await page.waitForFunction(() => !document.getElementById("btnGaia").disabled &&
          !/Gaia-Katalog ab|Querying/.test(document.getElementById("gaiaStatus").textContent), null, { timeout: 300000 });
        const g = await page.evaluate(() => ({ info: state.gaiaInfo, status: document.getElementById("gaiaStatus").textContent }));
        return { g, ratio: g.info ? g.info.matched / Math.max(1, g.info.total) : 0 };
      };
      // Der Katalogserver gehoert nicht zur App und antwortet unter Last
      // zeitweise lueckenhaft (derselbe Lauf: ein Kanal 99 %, der naechste
      // fast nichts). Ein einzelner Aussetzer ist kein Befund: einmal
      // wiederholen, erst zwei Fehlschlaege zaehlen
      let { g, ratio } = await gaiaRun();
      let tries = 1;
      if (ratio < 0.5) {
        await page.waitForTimeout(10000);
        ({ g, ratio } = await gaiaRun());
        tries = 2;
      }
      // Schwelle bewusst niedrig: einzelne Kacheln scheitern, wenn CDS unter
      // Last ist (Ausweichserver braucht laenger) - ein echter Defekt liegt
      // deutlich darunter (vor dem CORS-Fix: 0 %)
      check(channel, "Gaia-Abgleich >= 50 % (echter Server)", ratio >= 0.5,
        (g.info ? `${g.info.matched}/${g.info.total} (${Math.round(ratio * 100)} %)` : g.status) + (tries > 1 ? " | 2. Versuch" : ""));
      // Objekt-Erkennung gegen den echten Server: SIMBAD in Strassburg oder,
      // wenn der ausfaellt, einer der Spiegel (Harvard, IDIA)
      await page.evaluate(() => document.getElementById("btnObjects").click());
      await page.waitForFunction(() => !document.getElementById("btnObjects").disabled, null, { timeout: 300000 });
      const ob = await page.evaluate(() => ({ ids: (state.objChoices || []).map((o) => o.id),
        status: document.getElementById("objStatus").textContent, host: typeof cdsHost !== "undefined" ? cdsHost : null, src: state.objSource || "simbad",
        down: typeof objStatusMsg !== "undefined" && !!objStatusMsg && /^obj(Down|SrvErr|NetErr)$/.test(objStatusMsg.key) }));
      // SIMBAD gehoert nicht zur App. Antwortet keiner der drei Server (wie am 23.12.2026), ist
      // das kein Befund der App - sie muss es nur als Ausfall melden statt als leeres Feld
      check(channel, "Objekt-Erkennung findet M 42 (SIMBAD, Spiegel oder Ausweichkataloge)", ob.ids.includes("M 42") || ob.down,
        (ob.down ? "SIMBAD nicht erreichbar, als Ausfall gemeldet (uebersprungen) | " : `Quelle ${ob.src} | `) +
        `${ob.ids.slice(0, 6).join(", ")} | ${ob.status} | Server ${JSON.stringify(ob.host)}`);
    }

    // Offline-Export (2 s, klein): liefert eine Datei
    const exp = await page.evaluate(async () => {
      state.duration = 2; state.superSample = false;
      const ok = await exportOffline(320, 180, 24);
      for (let i = 0; i < 100 && ok && window.__savedBlob === null; i++) await new Promise((r) => setTimeout(r, 100));
      return { ok, size: window.__savedBlob, status: document.getElementById("exportStatus").textContent };
    });
    // die Fertig-Meldung nennt die Bildrate des Exports (hier 24), nicht fest 30
    check(channel, "Offline-Export liefert Datei, Meldung nennt die gewaehlte Bildrate", exp.ok === false || (exp.size > 2000 && /\b24 fps\)/.test(exp.status)),
      exp.ok === false ? "kein WebCodecs (uebersprungen)" : `${exp.size} Bytes | ${exp.status}`);

    // Exportgroessen: 21:9 in 4K waere 5040 x 2160 - so breit kodiert H.264 nicht, der Export
    // fiel still auf WebM zurueck. Die laengere Kante bleibt deshalb bei 3840 px
    const dm = await page.evaluate(async () => {
      const res = document.getElementById("ctlRes"), keepRes = res.value;
      const keepBtn = document.querySelector("#aspectBtns button.active");
      const pick = (asp, r) => {
        document.querySelector(`#aspectBtns button[data-aspect="${asp}"]`).click();
        res.value = r; res.dispatchEvent(new Event("change", { bubbles: true }));
        return exportDims();
      };
      const dims = {};
      for (const [asp, r] of [["21:9", "2160"], ["21:9", "1080"], ["16:9", "2160"], ["9:16", "2160"], ["1:1", "2160"]]) dims[asp + "@" + r] = pick(asp, r).join("x");
      const [w, h] = pick("21:9", "2160");
      let h264 = null;
      if (typeof VideoEncoder !== "undefined") {
        const ok = async (cw, ch) => { try { return (await VideoEncoder.isConfigSupported({ codec: "avc1.640033", width: cw, height: ch, framerate: 30, bitrate: 30e6 })).supported; } catch { return false; } };
        h264 = { uhd: await ok(3840, 2160), wide: await ok(w, h), alt: await ok(5040, 2160) };
      }
      res.value = keepRes; res.dispatchEvent(new Event("change", { bubbles: true }));
      if (keepBtn) keepBtn.click();
      return { dims, h264 };
    });
    check(channel, "Export 21:9 in 4K passt in H.264 (MP4 statt WebM)",
      dm.dims["21:9@2160"] === "3840x1646" && dm.dims["21:9@1080"] === "2520x1080" && dm.dims["16:9@2160"] === "3840x2160" &&
      dm.dims["9:16@2160"] === "2160x3840" && dm.dims["1:1@2160"] === "2160x2160" && (!dm.h264 || !dm.h264.uhd || dm.h264.wide),
      JSON.stringify(dm));

    // Seit dem Release vom 23.12.2026 in allen drei Kanaelen (vorher nur Alpha und Beta)
    {
      const a = await page.evaluate(async () => ({
        film: !!document.getElementById("ctlHalation") && !!document.getElementById("ctlAnamorph") && !document.getElementById("ctlDof"),
        sw: !!(await navigator.serviceWorker.getRegistration()),
        canvasLabel: document.getElementById("glcanvas").getAttribute("aria-label"),
        obj: typeof objSeg !== "undefined" && !!objSeg && !!texObjF && state.obj3d === true,
      }));
      check(channel, "Film-Regler, Service Worker, Canvas-Name", a.film && a.sw && !!a.canvasLabel, JSON.stringify(a));
      // Wolken-Objekte: aufgebaut, Ruhebild = Foto (gegen die klassische Engine), Flugbild ohne GL-Fehler
      const o = await page.evaluate(async () => {
        const grab = () => { const px = new Uint8Array(640 * 360 * 4); gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
        const set = (on) => { const el = document.getElementById("ctlObj3d"); el.checked = on; el.dispatchEvent(new Event("change", { bubbles: true })); };
        canvas.width = 640; canvas.height = 360;
        applyFlightPreset("nebGentle");
        const sc = state.starCount;
        state.starCount = 0;
        set(true); render(0); gl.finish(); const a = grab();
        render(state.duration / 4); gl.finish(); const err = gl.getError(); const m = grab();
        set(false); state.vol = false; render(0); gl.finish(); const b = grab();
        set(true); state.vol = true; state.starCount = sc;
        let d = 0, mv = 0;
        for (let i = 0; i < a.length; i += 4) { d += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); mv += Math.abs(a[i] - m[i]); }
        return { built: !!objSeg && !!texObjF, isles: objSeg ? objSeg.nIsle : 0, restDiff: d / (640 * 360 * 3), moved: mv / (640 * 360), err };
      });
      check(channel, "Wolken-Objekte (Ruhebild = Foto, Flug rendert)", a.obj && o.built && o.err === 0 && o.restDiff < 1.5 && o.moved > 0.05, JSON.stringify(o));
      // Relief (nur in Kanaelen, die den Regler schon haben): Staubgebiete treten im Flug hervor,
      // das Ruhebild bleibt das Foto, bei 0 ist alles wie ohne Relief
      if (await page.evaluate(() => !!document.getElementById("ctlObjRelief"))) {
        const r = await page.evaluate(async () => {
          const grab = () => { const px = new Uint8Array(640 * 360 * 4); gl.readPixels(0, 0, 640, 360, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
          const keep = { w: canvas.width, h: canvas.height, v: $("ctlObjRelief").value };
          // Regler setzen und warten, bis Zerlegung und Tiefenfeld dazu passen (der Neuaufbau laeuft verzoegert)
          const set = async (v) => {
            const el = $("ctlObjRelief"); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true }));
            for (let k = 0; k < 100; k++) {
              render(0);
              if (objSeg && objSeg.flip === objSegSig() && objFieldSig === objFieldSignature()) {
                // auch verzoegerte Sternpuffer (Sternzahl 0) abwarten, sonst unterscheiden sich die Bilder nur darin
                await new Promise((res) => setTimeout(res, 400));
                render(0);
                return true;
              }
              await new Promise((res) => setTimeout(res, 100));
            }
            return false;
          };
          const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++; return n; };
          canvas.width = 640; canvas.height = 360;
          applyFlightPreset("nebGentle");
          const sc = state.starCount;
          state.starCount = 0;
          const tm = state.duration / 2;
          // Ruhebild: Kamera ohne Zoom und ohne Neigung (dann darf die Tiefe nichts verschieben),
          // unabhaengig davon, was vorherige Pruefungen am Flug verstellt haben
          const realCam = camAt, tilt = [state.tiltX, state.tiltY];
          const rest = () => {
            camAt = (t) => ({ ...realCam(t), zoom: 1, tiltAddX: 0, tiltAddY: 0, driftTX: 0, driftTY: 0 });
            state.tiltX = 0; state.tiltY = 0;
            render(0); gl.finish(); const px = grab();
            camAt = realCam; state.tiltX = tilt[0]; state.tiltY = tilt[1];
            return px;
          };
          const ok0 = await set(0);
          const r0 = rest(); render(tm); gl.finish(); const m0 = grab();
          const off = objSeg.relief === null;
          const ok1 = await set(100);
          const r1 = rest(); render(tm); gl.finish(); const m1 = grab();
          let lo = 1e9, hi = -1e9, on = 0;
          if (objSeg.relief) for (const v of objSeg.relief) { if (v < lo) lo = v; if (v > hi) hi = v; if (v > 0.5) on++; }
          const out = { std: keep.v, gebaut: ok0 && ok1, aus: off, ruhe: diff(r0, r1), flug: diff(m0, m1), bereich: [+lo.toFixed(3), +hi.toFixed(3)],
            anteil: +(on / (objSeg.w * objSeg.h)).toFixed(4), projekt: "ctlObjRelief" in captureControls(), glErr: gl.getError() };
          await set(keep.v);
          state.starCount = sc; canvas.width = keep.w; canvas.height = keep.h; render(0);
          return out;
        });
        check(channel, "Relief: Standard 60, bei 0 aus, Ruhebild bleibt das Foto, im Flug treten Staubgebiete hervor, Regler steht im Projekt",
          r.std === "60" && r.gebaut && r.aus && r.ruhe === 0 && r.flug > 500 && r.bereich[0] >= 0 && r.bereich[1] <= 1.001 && r.anteil > 0 && r.anteil < 0.3 && r.projekt && r.glErr === 0,
          JSON.stringify(r));
      }
      // Export-Farbwandlung: Testfarben muessen exakt als BT.709 im begrenzten Bereich ankommen
      // (Weiss 235, Schwarz 16), auch bei Breiten, die nicht durch 8 teilbar sind
      const y = await page.evaluate(async () => {
        const conv = typeof yuvConverter === "function" ? yuvConverter() : null;
        if (!conv) return { skipped: true };
        const cols = [[255, 255, 255], [0, 0, 0], [255, 0, 0], [0, 255, 0], [0, 0, 255], [128, 128, 128]];
        const want = [[235, 128, 128], [16, 128, 128], [63, 102, 240], [173, 42, 26], [32, 240, 118], [126, 128, 128]];
        let worst = 0, cs = null;
        for (const [w, h] of [[96, 36], [90, 50]]) {
          const c = document.createElement("canvas"); c.width = w; c.height = h;
          const x = c.getContext("2d");
          cols.forEach((k, i) => { x.fillStyle = `rgb(${k[0]},${k[1]},${k[2]})`; x.fillRect(i * 14, 0, i === 5 ? w : 14, h); });
          if (!conv.resize(w, h)) return { fail: "resize " + w };
          const vf = conv.frame(c, { timestamp: 0 });
          if (!vf) return { fail: "frame " + w };
          cs = vf.colorSpace.toJSON();
          const buf = new Uint8Array(vf.allocationSize());
          const lay = await vf.copyTo(buf);
          vf.close();
          cols.forEach((k, i) => {
            const px = i * 14 + 6, py = h - 4;   // untere Zeilen: prueft zugleich die Zeilenreihenfolge nicht (einfarbig), Spalten schon
            const got = [
              buf[lay[0].offset + py * lay[0].stride + px],
              buf[lay[1].offset + (py >> 1) * lay[1].stride + (px >> 1)],
              buf[lay[2].offset + (py >> 1) * lay[2].stride + (px >> 1)],
            ];
            for (let j = 0; j < 3; j++) worst = Math.max(worst, Math.abs(got[j] - want[i][j]));
          });
          // Zeilenreihenfolge: obere Bildhaelfte weiss, untere schwarz
          x.fillStyle = "#fff"; x.fillRect(0, 0, w, h / 2); x.fillStyle = "#000"; x.fillRect(0, h / 2, w, h / 2);
          const v2 = conv.frame(c, { timestamp: 0 });
          const b2 = new Uint8Array(v2.allocationSize());
          const l2 = await v2.copyTo(b2);
          v2.close();
          if (b2[l2[0].offset + 2 * l2[0].stride + 5] !== 235 || b2[l2[0].offset + (h - 3) * l2[0].stride + 5] !== 16) return { fail: "Zeilen " + w };
        }
        return { worst, cs };
      });
      check(channel, "Export-Farbwandlung (BT.709, begrenzter Bereich)", y.skipped || (!y.fail && y.worst <= 1 && y.cs && y.cs.fullRange === false && y.cs.matrix === "bt709"), JSON.stringify(y));
      // Film & Farbe (a12): Flares aus dem Bild, Weissabgleich, Titelkarte im Hochformat,
      // und alte Werte entfernter Regler duerfen nichts brechen
      const f = await page.evaluate(async () => {
        const grab = (w, h) => { const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
        const mean = (px) => { const m = [0, 0, 0]; for (let i = 0; i < px.length; i += 4) { m[0] += px[i]; m[1] += px[i + 1]; m[2] += px[i + 2]; } return m.map((v) => v / (px.length / 4)); };
        canvas.width = 640; canvas.height = 360;
        applyFlightPreset("nebGentle");
        const shot = () => { render(1); gl.finish(); return grab(640, 360); };
        setCtl("ctlAnamorph", 0); const a0 = shot();
        setCtl("ctlAnamorph", 100); const a1 = shot(); const errFlare = gl.getError();
        let add = 0, less = 0;
        for (let i = 0; i < a0.length; i += 4) { const d = (a1[i] + a1[i + 1] + a1[i + 2]) - (a0[i] + a0[i + 1] + a0[i + 2]); if (d > 0) add += d; else less -= d; }
        setCtl("ctlAnamorph", 0);
        const neutral = wbGains();
        setCtl("ctlTemp", 60); const warm = mean(shot());
        setCtl("ctlTemp", -60); const cool = mean(shot());
        setCtl("ctlTemp", 0); setCtl("ctlTint", 60); const mag = mean(shot());
        setCtl("ctlTint", 0); const base = mean(shot());
        // Titelkarte 9:16 mit langem Namen: am linken und rechten Rand darf keine Schrift stehen
        // (Marker und Infokarte aus, sie duerfen bis an den Rand reichen)
        const keep = { tc: state.titleCard, cc: state.cardCustom, oi: state.objInfo, sl: state.showLabels, si: state.showInfo };
        state.titleCard = true; state.cardCustom = { name: "California Nebula" }; state.objInfo = null;
        state.showLabels = false; state.showInfo = false;
        const W = 360, H = 640, c = document.createElement("canvas"); c.width = W; c.height = H;
        const x = c.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
        drawOverlayTo(x, W, H, 2.4, camAt(2.4), 1);
        const im = x.getImageData(0, 0, W, H).data;
        let edge = 0, mid = 0;
        for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
          const v = im[(yy * W + xx) * 4];
          if (xx < W * 0.04 || xx >= W * 0.96) edge = Math.max(edge, v); else mid = Math.max(mid, v);
        }
        state.titleCard = keep.tc; state.cardCustom = keep.cc; state.objInfo = keep.oi; state.showLabels = keep.sl; state.showInfo = keep.si;
        // Alt-Daten: Projekt-Regler und Stil-Code mit entfernten Reglern
        let oldOk = true;
        try { applyControls({ ctlDof: 40, ctlFocusA: 20, ctlGrainSize: 3, ctlWeave: 50, ctlShutter: "180", ctlAnamBokeh: true, ctlTemp: 12 }); } catch (e) { oldOk = false; }
        const tempSet = document.getElementById("ctlTemp").value;
        const sc = parseStyleCode('alt: { look: "film", set: { ctlDof: 30, ctlGrainSize: 2, ctlTemp: 15 }, checks: { ctlAnamBokeh: true } },');
        try { applyStyleCode(sc); } catch (e) { oldOk = false; }
        const scTemp = document.getElementById("ctlTemp").value;
        setCtl("ctlTemp", 0);
        return { errFlare, add: Math.round(add / 1000), less: Math.round(less / 1000), neutral,
          warmRB: +(warm[0] / warm[2]).toFixed(3), coolRB: +(cool[0] / cool[2]).toFixed(3), baseRB: +(base[0] / base[2]).toFixed(3),
          magG: +(mag[1] / (mag[0] + mag[2])).toFixed(3), baseG: +(base[1] / (base[0] + base[2])).toFixed(3),
          edge, mid, oldOk, tempSet, scSet: Object.keys(sc.set).join(","), scTemp };
      });
      check(channel, "Flares kommen als Licht dazu (kein GL-Fehler)", f.errFlare === 0 && f.add > 20 && f.less < f.add * 0.05, JSON.stringify({ err: f.errFlare, add: f.add, less: f.less }));
      check(channel, "Temperatur und Toenung (neutral = 1/1/1, Richtung stimmt)",
        f.neutral.every((v) => Math.abs(v - 1) < 1e-9) && f.warmRB > f.baseRB * 1.1 && f.coolRB < f.baseRB * 0.9 && f.magG < f.baseG * 0.95,
        JSON.stringify({ warm: f.warmRB, base: f.baseRB, cool: f.coolRB, magG: f.magG, baseG: f.baseG }));
      check(channel, "Titelkarte bleibt im Hochformat im Bild", f.mid > 150 && f.edge < 60, JSON.stringify({ rand: f.edge, mitte: f.mid }));
      check(channel, "alte Projekte und Stil-Codes mit entfernten Reglern laden", f.oldOk && f.tempSet === "12" && f.scSet === "ctlTemp" && f.scTemp === "15",
        JSON.stringify({ ok: f.oldOk, temp: f.tempSet, set: f.scSet, stil: f.scTemp }));
      // Look -> Bearbeiten (a14): Gruppen und Reihenfolge wie in Lightroom, kein Regler verloren,
      // der alte Tab "film" fuehrt hierher, auf- und zugeklappte Gruppen werden gemerkt
      const lk = await page.evaluate(async () => {
        const sec = document.querySelector('section[data-tab="look"]');
        const dets = [...sec.querySelectorAll(":scope > details.adv")];
        const panels = dets.map((d) => [d.querySelector("summary").dataset.i18n, [...d.querySelectorAll("input,select")].map((e) => e.id).join(",")]);
        const subs = TAB_GROUPS.find((g) => g.id === "look").subs.map((x) => x[0]).join(",");
        const det = dets[3];
        det.open = false; await new Promise((r) => setTimeout(r, 80));
        const closed = (JSON.parse(localStorage.getItem("astrofly-panels") || "{}")).panDetail;
        det.open = true; await new Promise((r) => setTimeout(r, 80));
        const reopened = (JSON.parse(localStorage.getItem("astrofly-panels") || "{}")).panDetail;
        return { panels, subs, film: !!document.querySelector('section[data-tab="film"]'), alias: TAB_ALIAS.film, closed, reopened };
      });
      const wantPanels = [
        ["panLight", "ctlExposure,ctlContrast,ctlFilmic,ctlLift"],
        ["panColor", "ctlTemp,ctlTint,ctlSaturation,ctlSplitTone"],
        ["panEffects", "ctlStructure,ctlClarity,ctlHaze,ctlHazeTint,ctlVignette,ctlGrain,ctlBloom,ctlHalation"],
        ["panDetail", "ctlSharpen"],
        ["panOptics", "ctlAnamorph,ctlWarp,ctlMblur,ctlMblurStars,ctlLetterbox"],
        ["panScene", "ctlNebFlow,ctlExtinct,ctlRelight"],
      ];
      check(channel, "Look-Regler in Lightroom-Gruppen (Licht, Farbe, Effekte, Details, Optik)",
        JSON.stringify(lk.panels) === JSON.stringify(wantPanels) && lk.subs === "sterne,look,nebel,presets" && !lk.film && lk.alias === "look" &&
        lk.closed === false && lk.reopened === true,
        JSON.stringify({ gruppen: lk.panels.map((x) => x[0]), subs: lk.subs, film: lk.film, alias: lk.alias, zu: lk.closed, auf: lk.reopened }));
    }
    // Jeder Kanal hat seinen eigenen Service Worker und sein eigenes Manifest. Der im Root ist
    // dem Pfad nach auch fuer beta/ und alpha/ zustaendig und muss sie deshalb in Ruhe lassen
    const swc = await page.evaluate(async (channel) => {
      const want = { root: ["astrofly-live-", "AstroFly"], beta: ["astrofly-beta-", "AstroFly Beta"], alpha: ["astrofly-alpha-", "AstroFly Alpha"] }[channel];
      const src = await (await fetch("sw.js", { cache: "no-store" })).text();
      const man = await (await fetch("manifest.webmanifest", { cache: "no-store" })).json();
      const others = ["astrofly-live-", "astrofly-beta-", "astrofly-alpha-"].filter((x) => x !== want[0] && src.includes(x));
      await navigator.serviceWorker.ready;
      for (let i = 0; i < 50 && !navigator.serviceWorker.controller; i++) await new Promise((r) => setTimeout(r, 100));
      let foreign = null;
      if (channel === "root" && navigator.serviceWorker.controller) {
        await fetch("beta/BETA.md?probe=1").catch(() => null);
        await fetch("alpha/ALPHA.md?probe=1").catch(() => null);
        foreign = [];
        for (const k of await caches.keys()) {
          if (!k.startsWith("astrofly-live-")) continue;
          for (const r of await (await caches.open(k)).keys()) if (/\/(beta|alpha)\//.test(new URL(r.url).pathname)) foreign.push(r.url);
        }
      }
      const shell = (await caches.keys()).filter((k) => k.startsWith(want[0] + "shell-"));
      return { prefix: src.includes(want[0]), others, name: man.name, wantName: want[1], controlled: !!navigator.serviceWorker.controller, shell: shell.length, foreign,
        icons: (await Promise.all(man.icons.map((ic) => fetch(ic.src).then((r) => r.ok).catch(() => false)))).every(Boolean) };
    }, channel);
    check(channel, "Service Worker und Manifest gehoeren zum Kanal, fremde Kanaele bleiben unberuehrt",
      swc.prefix && swc.others.length === 0 && swc.name === swc.wantName && swc.controlled && swc.shell === 1 && swc.icons && (swc.foreign === null || swc.foreign.length === 0),
      JSON.stringify(swc));

    {
      // --- Sicherungsdatei: Projekte und eigene Presets als Datei, hin und zurueck
      const bk = await page.evaluate(async () => {
        const sha = async (blob) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))]
          .map((b) => b.toString(16).padStart(2, "0")).join("");
        const all = async () => {
          const db = await projectDb();
          const tx = db.transaction(["meta", "data"]);
          const [metas, datas, keys] = await Promise.all([idbReq(tx.objectStore("meta").getAll()),
            idbReq(tx.objectStore("data").getAll()), idbReq(tx.objectStore("data").getAllKeys())]);
          const byId = new Map(keys.map((k, i) => [k, datas[i]]));
          return metas.sort((a, b) => a.date - b.date).map((m) => ({ meta: m, data: byId.get(m.id) }));
        };
        const wipe = async () => {
          const db = await projectDb();
          await new Promise((ok, no) => { const tx = db.transaction(["meta", "data"], "readwrite");
            tx.objectStore("meta").clear(); tx.objectStore("data").clear(); tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
          localStorage.removeItem(UP_KEY);
        };
        // Fingerabdruck eines Projekts: Dateien als Hash, Zahlenfelder mit Typ, Sonderwerte lesbar
        const print = async (v) => {
          if (v instanceof Blob) return { file: await sha(v), name: v.name, type: v.type, lm: v.lastModified, size: v.size };
          if (ArrayBuffer.isView(v)) return { ta: v.constructor.name, vals: Array.from(v).map(String).join(",") };
          if (v instanceof Map) return { map: await print([...v]) };
          if (v instanceof Set) return { set: await print([...v]) };
          if (v instanceof Date) return { date: v.getTime() };
          if (typeof v === "number" && !Number.isFinite(v)) return { num: String(v) };
          if (Array.isArray(v)) return Promise.all(v.map(print));
          if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v).sort()) o[k] = await print(v[k]); return o; }
          return v;
        };
        await wipe();
        // 1) echtes Projekt aus der geladenen Demo, ueber den normalen Speichern-Weg
        $("projName").value = "Sicherung Demo";
        await saveProject();
        // 2) kuenstliches Projekt mit allem, was die Datei tragen muss
        const bytes = new Uint8Array(300000);
        for (let i = 0; i < bytes.length; i++) bytes[i] = (i * 31 + (i >> 8) * 7) & 255;
        const db = await projectDb();
        await new Promise((ok, no) => {
          const tx = db.transaction(["meta", "data"], "readwrite");
          const rq = tx.objectStore("meta").add({ name: "Kunst / Projekt: 1", date: 1700000000000, thumb: "data:image/jpeg;base64,AAAA", starlessName: "a.fit", starsName: null });
          rq.onsuccess = () => tx.objectStore("data").put({
            controls: { ctlZoom: "1.5", ctlFlipH: true }, aspect: "9:16",
            files: { starless: new File([bytes], "a.fit", { type: "application/fits", lastModified: 1690000000000 }), stars: null, depth: new Blob([bytes.subarray(0, 999)], { type: "image/png" }) },
            extra: { waypoints: [{ x: 0.1, y: -0.2, via: null, curve: [0.2, 0.4] }], seed: 7, wcs: { crval: [83.82, -5.39], cd: [[1e-4, 0], [0, 1e-4]] },
              gaiaDepth: new Float32Array([0.5, -1.25, NaN, 3e20]), gaiaColorRGB: new Uint8Array([1, 2, 255]), gaiaPM: new Float64Array([1e-9, -2.5]),
              buf: new Uint16Array([65535, 1, 0]).buffer, odd: { $file: "kein Verweis", nan: NaN, inf: -Infinity, when: new Date(86400000),
                m: new Map([["a", new Int16Array([-3, 3])]]), st: new Set([1, "zwei"]) }, leer: [], nul: null },
          }, rq.result);
          tx.oncomplete = ok; tx.onerror = () => no(tx.error);
        });
        localStorage.setItem(UP_KEY, JSON.stringify({ "Mein Flug": { groups: ["camera"], values: { [USER_PRESET_GROUPS.camera[0]]: "5" }, aspect: null } }));
        const before = await print(await all());
        const b = await backupBuild({ presets: true });
        const one = await backupBuild({ ids: [(await all())[0].meta.id] });
        await wipe();
        const file = new File([b.blob], "sicherung.astrofly");
        const r1 = await backupImport(file);
        const after = await print(await all());
        const r2 = await backupImport(file);
        const strip = (list) => JSON.stringify(list.map((p) => ({ ...p, meta: { ...p.meta, id: 0 } })));
        // 3) kaputte und fremde Dateien
        const fail = async (f) => { try { await backupImport(f); return "kein Fehler"; } catch (e) { return e.i18n || ("? " + e.message); } };
        const craft = (man, parts = []) => {
          const json = new TextEncoder().encode(JSON.stringify(man));
          const head = new Uint8Array(20); head.set(new TextEncoder().encode("ASTROFLY-BACKUP\n")); new DataView(head.buffer).setUint32(16, json.length, true);
          return new File([head, json, ...parts], "x.astrofly");
        };
        const errs = {
          text: await fail(new File(["Das ist keine Sicherungsdatei, sondern ein Text."], "a.txt")),
          cut: await fail(new File([b.blob.slice(0, b.blob.size - 10)], "cut.astrofly")),
          newer: await fail(craft({ format: "astrofly-backup", version: 99, projects: [], parts: [] })),
          ref: await fail(craft({ format: "astrofly-backup", version: 1, parts: [],
            projects: [{ meta: { name: "X", date: 5 }, data: { controls: {}, extra: {}, files: { starless: { $file: 3, name: "a.jpg" } } } }] })),
          noimg: await fail(craft({ format: "astrofly-backup", version: 1, parts: [],
            projects: [{ meta: { name: "Y", date: 6 }, data: { controls: {}, extra: {}, files: { starless: "text" } } }] })),
        };
        const countAfterErrs = (await all()).length;
        // 4) fremde Inhalte werden beim Laden bereinigt: Presets tragen nur bekannte Regler,
        //    ein Vorschaubild ist nie eine Adresse im Netz
        const camId = USER_PRESET_GROUPS.camera[0];
        const rc = await backupImport(craft({ format: "astrofly-backup", version: 1, parts: [5],
          presets: { "Mein Flug": { groups: ["camera"], values: { [camId]: "99" } },
            Fremd: { groups: ["camera", "gibtsnicht"], values: { [camId]: "3", ctlGibtsNicht: "1", gaiaCatalog: [1, 2, 3] }, aspect: '9:16"]', bild: "data:image/png;base64,AAAA", wcs: { a: 1 } },
            Kaputt: "text", __proto__x: { groups: [], values: {} } },
          projects: [{ meta: { name: "Fremdes Projekt", date: 7, thumb: "https://example.com/zaehler.png", id: 1 },
            data: { controls: {}, extra: {}, files: { starless: { $file: 0, name: "f.jpg", type: "image/jpeg" } } } }] }, [new Uint8Array(5)]));
        const ups = userPresets();
        const foreign = (await all()).find((p) => p.meta.name === "Fremdes Projekt");
        // 5) das echte Projekt laedt aus der zurueckgespielten Sicherung
        const demoId = (await all()).find((p) => p.meta.name === "Sicherung Demo").meta.id;
        await loadProject(demoId);
        const loaded = $("projStatus").textContent === t("projLoaded", "Sicherung Demo") && !!state.starless && state.starless.width > 1000;
        return { r1, r2, same: strip(before) === strip(after), n: before.length, size: b.blob.size, oneN: one.projects, onePresets: one.presets, oneName: one.name,
          presetsBack: JSON.stringify(Object.keys(JSON.parse(localStorage.getItem(UP_KEY) || "{}")).sort()), errs, countAfterErrs, rc,
          keep: ups["Mein Flug"].values[camId], fremd: JSON.stringify(ups.Fremd), kaputt: "Kaputt" in ups, thumb: foreign && foreign.meta.thumb, loaded };
      });
      check(channel, "Sicherungsdatei: Projekte und Presets kommen unveraendert zurueck, Doppeltes wird uebersprungen",
        bk.n === 2 && bk.same && bk.r1.added === 2 && bk.r1.skipped === 0 && bk.r1.presets === 1 && bk.r2.added === 0 && bk.r2.skipped === 2 && bk.r2.presets === 0 &&
        bk.oneN === 1 && bk.onePresets === 0 && bk.loaded,
        JSON.stringify({ projekte: bk.n, gleich: bk.same, erst: bk.r1, nochmal: bk.r2, einzeln: [bk.oneN, bk.onePresets, bk.oneName], laedt: bk.loaded, mb: (bk.size / 1048576).toFixed(1) }));
      check(channel, "Sicherungsdatei: fremde, abgeschnittene und neuere Dateien werden abgelehnt, nichts wird halb uebernommen",
        bk.errs.text === "projImportBad" && bk.errs.cut === "projImportCut" && bk.errs.newer === "projImportNewer" && bk.errs.ref === "projImportBad" &&
        bk.errs.noimg === "projImportBad" && bk.countAfterErrs === 2, JSON.stringify({ ...bk.errs, projekte: bk.countAfterErrs }));
      const camIdWant = await page.evaluate(() => USER_PRESET_GROUPS.camera[0]);
      check(channel, "Sicherungsdatei: geladene Presets tragen nur bekannte Regler, Vorhandenes bleibt, Vorschaubild nie aus dem Netz",
        bk.rc.added === 1 && bk.rc.presets === 1 && bk.keep === "5" && bk.fremd === JSON.stringify({ groups: ["camera"], values: { [camIdWant]: "3" }, aspect: null }) &&
        bk.kaputt === false && bk.thumb === "", JSON.stringify({ ergebnis: bk.rc, behalten: bk.keep, fremd: bk.fremd, vorschau: bk.thumb }));

      // --- derselbe Weg ueber die Knoepfe im Projekte-Tab, danach Neustart der Seite
      const viaUi = await (async () => {
        const b64 = await page.evaluate(async () => {
          const db = await projectDb();
          await new Promise((ok, no) => { const tx = db.transaction(["meta", "data"], "readwrite");
            const st = tx.objectStore("meta"); const rq = st.getAll();
            rq.onsuccess = () => { for (const m of rq.result) if (m.name === "Fremdes Projekt") { st.delete(m.id); tx.objectStore("data").delete(m.id); } };
            tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
          await rebuildProjectList();
          window.__bkBlob = null;
          window.saveBlob = (blob, name) => { window.__bkBlob = blob; window.__bkName = name; };
          $("btnProjBackup").click();
          for (let i = 0; i < 1200 && !window.__bkBlob; i++) await new Promise((r) => setTimeout(r, 50));
          const status = $("projStatus").textContent;
          const bytes = new Uint8Array(await window.__bkBlob.arrayBuffer());
          let bin = ""; for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
          const cards = document.querySelectorAll("#projGrid .projcard").length;
          const fileBtns = [...document.querySelectorAll("#projGrid .projbtns button")].filter((x) => x.textContent === t("projExportBtn")).length;
          // alles loeschen: die Sicherung ist jetzt das Einzige, was bleibt
          await new Promise((ok, no) => { const tx = db.transaction(["meta", "data"], "readwrite");
            tx.objectStore("meta").clear(); tx.objectStore("data").clear(); tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
          localStorage.removeItem(UP_KEY);
          await rebuildProjectList();
          return { b64: btoa(bin), status, name: window.__bkName, cards, fileBtns, empty: document.querySelectorAll("#projGrid .projcard").length };
        });
        await page.setInputFiles("#fileProjImport", { name: b64.name, mimeType: "application/octet-stream", buffer: Buffer.from(b64.b64, "base64") });
        await page.waitForFunction(() => document.querySelectorAll("#projGrid .projcard").length === 2, null, { timeout: 90000 });
        const st2 = await page.evaluate(() => ({ status: $("projStatus").textContent, want: t("projImportDone", 2, 0, 2) }));
        await page.reload({ waitUntil: "load" });
        await page.waitForTimeout(800);
        const re = await page.evaluate(async () => {
          const db = await projectDb();
          const tx = db.transaction(["meta", "data"]);
          const [metas, datas] = await Promise.all([idbReq(tx.objectStore("meta").getAll()), idbReq(tx.objectStore("data").getAll())]);
          const art = datas.find((d) => d.files.starless.name === "a.fit");
          const bytes = new Uint8Array(await art.files.starless.arrayBuffer());
          let ok = bytes.length === 300000;
          for (let i = 0; ok && i < bytes.length; i += 997) ok = bytes[i] === ((i * 31 + (i >> 8) * 7) & 255);
          const id = metas.find((m) => m.name === "Sicherung Demo").id;
          await loadProject(id);
          return { n: metas.length, bytesOk: ok, presets: Object.keys(userPresets()).length,
            loaded: $("projStatus").textContent === t("projLoaded", "Sicherung Demo") && !!state.starless };
        });
        return { name: b64.name, status1: b64.status, cards: b64.cards, fileBtns: b64.fileBtns, empty: b64.empty, importOk: st2.status === st2.want, status2: st2.status, ...re };
      })();
      check(channel, "Sicherungsdatei ueber die Knoepfe: speichern, alles loeschen, laden, nach Neustart noch da und ladbar",
        /^AstroFly-backup-\d{4}-\d\d-\d\d\.astrofly$/.test(viaUi.name) && viaUi.cards === 2 && viaUi.fileBtns === 2 && viaUi.empty === 0 && viaUi.importOk &&
        viaUi.n === 2 && viaUi.bytesOk && viaUi.presets === 2 && viaUi.loaded, JSON.stringify(viaUi));

      // --- Umzugshinweis: nur an der alten Adresse, vorher als Ankuendigung, nachher mit dem Weg zur neuen
      // die neue Adresse behaelt den Kanal: Root ohne Zusatz, beta/ und alpha/ mit
      const mvSub = channel === "root" ? "" : channel + "/";
      const mvAddr = "astrofly.michaeldoehler.com" + (mvSub ? "/" + channel : "");
      const mv = await (async () => {
        const out = {};
        const snap = () => page.evaluate(() => ({ kind: moveKind, shown: !$("moveBanner").hidden, text: $("moveText").textContent,
          backup: !$("btnMoveBackup").hidden, open: !$("btnMoveOpen").hidden, later: !$("btnMoveLater").hidden }));
        out.table = await page.evaluate(() => [
          moveBannerKind({ onOldHost: false, moved: true, hasData: true, snoozeUntil: 0, now: 5 }),
          moveBannerKind({ onOldHost: true, moved: false, hasData: false, snoozeUntil: 0, now: 5 }),
          moveBannerKind({ onOldHost: true, moved: false, hasData: true, snoozeUntil: 0, now: 5 }),
          moveBannerKind({ onOldHost: true, moved: false, hasData: true, snoozeUntil: 9, now: 5 }),
          moveBannerKind({ onOldHost: true, moved: true, hasData: true, snoozeUntil: 9, now: 5 }),
          moveBannerKind({ onOldHost: true, moved: true, hasData: false, snoozeUntil: 0, now: 5 }),
        ].join(","));
        out.elsewhere = await snap();                       // Testadresse ist nicht die alte Adresse
        await page.evaluate(async () => { await navigator.serviceWorker.ready;
          for (let i = 0; i < 50 && !navigator.serviceWorker.controller; i++) await new Promise((r) => setTimeout(r, 100));
          MOVE.oldHost = location.hostname; MOVE.oldBase = "/"; localStorage.removeItem(MOVE_SNOOZE_KEY); await moveUpdate(true); });
        out.soon = await snap();
        out.target = await page.evaluate(() => moveTargetUrl());
        await page.evaluate(() => { $("btnMoveLater").click(); });
        out.snoozed = await snap();                         // schliesst sofort
        await page.evaluate(() => moveUpdate(false));
        out.snoozedStill = await snap();                    // und bleibt zu, solange vertagt
        MOVED = true;
        out.probe = await page.evaluate(async () => ({ controlled: !!navigator.serviceWorker.controller, moved: await moveProbe() }));
        await page.evaluate(() => moveUpdate(true));
        out.done = await snap();
        MOVED = false;
        await page.evaluate(() => moveUpdate(false));       // ohne neue Pruefung (z. B. offline) bleibt der Stand
        out.kept = await snap();
        await page.evaluate(async () => { window.__bkBlob = null; window.saveBlob = (blob) => { window.__bkBlob = blob; };
          $("btnMoveBackup").click(); for (let i = 0; i < 1200 && !window.__bkBlob; i++) await new Promise((r) => setTimeout(r, 50));
          await new Promise((r) => setTimeout(r, 100)); });
        out.bannerBackup = await page.evaluate(() => ({ size: window.__bkBlob ? window.__bkBlob.size : 0, status: $("moveStatus").textContent, want: !$("moveStatus").hidden }));
        await page.evaluate(async () => { const db = await projectDb();
          await new Promise((ok, no) => { const tx = db.transaction(["meta", "data"], "readwrite");
            tx.objectStore("meta").clear(); tx.objectStore("data").clear(); tx.oncomplete = ok; tx.onerror = () => no(tx.error); });
          localStorage.removeItem(UP_KEY); await moveUpdate(false); });
        out.doneEmpty = await snap();
        await page.evaluate(() => moveUpdate(true));
        out.back = await snap();
        out.seen = await page.evaluate(() => localStorage.getItem(MOVE_SEEN_KEY));
        return out;
      })();
      check(channel, "Umzugshinweis: nur an der alten Adresse, Ankuendigung laesst sich vertagen",
        mv.table === ",,soon,,done,doneEmpty" && !mv.elsewhere.shown && mv.soon.kind === "soon" && mv.soon.shown && mv.soon.backup && mv.soon.later && !mv.soon.open &&
        mv.soon.text.includes(mvAddr + ".") && mv.target === "https://astrofly.michaeldoehler.com/" + mvSub && !mv.snoozed.shown && !mv.snoozedStill.shown,
        JSON.stringify({ tabelle: mv.table, fremd: mv.elsewhere.shown, vorher: mv.soon, ziel: mv.target, vertagt: !mv.snoozed.shown, bleibtZu: !mv.snoozedStill.shown }));
      check(channel, "Umzugshinweis: Weiterleitung der alten Adresse wird durch den Service Worker hindurch erkannt",
        mv.probe.controlled && mv.probe.moved === true && mv.done.kind === "done" && mv.done.shown && mv.done.backup && mv.done.open && !mv.done.later &&
        mv.kept.kind === "done" && mv.bannerBackup.size > 100000 && mv.bannerBackup.want && mv.doneEmpty.kind === "doneEmpty" && !mv.doneEmpty.backup && mv.doneEmpty.open &&
        mv.back.kind === null && !mv.back.shown && mv.seen === null,
        JSON.stringify({ probe: mv.probe, nachher: mv.done.kind, bleibt: mv.kept.kind, sicherung: mv.bannerBackup.size, status: mv.bannerBackup.status.slice(0, 60), leer: mv.doneEmpty.kind, zurueck: mv.back.kind, merker: mv.seen }));
    }
    // Plate-Solve-Datei lesen: was Loeser wirklich schreiben, nicht nur die Form von astrometry.net
    {
      const wr = await page.evaluate(async () => {
        const raw = (s) => s.padEnd(80).slice(0, 80);
        const card = (k, v) => raw(k.padEnd(8) + "= " + (typeof v === "string" ? ("'" + v.padEnd(8) + "'") : String(v).padStart(20)));
        const block = (cards) => { let s = cards.join("") + raw("END"); while (s.length % 2880) s += " "; return new TextEncoder().encode(s); };
        const cat = (...parts) => { const o = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let off = 0; for (const p of parts) { o.set(p, off); off += p.length; } return o; };
        const base = [raw("SIMPLE  =                    T"), card("BITPIX", -32), card("NAXIS", 2), card("NAXIS1", 4000), card("NAXIS2", 3000)];
        const sol = [card("CTYPE1", "RA---TAN"), card("CTYPE2", "DEC--TAN"), raw("CRPIX1  =  1.164500000000E+003 / X of reference pixel"), card("CRPIX2", 880.5), card("CRVAL1", 83.82), card("CRVAL2", -5.39),
          card("CD1_1", 7.36e-4), card("CD1_2", -8.89e-5), card("CD2_1", 8.86e-5), card("CD2_2", 7.36e-4)];
        const hist = (n) => Array.from({ length: n }, (_, i) => raw("HISTORY step " + i + " a = b / c"));
        const text = new TextEncoder().encode([...base, ...sol].map((c) => c.trimEnd()).join("\r\n") + "\r\nEND\r\n");
        const files = {
          fits: block([...base, ...sol]),
          lang: block([...base, ...hist(3000), ...sol]),
          text,
          ini: new TextEncoder().encode("PLTSOLVD=T\r\nCRPIX1= 1.1645E+003\r\nCRPIX2= 8.805E+002\r\nCRVAL1= 8.382E+001\r\nCRVAL2=-5.39E+000\r\nCDELT1=-7.4E-004\r\nCDELT2= 7.4E-004\r\nCROTA2= 0.0\r\nCD1_1= 7.36E-004\r\nCD1_2=-8.89E-005\r\nCD2_1= 8.86E-005\r\nCD2_2= 7.36E-004\r\n"),
          dexp: block([...base, card("CTYPE1", "RA---TAN"), raw("CRPIX1  =           1.1645D+03"), raw("CRPIX2  =            8.805D+02"), raw("CRVAL1  =            8.382D+01"), raw("CRVAL2  =            -5.39D+00"),
            raw("CD1_1   =             7.36D-04"), raw("CD1_2   =            -8.89D-05"), raw("CD2_1   =             8.86D-05"), raw("CD2_2   =             7.36D-04")]),
          zweiter: cat(block([raw("SIMPLE  =                    T"), card("BITPIX", 8), card("NAXIS", 0)]),
            block([raw("XTENSION= 'BINTABLE'"), card("BITPIX", 8), card("NAXIS", 2), card("NAXIS1", 8), card("NAXIS2", 3000), card("PCOUNT", 5000), card("GCOUNT", 1), raw("ZIMAGE  =                    T"), card("ZNAXIS1", 4000), card("ZNAXIS2", 3000), ...sol])),
          dritter: cat(block([raw("SIMPLE  =                    T"), card("BITPIX", 16), card("NAXIS", 2), card("NAXIS1", 100), card("NAXIS2", 50)]), new Uint8Array(Math.ceil(100 * 50 * 2 / 2880) * 2880).fill(7),
            block([raw("XTENSION= 'IMAGE   '"), card("BITPIX", -32), card("NAXIS", 2), card("NAXIS1", 4000), card("NAXIS2", 3000), card("PCOUNT", 0), card("GCOUNT", 1), ...sol])),
          pc90: block([...base, card("CTYPE1", "RA---TAN"), card("CRPIX1", 10), card("CRPIX2", 10), card("CRVAL1", 10), card("CRVAL2", 10), card("CDELT1", -5e-4), card("CDELT2", 5e-4), card("PC1_1", 0), card("PC1_2", 1), card("PC2_1", -1), card("PC2_2", 0)]),
          proj: block([...base, card("CTYPE1", "RA---STG"), card("CTYPE2", "DEC--STG"), ...sol.slice(2)]),
          ohne: block([...base, card("RA", 83.82), card("DEC", -5.39), card("FOCALLEN", 530)]),
          png: Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]),
        };
        const out = {};
        for (const [k, bytes] of Object.entries(files)) {
          try { const w = await readWcsFile(new File([bytes], k));
            out[k] = Math.abs(w.crval1 - (k === "pc90" ? 10 : 83.82)) < 1e-9 && Math.abs(w.crpix1 - (k === "pc90" ? 10 : 1164.5)) < 1e-9
              ? "ok" + (k === "pc90" ? " " + w.cd.join(",") : "") + (k === "zweiter" ? " " + w.naxis1 + "x" + w.naxis2 : "") : "falsch " + w.crval1 + " " + w.crpix1; }
          catch (e) { out[k] = "fehler " + (e.kind || e.message) + (e.detail ? " " + e.detail : ""); }
        }
        // die Demo-Loesung (Form von astrometry.net) muss unveraendert bleiben
        const demo = await readWcsFile(new File([await (await fetch("demo/orion.wcs")).arrayBuffer()], "orion.wcs"));
        out.demo = Math.abs(demo.crval1 - 84.079) < 0.01 && demo.naxis1 === 2000 ? "ok" : "falsch";
        return { out, text: Array.from(text), ohne: Array.from(block([...base, card("OBJECT", "M 42")])) };
      });
      const want = { fits: "ok", lang: "ok", text: "ok", ini: "ok", dexp: "ok", zweiter: "ok 4000x3000", dritter: "ok", pc90: "ok 0,-0.0005,-0.0005,0", proj: "fehler proj STG", ohne: "fehler nosol", png: "fehler notfits", demo: "ok" };
      check(channel, "Plate-Solve-Leser: langer Kopf, ASTAP-Textdatei, komprimiertes FITS, D-Exponent, klare Fehlerarten",
        JSON.stringify(wr.out) === JSON.stringify(want), JSON.stringify(wr.out));
      // ueber den Knopf: Textdatei von ASTAP laedt, Datei ohne Loesung sagt, was fehlt
      await page.setInputFiles("#fileWcs", { name: "bild.wcs", mimeType: "text/plain", buffer: Buffer.from(wr.text) });
      await page.waitForFunction(() => state.wcs && state.wcs._name === "bild.wcs", null, { timeout: 20000 }).catch(() => null);
      const ui1 = await page.evaluate(() => ({ name: state.wcs && state.wcs._name, ra: state.wcs && state.wcs.crval1, status: $("gaiaStatus").textContent, want: t("gaiaWcsOk", "bild.wcs") }));
      await page.setInputFiles("#fileWcs", { name: "licht.fit", mimeType: "application/octet-stream", buffer: Buffer.from(wr.ohne) });
      await page.waitForFunction(() => !state.wcs, null, { timeout: 20000 }).catch(() => null);
      const ui2 = await page.evaluate(() => ({ wcs: !!state.wcs, status: $("gaiaStatus").textContent, want: t("gaiaWcsNoSol") }));
      check(channel, "Plate-Solve laden ueber den Knopf: ASTAP-Textdatei wird gelesen, ohne Loesung kommt eine klare Meldung",
        ui1.name === "bild.wcs" && Math.abs(ui1.ra - 83.82) < 1e-9 && ui1.status === ui1.want && !ui2.wcs && ui2.status === ui2.want,
        JSON.stringify({ geladen: ui1.name, status: ui1.status.slice(0, 50), ohne: ui2.status.slice(0, 70) }));
    }
    // Plate-Solving in der App
    {
      // --- Rechenkern ohne Netz: kuenstlicher Himmel, bekannte Lage, Katalog aus dem Speicher
      const ps = await page.evaluate(async () => {
        const rng = (seed) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
        const sky = (seed, n, ra0, dec0, radius) => { const r = rng(seed), out = [];
          while (out.length < n) { const x = (r() * 2 - 1) * radius, y = (r() * 2 - 1) * radius; if (x * x + y * y <= radius * radius) out.push(psUnproject(x, y, ra0, dec0)); }
          return out; };                                  // Reihenfolge = Helligkeit
        const shoot = (stars, c, fieldH, rotDeg, mirror, aspect, seed) => { const r = rng(seed), co = Math.cos(rotDeg * Math.PI / 180), si = Math.sin(rotDeg * Math.PI / 180), pts = [];
          stars.forEach((st, k) => { const t = psProject(st.ra, st.dec, c.ra, c.dec); if (!t) return;
            let x = (co * t[0] - si * t[1]) / fieldH, y = (si * t[0] + co * t[1]) / fieldH; if (!mirror) x = -x;
            if (Math.abs(x) > aspect / 2 || Math.abs(y) > 0.5 || r() < 0.15) return;
            pts.push({ p: [x + (r() - 0.5) * 4e-4, y + (r() - 0.5) * 4e-4], m: k + (r() - 0.5) * 60 }); });
          const real = pts.length;
          for (let i = 0; i < real * 0.1; i++) pts.push({ p: [(r() - 0.5) * aspect, r() - 0.5], m: r() * stars.length });
          return pts.sort((a, b) => a.m - b.m).map((q) => q.p); };
        const run = async (c, fieldH, rot, mirror, aspect, hintOff, seed, hintField) => {
          const all = sky(seed, 9000, c.ra, c.dec, Math.max(3, fieldH * 2.2)), img = shoot(all, c, fieldH, rot, mirror, aspect, seed + 1);
          const hp = psUnproject(hintOff * fieldH, -hintOff * fieldH * 0.5, c.ra, c.dec);
          let asked = 0;
          const fetchStars = async (ra, dec, radius) => { asked++; return all.filter((s) => { const t = psProject(s.ra, s.dec, ra, dec); return t && Math.hypot(t[0], t[1]) <= radius; }).slice(0, 1500); };
          const W = Math.round(3000 * aspect), H = 3000;
          const wcs = await psSolve({ stars: img, aspect, width: W, height: H, hint: { ra: hp.ra, dec: hp.dec, fieldH: hintField }, fetchStars });
          if (!wcs) return { solved: false, asked, stars: img.length };
          const mid = wcsPix2Sky(wcs, W / 2, H / 2);
          const errPx = Math.hypot((mid.ra - c.ra) * Math.cos(c.dec * Math.PI / 180), mid.dec - c.dec) / (fieldH / H);
          return { solved: true, asked, stars: img.length, errPx: +errPx.toFixed(2), scaleErr: +((wcs.solver.fieldH / fieldH - 1) * 100).toFixed(3), mirrored: wcs.solver.mirrored, matched: wcs.solver.matched };
        };
        const a = await run({ ra: 100, dec: 20 }, 1.5, 33, false, 1.5, 0.2, 11);              // Massstab unbekannt
        const b = await run({ ra: 359.8, dec: 62 }, 0.4, 210, true, 0.67, 0.15, 23);          // gespiegelt, Hochformat, ueber RA = 0
        const c = await run({ ra: 250, dec: -45 }, 9, 100, false, 1.5, 0.1, 37, 8);           // weites Feld mit Massstab aus dem Kopf
        // Gegenprobe: Zufallspunkte statt Sternen duerfen nie als geloest gelten
        const r = rng(5), junk = Array.from({ length: 400 }, () => [(r() - 0.5) * 1.5, r() - 0.5]);
        const cat = sky(77, 4000, 10, 10, 4);
        const fake = await psSolve({ stars: junk, aspect: 1.5, width: 4500, height: 3000, hint: { ra: 10, dec: 10 },
          fetchStars: async (ra, dec, radius) => cat.filter((s) => { const t = psProject(s.ra, s.dec, ra, dec); return t && Math.hypot(t[0], t[1]) <= radius; }).slice(0, 1500) });
        // Eingaben
        const show = (t) => { const co = psParseCoords(t); if (co) return co.ra.toFixed(3) + " " + co.dec.toFixed(3); const n = psCatalogName(t); return n ? (n.ra !== undefined ? "fest" : n.table + " " + decodeURIComponent(n.where)) : "frei"; };
        const names = ["83.82 -5.39", "05 35 17 -05 23 28", "5h35m17s -5d23m28s", "M42", "Messier 31", "M 45", "NGC 7000", "ic1396", "Sh2-155", "Pferdekopfnebel", "North America Nebula", "Barnard 33", "400 10"].map(show).join(" | ");
        const hint = psHintFromHeader({ OBJCTRA: "05 35 17", OBJCTDEC: "-05 23 28", FOCALLEN: "530", XPIXSZ: "3.76", NAXIS2: "4000" });
        const hint2 = psHintFromHeader({ RA: "83.82", DEC: "-5.39" }), hint3 = psHintFromHeader({ OBJECT: "M 42" });
        return { a, b, c, fake: fake === null, names, hint: hint && [hint.ra.toFixed(3), hint.dec.toFixed(3), hint.fieldH.toFixed(3)].join(" "), hint2: hint2 && hint2.fieldH === undefined && hint2.ra === 83.82, hint3 };
      });
      const good = (x, mir) => x.solved && x.errPx < 3 && Math.abs(x.scaleErr) < 0.5 && x.mirrored === mir && x.matched >= 15;
      check(channel, "Plate-Solving: kuenstliche Felder werden geloest (unbekannter Massstab, gespiegelt, Hochformat, weites Feld), Zufallspunkte nie",
        good(ps.a, false) && good(ps.b, true) && good(ps.c, false) && ps.c.asked === 1 && ps.fake, JSON.stringify({ a: ps.a, b: ps.b, c: ps.c, zufallAbgelehnt: ps.fake }));
      check(channel, "Plate-Solving: Eingaben (Koordinaten, Katalognummern, Eigennamen) und Hinweis aus dem FITS-Kopf",
        ps.names === "83.820 -5.390 | 83.821 -5.391 | 83.821 -5.391 | VII/118/ngc2000 Name= 1976 | VII/118/ngc2000 Name=  224 | fest | VII/118/ngc2000 Name= 7000 | VII/118/ngc2000 Name=I1396 | VII/20/catalog Sh2=155 | VII/118/ngc2000 Name=I 434 | VII/118/ngc2000 Name= 7000 | frei | frei" &&
        ps.hint === "83.821 -5.391 1.626" && ps.hint2 === true && ps.hint3 === null, JSON.stringify({ namen: ps.names, kopf: ps.hint, nurOrt: ps.hint2, ohneOrt: ps.hint3 }));
      // --- FITS ohne Loesung, aber mit Teleskop-Position: der Ort wird zum Hinweis, die Meldung zeigt auf den Knopf
      await page.evaluate(() => { state.wcs = null; state.solveHint = null; psHintUi(); $("psName").value = ""; });
      const empty = await page.evaluate(async () => { await solveImage(); return { status: $("gaiaStatus").textContent, want: t("psNeedName") }; });
      const fitsCard = (k, v) => (k.padEnd(8) + "= " + String(v).padStart(20)).padEnd(80);
      let unsolved = ["SIMPLE  =                    T".padEnd(80), fitsCard("BITPIX", -32), fitsCard("NAXIS", 2), fitsCard("NAXIS1", 4000), fitsCard("NAXIS2", 3000),
        fitsCard("RA", 83.82), fitsCard("DEC", -5.39), fitsCard("FOCALLEN", 530), "END".padEnd(80)].join("");
      while (unsolved.length % 2880) unsolved += " ";
      await page.setInputFiles("#fileWcs", { name: "licht.fit", mimeType: "application/octet-stream", buffer: Buffer.from(unsolved, "latin1") });
      await page.waitForFunction(() => !!state.solveHint, null, { timeout: 20000 }).catch(() => null);
      const hf = await page.evaluate(() => ({ hint: state.solveHint && [state.solveHint.ra, state.solveHint.dec, state.solveHint.from].join(" "), status: $("gaiaStatus").textContent, want: t("gaiaWcsNoSolHint"),
        ph: $("psName").placeholder, wantPh: t("psHintPh", "licht.fit") }));
      check(channel, "Plate-Solving: ohne Eingabe kommt die Bitte um das Objekt, ein FITS mit Teleskop-Position wird zum Hinweis",
        empty.status === empty.want && hf.hint === "83.82 -5.39 licht.fit" && hf.status === hf.want && hf.ph === hf.wantPh, JSON.stringify({ leer: empty.status.slice(0, 40), hinweis: hf.hint, meldung: hf.status.slice(0, 60), feld: hf.ph }));
      // --- echtes Bild, echter Katalogserver: das Demo-Bild ueber den Knopf loesen und mit der bekannten Loesung vergleichen
      if (NETWORK) {
        const real = await page.evaluate(async () => {
          const truth = await readWcsFile(new File([await (await fetch("demo/orion.wcs")).arrayBuffer()], "orion.wcs"));
          state.solveHint = null; psHintUi();
          $("psName").value = "M 42";
          const t0 = performance.now();
          await solveImage();
          const key = gaiaTransient && gaiaTransient.key, w = state.wcs;
          if (key !== "psSolved" || !w || !w.solver) return { key, s: Math.round((performance.now() - t0) / 1000) };
          const a = wcsPix2Sky(w, w.naxis1 / 2, w.naxis2 / 2), b = wcsPix2Sky(truth, truth.naxis1 / 2, truth.naxis2 / 2);
          const sep = Math.hypot((a.ra - b.ra) * Math.cos(b.dec * Math.PI / 180), a.dec - b.dec) * 3600;
          const fieldW = Math.sqrt(Math.abs(truth.cd[0] * truth.cd[3] - truth.cd[1] * truth.cd[2])) * truth.naxis1;
          return { key, s: Math.round((performance.now() - t0) / 1000), sep: +sep.toFixed(1), scaleErr: +((w.solver.fieldW / fieldW - 1) * 100).toFixed(3), matched: w.solver.matched, name: w._name, status: $("gaiaStatus").textContent.slice(0, 80) };
        });
        const down = real.key === "psDown" || real.key === "psNameDown";
        check(channel, "Plate-Solving: Demo-Bild mit \"M 42\" geloest wie astrometry.net (echter Katalogserver)",
          down || (real.key === "psSolved" && real.sep < 30 && Math.abs(real.scaleErr) < 0.3 && real.matched >= 40 && real.name === "AstroFly: M 42"),
          down ? "Katalogserver antworten nicht (uebersprungen)" : JSON.stringify(real));
      }
    }
    // XISF (PixInsight) direkt lesen. Die Pruefdateien unter tests/fixtures/xisf
    // stammen aus einer unabhaengigen Bibliothek (Python-Paket xisf), drei Sonderfaelle sind von Hand
    // gebaut und von ihr zurueckgelesen. Bildinhalt nach fester Formel, hier nachgerechnet
    {
      const xf = await page.evaluate(async () => {
        const W = 64, H = 48, plane = W * H;
        const smooth = (x, y, c) => (x * 7 + y * 13 + c * 29) % 251;
        const noise = (x, y, c) => (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(c, 83492791)) & 0xffff;
        const scale = { u8: (k) => k, u16: (k) => k * 257, u32: (k) => Math.fround(k * 16843009), f32: (k) => Math.fround(k / 250), f64: (k) => Math.fround(k / 250) };
        const cases = { gray_u8_plain: ["u8", 1], rgb_u16_zlib: ["u16", 3], rgb_u16_zlib_sh: ["u16", 3], rgb_u32_zlib_sh: ["u32", 3], gray_f32_lz4: ["f32", 1], rgb_f32_lz4_sh: ["f32", 3],
          rgb_f32_lz4hc_sh: ["f32", 3], gray_f64_zstd: ["f64", 1], rgb_f32_zstd_sh: ["f32", 3], rgb_u8_zlib: ["u8", 3], rgb_f32_plain_wcs: ["f32", 3], rgb_f32_zstd_sh_sub: ["f32", 3],
          rgb_u16_lz4_sh_sub_mixed: ["mixed", 3], rgb_u16_zlib_sub_mixed: ["mixed", 3], rgb_u16_normal_plain: ["u16", 3], rgb_f32_big_zlib_sh: ["f32", 3], rgba_u8_plain: ["u8", 3] };
        const load = async (name) => new Uint8Array(await (await fetch("../tests/fixtures/xisf/" + name + ".xisf")).arrayBuffer());
        const bad = [];
        let extra = {};
        for (const [name, [fmt, planes]] of Object.entries(cases)) {
          try {
            const img = decodeXisf((await load(name)).buffer, name);
            let wrong = img.width !== W || img.height !== H || img.planes !== planes ? 1 : 0;
            for (let c = 0; !wrong && c < planes; c++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
              const want = fmt === "mixed" ? (y < H / 2 ? smooth(x, y, c) : noise(x, y, c)) : scale[fmt](smooth(x, y, c));
              if (img.vals[c * plane + y * W + x] !== want) wrong++;
            }
            if (wrong) bad.push(name + ":" + wrong);
            if (name === "gray_u8_plain") { const px = img.canvas.getContext("2d").getImageData(0, 0, W, H).data; extra.canvas = [px[0], px[4 * (W - 1)], px[4 * (plane - 1)]].join(","); }
            if (name === "rgb_f32_zstd_sh") extra.hint = img.hint && !img.wcs ? img.hint.ra.toFixed(4) + " " + img.hint.dec.toFixed(4) : "fehlt";
            if (name === "rgb_f32_plain_wcs") extra.wcs = img.wcs ? img.wcs.crval1 + " " + img.wcs.crval2 + " " + img.wcs.naxis1 + "x" + img.wcs.naxis2 : "fehlt";
          } catch (e) { bad.push(name + ": " + e.message.slice(0, 50)); }
        }
        // Kopf allein (Knopf "Plate-Solve laden") und kaputte Dateien
        const asFile = async (n) => new File([await load(n)], n + ".xisf");
        const kind = async (f) => { try { const w = await readWcsFile(f); return "wcs " + w.crval1; } catch (e) { return e.kind + (e.hint ? " hint" : ""); } };
        const msg = (bytes) => { try { decodeXisf(bytes.buffer, "x"); return "kein Fehler"; } catch (e) { return e.message; } };
        const zs = await load("rgb_f32_zstd_sh");
        const codec = zs.slice(); const at = new TextDecoder("latin1").decode(codec.subarray(0, 4000)).indexOf("zstd+sh:"); codec.set(new TextEncoder().encode("zxxx"), at);
        // ueber decodeFile (Dateiendung) kommt dasselbe Bild, ohne die Pruef-Felder
        const viaFile = await decodeFile(await asFile("rgb_u16_zlib_sh"));
        return { n: Object.keys(cases).length, bad, ...extra, head: [await kind(await asFile("rgb_f32_plain_wcs")), await kind(await asFile("rgb_f32_zstd_sh")), await kind(await asFile("gray_u8_plain"))].join(" | "),
          cut: msg(zs.slice(0, zs.length - 500)) === t("xisfBroken"), other: msg(new TextEncoder().encode("SIMPLE  =" + " ".repeat(200))) === t("xisfBad"), codec: msg(codec) === t("xisfCodec", "zxxx+sh"),
          viaFile: viaFile.width + "x" + viaFile.height + " " + (viaFile.vals === undefined) };
      });
      check(channel, `XISF: alle ${xf.n} Pruefdateien richtig gelesen (zlib, LZ4, Zstandard, Byte-Shuffling, Teilbloecke, Big-Endian, verschachtelt, Alphakanal)`,
        xf.bad.length === 0 && xf.canvas === "0,194,49" && xf.viaFile === "64x48 true", JSON.stringify({ falsch: xf.bad, bild: xf.canvas, ueberDatei: xf.viaFile }));
      check(channel, "XISF: Loesung oder Bildposition aus dem Kopf, klare Meldungen bei kaputten Dateien",
        xf.hint === "83.8600 -4.7764" && xf.wcs === "83.82 -5.39 64x48" && xf.head === "wcs 83.82 | nosol hint | nosol" && xf.cut && xf.other && xf.codec,
        JSON.stringify({ hinweis: xf.hint, wcs: xf.wcs, kopf: xf.head, abgeschnitten: xf.cut, fremd: xf.other, kompression: xf.codec }));
    }
    // Automatisch platesolven: der Ort aus dem Dateikopf steht im Objektfeld, der Haken im
    // Abschnitt "Bilder laden" loest nach dem Laden von selbst. Loeser und Namenssuche sind hier ersetzt -
    // geprueft wird der Ablauf darum herum (wann geloest wird, wann gefragt, wann eine Loesung bleibt)
    {
      const fmt = await page.evaluate(() => {
        const bad = [];
        for (const [ra, dec] of [[83.8600437, -4.7763614], [0, 0], [359.99999, 89.99999], [10.68471, 41.26875], [201.365, -43.0192], [83.82, -0.0001], [359.9999999, -0.4], [299.999999, 5.999999]]) {
          const txt = psFormatCoords(ra, dec), b = psParseCoords(txt);
          const dra = b ? ((b.ra - ra + 540) % 360 - 180) * 3600 * Math.cos(dec * Math.PI / 180) : 99, dd = b ? (b.dec - dec) * 3600 : 99;
          if (!(Math.abs(dra) < 1 && Math.abs(dd) < 0.6)) bad.push(txt);
        }
        return { bad, text: psFormatCoords(83.8600437, -4.7763614), obj: [{ OBJECT: " NGC  7000 " }, { OBJECT: "Light" }, { OBJECT: "42" }, {}].map((h) => psObjectFromHeader(h)).join("|") };
      });
      check(channel, "Automatisch loesen: Koordinaten-Schreibweise fuers Objektfeld wird wieder eingelesen, Objektname aus dem Kopf ohne Platzhalter",
        fmt.bad.length === 0 && fmt.text === "05h 35m 26.4s \u221204\u00b0 46\u2032 35\u2033" && fmt.obj === "NGC 7000|||", JSON.stringify(fmt));

      const fx = (n) => path.join(ROOT, "tests", "fixtures", "xisf", n);
      const snap = () => page.evaluate(() => ({ key: autoSolveMsg && autoSolveMsg.key, text: $("autoSolveStatus").hidden ? "" : $("autoSolveStatus").textContent, err: $("autoSolveStatus").classList.contains("error"),
        feld: $("psName").value, feld2: $("psNameLoad").value, wcs: state.wcs ? state.wcs._name : null, aktuell: wcsIsCurrent(), calls: __ps.calls.length, box: !$("autoSolveBox").hidden }));
      const quiet = async () => { await page.waitForFunction(() => !state.solving, null, { timeout: 30000 }); await page.waitForTimeout(150); };
      // Ausgangslage: Demo geladen, keine Loesung, Feld leer; Haken setzen -> es fehlt der Ort, also die Frage nach dem Objekt
      await page.evaluate(() => {
        window.__ps = { solve: psSolve, resolve: psResolve, calls: [] };
        psSolve = async (o) => {
          __ps.calls.push({ ra: o.hint.ra, dec: o.hint.dec, n: o.stars.length });
          const sc = 2 / o.width;
          return { crval1: o.hint.ra, crval2: o.hint.dec, crpix1: o.width / 2, crpix2: o.height / 2, cd: [-sc, 0, 0, -sc], icd: [-1 / sc, 0, 0, -1 / sc], naxis1: o.width, naxis2: o.height,
            solver: { matched: 50, inField: 80, rmsArcsec: 1, arcsecPerPx: sc * 3600, fieldW: 2, fieldH: 2 * o.height / o.width, mirrored: false } };
        };
        psResolve = async (text) => { if (/^M ?42$/i.test(String(text).trim())) return { ra: 83.82, dec: -5.39, label: "M 42" }; throw psError("noname"); };
        state.wcs = null; state.wcsFrom = null; state.solveHint = null; state.solveObject = null; state.solveFill = ""; psNameSet(""); gaiaTransient = null;
        if (!$("ctlAutoSolve").checked) $("ctlAutoSolve").click();
      });
      await quiet();
      const a0 = await snap();
      // 1) Bild mit Ort im Kopf: Koordinaten stehen im Feld (beide Felder), geloest wird ohne Zutun mit dem genauen Wert aus der Datei
      await page.setInputFiles("#fileStarless", fx("rgb_f32_zstd_sh.xisf"));
      await page.waitForFunction(() => state.wcs && state.wcs._name === "AstroFly: rgb_f32_zstd_sh.xisf", null, { timeout: 30000 }).catch(() => null);
      await quiet();
      const a1 = { ...(await snap()), ...(await page.evaluate(() => ({ ra: __ps.calls[0] && +__ps.calls[0].ra.toFixed(4), want: t("psSolved", 2, 2 * state.stars.height / state.stars.width, 2 / state.stars.width * 3600, 50) }))) };
      // 2) neues Starless ohne Kopfdaten: der automatische Eintrag verschwindet, die Loesung gehoert zur Sternmaske und bleibt
      await page.setInputFiles("#fileStarless", fx("gray_u8_plain.xisf"));
      await page.waitForFunction(() => state.solveHint === null && $("nameStarless").textContent.startsWith("gray_u8_plain"), null, { timeout: 30000 }).catch(() => null);
      await quiet();
      const a2 = await snap();
      // 3) neue Sternmaske: die Loesung ist veraltet; ohne Ort und ohne Eintrag wird nach dem Objekt gefragt
      const seq = await page.evaluate(() => state.slotSeq.stars);
      // Root hat keinen eigenen Ordner: seine Dateien liegen direkt im Repo
      await page.setInputFiles("#fileStars", path.join(ROOT, channel === "root" ? "" : channel, "demo", "orion_starmask.jpg"));
      await page.waitForFunction((n) => state.slotSeq.stars > n && state.maskStarCount > 8, seq, { timeout: 60000 }).catch(() => null);
      await quiet();
      const a3 = await snap();
      // 4) Objekt im Feld des Lade-Abschnitts eintragen (spiegelt in den Daten-Tab) und dort loesen
      await page.evaluate(() => { const f = $("psNameLoad"); f.value = "M 42"; f.dispatchEvent(new Event("input", { bubbles: true })); $("btnSolveLoad").click(); });
      await page.waitForFunction(() => state.wcs && state.wcs._name === "AstroFly: M 42", null, { timeout: 30000 }).catch(() => null);
      await quiet();
      const a4 = { ...(await snap()), ra: await page.evaluate(() => __ps.calls[1] && __ps.calls[1].ra) };
      // 5) Sternmaske ohne Sterne: Fehlermeldung statt eines Loeseversuchs
      const black = await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 96; c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 96, 64); return c.toDataURL("image/png").split(",")[1]; });
      await page.setInputFiles("#fileStars", { name: "leer.png", mimeType: "image/png", buffer: Buffer.from(black, "base64") });
      await page.waitForFunction(() => $("nameStars").textContent.startsWith("leer.png"), null, { timeout: 30000 }).catch(() => null);
      await quiet();
      const a5 = await snap();
      // 6) Datei mit eigener Loesung im Kopf: sie gilt, es wird nicht geloest
      await page.setInputFiles("#fileStarless", fx("rgb_f32_plain_wcs.xisf"));
      await page.waitForFunction(() => state.wcs && state.wcs._name === "rgb_f32_plain_wcs.xisf", null, { timeout: 30000 }).catch(() => null);
      await quiet();
      const a6 = await snap();
      // 7) Haken und zweites Feld gehoeren nicht in Projekte, Rueckgaengig oder die Aenderungsmarke; Haken aus = Block weg, Wahl gemerkt
      const a7 = await page.evaluate(() => {
        const c = captureControls(), marked = changedIn($("ctlAutoSolve").closest("section")).map((el) => el.id);
        $("ctlAutoSolve").click();
        const out = { inProjekt: "ctlAutoSolve" in c || "psNameLoad" in c, objektfeld: "psName" in c, marke: marked.includes("ctlAutoSolve"), box: !$("autoSolveBox").hidden, gemerkt: localStorage.getItem("astrofly-autosolve") };
        psSolve = __ps.solve; psResolve = __ps.resolve;
        return out;
      });
      check(channel, "Automatisch loesen: Ort aus dem Dateikopf wird eingetragen und ohne Zutun geloest; ohne Ort kommt die Frage nach dem Objekt",
        a0.key === "autoSolveNeedName" && a0.box && a0.calls === 0 &&
        a1.feld === "05h 35m 26.4s \u221204\u00b0 46\u2032 35\u2033" && a1.feld2 === a1.feld && a1.wcs === "AstroFly: rgb_f32_zstd_sh.xisf" && a1.calls === 1 && a1.ra === 83.86 && a1.text === a1.want && !a1.err && a1.aktuell &&
        a3.key === "autoSolveNeedName" && a3.calls === 1 && !a3.aktuell &&
        a4.feld === "M 42" && a4.wcs === "AstroFly: M 42" && a4.calls === 2 && a4.ra === 83.82 && a4.aktuell,
        JSON.stringify({ haken: [a0.key, a0.calls], mitOrt: [a1.feld, a1.wcs, a1.calls, a1.ra, a1.text === a1.want], neueMaske: [a3.key, a3.calls, a3.aktuell], objekt: [a4.feld, a4.wcs, a4.calls, a4.ra] }));
      check(channel, "Automatisch loesen: vorhandene Loesung bleibt, zu wenige Sterne geben eine Fehlermeldung, der Haken ist Browser-Einstellung",
        a2.feld === "" && a2.key === "autoSolveHave" && a2.wcs === "AstroFly: rgb_f32_zstd_sh.xisf" && a2.calls === 1 && a2.aktuell &&
        a5.key === "autoSolveFewStars" && a5.err && a5.calls === 2 &&
        a6.key === "autoSolveHave" && a6.wcs === "rgb_f32_plain_wcs.xisf" && a6.calls === 2 && !a6.err &&
        !a7.inProjekt && a7.objektfeld && !a7.marke && !a7.box && a7.gemerkt === "0",
        JSON.stringify({ ohneKopf: [a2.feld, a2.key, a2.calls], leer: [a5.key, a5.err, a5.calls], eigene: [a6.key, a6.wcs, a6.calls], rest: a7 }));
    }
    check(channel, "Keine JS-Fehler insgesamt", errors.length === 0, errors.slice(0, 2).join(" | "));
  } catch (e) {
    check(channel, "Ablauf", false, e.message.slice(0, 300));
  } finally {
    await ctx.close();
  }
}

(async () => {
  const { srv, port } = await serve();
  const base = `http://127.0.0.1:${port}`;
  const launch = { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] };
  if (process.env.PW_CHROMIUM) launch.executablePath = process.env.PW_CHROMIUM;
  const browser = await chromium.launch(launch);
  for (const ch of CHANNELS) {
    if (!fs.existsSync(path.join(ROOT, ch === "root" ? "index.html" : `${ch}/index.html`))) { console.log(`skip [${ch}]: nicht vorhanden`); continue; }
    await testChannel(browser, base, ch);
  }
  await browser.close();
  srv.close();
  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} Pruefungen bestanden`);
  if (failed.length) { for (const f of failed) console.log(`  FAIL [${f.channel}] ${f.name}: ${f.detail}`); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(1); });
