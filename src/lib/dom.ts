// Small DOM, SVG and number helpers shared by every chart and interactive.

export const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector(s) as T;
export const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => Array.from(root.querySelectorAll(s)) as T[];

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag: string, attrs: Record<string, string | number | undefined> = {}, parent?: Element): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) el.setAttribute(k, String(v));
  if (parent) parent.appendChild(el);
  return el;
}
export function h(tag: string, attrs: Record<string, string | number | boolean | undefined> = {}, html?: string): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k === 'class') el.className = String(v); else el.setAttribute(k, v === true ? '' : String(v));
  }
  if (html !== undefined) el.innerHTML = html;
  return el;
}
export function text(parent: Element, x: number, y: number, s: string, attrs: Record<string, string | number> = {}) {
  const t = svg('text', { x, y, ...attrs }, parent);
  t.textContent = s;
  return t;
}

export const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Number formats. Scores keep the precision of the evidence register.
export const fmt = {
  score: (v: number, d = 3) => v.toFixed(d),
  signed: (v: number, d = 3) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d),
  pct: (v: number, d = 0) => (v * 100).toFixed(d) + '%',
  aed: (v: number) => (v < 0 ? '−' : '') + 'AED ' + Math.round(Math.abs(v)).toLocaleString('en-US'),
  aedSigned: (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + 'AED ' + Math.round(Math.abs(v)).toLocaleString('en-US'),
  int: (v: number) => Math.round(v).toLocaleString('en-US'),
  k: (v: number) => (v < 0 ? '−' : '') + (Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toFixed(1) + 'k' : Math.round(Math.abs(v)).toString()),
  minus: (s: string) => s.replace(/-/g, '−'),
};

// Segmented controls: one pressed button per group; returns a setter.
export function segmented(group: HTMLElement, onChange: (v: string) => void) {
  const btns = $$<HTMLButtonElement>('button', group);
  const set = (v: string, fire = true) => {
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    if (fire) onChange(v);
  };
  btns.forEach(b => b.addEventListener('click', () => set(b.dataset.v!)));
  // arrow keys move between options, as in a radio group
  group.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const n = btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length];
    n.focus(); set(n.dataset.v!);
  });
  return set;
}

// A table from rows; `cols` define header, value and alignment.
export function table(rows: any[], cols: { h: string; v: (r: any) => string; n?: boolean }[], caption?: string) {
  const t = h('table', { class: 'data' });
  if (caption) t.appendChild(h('caption', { class: 'sr' }, caption));
  const thead = t.appendChild(h('thead'));
  const tr = thead.appendChild(h('tr'));
  for (const c of cols) tr.appendChild(h('th', { scope: 'col', class: c.n ? 'n' : undefined }, c.h));
  const tb = t.appendChild(h('tbody'));
  for (const r of rows) {
    const row = tb.appendChild(h('tr'));
    cols.forEach((c, i) => row.appendChild(h(i === 0 ? 'th' : 'td', { class: c.n ? 'n' : undefined, scope: i === 0 ? 'row' : undefined }, c.v(r))));
  }
  return t;
}

// Keep SVG scene labels readable on small screens: enlarge any label that would render
// below `minPx`, up to `maxK` times its designed size.
export function fitText(s: SVGSVGElement, minPx = 11.5, maxK = 2.4) {
  const vb = s.viewBox.baseVal; const w = s.getBoundingClientRect().width;
  if (!vb || !w) return;
  const scale = w / vb.width;
  s.querySelectorAll('text').forEach(t => {
    const fs = parseFloat(t.getAttribute('data-fs') || t.getAttribute('font-size') || '12');
    t.setAttribute('data-fs', String(fs));
    const k = Math.min(maxK, Math.max(1, minPx / (fs * scale)));
    t.setAttribute('font-size', String(+(fs * k).toFixed(1)));
  });
}
// Crop an SVG's viewBox to its drawn content plus padding.
export function cropToContent(s: SVGSVGElement, pad = 16) {
  const b = s.getBBox();
  s.setAttribute('viewBox', `${b.x - pad} ${b.y - pad} ${b.width + 2 * pad} ${b.height + 2 * pad}`);
}
