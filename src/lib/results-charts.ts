// Results charts for experiment one, drawn on a light analytical surface.
// HTML rows (labels wrap, stay large) with one SVG per row on a shared scale.
// Every value comes from the caller, which reads evidence.json.
import { svg, text, h } from './dom';
import { bindTip } from './charts';

// Light-surface palette. Semantic marks validated with the dataviz validator
// (light, surface #FFFFFF, all pairs): gain/loss/unclear pass CVD and normal-vision
// separation; amber is under 3:1 so every mark also carries a text label and a table.
export const L = {
  ink: '#0E1424', ink2: '#465169', ink3: '#56627A',
  grid: 'rgba(14,20,36,.09)', zero: 'rgba(14,20,36,.55)', band: 'rgba(14,20,36,.045)',
  surface: '#FFFFFF',
  gain: '#0F8FA6', loss: '#C93A5A', unclear: '#D49A1A',
  base: '#3B4660', context: '#C3CAD8',
};

export type Verdict = 'helps' | 'harms' | 'unclear';
/** Read the verdict from the 95% interval, never by hand. */
export const verdictOf = (d: { lo: number; hi: number }): Verdict => (d.lo > 0 ? 'helps' : d.hi < 0 ? 'harms' : 'unclear');
export const verdictColor = (v: Verdict) => (v === 'helps' ? L.gain : v === 'harms' ? L.loss : L.unclear);

const scale = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
export function ticksFor(min: number, max: number, step: number) {
  const out: number[] = [];
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= max + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}
/** A bar from x0 to x1, square at the baseline, 4px rounded at the data end. */
function barPath(x0: number, x1: number, cy: number, ht: number) {
  const dir = x1 >= x0 ? 1 : -1, len = Math.abs(x1 - x0), r = Math.min(4, len, ht / 2);
  const y0 = cy - ht / 2, y1 = cy + ht / 2;
  if (len < 0.5) return `M${x0},${y0}h${dir * 0.5}v${ht}h${-dir * 0.5}z`;
  return `M${x0},${y0} H${x1 - dir * r} Q${x1},${y0} ${x1},${y0 + r} V${y1 - r} Q${x1},${y1} ${x1 - dir * r},${y1} H${x0} Z`;
}

// ---------------------------------------------------------------------------
// Row chart scaffold
// ---------------------------------------------------------------------------
export interface RowSpec { key: string; label: string; right?: string; tip: string; aria: string }
export interface RowChartOpts<R extends RowSpec> {
  rows: R[];
  min: number; max: number; step: number; narrowStep?: number;
  tickFmt: (v: number) => string;
  axisLabel: string;
  caption: string;                   // accessible group name
  head?: (s: SVGElement, x: (v: number) => number, w: number, narrow: boolean) => number; // returns height used
  rowH?: number;
  padR?: number;
  backdrop?: (s: SVGElement, x: (v: number) => number, h: number) => void;
  drawRow: (g: SVGElement, s: SVGElement, x: (v: number) => number, r: R, cy: number, w: number) => void;
  cls?: string;
}
export function rowChart<R extends RowSpec>(host: HTMLElement, o: RowChartOpts<R>) {
  host.innerHTML = '';
  const root = h('div', { class: 'rc' + (o.cls ? ' ' + o.cls : '') + (o.rows.some(r => r.right) ? ' has-right' : ''), role: 'group', 'aria-label': o.caption });
  const headLab = h('div', { class: 'rc-lab rc-headlab', 'aria-hidden': 'true' });
  const headPlot = h('div', { class: 'rc-plot rc-headplot', 'aria-hidden': 'true' });
  const headRight = h('div', { class: 'rc-right rc-headright', 'aria-hidden': 'true' });
  if (o.head) root.append(headLab, headPlot, headRight);
  const cells: { r: R; plot: HTMLElement }[] = [];
  for (const r of o.rows) {
    const lab = h('div', { class: 'rc-lab' }, r.label);
    const plot = h('div', { class: 'rc-plot' });
    const right = h('div', { class: 'rc-right' }, r.right ?? '');
    root.append(lab, plot, right);
    cells.push({ r, plot });
  }
  const axLab = h('div', { class: 'rc-lab rc-axlab', 'aria-hidden': 'true' });
  const axPlot = h('div', { class: 'rc-plot rc-axplot', 'aria-hidden': 'true' });
  const axRight = h('div', { class: 'rc-right rc-axright', 'aria-hidden': 'true' });
  root.append(axLab, axPlot, axRight);
  const axCap = h('div', { class: 'rc-plot rc-axcap' }, o.axisLabel);
  root.append(h('div', { class: 'rc-lab rc-axlab', 'aria-hidden': 'true' }), axCap);
  host.appendChild(root);

  const draw = () => {
    const w = Math.floor(axPlot.getBoundingClientRect().width);
    if (w < 40) return;
    const narrow = root.getBoundingClientRect().width < 600;
    const padL = 10, padR = o.padR ?? 72;
    const x = scale(o.min, o.max, padL, w - padR);
    // tick spacing follows the plot's real width: never closer than ~48px
    let step = narrow && o.narrowStep ? o.narrowStep : o.step;
    while (Math.abs(x(o.min + step) - x(o.min)) < 48 && step < (o.max - o.min) / 2) step *= 2;
    const ticks = ticksFor(o.min, o.max, step);
    const grid = (s: SVGElement, y0: number, y1: number) => {
      for (const t of ticks) svg('line', { x1: x(t), x2: x(t), y1: y0, y2: y1, stroke: Math.abs(t) < 1e-9 ? L.zero : L.grid, 'stroke-width': Math.abs(t) < 1e-9 ? 1.5 : 1 }, s);
    };
    // head
    if (o.head) {
      headPlot.innerHTML = '';
      const s = svg('svg', { width: w, height: 10, viewBox: `0 0 ${w} 10`, class: 'rc-svg' }, headPlot);
      const hh = o.head(s, x, w, narrow);
      s.setAttribute('height', String(hh)); s.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    }
    // rows
    const rh = o.rowH ?? 44;
    for (const { r, plot } of cells) {
      plot.innerHTML = '';
      const s = svg('svg', { width: w, height: rh, viewBox: `0 0 ${w} ${rh}`, class: 'rc-svg' }, plot);
      o.backdrop?.(s, x, rh);
      grid(s, 0, rh);
      const g = svg('g', { class: 'mark' }, s);
      o.drawRow(g, s, x, r, rh / 2, w);
      bindTip(g, () => r.tip, r.aria);
    }
    // axis
    axPlot.innerHTML = '';
    const ah = 28;
    const s = svg('svg', { width: w, height: ah, viewBox: `0 0 ${w} ${ah}`, class: 'rc-svg' }, axPlot);
    grid(s, 0, 6);
    for (const t of ticks) text(s, x(t), 22, o.tickFmt(t), { fill: L.ink3, 'font-size': 13, 'text-anchor': 'middle' });
    axCap.style.paddingLeft = padL + 'px';
  };
  requestAnimationFrame(draw);
  draw();
  let last = 0;
  (host as any).__rcRO?.disconnect();
  const ro = new ResizeObserver(() => { const cw = root.getBoundingClientRect().width; if (Math.abs(cw - last) > 2) { last = cw; draw(); } });
  ro.observe(root); (host as any).__rcRO = ro;
  return draw;
}

// ---------------------------------------------------------------------------
// Score bars (fig 1): one bar per policy, 0 to 1, reference line at 1
// ---------------------------------------------------------------------------
export interface ScoreRow extends RowSpec { value: number; color: string; valueText: string; strong?: boolean }
export function scoreBars(host: HTMLElement, rows: ScoreRow[], o: { refLabel: string; axisLabel: string; caption: string }) {
  return rowChart(host, {
    rows, min: 0, max: 1, step: 0.1, narrowStep: 0.25, rowH: 46, padR: 20, cls: 'rc-score', caption: o.caption,
    tickFmt: v => (v === 0 ? '0' : v === 1 ? '1' : v.toFixed(v * 10 % 1 === 0 ? 1 : 2)),
    axisLabel: o.axisLabel,
    head: (s, x, _w, narrow) => {
      const hh = narrow ? 40 : 26;
      svg('line', { x1: x(1), x2: x(1), y1: hh - 6, y2: hh, stroke: L.ink2, 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, s);
      if (narrow) {
        text(s, x(1), 14, o.refLabel.split('|')[0], { fill: L.ink2, 'font-size': 13, 'text-anchor': 'end', 'font-weight': 500 });
        text(s, x(1), 30, o.refLabel.split('|')[1] ?? '', { fill: L.ink2, 'font-size': 13, 'text-anchor': 'end' });
      } else text(s, x(1), 15, o.refLabel.replace('|', ' '), { fill: L.ink2, 'font-size': 13, 'text-anchor': 'end', 'font-weight': 500 });
      return hh;
    },
    backdrop: (s, x, hh) => {
      svg('line', { x1: x(1), x2: x(1), y1: 0, y2: hh, stroke: L.ink2, 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, s);
    },
    drawRow: (g, s, x, r, cy) => {
      svg('rect', { x: x(0), y: cy - 18, width: Math.max(44, x(r.value) - x(0) + 60), height: 36, fill: 'transparent' }, g);
      svg('path', { d: barPath(x(0), x(r.value), cy, 22), fill: r.color }, g);
      text(g, x(r.value) + 9, cy + 6, r.valueText, { fill: L.ink, 'font-size': r.strong ? 17 : 15, 'font-weight': r.strong ? 700 : 600, class: 'rc-val' });
    },
  });
}

// ---------------------------------------------------------------------------
// Diverging differences with 95% whiskers (fig 2, fig 3)
// ---------------------------------------------------------------------------
export interface DiffRow extends RowSpec { diff: number; lo: number; hi: number; valueText: string; verdict: Verdict }
export function diffBars(host: HTMLElement, rows: DiffRow[], o: {
  min: number; max: number; step: number; narrowStep?: number; axisLabel: string; caption: string; tickFmt: (v: number) => string;
  zoom?: { min: number; max: number; label: string }; cls?: string; rowH?: number;
}) {
  return rowChart(host, {
    rows, min: o.min, max: o.max, step: o.step, narrowStep: o.narrowStep, rowH: o.rowH ?? 48, padR: 72, cls: 'rc-diff ' + (o.cls ?? ''), caption: o.caption,
    tickFmt: o.tickFmt, axisLabel: o.axisLabel,
    head: (s, x, _w, narrow) => {
      let y = 16;
      if (o.zoom) {
        const a = x(o.zoom.min), b = x(o.zoom.max);
        svg('path', { d: `M${a},${y + 12} V${y + 4} H${b} V${y + 12}`, fill: 'none', stroke: L.ink2, 'stroke-width': 1.5 }, s);
        text(s, (a + b) / 2, y - 2, o.zoom.label, { fill: L.ink2, 'font-size': 13, 'text-anchor': 'middle', 'font-weight': 500 });
        y += 30;
      }
      text(s, x(0) - 8, y, narrow ? '← lower' : '← lowers the score', { fill: L.ink2, 'font-size': 13, 'text-anchor': 'end' });
      text(s, x(0) + 8, y, narrow ? 'higher →' : 'raises the score →', { fill: L.ink2, 'font-size': 13 });
      svg('line', { x1: x(0), x2: x(0), y1: y - 14, y2: y + 10, stroke: L.zero, 'stroke-width': 1.5 }, s);
      return y + 10;
    },
    backdrop: o.zoom ? (s, x, hh) => { svg('rect', { x: x(o.zoom!.min), y: 0, width: x(o.zoom!.max) - x(o.zoom!.min), height: hh, fill: L.band }, s); } : undefined,
    drawRow: (g, s, x, r, cy) => {
      const col = verdictColor(r.verdict);
      const x0 = x(0), xd = x(r.diff), xl = x(r.lo), xh = x(r.hi);
      const lx = r.diff >= 0 ? Math.max(xh, xd) + 10 : x0 + 10;
      const right = lx + r.valueText.length * 9.5 + 8;
      svg('rect', { x: Math.min(x0, xl) - 10, y: cy - 21, width: right - Math.min(x0, xl) + 10, height: 42, fill: 'transparent' }, g);
      svg('path', { d: barPath(x0, xd, cy, 20), fill: col, 'fill-opacity': r.verdict === 'unclear' ? 0.9 : 1 }, g);
      // whisker: thick, capped, in ink so it reads on any bar colour; a white under-stroke keeps it legible over the bar
      svg('line', { x1: xl, x2: xh, y1: cy, y2: cy, stroke: L.ink, 'stroke-width': 3, 'stroke-linecap': 'butt' }, g);
      for (const e of [xl, xh]) svg('line', { x1: e, x2: e, y1: cy - 10, y2: cy + 10, stroke: L.ink, 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
      text(g, lx, cy + 6, r.valueText, { fill: L.ink, 'font-size': 16, 'font-weight': 700, class: 'rc-val' });
    },
  });
}

// ---------------------------------------------------------------------------
// Pictogram: 100 figures, each one hundredth of customer demand
// ---------------------------------------------------------------------------
let picId = 0;
export function pictogram(share: number, o: { served: string; missed: string; label: string; animate: boolean }) {
  const id = 'pc' + ++picId;
  const s = svg('svg', { viewBox: '0 0 100 100', class: 'picto', role: 'img', 'aria-label': o.label, preserveAspectRatio: 'xMidYMid meet' });
  const defs = svg('defs', {}, s);
  const full = Math.floor(share * 100 + 1e-9), part = share * 100 - full;
  const person = (g: SVGElement, cx: number, cy: number, fill: string, stroke?: string) => {
    const a = stroke ? { fill: 'none', stroke, 'stroke-width': 0.8, 'stroke-opacity': 0.7 } : { fill };
    svg('circle', { cx, cy: cy - 2.3, r: 1.75, ...a }, g);
    svg('path', { d: `M${cx - 3},${cy + 3.6} V${cy + 1.6} Q${cx - 3},${cy - 0.1} ${cx - 1.3},${cy - 0.1} H${cx + 1.3} Q${cx + 3},${cy - 0.1} ${cx + 3},${cy + 1.6} V${cy + 3.6} Z`, ...a }, g);
  };
  for (let i = 0; i < 100; i++) {
    const cx = (i % 10) * 10 + 5, cy = Math.floor(i / 10) * 10 + 5;
    const g = svg('g', { class: 'pic' + (i < full ? ' on' : ''), style: o.animate ? `--d:${i * 9}ms` : undefined }, s);
    if (i < full) person(g, cx, cy, o.served);
    else {
      person(g, cx, cy, '', o.missed);
      if (i === full && part > 0.05) {
        const cp = svg('clipPath', { id: `${id}-${i}` }, defs);
        svg('rect', { x: cx - 3.2, y: cy - 4.4, width: 6.4 * part, height: 8.4 }, cp);
        const pg = svg('g', { 'clip-path': `url(#${id}-${i})`, class: 'pic on' + (o.animate ? '' : ''), style: o.animate ? `--d:${i * 9}ms` : undefined }, s);
        person(pg, cx, cy, o.served);
      }
    }
  }
  return s;
}
