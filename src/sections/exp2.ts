// Experiment 2: One Phone Call. Illustrative sea chart driven by the modelled values,
// and three charts from the evidence file. Only tested grid points are shown.
import ev from '../data/evidence.json';
import { $, svg, text, fmt, segmented, table, reduceMotion, fitText } from '../lib/dom';
import { C, mount, lineBand, heatmap, strip } from '../lib/charts';

const E = ev as any;
const SHIPS = ['VSL-N1', 'VSL-S1', 'VSL-S2'];
const short = (s: string) => s.replace('VSL-', '');
const info = (cs: string, q: number, what: string) => (E.exp2.information as any[]).find(r => r.case === cs && Math.abs(r.q - q) < 1e-9 && r.what === what);

function parsePlan(p: string | null) {
  if (!p) return null;
  const route: Record<string, string> = {}; let air = 0;
  for (const m of p.matchAll(/'(K\d)': '(\w+)'/g)) route[m[1]] = m[2];
  const a = p.match(/'A_drill': (\d+)/); if (a) air = +a[1];
  return { route, air };
}

function drawSea(host: HTMLElement, ask: string, q: number) {
  const W = 760, H = 420;
  host.innerHTML = '';
  const s = svg('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', class: 'sea-svg' }, host);
  const defs = svg('defs', {}, s);
  const sea = svg('radialGradient', { id: 'seaG', cx: '55%', cy: '60%', r: '75%' }, defs);
  svg('stop', { offset: 0, 'stop-color': '#0f2a63' }, sea); svg('stop', { offset: 1, 'stop-color': '#050b1d' }, sea);
  const glow = svg('filter', { id: 'seaGlow', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  svg('feGaussianBlur', { stdDeviation: 3, result: 'b' }, glow);
  const fm = svg('feMerge', {}, glow); svg('feMergeNode', { in: 'b' }, fm); svg('feMergeNode', { in: 'SourceGraphic' }, fm);
  svg('rect', { x: 0, y: 0, width: W, height: H, fill: 'url(#seaG)' }, s);
  // contour rings (bathymetry feel)
  for (let i = 1; i < 7; i++) svg('ellipse', { cx: 460, cy: 260, rx: 70 * i, ry: 42 * i, fill: 'none', stroke: 'rgba(109,227,249,.05)' }, s);
  // stylised land: an inner gulf coast (left/top) and a peninsula reaching east; not real geography
  const land = 'M0,0 L760,0 L760,70 C690,92 640,120 600,150 C575,170 560,178 540,176 C520,174 500,160 470,150 C430,138 380,150 330,170 C280,190 220,205 160,200 C110,196 60,180 0,176 Z';
  svg('path', { d: land, fill: '#0a1430', stroke: 'rgba(109,227,249,.35)', 'stroke-width': 1.2 }, s);
  const land2 = 'M0,420 L0,300 C60,290 120,300 190,318 C250,334 300,330 350,310 C400,290 430,262 470,245 C500,232 520,236 538,250 C556,266 566,290 590,320 C620,360 650,392 700,420 Z';
  svg('path', { d: land2, fill: '#0a1430', stroke: 'rgba(109,227,249,.35)', 'stroke-width': 1.2 }, s);
  // stipple on land
  for (let i = 0; i < 260; i++) {
    const x = (i * 97) % 760, y = (i * 53) % 420;
    const inTop = y < 150 - (x > 560 ? (x - 560) * 0.3 : 0) && y < 170;
    const inBot = y > 330 + Math.sin(x / 80) * 14 && x < 690;
    if (inTop || inBot) svg('circle', { cx: x, cy: y, r: 1.1, fill: 'rgba(120,170,255,.35)' }, s);
  }
  // ports
  const port = (x: number, y: number, name: string, sub: string, col: string, anchor = 'start') => {
    svg('circle', { cx: x, cy: y, r: 14, fill: 'none', stroke: col, 'stroke-opacity': .35 }, s);
    svg('circle', { cx: x, cy: y, r: 5, fill: col, filter: 'url(#seaGlow)' }, s);
    const t = text(s, x + (anchor === 'start' ? 20 : -20), y - (anchor === 'end' ? 34 : 2), name, { fill: C.text, 'font-size': 14, 'font-weight': 600, 'text-anchor': anchor });
    text(s, x + (anchor === 'start' ? 20 : -20), y + (anchor === 'end' ? -19 : 15), sub, { fill: C.muted, 'font-size': 12, 'text-anchor': anchor, class: 'minor' });
    return t;
  };
  port(150, 232, 'Home port', 'wait for the strait to reopen', C.known);
  port(668, 300, 'Khor Fakkan', 'divert: outside the strait', C.known, 'end');
  text(s, 520, 205, 'the strait', { fill: C.faint, 'font-size': 12, 'font-style': 'italic', 'text-anchor': 'middle', class: 'minor' });

  // routes: wait (to home port) and divert (to Khor Fakkan) drawn as lanes from the open sea
  const ships = [
    { id: 'VSL-N1', x: 420, y: 222, route: 'M420,222 C340,224 240,230 168,232', div: 'M420,222 C500,222 580,250 650,296' },
    { id: 'VSL-S1', x: 290, y: 276, route: 'M290,276 C250,266 210,250 168,236', div: 'M290,276 C400,290 560,300 650,300' },
    { id: 'VSL-S2', x: 430, y: 300, route: 'M430,300 C360,286 260,256 168,236', div: 'M430,300 C520,312 600,310 650,302' },
  ];
  const asked = ask !== 'none';
  for (const sh of ships) {
    const on = sh.id === ask;
    svg('path', { d: sh.div, fill: 'none', stroke: on ? C.known : 'rgba(255,179,71,.55)', 'stroke-width': on ? 2 : 1.4, 'stroke-dasharray': on ? '' : '5 6', class: on ? 'route-on' : '' }, s);
    svg('path', { d: sh.route, fill: 'none', stroke: 'rgba(109,227,249,.25)', 'stroke-width': 1.2 }, s);
    const g = svg('g', { transform: `translate(${sh.x},${sh.y})` }, s);
    if (on) svg('circle', { r: 26, fill: 'rgba(109,227,249,.12)', stroke: C.known, 'stroke-opacity': .6, class: reduceMotion() ? '' : 'ping' }, g);
    svg('path', { d: 'M-18,-4 L14,-4 L20,0 L14,5 L-18,5 Z', fill: on ? C.known : '#1a2c5c', stroke: on ? '#fff' : C.known, 'stroke-width': 1 }, g);
    for (let i = 0; i < 4; i++) svg('rect', { x: -14 + i * 6.5, y: -10, width: 5.5, height: 6, fill: on ? '#0b1a3a' : 'rgba(109,227,249,.45)' }, g);
    text(g, 0, 26, `Ship line ${short(sh.id)}`, { fill: on ? C.known : C.text, 'font-size': 12.5, 'font-weight': 600, 'text-anchor': 'middle' });
    text(g, 0, 41, on ? 'answer: known' : 'accepts a diversion?', { fill: on ? C.known : C.amber, 'font-size': 11.5, 'text-anchor': 'middle', class: 'minor' });
  }
  // the planner's call
  if (asked) {
    const sh = ships.find(x => x.id === ask)!;
    svg('path', { d: `M150,80 Q${(150 + sh.x) / 2},${sh.y - 140} ${sh.x},${sh.y - 18}`, fill: 'none', stroke: C.known, 'stroke-width': 1.2, 'stroke-dasharray': '2 5' }, s);
  }
  const pg = svg('g', { transform: 'translate(150,80)' }, s);
  svg('circle', { r: 16, fill: '#0c1633', stroke: asked ? C.known : C.faint }, pg);
  svg('path', { d: 'M-5,-6 a5,5 0 1,0 0.1,0 M-11,10 q6,-10 12,0', fill: 'none', stroke: asked ? C.known : C.muted, 'stroke-width': 1.5, transform: 'translate(5,0)' }, pg);
  text(pg, 24, 5, asked ? `Planner calls ${short(ask)}` : 'Planner: no call', { fill: C.text, 'font-size': 13 });
  text(s, W - 16, H - 14, `Ship lines refuse a diversion ${Math.round(q * 100)}% of the time (assumed)`, { fill: C.faint, 'font-size': 12, 'text-anchor': 'end' });
  if (host.clientWidth < 600) { s.querySelectorAll('.minor').forEach(e => e.remove()); s.setAttribute('viewBox', '120 50 590 290'); }
  fitText(s as SVGSVGElement, 10.5, 1.8);
}

export function initSea() {
  const root = $('#sea'); if (!root) return;
  let ask = 'none', q = 0.3;
  const render = () => {
    drawSea($('#seaScene'), ask, q);
    const base = E.exp2.base[`B|${q}`];
    const plan = parsePlan(info('B', q, 'ask VSL-N1')?.plan);
    const ledger = $('#seaLedger');
    const rows = SHIPS.map(sh => ({ sh, r: info('B', q, 'ask ' + sh) }));
    const best = rows.reduce((a, b) => (b.r.value > a.r.value ? b : a));
    let main: string;
    if (ask === 'none') {
      main = `<div class="big-out"><span>Modelled expected cost, planning without asking</span><b class="num">${fmt.aed(base)}</b></div>
        <p>The plan hedges against refusals it cannot see. Ask a ship line to see what one answer is worth.</p>`;
    } else {
      const r = info('B', q, 'ask ' + ask);
      main = `<div class="big-out"><span>A true answer from ${short(ask)} lowers expected cost by</span><b class="num ${r.value > 0 ? 'good' : ''}">${fmt.aed(r.value)}</b><small>95% interval ${fmt.aed(r.value - r.ci)} to ${fmt.aed(r.value + r.ci)}, simulation noise only</small></div>
        <p>${ask === best.sh ? `${short(ask)} is the most valuable of the three questions at this refusal rate.` : `Asking ${short(best.sh)} would be worth more here (${fmt.aed(best.r.value)}).`} The value is before the cost of the call and any delay.</p>`;
    }
    ledger.innerHTML = `${main}
      ${plan ? `<div class="plan"><span>Plan without asking, five containers</span><ul>${Object.entries(plan.route).map(([k, v]) => `<li class="${v === 'KF' ? 'div' : ''}"><b>${k}</b>${v === 'KF' ? 'divert' : 'wait'}</li>`).join('')}</ul><small>plus ${plan.air} drill kits flown in</small></div>` : ''}
      <span class="ev conf">Modelled expected cost · Case B</span>`;
    $('#seaScene').setAttribute('aria-label', ask === 'none' ? `No call. Expected cost ${fmt.aed(base)}.` : `Asked ${short(ask)}. A true answer lowers expected cost by ${fmt.aed(info('B', q, 'ask ' + ask).value)}.`);
  };
  let rw = 0;
  new ResizeObserver(() => { const w = $('#seaScene').clientWidth; if (Math.abs(w - rw) > 30) { rw = w; render(); } }).observe($('#seaScene'));
  segmented($('[data-k="ask"]', root), v => { ask = v; render(); });
  segmented($('[data-k="q"]', root), v => { q = +v; render(); });
  render();
}

export function initExp2Charts() {
  // fig 4: value of a true answer by refusal rate
  const colors: Record<string, string> = { 'VSL-N1': C.s1, 'VSL-S1': C.s2, 'VSL-S2': C.s3 };
  const draw4 = (cs: string) => {
    const series = SHIPS.map(sh => ({
      name: `Ship line ${short(sh)}`, color: colors[sh],
      pts: (E.exp2.information as any[]).filter(r => r.case === cs && r.what === 'ask ' + sh).map(r => ({ x: r.q, y: r.value, ci: r.ci })).sort((a, b) => a.x - b.x),
    }));
    const host = $('#chart4'); host.querySelector('svg')?.remove();
    mount(host, lineBand(series, {
      xLabel: 'Chance a ship line refuses a diversion (assumed)', yLabel: 'AED saved by one true answer', xfmt: v => Math.round(v * 100) + '%', yfmt: v => fmt.k(v), xTicks: $('#chart4').clientWidth < 560 ? [0.1, 0.3, 0.5, 0.7] : [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.7],
      tip: (se, p) => `<b>${se.name}, Case ${cs}</b><br>Refusal ${Math.round(p.x * 100)}%: ${fmt.aed(p.y)}<br>95% interval ${fmt.aed(p.y - p.ci)} to ${fmt.aed(p.y + p.ci)}`,
    }));
    const t = $('#table4'); t.innerHTML = '';
    const qs = [...new Set(series[0].pts.map(p => p.x))];
    t.appendChild(table(qs, [
      { h: 'Refusal rate', v: q => Math.round(q * 100) + '%' },
      ...series.map(se => ({ h: se.name + ' (AED)', v: (q: number) => { const p = se.pts.find(p => p.x === q)!; return `${fmt.int(p.y)} ± ${fmt.int(p.ci)}`; }, n: true })),
      { h: 'Expected cost without asking (AED)', v: q => fmt.int(E.exp2.base[`${cs}|${q}`]), n: true },
    ], `Value of a true answer, Case ${cs}`));
  };
  segmented($('#fig4Case'), draw4);
  draw4('B');

  // fig 5: trust heatmap, case B, q 0.3, ship N1
  const trust = (E.exp2.trust as any[]).filter(t => t.case === 'B' && t.q === 0.3 && t.ship === 'VSL-N1');
  const believed = [...new Set(trust.map(t => t.believed))].sort((a, b) => b - a);
  const truth = [...new Set(trust.map(t => t.true))].sort((a, b) => b - a);
  let picked: [number, number] = [0.9, 0.6], cost = 0;
  const cell = (b: number, t: number) => trust.find(x => x.believed === b && x.true === t);
  const max = Math.max(...trust.map(t => Math.abs(t.value)));
  const host5 = $('#chart5');
  const readout = () => {
    const c = cell(picked[0], picked[1]);
    const net = c.value - cost;
    $('#cellRead').innerHTML = `Believed ${Math.round(picked[0] * 100)}%, actually ${Math.round(picked[1] * 100)}%: <b class="${net >= 0 ? 'good' : 'bad'}">${fmt.aedSigned(net)}</b>${cost ? ` after a call costing ${fmt.aed(cost)}` : ''} · 95% interval ${fmt.aedSigned(c.value - c.ci - cost)} to ${fmt.aedSigned(c.value + c.ci - cost)}. ${net < 0 ? 'Asking and believing this answer costs more than not asking.' : 'Asking pays, in this model.'}`;
  };
  const draw5 = () => {
    host5.querySelector('svg')?.remove();
    mount(host5, heatmap({
      rows: believed, cols: truth, value: (b, t) => { const c = cell(b, t); return c ? c.value - cost : null; }, fmt: v => fmt.aedSigned(v).replace('AED ', ''),
      rowLabel: 'believed reliability', colLabel: 'true reliability', rfmt: v => Math.round(v * 100) + '%', cfmt: v => Math.round(v * 100) + '%',
      onPick: (r, c) => { picked = [r, c]; draw5(); readout(); (host5.querySelector(`g.cell[data-r="${r}"][data-c="${c}"]`) as SVGElement)?.focus(); }, picked, max,
    }));
  };
  const costIn = $<HTMLInputElement>('#callCost');
  costIn.addEventListener('input', () => { cost = Math.max(0, Math.min(5000, +costIn.value || 0)); draw5(); readout(); });
  draw5(); readout();
  $('#table5').appendChild(table(believed, [
    { h: 'Believed ↓ / true →', v: b => Math.round(b * 100) + '%' },
    ...truth.map(t => ({ h: Math.round(t * 100) + '%', v: (b: number) => { const c = cell(b, t); return c ? `${fmt.int(c.value)} ± ${fmt.int(c.ci)}` : 'not tested'; }, n: true })),
  ], 'Value of asking N1 in AED, Case B, 30% refusal'));

  // fig 6: break-even strip
  const be = E.exp2.break_even as any[];
  mount($('#chart6'), strip(be.map(b => ({
    v: b.break_even, row: `Case ${b.case}`, color: colors[b.ship],
    label: `Case ${b.case}, ${Math.round(b.q * 100)}% refusal, ${short(b.ship)}: break-even ${Math.round(b.break_even * 100)}%`,
    tip: `<b>Case ${b.case} · ${short(b.ship)} · ${Math.round(b.q * 100)}% refusal</b><br>Break-even reliability ${(b.break_even * 100).toFixed(1)}%<br>Value if the answer is always true ${fmt.aed(b.value_if_true)}`,
  })), { rows: ['Case A', 'Case B'], min: 0.5, max: 1, fmt: v => Math.round(v * 100) + '%', axisLabel: 'Reliability below which a believed answer loses money (colour = ship line)', mark: { v: 0.75, label: 'the withdrawn “75%” rule' } }));
  $('#table6').appendChild(table(be, [
    { h: 'Case', v: b => b.case }, { h: 'Refusal rate', v: b => Math.round(b.q * 100) + '%', n: true },
    { h: 'Ship line', v: b => short(b.ship) }, { h: 'Break-even reliability', v: b => (b.break_even * 100).toFixed(1) + '%', n: true },
    { h: 'Value if always true (AED)', v: b => fmt.int(b.value_if_true), n: true },
  ], 'Break-even reliability, 18 settings'));
  // legend for ship colours
  const lg = document.createElement('p'); lg.className = 'legend';
  lg.innerHTML = SHIPS.map(s => `<span><i style="background:${colors[s]}"></i>Ship line ${short(s)}</span>`).join('');
  $('#chart6').appendChild(lg);
}
