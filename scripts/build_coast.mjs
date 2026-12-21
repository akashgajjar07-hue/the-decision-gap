// Precomputes the projected coastline for the One Phone Call map (src/sections/maritime-coast.ts).
// Run from the project root:  node scripts/build_coast.mjs
// Data: Natural Earth 1:10m land and country boundaries (public domain) via world-atlas@2.0.2 (ISC).
// Tools: topojson-client@3.1.0 (ISC), d3-geo@3.1.1 (ISC). Dev-only; the site ships only the paths.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature, mesh } from 'topojson-client';
import { geoMercator, geoPath } from 'd3-geo';

const require = createRequire(import.meta.url);
const land10 = JSON.parse(readFileSync(require.resolve('world-atlas/land-10m.json'), 'utf8'));
const ctry10 = JSON.parse(readFileSync(require.resolve('world-atlas/countries-10m.json'), 'utf8'));

// Crop: the southern Gulf, the Strait of Hormuz and the western Gulf of Oman.
const W = 1200, H = 860;
const LON0 = 54.75, LON1 = 58.35, LAT0 = 24.95, LAT1 = 27.0;
const proj = geoMercator().fitExtent([[0, 0], [W, H]], { type: 'MultiPoint', coordinates: [[LON0, LAT0], [LON1, LAT1]] });
// fitExtent keeps the aspect ratio; recentre so the crop fills the width exactly
const [x0] = proj([LON0, LAT0]), [x1] = proj([LON1, LAT1]);
const k = proj.scale() * W / (x1 - x0);
proj.scale(k);
const [cx0, cy0] = proj([LON0, LAT1]);
proj.translate([proj.translate()[0] - cx0, proj.translate()[1] - cy0]);
const [, yb] = proj([LON0, LAT0]);
const HH = Math.ceil(yb);

// collect projected rings through a minimal canvas-like context
function rings(geo) {
  const out = []; let cur = null;
  const ctx = {
    moveTo(x, y) { cur = [[x, y]]; out.push(cur); },
    lineTo(x, y) { cur.push([x, y]); },
    closePath() { if (cur) cur.closed = true; },
    arc() {}, rect() {},
  };
  geoPath(proj, ctx)(geo);
  return out;
}
// Sutherland–Hodgman clip of a projected ring to the crop plus a margin. d3's own clipExtent mis-fills
// here (the Afro-Eurasia polygon wraps the viewport), so rings are projected whole and clipped by hand.
const M = 30, BOX = [-M, -M, W + M, HH + M];
function clipRing(pts) {
  const edges = [
    [p => p[0] >= BOX[0], (a, b) => { const t = (BOX[0] - a[0]) / (b[0] - a[0]); return [BOX[0], a[1] + t * (b[1] - a[1])]; }],
    [p => p[0] <= BOX[2], (a, b) => { const t = (BOX[2] - a[0]) / (b[0] - a[0]); return [BOX[2], a[1] + t * (b[1] - a[1])]; }],
    [p => p[1] >= BOX[1], (a, b) => { const t = (BOX[1] - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), BOX[1]]; }],
    [p => p[1] <= BOX[3], (a, b) => { const t = (BOX[3] - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), BOX[3]]; }],
  ];
  let out = pts;
  for (const [inside, cut] of edges) {
    const inp = out; out = [];
    for (let i = 0; i < inp.length; i++) {
      const cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length];
      if (inside(cur)) { if (!inside(prev)) out.push(cut(prev, cur)); out.push(cur); }
      else if (inside(prev)) out.push(cut(prev, cur));
    }
    if (!out.length) break;
  }
  out.closed = true;
  return out;
}
// open lines (borders): keep the runs that fall inside the box
function clipLine(pts) {
  const ins = p => p[0] >= BOX[0] && p[0] <= BOX[2] && p[1] >= BOX[1] && p[1] <= BOX[3];
  const runs = []; let cur = null;
  for (const p of pts) { if (ins(p)) { if (!cur) { cur = []; runs.push(cur); } cur.push(p); } else cur = null; }
  return runs.filter(r => r.length > 1);
}
// Douglas–Peucker on projected points
function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const r1 = v => Math.round(v * 2) / 2;   // half-pixel precision is plenty at this scale
function toPath(rs, tol, minArea = 0) {
  let d = '';
  for (const ring of rs) {
    let p = dp(ring, tol).map(([x, y]) => [r1(x), r1(y)]);
    p = p.filter((q, i) => i === 0 || q[0] !== p[i - 1][0] || q[1] !== p[i - 1][1]);
    if (p.length < 2) continue;
    // a ring that is only the crop's corners is land that fully covers the box: not possible here, skip it
    if (p.length <= 5 && p.every(([x, y]) => (x === -M || x === W + M) && (y === -M || y === HH + M))) continue;
    if (ring.closed) {
      let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; }
      if (Math.abs(a / 2) < minArea) continue;
    }
    d += 'M' + p.map(q => q.join(',')).join('L') + (ring.closed ? 'Z' : '');
  }
  return d.replace(/\.0(?=[,LMZ]|$)/g, '');
}

const landPath = toPath(rings(feature(land10, land10.objects.land)).filter(r => r.closed).map(clipRing).filter(r => r.length > 2), 0.6, 6);
const borders = mesh(ctry10, ctry10.objects.countries, (a, b) => a !== b);
const borderPath = toPath(rings(borders).flatMap(clipLine), 1.2);

const s = proj.scale(), [tx, ty] = proj.translate();
const out = `// GENERATED by scripts/build_coast.mjs — do not edit by hand.
// Regenerate from the project root with:  node scripts/build_coast.mjs
// Coastline: Natural Earth 1:10m land and country boundaries (public domain), via world-atlas@2.0.2 (ISC),
// topojson-client@3.1.0 (ISC) and d3-geo@3.1.1 (ISC). Web Mercator, cropped to ${LON0}–${LON1}°E, ${LAT0}–${LAT1}°N,
// simplified (Douglas–Peucker, ~1 px) and rounded to half a pixel. Real geography; everything drawn on top is illustrative.
export const COAST_W = ${W}, COAST_H = ${HH};
export const LAND = '${landPath}';
export const BORDERS = '${borderPath}';
// Web Mercator with the same scale and translate as the paths above (d3-geo geoMercator).
const K = ${s.toFixed(4)}, TX = ${tx.toFixed(4)}, TY = ${ty.toFixed(4)};
export const project = (lon: number, lat: number): [number, number] => {
  const l = lon * Math.PI / 180, p = lat * Math.PI / 180;
  return [K * l + TX, -K * Math.log(Math.tan(Math.PI / 4 + p / 2)) + TY];
};
`;
writeFileSync(new URL('../src/sections/maritime-coast.ts', import.meta.url), out);
console.log('land', landPath.length, 'borders', borderPath.length, 'H', HH);
