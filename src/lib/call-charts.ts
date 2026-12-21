// Charts for "One phone call": carrier value, reliability and break-even.
// Hand-built SVG drawn at the real pixel width, so every font-size is on-screen px (>= 12).
import { svg, text, observeLayout } from './dom';
import { C, bindTip } from './charts';

// Light-surface (porcelain) inks and the carrier palette stepped for light mode.
// Validated with the dataviz validator: light on #FFFFFF, all-pairs, PASS.
export const L = {
  ink: '#0E1424', ink2: '#465169', grid: 'rgba(14,20,36,.09)', axis: 'rgba(14,20,36,.34)',
  teal: '#0B6E80', coral: '#B3261E', amber: '#8A5000', cobalt: '#2347C4', surface: '#F5F7FA',
};
// Carrier identity: colour + shape, never colour alone. Dark values are the site's validated set.
export const SHIP = {
  'VSL-N1': { dark: C.s1, light: '#1786A6', shape: 'circle' as Shape, name: 'N1' },
  'VSL-S1': { dark: C.s2, light: '#6F5FE0', shape: 'square' as Shape, name: 'S1' },
  'VSL-S2': { dark: C.s3, light: '#C9427F', shape: 'triangle' as Shape, name: 'S2' },
} as Record<string, { dark: string; light: string; shape: Shape; name: string }>;
export type Shape = 'circle' | 'square' | 'triangle';

export const scale = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
export function ticks(lo: number, hi: number, n: number) {
  const span = hi - lo, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
  const out: number[] = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

// A marker in one of three shapes, centred on (cx, cy), roughly the same visual area.
export function glyph(p: Element, shape: Shape, cx: number, cy: number, r: number, attrs: Record<string, string | number> = {}) {
  if (shape === 'circle') return svg('circle', { cx, cy, r, ...attrs }, p);
  if (shape === 'square') { const s = r * 1.75; return svg('rect', { x: cx - s / 2, y: cy - s / 2, width: s, height: s, rx: 1.5, ...attrs }, p); }
  const k = r * 1.3;
  return svg('path', { d: `M${cx},${cy - k * 1.05} L${cx + k},${cy + k * .75} L${cx - k},${cy + k * .75} Z`, 'stroke-linejoin': 'round', ...attrs }, p);
}
// Inline HTML/SVG swatch for legends and tables.
export function glyphHTML(ship: string, mode: 'dark' | 'light') {
  const s = SHIP[ship]; const col = s[mode];
  const shape = s.shape === 'circle' ? `<circle cx="7" cy="7" r="5.5" fill="${col}"/>`
    : s.shape === 'square' ? `<rect x="2" y="2" width="10" height="10" rx="1.5" fill="${col}"/>`
      : `<path d="M7,1.2 L12.6,11.6 L1.4,11.6 Z" fill="${col}"/>`;
  return `<svg class="cc-gl" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">${shape}</svg>`;
}

// Mount: draws at the host's content width and redraws on resize. Returns a re-render function.
export function mountW(host: HTMLElement, draw: (w: number) => SVGElement) {
  const width = () => { const cs = getComputedStyle(host); return Math.max(240, Math.floor(host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight))); };
  const render = () => {
    const s = draw(width()); s.classList.add('chart');
    const old = host.querySelector(':scope > svg.chart');
    if (old) old.replaceWith(s); else host.prepend(s);
  };
  render();
  let last = host.clientWidth;
  observeLayout(host, () => { if (Math.abs(host.clientWidth - last) > 4) { last = host.clientWidth; render(); } });
  return render;
}

// Tick labels that never collide: the selected value first, then the rest where they fit.
function xTickLabels(s: Element, xs: number[], x: (v: number) => number, y: number, sel: number) {
  const drawn: number[] = [];
  const order = [sel, ...xs.filter(v => !(Math.abs(v - sel) < 1e-9))];
  for (const q of order) {
    if (!xs.some(v => Math.abs(v - q) < 1e-9)) continue;
    const px = x(q);
    if (drawn.some(d => Math.abs(d - px) < 34)) continue;
    drawn.push(px);
    const on = Math.abs(q - sel) < 1e-9;
    text(s, px, y, Math.round(q * 100) + '%', { fill: on ? C.text : C.faint, 'font-size': 12, 'text-anchor': 'middle', 'font-weight': on ? 600 : 400 });
  }
}

// Make a mark a button that also shows the tooltip.
export function pickable(g: Element, tip: () => string, label: string, onPick?: () => void, pressed?: boolean) {
  bindTip(g, tip, label);
  if (!onPick) return;
  g.setAttribute('role', 'button');
  if (pressed !== undefined) g.setAttribute('aria-pressed', String(pressed));
  g.addEventListener('click', onPick);
  g.addEventListener('keydown', (e: Event) => { const k = (e as KeyboardEvent).key; if (k === 'Enter' || k === ' ') { e.preventDefault(); onPick(); } });
}

// ---------- 1. carrier bars with 95% intervals (light surface) ----------
export interface BarRow { ship: string; value: number; ci: number; best: boolean; tip: string; label: string }
export function carrierBars(rows: BarRow[], o: { max: number; fmt: (v: number) => string; axis: string }) {
  return (w: number) => {
    const narrow = w < 560;
    const lw = narrow ? 0 : 150, rowH = narrow ? 76 : 62, top = 6, bottom = 46, right = 104;
    const H = top + rows.length * rowH + bottom;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group', 'aria-label': 'Value of one true answer from each ship line' });
    const x = scale(0, o.max, lw + 4, w - right);
    for (const t of ticks(0, o.max, narrow ? 3 : 6)) {
      svg('line', { x1: x(t), x2: x(t), y1: top, y2: H - bottom + 4, stroke: t === 0 ? L.axis : L.grid, 'stroke-width': t === 0 ? 1.5 : 1 }, s);
      text(s, x(t), H - bottom + 21, t === 0 ? '0' : o.fmt(t), { fill: L.ink2, 'font-size': 12, 'text-anchor': t === 0 ? 'start' : 'middle' });
    }
    text(s, lw + 4, H - 5, o.axis, { fill: L.ink2, 'font-size': 12 });
    rows.forEach((r, i) => {
      const sh = SHIP[r.ship];
      const y0 = top + i * rowH;
      const cy = y0 + (narrow ? 46 : rowH / 2);
      const bh = 22;
      // label: glyph + ship line, and a tag for the best
      const lx = narrow ? lw + 4 : 0, ly = narrow ? y0 + 20 : cy + 5;
      glyph(s, sh.shape, lx + 7, ly - 5, 6, { fill: sh.light });
      const lt = text(s, lx + 20, ly, `Ship line ${sh.name}`, { fill: L.ink, 'font-size': 15, 'font-weight': r.best ? 600 : 500 });
      if (r.best && narrow) { const ts = svg('tspan', { fill: L.teal, 'font-size': 13, 'font-weight': 600, dx: 10 }, lt); ts.textContent = '★ most valuable here'; }
      const g = svg('g', { class: 'mark' }, s);
      const x0 = x(0), xv = x(Math.max(0, r.value));
      svg('rect', { x: x0 - 4, y: cy - bh / 2 - 8, width: Math.max(xv, x(r.value + r.ci)) - x0 + 60, height: bh + 16, fill: 'transparent', class: 'hit', rx: 6 }, g);
      // bar: rounded data end, square at the baseline
      const bw = Math.max(0, xv - x0);
      if (bw > 0) {
        const rr = Math.min(4, bw);
        svg('path', { d: `M${x0},${cy - bh / 2} H${x0 + bw - rr} Q${x0 + bw},${cy - bh / 2} ${x0 + bw},${cy - bh / 2 + rr} V${cy + bh / 2 - rr} Q${x0 + bw},${cy + bh / 2} ${x0 + bw - rr},${cy + bh / 2} H${x0} Z`, fill: sh.light, 'fill-opacity': r.best ? 1 : .55 }, g);
      }
      // 95% interval whisker
      const lo = x(Math.max(0, r.value - r.ci)), hi = x(r.value + r.ci);
      svg('line', { x1: lo, x2: hi, y1: cy, y2: cy, stroke: L.ink, 'stroke-width': 2 }, g);
      for (const e of [lo, hi]) svg('line', { x1: e, x2: e, y1: cy - 7, y2: cy + 7, stroke: L.ink, 'stroke-width': 2 }, g);
      const vx = Math.max(hi, xv) + 10;
      const flip = vx + 120 > w;
      const vt = text(s, flip ? lo - 10 : vx, cy + 5, o.fmt(r.value), { fill: flip ? '#fff' : L.ink, 'font-size': 15, 'font-weight': 600, 'text-anchor': flip ? 'end' : 'start' });
      if (r.best && !narrow) {
        if (!flip && vx + 270 <= w) { const ts = svg('tspan', { fill: L.teal, 'font-size': 13, 'font-weight': 600, dx: 10 }, vt); ts.textContent = '★ most valuable here'; }
        else text(s, lx + 20, ly + 19, '★ most valuable here', { fill: L.teal, 'font-size': 12.5, 'font-weight': 600 });
      }
      pickable(g, () => r.tip, r.label);
    });
    return s;
  };
}

// ---------- 2. value by refusal rate, per ship line (dark) ----------
export interface LSeries { ship: string; pts: { x: number; y: number; ci: number }[] }
export function valueLines(series: LSeries[], o: { sel: number; caseId: string; xs: number[]; yMax: number; fmt: (v: number) => string; kfmt: (v: number) => string; tip: (sh: string, p: { x: number; y: number; ci: number }) => string; onPick: (q: number) => void; note?: { ship: string; x: number; text: string } }) {
  return (w: number) => {
    const narrow = w < 560;
    const H = narrow ? 330 : 380, Lm = narrow ? 44 : 58, R = narrow ? 40 : 64, T = 34, B = 50;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group', 'aria-label': `Value of one true answer by refusal rate, Case ${o.caseId}` });
    const x = scale(0, 0.7, Lm, w - R);
    const y = scale(0, o.yMax, H - B, T);
    for (const t of ticks(0, o.yMax, 5)) {
      svg('line', { x1: Lm, x2: w - R, y1: y(t), y2: y(t), stroke: t === 0 ? C.axis : C.grid }, s);
      text(s, Lm - 8, y(t) + 4, o.kfmt(t), { fill: C.faint, 'font-size': 12, 'text-anchor': 'end' });
    }
    text(s, 0, 14, 'AED saved by one true answer', { fill: C.muted, 'font-size': 12 });
    xTickLabels(s, o.xs, x, H - B + 20, o.sel);
    text(s, Lm, H - 6, narrow ? 'Refusal rate (assumed; tested values)' : 'Chance a ship line refuses a diversion (assumed; tested values only)', { fill: C.muted, 'font-size': 12 });
    // selected refusal rate
    svg('rect', { x: x(o.sel) - 14, y: T - 10, width: 28, height: H - B - T + 14, rx: 8, fill: 'rgba(74,115,240,.18)' }, s);
    svg('path', { d: `M${x(o.sel) - 5},${H - B + 31} l5,-5 l5,5 Z`, fill: C.cobalt }, s);
    const ends: { y: number; ship: string }[] = [];
    for (const se of series) {
      const col = SHIP[se.ship].dark;
      const band = se.pts.map(p => `${x(p.x)},${y(p.y + p.ci)}`).concat(se.pts.slice().reverse().map(p => `${x(p.x)},${y(Math.max(0, p.y - p.ci))}`));
      svg('polygon', { points: band.join(' '), fill: col, 'fill-opacity': .22 }, s);
      svg('polyline', { points: se.pts.map(p => `${x(p.x)},${y(p.y)}`).join(' '), fill: 'none', stroke: col, 'stroke-width': 2, 'stroke-linejoin': 'round' }, s);
      const lp = se.pts[se.pts.length - 1]; ends.push({ y: y(lp.y), ship: se.ship });
    }
    // tested points on top, selected ones larger
    for (const se of series) {
      const col = SHIP[se.ship].dark, shp = SHIP[se.ship].shape;
      for (const p of se.pts) {
        const on = Math.abs(p.x - o.sel) < 1e-9;
        const g = svg('g', { class: 'mark', 'data-x': p.x, 'data-s': se.ship }, s);
        svg('circle', { cx: x(p.x), cy: y(p.y), r: 13, fill: 'transparent', class: 'hit' }, g);
        if (on) svg('circle', { cx: x(p.x), cy: y(p.y), r: 10, fill: 'none', stroke: C.text, 'stroke-width': 1.5 }, g);
        glyph(g, shp, x(p.x), y(p.y), on ? 6.5 : 4.5, { fill: col, stroke: C.surface, 'stroke-width': 1.5 });
        pickable(g, () => o.tip(se.ship, p), `Ship line ${SHIP[se.ship].name}, ${Math.round(p.x * 100)}% refusal: ${o.fmt(p.y)}. Select this refusal rate.`, () => o.onPick(p.x));
      }
    }
    // direct end labels, nudged apart
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;
    for (const e of ends) {
      text(s, w - R + 14, e.y + 5, SHIP[e.ship].name, { fill: C.text, 'font-size': 13, 'font-weight': 600 });
    }
    // one annotation at the peak of the leading line
    if (o.note) {
      const se = series.find(z => z.ship === o.note!.ship)!;
      const p = se.pts.find(z => Math.abs(z.x - o.note!.x) < 1e-9)!;
      const px = x(p.x), py = y(p.y);
      const left = px > w * .55;
      const tx = left ? px - 18 : px + 18, ty = Math.max(T + 22, py - 26);
      svg('path', { d: `M${px + (left ? -8 : 8)},${py - 6} L${tx},${ty + 4}`, stroke: C.muted, 'stroke-width': 1, fill: 'none' }, s);
      const lines = o.note.text.split('\n');
      lines.forEach((ln, i) => text(s, tx + (left ? -4 : 4), ty - (lines.length - 1 - i) * 16, ln, { fill: C.text, 'font-size': 12.5, 'text-anchor': left ? 'end' : 'start', 'font-weight': i === 0 ? 600 : 400 }));
    }
    return s;
  };
}

// ---------- 3. reliability heatmap with shape/pattern legend (dark) ----------
export type Sign = 'pos' | 'neg' | 'zero';
export const signOf = (v: number, ci: number): Sign => (v - ci > 0 ? 'pos' : v + ci < 0 ? 'neg' : 'zero');
export function trustHeat(o: { rows: number[]; cols: number[]; cell: (b: number, t: number) => { v: number; ci: number } | null; picked: [number, number]; max: number; fmt: (v: number) => string; short: (v: number) => string; onPick: (b: number, t: number) => void; uid: string }) {
  return (w: number) => {
    const narrow = w < 560;
    const Lm = w < 330 ? 36 : narrow ? 46 : 92, T = 50, cw = (w - Lm - 2) / o.cols.length, ch = narrow ? 44 : 50;
    const tiny = cw < 40; // very small phones: whole thousands, no ≈ prefix (the dotted edge still marks near-zero)
    const tinyFmt = (v: number) => (Math.abs(v) >= 999.5 ? (v < 0 ? '−' : '+') + Math.round(Math.abs(v) / 1000) + 'k' : o.short(v));
    const H = T + o.rows.length * ch + 34;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group', 'aria-label': 'Value of asking by believed and actual reliability' });
    const defs = svg('defs', {}, s);
    const pat = svg('pattern', { id: `${o.uid}-hatch`, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    svg('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: 'rgba(4,7,15,.55)', 'stroke-width': 2.4 }, pat);
    text(s, Lm, 14, 'How reliable the answer actually is →', { fill: C.muted, 'font-size': 12 });
    o.cols.forEach((c, j) => text(s, Lm + j * cw + cw / 2, T - 10, Math.round(c * 100) + '%', { fill: C.muted, 'font-size': 12.5, 'text-anchor': 'middle' }));
    text(s, 0, H - 8, '↑ How reliable the planner believes it is', { fill: C.muted, 'font-size': 12 });
    o.rows.forEach((b, i) => {
      text(s, Lm - 8, T + i * ch + ch / 2 + 4, Math.round(b * 100) + '%', { fill: C.muted, 'font-size': 12.5, 'text-anchor': 'end' });
      o.cols.forEach((t, j) => {
        const c = o.cell(b, t); if (!c) return;
        const sg = signOf(c.v, c.ci);
        const a = Math.pow(Math.min(1, Math.abs(c.v) / o.max), .6);
        const base = [44, 54, 82], hue = sg === 'neg' ? [255, 138, 128] : [70, 200, 225];
        const rgb = sg === 'zero' ? [58, 68, 96] : base.map((n, k) => Math.round(n + (hue[k] - n) * (.25 + .75 * a)));
        const lum = (.2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]) / 255;
        const picked = o.picked[0] === b && o.picked[1] === t;
        const x0 = Lm + j * cw + 2, y0 = T + i * ch + 2, cwi = cw - 4, chi = ch - 4;
        const g = svg('g', { class: 'cell', 'data-b': b, 'data-t': t }, s);
        svg('rect', { x: x0, y: y0, width: cwi, height: chi, rx: 5, fill: `rgb(${rgb.join(',')})`, stroke: sg === 'zero' ? 'rgba(227,235,244,.7)' : 'none', 'stroke-dasharray': sg === 'zero' ? '2 3' : '', 'stroke-width': sg === 'zero' ? 1.2 : 0 }, g);
        if (sg === 'neg') svg('rect', { x: x0, y: y0, width: cwi, height: chi, rx: 5, fill: `url(#${o.uid}-hatch)`, 'fill-opacity': .35 }, g);
        if (b === t) svg('circle', { cx: x0 + 7, cy: y0 + 7, r: 3, fill: lum > .45 ? '#04070F' : C.text }, g);
        const label = tiny ? tinyFmt(c.v) : (sg === 'zero' ? '≈' : '') + (narrow ? o.short(c.v) : o.fmt(c.v));
        text(g, x0 + cwi / 2, y0 + chi / 2 + 4.5, label, { fill: lum > .45 ? '#04070F' : C.text, 'font-size': narrow ? 12 : 13, 'text-anchor': 'middle', 'font-weight': 600, 'letter-spacing': tiny ? '-0.03em' : 0 });
        if (picked) svg('rect', { x: x0 - 1.5, y: y0 - 1.5, width: cwi + 3, height: chi + 3, rx: 6.5, fill: 'none', stroke: '#fff', 'stroke-width': 3, class: 'pick' }, g);
        g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
        g.setAttribute('aria-pressed', String(picked));
        const word = sg === 'pos' ? 'saving' : sg === 'neg' ? 'extra cost' : 'near zero, interval crosses zero';
        g.setAttribute('aria-label', `Believed ${Math.round(b * 100)}%, actually ${Math.round(t * 100)}%: ${o.fmt(c.v)}, ${word}`);
        g.addEventListener('click', () => o.onPick(b, t));
        g.addEventListener('keydown', (e: Event) => {
          const k = (e as KeyboardEvent).key;
          if (k === 'Enter' || k === ' ') { e.preventDefault(); o.onPick(b, t); return; }
          const di = k === 'ArrowDown' ? 1 : k === 'ArrowUp' ? -1 : 0, dj = k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0;
          if (!di && !dj) return;
          e.preventDefault();
          const ni = Math.max(0, Math.min(o.rows.length - 1, i + di)), nj = Math.max(0, Math.min(o.cols.length - 1, j + dj));
          (s.querySelector(`g.cell[data-b="${o.rows[ni]}"][data-t="${o.cols[nj]}"]`) as SVGElement | null)?.focus();
        });
      });
    });
    return s;
  };
}

// ---------- 4. break-even: the 18 observations on one 50–100% axis (light, compact) ----------
export interface BEPt { v: number; ship: string; label: string; tip: string }
export function rangeStrip(pts: BEPt[], o: { lo: number; hi: number; rangeLabel: string }) {
  return (w: number) => {
    const narrow = w < 560;
    const Lm = 14, R = 14, T = 46, H = narrow ? 150 : 142;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group', 'aria-label': 'Break-even reliability in each of the 18 tested settings' });
    const x = scale(0.5, 1, Lm, w - R);
    const axisY = T + 58;
    svg('line', { x1: x(0.5), x2: x(1), y1: axisY, y2: axisY, stroke: L.axis, 'stroke-width': 1.5 }, s);
    for (const t of [0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
      svg('line', { x1: x(t), x2: x(t), y1: axisY, y2: axisY + 6, stroke: L.axis }, s);
      text(s, x(t), axisY + 22, Math.round(t * 100) + '%', { fill: L.ink2, 'font-size': 12, 'text-anchor': t === 0.5 ? 'start' : t === 1 ? 'end' : 'middle' });
    }
    // range bracket
    const bx0 = x(o.lo), bx1 = x(o.hi);
    svg('rect', { x: bx0, y: T - 4, width: bx1 - bx0, height: axisY - T + 4, fill: 'rgba(138,80,0,.07)', rx: 4 }, s);
    svg('path', { d: `M${bx0},${T + 4} V${T - 6} H${bx1} V${T + 4}`, fill: 'none', stroke: L.amber, 'stroke-width': 1.5 }, s);
    text(s, (bx0 + bx1) / 2, T - 14, o.rangeLabel, { fill: L.amber, 'font-size': 13, 'font-weight': 600, 'text-anchor': 'middle' });
    // dots with a simple dodge in 3 lanes
    const sorted = pts.slice().sort((a, b) => a.v - b.v);
    const lanes: number[] = [];
    for (const p of sorted) {
      const px = x(p.v);
      let lane = 0; while (lanes[lane] !== undefined && px - lanes[lane] < 15) lane++;
      lanes[lane] = px;
      const py = axisY - 12 - lane * 15;
      const g = svg('g', { class: 'mark' }, s);
      svg('circle', { cx: px, cy: py, r: 10, fill: 'transparent', class: 'hit' }, g);
      glyph(g, SHIP[p.ship].shape, px, py, 5.5, { fill: SHIP[p.ship].light, stroke: L.surface, 'stroke-width': 1.5 });
      pickable(g, () => p.tip, p.label);
    }
    return s;
  };
}

// ---------- 5. break-even, every observation labelled, small multiples by case (dark) ----------
export interface BERow { caseId: string; q: number; ship: string; v: number; tip: string; label: string }
export function breakEvenPanels(rows: BERow[]) {
  return (w: number) => {
    const two = w >= 760;
    const panelW = two ? (w - 32) / 2 : w;
    const groupH = 24, rowH = 26, T = 30, B = 46;
    const cases = ['A', 'B'];
    const qs = [...new Set(rows.map(r => r.q))].sort((a, b) => a - b);
    const ships = ['VSL-N1', 'VSL-S1', 'VSL-S2'];
    const panelH = T + qs.length * (groupH + ships.length * rowH + 8) + B;
    const H = two ? panelH : panelH * 2 + 20;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group', 'aria-label': 'Break-even reliability for each ship line, refusal rate and case' });
    cases.forEach((cs, ci) => {
      const ox = two ? ci * (panelW + 32) : 0, oy = two ? 0 : ci * (panelH + 20);
      const lw = 44;
      const x = scale(0.5, 1, ox + lw, ox + panelW - 54);
      text(s, ox, oy + 16, `Case ${cs}`, { fill: C.text, 'font-size': 15, 'font-weight': 600 });
      const yEnd = oy + panelH - B + 4;
      for (const t of [0.5, 0.6, 0.7, 0.8, 0.9, 1]) {
        svg('line', { x1: x(t), x2: x(t), y1: oy + T - 4, y2: yEnd, stroke: C.grid }, s);
        text(s, x(t), yEnd + 18, Math.round(t * 100) + '%', { fill: C.faint, 'font-size': 12, 'text-anchor': 'middle' });
      }
      text(s, ox + lw, oy + panelH - 6, 'Break-even reliability', { fill: C.muted, 'font-size': 12 });
      let y = oy + T;
      for (const q of qs) {
        text(s, ox, y + 14, `${Math.round(q * 100)}% refusal`, { fill: C.muted, 'font-size': 12.5, 'font-weight': 500 });
        y += groupH;
        for (const sh of ships) {
          const r = rows.find(z => z.caseId === cs && z.q === q && z.ship === sh); if (!r) continue;
          const cy = y + rowH / 2;
          text(s, ox + 12, cy + 4.5, SHIP[sh].name, { fill: C.text, 'font-size': 13 });
          svg('line', { x1: x(0.5), x2: x(r.v), y1: cy, y2: cy, stroke: SHIP[sh].dark, 'stroke-opacity': .4, 'stroke-width': 2 }, s);
          const g = svg('g', { class: 'mark' }, s);
          svg('circle', { cx: x(r.v), cy, r: 11, fill: 'transparent', class: 'hit' }, g);
          glyph(g, SHIP[sh].shape, x(r.v), cy, 5.5, { fill: SHIP[sh].dark, stroke: C.surface, 'stroke-width': 1.5 });
          text(s, x(r.v) + 11, cy + 4.5, (r.v * 100).toFixed(1) + '%', { fill: C.text, 'font-size': 12.5 });
          pickable(g, () => r.tip, r.label);
          y += rowH;
        }
        y += 8;
      }
    });
    return s;
  };
}

// ---------- 6. waiting cost: chance of losing the booking at which asking stops paying (dark) ----------
export interface DSeries { caseId: string; pts: { x: number; y: number; ship: string }[] }
export function delayLines(series: DSeries[], o: { sel: number; tip: (cs: string, p: { x: number; y: number; ship: string }) => string }) {
  return (w: number) => {
    const narrow = w < 560;
    const H = narrow ? 290 : 320, Lm = 46, R = narrow ? 70 : 86, T = 28, B = 48;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group', 'aria-label': 'Chance of losing the booking at which asking stops paying, by refusal rate' });
    const x = scale(0, 0.7, Lm, w - R), yMax = 0.3, y = scale(0, yMax, H - B, T);
    for (const t of [0, 0.1, 0.2, 0.3]) {
      svg('line', { x1: Lm, x2: w - R, y1: y(t), y2: y(t), stroke: t === 0 ? C.axis : C.grid }, s);
      text(s, Lm - 8, y(t) + 4, Math.round(t * 100) + '%', { fill: C.faint, 'font-size': 12, 'text-anchor': 'end' });
    }
    text(s, 0, 12, 'Chance of losing the booking while waiting', { fill: C.muted, 'font-size': 12 });
    const xs = [...new Set(series.flatMap(se => se.pts.map(p => p.x)))].sort((a, b) => a - b);
    xTickLabels(s, xs, x, H - B + 20, o.sel);
    text(s, Lm, H - 8, narrow ? 'Refusal rate (assumed)' : 'Chance a ship line refuses a diversion (assumed)', { fill: C.muted, 'font-size': 12 });
    const style: Record<string, { stroke: string; dash: string }> = { B: { stroke: C.text, dash: '' }, A: { stroke: C.muted, dash: '6 5' } };
    // shade above the higher line lightly: above a line, waiting to ask costs more than the answer saves
    const ends: { y: number; cs: string }[] = [];
    series.forEach((se, si) => {
      const st = style[se.caseId];
      svg('polyline', { points: se.pts.map(p => `${x(p.x)},${y(p.y)}`).join(' '), fill: 'none', stroke: st.stroke, 'stroke-width': 2, 'stroke-dasharray': st.dash }, s);
      for (const p of se.pts) {
        const on = Math.abs(p.x - o.sel) < 1e-9;
        const g = svg('g', { class: 'mark' }, s);
        svg('circle', { cx: x(p.x), cy: y(p.y), r: 12, fill: 'transparent', class: 'hit' }, g);
        glyph(g, SHIP[p.ship].shape, x(p.x), y(p.y), on ? 6 : 4.5, { fill: SHIP[p.ship].dark, stroke: C.surface, 'stroke-width': 1.5 });
        if (on) { const top = si === 0; text(s, x(p.x) + (top ? -10 : 10), y(p.y) + (top ? -10 : 20), Math.round(p.y * 100) + '%', { fill: C.text, 'font-size': 13, 'font-weight': 600, 'text-anchor': top ? 'end' : 'start' }); }
        pickable(g, () => o.tip(se.caseId, p), `Case ${se.caseId}, ${Math.round(p.x * 100)}% refusal: asking ${SHIP[p.ship].name} stops paying above ${Math.round(p.y * 100)}%`);
      }
      const lp = se.pts[se.pts.length - 1]; ends.push({ y: y(lp.y), cs: se.caseId });
    });
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;
    for (const e of ends) text(s, w - R + 10, e.y + 4, `Case ${e.cs}`, { fill: C.text, 'font-size': 13, 'font-weight': 600 });
    return s;
  };
}
