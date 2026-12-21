// Isometric warehouse illustration for the teaching model. Drawn once, then updated in place
// so cartons and trucks move between periods. Every carton is 20 units; the drawing is driven
// only by the simulation step it is given, so it always agrees with the numbers beside it.
import { svg } from '../lib/dom';
import { TEACH, type Step, type Truth, type Rule } from './warehouse-model';

export const UNIT = 20; // units per carton
const U = 28;
const K = 0.866;
const iso = (x: number, y: number, z = 0): [number, number] => [(x - y) * K * U, (x + y) * 0.5 * U - z * U];
const P = (pts: [number, number][]) => pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

type Kind = 'none' | 'stock' | 'ghost' | 'amber' | 'struck';
const FACE: Record<Exclude<Kind, 'none'>, { t: string; l: string; r: string; s: string; dash: string; sw: number }> = {
  stock: { t: 'url(#ID-cTop)', l: 'url(#ID-cL)', r: 'url(#ID-cR)', s: 'rgba(225,252,255,.75)', dash: '', sw: .7 },
  ghost: { t: 'rgba(22,62,96,.88)', l: 'rgba(12,36,66,.9)', r: 'rgba(9,27,52,.92)', s: '#6DE3F9', dash: '4 3', sw: 1.3 },
  amber: { t: 'rgba(84,56,22,.9)', l: 'rgba(56,37,16,.92)', r: 'rgba(42,28,13,.94)', s: '#FFB347', dash: '4 3', sw: 1.4 },
  struck: { t: 'rgba(40,46,62,.9)', l: 'rgba(28,33,46,.92)', r: 'rgba(22,26,37,.94)', s: 'rgba(190,201,222,.8)', dash: '2 3', sw: 1.1 },
};

interface Slot { g: SVGGElement; faces: SVGElement[]; tape: SVGElement; kind: Kind }
type TruckState = 'transit' | 'late' | 'lost' | 'docked' | 'ordered';
interface TruckSpec { id: string; lane: 'A' | 'B'; d: number; state: TruckState }
interface Truck { g: SVGGElement; lane: 'A' | 'B' }

export interface SceneOpts { compact?: boolean; calls?: string[]; narrowBelow?: number }

let seq = 0;
const LANE_X = { A: 11.2, B: 12.8 };
const DOOR = [10.3, 13.7];
const CALL_ORDER = ['shelf', 'plan', 'o1', 'arr', 'sold', 'tray', 'over'];

export class WarehouseScene {
  root: HTMLElement;
  s: SVGSVGElement;
  id: string;
  narrow: boolean;
  maxD: number;
  rack: Slot[] = [];
  over: Slot[] = [];
  lane: Slot[] = [];
  tray: Slot[] = [];
  trucks = new Map<string, Truck>();
  laneG!: Record<'A' | 'B', SVGGElement>;
  vb: { x: number; y: number; w: number; h: number };
  overZone!: SVGGElement; trayMark!: SVGGElement; farDim!: SVGElement;
  calls: Record<string, HTMLElement> = {};
  layer: HTMLElement;
  list: HTMLOListElement;
  allow: string[] | null;
  narrowBelow: number;

  constructor(host: HTMLElement, o: SceneOpts = {}) {
    this.id = 'wx' + (++seq);
    this.allow = o.calls ?? null;
    this.narrowBelow = o.narrowBelow ?? 560;
    this.narrow = (host.clientWidth || 1000) < this.narrowBelow;
    this.maxD = o.compact || this.narrow ? 2 : 4;
    this.root = document.createElement('div');
    this.root.className = 'wx-scene' + (o.compact ? ' compact' : '') + (this.narrow ? ' narrow' : '');
    host.appendChild(this.root);
    const roadEnd = this.yFor(this.maxD) - 3.3;
    const pts = [iso(0, 0, 3.6), iso(0, 7.6, -.4), iso(14.1, 7.6, -.4), iso(DOOR[1], roadEnd, -.4), iso(DOOR[0], roadEnd, 1.6), iso(14, 0, 3.6)];
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const pad = 10;
    this.vb = { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: 0, h: 0 };
    this.vb.w = Math.max(...xs) + pad - this.vb.x; this.vb.h = Math.max(...ys) + pad - this.vb.y;
    this.s = svg('svg', { viewBox: `${this.vb.x.toFixed(0)} ${this.vb.y.toFixed(0)} ${this.vb.w.toFixed(0)} ${this.vb.h.toFixed(0)}`, class: 'wx-svg', 'aria-hidden': 'true', focusable: 'false' }, this.root) as SVGSVGElement;
    this.layer = document.createElement('div');
    this.layer.className = 'wx-calls';
    this.root.appendChild(this.layer);
    this.list = document.createElement('ol');
    this.list.className = 'wx-callist';
    this.list.setAttribute('aria-hidden', 'true');
    if (this.narrow) host.appendChild(this.list);
    this.build(roadEnd);
  }
  destroy() { this.root.remove(); this.list.remove(); }

  /** y of a truck's front bumper, d periods from the dock (d = 0: docked). */
  yFor(d: number) { return d <= 0 ? -.12 : -3.75 - (d - 1) * 3.4; } // a truck is about 2.7 long: leave a clear gap between trucks queued in one lane

  // ---------- helpers ----------
  private pct(x: number, y: number, z: number) {
    const [sx, sy] = iso(x, y, z);
    return { left: ((sx - this.vb.x) / this.vb.w) * 100, top: ((sy - this.vb.y) / this.vb.h) * 100 };
  }
  private poly(pts: [number, number][], a: Record<string, string | number>, parent: Element) { return svg('polygon', { points: P(pts), ...a }, parent); }
  private line(a: [number, number], b: [number, number], attrs: Record<string, string | number>, parent: Element) { return svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], ...attrs }, parent); }
  private faces(x: number, y: number, z: number, w: number, d: number, h: number) {
    return {
      top: [iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)] as [number, number][],
      front: [iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h)] as [number, number][], // faces +y
      side: [iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h)] as [number, number][], // faces +x
    };
  }
  private solid(x: number, y: number, z: number, w: number, d: number, h: number, fill: { t: string; l: string; r: string }, parent: Element, extra: Record<string, string | number> = {}) {
    const f = this.faces(x, y, z, w, d, h);
    const g = svg('g', extra, parent);
    this.poly(f.front, { fill: fill.l }, g);
    this.poly(f.side, { fill: fill.r }, g);
    this.poly(f.top, { fill: fill.t }, g);
    return g;
  }
  private steel(x: number, y: number, z: number, w: number, d: number, h: number, parent: Element) {
    return this.solid(x, y, z, w, d, h, { t: '#a9bcdf', l: `url(#${this.id}-steel)`, r: '#3b4a6c' }, parent);
  }
  private slot(x: number, y: number, z: number, w: number, d: number, h: number, parent: Element): Slot {
    const f = this.faces(x, y, z, w, d, h);
    const g = svg('g', { class: 'wx-c' }, parent) as SVGGElement;
    const faces = [this.poly(f.front, {}, g), this.poly(f.side, {}, g), this.poly(f.top, {}, g)];
    const m = .075, cx = x + w / 2;
    const tape = this.poly([iso(cx - m, y, z + h), iso(cx + m, y, z + h), iso(cx + m, y + d, z + h), iso(cx - m, y + d, z + h)], { fill: 'rgba(240,253,255,.8)' }, g);
    return { g, faces, tape, kind: 'none' };
  }
  private setSlot(sl: Slot, k: Kind) {
    if (sl.kind === k) return;
    sl.kind = k;
    sl.g.dataset.k = k;
    sl.g.classList.toggle('on', k !== 'none');
    if (k === 'none') return; // keep the last look while it fades out
    const F = FACE[k];
    [F.l, F.r, F.t].forEach((fill, i) => {
      const p = sl.faces[i];
      p.setAttribute('fill', fill.replace('ID', this.id));
      p.setAttribute('stroke', F.s); p.setAttribute('stroke-width', String(F.sw)); p.setAttribute('stroke-linejoin', 'round');
      if (F.dash) p.setAttribute('stroke-dasharray', F.dash); else p.removeAttribute('stroke-dasharray');
    });
    sl.tape.style.display = k === 'stock' ? '' : 'none';
  }

  // ---------- callouts (HTML: text stays readable at any width) ----------
  private call(key: string) {
    if (this.allow && !this.allow.includes(key)) return;
    const el = document.createElement('div');
    el.className = 'wx-call c-' + key;
    el.innerHTML = '<i class="wx-pin"></i><span class="wx-call-l"></span><b class="wx-call-v"></b><span class="wx-call-s"></span>';
    this.layer.appendChild(el);
    this.calls[key] = el;
  }
  private setCall(key: string, at: [number, number, number] | null, label: string, value: string, tone = '', sub = '') {
    const el = this.calls[key]; if (!el) return;
    if (!at) { el.classList.remove('on'); return; }
    const p = this.pct(...at);
    el.dataset.left = String(p.left);
    el.style.top = p.top.toFixed(2) + '%';
    el.querySelector('.wx-call-l')!.textContent = label;
    el.querySelector('.wx-call-v')!.textContent = value;
    const s = el.querySelector('.wx-call-s') as HTMLElement; s.textContent = sub; s.hidden = !sub;
    el.dataset.tone = tone;
    el.classList.add('on');
  }
  /** Keep callouts inside the drawing, and number them (narrow screens show a numbered key). */
  private placeCalls() {
    const W = this.layer.clientWidth;
    let n = 0;
    const items: string[] = [];
    for (const k of CALL_ORDER) {
      const el = this.calls[k]; if (!el) continue;
      if (!el.classList.contains('on')) continue;
      n++;
      (el.querySelector('.wx-pin') as HTMLElement).textContent = String(n);
      let left = (+el.dataset.left! / 100) * W;
      if (!this.narrow && W) { const half = el.offsetWidth / 2; left = Math.max(half + 4, Math.min(W - half - 4, left)); }
      el.style.left = left.toFixed(1) + 'px';
      const sub = (el.querySelector('.wx-call-s') as HTMLElement).textContent;
      items.push(`<li data-tone="${el.dataset.tone}"><i>${n}</i><span>${el.querySelector('.wx-call-l')!.textContent}</span><b>${el.querySelector('.wx-call-v')!.textContent}</b>${sub ? `<small>${sub}</small>` : ''}</li>`);
    }
    if (this.narrow) this.list.innerHTML = items.join('');
  }
  relayout() { this.placeCalls(); }

  // ---------- the static scene ----------
  private build(roadEnd: number) {
    const s = this.s, id = this.id;
    const defs = svg('defs', {}, s);
    const lin = (gid: string, stops: [number, string][], a: Record<string, string | number> = { x1: 0, y1: 0, x2: 0, y2: 1 }) => {
      const g = svg('linearGradient', { id: `${id}-${gid}`, ...a }, defs);
      for (const [o, c] of stops) svg('stop', { offset: o, 'stop-color': c }, g);
    };
    const rad = (gid: string, stops: [number, string, number][], a: Record<string, string | number> = {}) => {
      const g = svg('radialGradient', { id: `${id}-${gid}`, ...a }, defs);
      for (const [o, c, op] of stops) svg('stop', { offset: o, 'stop-color': c, 'stop-opacity': op }, g);
    };
    lin('cTop', [[0, '#dcfaff'], [1, '#8fe1f4']]);
    lin('cL', [[0, '#4cc0de'], [1, '#2589ad']]);
    lin('cR', [[0, '#1f7699'], [1, '#134f6f']]);
    lin('wall', [[0, 'rgba(52,80,150,.04)'], [1, 'rgba(46,72,140,.46)']]);
    lin('wallR', [[0, 'rgba(46,70,136,.03)'], [1, 'rgba(36,58,118,.38)']]);
    lin('steel', [[0, '#8ca2cb'], [1, '#4d5f86']]);
    lin('deck', [[0, '#5d74a8'], [1, '#3e5285']]);
    lin('trSide', [[0, '#41598f'], [1, '#22305a']]);
    lin('trFront', [[0, '#36497a'], [1, '#1c284a']]);
    lin('slabL', [[0, '#13214a'], [1, '#060b1c']]);
    lin('slabR', [[0, '#0f1a3c'], [1, '#050916']]);
    rad('floor', [[0, '#1c3270', 1], [.6, '#0e1b42', 1], [1, '#09122d', 1]], { cx: '45%', cy: '40%', r: '75%' });
    rad('poolC', [[0, '#6DE3F9', .24], [1, '#6DE3F9', 0]]);
    rad('poolW', [[0, '#d8e6ff', .18], [1, '#d8e6ff', 0]]);
    rad('shadow', [[0, '#000', .6], [1, '#000', 0]]);
    const r0 = iso(12, -.5, 0), r1 = iso(12, roadEnd, 0);
    const rg = svg('linearGradient', { id: `${id}-road`, gradientUnits: 'userSpaceOnUse', x1: r0[0], y1: r0[1], x2: r1[0], y2: r1[1] }, defs);
    for (const [o, c, op] of [[0, '#17264d', 1], [.72, '#101b3a', .95], [1, '#0a1226', 0]] as [number, string, number][]) svg('stop', { offset: o, 'stop-color': c, 'stop-opacity': op }, rg);
    const fl = svg('filter', { id: `${id}-glow`, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    svg('feGaussianBlur', { stdDeviation: 2.4 }, fl);

    // ambient glow behind the building
    const amb = iso(7, 2, 1);
    svg('ellipse', { cx: amb[0], cy: amb[1], rx: 14 * U, ry: 6 * U, fill: `url(#${id}-poolC)`, opacity: .3 }, s);

    // ---- incoming route: enters through the back wall
    const road = svg('g', {}, s);
    const zr = -.38;
    this.poly([iso(DOOR[0], 0, zr), iso(DOOR[1], 0, zr), iso(DOOR[1], roadEnd, zr), iso(DOOR[0], roadEnd, zr)], { fill: `url(#${id}-road)` }, road);
    for (const xx of [DOOR[0] + .12, DOOR[1] - .12]) this.line(iso(xx, -.2, zr), iso(xx, roadEnd + 1.2, zr), { stroke: 'rgba(109,227,249,.34)', 'stroke-width': 1.2 }, road);
    this.line(iso(12, -.6, zr), iso(12, roadEnd + 1.6, zr), { stroke: 'rgba(227,235,244,.3)', 'stroke-width': 1.4, 'stroke-dasharray': '9 8' }, road);
    // the route beyond a lost truck goes dark
    this.farDim = this.poly([iso(DOOR[0], this.yFor(this.maxD) + .4, zr), iso(12, this.yFor(this.maxD) + .4, zr), iso(12, roadEnd, zr), iso(DOOR[0], roadEnd, zr)], { fill: '#04070f', opacity: 0, class: 'wx-fardim' }, road);

    // ---- trucks (behind the wall line): lane A, then lane B (nearer)
    this.laneG = { A: svg('g', {}, s) as SVGGElement, B: svg('g', {}, s) as SVGGElement };

    // ---- floor slab
    const slab = svg('g', {}, s);
    this.poly([iso(0, 7.5, 0), iso(14, 7.5, 0), iso(14, 7.5, -.38), iso(0, 7.5, -.38)], { fill: `url(#${id}-slabL)` }, slab);
    this.poly([iso(14, 0, 0), iso(14, 7.5, 0), iso(14, 7.5, -.38), iso(14, 0, -.38)], { fill: `url(#${id}-slabR)` }, slab);
    this.poly([iso(0, 0), iso(14, 0), iso(14, 7.5), iso(0, 7.5)], { fill: `url(#${id}-floor)`, stroke: 'rgba(109,227,249,.28)', 'stroke-width': 1 }, slab);
    for (let i = 1; i < 14; i++) this.line(iso(i, 0), iso(i, 7.5), { stroke: 'rgba(160,190,240,.05)' }, slab);
    for (let j = 1; j < 7.5; j++) this.line(iso(0, j), iso(14, j), { stroke: 'rgba(160,190,240,.05)' }, slab);
    const pc = iso(4.1, 2), pw = iso(11.3, 3.2);
    svg('ellipse', { cx: pc[0], cy: pc[1], rx: 5.4 * U, ry: 2.5 * U, fill: `url(#${id}-poolC)` }, slab);
    svg('ellipse', { cx: pw[0], cy: pw[1], rx: 4.2 * U, ry: 2.2 * U, fill: `url(#${id}-poolW)` }, slab);
    // dock edge and unloading arrows
    this.line(iso(DOOR[0] + .1, .14), iso(DOOR[1] - .1, .14), { stroke: 'rgba(255,214,140,.55)', 'stroke-width': 2.4, 'stroke-dasharray': '7 5' }, slab);
    for (const xx of [LANE_X.A, LANE_X.B]) this.line(iso(xx, .5), iso(xx, 1.6), { stroke: 'rgba(227,235,244,.24)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, slab);

    // ---- walls: back wall with a dock opening, side wall with a dispatch door
    const walls = svg('g', {}, s);
    const H = 3.4;
    this.poly([iso(0, 0, 0), iso(DOOR[0], 0, 0), iso(DOOR[0], 0, H), iso(0, 0, H)], { fill: `url(#${id}-wall)` }, walls);
    this.poly([iso(DOOR[1], 0, 0), iso(14, 0, 0), iso(14, 0, H), iso(DOOR[1], 0, H)], { fill: `url(#${id}-wall)` }, walls);
    this.poly([iso(DOOR[0], 0, 2.75), iso(DOOR[1], 0, 2.75), iso(DOOR[1], 0, H), iso(DOOR[0], 0, H)], { fill: 'rgba(46,72,140,.35)' }, walls);
    this.poly([iso(0, 0, 0), iso(0, 7.5, 0), iso(0, 7.5, H), iso(0, 0, H)], { fill: `url(#${id}-wallR)` }, walls);
    for (let i = 0; i <= 10; i += 2) this.line(iso(i, 0, 0), iso(i, 0, H), { stroke: 'rgba(150,180,235,.14)', 'stroke-width': 1.2 }, walls);
    for (let j = 0; j <= 7.5; j += 1.5) if (j < 4.2 || j > 6.3) this.line(iso(0, j, 0), iso(0, j, H), { stroke: 'rgba(150,180,235,.12)', 'stroke-width': 1.2 }, walls);
    // dispatch door (customers' orders leave here)
    this.poly([iso(0, 4.3, 0), iso(0, 6.2, 0), iso(0, 6.2, 2.3), iso(0, 4.3, 2.3)], { fill: 'rgba(4,7,15,.7)', stroke: 'rgba(227,235,244,.35)', 'stroke-width': 1.2 }, walls);
    for (const [a, b] of [[[.2, 5.25], [1.6, 5.25]], [[.2, 5.25], [.55, 4.95]], [[.2, 5.25], [.55, 5.55]]]) this.line(iso(a[0], a[1]), iso(b[0], b[1]), { stroke: 'rgba(227,235,244,.28)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, walls);
    // lit top edges
    for (const [a, b] of [[iso(0, 0, H), iso(14, 0, H)], [iso(0, 0, H), iso(0, 7.5, H)]] as [number, number][][]) {
      this.line(a, b, { stroke: '#6DE3F9', 'stroke-width': 3, opacity: .45, filter: `url(#${id}-glow)` }, walls);
      this.line(a, b, { stroke: '#c6f7ff', 'stroke-width': 1, opacity: .8 }, walls);
    }
    // dock door frame
    this.steel(DOOR[0] - .16, -.08, 0, .16, .16, 2.9, walls);
    this.steel(DOOR[1], -.08, 0, .16, .16, 2.9, walls);
    this.line(iso(DOOR[0], .02, 2.8), iso(DOOR[1], .02, 2.8), { stroke: '#6DE3F9', 'stroke-width': 2, opacity: .75 }, walls);

    // ---- floor zones
    const zones = svg('g', {}, s);
    this.poly([iso(9.2, 2.15), iso(13.25, 2.15), iso(13.25, 4.55), iso(9.2, 4.55)], { fill: 'rgba(109,227,249,.05)', stroke: 'rgba(109,227,249,.6)', 'stroke-width': 1.3, 'stroke-dasharray': '7 5' }, zones);
    this.trayMark = svg('g', { class: 'wx-tray' }, zones) as SVGGElement;
    this.poly([iso(9.2, 4.95), iso(13.25, 4.95), iso(13.25, 7.3), iso(9.2, 7.3)], { fill: 'rgba(169,182,204,.06)', stroke: 'rgba(190,201,222,.6)', 'stroke-width': 1.3, 'stroke-dasharray': '2 4' }, this.trayMark);
    this.overZone = svg('g', { class: 'wx-over' }, zones) as SVGGElement;
    this.poly([iso(.45, 2.3), iso(7.75, 2.3), iso(7.75, 3.55), iso(.45, 3.55)], { fill: 'rgba(255,138,128,.08)', stroke: 'rgba(255,138,128,.75)', 'stroke-width': 1.3, 'stroke-dasharray': '7 5' }, this.overZone);

    // ---- storage rack: 6 bays x 2 levels = 12 slots of 20 units (240). The 220 target fits.
    const rack = svg('g', {}, s);
    const bx = (i: number) => .5 + i * 1.2;
    const sh = iso(4.1, 1.4);
    svg('ellipse', { cx: sh[0], cy: sh[1] + 10, rx: 4.8 * U, ry: 1.3 * U, fill: `url(#${id}-shadow)`, opacity: .55 }, rack);
    const levels = [.14, 1.36];
    for (let i = 0; i <= 6; i++) this.steel(bx(i) - .07, .45, 0, .14, .14, 2.7, rack);
    for (let L = 0; L < 2; L++) {
      // deck with a lit edge, and dashed slot footprints that show when a slot is empty
      this.solid(.45, .5, levels[L] - .1, 7.3, 1.42, .1, { t: `url(#${id}-deck)`, l: '#2a3b66', r: '#243358' }, rack);
      for (let i = 0; i < 6; i++) this.poly([iso(bx(i) + .12, .64, levels[L]), iso(bx(i) + 1.08, .64, levels[L]), iso(bx(i) + 1.08, 1.78, levels[L]), iso(bx(i) + .12, 1.78, levels[L])], { fill: 'rgba(4,8,20,.35)', stroke: 'rgba(190,201,222,.5)', 'stroke-width': 1, 'stroke-dasharray': '3 3' }, rack);
      for (let i = 0; i < 6; i++) this.rack.push(this.slot(bx(i) + .13, .66, levels[L], .94, 1.1, .92, rack));
      this.solid(.42, 1.86, levels[L] - .14, 7.36, .1, .14, { t: '#b8c9ea', l: '#5c76ae', r: '#435781' }, rack);
    }
    this.solid(.42, .45, 2.55, 7.36, .1, .14, { t: '#b8c9ea', l: '#5c76ae', r: '#435781' }, rack);
    this.solid(.42, 1.86, 2.55, 7.36, .1, .14, { t: '#b8c9ea', l: '#5c76ae', r: '#435781' }, rack);
    for (let i = 0; i <= 6; i++) this.steel(bx(i) - .07, 1.86, 0, .14, .14, 2.7, rack);
    for (const i of [0, 6]) for (const z of [.7, 1.95]) this.line(iso(bx(i), .52, z), iso(bx(i), 1.9, z + .45), { stroke: '#6b82b4', 'stroke-width': 1.4 }, rack);

    // ---- overflow on the floor (more than the shelf holds)
    const ov = svg('g', {}, s);
    for (let i = 0; i < 6; i++) this.over.push(this.slot(.62 + i * 1.2, 2.45, 0, .94, 1.0, .92, ov));

    // ---- what the plan counts as on order: dashed cartons in the expected-deliveries bay
    const grid = (x0: number, y0: number, into: Slot[], parent: Element) => {
      for (let L = 0; L < 2; L++) for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++)
        into.push(this.slot(x0 + c * 1.27, y0 + r * 1.12, L * .86, 1.0, .92, .8, parent));
    };
    grid(9.38, 2.3, this.lane, svg('g', {}, s));
    // ---- removed from the plan's count: a separate tray (not destroyed, not a financial write-off)
    const tg = svg('g', {}, s);
    grid(9.38, 5.1, this.tray, tg);
    const strike = svg('g', { class: 'wx-strike' }, tg);
    this.line(iso(9.3, 5.0, 1.95), iso(13.2, 7.25, 0), { stroke: 'rgba(227,235,244,.9)', 'stroke-width': 2.6, 'stroke-linecap': 'round' }, strike);
    tg.classList.add('wx-trayc');

    for (const k of CALL_ORDER) this.call(k);
    // zone tags let the figure audit (qa/figures.mjs) count cartons per zone against the simulation
    ([['rack', this.rack], ['over', this.over], ['lane', this.lane], ['tray', this.tray]] as [string, Slot[]][]).forEach(([z, arr]) => arr.forEach(sl => { sl.g.dataset.z = z; }));
  }

  private makeTruck(lane: 'A' | 'B'): Truck {
    const xc = LANE_X[lane], z0 = -.38, id = this.id;
    const g = svg('g', { class: 'wx-truck' }, this.laneG[lane]) as SVGGElement;
    // drawn with its front bumper at y = 0, facing +y (towards the dock); moved with a transform
    const sh = iso(xc, -1.3, z0);
    svg('ellipse', { cx: sh[0], cy: sh[1] + 3, rx: 1.6 * U, ry: .6 * U, fill: `url(#${id}-shadow)` }, g);
    this.poly([iso(xc - .3, .02, z0), iso(xc - .75, 1.5, z0), iso(xc + .75, 1.5, z0), iso(xc + .3, .02, z0)], { fill: 'rgba(255,244,214,.13)', class: 'wx-beam' }, g);
    // trailer (farther), then cab
    const tf = this.faces(xc - .42, -2.68, z0 + .2, .84, 1.9, 1.24);
    this.poly(tf.front, { fill: `url(#${id}-trFront)` }, g);
    this.poly(tf.side, { fill: `url(#${id}-trSide)` }, g);
    this.poly(tf.top, { fill: '#4a62a0' }, g);
    this.poly([iso(xc + .42, -2.55, z0 + .66), iso(xc + .42, -.9, z0 + .66), iso(xc + .42, -.9, z0 + .86), iso(xc + .42, -2.55, z0 + .86)], { class: 'tr-band' }, g);
    for (const f of [tf.front, tf.side, tf.top]) this.poly(f, { class: 'tr-outline', fill: 'none' }, g);
    const cf = this.faces(xc - .37, -.72, z0 + .18, .74, .7, .98);
    this.poly(cf.front, { fill: '#2f4374' }, g);
    this.poly(cf.side, { fill: '#26375f' }, g);
    this.poly(cf.top, { fill: '#5a72ab' }, g);
    for (const f of [cf.front, cf.side, cf.top]) this.poly(f, { class: 'tr-outline', fill: 'none' }, g);
    // windscreen and headlights on the cab front
    this.poly([iso(xc - .3, -.02, z0 + .74), iso(xc + .3, -.02, z0 + .74), iso(xc + .3, -.02, z0 + 1.06), iso(xc - .3, -.02, z0 + 1.06)], { fill: 'rgba(109,227,249,.5)', class: 'tr-glass' }, g);
    for (const hx of [xc - .25, xc + .25]) { const p = iso(hx, -.02, z0 + .36); svg('circle', { cx: p[0], cy: p[1], r: 2.6, fill: '#fff6dc', class: 'tr-lamp' }, g); }
    // wheels on the visible side
    for (const wy of [-.4, -1.6, -2.4]) { const w = iso(xc + .4, wy, z0 + .13); svg('ellipse', { cx: w[0], cy: w[1], rx: 4.6, ry: 5.4, fill: '#05080f', stroke: '#3d4c6e', 'stroke-width': 1 }, g); }
    // lost marker
    const m = iso(xc, -1.3, z0 + 2.15);
    const lost = svg('g', { class: 'tr-x' }, g);
    svg('circle', { cx: m[0], cy: m[1], r: 11, fill: '#1a0e14', stroke: '#FF8A80', 'stroke-width': 1.6 }, lost);
    svg('path', { d: `M${m[0] - 4.5},${m[1] - 4.5} L${m[0] + 4.5},${m[1] + 4.5} M${m[0] + 4.5},${m[1] - 4.5} L${m[0] - 4.5},${m[1] + 4.5}`, stroke: '#FF8A80', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, lost);
    return { g, lane };
  }
  private placeTruck(tr: Truck, y: number) {
    tr.g.style.transform = `translate(${(-y * K * U).toFixed(1)}px, ${(y * .5 * U).toFixed(1)}px)`;
  }
  /** Where the 200-unit order's truck is, in periods from the dock. */
  private o1d(truth: Truth, t: number) {
    if (truth === 'ontime') return Math.max(0, TEACH.O1_DUE - t);
    if (truth === 'late') return Math.min(this.maxD, TEACH.LATE_ARR - t); // keeps travelling; docks in period 7
    return this.maxD; // lost: never moves past the far end of the route
  }

  // ---------- update from a simulation step ----------
  update(st: Step, truth: Truth, _rule: Rule) {
    const due = TEACH.O1_DUE;
    // shelf: closing stock (end of period), the moment the plan decides
    const n = Math.round(st.end / UNIT);
    this.rack.forEach((sl, i) => this.setSlot(sl, i < n ? 'stock' : 'none'));
    const ovN = Math.max(0, n - this.rack.length);
    this.over.forEach((sl, i) => this.setSlot(sl, i < ovN ? 'stock' : 'none'));
    this.overZone.classList.toggle('on', ovN > 0);

    // the plan's count: the 200-unit order first (amber once overdue), then other open orders
    const o1 = st.pipe.find(o => o.id === 'O1');
    const kinds: Kind[] = [];
    if (o1 && o1.counted) for (let i = 0; i < Math.round(o1.q / UNIT); i++) kinds.push(st.t > o1.due ? 'amber' : 'ghost');
    for (const o of st.pipe) if (o.id !== 'O1' && o.counted) for (let i = 0; i < Math.round(o.q / UNIT); i++) kinds.push('ghost');
    this.lane.forEach((sl, i) => this.setSlot(sl, kinds[i] ?? 'none'));
    const nTray = o1 && !o1.counted ? Math.round(o1.q / UNIT) : 0;
    this.tray.forEach((sl, i) => this.setSlot(sl, i < nTray ? 'struck' : 'none'));
    this.trayMark.classList.toggle('on', nTray > 0);
    this.s.classList.toggle('tray-on', nTray > 0);

    // trucks: real deliveries (what actually happens), plus the order the plan places now
    const specs: TruckSpec[] = [];
    if (o1) specs.push({ id: 'O1', lane: 'A', d: this.o1d(truth, st.t), state: st.t <= o1.due ? 'transit' : truth === 'lost' ? 'lost' : 'late' });
    for (const a of st.arrivals) specs.push({ id: a.id, lane: a.id === 'O1' ? 'A' : 'B', d: 0, state: 'docked' });
    for (const o of st.pipe) if (o.id !== 'O1') specs.push({ id: o.id, lane: 'B', d: Math.max(1, (o.arr ?? o.due) - st.t), state: 'transit' });
    if (st.order > 0) specs.push({ id: 'P' + st.t, lane: 'B', d: TEACH.LEAD, state: 'ordered' });
    const live = new Set(specs.map(sp => sp.id));
    for (const [k, tr] of this.trucks) if (!live.has(k)) { tr.g.classList.add('gone'); this.trucks.delete(k); const g = tr.g; setTimeout(() => g.remove(), 500); }
    for (const sp of specs) {
      let tr = this.trucks.get(sp.id);
      const y = this.yFor(sp.d);
      if (!tr) {
        tr = this.makeTruck(sp.lane); this.trucks.set(sp.id, tr);
        tr.g.classList.add('enter');
        this.placeTruck(tr, y - 1.6);
        const t2 = tr;
        requestAnimationFrame(() => requestAnimationFrame(() => { t2.g.classList.remove('enter'); this.placeTruck(t2, y); }));
      } else this.placeTruck(tr, y);
      tr.g.dataset.s = sp.state;
      tr.g.dataset.d = String(sp.d);
    }
    // nearer trucks (smaller d) are drawn last so they sit in front of the ones further up the road
    for (const lane of ['A', 'B'] as const) {
      const host = this.laneG[lane];
      [...host.children].filter(c => (c as HTMLElement).dataset?.d !== undefined)
        .sort((a, b) => +(b as HTMLElement).dataset.d! - +(a as HTMLElement).dataset.d!)
        .forEach(c => host.appendChild(c));
    }
    const lostNow = !!o1 && truth === 'lost' && st.t > o1.due;
    this.farDim.setAttribute('opacity', lostNow ? '.6' : '0');

    // callouts
    const nar = this.narrow || this.root.classList.contains('compact');
    this.setCall('shelf', [4.1, .6, 3.0], nar ? 'On the shelf' : `On the shelf · end of period ${st.t}`, `${st.end} units`, st.end === 0 ? 'bad' : st.end > TEACH.TARGET ? 'warn' : 'ok');
    const o1Over = !!o1 && o1.counted && st.t > due;
    this.setCall('plan', this.root.classList.contains('compact') && !this.narrow ? [12.9, 4.4, 1.0] : [11.25, 3.4, 2.0], nar ? 'Plan counts as on order' : 'The plan counts as on order', `${st.counted} units`, o1Over ? 'warn' : 'plan', `so it orders ${st.order} now`);
    this.setCall('tray', nTray ? [11.6, 7.3, 0] : null, nar ? 'No longer counted' : 'Removed from the plan’s count · the goods may still exist', `${nTray * UNIT} units`, 'struck');
    this.setCall('over', ovN ? [2.6, 3.0, 1.1] : null, 'Rack full: extra stock on the floor', `${ovN * UNIT} units`, 'bad');
    if (o1) {
      const late = st.t - o1.due;
      const lab = st.t <= o1.due ? `Order of ${o1.q} · promised for period ${o1.due}` : `Order of ${o1.q} · ${late} period${late > 1 ? 's' : ''} overdue`;
      const val = st.t <= o1.due ? (truth === 'ontime' || st.t < o1.due ? 'On its way' : 'Not here yet') : truth === 'lost' ? 'Lost: never arrives' : `Late: arrives period ${TEACH.LATE_ARR}`;
      this.setCall('o1', [LANE_X.A, this.yFor(this.o1d(truth, st.t)) - 1.2, 1.45], nar ? (st.t <= o1.due ? 'Order of 200' : `${late} period${late > 1 ? 's' : ''} overdue`) : lab, val, st.t <= o1.due ? 'plan' : truth === 'lost' ? 'bad' : 'warn');
    } else this.setCall('o1', null, '', '');
    const arrQ = st.arrivals.reduce((a, b) => a + b.q, 0), arrO1 = st.arrivals.some(a => a.id === 'O1');
    this.setCall('arr', arrQ ? [arrO1 ? LANE_X.A : LANE_X.B, -1.0, 1.45] : null, arrO1 ? (st.t > due ? 'The late order arrived' : 'Arrived as promised') : 'Delivered this period', `+${arrQ} units`, 'ok');
    this.setCall('sold', [.9, 5.25, 2.6], nar ? 'Customers served' : `Customers served in period ${st.t}`, `${st.served} of ${st.demand}`, st.unmet ? 'bad' : 'ok', st.unmet ? `${st.unmet} missed` : '');
    this.placeCalls();
  }
}
