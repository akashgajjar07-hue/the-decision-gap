// One Phone Call: the maritime planning scene. Coded, lit, perspective "tabletop" illustration.
// Illustrative geography, not to scale: positions are chosen for clarity, not taken from a chart.
// The scene carries no result numbers; labels are HTML pins laid over the SVG so they stay
// readable at every width. Plan states come from maritime.ts (validated outputs only).
import { svg } from '../lib/dom';

export type Ship = 'VSL-N1' | 'VSL-S1' | 'VSL-S2';
export type Route = 'WAIT' | 'KF';
export interface SceneState {
  route: Record<string, Route>;     // K1..K5 -> WAIT | KF, from the plan field
  air: { drill: number; led: number };
  asked: Ship | null;               // a truthful answer from this ship line is known
  selected: Ship;
  narrow: boolean;
  compact: boolean;                 // smaller scene: fewer, shorter labels
}
// Which containers each ship line carries, and where it is (scenario inputs; see maritime.ts)
export const SHIP_BOXES: Record<Ship, string[]> = { 'VSL-N1': ['K1', 'K5'], 'VSL-S1': ['K2', 'K3'], 'VSL-S2': ['K4'] };

// ---------- projection: a tilted tabletop, far edge smaller ----------
const GW = 1000, GH = 600;
const P = (gx: number, gy: number): [number, number] => {
  const t = gy / GH;
  return [600 + (gx - GW / 2) * 1.12 * (0.8 + 0.2 * t), 112 + 560 * (0.7 * t + 0.3 * t * t)];
};
const S = (gy: number) => 0.8 + 0.2 * gy / GH;
const f = (n: number) => +n.toFixed(1);
// smooth closed/open path through projected ground points (Catmull-Rom -> cubic)
function smooth(pts: [number, number][], closed = false) {
  const p = pts.map(([x, y]) => P(x, y));
  const n = p.length; if (n < 2) return '';
  const at = (i: number) => p[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(p[0][0])},${f(p[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(p2[0])},${f(p2[1])}`;
  }
  return d + (closed ? ' Z' : '');
}
const poly = (pts: number[][]) => pts.map(p => `${f(p[0])},${f(p[1])}`).join(' ');

// ---------- ground layout (illustrative) ----------
const NORTH: [number, number][] = [[-40, -40], [1040, -40], [1040, 92], [900, 108], [790, 128], [700, 156], [640, 186], [596, 210], [566, 214], [530, 198], [470, 172], [380, 152], [260, 146], [140, 156], [-40, 166]];
const SOUTH: [number, number][] = [[-40, 640], [-40, 326], [90, 318], [190, 336], [262, 346], [340, 330], [430, 302], [512, 288], [566, 268], [604, 246], [622, 244], [640, 262], [650, 300], [662, 360], [676, 420], [694, 486], [712, 560], [726, 640]];
export const PLACES = {
  home: [236, 344] as [number, number],
  kf: [690, 452] as [number, number],
  strait: [604, 228] as [number, number],
  anchor: [810, 262] as [number, number],
  wh: [318, 470] as [number, number],
};
export const SHIP_POS: Record<Ship, [number, number]> = { 'VSL-N1': [780, 236], 'VSL-S2': [872, 304], 'VSL-S1': [930, 512] };
const DIVERT: Record<Ship, [number, number][]> = {
  'VSL-N1': [[748, 252], [736, 330], [724, 400], [706, 446]],
  'VSL-S2': [[838, 318], [790, 380], [740, 430], [708, 450]],
  'VSL-S1': [[884, 506], [810, 478], [748, 462], [710, 456]],
};
const WAIT_LANE: [number, number][] = [[830, 262], [720, 236], [640, 226], [560, 234], [450, 262], [340, 304], [262, 336]];

// ---------- drawing primitives ----------
type G = SVGElement;
function isoBox(g: G, x: number, y: number, w: number, h: number, d: [number, number], top: string, front: string, side: string, stroke = 'rgba(4,7,15,.35)') {
  // front face w x h with its bottom-left at (x,y); depth vector d goes up-right
  svg('polygon', { points: poly([[x, y - h], [x + d[0], y - h + d[1]], [x + w + d[0], y - h + d[1]], [x + w, y - h]]), fill: top, stroke, 'stroke-width': .5 }, g);
  svg('polygon', { points: poly([[x + w, y], [x + w, y - h], [x + w + d[0], y - h + d[1]], [x + w + d[0], y + d[1]]]), fill: side, stroke, 'stroke-width': .5 }, g);
  svg('rect', { x: f(x), y: f(y - h), width: f(w), height: f(h), fill: front, stroke, 'stroke-width': .5 }, g);
}
const FILL = [['#7C8BA8', '#5B6A88', '#4A5774'], ['#8F7F96', '#6C5E74', '#574B5F'], ['#6F8F9A', '#53707B', '#435C66'], ['#9AA6BC', '#77839B', '#636E85'], ['#7E7F95', '#5E5F75', '#4C4D61']];

function ship(g: G, gx: number, gy: number, boxes: { k: string; route: Route }[], opts: { sel: boolean; asked: boolean; dim: boolean; moving: boolean; small?: boolean; id: string }) {
  const [cx, cy] = P(gx, gy); const s = S(gy) * (opts.small ? 0.55 : 1);
  const sg = svg('g', { transform: `translate(${f(cx)},${f(cy)}) scale(${f(s * 100) / 100})`, class: 'sea-ship' + (opts.sel ? ' is-sel' : '') + (opts.dim ? ' is-dim' : ''), 'data-ship': opts.id }, g);
  const L = 176, Hh = 20, d: [number, number] = [20, -15];
  // water shadow and glow
  svg('ellipse', { cx: 6, cy: 4, rx: L / 2 + 22, ry: 13, fill: 'rgba(2,6,20,.55)', filter: 'url(#seaBlur)' }, sg);
  if (opts.sel) svg('ellipse', { cx: 8, cy: -2, rx: L / 2 + 34, ry: 26, fill: 'none', stroke: '#6DE3F9', 'stroke-width': 2.5, 'stroke-opacity': .9, class: 'sea-selring' }, sg);
  if (opts.moving) for (let i = 0; i < 3; i++) svg('path', { d: `M${L / 2 + 6 + i * 18},${2 + i * 3} q16,${4 + i * 2} ${38 + i * 14},${2 + i * 4}`, fill: 'none', stroke: 'rgba(227,235,244,.32)', 'stroke-width': 2 - i * .5 }, sg);
  else for (let i = 0; i < 2; i++) svg('ellipse', { cx: 0, cy: 3, rx: L / 2 + 8 + i * 12, ry: 7 + i * 4, fill: 'none', stroke: 'rgba(227,235,244,.14)', 'stroke-width': 1.2 }, sg);
  // hull: deck top, stern, side
  const x0 = -L / 2, x1 = L / 2;
  svg('polygon', { points: poly([[x0, -Hh - 6], [x1, -Hh], [x1 + d[0], -Hh + d[1]], [x0 + d[0] + 12, -Hh - 6 + d[1]]]), fill: '#3B4A6A' }, sg);
  svg('polygon', { points: poly([[x1, -Hh], [x1 + d[0], -Hh + d[1]], [x1 + d[0] - 6, d[1]], [x1 - 6, 0]]), fill: '#152040' }, sg);
  svg('polygon', { points: poly([[x0, -Hh - 6], [x1, -Hh], [x1 - 6, 0], [x0 + 30, 0]]), fill: 'url(#hullG)' }, sg);
  svg('polygon', { points: poly([[x0 + 24, -6], [x1 - 4, -6], [x1 - 6, 0], [x0 + 30, 0]]), fill: '#7A3446' }, sg);
  svg('line', { x1: x0, y1: -Hh - 6, x2: x1, y2: -Hh, stroke: 'rgba(227,235,244,.55)', 'stroke-width': 1 }, sg);
  // bridge at the stern
  isoBox(sg, x1 - 34, -Hh - 2, 22, 34, [10, -8], '#F5F7FA', '#DCE3EE', '#A9B6CC');
  for (let i = 0; i < 3; i++) svg('rect', { x: x1 - 31 + i * 6.5, y: -Hh - 30, width: 4.5, height: 3.2, fill: '#0B1430' }, sg);
  isoBox(sg, x1 - 22, -Hh - 36, 7, 12, [4, -3], '#3A4766', '#273352', '#1B2540');
  // cargo: filler stacks of other shippers' boxes, then the decision boxes (K) in front
  const bay = 15.5, startX = x0 + 26, bays = 8;
  let fi = 0;
  for (let r = 1; r >= 0; r--) {
    for (let b = 0; b < bays; b++) {
      const tiers = 2 + ((b * 7 + r * 3) % 3 === 0 ? 1 : 0);
      for (let t = 0; t < tiers; t++) {
        const c = FILL[(b * 3 + t + r * 2 + fi) % FILL.length];
        isoBox(sg, startX + b * bay + r * 8, -Hh - 4 - t * 9 - r * 6, bay - 1, 9, [8, -6], c[0], c[1], c[2]);
      }
    }
    fi++;
  }
  // decision boxes: brighter, in the front row on the top tier
  boxes.forEach((b, i) => {
    const bx = startX + (1 + i * 3) * bay - 4, by = -Hh - 4 - 2 * 9;
    const div = b.route === 'KF';
    const top = div ? '#7E9BFF' : '#F5F7FA', front = div ? '#4A73F0' : '#DCE6F2', side = div ? '#2F55CF' : '#AFC0D6';
    isoBox(sg, bx, by, bay * 2 - 1, 12, [8, -6], top, front, side, 'rgba(4,7,15,.6)');
    // marks: divert = arrow stripe, wait = two bars (pattern, not colour alone)
    if (div) svg('path', { d: `M${bx + 6},${by - 6} h14 m-4,-3 l4,3 l-4,3`, fill: 'none', stroke: '#fff', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, sg);
    else svg('path', { d: `M${bx + 9},${by - 9} v6 m4,-6 v6 m4,-6 v6`, fill: 'none', stroke: '#465169', 'stroke-width': 1.4 }, sg);
  });
  // anchor glyph when waiting at the anchorage
  if (!opts.moving && !opts.small) {
    const a = svg('g', { transform: `translate(${x0 + 4},${6})`, stroke: 'rgba(227,235,244,.7)', fill: 'none', 'stroke-width': 1.6 }, sg);
    svg('path', { d: 'M0,-10 v14 m-6,-4 q6,8 12,0 M-3,-7 h6', 'stroke-linecap': 'round' }, a);
    svg('circle', { cx: 0, cy: -12, r: 2 }, a);
  }
  if (opts.asked) svg('ellipse', { cx: 8, cy: -2, rx: L / 2 + 44, ry: 34, fill: 'none', stroke: '#4A73F0', 'stroke-width': 2, 'stroke-dasharray': '3 5', class: 'sea-askring' }, sg);
  return sg;
}

function crane(g: G, gx: number, gy: number, dir: [number, number], k = 1) {
  const [x, y] = P(gx, gy); const s = S(gy) * k;
  const c = svg('g', { transform: `translate(${f(x)},${f(y)}) scale(${f(s * 100) / 100})` }, g);
  svg('ellipse', { cx: 4, cy: 2, rx: 22, ry: 5, fill: 'rgba(2,6,20,.5)', filter: 'url(#seaBlur)' }, c);
  // legs (portal frame), lit from the left
  for (const lx of [-12, 12]) {
    svg('rect', { x: lx - 2.5, y: -62, width: 5, height: 62, fill: lx < 0 ? '#E8EDF4' : '#A9B6CC' }, c);
    svg('rect', { x: lx - 2.5 + 7, y: -66, width: 4, height: 60, fill: '#8796B0' }, c);
  }
  svg('polygon', { points: poly([[-16, -64], [20, -64], [24, -70], [-12, -70]]), fill: '#C9D3E2' }, c);
  // machinery house and boom toward the water
  isoBox(c, -8, -70, 20, 12, [6, -4], '#F5F7FA', '#DCE3EE', '#9FAAC0');
  const bx = dir[0] * 70, by = dir[1] * 70;
  svg('polygon', { points: poly([[-14, -76], [-14 + bx, -76 + by], [-14 + bx, -71 + by], [-14, -71]]), fill: '#D4DCE8', stroke: '#8796B0', 'stroke-width': .6 }, c);
  svg('polygon', { points: poly([[-14, -76], [-30 - dir[0] * 10, -78 - dir[1] * 6], [-30 - dir[0] * 10, -73 - dir[1] * 6], [-14, -71]]), fill: '#B9C4D6' }, c);
  svg('line', { x1: 0, y1: -96, x2: -14 + bx * .8, y2: -76 + by * .8, stroke: '#A9B6CC', 'stroke-width': 1 }, c);
  svg('line', { x1: 0, y1: -96, x2: -26, y2: -77, stroke: '#A9B6CC', 'stroke-width': 1 }, c);
  svg('rect', { x: -1.5, y: -97, width: 3, height: 22, fill: '#C9D3E2' }, c);
  svg('circle', { cx: 0, cy: -98, r: 2.2, fill: '#FFFFFF', class: 'sea-light' }, c);
}

function yard(g: G, gx: number, gy: number, cols: number, rows: number, k = 1, seed = 0) {
  for (let r = rows - 1; r >= 0; r--) for (let cI = 0; cI < cols; cI++) {
    const [x, y] = P(gx + cI * 16 + r * 6, gy - r * 9); const s = S(gy) * k;
    const tiers = 1 + ((cI * 5 + r * 3 + seed) % 3);
    for (let t = 0; t < tiers; t++) {
      const c = FILL[(cI + r + t + seed) % FILL.length];
      isoBox(g, x, y - t * 8 * s, 14 * s, 8 * s, [7 * s, -5 * s], c[0], c[1], c[2]);
    }
  }
}

function truck(g: G, gx: number, gy: number, box: string | null, k = 1) {
  const [x, y] = P(gx, gy); const s = S(gy) * k;
  const tg = svg('g', { transform: `translate(${f(x)},${f(y)}) scale(${f(s * 100) / 100})` }, g);
  svg('ellipse', { cx: 2, cy: 2, rx: 24, ry: 5, fill: 'rgba(2,6,20,.5)' }, tg);
  isoBox(tg, -22, -4, 30, 12, [8, -6], box ? '#7E9BFF' : '#5B6A88', box ? '#4A73F0' : '#4A5774', box ? '#2F55CF' : '#3B4662');
  isoBox(tg, 9, -4, 10, 11, [6, -5], '#F5F7FA', '#DCE3EE', '#A9B6CC');
  svg('rect', { x: 11, y: -12, width: 6, height: 3, fill: '#0B1430' }, tg);
  for (const wx of [-16, -4, 14]) svg('circle', { cx: wx, cy: -2, r: 3, fill: '#0B1430', stroke: '#465169', 'stroke-width': 1 }, tg);
}

function warehouse(g: G, gx: number, gy: number) {
  const [x, y] = P(gx, gy); const s = S(gy);
  const w = svg('g', { transform: `translate(${f(x)},${f(y)}) scale(${f(s * 100) / 100})` }, g);
  svg('ellipse', { cx: 30, cy: 4, rx: 80, ry: 12, fill: 'rgba(2,6,20,.55)', filter: 'url(#seaBlur)' }, w);
  isoBox(w, -40, 0, 90, 34, [40, -24], '#C9D3E2', '#E8EDF4', '#9FAAC0');
  // saw-tooth roof lights
  for (let i = 0; i < 4; i++) svg('polygon', { points: poly([[-36 + i * 22, -34], [-26 + i * 22, -44], [-18 + i * 22, -34]]).toString(), fill: '#F5F7FA', stroke: '#A9B6CC', 'stroke-width': .6, transform: 'translate(20,-12)' }, w);
  for (let i = 0; i < 4; i++) svg('rect', { x: -32 + i * 21, y: -18, width: 15, height: 18, fill: '#465169' }, w);
  svg('rect', { x: -40, y: -34, width: 90, height: 4, fill: '#4A73F0' }, w);
}

function plane(g: G, x: number, y: number, k = 1) {
  const pg = svg('g', { transform: `translate(${x},${y}) scale(${k}) rotate(-14)` }, g);
  svg('ellipse', { cx: 0, cy: 0, rx: 34, ry: 5.5, fill: '#F5F7FA' }, pg);
  svg('path', { d: 'M-4,-2 L-16,-26 L-8,-26 L12,-2 Z', fill: '#DCE3EE' }, pg);
  svg('path', { d: 'M-4,2 L-12,20 L-6,20 L10,2 Z', fill: '#A9B6CC' }, pg);
  svg('path', { d: 'M-28,-2 L-34,-14 L-28,-14 L-20,-2 Z', fill: '#DCE3EE' }, pg);
  svg('circle', { cx: 30, cy: -1, r: 1.6, fill: '#0B1430' }, pg);
  for (let i = 0; i < 6; i++) svg('rect', { x: -14 + i * 7, y: -2, width: 3, height: 2, fill: '#465169' }, pg);
}

// ---------- the scene ----------
export interface Pin { x: number; y: number; html: string; cls: string; ship?: Ship; minor?: boolean; place?: 'above' | 'below' | 'left' | 'right' }

export function drawScene(host: HTMLElement, st: SceneState, onShip: (s: Ship) => void) {
  host.innerHTML = '';
  const W = 1200, H = 720;
  const vb = st.narrow ? [556, 150, 624, 580] : [0, 0, W, H];
  const s = svg('svg', { viewBox: vb.join(' '), class: 'sea-svg', 'aria-hidden': 'true', focusable: 'false' }, host);
  const defs = svg('defs', {}, s);
  const lg = (id: string, stops: [number, string][], x2 = 0, y2 = 1) => { const gr = svg('linearGradient', { id, x1: 0, y1: 0, x2, y2 }, defs); stops.forEach(([o, c]) => svg('stop', { offset: o, 'stop-color': c }, gr)); };
  lg('seaWater', [[0, '#0E2556'], [0.55, '#15357A'], [1, '#1B4592']]);
  lg('seaLand', [[0, '#3C4766'], [1, '#2C3552']]);
  lg('seaLandTop', [[0, '#B3AA94'], [0.5, '#9A927D'], [1, '#7F7865']], 1, 1);
  lg('hullG', [[0, '#22325A'], [1, '#152246']]);
  lg('slabFront', [[0, '#0C1633'], [1, '#04070F']]);
  const blur = svg('filter', { id: 'seaBlur', x: '-30%', y: '-80%', width: '160%', height: '260%' }, defs); svg('feGaussianBlur', { stdDeviation: 4 }, blur);
  const glow = svg('filter', { id: 'seaGlow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  svg('feGaussianBlur', { stdDeviation: 3, result: 'b' }, glow);
  const fm = svg('feMerge', {}, glow); svg('feMergeNode', { in: 'b' }, fm); svg('feMergeNode', { in: 'SourceGraphic' }, fm);
  const sheen = svg('radialGradient', { id: 'seaSheen', cx: '30%', cy: '20%', r: '70%' }, defs);
  svg('stop', { offset: 0, 'stop-color': 'rgba(150,190,255,.28)' }, sheen); svg('stop', { offset: 1, 'stop-color': 'rgba(150,190,255,0)' }, sheen);
  const hatch = svg('pattern', { id: 'seaHatch', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  svg('rect', { width: 8, height: 8, fill: 'rgba(255,138,128,.25)' }, hatch); svg('rect', { width: 3.5, height: 8, fill: '#FF8A80' }, hatch);
  const arrow = (id: string, col: string) => { const m = svg('marker', { id, viewBox: '0 0 10 10', refX: 6, refY: 5, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, defs); svg('path', { d: 'M0,0 L10,5 L0,10 z', fill: col }, m); };
  arrow('seaArrB', '#7E9BFF'); arrow('seaArrT', '#6DE3F9'); arrow('seaArrW', '#E3EBF4');

  // slab: the sea tabletop with an extruded front edge
  const c = [P(0, 0), P(GW, 0), P(GW, GH), P(0, GH)];
  svg('ellipse', { cx: 600, cy: 700, rx: 600, ry: 40, fill: 'rgba(49,93,232,.18)', filter: 'url(#seaBlur)' }, s);
  svg('polygon', { points: poly([c[3], c[2], [c[2][0], c[2][1] + 24], [c[3][0], c[3][1] + 24]]), fill: 'url(#slabFront)' }, s);
  const clip = svg('clipPath', { id: 'seaClip' }, defs); svg('polygon', { points: poly(c) }, clip);
  const table = svg('g', { 'clip-path': 'url(#seaClip)' }, s);
  svg('polygon', { points: poly(c), fill: 'url(#seaWater)' }, table);
  svg('polygon', { points: poly(c), fill: 'url(#seaSheen)' }, table);
  // wave texture: short light strokes on the water
  for (let i = 0; i < 140; i++) {
    const gx = (i * 137) % GW, gy = 20 + ((i * 89) % (GH - 20));
    const [x, y] = P(gx, gy); const k = S(gy);
    svg('path', { d: `M${f(x)},${f(y)} q${f(5 * k)},${f(-2 * k)} ${f(10 * k)},0`, fill: 'none', stroke: 'rgba(190,215,255,.16)', 'stroke-width': 1 }, table);
  }
  // land: extruded edge, then top, then a soft coastline highlight
  for (const land of [NORTH, SOUTH]) {
    const d = smooth(land, true);
    svg('path', { d, fill: '#3E3A33', transform: 'translate(0,9)' }, table);
    svg('path', { d, fill: 'url(#seaLandTop)' }, table);
    svg('path', { d, fill: 'none', stroke: 'rgba(245,240,225,.55)', 'stroke-width': 1.4 }, table);
  }
  // shallow-water halo around the coasts
  for (const land of [NORTH, SOUTH]) svg('path', { d: smooth(land, true), fill: 'none', stroke: 'rgba(109,227,249,.16)', 'stroke-width': 16, transform: 'translate(0,4)' }, table);
  // land texture: soft dunes / ridges
  for (let i = 0; i < 26; i++) {
    const gx = (i * 211) % 600 + 20, gy = 400 + ((i * 53) % 180);
    const [x, y] = P(gx, gy);
    svg('path', { d: `M${f(x)},${f(y)} q16,-6 32,0`, fill: 'none', stroke: 'rgba(62,58,51,.28)', 'stroke-width': 1.2 }, table);
  }
  for (let i = 0; i < 18; i++) {
    const gx = (i * 173) % 1000, gy = 20 + ((i * 41) % 100);
    const [x, y] = P(gx, gy);
    svg('path', { d: `M${f(x)},${f(y)} l10,-6 l10,6`, fill: 'none', stroke: 'rgba(62,58,51,.3)', 'stroke-width': 1.2 }, table);
  }

  // anchorage zone
  const [ax, ay] = P(...PLACES.anchor); const ak = S(PLACES.anchor[1]);
  svg('ellipse', { cx: ax, cy: ay, rx: 128 * ak, ry: 62 * ak, fill: 'rgba(227,235,244,.04)', stroke: 'rgba(227,235,244,.38)', 'stroke-width': 1.4, 'stroke-dasharray': '2 6', 'stroke-linecap': 'round' }, table);

  // roads on land: Khor Fakkan -> warehouse (bonded truck), home port -> warehouse
  const road = (pts: [number, number][]) => {
    const d = smooth(pts);
    svg('path', { d, fill: 'none', stroke: '#3E3A33', 'stroke-width': 10, 'stroke-linecap': 'round' }, table);
    svg('path', { d, fill: 'none', stroke: '#2A3147', 'stroke-width': 7, 'stroke-linecap': 'round' }, table);
    svg('path', { d, fill: 'none', stroke: 'rgba(245,247,250,.55)', 'stroke-width': 1, 'stroke-dasharray': '6 7' }, table);
  };
  road([[676, 452], [600, 466], [500, 478], [400, 482], [356, 476]]);
  road([[246, 352], [270, 400], [300, 446]]);

  // waiting lane through the strait to the home port
  svg('path', { d: smooth(WAIT_LANE), fill: 'none', stroke: 'rgba(109,227,249,.55)', 'stroke-width': 2.4, 'stroke-dasharray': '10 8', 'marker-end': 'url(#seaArrT)' }, table);

  // disruption across the strait: hatched barrier, buoys, warning sign
  const bar1 = P(586, 206), bar2 = P(618, 250);
  svg('line', { x1: bar1[0], y1: bar1[1], x2: bar2[0], y2: bar2[1], stroke: 'url(#seaHatch)', 'stroke-width': 16, 'stroke-linecap': 'round' }, table);
  svg('line', { x1: bar1[0], y1: bar1[1], x2: bar2[0], y2: bar2[1], stroke: '#FF8A80', 'stroke-width': 1.5, 'stroke-opacity': .9 }, table);
  for (let i = 0; i <= 4; i++) {
    const x = bar1[0] + (bar2[0] - bar1[0]) * i / 4, y = bar1[1] + (bar2[1] - bar1[1]) * i / 4;
    svg('circle', { cx: f(x), cy: f(y - 3), r: 3.2, fill: '#FF8A80', stroke: '#04070F', 'stroke-width': 1 }, table);
  }
  const [wx, wy] = P(...PLACES.strait);
  const sign = svg('g', { transform: `translate(${f(wx + 30)},${f(wy - 34)})` }, s);
  svg('rect', { x: -1.5, y: 0, width: 3, height: 26, fill: '#A9B6CC' }, sign);
  svg('polygon', { points: '0,-22 19,10 -19,10', fill: '#FF8A80', stroke: '#04070F', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, sign);
  svg('rect', { x: -1.6, y: -12, width: 3.2, height: 11, rx: 1.4, fill: '#04070F' }, sign);
  svg('circle', { cx: 0, cy: 4, r: 1.9, fill: '#04070F' }, sign);

  // ports: quays, yards, cranes
  const quay = (pts: [number, number][]) => svg('polygon', { points: poly(pts.map(p => P(...p))), fill: '#8D99B0', stroke: '#C9D3E2', 'stroke-width': 1 }, s);
  quay([[180, 334], [300, 340], [304, 352], [176, 346]]);
  yard(s, 196, 372, 5, 2, .9, 1);
  crane(s, 205, 338, [.55, -.6], .95); crane(s, 262, 342, [.55, -.6], .95);
  // Khor Fakkan terminal on the outer coast
  quay([[672, 388], [704, 390], [724, 504], [690, 508]]);
  yard(s, 622, 420, 2, 3, .85, 3); yard(s, 640, 470, 2, 2, .85, 2);
  // K7 is fixed in Case B: its carrier lands it at Khor Fakkan (muted, outlined)
  { const [x, y] = P(650, 500); const k = S(500); isoBox(s, x, y, 26 * k, 12 * k, [8 * k, -6 * k], '#B9C4D6', '#8D99B0', '#6E7A92', '#E3EBF4'); }
  crane(s, 700, 410, [.9, .12], .95); crane(s, 708, 458, [.9, .12], .95);

  // Khor Fakkan truck slots for the decisions (two in Case B), filled by the containers that divert
  const kfBoxes = (Object.keys(st.route) as string[]).filter(k => st.route[k] === 'KF');
  truck(s, 628, 470, kfBoxes[0] || null, .9); truck(s, 604, 486, kfBoxes[1] || null, .9);

  warehouse(s, PLACES.wh[0], PLACES.wh[1]);

  // a small feeder inside the Gulf: K6 is fixed in Case B (already inside, it waits)
  ship(s, 404, 246, [], { sel: false, asked: false, dim: true, moving: true, small: true, id: 'K6' });

  // diversion routes for ships whose containers divert
  const ships: Ship[] = ['VSL-N1', 'VSL-S2', 'VSL-S1'];
  for (const sh of ships) {
    const div = SHIP_BOXES[sh].some(k => st.route[k] === 'KF');
    if (!div) continue;
    const known = st.asked === sh;
    svg('path', { d: smooth([SHIP_POS[sh], ...DIVERT[sh]]), fill: 'none', stroke: '#04070F', 'stroke-opacity': .5, 'stroke-width': 7, 'stroke-linecap': 'round' }, s);
    svg('path', { d: smooth([SHIP_POS[sh], ...DIVERT[sh]]), fill: 'none', stroke: '#7E9BFF', 'stroke-width': known ? 4 : 3.2, 'stroke-dasharray': known ? '' : '9 7', 'stroke-linecap': 'round', 'marker-end': 'url(#seaArrB)', class: 'sea-route' + (st.selected === sh ? ' is-sel' : '') }, s);
  }
  // the call: importer's warehouse to the asked ship line
  if (st.asked) {
    const a = P(PLACES.wh[0] + 30, PLACES.wh[1] - 40), b = P(SHIP_POS[st.asked][0], SHIP_POS[st.asked][1] - 30);
    const mx = (a[0] + b[0]) / 2, my = Math.min(a[1], b[1]) - 150;
    svg('path', { d: `M${f(a[0])},${f(a[1] - 40)} Q${f(mx)},${f(my)} ${f(b[0])},${f(b[1] - 40)}`, fill: 'none', stroke: '#6DE3F9', 'stroke-width': 2, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round', class: 'sea-call' }, s);
  }

  // air freight: a plane bound for the warehouse
  const air = st.air.drill + st.air.led > 0;
  if (air && !st.narrow) {
    const end = P(PLACES.wh[0] + 10, PLACES.wh[1] - 30);
    const sx = st.narrow ? 400 : 20, sy = st.narrow ? 150 : 40;
    svg('path', { d: `M${sx},${sy} Q${f(end[0] - 60)},${f(sy + 40)} ${f(end[0] - 4)},${f(end[1] - 70)}`, fill: 'none', stroke: 'rgba(245,247,250,.75)', 'stroke-width': 1.8, 'stroke-dasharray': '3 7', 'stroke-linecap': 'round', 'marker-end': 'url(#seaArrW)' }, s);
    plane(s, st.narrow ? 470 : 150, st.narrow ? 170 : 64, st.narrow ? 1.3 : 1.1);
  }

  // the three ship lines
  const order: Ship[] = ['VSL-N1', 'VSL-S2', 'VSL-S1'];
  for (const sh of order) {
    const [gx, gy] = SHIP_POS[sh];
    const g = ship(s, gx, gy, SHIP_BOXES[sh].map(k => ({ k, route: st.route[k] })), { sel: st.selected === sh, asked: st.asked === sh, dim: false, moving: sh === 'VSL-S1', id: sh });
    g.addEventListener('click', () => onShip(sh));
  }

  // ---------- HTML pins ----------
  const pins: Pin[] = [];
  const at = (g: [number, number], dx = 0, dy = 0) => { const [x, y] = P(...g); return { x: x + dx, y: y + dy }; };
  if (st.narrow) pins.push({ x: 566, y: 336, html: '<b>← to the home port</b>', cls: 'place', place: 'right' });
  else pins.push({ ...at(PLACES.home, 10, 36), html: '<b>Home port</b><span>inside the Gulf</span>', cls: 'place', place: 'below' });
  pins.push({ ...at([712, 540], 10, 0), html: '<b>Khor Fakkan</b><span>outside the strait</span>', cls: 'place', place: 'right' });
  if (st.narrow) pins.push({ x: 570, y: 196, html: '<b>Strait closed</b>', cls: 'harm', place: 'right' });
  else pins.push({ ...at(PLACES.strait, -6, -64), html: '<b>Strait disrupted</b><span>lane closed for now</span>', cls: 'harm', place: 'above' });
  { const [nx, ny] = P(...SHIP_POS['VSL-N1']); const k = S(SHIP_POS['VSL-N1'][1]); pins.push({ x: nx + 10 * k + 92, y: ny - 78 * k - 18, html: '<i class="ic-clock" aria-hidden="true"></i><b>At anchor</b><span>waiting for the strait to reopen</span>', cls: 'wait', place: 'right', minor: true }); }
  pins.push({ ...at(PLACES.wh, 20, 26), html: '<b>Importer’s warehouse</b>', cls: 'place', place: 'below', minor: true });
  pins.push({ ...at([520, 476], 0, -10), html: '<span>bonded truck to the warehouse</span>', cls: 'road', place: 'above', minor: true });
  pins.push({ ...at([404, 246], 0, -24), html: '<span>K6: already inside the Gulf (fixed)</span>', cls: 'fixed', place: 'above', minor: true });
  pins.push({ ...at([650, 500], -10, -4), html: '<span>K7: landed here by its carrier (fixed)</span>', cls: 'fixed', place: 'left', minor: true });
  if (air) pins.push({ x: st.narrow ? 566 : 250, y: st.narrow ? 470 : 92, place: st.narrow ? 'right' : 'below', html: `<i class="ic-plane" aria-hidden="true"></i><b>By air</b><span>${st.air.drill} drill kits${st.air.led ? `, ${st.air.led} LED panels` : ''}</span>`, cls: 'air' });
  for (const sh of ships) {
    const [gx, gy] = SHIP_POS[sh]; const k = S(gy);
    const name = sh.replace('VSL-', '');
    const known = st.asked === sh;
    const badge = known ? `<em class="known">✓${st.compact ? '' : ' answer known'}</em>` : `<em class="maybe">?${st.compact ? '' : ' may refuse'}</em>`;
    pins.push({ x: P(gx, gy)[0] + (st.narrow && sh === 'VSL-S1' ? -30 : 10) * k, y: P(gx, gy)[1] - 78 * k, html: `<b>${name}</b>${badge}`, cls: 'ship' + (st.selected === sh ? ' sel' : ''), ship: sh, place: 'above' });
    const div = SHIP_BOXES[sh].filter(k2 => st.route[k2] === 'KF');
    if (div.length) {
      const mid = DIVERT[sh][1];
      pins.push({ ...at(mid, 14, 0), html: known ? '<b>✓</b>' : '<b>?</b>', cls: 'routeq' + (known ? ' known' : ''), place: 'right', minor: false });
    }
  }
  const layer = document.createElement('div'); layer.className = 'sea-pins';
  for (const p of pins) {
    if (st.compact && p.minor) continue;
    const el = document.createElement('div');
    el.className = `sea-pin ${p.cls} at-${p.place || 'above'}`;
    el.style.left = ((p.x - vb[0]) / vb[2] * 100).toFixed(2) + '%';
    el.style.top = ((p.y - vb[1]) / vb[3] * 100).toFixed(2) + '%';
    el.innerHTML = p.html;
    el.setAttribute('aria-hidden', 'true');
    if (p.ship) { const sh = p.ship; el.addEventListener('click', () => onShip(sh)); }
    layer.appendChild(el);
  }
  host.appendChild(layer);
  return s;
}
