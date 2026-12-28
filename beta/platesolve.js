// AstroFly - Plate-Solving mit Hinweis
// ------------------------------------------------------------------
// Bestimmt die Himmelslage eines Bildes ohne fremden Loese-Dienst. Noetig ist
// nur ein grober Ort (Objektname oder Koordinaten). Ablauf:
//   1. helle Katalogsterne um den Ort holen (VizieR: UCAC4, Tycho-2, Hipparcos
//      je nach Feldgroesse)
//   2. aus den hellsten Bildsternen und aus den Katalogsternen Vierergruppen
//      bilden und je Gruppe einen Formcode rechnen, der sich bei Verschieben,
//      Drehen und Skalieren nicht aendert (Lang et al. 2010, astrometry.net)
//   3. Gruppen mit gleichem Code liefern Kandidaten fuer Lage, Massstab und
//      Drehung; ein Kandidat gilt, wenn danach viele weitere Sterne aufeinander
//      fallen
//   4. aus allen zugeordneten Sternen die TAN-Loesung (CRVAL/CRPIX/CD) rechnen
// Der Massstab muss nicht bekannt sein: die Suche laeuft ueber eine Leiter von
// Feldgroessen. Das Bild selbst verlaesst das Geraet nicht - an den
// Katalogserver gehen nur Koordinaten.
//
// Koordinaten: Bildsterne in Ebenen-Einheiten wie im Sternpuffer der App
// (x nach rechts, y nach oben, Bildhoehe = 1, Mitte = 0/0). Katalogsterne in
// der Tangentialebene um den Hinweis-Ort (xi nach Osten, eta nach Norden, Grad).

const PS_RAD = Math.PI / 180;

/** RA/Dec (Grad) -> Tangentialebene (Grad) um (ra0, dec0); null weit hinter dem Rand. */
function psProject(ra, dec, ra0, dec0) {
  const a = ra * PS_RAD, d = dec * PS_RAD, a0 = ra0 * PS_RAD, d0 = dec0 * PS_RAD;
  const cosc = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a - a0);
  if (cosc <= 0.05) return null;
  return [Math.cos(d) * Math.sin(a - a0) / cosc / PS_RAD,
    (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a - a0)) / cosc / PS_RAD];
}

/** Tangentialebene (Grad) um (ra0, dec0) -> RA/Dec (Grad). */
function psUnproject(xi, eta, ra0, dec0) {
  const x = xi * PS_RAD, y = eta * PS_RAD, d0 = dec0 * PS_RAD;
  const rho = Math.hypot(x, y);
  if (rho < 1e-12) return { ra: ((ra0 % 360) + 360) % 360, dec: dec0 };
  const c = Math.atan(rho);
  const dec = Math.asin(Math.cos(c) * Math.sin(d0) + y * Math.sin(c) * Math.cos(d0) / rho);
  const ra = ra0 * PS_RAD + Math.atan2(x * Math.sin(c), rho * Math.cos(d0) * Math.cos(c) - y * Math.sin(d0) * Math.sin(c));
  return { ra: ((ra / PS_RAD) % 360 + 360) % 360, dec: dec / PS_RAD };
}

/**
 * Vierergruppe: A und B sind das entfernteste Paar. Im Bezugssystem, in dem
 * A bei (0,0) und B bei (1,1) liegt, bilden die Koordinaten von C und D den
 * Formcode. Rueckgabe roh (ohne Festlegung der Reihenfolge), null bei
 * entarteten Gruppen.
 */
function psQuad(P, i, j, k, l) {
  const idx = [i, j, k, l];
  let best = 0, a = 0, b = 1, least = Infinity;
  for (let p = 0; p < 4; p++) for (let q = p + 1; q < 4; q++) {
    const dx = P[idx[p]][0] - P[idx[q]][0], dy = P[idx[p]][1] - P[idx[q]][1], d = dx * dx + dy * dy;
    if (d > best) { best = d; a = p; b = q; }
    if (d < least) least = d;
  }
  // zwei fast deckungsgleiche Sterne machen den Code instabil
  if (!(best > 0) || least < best * 0.01) return null;
  const rest = [0, 1, 2, 3].filter((p) => p !== a && p !== b);
  const A = idx[a], B = idx[b], C = idx[rest[0]], D = idx[rest[1]];
  const ux = P[B][0] - P[A][0], uy = P[B][1] - P[A][1];
  const code = (Q) => {
    const vx = P[Q][0] - P[A][0], vy = P[Q][1] - P[A][1];
    const re = (vx * ux + vy * uy) / best, im = (vy * ux - vx * uy) / best;   // (Q - A) / (B - A)
    return [re - im, re + im];
  };
  return { A, B, C, D, c: code(C), d: code(D) };
}

/**
 * Legt die Reihenfolge fest (A/B so, dass cx + dx <= 1; C/D nach x) und
 * liefert den Code samt Sternreihenfolge. mirror: Code des gespiegelten
 * Musters (Spiegeln vertauscht x und y). amb = Abstand zur naechsten
 * Entscheidungsgrenze - knapp daneben kann die Reihenfolge kippen.
 */
function psNormQuad(q, mirror) {
  let cx = q.c[0], cy = q.c[1], dx = q.d[0], dy = q.d[1];
  let A = q.A, B = q.B, C = q.C, D = q.D;
  if (mirror) { let t = cx; cx = cy; cy = t; t = dx; dx = dy; dy = t; }
  if (cx + dx > 1) { cx = 1 - cx; cy = 1 - cy; dx = 1 - dx; dy = 1 - dy; const t = A; A = B; B = t; }
  if (cx > dx) { let t = cx; cx = dx; dx = t; t = cy; cy = dy; dy = t; t = C; C = D; D = t; }
  return { code: [cx, cy, dx, dy], stars: [A, B, C, D], amb: Math.min(Math.abs(cx + dx - 1), Math.abs(cx - dx)) };
}

/**
 * Vierergruppen aus Nachbarschaften: je Helligkeitsstufe (die n hellsten)
 * jeder Stern mit je drei seiner k naechsten Nachbarn. Mehrere Stufen, weil
 * Bild und Katalog nicht gleich tief reichen - auf irgendeiner Stufe sind
 * dieselben Sterne Nachbarn.
 */
function psBuildQuads(P, levels, k) {
  const out = [], seen = new Set();
  for (const lv of levels) {
    const m = Math.min(lv, P.length);
    if (m < 4) continue;
    const nb = new Int32Array(k), nd = new Float64Array(k);
    for (let i = 0; i < m; i++) {
      let cnt = 0;
      for (let j = 0; j < m; j++) {
        if (j === i) continue;
        const dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], d = dx * dx + dy * dy;
        if (cnt < k || d < nd[cnt - 1]) {
          let p = cnt < k ? cnt++ : k - 1;
          while (p > 0 && nd[p - 1] > d) { nd[p] = nd[p - 1]; nb[p] = nb[p - 1]; p--; }
          nd[p] = d; nb[p] = j;
        }
      }
      for (let a = 0; a < cnt; a++) for (let b = a + 1; b < cnt; b++) for (let c = b + 1; c < cnt; c++) {
        const s = [i, nb[a], nb[b], nb[c]].sort((x, y) => x - y);
        const key = ((s[0] * 4096 + s[1]) * 4096 + s[2]) * 4096 + s[3];
        if (seen.has(key)) continue;
        seen.add(key);
        const q = psQuad(P, s[0], s[1], s[2], s[3]);
        if (q) out.push(q);
      }
    }
    if (m === P.length) break;
  }
  return out;
}

const PS_CELL = 0.02, PS_AMB = 0.025;
const psCellKey = (a, b, c, d) => ((a * 128 + b) * 128 + c) * 128 + d;
const psCell = (v) => Math.floor((v + 0.6) / PS_CELL);

/** Katalog-Gruppen nach Codezelle ablegen. */
function psIndexQuads(quads) {
  const index = new Map();
  for (const q of quads) {
    const n = psNormQuad(q, false);
    if (n.amb < PS_AMB) continue;
    const key = psCellKey(psCell(n.code[0]), psCell(n.code[1]), psCell(n.code[2]), psCell(n.code[3]));
    const list = index.get(key);
    if (list) list.push(n); else index.set(key, [n]);
  }
  return index;
}

/** Bild-Gruppen (beide Spiegelungen) gegen den Katalog-Index: Kandidaten, beste Code-Uebereinstimmung zuerst. */
function psCandidates(imgQuads, index, eps) {
  const out = [];
  for (const q of imgQuads) {
    for (let mirror = 0; mirror < 2; mirror++) {
      const n = psNormQuad(q, !!mirror);
      if (n.amb < PS_AMB) continue;
      const c = n.code, c0 = psCell(c[0]), c1 = psCell(c[1]), c2 = psCell(c[2]), c3 = psCell(c[3]);
      for (let a = c0 - 1; a <= c0 + 1; a++) for (let b = c1 - 1; b <= c1 + 1; b++)
        for (let e = c2 - 1; e <= c2 + 1; e++) for (let f = c3 - 1; f <= c3 + 1; f++) {
          const list = index.get(psCellKey(a, b, e, f));
          if (!list) continue;
          for (const m of list) {
            const d = Math.max(Math.abs(m.code[0] - c[0]), Math.abs(m.code[1] - c[1]),
              Math.abs(m.code[2] - c[2]), Math.abs(m.code[3] - c[3]));
            if (d <= eps) out.push({ img: n.stars, cat: m.stars, mirror: !!mirror, d });
          }
        }
    }
  }
  out.sort((x, y) => x.d - y.d);
  return out;
}

/**
 * Aehnlichkeitsabbildung (Drehen, Skalieren, Verschieben, wahlweise gespiegelt)
 * src -> dst nach kleinsten Quadraten. Rueckgabe [m00, m01, m10, m11, tx, ty].
 */
function psFitSimilarity(src, dst, mirror) {
  const n = src.length;
  let sx = 0, sy = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) { sx += src[i][0]; sy += src[i][1]; dx += dst[i][0]; dy += dst[i][1]; }
  sx /= n; sy /= n; dx /= n; dy /= n;
  let re = 0, im = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const zx = src[i][0] - sx, zy = (mirror ? -1 : 1) * (src[i][1] - sy);
    const wx = dst[i][0] - dx, wy = dst[i][1] - dy;
    re += wx * zx + wy * zy; im += wy * zx - wx * zy; den += zx * zx + zy * zy;
  }
  if (!(den > 0)) return null;
  const ar = re / den, ai = im / den, s = mirror ? -1 : 1;
  // w = a * z', z' = (x, s*y)
  const m00 = ar, m01 = -ai * s, m10 = ai, m11 = ar * s;
  return [m00, m01, m10, m11, dx - (m00 * sx + m01 * sy), dy - (m10 * sx + m11 * sy)];
}

/** Affine Abbildung src -> dst nach kleinsten Quadraten (mindestens 3 Punktpaare). */
function psFitAffine(src, dst) {
  const n = src.length;
  if (n < 3) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0, bx0 = 0, bx1 = 0, bx2 = 0, by0 = 0, by1 = 0, by2 = 0;
  for (let i = 0; i < n; i++) {
    const x = src[i][0], y = src[i][1], u = dst[i][0], v = dst[i][1];
    sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y;
    bx0 += x * u; bx1 += y * u; bx2 += u; by0 += x * v; by1 += y * v; by2 += v;
  }
  const M = [sxx, sxy, sx, sxy, syy, sy, sx, sy, n];
  const det = M[0] * (M[4] * M[8] - M[5] * M[7]) - M[1] * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * M[7] - M[4] * M[6]);
  if (!(Math.abs(det) > 1e-18)) return null;
  const solve = (b0, b1, b2) => [
    (b0 * (M[4] * M[8] - M[5] * M[7]) - M[1] * (b1 * M[8] - M[5] * b2) + M[2] * (b1 * M[7] - M[4] * b2)) / det,
    (M[0] * (b1 * M[8] - M[5] * b2) - b0 * (M[3] * M[8] - M[5] * M[6]) + M[2] * (M[3] * b2 - b1 * M[6])) / det,
    (M[0] * (M[4] * b2 - b1 * M[7]) - M[1] * (M[3] * b2 - b1 * M[6]) + b0 * (M[3] * M[7] - M[4] * M[6])) / det,
  ];
  const ax = solve(bx0, bx1, bx2), ay = solve(by0, by1, by2);
  return [ax[0], ax[1], ay[0], ay[1], ax[2], ay[2]];
}

function psInvert(T) {
  const det = T[0] * T[3] - T[1] * T[2];
  if (!det || !isFinite(det)) return null;
  const i00 = T[3] / det, i01 = -T[1] / det, i10 = -T[2] / det, i11 = T[0] / det;
  return [i00, i01, i10, i11, -(i00 * T[4] + i01 * T[5]), -(i10 * T[4] + i11 * T[5])];
}

/** Suchgitter ueber die ersten n Bildsterne. */
function psGrid(P, n, cell) {
  const grid = new Map();
  for (let i = 0; i < Math.min(n, P.length); i++) {
    const key = Math.round(P[i][0] / cell) * 100003 + Math.round(P[i][1] / cell);
    const list = grid.get(key);
    if (list) list.push(i); else grid.set(key, [i]);
  }
  return { grid, cell };
}

/**
 * Wie viele helle Katalogsterne treffen unter der Abbildung T (Bild -> Katalog)
 * einen Bildstern? Geprueft werden die hellsten catUse Katalogsterne, die ins
 * Bild fallen. Rueckgabe: Paare [bildIndex, katalogIndex] und die Zahl der
 * geprueften Katalogsterne.
 */
function psMatch(T, img, cat, g, tol, catUse, halfW) {
  const inv = psInvert(T);
  if (!inv) return { pairs: [], inField: 0 };
  const used = new Set(), pairs = [];
  let inField = 0;
  const r = Math.ceil(tol / g.cell);
  for (let j = 0; j < cat.length && inField < catUse; j++) {
    const x = inv[0] * cat[j][0] + inv[1] * cat[j][1] + inv[4], y = inv[2] * cat[j][0] + inv[3] * cat[j][1] + inv[5];
    if (Math.abs(x) > halfW || Math.abs(y) > 0.5) continue;
    inField++;
    const gx = Math.round(x / g.cell), gy = Math.round(y / g.cell);
    let best = -1, bd = tol * tol;
    for (let a = gx - r; a <= gx + r; a++) for (let b = gy - r; b <= gy + r; b++) {
      const list = g.grid.get(a * 100003 + b);
      if (!list) continue;
      for (const i of list) {
        if (used.has(i)) continue;
        const dx = img[i][0] - x, dy = img[i][1] - y, d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
    }
    if (best >= 0) { used.add(best); pairs.push([best, j]); }
  }
  return { pairs, inField };
}

/**
 * Sucht die Abbildung Bild -> Katalog (Tangentialebene) fuer einen Satz
 * Katalogsterne. img/cat: [[x, y], ...], hellste zuerst.
 * @returns {{T: number[], pairs: number[][], inField: number, mirror: boolean, tried: number}|null}
 */
function psFindTransform(img, cat, aspect, opts = {}) {
  const eps = opts.eps || 0.012, halfW = aspect / 2;
  if (img.length < 6 || cat.length < 6) return null;
  const imgQuads = psBuildQuads(img, opts.imgLevels || [40, 80, 160, 300], 5);
  const index = psIndexQuads(psBuildQuads(cat, opts.catLevels || [60, 120, 250, 500, 1000, 1500], 5));
  const cands = psCandidates(imgQuads, index, eps);
  const g1 = psGrid(img, 150, 0.012), g2 = psGrid(img, 300, 0.006), g3 = psGrid(img, 500, 0.003);
  const area = aspect;
  const pick = (pairs) => [pairs.map((p) => img[p[0]]), pairs.map((p) => cat[p[1]])];
  const maxTry = opts.maxTry || 6000;
  let tried = 0;
  for (const c of cands) {
    if (++tried > maxTry) break;
    const T0 = psFitSimilarity(c.img.map((i) => img[i]), c.cat.map((j) => cat[j]), c.mirror);
    if (!T0) continue;
    const scale = Math.sqrt(Math.abs(T0[0] * T0[3] - T0[1] * T0[2]));   // Bildhoehe in Grad
    if (!(scale > 0.01 && scale < 90)) continue;
    // Stufe 1: grob, nur aus der Vierergruppe
    const v1 = psMatch(T0, img, cat, g1, 0.012, 80, halfW);
    if (v1.pairs.length < 6) continue;
    // Stufe 2: aus den groben Treffern neu schaetzen, enger zuordnen
    const T1 = psFitAffine(...pick(v1.pairs)) || T0;
    const v2 = psMatch(T1, img, cat, g2, 0.006, 200, halfW);
    if (v2.pairs.length < 8) continue;
    const T2 = psFitAffine(...pick(v2.pairs));
    if (!T2) continue;
    const v3 = psMatch(T2, img, cat, g3, 0.003, 300, halfW);
    // Zufallstreffer: jeder gepruefte Katalogstern trifft mit dieser
    // Wahrscheinlichkeit irgendeinen der Bildsterne im Suchgitter
    const nImg = Math.min(500, img.length);
    const chance = v3.inField * Math.min(1, nImg * Math.PI * 0.003 * 0.003 / area);
    // Schwelle: weit ueber dem Zufall, und ein spuerbarer Teil der hellen Sterne muss passen.
    // Nicht strenger - in Sternmasken aus Nebelbildern sind viele "Sterne" Nebelknoten
    const need = Math.max(8, 0.12 * Math.min(v3.inField, nImg), 6 * chance + 6);
    if (v3.pairs.length < need) continue;
    // Stufe 3: mit allen Sternen fertig anpassen
    const T3 = psFitAffine(...pick(v3.pairs)) || T2;
    const gAll = psGrid(img, 1500, 0.002);
    const v4 = psMatch(T3, img, cat, gAll, 0.002, cat.length, halfW);
    const fin = v4.pairs.length >= v3.pairs.length * 0.6 ? v4 : v3;
    return { T: psFitAffine(...pick(fin.pairs)) || T3, pairs: fin.pairs, inField: fin.inField, mirror: c.mirror, tried };
  }
  return null;
}

/**
 * Baut aus der gefundenen Abbildung die TAN-Loesung in der Form, die die App
 * verwendet. Pixel: px = u * breite, py = v * hoehe mit u nach rechts, v nach
 * unten (0..1); flipH/flipV: das Bild wurde in der App gespiegelt, die Loesung
 * soll fuer das ungespiegelte Original gelten.
 */
function psMakeWcs(res, img, catSky, center, aspect, width, height, flipH, flipV) {
  const T = res.T;
  const c0 = psUnproject(T[4], T[5], center.ra, center.dec);          // Himmelsort der Bildmitte
  const pix = (p) => {
    let u = p[0] / aspect + 0.5, v = 0.5 - p[1];
    if (flipH) u = 1 - u;
    if (flipV) v = 1 - v;
    return [u * width - width / 2, v * height - height / 2];
  };
  const src = [], dst = [];
  for (const [i, j] of res.pairs) {
    const t = psProject(catSky[j].ra, catSky[j].dec, c0.ra, c0.dec);
    if (!t) continue;
    src.push(pix(img[i])); dst.push(t);
  }
  const A = psFitAffine(src, dst);
  if (!A) return null;
  const det = A[0] * A[3] - A[1] * A[2];
  if (!det || !isFinite(det)) return null;
  const icd = [A[3] / det, -A[1] / det, -A[2] / det, A[0] / det];
  // Restversatz in den Bezugspixel schieben: CD * (p - crpix) = xi
  const ox = -(icd[0] * A[4] + icd[1] * A[5]), oy = -(icd[2] * A[4] + icd[3] * A[5]);
  let ss = 0;
  for (let k = 0; k < src.length; k++) {
    const ex = A[0] * src[k][0] + A[1] * src[k][1] + A[4] - dst[k][0], ey = A[2] * src[k][0] + A[3] * src[k][1] + A[5] - dst[k][1];
    ss += ex * ex + ey * ey;
  }
  const scale = Math.sqrt(Math.abs(det));                              // Grad je Pixel
  return {
    crval1: c0.ra, crval2: c0.dec, crpix1: width / 2 + ox, crpix2: height / 2 + oy,
    cd: [A[0], A[1], A[2], A[3]], icd, naxis1: width, naxis2: height,
    solver: {
      matched: src.length, inField: res.inField, rmsArcsec: Math.sqrt(ss / Math.max(1, src.length)) * 3600,
      arcsecPerPx: scale * 3600, fieldW: scale * width, fieldH: scale * height, mirrored: det < 0,
    },
  };
}

/** Sternkatalog passend zur Suchweite: [VizieR-Tabelle, Helligkeitsspalte, Grenzgroesse oder null]. */
function psCatalogFor(radiusDeg) {
  if (radiusDeg < 0.5) return ["I/322A/out", "f.mag", null];
  if (radiusDeg < 1.1) return ["I/322A/out", "f.mag", 14.5];
  if (radiusDeg < 5.2) return ["I/259/tyc2", "VTmag", null];
  return ["I/239/hip_main", "Vmag", null];
}

/** Antwort der VizieR-ASU-Schnittstelle (TSV) -> [{ra, dec}], Reihenfolge wie geliefert (hellste zuerst). */
function psParseStars(txt) {
  const out = [];
  for (const line of txt.split("\n")) {
    if (!line || line[0] === "#") continue;
    const p = line.split("\t");
    if (p.length < 2) continue;
    const ra = parseFloat(p[0]), dec = parseFloat(p[1]);
    if (isFinite(ra) && isFinite(dec) && /^\s*[+-]?\d/.test(p[0])) out.push({ ra, dec });
  }
  return out;
}

/** Feldhoehen (Grad), die nacheinander versucht werden; jede Stufe deckt etwa Faktor 0,5 bis 1,6 ab. */
function psLadder(fieldH) {
  const base = [1.6, 0.6, 4.5, 12, 0.22, 30];
  if (!(fieldH > 0)) return base;
  const h = Math.min(40, Math.max(0.1, fieldH));
  // erst die genannte Groesse, dann die uebrigen Stufen, die sie nicht schon abdeckt
  return [h, ...base.filter((b) => b < h * 0.6 || b > h * 1.7)];
}

/**
 * Loest ein Bild. stars: [[x, y], ...] in Ebenen-Einheiten, hellste zuerst.
 * hint: { ra, dec, fieldH? }. fetchStars(ra, dec, radiusDeg, table, magCol, magMax)
 * liefert Katalogsterne [{ra, dec}], hellste zuerst.
 * @returns {Promise<object|null>} WCS (siehe psMakeWcs) oder null
 */
async function psSolve({ stars, aspect, width, height, hint, fetchStars, onStage, flipH, flipV }) {
  const img = stars.slice(0, 1500);
  if (img.length < 8) return null;
  const diag = Math.sqrt(1 + aspect * aspect);
  let lastErr = null, asked = 0, answered = 0;
  for (const fieldH of psLadder(hint.fieldH)) {
    const radius = Math.min(30, 0.6 * fieldH * diag);
    const [table, magCol, magMax] = psCatalogFor(radius);
    if (onStage) onStage(fieldH);
    let sky;
    asked++;
    try { sky = await fetchStars(hint.ra, hint.dec, radius, table, magCol, magMax); answered++; } catch (e) { lastErr = e; continue; }
    const cat = [], catSky = [];
    for (const s of sky) {
      const t = psProject(s.ra, s.dec, hint.ra, hint.dec);
      if (t) { cat.push(t); catSky.push(s); }
    }
    if (cat.length < 8) continue;
    // dem Zeichnen Luft lassen, bevor gerechnet wird
    await new Promise((r) => setTimeout(r, 0));
    const res = psFindTransform(img, cat, aspect);
    if (!res) continue;
    const wcs = psMakeWcs(res, img, catSky, hint, aspect, width, height, flipH, flipV);
    if (wcs) { wcs.solver.table = table; wcs.solver.tried = res.tried; return wcs; }
  }
  // kein einziger Katalog hat geantwortet: das ist ein Ausfall, kein "nicht gefunden"
  if (asked && !answered && lastErr) throw lastErr;
  return null;
}

// ------------------------------------------------------------------ Katalog, Namen, Hinweise

function psError(kind, detail) {
  return Object.assign(new Error("platesolve " + kind), { kind, detail });
}

/** Helle Katalogsterne um einen Ort (VizieR mit Spiegelservern, siehe fetchCds). */
async function psFetchStars(ra, dec, radius, table, magCol, magMax) {
  const coord = `${ra.toFixed(6)} ${dec >= 0 ? "+" : ""}${dec.toFixed(6)}`;
  const col = encodeURIComponent(magCol);
  const txt = await fetchCds("vizier", `/viz-bin/asu-tsv?-source=${table}&-c=${encodeURIComponent(coord)}&-c.rd=${radius.toFixed(4)}` +
    `&-out=${col}&-out.add=_RAJ,_DEJ&-sort=${col}&-out.max=1500` + (magMax ? `&${col}=%3C${magMax}` : ""), 40000);
  // auch ein leeres Ergebnis nennt Katalog und Tabelle - sonst ging beim Server etwas schief
  if (!/^#RESOURCE=\S/m.test(txt)) throw Object.assign(new Error("ASU-Fehler"), { server: true, status: 500 });
  return psParseStars(txt);
}

/** "05 35 17" / "-05:23:28" -> Zahl (Stunden bzw. Grad), sonst undefined. */
function psSexagesimal(s) {
  const m = /^([+-]?)(\d{1,3})[\s:]+(\d{1,2})(?:[\s:]+(\d{1,2}(?:\.\d*)?))?$/.exec(String(s).trim());
  if (!m) return undefined;
  const v = +m[2] + +m[3] / 60 + (+m[4] || 0) / 3600;
  return m[1] === "-" ? -v : v;
}

/**
 * Koordinaten aus einer Eingabe: "83.82 -5.39" (Grad), "05 35 17 -05 23 28",
 * "5h35m17s -5d23m28s", "05:35:17 -05:23:28" (RA in Stunden). null, wenn die
 * Eingabe keine Koordinate ist (dann ist sie ein Name).
 */
function psParseCoords(text) {
  let s = String(text).replace(/[\u2212\u2013]/g, "-").replace(/,/g, " ").trim();
  const hours = /\d\s*h/i.test(s);
  // Einheiten nur direkt hinter einer Ziffer: "M 42" bleibt ein Name
  s = s.replace(/(\d)\s*[hdms\u00b0'"\u2032\u2033:]/gi, "$1 ").trim();
  const tok = s.split(/\s+/);
  if (!tok.every((x) => /^[+-]?\d+(\.\d*)?$/.test(x))) return null;
  let ra, dec;
  const sign = (x) => (x.trim().startsWith("-") ? -1 : 1);
  if (tok.length === 2) {
    ra = +tok[0] * (hours ? 15 : 1); dec = +tok[1];
  } else if (tok.length === 6 || tok.length === 4) {
    const n = tok.length / 2;
    const part = (a) => a.slice(0, 1).map((x) => Math.abs(+x))[0] + (+a[1]) / 60 + (n === 3 ? +a[2] / 3600 : 0);
    ra = part(tok.slice(0, n)) * 15;
    dec = part(tok.slice(n)) * sign(tok[n]);
  } else return null;
  if (!(ra >= 0 && ra <= 360 && dec >= -90 && dec <= 90)) return null;
  return { ra, dec };
}

// Gaengige Eigennamen -> Katalogname. Reicht fuer die ueblichen Ziele auch dann,
// wenn der Namensdienst (SIMBAD) nicht antwortet. Schluessel in der Form von
// psNameKey (klein, ohne "nebula", "nebel", "galaxy", "cluster" ...).
const PS_ALIASES = {
  "orion": "M 42", "andromeda": "M 31", "triangulum": "M 33", "dreieck": "M 33", "dreiecks": "M 33",
  "pleiades": "M 45", "plejaden": "M 45", "seven sisters": "M 45", "siebengestirn": "M 45",
  "whirlpool": "M 51", "strudel": "M 51", "pinwheel": "M 101", "feuerrad": "M 101", "bode": "M 81", "bodes": "M 81",
  "cigar": "M 82", "zigarre": "M 82", "zigarren": "M 82", "sombrero": "M 104", "sunflower": "M 63", "sonnenblume": "M 63",
  "sonnenblumen": "M 63", "black eye": "M 64", "lagoon": "M 8", "lagune": "M 8", "lagunen": "M 8", "trifid": "M 20",
  "eagle": "M 16", "adler": "M 16", "omega": "M 17", "swan": "M 17", "schwan": "M 17", "schwanen": "M 17",
  "dumbbell": "M 27", "hantel": "M 27", "ring": "M 57", "crab": "M 1", "krebs": "M 1", "beehive": "M 44", "praesepe": "M 44",
  "krippe": "M 44", "wild duck": "M 11", "wildenten": "M 11", "hercules": "M 13", "herkules": "M 13", "owl": "M 97", "eulen": "M 97",
  "leo triplet": "M 66", "leo triplett": "M 66", "markarian": "M 86", "markarian chain": "M 86", "markarians chain": "M 86",
  "markariansche kette": "M 86",
  "horsehead": "IC 434", "horse head": "IC 434", "pferdekopf": "IC 434", "flame": "NGC 2024", "flamme": "NGC 2024",
  "flammen": "NGC 2024", "running man": "NGC 1977", "rosette": "NGC 2244", "rosetten": "NGC 2244", "cone": "NGC 2264",
  "konus": "NGC 2264", "christmas tree": "NGC 2264", "weihnachtsbaum": "NGC 2264", "seagull": "IC 2177", "mowen": "IC 2177",
  "moewen": "IC 2177", "thors helmet": "NGC 2359", "thor helmet": "NGC 2359", "thors helm": "NGC 2359",
  "witch head": "IC 2118", "hexenkopf": "IC 2118", "monkey head": "NGC 2174", "affenkopf": "NGC 2174",
  "jellyfish": "IC 443", "quallen": "IC 443", "flaming star": "IC 405", "flammenstern": "IC 405", "tadpoles": "IC 410",
  "kaulquappen": "IC 410", "california": "NGC 1499", "kalifornien": "NGC 1499", "heart": "IC 1805", "herz": "IC 1805",
  "soul": "IC 1848", "seele": "IC 1848", "seelen": "IC 1848", "double": "NGC 869", "h and chi": "NGC 869", "h und chi": "NGC 869",
  "pacman": "NGC 281", "north america": "NGC 7000", "nordamerika": "NGC 7000", "pelican": "IC 5070", "pelikan": "IC 5070",
  "veil": "NGC 6960", "western veil": "NGC 6960", "schleier": "NGC 6960", "cirrus": "NGC 6960", "witchs broom": "NGC 6960",
  "hexenbesen": "NGC 6960", "eastern veil": "NGC 6992", "crescent": "NGC 6888", "sichel": "NGC 6888", "sadr": "IC 1318",
  "butterfly": "IC 1318", "gamma cygni": "IC 1318", "tulip": "SH2-101", "tulpen": "SH2-101", "elephant trunk": "IC 1396",
  "elephants trunk": "IC 1396", "elefantenrussel": "IC 1396", "cocoon": "IC 5146", "kokon": "IC 5146", "iris": "NGC 7023",
  "cave": "SH2-155", "hohlen": "SH2-155", "lion": "SH2-132", "lowen": "SH2-132", "bubble": "NGC 7635", "blasen": "NGC 7635",
  "wizard": "NGC 7380", "zauberer": "NGC 7380", "lobster claw": "SH2-157", "hummerschere": "SH2-157", "flying bat": "SH2-129",
  "squid": "SH2-129", "helix": "NGC 7293", "sculptor": "NGC 253", "silver dollar": "NGC 253", "silberdollar": "NGC 253",
  "fireworks": "NGC 6946", "feuerwerks": "NGC 6946", "needle": "NGC 4565", "nadel": "NGC 4565", "cats eye": "NGC 6543",
  "katzenaugen": "NGC 6543", "eskimo": "NGC 2392", "blue snowball": "NGC 7662", "carina": "NGC 3372", "eta carinae": "NGC 3372",
  "tarantula": "NGC 2070", "tarantel": "NGC 2070", "omega centauri": "NGC 5139", "cats paw": "NGC 6334", "katzenpfoten": "NGC 6334",
  "war and peace": "NGC 6357", "lobster": "NGC 6357", "running chicken": "IC 2944", "statue of liberty": "NGC 3576",
  "rho ophiuchi": "IC 4604", "rho oph": "IC 4604", "blue horsehead": "IC 4592", "spaghetti": "SH2-240", "dolphin head": "SH2-308",
  "dolphin": "SH2-308", "ghost of cassiopeia": "IC 63", "fish head": "IC 1795", "fischkopf": "IC 1795", "question mark": "NGC 7822",
  "centaurus a": "NGC 5128",
};
// Ziele ohne Eintrag in NGC 2000.0 / Sharpless: feste Koordinaten (J2000, Grad)
const PS_FIXED = {
  "M 40": [185.552, 58.083], "M 45": [56.75, 24.117],
  "lmc": [80.894, -69.756], "large magellanic cloud": [80.894, -69.756], "grosse magellansche wolke": [80.894, -69.756],
  "smc": [13.187, -72.829], "small magellanic cloud": [13.187, -72.829], "kleine magellansche wolke": [13.187, -72.829],
};

/** Eigenname auf seinen Kern bringen: klein, ohne Akzente, ohne Gattungswoerter. */
function psNameKey(text) {
  return String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u00df/g, "ss")
    .replace(/['\u2019`]/g, "").replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(the|der|die|das|great|grosser|grosse|nebula|nebel|galaxy|galaxie|cluster|sternhaufen|haufen|region|complex|komplex)\b/g, " ")
    .replace(/(nebel|galaxie|haufen)\b/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Katalogname erkennen. Rueckgabe: { ra, dec, label } (fester Ort),
 * { table, where, label } (Nachschlagen bei VizieR) oder null (freier Name).
 */
function psCatalogName(text) {
  const raw = String(text).trim().replace(/\s+/g, " ");
  const key = psNameKey(raw);
  if (PS_FIXED[key]) return { ra: PS_FIXED[key][0], dec: PS_FIXED[key][1], label: raw };
  const s = (PS_ALIASES[key] || raw).toUpperCase();
  const label = PS_ALIASES[key] ? `${raw} (${PS_ALIASES[key].replace("SH2-", "Sh2-")})` : raw;
  let m = /^(?:M|MESSIER)\s*(\d{1,3})$/.exec(s);
  let cat = null;
  if (m) {
    const n = +m[1];
    if (PS_FIXED["M " + n]) return { ra: PS_FIXED["M " + n][0], dec: PS_FIXED["M " + n][1], label };
    const id = Object.keys(MESSIER_OF).find((k) => MESSIER_OF[k] === n);
    if (!id) return null;
    cat = /^(NGC|IC)(\d+)/.exec(id);
  } else {
    cat = /^(NGC|IC)\s*(\d{1,4})\s*[A-Z]?$/.exec(s);
  }
  if (cat) {
    // NGC 2000.0 fuehrt den Namen fuenfstellig: "  224" (NGC), "I 434" (IC)
    const name = cat[1] === "IC" ? "I" + cat[2].padStart(4) : cat[2].padStart(5);
    return { table: "VII/118/ngc2000", where: "Name=" + encodeURIComponent(name), label };
  }
  m = /^SH(?:ARPLESS)?[\s-]*2?[\s-]*(\d{1,3})$/.exec(s);
  if (m) return { table: "VII/20/catalog", where: "Sh2=" + (+m[1]), label };
  return null;
}

/** Freier Name ueber den Namensdienst von CDS (Sesame: SIMBAD, NED, VizieR). */
async function psSesame(name) {
  let answered = false;
  for (const host of CDS_MIRRORS.vizier) {
    try {
      const txt = await fetchTapCsv(host + "/viz-bin/nph-sesame/-oI/SNV?" + encodeURIComponent(name), 6000, 1);
      const m = /^%J\s+([0-9.]+)\s+([+-]?[0-9.]+)/m.exec(txt);
      if (m) return { ra: +m[1], dec: +m[2], label: name };
      // vollstaendige Antwort ohne Ort: der Dienst kennt den Namen nicht
      if (/^#====Done/m.test(txt)) { answered = true; break; }
    } catch (e) { /* naechster Server */ }
  }
  throw psError(answered ? "noname" : "namedown");
}

/**
 * Eingabe -> Ort am Himmel. Koordinaten direkt; M, NGC, IC, Sharpless und
 * gaengige Eigennamen ueber NGC 2000.0 / Sharpless bei VizieR; alles andere
 * ueber den Namensdienst. Fehler: kind "noname" (unbekannt), "namedown"
 * (Namensdienst antwortet nicht), sonst Serverfehler von fetchCds.
 */
async function psResolve(text) {
  const c = psParseCoords(text);
  if (c) return { ...c, label: null };
  const cat = psCatalogName(text);
  if (cat && cat.ra !== undefined) return cat;
  if (cat) {
    const txt = await fetchCds("vizier", `/viz-bin/asu-tsv?-source=${cat.table}&${cat.where}&-out.add=_RAJ,_DEJ&-out.max=3`, 20000);
    if (!/^#RESOURCE=\S/m.test(txt)) throw Object.assign(new Error("ASU-Fehler"), { server: true, status: 500 });
    const row = asuRows(txt).find((f) => f.length >= 2 && f[0] !== "" && isFinite(+f[0]) && isFinite(+f[1]));
    if (!row) throw psError("noname");
    return { ra: +row[0], dec: +row[1], label: cat.label };
  }
  return psSesame(String(text).trim());
}

/**
 * Hinweis aus Kopfdaten einer FITS-Datei, die (noch) keine Loesung traegt:
 * wohin das Teleskop zeigte, und - wenn Brennweite und Pixelgroesse oder der
 * Massstab dastehen - wie hoch das Bildfeld ungefaehr ist. null ohne Ort.
 */
function psHintFromHeader(h) {
  const num = (k) => {
    if (h[k] === undefined) return undefined;
    const v = parseFloat(String(h[k]).replace(/[dD]/, "E"));
    return isFinite(v) ? v : undefined;
  };
  const angle = (k, hours) => {
    if (h[k] === undefined) return undefined;
    const s = String(h[k]).trim();
    if (/[\s:]/.test(s)) { const v = psSexagesimal(s); return v === undefined ? undefined : v * (hours ? 15 : 1); }
    const v = parseFloat(s);
    return isFinite(v) ? v : undefined;
  };
  // OBJCTRA/OBJCTDEC sind immer Stunden/Grad als Text; RA/DEC meist Grad als Zahl
  let ra = h.OBJCTRA !== undefined ? angle("OBJCTRA", true) : undefined;
  let dec = h.OBJCTDEC !== undefined ? angle("OBJCTDEC", false) : undefined;
  if (ra === undefined || dec === undefined) { ra = angle("RA", true); dec = angle("DEC", false); }
  if (ra === undefined || dec === undefined) { ra = num("CRVAL1"); dec = num("CRVAL2"); }
  if (!(ra >= 0 && ra <= 360 && dec >= -90 && dec <= 90)) return null;
  let asPx = num("PIXSCALE") || num("SCALE") || num("SECPIX");
  const focal = num("FOCALLEN"), pix = num("XPIXSZ") || num("PIXSIZE1");
  if (!(asPx > 0) && focal > 0 && pix > 0) asPx = 206.265 * pix / focal;
  const rows = num("ZNAXIS2") || num("NAXIS2");
  const fieldH = asPx > 0 && asPx < 3600 && rows > 0 ? asPx * rows / 3600 : undefined;
  return { ra, dec, fieldH: fieldH > 0.02 && fieldH < 120 ? fieldH : undefined };
}

/**
 * Koordinaten zum Eintragen ins Objektfeld: "05h 35m 26.4s −04° 46′ 35″".
 * psParseCoords liest genau diese Form wieder ein.
 */
function psFormatCoords(ra, dec) {
  const two = (n) => String(n).padStart(2, "0");
  const t = Math.round((((ra % 360) + 360) % 360) / 15 * 36000) % (24 * 36000);     // Zehntelsekunden
  const a = Math.round(Math.abs(dec) * 3600);                                        // Bogensekunden
  return `${two(Math.floor(t / 36000))}h ${two(Math.floor((t % 36000) / 600))}m ${((t % 600) / 10).toFixed(1).padStart(4, "0")}s ` +
    `${dec < 0 && a > 0 ? "\u2212" : "+"}${two(Math.floor(a / 3600))}\u00b0 ${two(Math.floor((a % 3600) / 60))}\u2032 ${two(a % 60)}\u2033`;
}

/**
 * Objektname aus dem Kopf (OBJECT), wie ihn Aufnahmeprogramme eintragen. Nur
 * zweite Wahl, wenn kein Ort dasteht. Platzhalter der Programme und leere
 * Angaben gelten nicht.
 */
function psObjectFromHeader(h) {
  const s = h && h.OBJECT !== undefined ? String(h.OBJECT).replace(/\s+/g, " ").trim() : "";
  if (s.length < 2 || s.length > 40 || !/[A-Za-z]/.test(s)) return null;
  if (/^(unknown|unbekannt|none|n\/?a|null|undefined|object|target|test|light|lights?frame|snapshot|preview|image|bild)$/i.test(s)) return null;
  return s;
}

if (typeof module !== "undefined") {
  module.exports = { psProject, psUnproject, psQuad, psNormQuad, psBuildQuads, psIndexQuads, psCandidates, psFitSimilarity,
    psFitAffine, psInvert, psMatch, psFindTransform, psMakeWcs, psCatalogFor, psParseStars, psLadder, psSolve,
    psParseCoords, psNameKey, psCatalogName, psHintFromHeader, psSexagesimal, psFormatCoords, psObjectFromHeader, PS_ALIASES, PS_FIXED };
}
