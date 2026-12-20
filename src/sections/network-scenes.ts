// Seven miniature isometric scenes for the seven-project network (chapter 04).
// Each scene is one lit diorama on a 12 × 12 platform, drawn as an SVG string.
// Illustration only: no numbers, no data. Same isometric convention as the warehouse scene.

export type SceneKey = 'retail' | 'forecast' | 'aviation' | 'maritime' | 'pharma' | 'perishables' | 'drone';

export const SCENE_VIEWBOX = '22 -2 196 172';
const U = 8.4, OX = 120, OY = 56;
const iso = (x: number, y: number, z = 0): [number, number] => [OX + (x - y) * 0.866 * U, OY + (x + y) * 0.5 * U - z * U];
const f = (n: number) => n.toFixed(1);
const pts = (p: [number, number][]) => p.map(q => f(q[0]) + ',' + f(q[1])).join(' ');

// colour helpers: mix towards white (k > 0) or black (k < 0)
function hex(c: string) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function shade(c: string, k: number) {
  const [r, g, b] = hex(c), t = k > 0 ? 255 : 0, a = Math.abs(k);
  const m = (v: number) => Math.round(v + (t - v) * a).toString(16).padStart(2, '0');
  return '#' + m(r) + m(g) + m(b);
}

class Scene {
  out: string[] = [];
  constructor(public id: string) {}
  add(s: string) { this.out.push(s); return this; }
  poly(p: [number, number][], attrs: string) { return this.add(`<polygon points="${pts(p)}" ${attrs}/>`); }
  line(a: [number, number], b: [number, number], attrs: string) { return this.add(`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" ${attrs}/>`); }
  path(d: string, attrs: string) { return this.add(`<path d="${d}" ${attrs}/>`); }
  /** A lit box: top lightest, left (facing the viewer's left) mid, right darkest. */
  box(x: number, y: number, z: number, w: number, d: number, h: number, c: string, opts: { stroke?: string; top?: string; sw?: number } = {}) {
    const top: [number, number][] = [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)];
    const left: [number, number][] = [iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h)];
    const right: [number, number][] = [iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h)];
    const st = opts.stroke ?? shade(c, -.45), sw = opts.sw ?? .6;
    this.poly(left, `fill="${shade(c, -.08)}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"`);
    this.poly(right, `fill="${shade(c, -.32)}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"`);
    this.poly(top, `fill="${opts.top ?? shade(c, .22)}" stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"`);
    return this;
  }
  /** The ground slab every scene stands on. `floor` paints the top. */
  platform(top: string, side: string, floor?: (s: Scene) => void) {
    const c = iso(6, 6, -1.2);
    this.add(`<ellipse cx="${f(c[0])}" cy="${f(c[1] + 6)}" rx="104" ry="30" fill="url(#${this.id}-pool)"/>`);
    this.box(0, 0, -1, 12, 12, 1, side, { top, stroke: shade(side, -.4) });
    this.poly([iso(0, 0), iso(12, 0), iso(12, 12), iso(0, 12)], `fill="url(#${this.id}-sheen)"`);
    floor?.(this);
    // a thin lit rim along the two front edges
    this.add(`<polyline points="${pts([iso(0, 12), iso(12, 12), iso(12, 0)])}" fill="none" stroke="rgba(227,235,244,.35)" stroke-width="1"/>`);
    return this;
  }
  defs(extra = '') {
    return `<defs>
      <radialGradient id="${this.id}-pool" cx="50%" cy="45%" r="55%"><stop offset="0" stop-color="#6DE3F9" stop-opacity=".22"/><stop offset="1" stop-color="#6DE3F9" stop-opacity="0"/></radialGradient>
      <linearGradient id="${this.id}-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient>
      ${extra}</defs>`;
  }
  svg(extra = '') {
    return `<svg viewBox="${SCENE_VIEWBOX}" class="nw-scene" aria-hidden="true" focusable="false">${this.defs(extra)}${this.out.join('')}</svg>`;
  }
}

// a grid of floor lines in iso space
function floorGrid(s: Scene, step: number, stroke: string, x0 = 0, x1 = 12, y0 = 0, y1 = 12) {
  for (let x = x0 + step; x < x1; x += step) s.line(iso(x, y0), iso(x, y1), `stroke="${stroke}" stroke-width=".6"`);
  for (let y = y0 + step; y < y1; y += step) s.line(iso(x0, y), iso(x1, y), `stroke="${stroke}" stroke-width=".6"`);
}

// ---------------- retail: a store floor with two stocked gondolas and a till ----------------
function retail(id: string) {
  const s = new Scene(id);
  s.platform('#C9D2E2', '#5B6785', t => floorGrid(t, 2, 'rgba(14,20,36,.12)'));
  const prod = ['#4A73F0', '#FF8A80', '#6DE3F9', '#B4A2F4', '#F3C77A', '#7FD1A8'];
  const gondola = (y: number, seed: number) => {
    s.box(1.2, y, 0, 7.6, 1.5, 4.4, '#E7ECF4');
    // shelves on the front face, stocked with goods; one gap shows an empty facing
    for (let r = 0; r < 3; r++) {
      const z = .35 + r * 1.35;
      s.box(1.2, y + 1.5, z - .12, 7.6, .55, .12, '#AEB8C9');
      for (let i = 0; i < 7; i++) {
        if ((i + r + seed) % 9 === 4) continue;
        s.box(1.45 + i * 1.04, y + 1.55, z, .82, .45, .95 - ((i + r) % 3) * .15, prod[(i * 2 + r + seed) % prod.length]);
      }
    }
  };
  gondola(1.0, 0);
  gondola(5.4, 3);
  // checkout counter with a till and a basket
  s.box(9.2, 8.6, 0, 2.2, 2.6, 1.3, '#315DE8');
  s.box(9.6, 9.1, 1.3, .9, .8, .55, '#1B243A');
  s.box(2.2, 9.6, 0, 1.4, 1.1, .7, '#FF8A80');
  return s.svg();
}

// ---------------- demand forecasting: a forecast board above stacked stock ----------------
function forecast(id: string) {
  const s = new Scene(id);
  s.platform('#8E99B0', '#4A5675', t => floorGrid(t, 3, 'rgba(14,20,36,.12)'));
  // board on two posts at the back
  for (const x of [2, 10]) s.box(x - .15, 1.3, 0, .3, .3, 2.2, '#3A4560');
  const B = (x: number, z: number) => iso(x, 1.6, z);
  s.poly([B(.8, 2), B(11.2, 2), B(11.2, 7.4), B(.8, 7.4)], 'fill="#0C1633" stroke="#6DE3F9" stroke-opacity=".55" stroke-width="1.1"');
  s.poly([B(.8, 7.4), B(11.2, 7.4), iso(11.2, 1.3, 7.4), iso(.8, 1.3, 7.4)], 'fill="#1B2C5C"');
  // history (solid) then forecast (dashed with a band) after a "now" line
  const hist = [[1.6, 3.4], [2.6, 4.3], [3.6, 3.7], [4.6, 4.9], [5.6, 4.2], [6.6, 5.2]];
  const fc = [[6.6, 5.2], [7.6, 5.0], [8.6, 5.6], [9.6, 5.4], [10.5, 5.9]];
  const band = [...fc.map(([x, z]) => B(x, z + .35 + (x - 6.6) * .22)), ...fc.slice().reverse().map(([x, z]) => B(x, z - .35 - (x - 6.6) * .22))];
  s.poly(band, 'fill="#8097FF" fill-opacity=".28"');
  s.add(`<polyline points="${pts(hist.map(([x, z]) => B(x, z)))}" fill="none" stroke="#6DE3F9" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`);
  s.add(`<polyline points="${pts(fc.map(([x, z]) => B(x, z)))}" fill="none" stroke="#B9C7FF" stroke-width="2" stroke-dasharray="4 3" stroke-linecap="round"/>`);
  s.line(B(6.6, 2.4), B(6.6, 7), 'stroke="rgba(227,235,244,.45)" stroke-width="1"');
  for (const [x, z] of hist) { const p = B(x, z); s.add(`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="1.8" fill="#6DE3F9"/>`); }
  // pallets of cartons in front
  const pallet = (x: number, y: number, tiers: number) => {
    s.box(x, y, 0, 3, 3, .3, '#8A6A45');
    for (let t = 0; t < tiers; t++) for (const [dx, dy] of [[0, 0], [1.5, 0], [0, 1.5], [1.5, 1.5]]) s.box(x + dx + .05, y + dy + .05, .3 + t * 1.15, 1.4, 1.4, 1.1, '#C4A27A');
  };
  pallet(2, 5.2, 2);
  pallet(6.6, 5.6, 1);
  pallet(3.6, 8.6, 1);
  return s.svg();
}

// ---------------- aviation: aircraft on the apron, spare part arriving on a cart ----------------
function aviation(id: string) {
  const s = new Scene(id);
  s.platform('#4A5368', '#2A3142', t => {
    t.line(iso(0, 6.5), iso(12, 6.5), 'stroke="#E3EBF4" stroke-opacity=".5" stroke-width="1.2" stroke-dasharray="6 5"');
    t.line(iso(0, 11), iso(12, 11), 'stroke="#E3EBF4" stroke-opacity=".25" stroke-width="1"');
  });
  const Z = 1.7, Y = 5.6;
  // shadow
  s.poly([iso(1.5, Y - .5), iso(11, Y - .5), iso(11, Y + .7), iso(1.5, Y + .7)], 'fill="#000" fill-opacity=".25"');
  s.poly([iso(5, Y, 0), iso(7, Y, 0), iso(5.6, Y + 4.6, 0), iso(4.6, Y + 4.6, 0)], 'fill="#000" fill-opacity=".18"');
  // far wing and engine
  s.poly([iso(5.2, Y, Z - .2), iso(7.2, Y, Z - .2), iso(5.6, Y - 4.6, Z), iso(4.6, Y - 4.6, Z)], 'fill="#9EAAC0" stroke="#6B7891" stroke-width=".6"');
  const eFar = [iso(5.4, Y - 1.8, Z - .7), iso(7.0, Y - 1.8, Z - .7)];
  s.line(eFar[0], eFar[1], 'stroke="#7D8BA6" stroke-width="6.5" stroke-linecap="round"');
  // tail fin and stabilisers
  s.poly([iso(1.3, Y, Z + .3), iso(3.0, Y, Z + .3), iso(1.8, Y, Z + 3.0), iso(1.1, Y, Z + 3.0)], 'fill="#315DE8" stroke="#1F3CA8" stroke-width=".6"');
  s.poly([iso(1.2, Y, Z + .2), iso(2.6, Y, Z + .2), iso(1.5, Y - 2, Z + .3), iso(1.0, Y - 2, Z + .3)], 'fill="#B9C3D6"');
  // fuselage: a lit capsule
  const a = iso(1.4, Y, Z), b = iso(10.8, Y, Z);
  s.line([a[0], a[1] + 2.5], [b[0], b[1] + 2.5], 'stroke="#7D8BA6" stroke-width="12" stroke-linecap="round"');
  s.line(a, b, 'stroke="#F5F7FA" stroke-width="11" stroke-linecap="round"');
  s.line([a[0] + 6, a[1] - 2.6], [b[0] - 10, b[1] - 2.6], 'stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-opacity=".9"');
  s.line(iso(3, Y, Z + .18), iso(9.6, Y, Z + .18), 'stroke="#315DE8" stroke-width="1.6" stroke-dasharray="1.6 2.2"');
  const ck = iso(10.6, Y, Z + .2); s.add(`<circle cx="${f(ck[0])}" cy="${f(ck[1])}" r="2" fill="#1B243A"/>`);
  // near wing and engine
  s.poly([iso(5.2, Y, Z - .3), iso(7.2, Y, Z - .3), iso(5.6, Y + 4.8, Z - .1), iso(4.6, Y + 4.8, Z - .1)], 'fill="#D5DCE8" stroke="#8C99B2" stroke-width=".6"');
  const eN = [iso(5.4, Y + 1.9, Z - .75), iso(7.1, Y + 1.9, Z - .75)];
  s.line(eN[0], eN[1], 'stroke="#AEB8C9" stroke-width="7" stroke-linecap="round"');
  s.add(`<circle cx="${f(eN[1][0] + 2)}" cy="${f(eN[1][1] + 1)}" r="3" fill="#2A3142"/>`);
  // nose gear on the ground, a grounded-aircraft cone in front
  s.line(iso(9.6, Y, Z - .5), iso(9.6, Y, 0), 'stroke="#2A3142" stroke-width="1.6"');
  const cone = iso(11.2, 8.2);
  s.add(`<path d="M${f(cone[0] - 3.4)},${f(cone[1])} L${f(cone[0])},${f(cone[1] - 9)} L${f(cone[0] + 3.4)},${f(cone[1])} Z" fill="#FF8A80"/><rect x="${f(cone[0] - 2.2)}" y="${f(cone[1] - 5)}" width="4.4" height="1.6" fill="#fff"/>`);
  // the spare part: a wheel-and-brake assembly on a cart, towed in from the front
  s.box(7.4, 9.6, .2, 2.6, 1.7, .35, '#315DE8');
  for (const [x, y] of [[7.8, 11.3], [9.6, 11.3]]) { const w = iso(x, y, .15); s.add(`<circle cx="${f(w[0])}" cy="${f(w[1])}" r="2" fill="#1B243A"/>`); }
  const hub = iso(8.7, 10.45, 1.25);
  s.add(`<ellipse cx="${f(hub[0])}" cy="${f(hub[1])}" rx="6.2" ry="6.6" fill="#1B243A" stroke="#6DE3F9" stroke-width="1.4"/><ellipse cx="${f(hub[0])}" cy="${f(hub[1])}" rx="2.6" ry="2.8" fill="#A9B6CC"/>`);
  s.box(5.4, 10, 0, 1.5, 1.3, 1.0, '#E7ECF4');
  return s.svg();
}

// ---------------- maritime: container ship alongside a terminal crane ----------------
function maritime(id: string) {
  const s = new Scene(id);
  // platform drawn by hand: water behind, quay in front
  const c = iso(6, 6, -1.2);
  s.add(`<ellipse cx="${f(c[0])}" cy="${f(c[1] + 6)}" rx="104" ry="30" fill="url(#${id}-pool)"/>`);
  s.box(0, 0, -1, 12, 6.6, .75, '#1F5592', { top: `url(#${id}-sea)`, stroke: '#123461' });
  s.box(0, 6.6, -1, 12, 5.4, 1, '#59647E', { top: '#8E99B0' });
  for (let i = 0; i < 6; i++) { const y = .6 + i * 1; s.path(`M${pts([iso(.5 + (i % 2), y, -.25)])} L${pts([iso(3 + (i % 2), y, -.25)])}`, 'stroke="#9FE7F5" stroke-opacity=".35" stroke-width="1"'); }
  // quay edge bollards line
  s.line(iso(0, 6.6), iso(12, 6.6), 'stroke="#E3EBF4" stroke-opacity=".55" stroke-width="1.2"');
  // ship hull, waterline stripe, bow
  const z0 = -.25, Y0 = 1.6, Y1 = 5.2;
  s.box(1, Y0, z0, 8.2, Y1 - Y0, 1.5, '#24365C', { top: '#3A4C74' });
  s.poly([iso(1, Y1, z0), iso(9.2, Y1, z0), iso(9.2, Y1, z0 + .35), iso(1, Y1, z0 + .35)], 'fill="#8E3B3B"');
  s.poly([iso(9.2, Y0, z0), iso(11.4, (Y0 + Y1) / 2, z0), iso(9.2, Y1, z0)], 'fill="#1A284A"');
  s.poly([iso(9.2, Y1, z0), iso(11.4, (Y0 + Y1) / 2, z0), iso(11.4, (Y0 + Y1) / 2, z0 + 1.5), iso(9.2, Y1, z0 + 1.5)], 'fill="#2C4068" stroke="#162749" stroke-width=".6"');
  s.poly([iso(9.2, Y0, z0 + 1.5), iso(11.4, (Y0 + Y1) / 2, z0 + 1.5), iso(9.2, Y1, z0 + 1.5)], 'fill="#3A4C74"');
  // bridge house at the stern
  s.box(1.3, Y0 + .4, z0 + 1.5, 1.2, Y1 - Y0 - .8, 2.6, '#E7ECF4');
  s.line(iso(2.5, Y0 + .7, z0 + 3.6), iso(2.5, Y1 - .5, z0 + 3.6), 'stroke="#1B243A" stroke-width="1.4"');
  // containers on deck
  const cols = ['#315DE8', '#FF8A80', '#6DE3F9', '#E7ECF4', '#B4A2F4', '#F3C77A'];
  for (let t = 0; t < 2; t++) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    if (t === 1 && (i + j) % 3 === 0) continue;
    s.box(2.9 + i * 1.22, Y0 + .25 + j * 1.08, z0 + 1.5 + t * .95, 1.12, .98, .9, cols[(i * 3 + j + t * 2) % cols.length], { sw: .5 });
  }
  // ship-to-shore crane on the quay, boom over the ship
  const leg = (x: number, y: number) => s.line(iso(x, y, 0), iso(x, y, 5.6), 'stroke="#D5DCE8" stroke-width="2.2"');
  leg(5.2, 9.2); leg(7.2, 9.2);
  s.line(iso(5.2, 9.2, 2.8), iso(7.2, 9.2, 2.8), 'stroke="#D5DCE8" stroke-width="1.6"');
  leg(5.2, 7.2); leg(7.2, 7.2);
  s.line(iso(6.2, 10.4, 5.8), iso(6.2, .8, 5.8), 'stroke="#315DE8" stroke-width="3.2" stroke-linecap="round"');
  s.line(iso(5.2, 9.2, 5.6), iso(7.2, 7.2, 5.6), 'stroke="#D5DCE8" stroke-width="1.6"');
  s.line(iso(6.2, 3.6, 5.8), iso(6.2, 3.6, 3.4), 'stroke="#A9B6CC" stroke-width="1"');
  s.box(5.7, 3.2, 2.5, 1.0, .8, .8, '#FF8A80', { sw: .5 });
  // a stack of boxes waiting on the quay
  for (const [x, y, k] of [[1, 9.6, 0], [2.2, 9.6, 1], [1, 10.7, 2], [9, 9.4, 3], [10.2, 9.4, 4], [9, 10.5, 1]] as const)
    s.box(x, y, 0, 1.1, 1, .9, cols[k], { sw: .5 });
  return s.svg(`<linearGradient id="${id}-sea" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3D8BD6"/><stop offset="1" stop-color="#1B4E8E"/></linearGradient>`);
}

// ---------------- pharmaceuticals: a cold room and insulated medicine shippers ----------------
function pharma(id: string) {
  const s = new Scene(id);
  s.platform('#D6E2EE', '#6A7A96', t => floorGrid(t, 2, 'rgba(11,110,128,.12)'));
  // walk-in cold room with a glass door
  s.box(1, 1, 0, 6, 3, 5.4, '#E9EEF5');
  const D = (x: number, z: number) => iso(x, 4.01, z);
  s.poly([D(1.6, .3), D(5.0, .3), D(5.0, 4.6), D(1.6, 4.6)], 'fill="#BDEFF9" fill-opacity=".85" stroke="#0B6E80" stroke-width="1"');
  for (const z of [1.5, 2.9]) s.line(D(1.6, z), D(5.0, z), 'stroke="#0B6E80" stroke-opacity=".5" stroke-width=".8"');
  for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { const p = D(2.1 + i * 1.05, .45 + r * 1.4); s.add(`<rect x="${f(p[0] - 3.5)}" y="${f(p[1] - 8.5)}" width="7" height="8" rx="1" fill="#fff" stroke="#2347C4" stroke-width=".7"/>`); }
  // snowflake badge on the cold-room front
  const sf = D(6.1, 3.8);
  s.add(`<g transform="translate(${f(sf[0])},${f(sf[1])})" stroke="#0B6E80" stroke-width="1.5" stroke-linecap="round">${[0, 60, 120].map(a => `<line x1="0" y1="-5" x2="0" y2="5" transform="rotate(${a})"/>`).join('')}</g>`);
  s.box(7.4, 1.6, 0, 1.4, 1.6, 4.2, '#B9C3D6');
  // insulated shipper with a temperature display
  s.box(7.6, 6.8, 0, 3.0, 2.6, 2.2, '#F5F7FA');
  s.poly([iso(7.6, 9.4, 1.1), iso(10.6, 9.4, 1.1), iso(10.6, 9.4, 1.5), iso(7.6, 9.4, 1.5)], 'fill="#315DE8"');
  const disp = iso(10.61, 8.1, 1.6);
  s.add(`<polygon points="${pts([[disp[0], disp[1]], [disp[0] + 9, disp[1] - 5.2], [disp[0] + 9, disp[1] - 1], [disp[0], disp[1] + 4.2]])}" fill="#0C1633"/>`);
  s.line([disp[0] + 1.6, disp[1] + 1.2], [disp[0] + 7.4, disp[1] - 2.2], 'stroke="#6DE3F9" stroke-width="1.4"');
  // medicine cartons on a pallet, marked with a cross
  s.box(1.6, 6.6, 0, 4.2, 3.6, .3, '#8A9BB8');
  for (let t = 0; t < 2; t++) for (const [dx, dy] of [[0, 0], [2.05, 0], [0, 1.75], [2.05, 1.75]]) {
    if (t === 1 && dx > 0 && dy > 0) continue;
    const x = 1.7 + dx, y = 6.7 + dy, z = .3 + t * 1.1;
    s.box(x, y, z, 1.95, 1.65, 1.0, '#FFFFFF', { stroke: '#8C99B2' });
    const cx = iso(x + 1, y + 1.65, z + .5);
    s.add(`<path d="M${f(cx[0] - 2.6)},${f(cx[1] - .5)} h5.2 M${f(cx[0])},${f(cx[1] - 3.1)} v5.2" stroke="#2347C4" stroke-width="1.6"/>`);
  }
  return s.svg();
}

// ---------------- perishables: bread and produce crates against a clock ----------------
function perishables(id: string) {
  const s = new Scene(id);
  s.platform('#9C8473', '#4E3F3A', t => { for (let x = 1.5; x < 12; x += 1.5) t.line(iso(x, 0), iso(x, 12), 'stroke="rgba(30,18,10,.18)" stroke-width=".7"'); });
  const crate = (x: number, y: number, z: number, w: number, d: number) => {
    s.box(x, y, z, w, d, 1.3, '#B98652', { top: '#4A3424' });
    for (const zz of [.42, .86]) s.line(iso(x, y + d, z + zz), iso(x + w, y + d, z + zz), 'stroke="#6E4A2A" stroke-width=".9"');
    for (const zz of [.42, .86]) s.line(iso(x + w, y, z + zz), iso(x + w, y + d, z + zz), 'stroke="#5A3C22" stroke-width=".9"');
  };
  const loaf = (x: number, y: number, z: number) => {
    const p = iso(x, y, z);
    s.add(`<g transform="translate(${f(p[0])},${f(p[1])}) rotate(-26)"><ellipse rx="8" ry="4.4" fill="#C9874A"/><ellipse rx="7" ry="3.4" cy="-1" fill="#E3A866"/><path d="M-4,-3 l2,3 M0,-3.6 l2,3 M4,-3 l2,3" stroke="#A86A33" stroke-width=".9"/></g>`);
  };
  const fruit = (x: number, y: number, z: number, c: string) => { const p = iso(x, y, z); s.add(`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="3.4" fill="${c}"/><circle cx="${f(p[0] - 1)}" cy="${f(p[1] - 1.2)}" r="1" fill="#fff" fill-opacity=".55"/>`); };
  // back: bread crates stacked two high
  crate(1, 1.2, 0, 3.6, 2.6); crate(1, 1.2, 1.3, 3.6, 2.6);
  for (const [x, y] of [[1.8, 2.1], [3.0, 2.0], [2.1, 3.1], [3.6, 3.1]]) loaf(x, y, 2.75);
  crate(5.2, 1.2, 0, 3.6, 2.6);
  for (const [x, y] of [[6.0, 2.1], [7.4, 2.0], [6.5, 3.1]]) loaf(x, y, 1.45);
  // front: produce crates
  crate(1.4, 6, 0, 3.4, 2.6);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) fruit(1.9 + i * .8, 6.5 + j * .8, 1.35, (i + j) % 2 ? '#7FD1A8' : '#5FB98A');
  crate(5.6, 6.6, 0, 3.4, 2.6);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) fruit(6.1 + i * .8, 7.1 + j * .8, 1.35, (i * j) % 3 ? '#FF8A80' : '#F3A86B');
  // the clock: time is the constraint
  s.box(10.3, 2.6, 0, .35, .35, 3.6, '#2A3142');
  const ck = iso(10.45, 2.75, 5.0);
  s.add(`<g transform="translate(${f(ck[0])},${f(ck[1])})"><circle r="13" fill="#0C1633" stroke="#FFB347" stroke-width="2.6"/>${[0, 1, 2, 3].map(k => `<line x1="0" y1="-10" x2="0" y2="-8" stroke="#FFB347" stroke-width="1.4" transform="rotate(${k * 90})"/>`).join('')}<line x1="0" y1="0" x2="0" y2="-8" stroke="#F5F7FA" stroke-width="1.8" stroke-linecap="round" transform="rotate(300)"/><line x1="0" y1="0" x2="0" y2="-5.5" stroke="#F5F7FA" stroke-width="2.2" stroke-linecap="round" transform="rotate(200)"/><circle r="1.6" fill="#FFB347"/></g>`);
  return s.svg();
}

// ---------------- autonomous delivery: a drone over an industrial lane, a van on the road ----------------
function drone(id: string) {
  const s = new Scene(id);
  s.platform('#7C879E', '#3F4A64', t => {
    t.poly([iso(0, 6.2), iso(12, 6.2), iso(12, 8.8), iso(0, 8.8)], 'fill="#2A3142"');
    t.line(iso(0, 7.5), iso(12, 7.5), 'stroke="#F5F7FA" stroke-opacity=".7" stroke-width="1.1" stroke-dasharray="5 5"');
  });
  // industrial unit with a sawtooth roof and a loading door
  s.box(.8, .8, 0, 6.4, 3.6, 2.8, '#B9C3D6');
  for (let i = 0; i < 4; i++) {
    const x = .8 + i * 1.6;
    s.poly([iso(x, .8, 2.8), iso(x + 1.6, .8, 2.8), iso(x + 1.6, .8, 3.7)], 'fill="#8C99B2"');
    s.poly([iso(x, .8, 2.8), iso(x + 1.6, .8, 3.7), iso(x + 1.6, 4.4, 3.7), iso(x, 4.4, 2.8)], `fill="${i % 2 ? '#D5DCE8' : '#C9D2E2'}" stroke="#7D8BA6" stroke-width=".5"`);
    s.poly([iso(x + 1.6, .8, 2.8), iso(x + 1.6, .8, 3.7), iso(x + 1.6, 4.4, 3.7), iso(x + 1.6, 4.4, 2.8)], 'fill="#6DE3F9" fill-opacity=".45"');
  }
  s.poly([iso(2.4, 4.41, 0), iso(4.6, 4.41, 0), iso(4.6, 4.41, 1.9), iso(2.4, 4.41, 1.9)], 'fill="#5B6785" stroke="#3F4A64" stroke-width=".6"');
  for (let z = .35; z < 1.9; z += .38) s.line(iso(2.4, 4.42, z), iso(4.6, 4.42, z), 'stroke="#3F4A64" stroke-width=".5"');
  s.box(8.6, 1.4, 0, 2.6, 2.4, 1.6, '#8C99B2');
  // delivery van on the lane
  s.box(6.2, 6.6, .25, 3.0, 1.6, 1.4, '#F5F7FA');
  s.box(9.2, 6.6, .25, 1.1, 1.6, 1.0, '#E7ECF4');
  s.poly([iso(10.31, 6.8, .75), iso(10.31, 8.0, .75), iso(10.31, 8.0, 1.15), iso(10.31, 6.8, 1.15)], 'fill="#1B243A"');
  for (const x of [6.9, 9.4]) { const w = iso(x, 8.2, .2); s.add(`<ellipse cx="${f(w[0])}" cy="${f(w[1])}" rx="2.6" ry="2.2" fill="#1B243A"/>`); }
  s.poly([iso(6.2, 8.2, .9), iso(9.2, 8.2, .9), iso(9.2, 8.2, 1.1), iso(6.2, 8.2, 1.1)], 'fill="#315DE8"');
  // dashed flight path from the depot roof to the front of the lane
  const fp = [iso(4, 3, 4.2), iso(6, 7, 6.2), iso(8.5, 10.5, 5.0)];
  s.path(`M${f(fp[0][0])},${f(fp[0][1])} Q${f(fp[1][0])},${f(fp[1][1])} ${f(fp[2][0])},${f(fp[2][1])}`, 'fill="none" stroke="#6DE3F9" stroke-opacity=".7" stroke-width="1.2" stroke-dasharray="3 3"');
  // drone with a parcel, and its shadow on the ground
  const gx = 4.8, gy = 9.6, gz = 5.6;
  const sh = iso(gx, gy, 0);
  s.add(`<ellipse cx="${f(sh[0])}" cy="${f(sh[1])}" rx="11" ry="4.5" fill="#000" fill-opacity=".28"/>`);
  const c = iso(gx, gy, gz);
  s.line([c[0], c[1] + 2], [c[0], c[1] + 12], 'stroke="#A9B6CC" stroke-width=".8"');
  s.box(gx - .45, gy - .45, gz - 2.25, .9, .9, .8, '#C4A27A', { sw: .5 });
  const arms = [[-18, -2], [18, -2], [-10, 7], [10, 7]];
  for (const [dx, dy] of arms) s.line(c, [c[0] + dx, c[1] + dy], 'stroke="#1B243A" stroke-width="2"');
  for (const [dx, dy] of arms) s.add(`<ellipse cx="${f(c[0] + dx)}" cy="${f(c[1] + dy - 1.5)}" rx="8.5" ry="2.4" fill="#6DE3F9" fill-opacity=".35" stroke="#6DE3F9" stroke-width=".8"/>`);
  s.add(`<rect x="${f(c[0] - 6.5)}" y="${f(c[1] - 3.5)}" width="13" height="7" rx="2" fill="#F5F7FA" stroke="#1B243A" stroke-width=".8"/><circle cx="${f(c[0])}" cy="${f(c[1] + 2.6)}" r="1.3" fill="#315DE8"/>`);
  return s.svg();
}

const DRAW: Record<SceneKey, (id: string) => string> = { retail, forecast, aviation, maritime, pharma, perishables, drone };
export function sceneSVG(key: SceneKey, id: string) { return DRAW[key](id); }
