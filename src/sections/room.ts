// The Decision Room. Decide → see the formula's answer → open the evidence → decide again → outcome.
// Each dilemma has its own illustrated scene (room-scenes.ts) and a five-card decision rail.
// Outcomes come only from the finite scenario catalogs (decision_room_catalog_exp1.csv and the
// One Phone Call trust grid). Choices are hypothetical, stay in this page and are never stored or sent;
// the record can be printed or saved as a local text file.
import ev from '../data/evidence.json';
import { $, $$, h, fmt, reduceMotion, observeLayout } from '../lib/dom';
import { scene, ICONS } from './room-scenes';

const E = ev as any;
const cat = E.catalog_exp1 as any[];
const CH: Record<string, string> = { keep: 'Keep counting it as coming', write: 'Write it off once more than 1 period overdue', ask: 'Ask the supplier (answer always true)', weight: 'Weight it by its chance of arriving' };
const row = (cohort: string, ratio: string, choice: string) => cat.find(c => c.cohort === cohort && c.ratio === ratio && c.choice === choice);
const trust = (b: number, t: number) => (E.exp2.trust as any[]).find(x => x.case === 'B' && x.q === 0.3 && x.ship === 'VSL-N1' && x.believed === b && x.true === t);
const be = (E.exp2.break_even as any[]).find(x => x.case === 'B' && x.q === 0.3 && x.ship === 'VSL-N1');
const beAll = (E.exp2.break_even as any[]).map(x => x.break_even as number);
const askN1 = (E.exp2.information as any[]).find(r => r.case === 'B' && r.q === 0.3 && r.what === 'ask VSL-N1');
const base = E.exp2.base['B|0.3'];
const ratioIdx: Record<string, number> = { '1:1': 0, '4:1': 1, '19:1': 2 };
// write-off minus keep, with its 95% interval: C1 = contrast B−A by cost ratio; C2 = the severe-delay contrast
const writeVsKeep = (w: string, r: string) => E.exp1.by_ratio[ratioIdx[r]][w === 'C1' ? 'B-A' : 'severe'];
const pctR = (v: number) => Math.round(v * 100) + '%';
const sg = (v: number) => fmt.signed(v, 3);
const C2label = (cat.find(c => c.cohort === 'C2').cohort_label as string);
const nPaths = (w: string) => fmt.int(cat.find(c => c.cohort === w).n);

interface Opt { v: string; label: string }
interface State { first?: string; second?: string; opened: Set<string>; p: Record<string, string>; why: string; goal?: string }
interface Card { id: string; title: string; icon: string; body: (st: State) => string; controls?: { key: string; label: string; opts: { v: string; label: string }[] }; rail: (st: State) => string }
interface Result { fill?: number; inv?: number; score?: number; value?: number; ci?: number; n: string; line: string }
interface Dilemma {
  id: 'late' | 'call' | 'goal'; title: string; deciding: string; situation: string; tag: string; options: Opt[]; goalAsk?: Opt[];
  model: string; modelChoice: string; modelVisual: () => string; modelWhy: string;
  cards: Card[]; instrument: (st: State, step: number) => string;
  result: (st: State, choice: string) => Result;
  outcome: (st: State) => string; lesson: (st: State) => string; source: string;
}

const ratioOpts = [{ v: '1:1', label: '1 : 1' }, { v: '4:1', label: '4 : 1' }, { v: '19:1', label: '19 : 1' }];
const hyp = (txt: string) => `<span class="illus-tag">Hypothetical</span> ${txt}`;
const simTag = `<span class="rm-simtag">Simulation result</span>`;
const youTags = (st: State, k: string) => `${st.first === k ? '<span class="tag-you">your first call</span>' : ''}${st.second === k ? '<span class="tag-you final">your final call</span>' : ''}`;
const plain = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// result rows as small bar charts: demand met, stock held, score (all from the catalog)
function resultRows(st: State, rows: { k: string; label: string; c: any }[], invMax: number) {
  return `<ul class="rm-res">${rows.map(({ k, label, c }) => `
    <li class="${st.second === k ? 'final' : ''}">
      <p class="rm-res-name">${label} ${youTags(st, k)}</p>
      <div class="rm-metric"><span>Demand met</span><i class="rbar"><b style="width:${(c.fill * 100).toFixed(1)}%"></b></i><em>${fmt.pct(c.fill)}</em></div>
      <div class="rm-metric"><span>Stock held</span><i class="rbar inv"><b style="width:${Math.min(100, c.avg_inv / invMax * 100).toFixed(1)}%"></b></i><em>${c.avg_inv.toFixed(2)} <small>periods</small></em></div>
      <div class="rm-metric score"><span>Score</span><em>${c.score.toFixed(3)}</em></div>
    </li>`).join('')}</ul>
    <details class="tv"><summary>Table view</summary><div class="tbl-wrap"><table class="data"><thead><tr><th scope="col">Choice</th><th scope="col" class="n">Score</th><th scope="col" class="n">Demand met</th><th scope="col" class="n">Stock (periods)</th></tr></thead><tbody>
    ${rows.map(({ k, label, c }) => `<tr class="${st.second === k ? 'mine2' : ''} ${st.first === k ? 'mine1' : ''}"><th scope="row">${label}${youTags(st, k)}</th><td class="n">${c.score.toFixed(3)}</td><td class="n">${fmt.pct(c.fill)}</td><td class="n">${c.avg_inv.toFixed(2)}</td></tr>`).join('')}
    </tbody></table></div></details>`;
}
const scoreNote = `<p class="rm-fine">Score: 1 is an idealised reference and 0 is the formula’s usual result. Demand met is the share of customer demand served. Stock is average stock, in periods of average demand.</p>`;

const D: Dilemma[] = [
  {
    id: 'late', title: 'Late, or lost?', tag: 'Illustrative teaching model',
    deciding: 'keep counting an overdue order, write it off and reorder, or ask first?',
    situation: 'An order of 200 units is two periods past its promised date, more than the one period the write-off rule allows. There has been no scan since it left the supplier. The system shows 20 on the shelf and 200 coming, against a target of 220.',
    options: [{ v: 'keep', label: 'Keep counting it as coming' }, { v: 'write', label: 'Write it off and reorder 200' }, { v: 'ask', label: 'Ask the supplier first' }],
    model: 'Order 0 units.', modelChoice: 'keep',
    modelVisual: () => `<div class="rm-sum" role="img" aria-label="20 on the shelf plus 200 counted as coming equals 220, the target, so the formula orders 0.">
      <span class="t known"><b>20</b>on the shelf</span><i>+</i><span class="t amber"><b>200</b>counted as coming</span><i>=</i><span class="t target"><b>220</b>meets the target</span><i>→</i><span class="t action"><b>0</b>to order</span></div>`,
    modelWhy: 'The formula counts the overdue order as certain to arrive. It cannot tell late from lost.',
    cards: [
      { id: 'sup', title: 'The supplier’s delivery record', icon: '⏱', controls: { key: 'world', label: 'Which record does this supplier have?', opts: [{ v: 'C1', label: 'Arrives within 3 periods, or never' }, { v: 'C2', label: 'Often 3 to 8 periods late, never lost' }] },
        body: st => st.p.world === 'C1' ? 'Orders take 1, 2 or 3 periods, or never arrive. An order more than one period overdue can only be lost. <b>The scene now shows the truck as likely lost.</b>' : '40% of orders take 5 to 10 periods against a promised 2. None is ever lost: overdue means late. <b>The scene now shows the truck as late but coming.</b>',
        rail: st => st.p.world === 'C1' ? 'Record: on time, or lost' : 'Record: late, never lost' },
      { id: 'cost', title: 'What a missed sale costs', icon: '⚖', controls: { key: 'ratio', label: 'Profit on a sale, compared with holding a unit for a period', opts: ratioOpts },
        body: st => { const n = +st.p.ratio.split(':')[0]; return `<div class="rm-scale" role="img" aria-label="A missed sale costs ${n} times as much as holding one unit for a period."><p><span>Missed sale</span><i class="rbar harm"><b style="width:${(n / 19 * 100).toFixed(1)}%"></b></i><em>${n}×</em></p><p><span>Holding a unit, 1 period</span><i class="rbar"><b style="width:${(1 / 19 * 100).toFixed(1)}%"></b></i><em>1×</em></p></div><p>A missed sale costs ${n} times as much as holding one unit for a period. These are the three tested cost settings.</p>`; },
        rail: st => `Missed sale = ${st.p.ratio.split(':')[0]}× holding cost` },
      { id: 'askc', title: 'Can you ask?', icon: '☎', body: () => 'In the simulation the supplier answers truthfully. Real answers can be wrong; see One Phone Call.', rail: () => 'Supplier answers truthfully (simulation)' },
    ],
    instrument: st => {
      const open = st.opened.has('sup'), w = st.p.world;
      const band = !open ? `<span class="band unknown" style="left:0;width:100%"></span>`
        : w === 'C1' ? `<span class="band known" style="left:10%;width:20%"></span><span class="band never" style="left:40%;width:60%"></span>`
        : `<span class="band amber" style="left:50%;width:50%"></span>`;
      const cap = !open ? '<i class="sw unknown"></i>Delivery record: open the evidence to see it'
        : w === 'C1' ? '<i class="sw known"></i>Arrives in 1 to 3 periods <i class="sw never"></i>or never (lost)'
        : '<i class="sw amber"></i>40% arrive in 5 to 10 periods; none is lost';
      return `<div class="rm-tl" role="img" aria-label="Delivery timeline in periods. Ordered at period 0, due at period 2, now period 4: two periods overdue. The write-off rule stops counting an order once it is more than one period overdue.${open ? (w === 'C1' ? ' This supplier delivers in 1 to 3 periods or never.' : ' This supplier delivers 40% of orders in 5 to 10 periods and loses none.') : ''}">
        <p class="rm-instr-h">Delivery timeline <small>periods since the order was placed</small></p>
        <div class="rm-tl-track">
          <span class="over" style="left:20%;width:20%"></span>
          <span class="rule" style="left:30%"></span>
          ${Array.from({ length: 11 }, (_, p) => `<span class="tick" style="left:${p * 10}%"><em>${p}</em></span>`).join('')}
          <span class="mk due" style="left:20%">Due</span><span class="mk now" style="left:40%">Now</span>
        </div>
        <div class="rm-tl-bands">${band}</div><p class="rm-tl-cap">${cap}</p>
        <p class="rm-fine"><b class="amber-t">Amber</b>: the order is 2 periods overdue. <b>Dashed line</b>: beyond it an order is more than 1 period overdue, and the write-off rule stops counting it. Written off means removed from the stock the plan counts, not destroyed.</p>
      </div>`;
    },
    result: (st, k) => { const c = row(st.p.world, st.p.ratio, CH[k]); return { fill: c.fill, inv: c.avg_inv, score: c.score, n: nPaths(st.p.world), line: `${fmt.pct(c.fill)} demand met · ${c.avg_inv.toFixed(2)} periods of stock · score ${c.score.toFixed(3)}` }; },
    outcome: st => {
      const w = st.p.world, r = st.p.ratio;
      const rows = (['keep', 'write', 'ask'] as const).map(k => ({ k, label: CH[k].replace(' (answer always true)', ' (truthful)'), c: row(w, r, CH[k]) }));
      const other = w === 'C1' ? 'C2' : 'C1';
      const b1 = row(w, r, CH.keep).best_on_score, b2 = row(other, r, CH.keep).best_on_score;
      const dd = writeVsKeep(w, r); const zero = dd.lo <= 0 && dd.hi >= 0;
      return `${resultRows(st, rows, 1.2)}
        <p class="room-best">Best on score here: <b>${b1}</b>. ${b1 !== b2 ? `With the other delivery record it would be <b>${b2}</b>.` : `With the other delivery record it is the same.`}</p>
        <p class="rm-unc">Writing off instead of keeping changed the score by <b>${sg(dd.diff)}</b> (95% interval ${sg(dd.lo)} to ${sg(dd.hi)})${zero ? ': <b>not distinguishable from zero</b>' : ''}.</p>
        <p class="room-src">${nPaths(w)} simulated demand paths, ${w === 'C1' ? 'unreliable delivery (C1)' : 'severe delay (C2)'}, cost ratio ${r}. <span class="ev conf">Confirmatory synthetic</span> Source: decision_room_catalog_exp1.csv.</p>${scoreNote}`;
    },
    lesson: () => 'What would change the answer: the supplier’s delivery record, and what a missed sale costs. Not a smarter formula. In a real business the write-off is also a decision someone has to own.',
    source: 'decision_room_catalog_exp1.csv',
  },
  {
    id: 'call', title: 'Is the answer worth acting on?', tag: 'Illustrative scene, not a map',
    deciding: 'call ship line N1 and act on its answer, or plan without asking?',
    situation: 'Five containers are at sea during a disruption. Diverting some to Khor Fakkan avoids a long wait, but ship lines refuse about 30% of diversions. You can call ship line N1 before you plan. You think its desk is right about 90% of the time.',
    options: [{ v: 'none', label: 'Plan without asking' }, { v: 'ask', label: 'Ask N1 and act on its answer' }],
    model: 'Plan without asking.', modelChoice: 'none',
    modelVisual: () => `<div class="rm-big"><span>Modelled expected cost, no call</span><b>${fmt.aed(base)}</b><small>Case B, 30% refusal <span class="ev conf">Confirmatory in a limited sense</span></small></div>`,
    modelWhy: 'The planning model hedges against refusals it cannot see: it spreads the containers between waiting and diverting.',
    cards: [
      { id: 'perfect', title: 'If N1’s answer were always right', icon: '✓', body: () => `<div class="rm-val pos"><b>${fmt.aedSigned(askN1.value).replace(/[\d,]+/, m => `<span data-check="E2-02">${m}</span>`)}</b><small>95% interval ${fmt.int(askN1.value - askN1.ci)} to ${fmt.int(askN1.value + askN1.ci)} (simulation noise)</small></div><p>A true answer lowers expected cost by this much. That is the most this question can be worth here, before the cost and delay of asking.</p>`, rail: () => `A true answer is worth ${fmt.aed(askN1.value)}` },
      { id: 'real', title: 'How reliable is N1 really?', icon: '%', controls: { key: 'truth', label: 'N1’s true reliability (tested values)', opts: [1, 0.9, 0.8, 0.75, 0.7, 0.6, 0.5].map(v => ({ v: String(v), label: Math.round(v * 100) + '%' })) },
        body: st => { const c = trust(0.9, +st.p.truth); const v = fmt.aedSigned(c.value); return `<div class="rm-val ${c.value < 0 ? 'neg' : 'pos'}"><b>${+st.p.truth === 0.6 ? v.replace(/[\d,]+/, m => `<span data-check="E2-03">${m}</span>`) : v}</b><small>± ${fmt.int(c.ci)} (95%, simulation noise)</small></div><p>If you act as if N1 were 90% reliable and it is really ${pctR(+st.p.truth)}, asking ${c.value < 0 ? 'costs' : 'is worth'} this much on average, compared with not calling.</p>`; },
        rail: st => `N1 is really ${pctR(+st.p.truth)} right` },
      { id: 'be', title: 'Where trust stops paying', icon: '⇤', body: () => {
        const lo = Math.min(...beAll), hi = Math.max(...beAll), x = (v: number) => ((v - 0.5) / 0.5 * 100).toFixed(1);
        return `<div class="rm-strip" role="img" aria-label="Break-even reliability across 18 tested settings, from ${pctR(lo)} to ${pctR(hi)}. This setting: about ${pctR(be.break_even)}.">
          <i class="axis"></i>${beAll.map(v => `<i class="dot ${v === be.break_even ? 'this' : ''}" style="left:${x(v)}%"></i>`).join('')}
          <em style="left:0">50%</em><em style="left:100%">100%</em><b style="left:${x(be.break_even)}%">this setting ≈ ${pctR(be.break_even)}</b></div>
          <p>Here a believed answer stops paying below about ${pctR(be.break_even)} true reliability. Across the 18 tested settings that point ranged from <span data-check="E2-04">${pctR(lo)} to ${pctR(hi)}</span>: there is no universal threshold.</p>`; },
        rail: () => `Acted on as certain, it loses money below ≈ ${pctR(be.break_even)} here` },
    ],
    instrument: st => {
      const asked = (st.second ?? st.first) === 'ask', known = st.opened.has('real'), t = +st.p.truth;
      return `<div class="rm-conf ${asked ? 'on' : 'off'}" role="img" aria-label="Carrier confirmation card. ${asked ? `You call N1 and act on its answer as if it were 90% reliable.${known ? ` It is really ${pctR(t)} reliable.` : ' Its true reliability is not opened yet.'}` : 'No call made: the plan hedges against refusals it cannot see.'}">
        <p class="rm-instr-h"><span class="ph" aria-hidden="true">☎</span> Carrier confirmation: ship line N1 <small>${asked ? 'you call before planning' : 'not called'}</small></p>
        <p class="rm-conf-a">${asked ? 'N1’s desk tells you whether it will accept a diversion to Khor Fakkan. You plan around that answer.' : 'Without a call, refusals stay hidden. The plan hedges.'}</p>
        <div class="rm-rel"><span>You act as if it is right</span><i class="rbar believed"><b style="width:90%"></b></i><em>90%</em></div>
        <div class="rm-rel"><span>It is really right</span><i class="rbar ${known ? 'true' : 'unk'}"><b style="width:${known ? t * 100 : 100}%"></b></i><em>${known ? pctR(t) : '?'}</em></div>
        <p class="rm-gap">${known ? (t < 0.9 ? `Belief is ${Math.round((0.9 - t) * 100)} points above reality` : t > 0.9 ? 'Reality is better than you believe' : 'Belief matches reality') : 'Open “How reliable is N1 really?” to see'}</p>
      </div>`;
    },
    result: (st, k) => { if (k !== 'ask') return { value: 0, n: `${E.exp2.batches} × 2,000`, line: `expected cost ${fmt.aed(base)} (no call)` }; const c = trust(0.9, +st.p.truth); return { value: c.value, ci: c.ci, n: `${E.exp2.batches} × 2,000`, line: `${fmt.aedSigned(c.value)} vs not asking (± ${fmt.int(c.ci)})` }; },
    outcome: st => {
      const t = +st.p.truth, c = trust(0.9, t);
      const all = (E.exp2.trust as any[]).filter(x => x.case === 'B' && x.q === 0.3 && x.ship === 'VSL-N1' && x.believed === 0.9).map(x => Math.abs(x.value) + x.ci);
      const M = Math.max(...all) * 1.08, X = (v: number) => 50 + v / M * 50;
      const bar = (v: number, ci: number) => `<i class="dv"><i class="zero"></i>${v ? `<b class="${v < 0 ? 'neg' : 'pos'}" style="left:${Math.min(X(0), X(v)).toFixed(2)}%;width:${Math.abs(X(v) - X(0)).toFixed(2)}%"></b><i class="ci" style="left:${X(v - ci).toFixed(2)}%;width:${(X(v + ci) - X(v - ci)).toFixed(2)}%"></i>` : ''}</i>`;
      const rows = [
        { k: 'none', label: 'Plan without asking', v: 0, ci: 0, cost: fmt.aed(base), derived: false },
        { k: 'ask', label: `Ask N1, believe it 90% right (really ${pctR(t)})`, v: c.value, ci: c.ci, cost: fmt.aed(base - c.value), derived: true },
      ];
      return `<ul class="rm-res call">${rows.map(r => `<li class="${st.second === r.k ? 'final' : ''}"><p class="rm-res-name">${r.label} ${youTags(st, r.k)}</p>
          <div class="rm-metric"><span>Saving vs not asking</span>${bar(r.v, r.ci)}<em>${r.k === 'none' ? 'AED 0' : fmt.aedSigned(r.v)}${r.ci ? ` <small>± ${fmt.int(r.ci)}</small>` : ''}</em></div>
          <div class="rm-metric score"><span>Modelled expected cost${r.derived ? ' <small>(derived: no-call cost minus saving)</small>' : ''}</span><em>${r.cost}</em></div></li>`).join('')}</ul>
        <p class="rm-fine">Bars: saving compared with not asking; right of the centre line saves money, left costs money. Whisker: 95% interval (simulation noise).</p>
        <p class="room-best">With N1 really ${pctR(t)} reliable, ${c.value > 0 ? '<b>asking pays</b>, before the cost of the call' : '<b>asking and believing costs more</b> than not asking'}.</p>
        <p class="room-src">Case B, 30% refusal, ${E.exp2.batches} × 2,000 modelled draws; <span class="ev conf">Confirmatory in a limited sense</span>. Cost of the call and delay not included. Source: exp2_rows.csv (trust grid).</p>`;
    },
    lesson: () => 'What would change the answer: how reliable the source really is, not how reliable it feels.',
    source: 'exp2_rows.csv (trust grid)',
  },
  {
    id: 'goal', title: 'Service, or stock?', tag: 'Illustrative scene',
    deciding: 'late orders keep arriving: keep counting them, write them off, or weight them?',
    situation: 'Your supplier often delivers late but rarely loses an order: 40% of orders arrive 3 to 8 periods overdue. A missed sale costs four times as much as holding a unit for a period.',
    goalAsk: [{ v: 'fill', label: 'Meet the most demand' }, { v: 'stock', label: 'Hold the least stock' }, { v: 'score', label: 'Best overall score' }],
    options: [{ v: 'keep', label: 'Keep counting late orders' }, { v: 'write', label: 'Write off once more than 1 period overdue' }, { v: 'weight', label: 'Weight each order by its chance of arriving' }],
    model: 'Keep counting late orders.', modelChoice: 'keep',
    modelVisual: () => `<div class="rm-sum" role="img" aria-label="The formula counts every open order, including late ones, as coming."><span class="t known"><b>Shelf</b>physical stock</span><i>+</i><span class="t amber"><b>Every open order</b>counted as coming, late or not</span></div>`,
    modelWhy: 'The standard formula counts every open order. Here that is mostly right: late orders do arrive.',
    cards: [
      { id: 'rec', title: 'The supplier’s record', icon: '⏱', body: () => `Actual delivery ${C2label.replace(/^C2 severe delay: actual /, '').replace(/; promised 2; .*/, '')}. Promised in 2 periods. Late, not lost.`, rail: () => 'Late, never lost' },
      { id: 'res', title: 'What each choice did in the simulation', icon: '▤', body: () => 'Once you decide again you will see demand met, stock held and score for all three choices, starting with your final call.', rail: () => 'Three measures to compare' },
      { id: 'unc', title: 'How sure are we?', icon: '±', body: () => { const dd = E.exp1.by_ratio[1].severe; const X = (v: number) => 50 + v / 0.03 * 50;
        return `<div class="rm-ci" role="img" aria-label="Score change from writing off instead of keeping: ${sg(dd.diff)}, interval ${sg(dd.lo)} to ${sg(dd.hi)}, which includes zero."><i class="axis"></i><i class="zero" style="left:50%"></i><i class="ci" style="left:${X(dd.lo).toFixed(1)}%;width:${(X(dd.hi) - X(dd.lo)).toFixed(1)}%"></i><i class="pt" style="left:${X(dd.diff).toFixed(1)}%"></i><em style="left:50%">0</em><em style="left:${X(dd.hi).toFixed(1)}%" class="r">${sg(dd.hi)}</em></div>
        <p>At this cost setting, writing off instead of keeping changed the score by ${sg(dd.diff)}, with an interval from ${sg(dd.lo)} to ${sg(dd.hi)}: not distinguishable from zero.</p>`; },
        rail: () => 'Score gap within the noise' },
    ],
    instrument: (st, step) => {
      const fin = step >= 4 && st.second ? row('C2', '4:1', CH[st.second]) : null;
      const g = st.goal;
      return `<div class="rm-gauges" role="img" aria-label="${fin ? `Simulation result for your final call: ${fmt.pct(fin.fill)} of demand met and ${fin.avg_inv.toFixed(2)} periods of average demand held in stock.` : 'Demand met and stock held: shown once you make your final call.'}${g ? ` Your goal: ${g === 'fill' ? 'meet the most demand' : g === 'stock' ? 'hold the least stock' : 'best overall score'}.` : ''}">
        <div class="g ${g === 'fill' || g === 'score' ? 'goal' : ''}"><p><span>Service: demand met</span>${g === 'fill' || g === 'score' ? '<small>your goal</small>' : ''}</p><i class="rbar"><b style="width:${fin ? fin.fill * 100 : 0}%"></b></i><em>${fin ? fmt.pct(fin.fill) : '?'}</em></div>
        <div class="g ${g === 'stock' || g === 'score' ? 'goal' : ''}"><p><span>Stock held, periods of demand</span>${g === 'stock' || g === 'score' ? '<small>your goal</small>' : ''}</p><i class="rbar inv"><b style="width:${fin ? fin.avg_inv / 1.2 * 100 : 0}%"></b></i><em>${fin ? fin.avg_inv.toFixed(2) : '?'}</em></div>
        <p class="rm-fine">${fin ? `${simTag} for your final call: ${nPaths('C2')} demand paths at 4 : 1.` : 'Filled in from the simulation once you make your final call.'}</p>
      </div>`;
    },
    result: (_st, k) => { const c = row('C2', '4:1', CH[k]); return { fill: c.fill, inv: c.avg_inv, score: c.score, n: nPaths('C2'), line: `${fmt.pct(c.fill)} demand met · ${c.avg_inv.toFixed(2)} periods of stock · score ${c.score.toFixed(3)}` }; },
    outcome: st => {
      const rows = (['keep', 'write', 'weight'] as const).map(k => ({ k, label: CH[k], c: row('C2', '4:1', CH[k]) }));
      const best: Record<string, typeof rows[0]> = { fill: rows.reduce((a, b) => b.c.fill > a.c.fill ? b : a), stock: rows.reduce((a, b) => b.c.avg_inv < a.c.avg_inv ? b : a), score: rows.reduce((a, b) => b.c.score > a.c.score ? b : a) };
      const fit = st.goal ? best[st.goal].label : '';
      return `${resultRows(st, rows, 1.2)}
        <p class="room-best">For your goal (${st.goal === 'fill' ? 'meet the most demand' : st.goal === 'stock' ? 'hold the least stock' : 'best overall score'}), the best fit is <b>${fit}</b>.${st.goal === 'score' ? ' The three scores are close; the differences are within the noise.' : ''}</p>
        <p class="room-src">${nPaths('C2')} simulated demand paths at 4 : 1, severe delay (C2). <span class="ev conf">Confirmatory synthetic</span>, descriptive. Source: decision_room_catalog_exp1.csv.</p>${scoreNote}`;
    },
    lesson: () => { const k = row('C2', '4:1', CH.keep), w = row('C2', '4:1', CH.write); return `What would change the answer: the objective. Writing off meets more demand with about ${Math.round(w.avg_inv / k.avg_inv)} times the stock; neither is wrong until you say what you are optimising.`; },
    source: 'decision_room_catalog_exp1.csv (C2, 4:1)',
  },
];

const STEPS = ['Your first call', 'The formula says', 'New information', 'Your revised call', 'Outcome'];

export function initRoom() {
  const root = $('#roomApp'); if (!root) return;
  let d = D[0], step = 0, reached = 0, compact = false;
  const fresh = (): State => ({ opened: new Set(), p: { world: 'C1', ratio: '4:1', truth: '0.6' }, why: '' });
  let st = fresh();
  let prevKeys = new Set<string>();

  root.innerHTML = `
    <div class="rm-tabs" role="tablist" aria-label="Choose a dilemma">${D.map((x, i) => `<button type="button" role="tab" id="rmTab-${x.id}" aria-controls="rmPanel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-d="${x.id}"><span class="ic">${ICONS[x.id]}</span><span class="tx"><small>Dilemma ${i + 1}</small><b>${x.title}</b></span></button>`).join('')}</div>
    <div class="rm-panelwrap" id="rmPanel" role="tabpanel" aria-labelledby="rmTab-late">
      <div class="rm-grid">
        <figure class="rm-scene" id="rmScene">
          <div class="rm-scene-top"><span class="illus-tag" id="rmTag"></span><p id="rmDeciding"></p></div>
          <div class="rm-svgbox" id="rmSvg"></div>
          <div class="rm-chip" id="rmChip" hidden></div>
          <ol class="rm-key" id="rmKey" aria-label="Scene labels"></ol>
          <div class="rm-instr" id="rmInstr"></div>
        </figure>
        <div class="rm-stage room-stage" id="roomStage"></div>
      </div>
      <section class="rm-rail" aria-labelledby="rmRailH">
        <h3 id="rmRailH" class="rm-rail-h">Your decision, step by step <small>Your choices are hypothetical. Outcomes are simulation results.</small></h3>
        <ol class="rm-cards" id="rmRail"></ol>
      </section>
    </div>
    <p class="room-note">Your choices stay in this page. Nothing is stored or sent, and nothing here is research data. There is no score for you: the room shows what the evidence changes, not how well you did.</p>
    <p class="sr" aria-live="polite" id="rmLive"></p>`;

  const stage = $('#roomStage', root), live = $('#rmLive', root);
  const tabs = $$<HTMLButtonElement>('.rm-tabs [role=tab]', root);
  const say = (m: string) => { live.textContent = ''; requestAnimationFrame(() => { live.textContent = m; }); };
  const lab = (v?: string) => d.options.find(o => o.v === v)?.label ?? '';
  const choiceNow = () => (step >= 3 && st.second ? st.second : st.first);

  // ----- tabs (arrow keys move between dilemmas) -----
  const pick = (b: HTMLButtonElement, focus = false) => {
    tabs.forEach(x => { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; });
    $('#rmPanel', root).setAttribute('aria-labelledby', b.id);
    d = D.find(x => x.id === b.dataset.d)!; if (focus) b.focus(); reset(); say(`${d.title} Step 1 of 5: ${STEPS[0]}.`);
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => pick(b));
    b.addEventListener('keydown', e => {
      const k = e.key; let j = -1;
      if (k === 'ArrowRight' || k === 'ArrowDown') j = (i + 1) % tabs.length; else if (k === 'ArrowLeft' || k === 'ArrowUp') j = (i + tabs.length - 1) % tabs.length; else if (k === 'Home') j = 0; else if (k === 'End') j = tabs.length - 1;
      if (j < 0) return; e.preventDefault(); pick(tabs[j], true);
    });
  });

  function reset() { step = 0; reached = 0; st = fresh(); prevKeys = new Set(); draw(); }

  // ----- the scene, its labels, instrument and result chip -----
  function drawScene() {
    const box = $('#rmSvg', root);
    compact = box.clientWidth > 0 && box.clientWidth < 560;
    const res = step >= 4 && st.second ? d.result(st, st.second) : undefined;
    const out = scene({ id: d.id, step, choice: choiceNow(), goal: st.goal, p: st.p, opened: st.opened, compact, result: res ? { fill: res.fill, inv: res.inv, value: res.value } : undefined });
    box.innerHTML = out.svg;
    // animate only what changed since the last frame
    const keys = new Set<string>();
    $$<SVGGElement>('[data-k]', box).forEach(g => { const k = g.dataset.k!; keys.add(k); if (prevKeys.size && !prevKeys.has(k) && !reduceMotion()) g.classList.add('rm-enter'); });
    prevKeys = keys;
    $('#rmTag', root).textContent = d.tag;
    $('#rmDeciding', root).innerHTML = `<b>You decide:</b> ${d.deciding}`;
    $('#rmKey', root).innerHTML = compact
      ? out.key.map(k => `<li class="t-${k.tone}"><span class="n" aria-hidden="true">${k.n}</span>${k.text}</li>`).join('')
      : out.legend.map(l => `<li><span class="g g-${l.g}" aria-hidden="true"></span>${l.text}</li>`).join('');
    $('#rmKey', root).setAttribute('aria-label', compact ? 'Scene labels' : 'Legend');
    $('#rmKey', root).classList.toggle('numbered', compact);
    $('#rmInstr', root).innerHTML = d.instrument(st, step);
    const chip = $('#rmChip', root);
    if (res) { chip.hidden = false; chip.innerHTML = `${simTag}<span>Your final call: <b>${lab(st.second)}</b></span><span class="ln">${res.line}</span><small>${res.n}${d.id === 'call' ? ' modelled draws' : ' simulated demand paths'}</small>`; }
    else { chip.hidden = true; chip.innerHTML = ''; }
  }

  // ----- the five-card rail -----
  function drawRail() {
    const ev = d.cards.filter(c => st.opened.has(c.id));
    const r = reached >= 4 && st.second ? d.result(st, st.second) : undefined;
    const content = [
      st.first ? `${hyp('')}<b>${lab(st.first)}</b>${st.goal ? `<small>Goal: ${d.goalAsk!.find(g => g.v === st.goal)!.label}</small>` : ''}` : '',
      reached >= 1 ? `<b>${d.model.replace(/\.$/, '')}</b><small>${st.first === d.modelChoice ? 'Agrees with your first call' : 'Differs from your first call'}</small>` : '',
      reached >= 2 && ev.length ? `<ul>${ev.map(c => `<li>${c.rail(st)}</li>`).join('')}</ul>` : '',
      st.second && reached >= 3 ? `${hyp('')}<b>${lab(st.second)}</b><small>${st.second === st.first ? 'You kept your call' : 'You changed your call'}</small>` : '',
      r ? `${simTag}<b>${r.line}</b><small>${r.n}${d.id === 'call' ? ' modelled draws' : ' simulated demand paths'}</small>` : '',
    ];
    $('#rmRail', root).innerHTML = STEPS.map((s, i) => {
      const can = i <= reached && i !== step;
      const inner = `<span class="no" aria-hidden="true">${i + 1}</span><span class="lb">${s}</span><span class="ct">${content[i] || (i === step ? '<em>In progress</em>' : '<em>Not yet</em>')}</span>`;
      const cls = `${content[i] ? 'filled' : ''} ${i === step ? 'now' : ''} ${i > reached ? 'future' : ''}`;
      return `<li class="${cls}" ${i === step ? 'aria-current="step"' : ''}>${can ? `<button type="button" data-step="${i}" aria-label="Go back to step ${i + 1}, ${s}: ${plain(content[i] || '')}">${inner}</button>` : `<div>${inner}</div>`}</li>`;
    }).join('');
    $$<HTMLButtonElement>('#rmRail button', root).forEach(b => b.addEventListener('click', () => go(+b.dataset.step!)));
  }

  // ----- the step panel -----
  const choiceBtns = (key: 'first' | 'second') => `<div class="room-opts rm-opts" role="group" aria-label="${key === 'first' ? 'Your first call' : 'Your revised call'}">${d.options.map(o => `<button type="button" class="room-opt" data-v="${o.v}" aria-pressed="${st[key] === o.v}"><span class="rd" aria-hidden="true"></span><span class="ol">${o.label}${key === 'second' && st.first === o.v ? '<small>your first call</small>' : ''}${key === 'second' && d.modelChoice === o.v ? '<small class="m">the formula’s answer</small>' : ''}</span></button>`).join('')}</div>`;
  const head = (sub: string) => `<p class="rm-stepno">Step ${step + 1} of 5</p><h3 class="room-title" tabindex="-1">${STEPS[step]}</h3><p class="rm-sub">${sub}</p>`;
  function drawPanel() {
    let html = '';
    if (step === 0) {
      html += head(d.situation);
      if (d.goalAsk) html += `<p class="room-ask">First, what are you trying to achieve?</p><div class="room-opts rm-opts goal" role="group" aria-label="Your goal">${d.goalAsk.map(o => `<button type="button" class="room-goal" data-v="${o.v}" aria-pressed="${st.goal === o.v}"><span class="rd" aria-hidden="true"></span><span class="ol">${o.label}</span></button>`).join('')}</div>`;
      html += `<p class="room-ask">What do you do?</p>${choiceBtns('first')}`;
      const ok = st.first && (!d.goalAsk || st.goal);
      html += `<div class="room-nav"><button type="button" class="btn primary" id="rNext" ${ok ? '' : 'disabled aria-describedby="rmHint"'}>Lock in and see the formula’s answer</button>${ok ? '' : `<span class="rm-hint" id="rmHint">${d.goalAsk && !st.goal ? 'Choose a goal and a call first.' : 'Choose a call first.'}</span>`}</div>`;
    } else if (step === 1) {
      html += head('The standard order-up-to formula looks at the same screen you did.');
      html += `<div class="room-model rm-model"><span>What the formula recommends</span><b>${d.model}</b>${d.modelVisual()}<p>${d.modelWhy}</p></div>
        <p class="room-yours">${hyp(`you chose <b>${lab(st.first)}</b>.`)} ${st.first === d.modelChoice ? 'The formula agrees.' : 'The formula disagrees.'}</p>
        <div class="room-nav"><button type="button" class="btn ghost" id="rBack">Back</button><button type="button" class="btn primary" id="rNext">Open the evidence it ignored</button></div>`;
    } else if (step === 2) {
      html += head('Open what you would check before deciding again. The scene updates as you go.');
      html += `<div class="room-cards rm-ecards">${d.cards.map(c => {
        const open = st.opened.has(c.id);
        return `<div class="room-card rm-ecard ${open ? 'open' : ''}"><button type="button" class="rc-h" data-c="${c.id}" aria-expanded="${open}"><span class="ei" aria-hidden="true">${c.icon}</span><span class="et">${c.title}</span><span class="es">${open ? 'Opened' : 'Open'}</span></button>
          ${open ? `<div class="rc-b">${c.controls ? `<p class="rc-l">${c.controls.label}</p><div class="seg rc-seg" role="group" aria-label="${c.controls.label}" data-key="${c.controls.key}">${c.controls.opts.map(o => `<button type="button" data-v="${o.v}" aria-pressed="${st.p[c.controls!.key] === o.v}">${o.label}</button>`).join('')}</div>` : ''}<div class="rc-t">${c.body(st)}</div></div>` : ''}</div>`;
      }).join('')}</div>
        <div class="room-nav"><button type="button" class="btn ghost" id="rBack">Back</button><button type="button" class="btn primary" id="rNext" ${st.opened.size ? '' : 'disabled aria-describedby="rmHint"'}>Decide again</button>${st.opened.size ? '' : '<span class="rm-hint" id="rmHint">Open at least one card.</span>'}</div>`;
    } else if (step === 3) {
      html += head('Knowing what you now know, what do you do?');
      html += `${choiceBtns('second')}
        <label class="room-why">Why? (optional, stays on this page)<textarea id="rWhy" rows="2" maxlength="400">${st.why.replace(/</g, '&lt;')}</textarea></label>
        <div class="room-nav"><button type="button" class="btn ghost" id="rBack">Back</button><button type="button" class="btn primary" id="rNext" ${st.second ? '' : 'disabled aria-describedby="rmHint"'}>See the outcome</button>${st.second ? '' : '<span class="rm-hint" id="rmHint">Choose a call first.</span>'}</div>`;
    } else {
      const changed = st.first !== st.second;
      html += head(changed ? hyp(`you changed your call from <b>${lab(st.first)}</b> to <b>${lab(st.second)}</b>.`) : hyp(`you kept your call: <b>${lab(st.second)}</b>.`));
      html += `<div class="surface-light rm-out"><p class="rm-out-h">${simTag}<span>What the simulation shows for the evidence you set, for every choice</span></p>${d.outcome(st)}</div>
        <p class="pull room-lesson">${d.lesson(st)}</p>
        <div class="room-nav"><button type="button" class="btn ghost" id="rRestart">Try again</button><button type="button" class="btn ghost" id="rSave">Save the record (local file)</button><button type="button" class="btn ghost" id="rPrint">Print</button></div>`;
    }
    stage.innerHTML = html;
    wire();
  }

  function draw() { drawPanel(); drawScene(); drawRail(); }
  function go(n: number) { step = n; reached = Math.max(reached, n); draw(); stage.querySelector<HTMLElement>('.room-title')?.focus(); say(`Step ${n + 1} of 5: ${STEPS[n]}.`); }
  const focusSel = (sel: string) => stage.querySelector<HTMLElement>(sel)?.focus();

  function wire() {
    $$<HTMLButtonElement>('.room-opt', stage).forEach(b => b.addEventListener('click', () => {
      if (step === 0) st.first = b.dataset.v; else st.second = b.dataset.v;
      draw(); focusSel(`.room-opt[data-v="${b.dataset.v}"]`);
      say(`${step === 0 ? 'First call' : 'Revised call'}: ${lab(b.dataset.v)}. The scene shows this choice.`);
    }));
    $$<HTMLButtonElement>('.room-goal', stage).forEach(b => b.addEventListener('click', () => {
      st.goal = b.dataset.v; draw(); focusSel(`.room-goal[data-v="${b.dataset.v}"]`); say(`Goal: ${d.goalAsk!.find(g => g.v === st.goal)!.label}.`);
    }));
    $$<HTMLButtonElement>('.rc-h', stage).forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.c!; const open = !st.opened.has(id); if (open) st.opened.add(id); else st.opened.delete(id);
      draw(); focusSel(`.rc-h[data-c="${id}"]`);
      const c = d.cards.find(x => x.id === id)!; say(`${c.title}: ${open ? 'opened. ' + plain(c.body(st)) : 'closed.'}`);
    }));
    $$<HTMLElement>('.rc-seg', stage).forEach(g => {
      const btns = $$<HTMLButtonElement>('button', g);
      const set = (b: HTMLButtonElement) => {
        st.p[g.dataset.key!] = b.dataset.v!; draw(); focusSel(`.rc-seg[data-key="${g.dataset.key}"] button[data-v="${b.dataset.v}"]`);
        const c = d.cards.find(x => x.controls?.key === g.dataset.key)!; say(plain(c.body(st)));
      };
      btns.forEach((b, i) => {
        b.addEventListener('click', () => set(b));
        b.addEventListener('keydown', e => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); set(btns[(i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length]); });
      });
    });
    const why = $<HTMLTextAreaElement>('#rWhy', stage); if (why) why.addEventListener('input', () => { st.why = why.value; });
    $('#rNext', stage)?.addEventListener('click', () => go(step + 1));
    $('#rBack', stage)?.addEventListener('click', () => go(step - 1));
    $('#rRestart', stage)?.addEventListener('click', () => { reset(); stage.querySelector<HTMLElement>('.room-title')?.focus(); say(`${d.title} restarted. Step 1 of 5.`); });
    $('#rPrint', stage)?.addEventListener('click', () => window.print());
    $('#rSave', stage)?.addEventListener('click', save);
  }

  function save() {
    const opened = d.cards.filter(c => st.opened.has(c.id)).map(c => `- ${c.title}: ${plain(c.body(st))}`).join('\n');
    const r = st.second ? d.result(st, st.second) : undefined;
    const txt = `THE DECISION GAP · Decision record (made on this page, hypothetical, not research data)
Dilemma: ${d.title}
Situation: ${d.situation}
${st.goal ? `Goal: ${d.goalAsk!.find(g => g.v === st.goal)!.label}\n` : ''}First decision (hypothetical): ${lab(st.first)}
Formula's recommendation: ${d.model} ${d.modelWhy}
Evidence opened:
${opened || '- none'}
Final decision (hypothetical): ${lab(st.second)}
Reason: ${st.why || '(not given)'}
Simulation result for the final decision: ${r ? r.line : '-'}
What would change the answer: ${d.lesson(st)}
Outcome source: ${d.source} (simulated)
`;
    const a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/plain' })), download: `decision-record-${d.id}.txt` });
    document.body.appendChild(a); a.click(); a.remove();
  }

  // re-draw the scene when it crosses the compact width (labels become numbered pins)
  observeLayout($('#rmSvg', root), () => { const w = $('#rmSvg', root).clientWidth; if (w && (w < 560) !== compact) drawScene(); });
  draw();
}
