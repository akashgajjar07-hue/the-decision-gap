// Experiment 1: The Order That Never Came.
// (a) an illustrative warehouse teaching model; (b) three charts built only from the evidence file.
import ev from '../data/evidence.json';
import { $, svg, text, fmt, segmented, table, reduceMotion, fitText, cropToContent } from '../lib/dom';
import { C, mount, dotPlot, diffPlot, dumbbell } from '../lib/charts';

// ---------------- (a) teaching model ----------------
// Deliberately simple: demand 60 a period, target position 220, every new order takes 2 periods.
// The 200-unit order O1 is due in period 2. "lost": never arrives. "late": arrives in period 7.
type Truth = 'lost' | 'late';
type Rule = 'keep' | 'writeoff';
interface Ord { q: number; due: number; arr: number | null; id: string }
interface Step { t: number; start: number; served: number; end: number; counted: number; pos: number; order: number; missed: number; pipe: (Ord & { counted: boolean })[]; o1: 'transit' | 'overdue' | 'written' | 'arrived' | 'gone' }
export const TEACH = { D: 60, TARGET: 220, LEAD: 2, N: 11 };

export function simulate(truth: Truth, rule: Rule): Step[] {
  const { D, TARGET, LEAD, N } = TEACH;
  let onhand = 20, missed = 0;
  const pipe: Ord[] = [{ q: 200, due: 2, arr: truth === 'lost' ? null : 7, id: 'O1' }];
  const out: Step[] = [];
  let o1Arrived = false;
  for (let t = 0; t < N; t++) {
    for (const o of pipe.filter(o => o.arr === t)) { onhand += o.q; pipe.splice(pipe.indexOf(o), 1); if (o.id === 'O1') o1Arrived = true; }
    const start = onhand;
    const served = Math.min(onhand, D); onhand -= served; missed += D - served;
    const isCounted = (o: Ord) => !(rule === 'writeoff' && t - o.due > 1); // the experiment's rule: more than one period overdue
    const counted = pipe.filter(isCounted).reduce((s, o) => s + o.q, 0);
    const pos = onhand + counted, order = Math.max(0, TARGET - pos);
    const snapshot = pipe.map(o => ({ ...o, counted: isCounted(o) }));
    if (order > 0) pipe.push({ q: order, due: t + LEAD, arr: t + LEAD, id: 'P' + t });
    const o1 = pipe.find(o => o.id === 'O1');
    const state = o1Arrived ? 'arrived' : !o1 ? 'gone' : t <= 2 ? 'transit' : (rule === 'writeoff' && t - 2 > 1 ? 'written' : 'overdue');
    out.push({ t, start, served, end: onhand, counted, pos, order, missed, pipe: snapshot, o1: state as Step['o1'] });
  }
  return out;
}

const STORY: Record<string, string> = {
  'lost|keep': 'The formula keeps waiting for 200 units that will never come. It only tops up small amounts, so the shelf keeps running empty.',
  'lost|writeoff': 'In period 3 the order is one period overdue, so the rule still waits. In period 4 it is two periods overdue, more than the rule allows: it stops counting the order and orders the gap. From period 6 the shelf recovers.',
  'late|keep': 'The shelf runs short until the late order lands in period 7. Waiting turned out right, but customers were missed meanwhile.',
  'late|writeoff': 'The rule reorders in period 4. Then the “lost” order turns up in period 7: duplicate stock on the shelf.',
};

function drawWarehouse(host: HTMLElement, st: Step, truth: Truth, _rule: Rule) {
  host.innerHTML = '';
  const s = svg('svg', { viewBox: '150 46 560 384', class: 'wh-svg', 'aria-hidden': 'true' }, host) as SVGSVGElement;
  const defs = svg('defs', {}, s);
  const grad = (id: string, stops: [number, string, number][], radial = false, attrs: Record<string, string | number> = {}) => {
    const g = svg(radial ? 'radialGradient' : 'linearGradient', { id, ...(radial ? {} : { x1: 0, y1: 0, x2: 0, y2: 1 }), ...attrs }, defs);
    for (const [o, c, op] of stops) svg('stop', { offset: o, 'stop-color': c, 'stop-opacity': op }, g);
  };
  grad('whTop', [[0, '#9ff0ff', .75], [1, '#3fb6dd', .45]]);
  grad('whL', [[0, '#1f8cbe', .75], [1, '#0d4f86', .6]]);
  grad('whR', [[0, '#145f98', .8], [1, '#0a2f5e', .7]]);
  grad('whFloor', [[0, '#16357a', .55], [1, '#050b1d', .2]], true, { cx: '40%', cy: '45%', r: '70%' });
  grad('whAmber', [[0, '#FFB347', .6], [1, '#FFB347', 0]], true);
  grad('whCoral', [[0, '#FF8A80', .35], [1, '#FF8A80', 0]], true);
  grad('whHolo', [[0, '#6DE3F9', .16], [1, '#6DE3F9', .02]]);
  const fl = svg('filter', { id: 'whGlow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  svg('feGaussianBlur', { stdDeviation: 3.5, result: 'b' }, fl);
  const fm = svg('feMerge', {}, fl); svg('feMergeNode', { in: 'b' }, fm); svg('feMergeNode', { in: 'SourceGraphic' }, fm);

  const U = 24, O = { x: 300, y: 150 };
  const iso = (x: number, y: number, z = 0) => [O.x + (x - y) * 0.866 * U, O.y + (x + y) * 0.5 * U - z * U];
  const P = (pts: number[][]) => pts.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
  const poly = (pts: number[][], attrs: Record<string, string | number>, parent: Element = s) => svg('polygon', { points: P(pts), ...attrs }, parent);
  const lab = (x: number, y: number, z: number, t: string, attrs: Record<string, string | number> = {}) => { const p = iso(x, y, z); return text(s, p[0], p[1], t, { fill: C.muted, 'font-size': 12.5, 'text-anchor': 'middle', ...attrs }); };

  // floor: a glass deck with a soft pool of light under the rack
  poly([iso(-1, -1), iso(17, -1), iso(17, 5), iso(-1, 5)], { fill: 'url(#whFloor)', stroke: 'rgba(109,227,249,.3)', 'stroke-width': 1 });
  for (let i = 0; i <= 18; i += 2) { const p1 = iso(-1 + i, -1), p2 = iso(-1 + i, 5); svg('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: 'rgba(109,227,249,.06)' }, s); }
  for (let j = 0; j <= 6; j += 1.5) { const p1 = iso(-1, -1 + j), p2 = iso(17, -1 + j); svg('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: 'rgba(109,227,249,.06)' }, s); }

  type Kind = 'stock' | 'slot' | 'ghost' | 'amber' | 'lost' | 'transit';
  const box = (x: number, y: number, z: number, w: number, d: number, hh: number, kind: Kind) => {
    const top = [iso(x, y, z + hh), iso(x + w, y, z + hh), iso(x + w, y + d, z + hh), iso(x, y + d, z + hh)];
    const left = [iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + hh), iso(x, y + d, z + hh)];
    const right = [iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + hh), iso(x + w, y, z + hh)];
    const K: Record<Kind, [string, string, string, string, string]> = {
      stock: ['url(#whTop)', 'url(#whL)', 'url(#whR)', '#bff6ff', ''],
      transit: ['rgba(109,227,249,.30)', 'rgba(109,227,249,.16)', 'rgba(109,227,249,.10)', '#6DE3F9', ''],
      slot: ['rgba(169,182,204,.03)', 'rgba(169,182,204,.02)', 'rgba(169,182,204,.015)', 'rgba(169,182,204,.18)', '2 4'],
      ghost: ['rgba(109,227,249,.10)', 'rgba(109,227,249,.05)', 'rgba(109,227,249,.03)', 'rgba(109,227,249,.85)', '4 3'],
      amber: ['rgba(255,179,71,.55)', 'rgba(255,179,71,.30)', 'rgba(255,179,71,.20)', '#FFD08A', ''],
      lost: ['rgba(255,138,128,.10)', 'rgba(255,138,128,.05)', 'rgba(255,138,128,.03)', 'rgba(255,138,128,.85)', '3 4'],
    };
    const [t, l, r, stroke, dash] = K[kind];
    const g = svg('g', {}, s);
    poly(left, { fill: l, stroke, 'stroke-width': .9, 'stroke-dasharray': dash, 'stroke-linejoin': 'round' }, g);
    poly(right, { fill: r, stroke, 'stroke-width': .9, 'stroke-dasharray': dash, 'stroke-linejoin': 'round' }, g);
    poly(top, { fill: t, stroke, 'stroke-width': .9, 'stroke-dasharray': dash, 'stroke-linejoin': 'round' }, g);
    return g;
  };

  // ---- the rack: 2 levels × 6 slots; each box = 20 units physically on the shelf at the start of the period
  const units = st.start, nb = Math.min(12, Math.round(units / 20));
  const glow = iso(3.2, 1.2); svg('ellipse', { cx: glow[0], cy: glow[1] + 8, rx: 150, ry: 46, fill: nb ? 'rgba(109,227,249,.10)' : 'rgba(255,138,128,.08)' }, s);
  for (const z of [0, 1.9]) for (let i = 0; i < 6; i++) {
    const idx = (z ? 6 : 0) + i;
    box(i * 1.1, 0.3, z + .06, .95, 1.7, 1.5, idx < nb ? 'stock' : 'slot');
  }
  for (const z of [0, 1.9, 3.8]) poly([iso(-.1, .1, z), iso(6.6, .1, z), iso(6.6, 2.2, z), iso(-.1, 2.2, z)], { fill: 'none', stroke: 'rgba(169,182,204,.4)', 'stroke-width': 1 });
  for (const [x, y] of [[-.1, 2.2], [6.6, 2.2], [6.6, .1]]) { const p1 = iso(x, y, 0), p2 = iso(x, y, 3.8); svg('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: 'rgba(169,182,204,.45)', 'stroke-width': 1.4 }, s); }
  lab(3.2, 1.2, 5.0, 'ON THE SHELF', { fill: C.faint, 'font-size': 11, 'letter-spacing': 1.5, class: 'minor' });
  lab(3.2, 1.2, 4.35, `${units} units at the start of period ${st.t}`, { fill: nb ? C.text : C.harm, 'font-size': 14, 'font-weight': 600 });

  // ---- inbound lane along the front-right
  const l1 = iso(8.4, 2.9), l2 = iso(16.6, 2.9);
  svg('line', { x1: l1[0], y1: l1[1], x2: l2[0], y2: l2[1], stroke: 'rgba(109,227,249,.35)', 'stroke-width': 1.5, 'stroke-dasharray': '6 6' }, s);
  for (const k of [0, 1, 2, 3]) { const p = iso(9.8 + k * 2, 4.7); text(s, p[0], p[1] + 4, k === 0 ? 'due now' : `due in ${k}`, { fill: C.faint, 'font-size': 11, 'text-anchor': 'middle', class: k % 2 ? 'minor' : '' }); }
  lab(7.6, 3.6, 0, 'INBOUND LANE', { fill: C.faint, 'font-size': 11, 'letter-spacing': 1.5, 'text-anchor': 'end', class: 'minor' });
  const others = st.pipe.filter(o => o.id !== 'O1').slice(-3);
  others.forEach((o, i) => {
    const px = 9.3 + Math.max(0, o.due - st.t) * 2 + i * .25;
    box(px, 2.2, 0, 1, .9, .9, 'transit');
    const p = iso(px + .5, 2.65, 1.5); text(s, p[0], p[1], `+${o.q}`, { fill: C.known, 'font-size': 12.5, 'font-weight': 600, 'text-anchor': 'middle' });
  });

  // ---- the 200-unit order and the system's belief, floating above it as a hologram
  const o1 = st.pipe.find(o => o.id === 'O1');
  if (o1) {
    const overdue = st.t > o1.due, late = st.t - o1.due;
    const px = 9 + Math.max(0, o1.due - st.t) * 2;
    const c = iso(px + .9, 1.0, .6);
    if (overdue) svg('circle', { cx: c[0], cy: c[1], r: 58, fill: truth === 'lost' ? 'url(#whCoral)' : 'url(#whAmber)' }, s);
    const g = box(px, 0, 0, 1.8, 1.6, 1.4, !overdue ? 'transit' : truth === 'lost' ? 'lost' : 'amber');
    if (overdue) { g.setAttribute('filter', 'url(#whGlow)'); if (!reduceMotion()) g.classList.add('pulse'); }
    const tl3b = iso(px + .9, .8, 2.6), G = 19;
    const tl = [tl3b[0], tl3b[1] - 2 * G];
    text(s, tl[0], tl[1], overdue ? `200 units · ${late} period${late > 1 ? 's' : ''} overdue` : '200 units · due period 2', { fill: overdue ? C.amber : C.known, 'font-size': 13.5, 'font-weight': 600, 'text-anchor': 'middle' });
    const counted = o1.counted;
    const tl2 = [tl3b[0], tl3b[1] - G];
    text(s, tl2[0], tl2[1], !overdue ? 'counted as coming' : counted ? 'still counted as coming' : 'written off: no longer counted', { fill: counted ? C.muted : C.known, 'font-size': 12, 'text-anchor': 'middle', class: 'minor' });
    if (overdue && truth === 'lost') { text(s, tl3b[0], tl3b[1], 'in reality: lost, never coming', { fill: C.harm, 'font-size': 12, 'text-anchor': 'middle' }); }
    if (overdue && truth === 'late') { text(s, tl3b[0], tl3b[1], 'in reality: late, arrives period 7', { fill: C.amber, 'font-size': 12, 'text-anchor': 'middle' }); }
  } else if (st.o1 === 'arrived') {
    const p = iso(11, 1.2, .4); text(s, p[0], p[1], 'The late 200 units arrived in period 7', { fill: C.known, 'font-size': 12.5, 'text-anchor': 'middle' });
  }

  // ---- hologram: what the system counts as coming (above the lane, not in the physical world)
  const hz = 4.8, hx = 9.4, hy = -.6;
  const plate = [iso(hx, hy, hz), iso(hx + 5.6, hy, hz), iso(hx + 5.6, hy + 1.6, hz), iso(hx, hy + 1.6, hz)];
  poly(plate, { fill: 'url(#whHolo)', stroke: 'rgba(109,227,249,.45)', 'stroke-width': 1 });
  const ghosts = Math.min(12, Math.round(st.counted / 20));
  for (let i = 0; i < ghosts; i++) box(hx + .2 + (i % 6) * .9, hy + .25 + Math.floor(i / 6) * .65, hz + .02, .7, .5, .45, 'ghost');
  const hl = iso(hx + 2.8, hy + .8, hz + 1.55);
  text(s, hl[0], hl[1] - 30, 'WHAT THE SYSTEM COUNTS AS COMING', { fill: C.faint, 'font-size': 11, 'text-anchor': 'middle', 'letter-spacing': 1.2, class: 'minor' });
  text(s, hl[0], hl[1] - 12, host.clientWidth < 560 ? `${st.counted} counted as coming` : `${st.counted} units`, { fill: C.known, 'font-size': 15, 'font-weight': 600, 'text-anchor': 'middle' });
  // beam from the hologram to the inbound lane
  const b1 = iso(hx + 2.8, hy + .8, hz), b2 = iso(hx + 2.8, hy + .8, 0);
  svg('line', { x1: b1[0], y1: b1[1], x2: b2[0], y2: b2[1], stroke: 'rgba(109,227,249,.25)', 'stroke-dasharray': '2 5' }, s);
  if (host.clientWidth < 560) { s.querySelectorAll('.minor').forEach(e => e.remove()); s.setAttribute('viewBox', '190 50 500 330'); }
  fitText(s, 10.5, 1.9);
}

function drawStrip(host: HTMLElement, steps: Step[], cur: number) {
  const W = 560, H = 70, max = 320;
  host.innerHTML = '';
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' }, host);
  const bw = W / steps.length;
  steps.forEach((st, i) => {
    const bh = (st.start / max) * (H - 18);
    svg('rect', { x: i * bw + 3, y: H - 14 - bh, width: bw - 6, height: Math.max(1, bh), rx: 2, fill: i === cur ? '#6DE3F9' : 'rgba(109,227,249,.35)' }, s);
    const miss = TEACH.D - st.served;
    if (miss > 0) svg('rect', { x: i * bw + 3, y: H - 12, width: bw - 6, height: 4, rx: 2, fill: '#FF8A80', opacity: i === cur ? 1 : .6 }, s);
  });
}

export function initWarehouse() {
  const root = $('#wh'); if (!root) return;
  let truth: Truth = 'lost', rule: Rule = 'keep', t = 0, timer = 0;
  const slider = $<HTMLInputElement>('#whT'), out = $('#whTOut'), scene = $('#whScene'), ledger = $('#whLedger'), stripEl = $('#whStrip');
  const playBtn = $<HTMLButtonElement>('#whPlay');
  const render = () => {
    const steps = simulate(truth, rule), st = steps[t];
    drawWarehouse(scene, st, truth, rule);
    drawStrip(stripEl, steps, t);
    out.textContent = String(t); slider.value = String(t); slider.setAttribute('aria-valuetext', `Period ${t}`);
    const total = TEACH.D * (t + 1);
    ledger.innerHTML = `
      <dl>
        <div><dt>On the shelf, end of period</dt><dd class="num">${st.end}</dd></div>
        <div><dt>Counted as coming</dt><dd class="num">${st.counted}</dd></div>
        <div class="sum"><dt>Inventory position</dt><dd class="num">${st.pos} <small>target ${TEACH.TARGET}</small></dd></div>
        <div><dt>Ordered this period</dt><dd class="num">${st.order}</dd></div>
        <div class="${st.missed ? 'bad' : ''}"><dt>Demand missed so far</dt><dd class="num">${st.missed} <small>of ${total}</small></dd></div>
      </dl>
      <p>${STORY[truth + '|' + rule]}</p>`;
    scene.setAttribute('aria-label', `Period ${t}. ${st.start} units on the shelf at the start, ${st.counted} counted as coming, ${st.order} ordered, ${st.missed} units of demand missed so far.`);
  };
  segmented($('[data-k="truth"]', root), v => { truth = v as Truth; render(); });
  segmented($('[data-k="rule"]', root), v => { rule = v as Rule; render(); });
  slider.addEventListener('input', () => { stop(); t = +slider.value; render(); });
  const stop = () => { clearInterval(timer); timer = 0; playBtn.setAttribute('aria-label', 'Play periods 0 to 10'); playBtn.classList.remove('on'); };
  playBtn.addEventListener('click', () => {
    if (timer) return stop();
    if (t >= TEACH.N - 1) t = 0;
    playBtn.setAttribute('aria-label', 'Pause'); playBtn.classList.add('on');
    render();
    timer = window.setInterval(() => { t++; render(); if (t >= TEACH.N - 1) stop(); }, reduceMotion() ? 400 : 900);
  });
  t = reduceMotion() ? 5 : 0;
  render();
  let rw = scene.clientWidth;
  new ResizeObserver(() => { if (Math.abs(scene.clientWidth - rw) > 30) { rw = scene.clientWidth; render(); } }).observe(scene);
  // play once when first seen (not in reduced motion)
  if (!reduceMotion()) {
    const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); if (t === 0 && !timer) playBtn.click(); } }, { threshold: .55 });
    io.observe(root);
  }
}

// ---------------- (b) charts ----------------
const E = ev as any;
const COLOR: Record<string, string> = { A: C.base, B: C.known, C: C.s1, J: C.amber, K: C.harm };

export function initExp1Charts() {
  const pol = E.exp1.c1.policies as any[];
  const short: Record<string, string> = {
    A: 'Keep counting it as coming', B: 'Overdue rule (more than 1 period)', C: 'Ask the supplier, answer always true',
    J: 'Believe a supplier right 90% of the time', K: 'Believe a supplier right 70% of the time',
  };
  mount($('#chart1'), dotPlot(pol.map(p => ({
    label: short[p.id], value: p.score, color: COLOR[p.id], strong: p.id === 'B',
    tip: `<b>${short[p.id]}</b><br>Score ${p.score.toFixed(3)} (without the zero floor ${p.raw.toFixed(3)})<br>Demand met ${fmt.pct(p.fill)} · stock ${p.avg_inv.toFixed(2)} periods of demand<br><small>3,000 problems</small>`,
  })), { min: 0, max: 0.6, ticks: [0, .1, .2, .3, .4, .5, .6], fmt: v => v.toFixed(v === 0 ? 0 : (v * 10) % 1 === 0 ? 1 : 3), axisLabel: 'Average score (0 = no profit or a loss, 1 = idealised reference)' }));
  $('#table1').appendChild(table(pol, [
    { h: 'How the open order is read', v: p => short[p.id] },
    { h: 'Score', v: p => p.score.toFixed(3), n: true },
    { h: 'Score without zero floor', v: p => p.raw.toFixed(3), n: true },
    { h: 'Demand met', v: p => fmt.pct(p.fill, 1), n: true },
    { h: 'Average stock (periods of demand)', v: p => p.avg_inv.toFixed(2), n: true },
  ], 'Policy scores, unreliable delivery, 3,000 problems'));

  const con = E.exp1.c1.contrasts as any[];
  const cl: Record<string, [string, string]> = {
    'B-A': ['Overdue rule instead of keep counting', C.known], 'C-B': ['Truthful supplier answer, on top of the rule', C.s1],
    'J-B': ['Believing a 90%-right supplier instead', C.amber], 'K-B': ['Believing a 70%-right supplier instead', C.harm],
  };
  mount($('#chart2'), diffPlot(con.map(c => ({
    label: cl[c.id][0], diff: c.diff, lo: c.lo, hi: c.hi, color: cl[c.id][1],
    tip: `<b>${cl[c.id][0]}</b><br>${fmt.signed(c.diff)} score points<br>95% interval ${fmt.signed(c.lo)} to ${fmt.signed(c.hi)}${c.lo90 !== undefined ? `<br>90% interval ${fmt.signed(c.lo90)} to ${fmt.signed(c.hi90)}` : ''}`,
  })), { min: -0.1, max: 0.3, fmt: v => fmt.signed(v, 2), axisLabel: 'Change in average score, paired on the same problems' }));
  $('#table2').appendChild(table(con, [
    { h: 'Change', v: c => cl[c.id][0] },
    { h: 'Difference', v: c => fmt.signed(c.diff), n: true },
    { h: '95% interval', v: c => `${fmt.signed(c.lo)} to ${fmt.signed(c.hi)}`, n: true },
  ], 'Paired differences'));

  // fig 3: cohort toggle
  const cat = E.catalog_exp1 as any[];
  const keepName = 'Keep counting it as coming', ruleName = 'Write it off once more than 1 period overdue';
  const draw3 = (cohort: 'C1' | 'C2') => {
    const ratios = ['1:1', '4:1', '19:1'];
    const rows = ratios.map(r => {
      const a = cat.find(c => c.cohort === cohort && c.ratio === r && c.choice === keepName);
      const b = cat.find(c => c.cohort === cohort && c.ratio === r && c.choice === ruleName);
      const br = (E.exp1.by_ratio as any[]).find(x => x.ratio === r);
      const d = cohort === 'C1' ? br['B-A'] : br.severe;
      const verdict = d.lo > 0 ? 'helps' : d.hi < 0 ? 'harms' : 'unclear';
      return { group: `Profit ${r} holding`, a: a.score, b: b.score, d, verdict, aF: a, bF: b,
        tip: `<b>Profit to holding cost ${r}</b><br>Keep counting: score ${a.score.toFixed(3)}, demand met ${fmt.pct(a.fill)}, stock ${a.avg_inv.toFixed(2)}<br>Overdue rule: score ${b.score.toFixed(3)}, demand met ${fmt.pct(b.fill)}, stock ${b.avg_inv.toFixed(2)}<br>Difference ${fmt.signed(d.diff)} (${fmt.signed(d.lo)} to ${fmt.signed(d.hi)})${b.raw !== b.score ? `<br><small>Without the zero floor: ${a.raw.toFixed(3)} vs ${b.raw.toFixed(3)}</small>` : ''}` };
    });
    const host = $('#chart3'); host.querySelector('svg')?.remove();
    mount(host, dumbbell(rows, { aLabel: 'Keep counting', bLabel: 'Overdue rule', aColor: C.base, bColor: C.known, min: 0, max: 0.8, fmt: v => v.toFixed(3), dfmt: v => fmt.signed(v), axisLabel: 'Average score' }));
    const tbl = $('#table3'); tbl.innerHTML = '';
    tbl.appendChild(table(rows, [
      { h: 'Profit : holding cost', v: r => r.group.replace('Profit ', '').replace(' holding', '') },
      { h: 'Score, keep counting', v: r => r.a.toFixed(3), n: true },
      { h: 'Score, overdue rule', v: r => r.b.toFixed(3), n: true },
      { h: 'Difference (95% interval)', v: r => `${fmt.signed(r.d.diff)} (${fmt.signed(r.d.lo)} to ${fmt.signed(r.d.hi)})`, n: true },
      { h: 'Demand met', v: r => `${fmt.pct(r.aF.fill)} → ${fmt.pct(r.bF.fill)}`, n: true },
      { h: 'Stock (periods)', v: r => `${r.aF.avg_inv.toFixed(2)} → ${r.bF.avg_inv.toFixed(2)}`, n: true },
    ], 'By cost setting'));
    const n = cohort === 'C1' ? '1,000 demand paths per cost setting; lead time 1, 2 or 3 periods or never, promised 2' : '400 demand paths per cost setting; 40% of orders take 5 to 10 periods against a promised 2 (3 to 8 overdue); none lost';
    $('#fig3Sub').textContent = `${cohort === 'C1' ? 'Lost orders' : 'Severely late orders'}: ${n}. Score is unitless, 0 to 1.`;
    $('#fig3Src').innerHTML = cohort === 'C1'
      ? 'Source: decision_room_catalog_exp1.csv (C1) and independent re-analysis of the Round 4 rows. Evidence: <span class="ev conf">Confirmatory synthetic</span>; split by cost setting <span class="ev expl">Exploratory</span>'
      : 'Source: decision_room_catalog_exp1.csv (C2) and independent re-analysis of the Round 4 rows. Evidence: <span class="ev conf">Confirmatory synthetic (H5)</span>; split by cost setting <span class="ev expl">Exploratory</span>';
    const sev = E.exp1.c2;
    $('#fig3Read').innerHTML = cohort === 'C1' ? `
      <div><dt>What it shows</dt><dd>Where orders can be lost, the rule helps at every cost setting.</dd></div>
      <div><dt>Why it matters</dt><dd>The gain grows as missed sales get dearer relative to holding stock.</dd></div>
      <div><dt>What it means</dt><dd>When “overdue” really means “lost”, stop waiting.</dd></div>
      <div><dt>Which decision changes</dt><dd>Treat an order as lost once it is more than one period overdue, but only where the supplier's record shows that late orders almost never still arrive.</dd></div>
      <div class="limit"><dt>Limits</dt><dd>Here the rule can never be wrong: no order is ever more than one period late. Real suppliers are not this tidy.</dd></div>`
      : `
      <div><dt>What it shows</dt><dd>When late orders do arrive, the same rule harms at 1:1, is unclear at 4:1, and helps at 19:1.</dd></div>
      <div><dt>Why it matters</dt><dd>Averaged over all three settings the rule lowered the score by ${fmt.minus(sev.H5.diff.toFixed(3))} (${fmt.signed(sev.H5.lo)} to ${fmt.signed(sev.H5.hi)}). Without the zero floor on the score, where losses count in full, the change is ${fmt.signed(sev.H5_raw.diff)} (${fmt.signed(sev.H5_raw.lo)} to ${fmt.signed(sev.H5_raw.hi)}). The average hides a reversal.</dd></div>
      <div><dt>What it means</dt><dd>Demand met rose from ${fmt.pct(sev.overall['Retain every order'].fill)} to ${fmt.pct(sev.overall['Overdue 1'].fill)}, but stock nearly tripled (${sev.overall['Retain every order'].avg_inv.toFixed(2)} → ${sev.overall['Overdue 1'].avg_inv.toFixed(2)} periods). That is a choice of objective, not a free win.</dd></div>
      <div><dt>Which decision changes</dt><dd>Before writing off, check the supplier's record and ask how costly a missed sale is against a duplicate order. The write-off is a decision someone should own.</dd></div>
      <div class="limit"><dt>Limits</dt><dd>Orders written off but still due came to ${fmt.pct(sev.overall['Overdue 1'].late_after_writeoff, 1)} of demand: ${E.numbers['E1-14'].value.match(/of which ([\d.]+%)/)?.[1] ?? ''} arrived within the 50 periods; the rest were scheduled after the horizon. The split by cost setting was not in the frozen protocol.</dd></div>`;
  };
  segmented($('#fig3Seg'), v => draw3(v as 'C1' | 'C2'));
  draw3('C2');
}
