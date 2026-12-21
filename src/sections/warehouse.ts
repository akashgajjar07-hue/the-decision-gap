// The warehouse teaching model (illustrative) and the lost-versus-late scenes.
// The model itself lives in warehouse-model.ts; tests import it from here.
import { $, segmented, reduceMotion, observeLayout } from '../lib/dom';
import { simulate, TEACH, type Step, type Truth, type Rule } from './warehouse-model';
import { WarehouseScene, UNIT } from './warehouse-scene';

export { simulate, TEACH };
export type { Step, Truth, Rule };
export { initLostLate } from './warehouse-lostlate';

export const STORY: Record<string, string> = {
  'ontime|keep': 'The order arrives when promised, so counting it was right. Both readings behave the same here: no order is ever more than one period overdue.',
  'ontime|writeoff': 'The order arrives when promised, so the rule never fires. Both readings behave the same here: no order is ever more than one period overdue.',
  'lost|keep': 'The plan keeps waiting for 200 units that will never come. It only tops up small amounts, so the shelf keeps running empty.',
  'lost|writeoff': 'In period 3 the order is one period overdue, so the rule still waits. In period 4 it is two periods overdue, more than the rule allows: the plan stops counting it and orders the gap. From period 6 the shelf recovers.',
  'late|keep': 'The shelf runs short until the late order lands in period 7. Waiting turned out right, but customers were missed meanwhile.',
  'late|writeoff': 'The rule reorders in period 4. Then the order it stopped counting turns up in period 7: duplicate stock on the shelf.',
};

/** The one sentence a newcomer should get in five seconds, for this exact period. */
export function headline(st: Step, truth: Truth, rule: Rule): { text: string; tone: string } {
  const o1 = st.pipe.find(o => o.id === 'O1');
  const due = TEACH.O1_DUE, T = TEACH.TARGET;
  const gotO1 = st.arrivals.some(a => a.id === 'O1');
  if (gotO1 && st.t === due) return { text: `The 200 units arrived as promised. Counting them as “on the way” was right.`, tone: 'ok' };
  if (gotO1) return rule === 'writeoff'
    ? { text: `The order the plan stopped counting has turned up after its replacement. Duplicate stock: ${st.start} units on the shelf this period, against a target of ${T}.`, tone: 'warn' }
    : { text: `The late order finally arrived and the shelf recovers, but customers went without while the plan waited.`, tone: 'ok' };
  if (!o1) {
    if (truth === 'ontime') return { text: `Deliveries arrive as promised, so the plan’s count matches reality and the shelf stays stocked.`, tone: 'ok' };
    return st.end > T
      ? { text: `Excess stock: ${st.end} units left on the shelf, more than the ${T} target, so the plan orders ${st.order ? 'only ' + st.order : 'nothing'}.`, tone: 'warn' }
      : { text: `The shelf is stocked again. The plan orders ${st.order} units to stay at its target.`, tone: 'ok' };
  }
  if (st.t < due) return { text: `A 200-unit order is on its way, promised for period ${due}. The plan counts it as stock that is coming.`, tone: 'plan' };
  if (st.t === due) return { text: `The 200 units were promised for this period and have not arrived. The plan still counts them as coming.`, tone: 'warn' };
  if (o1.counted) {
    const lead = st.t - due === 1 && rule === 'writeoff'
      ? `The order is one period overdue. The rule still counts it: it only stops after more than one period. `
      : '';
    if (st.end === 0) return { text: lead + `The shelf is empty, but the plan counts ${st.counted} units as coming, so it orders ${st.order ? 'only ' + st.order : 'nothing'}.`, tone: 'bad' };
    return { text: lead + `The plan still counts ${st.counted} units as coming and orders ${st.order}.`, tone: 'warn' };
  }
  // written off: removed from the plan's count (the goods may still exist)
  if (st.t - due === 2) return { text: `The order is now more than one period overdue. The plan stops counting it and orders ${st.order} units to replace it.`, tone: 'act' };
  if (st.end === 0) return { text: `The plan no longer counts the overdue order. Its replacement is on the way, so the shelf is still empty for now.`, tone: 'warn' };
  return { text: `The plan stopped counting the overdue order and reordered. The shelf has recovered: ${st.end} units at the end of the period.`, tone: 'ok' };
}

const WOPTS = { narrowBelow: 900 };
const TRUTHS: [Truth, string, string][] = [['ontime', 'On time', 'var(--cyan)'], ['late', 'Late, arrives period 7', 'var(--amber)'], ['lost', 'Lost, never arrives', 'var(--coral)']];
const RULES: [Rule, string][] = [['keep', 'Keep counting it'], ['writeoff', 'Stop counting once more than 1 period overdue']];

const ICON = {
  play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5 L13.5 8 L4 13.5 Z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/><rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/></svg>',
  prev: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10.5 3 L5.5 8 L10.5 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  next: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 3 L10.5 8 L5.5 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

/** Small legend swatches drawn as isometric cartons / trucks, matching the scene. */
export function swatch(kind: 'stock' | 'ghost' | 'amber' | 'struck' | 'lost' | 'order') {
  const cube = (fill: string[], stroke: string, dash = '') => `<svg viewBox="0 0 30 28" aria-hidden="true"><g stroke="${stroke}" stroke-width="1.3" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ''}>
    <polygon points="3,9 15,15 15,27 3,21" fill="${fill[0]}"/><polygon points="15,15 27,9 27,21 15,27" fill="${fill[1]}"/><polygon points="3,9 15,3 27,9 15,15" fill="${fill[2]}"/></g>
    ${kind === 'struck' ? '<line x1="2" y1="25" x2="28" y2="4" stroke="#E3EBF4" stroke-width="2" stroke-linecap="round"/>' : ''}${kind === 'stock' ? '<polygon points="8,6.5 10.5,5.3 22.5,11.3 20,12.5" fill="rgba(240,253,255,.8)"/>' : ''}</svg>`;
  if (kind === 'stock') return cube(['#3aaed0', '#17698c', '#bdf2fd'], 'rgba(225,252,255,.7)');
  if (kind === 'ghost') return cube(['rgba(109,227,249,.08)', 'rgba(109,227,249,.04)', 'rgba(109,227,249,.12)'], '#6DE3F9', '3 2');
  if (kind === 'amber') return cube(['rgba(255,179,71,.12)', 'rgba(255,179,71,.07)', 'rgba(255,179,71,.2)'], '#FFB347', '3 2');
  if (kind === 'struck') return cube(['rgba(169,182,204,.06)', 'rgba(169,182,204,.04)', 'rgba(169,182,204,.08)'], 'rgba(190,201,222,.85)', '2 2.5');
  const truck = (body: string, stroke: string, dash: string, extra = '') => `<svg viewBox="0 0 34 24" aria-hidden="true"><g stroke="${stroke}" stroke-width="1.3" stroke-linejoin="round" ${dash ? `stroke-dasharray="${dash}"` : ''}>
    <polygon points="10,6 30,6 30,17 10,17" fill="${body}"/><polygon points="3,10 10,10 10,17 3,17" fill="${body}"/></g>
    <circle cx="7" cy="19" r="2.4" fill="#05080f" stroke="${stroke}"/><circle cx="25" cy="19" r="2.4" fill="#05080f" stroke="${stroke}"/>${extra}</svg>`;
  if (kind === 'lost') return truck('#1d2130', '#FF8A80', '3 2', '<path d="M16 8 L24 15 M24 8 L16 15" stroke="#FF8A80" stroke-width="2" stroke-linecap="round"/>');
  return truck('rgba(74,115,240,.12)', '#7f9bff', '3 2');
}

export function initWarehouse() {
  const root = $('#wh'); if (!root) return;
  let truth: Truth = 'lost', rule: Rule = 'keep', t = 5, timer = 0;
  root.classList.add('wx');
  root.innerHTML = `
    <div class="wx-top">
      <div class="wx-titlebar"><p class="wx-kicker">Try it: one 200-unit order, eleven periods</p><span class="illus-tag">Illustrative teaching model</span></div>
      <div class="wx-ctls">
        <div class="wx-ctl"><span class="wx-ctl-l" id="whTruthL">What really happens to the order</span>
          <div class="seg" role="group" aria-labelledby="whTruthL" data-k="truth">${TRUTHS.map(([v, l, c]) => `<button type="button" data-v="${v}" aria-pressed="${v === truth}"><i style="background:${c}"></i>${l}</button>`).join('')}</div></div>
        <div class="wx-ctl"><span class="wx-ctl-l" id="whRuleL">How the plan reads an overdue order</span>
          <div class="seg" role="group" aria-labelledby="whRuleL" data-k="rule">${RULES.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${v === rule}">${l}</button>`).join('')}</div></div>
      </div>
    </div>
    <p class="wx-head" id="whHead"></p>
    <div class="wx-stage" id="whScene" role="img" aria-label=""></div>
    <ul class="wx-legend" aria-label="Legend">
      <li>${swatch('stock')}<span><b>Solid carton</b> on the shelf: physical stock (20 units)</span></li>
      <li>${swatch('ghost')}<span><b>Dashed carton</b>: counted by the plan as on order, not here yet</span></li>
      <li>${swatch('amber')}<span><b>Amber dashed</b>: still counted, but overdue (uncertain)</span></li>
      <li>${swatch('struck')}<span><b>Struck out</b>: removed from the plan’s count. Not destroyed, not a financial write-off</span></li>
      <li>${swatch('lost')}<span><b>Dark truck</b>: a lost shipment that never reaches the dock</span></li>
      <li>${swatch('order')}<span><b>Blue outline</b>: an order the plan has just placed</span></li>
    </ul>
    <div class="wx-time">
      <div class="wx-btns">
        <button type="button" class="wx-ib" id="whPrev" aria-label="Previous period">${ICON.prev}</button>
        <button type="button" class="wx-ib wx-play" id="whPlay" aria-label="Play periods 0 to 10">${ICON.play}</button>
        <button type="button" class="wx-ib" id="whNext" aria-label="Next period">${ICON.next}</button>
      </div>
      <div class="wx-track">
        <div class="wx-events" id="whEvents" aria-hidden="true"></div>
        <input type="range" id="whT" min="0" max="${TEACH.N - 1}" step="1" value="${t}" aria-label="Period">
        <div class="wx-ticks" id="whTicks" aria-hidden="true"></div>
        <p class="wx-ticks-l"><span>Period</span><span>Bars: shelf at the end of each period · red mark: customers missed</span></p>
      </div>
    </div>
    <div class="wx-ledger surface-light" id="whLedger"></div>
    <p class="sr" aria-live="polite" id="whLive"></p>
    <details class="wx-more">
      <summary>How this teaching model works</summary>
      <div class="prose">
        <p>Demand is ${TEACH.D} units every period. At the end of each period the plan adds what is on the shelf to what it counts as on order (the <strong>inventory position</strong>) and orders the gap to a target of ${TEACH.TARGET}. Every new order takes ${TEACH.LEAD} periods. Each carton in the drawing is ${UNIT} units.</p>
        <p>A 200-unit order is open at the start, promised for period ${TEACH.O1_DUE}. With the overdue rule, the plan stops counting an order when it is <strong>more than one period overdue</strong>: still counted in period 3, no longer counted from period 4. “Stops counting” means only that the order is left out of the inventory position. The goods may still exist and may still arrive; nothing is destroyed or written off in the accounts.</p>
        <p>The model is simplified on purpose to show the mechanism. It is not the experiment’s simulator, and its numbers are not results. It has no shelf capacity limit: the drawn rack holds 12 cartons (240 units) and any extra stock is drawn on the floor. It runs 11 periods with one fixed demand; the experiments ran 50 periods per problem over 1,000 demand paths built from 40 demand-pattern variants, so its periods and totals cannot be compared with the experiment’s. The experiment’s results follow below.</p>
      </div>
    </details>`;

  const stageEl = $('#whScene', root);
  let scene = new WarehouseScene(stageEl, WOPTS);
  observeLayout(stageEl, () => {
    const narrow = stageEl.clientWidth < WOPTS.narrowBelow;
    if (narrow !== scene.narrow) { scene.destroy(); scene = new WarehouseScene(stageEl, WOPTS); render(); } else scene.relayout();
  });
  const slider = $<HTMLInputElement>('#whT', root);
  const playBtn = $<HTMLButtonElement>('#whPlay', root);
  const ticks = $('#whTicks', root), events = $('#whEvents', root), ledger = $('#whLedger', root), head = $('#whHead', root), live = $('#whLive', root), stage = $('#whScene', root);

  const pos = (p: number) => `calc(var(--thumb) / 2 + (100% - var(--thumb)) * ${(p / (TEACH.N - 1)).toFixed(4)})`;
  const drawTrack = (steps: Step[]) => {
    const max = Math.max(...steps.map(s => s.end), TEACH.TARGET + 100);
    ticks.innerHTML = steps.map(s => `<span class="wx-tick${s.t === t ? ' cur' : ''}${s.unmet ? ' miss' : ''}" style="left:${pos(s.t)}"><i style="height:${Math.max(2, (s.end / max) * 28).toFixed(1)}px"></i><b>${s.t}</b></span>`).join('');
    const ev: [number, string, string][] = [[0, 'Order placed', 'plan'], [TEACH.O1_DUE, truth === 'ontime' ? 'Arrives on time' : 'Promised arrival', truth === 'ontime' ? 'ok' : 'plan']];
    if (truth !== 'ontime') ev.push([TEACH.O1_DUE + 1, 'Overdue', 'warn']);
    if (truth !== 'ontime' && rule === 'writeoff') { ev.push([TEACH.O1_DUE + 2, 'Written off', 'struck']); ev.push([TEACH.O1_DUE + 2 + TEACH.LEAD, 'Replacement arrives', 'ok']); }
    if (truth === 'late') ev.push([TEACH.LATE_ARR, 'Arrives late', 'warn']);
    if (truth === 'lost') ev.push([TEACH.N - 1, 'Never arrives', 'bad']);
    ev.sort((a, b) => a[0] - b[0]);
    events.innerHTML = ev.map(([p, l, tone], i) => `<span class="wx-ev r${i % 3}${p === 0 ? ' first' : p >= TEACH.N - 2 ? ' last' : ''}${p === t ? ' cur' : ''}" data-tone="${tone}" style="left:${pos(p)}">${l}</span>`).join('');
  };

  const tile = (label: string, val: number | string, note: string, cls = '') => `<div class="wx-tile ${cls}"><span>${label}</span><b class="num">${val}</b><small>${note}</small></div>`;
  const op = (s: string) => `<span class="wx-op" aria-hidden="true">${s}</span>`;
  const render = () => {
    const steps = simulate(truth, rule), st = steps[t];
    scene.update(st, truth, rule);
    drawTrack(steps);
    slider.value = String(t);
    slider.setAttribute('aria-valuetext', `Period ${t} of ${TEACH.N - 1}`);
    const hl = headline(st, truth, rule);
    head.innerHTML = `<span class="wx-head-p">Period ${t}</span><span class="wx-head-t">${hl.text}</span>`;
    head.dataset.tone = hl.tone;
    const arr = st.arrivals.map(a => a.id === 'O1' ? `the 200-unit order` : `ordered in period ${a.id.slice(1)}`).join(' and ');
    const counted = st.pipe.filter(o => o.counted);
    const parts = counted.map(o => o.id === 'O1' ? `${o.q} ${st.t > o.due ? 'overdue' : 'due period ' + o.due}` : `${o.q} due period ${o.arr}`);
    const dropped = st.pipe.filter(o => !o.counted).reduce((s, o) => s + o.q, 0);
    const wanted = TEACH.D * (t + 1);
    ledger.innerHTML = `
      <div class="wx-half">
        <p class="wx-moment"><b>During period ${t}</b><span>goods in and out, from the start to the end of the period</span></p>
        <div class="wx-tiles">
          ${tile('Opening stock', st.opening, 'start of period')}${op('+')}
          ${tile('Arrived', st.inbound, st.inbound ? arr : 'no delivery', st.inbound ? 'in' : '')}${op('−')}
          ${tile('Sold', st.served, st.unmet ? `of ${st.demand} wanted · <em>${st.unmet} missed</em>` : `all ${st.demand} wanted`, st.unmet ? 'miss' : '')}${op('=')}
          ${tile('Closing stock', st.end, 'end of period', st.end === 0 ? 'zero' : st.end > TEACH.TARGET ? 'excess' : '')}
        </div>
      </div>
      <div class="wx-half">
        <p class="wx-moment"><b>Then, at the end of period ${t}, the plan decides</b><span>inventory position before ordering</span></p>
        <div class="wx-tiles">
          ${tile('On the shelf', st.end, 'closing stock')}${op('+')}
          ${tile('Counted as on order', st.counted, parts.length ? parts.join(' + ') : 'nothing counted', st.t > TEACH.O1_DUE && counted.some(o => o.id === 'O1') ? 'warn' : 'plan')}${op('=')}
          ${tile('Position', st.pos, `target ${TEACH.TARGET}`)}${op('→')}
          ${tile('Order now', st.order, st.order ? `${TEACH.TARGET} − ${st.pos}; arrives period ${t + TEACH.LEAD}` : 'position is at or above target', 'act')}
        </div>
        ${dropped ? `<p class="wx-drop">${dropped} units removed from the plan’s count (more than one period overdue). The goods may still exist.</p>` : ''}
      </div>
      <p class="wx-story"><span class="wx-miss${st.missed ? ' bad' : ''}">Customers missed so far: <b class="num">${st.missed}</b> of ${wanted} units wanted</span> ${STORY[truth + '|' + rule]}</p>`;
    stage.setAttribute('aria-label', `Illustrative warehouse, period ${t}: ${st.end} units on the shelf, ${st.counted} units counted by the plan as on order${dropped ? `, ${dropped} units removed from the plan's count` : ''}; the plan orders ${st.order}.`);
    live.textContent = `Period ${t}. ${hl.text} On the shelf at the end of the period: ${st.end} units. Counted as on order: ${st.counted}. Ordered now: ${st.order}. Customers missed so far: ${st.missed} units.`;
  };

  const setT = (v: number) => { t = Math.max(0, Math.min(TEACH.N - 1, v)); render(); };
  segmented($('[data-k="truth"]', root), v => { truth = v as Truth; render(); });
  segmented($('[data-k="rule"]', root), v => { rule = v as Rule; render(); });
  slider.addEventListener('input', () => { stop(); setT(+slider.value); });
  $('#whPrev', root).addEventListener('click', () => { stop(); setT(t - 1); });
  $('#whNext', root).addEventListener('click', () => { stop(); setT(t + 1); });
  const stop = () => { if (!timer) return; clearInterval(timer); timer = 0; playBtn.setAttribute('aria-label', 'Play periods 0 to 10'); playBtn.innerHTML = ICON.play; playBtn.classList.remove('on'); };
  playBtn.addEventListener('click', () => {
    if (timer) return stop();
    if (t >= TEACH.N - 1) t = 0;
    playBtn.setAttribute('aria-label', 'Pause'); playBtn.innerHTML = ICON.pause; playBtn.classList.add('on');
    render();
    timer = window.setInterval(() => { t++; render(); if (t >= TEACH.N - 1) stop(); }, reduceMotion() ? 1600 : 1300);
  });
  render();
  // stop playing when the warehouse leaves the screen (no animation running unseen)
  new IntersectionObserver(es => { if (!es[0].isIntersecting) stop(); }).observe(root);
}
