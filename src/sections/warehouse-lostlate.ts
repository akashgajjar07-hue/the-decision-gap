// Lost versus late: two small operational scenes from the teaching model, then the verified
// trade-off from the severe-delay experiment (numbers read from evidence.json at runtime).
import ev from '../data/evidence.json';
import { $, $$, segmented, fmt, observeLayout } from '../lib/dom';
import { simulate, TEACH, type Truth } from './warehouse-model';
import { WarehouseScene } from './warehouse-scene';

const E = ev as any;

interface Case { truth: Truth; steps: number[]; badge: string; title: string; verdict: string; tone: string }
const CASES: Case[] = [
  { truth: 'lost', steps: [3, 4, 6], badge: 'Lost shipment', title: 'The original never comes.', verdict: 'Writing it off helps: a replacement arrives and customers are served again.', tone: 'ok' },
  { truth: 'late', steps: [3, 4, 7], badge: 'Delayed shipment', title: 'The original is only late.', verdict: 'Writing it off backfires: the original and the replacement both arrive, and the shelf overflows.', tone: 'bad' },
];
const STEP_LABELS = ['Overdue', 'Reorder', 'Outcome'];

function caption(c: Case, i: number) {
  const st = simulate(c.truth, 'writeoff')[c.steps[i]], T = TEACH.TARGET;
  if (i === 0) return `Period ${st.t}: the 200 units are one period overdue. The shelf is empty and the plan still counts them, so it orders nothing.`;
  if (i === 1) return `Period ${st.t}: now more than one period overdue. The plan stops counting the order (the goods may still exist) and orders ${st.order} units to replace it.`;
  if (c.truth === 'lost') return `Period ${st.t}: the replacement arrives. The shelf ends the period with ${st.end} units and every customer is served.`;
  return `Period ${st.t}: the original turns up after the replacement. The shelf ends the period with ${st.end} units, ${st.end - T} above the ${T} target, so no new order is needed for a while.`;
}

export function initLostLate() {
  const root = $('#lostLate'); if (!root) return;
  const c2 = E.exp1.c2, keep = c2.overall['Retain every order'], rule = c2.overall['Overdue 1'];
  const claim = E.claims.find((c: any) => c.id === 'E1-14') || {};
  const num = E.numbers['E1-14'] || {};
  const ratio = rule.avg_inv / keep.avg_inv;                 // derived
  const pts = Math.round((rule.fill - keep.fill) * 100);       // derived, percentage points
  const times = ratio > 2.75 && ratio < 3 ? 'nearly three times' : `about ${ratio.toFixed(1)} times`;
  const invMax = Math.max(1, Math.ceil(rule.avg_inv * 2) / 2);
  const bar = (label: string, v: number, max: number, txt: string, cls: string) =>
    `<div class="ll-bar ${cls}"><span class="ll-bar-l">${label}</span><span class="ll-bar-t"><i style="width:${((v / max) * 100).toFixed(1)}%"></i></span><b class="num">${txt}</b></div>`;
  const byRatio = ['1:1', '4:1', '19:1'].map(r => ({
    r, k: c2.by_ratio.find((x: any) => x.ratio === r && x.policy === 'Retain every order'),
    o: c2.by_ratio.find((x: any) => x.ratio === r && x.policy === 'Overdue 1'),
  }));

  root.innerHTML = `
    <div class="ll-intro">
      <p class="ll-pull">A better rule is not always a better decision. If a late order still arrives, reordering creates duplicate stock.</p>
      <p class="ll-lede">Same warehouse, same rule (stop counting an order once it is more than one period overdue). The only difference is what really happened to the order.</p>
    </div>
    <div class="ll-scenes">
      ${CASES.map((c, k) => `
      <article class="ll-card" data-case="${c.truth}" aria-labelledby="llT${k}">
        <header class="ll-card-h">
          <span class="ll-badge" data-tone="${c.truth}">${c.badge}</span>
          <h4 id="llT${k}">${c.title}</h4>
        </header>
        <div class="seg ll-steps" role="group" aria-label="${c.badge}: choose a moment" data-k="step${k}">
          ${STEP_LABELS.map((l, i) => `<button type="button" data-v="${i}" aria-pressed="${i === 2}"><span class="ll-n">${i + 1}</span>${l}</button>`).join('')}
        </div>
        <div class="ll-scene" role="img"></div>
        <p class="ll-cap" aria-live="polite"></p>
        <p class="ll-verdict" data-tone="${c.tone}"><b>${c.truth === 'lost' ? 'Availability improves.' : 'Excess stock.'}</b> ${c.verdict}</p>
      </article>`).join('')}
    </div>
    <p class="ll-note"><span class="illus-tag">Illustrative teaching model</span> Both scenes use the warehouse model above (demand 60 a period, target 220). They show the mechanism, not the experiment’s results.</p>

    <div class="ll-trade surface-light" aria-labelledby="llTradeH">
      <div class="ll-trade-h">
        <p class="eyebrow-ink">In the experiment: ${fmt.int(c2.problems)} simulated problems with severe delays and no lost orders</p>
        <h4 id="llTradeH">The rule buys more available stock by holding ${times} as much.</h4>
      </div>
      <div class="ll-gauges">
        <figure class="ll-g">
          <figcaption><b>Demand fulfilled</b><span>share of customer demand met from the shelf</span></figcaption>
          ${bar('Keep counting', keep.fill, 1, fmt.pct(keep.fill), 'k')}
          ${bar('Overdue rule', rule.fill, 1, fmt.pct(rule.fill), 'r good')}
          <p class="ll-delta good">+${pts} percentage points <small>(derived)</small></p>
        </figure>
        <figure class="ll-g">
          <figcaption><b>Average stock held</b><span>in periods of average demand</span></figcaption>
          ${bar('Keep counting', keep.avg_inv, invMax, keep.avg_inv.toFixed(2), 'k')}
          ${bar('Overdue rule', rule.avg_inv, invMax, rule.avg_inv.toFixed(2), 'r cost')}
          <p class="ll-delta cost">about ${ratio.toFixed(1)}× the stock <small>(derived: ${rule.avg_inv.toFixed(2)} ÷ ${keep.avg_inv.toFixed(2)})</small></p>
        </figure>
      </div>
      <div class="ll-why">
        <p><strong>Is that worth it?</strong> It depends on the business. Compare the profit from one more sale with the cost of holding one unit for one period. When a sale earns little more than a unit costs to hold, the extra stock can cost more than the extra sales bring in. When a sale earns many times the holding cost, the extra availability can pay for the stock.</p>
        <p class="ll-next">The chart below splits this result by cost setting, with 95% intervals: the same rule is harmful at one setting, too close to call at another, and helpful at a third. <a href="#fig3">See the cost-setting chart</a></p>
      </div>
      <p class="ll-limit"><b>Limits.</b> Simulated problems, not real orders. In this set, 40% of orders take 5 to 10 periods against a promised 2 (so they arrive 3 to 8 periods overdue), and none are lost.</p>
      <details class="ll-more">
        <summary>Source, comparator and details</summary>
        <dl class="ll-dl">
          <div><dt>Comparator</dt><dd>Keep counting every open order (“${claim.comparator ?? 'retain every order'}”), on the same problems</dd></div>
          <div><dt>Sample</dt><dd>${fmt.int(c2.problems)} problems (${fmt.int(c2.paths)} demand paths × 3 cost settings)</dd></div>
          <div><dt>Units</dt><dd>Demand fulfilled: share of demand met. Stock: average inventory in periods of average demand</dd></div>
          <div><dt>Uncertainty</dt><dd>Descriptive averages; no interval is reported for these two figures. The score differences, with 95% intervals, are in the chart below</dd></div>
          <div><dt>Side effect</dt><dd>Orders the rule stopped counting that were still due to arrive: ${(rule.late_after_writeoff * 100).toFixed(1)}% of demand</dd></div>
          <div><dt>Evidence</dt><dd>${num.evidence_label ?? ''} · source ${claim.source_file ?? ''}</dd></div>
        </dl>
        <div class="tbl-wrap"><table class="data ll-tbl"><caption class="sr">Demand fulfilled and average stock by cost setting, severe delays</caption>
          <thead><tr><th scope="col">Profit : holding cost</th><th scope="col" class="n">Fulfilled, keep counting</th><th scope="col" class="n">Fulfilled, overdue rule</th><th scope="col" class="n">Stock, keep counting</th><th scope="col" class="n">Stock, overdue rule</th></tr></thead>
          <tbody>${byRatio.map(b => `<tr><th scope="row">${b.r}</th><td class="n">${fmt.pct(b.k.fill)}</td><td class="n">${fmt.pct(b.o.fill)}</td><td class="n">${b.k.avg_inv.toFixed(2)}</td><td class="n">${b.o.avg_inv.toFixed(2)}</td></tr>`).join('')}</tbody>
        </table></div>
      </details>
    </div>`;

  $$<HTMLElement>('.ll-card', root).forEach((card, k) => {
    const c = CASES[k];
    const host = $('.ll-scene', card), cap = $('.ll-cap', card);
    const opts = { compact: true, calls: ['shelf', 'plan', 'tray', 'over', 'o1', 'arr'] };
    let scene = new WarehouseScene(host, opts);
    const steps = simulate(c.truth, 'writeoff');
    let cur = 2;
    observeLayout(host, () => {
      if ((host.clientWidth < scene.narrowBelow) !== scene.narrow) { scene.destroy(); scene = new WarehouseScene(host, opts); show(cur); } else scene.relayout();
    });
    const show = (i: number) => {
      cur = i;
      const st = steps[c.steps[i]];
      scene.update(st, c.truth, 'writeoff');
      cap.innerHTML = `<span class="ll-n">${i + 1}</span>${caption(c, i)}`;
      host.setAttribute('aria-label', `${c.badge}, period ${st.t}: ${st.end} units on the shelf, ${st.counted} units counted by the plan as on order.`);
    };
    segmented($('.ll-steps', card), v => show(+v));
    show(2);
  });
}
