// Hand-built, accessible SVG charts. Thin marks, direct labels, recessive axes,
// a hover/focus tooltip on every mark, and one axis per chart.
import { svg, text, h, observeLayout } from './dom';

export const C = {
  text: '#E3EBF4', muted: '#A9B6CC', faint: '#7D8BA6', grid: 'rgba(227,235,244,.10)', axis: 'rgba(227,235,244,.28)',
  surface: '#0B1430',
  // categorical (validated: dark mode, surface #0B1430)
  s1: '#1FA9CC', s2: '#8C7CF0', s3: '#DE5F9B',
  // meaning: known/confirmed, uncertain, harm, baseline
  known: '#6DE3F9', amber: '#FFB347', harm: '#FF8A80', base: '#A9B6CC', cobalt: '#4A73F0',
};

// ---------- tooltip ----------
let tip: HTMLElement | null = null;
function tooltip() {
  if (!tip) { tip = h('div', { class: 'chart-tip', role: 'tooltip', hidden: true }); document.body.appendChild(tip); }
  return tip;
}
export function bindTip(el: Element, html: () => string, label: string) {
  el.setAttribute('tabindex', '0');
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', label);
  const show = (x: number, y: number) => {
    const t = tooltip(); t.innerHTML = html(); t.hidden = false;
    const r = t.getBoundingClientRect();
    let L = x + 14, T = y - r.height - 12;
    if (L + r.width > innerWidth - 8) L = x - r.width - 14;
    if (T < 8) T = y + 16;
    t.style.left = L + 'px'; t.style.top = T + 'px';
  };
  el.addEventListener('pointermove', (e: Event) => { const p = e as PointerEvent; show(p.clientX, p.clientY); });
  el.addEventListener('pointerleave', () => { tooltip().hidden = true; });
  el.addEventListener('focus', () => { const b = el.getBoundingClientRect(); show(b.left + b.width / 2, b.top); });
  el.addEventListener('blur', () => { tooltip().hidden = true; });
}

// ---------- scaffolding ----------
export function mount(host: HTMLElement, draw: (w: number) => SVGElement) {
  const render = () => {
    const w = Math.max(280, Math.floor(host.clientWidth - 36));
    host.querySelector('svg.chart')?.remove();
    const s = draw(w); s.classList.add('chart');
    host.prepend(s);
  };
  render();
  let last = host.clientWidth;
  observeLayout(host, () => { if (Math.abs(host.clientWidth - last) > 4) { last = host.clientWidth; render(); } });
  return render;
}
const scale = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
function niceTicks(lo: number, hi: number, n: number) {
  const span = hi - lo, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
  const out: number[] = []; for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

// ---------- 1. horizontal dot plot (one value per row) ----------
export interface DotRow { label: string; value: number; color: string; note?: string; tip: string; strong?: boolean }
export function dotPlot(rows: DotRow[], o: { min: number; max: number; ticks?: number[]; fmt: (v: number) => string; axisLabel: string; labelW?: number }) {
  return (w: number) => {
    const narrow = w < 560;
    const lw = narrow ? 0 : (o.labelW ?? 260), rowH = narrow ? 58 : 44, top = 8, bottom = 40;
    const H = top + rows.length * rowH + bottom;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group' });
    const x = scale(o.min, o.max, lw + 8, w - 64);
    const ticks = o.ticks ?? niceTicks(o.min, o.max, narrow ? 4 : 6);
    for (const t of ticks) {
      svg('line', { x1: x(t), x2: x(t), y1: top, y2: H - bottom + 4, stroke: C.grid }, s);
      text(s, x(t), H - bottom + 20, o.fmt(t), { fill: C.faint, 'font-size': 12, 'text-anchor': 'middle' });
    }
    text(s, lw + 8, H - 4, o.axisLabel, { fill: C.faint, 'font-size': 12 });
    rows.forEach((r, i) => {
      const cy = top + i * rowH + (narrow ? 38 : rowH / 2);
      const ly = narrow ? cy - 20 : cy + 5;
      text(s, narrow ? lw + 8 : lw, ly, r.label, { fill: r.strong ? C.text : C.muted, 'font-size': 14, 'text-anchor': narrow ? 'start' : 'end', 'font-weight': r.strong ? 500 : 400 });
      svg('line', { x1: x(o.min), x2: x(r.value), y1: cy, y2: cy, stroke: r.color, 'stroke-opacity': .35, 'stroke-width': 2 }, s);
      const g = svg('g', { class: 'mark' }, s);
      svg('circle', { cx: x(r.value), cy, r: 14, fill: 'transparent' }, g);
      svg('circle', { cx: x(r.value), cy, r: 7, fill: r.color, stroke: C.surface, 'stroke-width': 2 }, g);
      text(s, x(r.value) + 14, cy + 5, o.fmt(r.value), { fill: C.text, 'font-size': 14, 'font-weight': 500 });
      bindTip(g, () => r.tip, `${r.label}: ${o.fmt(r.value)}`);
    });
    return s;
  };
}

// ---------- 2. differences with intervals, around zero ----------
export interface DiffRow { label: string; diff: number; lo: number; hi: number; color: string; tip: string }
export function diffPlot(rows: DiffRow[], o: { min: number; max: number; fmt: (v: number) => string; axisLabel: string; labelW?: number }) {
  return (w: number) => {
    const narrow = w < 560;
    const lw = narrow ? 0 : (o.labelW ?? 300), rowH = narrow ? 62 : 48, top = 22, bottom = 40;
    const H = top + rows.length * rowH + bottom;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group' });
    const x = scale(o.min, o.max, lw + 12, w - 16);
    for (const t of niceTicks(o.min, o.max, narrow ? 4 : 7)) {
      svg('line', { x1: x(t), x2: x(t), y1: top - 10, y2: H - bottom + 4, stroke: t === 0 ? C.axis : C.grid, 'stroke-width': t === 0 ? 1.5 : 1 }, s);
      text(s, x(t), H - bottom + 20, t === 0 ? '0' : o.fmt(t), { fill: C.faint, 'font-size': 12, 'text-anchor': 'middle' });
    }
    text(s, x(0) + 6, top - 10, 'better →', { fill: C.faint, 'font-size': 12 });
    text(s, x(0) - 6, top - 10, '← worse', { fill: C.faint, 'font-size': 12, 'text-anchor': 'end' });
    text(s, lw + 12, H - 4, o.axisLabel, { fill: C.faint, 'font-size': 12 });
    rows.forEach((r, i) => {
      const cy = top + i * rowH + (narrow ? 42 : rowH / 2);
      text(s, narrow ? 0 : lw, narrow ? cy - 22 : cy + 5, r.label, { fill: C.muted, 'font-size': 14, 'text-anchor': narrow ? 'start' : 'end' });
      const g = svg('g', { class: 'mark' }, s);
      svg('rect', { x: Math.min(x(r.lo), x(r.hi)) - 8, y: cy - 14, width: Math.abs(x(r.hi) - x(r.lo)) + 16, height: 28, fill: 'transparent' }, g);
      svg('line', { x1: x(r.lo), x2: x(r.hi), y1: cy, y2: cy, stroke: r.color, 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
      for (const e of [r.lo, r.hi]) svg('line', { x1: x(e), x2: x(e), y1: cy - 6, y2: cy + 6, stroke: r.color, 'stroke-width': 2 }, g);
      svg('circle', { cx: x(r.diff), cy, r: 6, fill: r.color, stroke: C.surface, 'stroke-width': 2 }, g);
      text(s, x(r.hi) + 10, cy + 5, o.fmt(r.diff), { fill: C.text, 'font-size': 14, 'font-weight': 500 });
      bindTip(g, () => r.tip, `${r.label}: ${o.fmt(r.diff)}, 95% interval ${o.fmt(r.lo)} to ${o.fmt(r.hi)}`);
    });
    return s;
  };
}

// ---------- 3. dumbbell: two policies per group, with the paired difference ----------
export interface Bell { group: string; a: number; b: number; d: { diff: number; lo: number; hi: number }; tip: string; verdict: string }
export function dumbbell(rows: Bell[], o: { aLabel: string; bLabel: string; aColor: string; bColor: string; min: number; max: number; fmt: (v: number) => string; dfmt: (v: number) => string; axisLabel: string }) {
  return (w: number) => {
    const narrow = w < 600;
    const lw = narrow ? 0 : 120, rw = narrow ? 0 : 210, rowH = narrow ? 92 : 64, top = 44, bottom = 40;
    const H = top + rows.length * rowH + bottom;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group' });
    const x = scale(o.min, o.max, lw + 12, w - rw - 24);
    for (const t of niceTicks(o.min, o.max, narrow ? 4 : 6)) {
      svg('line', { x1: x(t), x2: x(t), y1: top - 6, y2: H - bottom + 4, stroke: C.grid }, s);
      text(s, x(t), H - bottom + 20, o.fmt(t), { fill: C.faint, 'font-size': 12, 'text-anchor': 'middle' });
    }
    text(s, lw + 12, H - 4, o.axisLabel, { fill: C.faint, 'font-size': 12 });
    // legend (two series), also labelled on the first row
    const lg = svg('g', {}, s);
    svg('circle', { cx: lw + 18, cy: 14, r: 6, fill: o.aColor }, lg); text(lg, lw + 30, 19, o.aLabel, { fill: C.muted, 'font-size': 13 });
    const off = lw + 40 + o.aLabel.length * 7.2;
    svg('circle', { cx: off, cy: 14, r: 6, fill: o.bColor }, lg); text(lg, off + 12, 19, o.bLabel, { fill: C.muted, 'font-size': 13 });
    if (!narrow) text(s, w - rw, 19, 'Difference (95% interval)', { fill: C.faint, 'font-size': 12 });
    rows.forEach((r, i) => {
      const cy = top + i * rowH + (narrow ? 44 : rowH / 2);
      text(s, narrow ? 0 : lw, narrow ? cy - 22 : cy + 5, r.group, { fill: C.text, 'font-size': 14, 'font-weight': 500, 'text-anchor': narrow ? 'start' : 'end' });
      const g = svg('g', { class: 'mark' }, s);
      svg('rect', { x: Math.min(x(r.a), x(r.b)) - 12, y: cy - 16, width: Math.abs(x(r.a) - x(r.b)) + 24, height: 32, fill: 'transparent' }, g);
      svg('line', { x1: x(r.a), x2: x(r.b), y1: cy, y2: cy, stroke: C.axis, 'stroke-width': 2 }, g);
      svg('circle', { cx: x(r.a), cy, r: 7, fill: o.aColor, stroke: C.surface, 'stroke-width': 2 }, g);
      svg('circle', { cx: x(r.b), cy, r: 7, fill: o.bColor, stroke: C.surface, 'stroke-width': 2 }, g);
      const aLeft = r.a <= r.b;
      text(s, x(r.a) + (aLeft ? -12 : 12), cy + 5, o.fmt(r.a), { fill: C.muted, 'font-size': 13, 'text-anchor': aLeft ? 'end' : 'start' });
      text(s, x(r.b) + (aLeft ? 12 : -12), cy + 5, o.fmt(r.b), { fill: C.text, 'font-size': 13, 'text-anchor': aLeft ? 'start' : 'end' });
      const dx = narrow ? 0 : w - rw, dy = narrow ? cy + 30 : cy + 5;
      const col = r.d.lo > 0 ? C.known : r.d.hi < 0 ? C.harm : C.amber;
      const t = text(s, dx, dy, `${o.dfmt(r.d.diff)}  `, { fill: col, 'font-size': 14, 'font-weight': 600 });
      const ts = svg('tspan', { fill: C.faint, 'font-weight': 400, 'font-size': 12.5 }, t); ts.textContent = `(${o.dfmt(r.d.lo)} to ${o.dfmt(r.d.hi)}) ${r.verdict}`;
      bindTip(g, () => r.tip, `${r.group}: ${o.aLabel} ${o.fmt(r.a)}, ${o.bLabel} ${o.fmt(r.b)}; difference ${o.dfmt(r.d.diff)}, 95% interval ${o.dfmt(r.d.lo)} to ${o.dfmt(r.d.hi)}`);
    });
    return s;
  };
}

// ---------- 4. lines over a numeric x with interval bands ----------
export interface Series { name: string; color: string; pts: { x: number; y: number; ci: number }[] }
export function lineBand(series: Series[], o: { xLabel: string; yLabel: string; xfmt: (v: number) => string; yfmt: (v: number) => string; xTicks: number[]; tip: (s: Series, p: { x: number; y: number; ci: number }) => string }) {
  return (w: number) => {
    const narrow = w < 560;
    const H = narrow ? 300 : 340, L = narrow ? 52 : 64, R = narrow ? 64 : 110, T = 16, B = 46;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group' });
    const xs = series.flatMap(se => se.pts.map(p => p.x)), ys = series.flatMap(se => se.pts.flatMap(p => [p.y - p.ci, p.y + p.ci]));
    const x = scale(Math.min(...xs), Math.max(...xs), L, w - R);
    const yMin = Math.min(0, ...ys), yMax = Math.max(...ys) * 1.06;
    const y = scale(yMin, yMax, H - B, T);
    for (const t of niceTicks(yMin, yMax, 5)) {
      svg('line', { x1: L, x2: w - R, y1: y(t), y2: y(t), stroke: t === 0 ? C.axis : C.grid }, s);
      text(s, L - 8, y(t) + 4, o.yfmt(t), { fill: C.faint, 'font-size': 12, 'text-anchor': 'end' });
    }
    for (const t of o.xTicks) text(s, x(t), H - B + 20, o.xfmt(t), { fill: C.faint, 'font-size': 12, 'text-anchor': 'middle' });
    text(s, L, H - 6, o.xLabel, { fill: C.faint, 'font-size': 12 });
    text(s, 0, 11, o.yLabel, { fill: C.faint, 'font-size': 12 });
    const ends: { y: number; s: Series }[] = [];
    for (const se of series) {
      const band = se.pts.map(p => `${x(p.x)},${y(p.y + p.ci)}`).concat(se.pts.slice().reverse().map(p => `${x(p.x)},${y(p.y - p.ci)}`));
      svg('polygon', { points: band.join(' '), fill: se.color, 'fill-opacity': .16 }, s);
      svg('polyline', { points: se.pts.map(p => `${x(p.x)},${y(p.y)}`).join(' '), fill: 'none', stroke: se.color, 'stroke-width': 2, 'stroke-linejoin': 'round' }, s);
      for (const p of se.pts) {
        const g = svg('g', { class: 'mark' }, s);
        svg('circle', { cx: x(p.x), cy: y(p.y), r: 12, fill: 'transparent' }, g);
        svg('circle', { cx: x(p.x), cy: y(p.y), r: 4.5, fill: se.color, stroke: C.surface, 'stroke-width': 2 }, g);
        bindTip(g, () => o.tip(se, p), `${se.name}, ${o.xfmt(p.x)}: ${o.yfmt(p.y)}`);
      }
      const lp = se.pts[se.pts.length - 1]; ends.push({ y: y(lp.y), s: se });
    }
    // end labels, nudged apart
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 18) ends[i].y = ends[i - 1].y + 18;
    for (const e of ends) text(s, w - R + 10, e.y + 4, e.s.name, { fill: C.text, 'font-size': 13, 'font-weight': 500 });
    return s;
  };
}

// ---------- 5. heatmap with diverging colour, cells are buttons ----------
export function heatmap(o: { rows: number[]; cols: number[]; value: (r: number, c: number) => number | null; fmt: (v: number) => string; rowLabel: string; colLabel: string; rfmt: (v: number) => string; cfmt: (v: number) => string; onPick: (r: number, c: number) => void; picked: [number, number]; max: number }) {
  return (w: number) => {
    const narrow = w < 560;
    const L = narrow ? 48 : 120, T = 52, cw = (w - L - 8) / o.cols.length, ch = narrow ? 40 : 46;
    const H = T + o.rows.length * ch + 30;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group', 'aria-label': `${o.rowLabel} by ${o.colLabel}` });
    text(s, L, 14, o.colLabel + ' →', { fill: C.faint, 'font-size': 12 });
    o.cols.forEach((c, j) => text(s, L + j * cw + cw / 2, T - 10, o.cfmt(c), { fill: C.muted, 'font-size': 12.5, 'text-anchor': 'middle' }));
    text(s, 0, H - 6, '↑ ' + o.rowLabel, { fill: C.faint, 'font-size': 12 });
    o.rows.forEach((r, i) => {
      text(s, L - 10, T + i * ch + ch / 2 + 4, o.rfmt(r), { fill: C.muted, 'font-size': 12.5, 'text-anchor': 'end' });
      o.cols.forEach((c, j) => {
        const v = o.value(r, c);
        const g = svg('g', { class: 'cell', 'data-r': r, 'data-c': c }, s);
        const fill = v === null ? 'rgba(227,235,244,.03)' : diverge(v / o.max);
        const picked = o.picked[0] === r && o.picked[1] === c;
        svg('rect', { x: L + j * cw + 1.5, y: T + i * ch + 1.5, width: cw - 3, height: ch - 3, rx: 5, fill, stroke: picked ? C.text : 'none', 'stroke-width': picked ? 2 : 0 }, g);
        if (v !== null) text(g, L + j * cw + cw / 2, T + i * ch + ch / 2 + 4, narrow ? fmtShort(v) : o.fmt(v), { fill: Math.abs(v / o.max) > .55 ? '#04070F' : C.text, 'font-size': narrow ? 11 : 12.5, 'text-anchor': 'middle', 'font-weight': 500 });
        if (v !== null) {
          g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
          g.setAttribute('aria-label', `${o.rowLabel} ${o.rfmt(r)}, ${o.colLabel} ${o.cfmt(c)}: ${o.fmt(v)}`);
          g.setAttribute('aria-pressed', String(picked));
          g.addEventListener('click', () => o.onPick(r, c));
          g.addEventListener('keydown', (e: Event) => { const k = (e as KeyboardEvent).key; if (k === 'Enter' || k === ' ') { e.preventDefault(); o.onPick(r, c); } });
        }
      });
    });
    return s;
  };
}
const fmtShort = (v: number) => (v < 0 ? '−' : '') + (Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toFixed(1) + 'k' : Math.round(Math.abs(v)).toString());
// diverging: loss rose ← neutral grey → gain teal; t in [-1, 1]
function diverge(t: number) {
  t = Math.max(-1, Math.min(1, t));
  const neutral = [52, 62, 86], gain = [31, 169, 204], loss = [222, 95, 155];
  const a = Math.pow(Math.abs(t), .7), c = t >= 0 ? gain : loss;
  const m = neutral.map((n, i) => Math.round(n + (c[i] - n) * a));
  return `rgb(${m.join(',')})`;
}

// ---------- 6. strip plot on a 0–1 probability axis ----------
export interface StripPt { v: number; row: string; color: string; tip: string; label: string }
export function strip(pts: StripPt[], o: { rows: string[]; min: number; max: number; fmt: (v: number) => string; axisLabel: string; mark?: { v: number; label: string } }) {
  return (w: number) => {
    const narrow = w < 560;
    const L = narrow ? 64 : 90, R = 24, rowH = 64, T = 28, B = 40;
    const H = T + o.rows.length * rowH + B;
    const s = svg('svg', { viewBox: `0 0 ${w} ${H}`, width: w, height: H, role: 'group' });
    const x = scale(o.min, o.max, L, w - R);
    for (const t of niceTicks(o.min, o.max, narrow ? 5 : 10)) {
      svg('line', { x1: x(t), x2: x(t), y1: T - 8, y2: H - B + 4, stroke: C.grid }, s);
      text(s, x(t), H - B + 20, o.fmt(t), { fill: C.faint, 'font-size': 12, 'text-anchor': 'middle' });
    }
    if (o.mark) {
      svg('line', { x1: x(o.mark.v), x2: x(o.mark.v), y1: T - 16, y2: H - B + 4, stroke: C.amber, 'stroke-dasharray': '4 4' }, s);
      text(s, x(o.mark.v) + 6, T - 12, o.mark.label, { fill: C.amber, 'font-size': 12 });
    }
    text(s, L, H - 4, o.axisLabel, { fill: C.faint, 'font-size': 12 });
    o.rows.forEach((row, i) => {
      const cy = T + i * rowH + rowH / 2;
      text(s, L - 12, cy + 5, row, { fill: C.text, 'font-size': 14, 'font-weight': 500, 'text-anchor': 'end' });
      svg('line', { x1: L, x2: w - R, y1: cy, y2: cy, stroke: C.grid }, s);
      const mine = pts.filter(p => p.row === row).sort((a, b) => a.v - b.v);
      // simple dodge: alternate up/down when dots crowd
      let lastX = -99, lane = 0;
      for (const p of mine) {
        const px = x(p.v); lane = px - lastX < 14 ? (lane + 1) % 3 : 0; lastX = px;
        const py = cy + [0, -13, 13][lane];
        const g = svg('g', { class: 'mark' }, s);
        svg('circle', { cx: px, cy: py, r: 12, fill: 'transparent' }, g);
        svg('circle', { cx: px, cy: py, r: 6, fill: p.color, stroke: C.surface, 'stroke-width': 2 }, g);
        bindTip(g, () => p.tip, p.label);
      }
    });
    return s;
  };
}
