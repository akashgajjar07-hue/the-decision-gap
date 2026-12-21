// Experiment 1: The Order That Never Came. Results lead, five-policy scores, score changes
// and the cost-setting comparison. Every number is read from the evidence file at runtime.
import ev from '../data/evidence.json';
import { $, h, fmt, segmented, table, reduceMotion } from '../lib/dom';
import { L, scoreBars, diffBars, pictogram, verdictOf, type Verdict, type ScoreRow, type DiffRow } from '../lib/results-charts';

const E = ev as any;
const floorTo = (v: number, s: number) => +(Math.floor(v / s - 1e-9) * s).toFixed(10);
const ceilTo = (v: number, s: number) => +(Math.ceil(v / s + 1e-9) * s).toFixed(10);
const dec = (step: number) => Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
const tickSigned = (step: number) => (v: number) => (Math.abs(v) < 1e-9 ? '0' : fmt.signed(v, dec(step)));
const VERDICT_WORD: Record<Verdict, string> = { helps: 'Helps', harms: 'Harms', unclear: 'Unclear' };
const VERDICT_ICON: Record<Verdict, string> = { helps: '✓', harms: '✕', unclear: '?' };
const badge = (v: Verdict) => `<span class="verdict v-${v}"><i aria-hidden="true">${VERDICT_ICON[v]}</i><span>${VERDICT_WORD[v]}${v === 'unclear' ? ' <small>interval crosses zero</small>' : ''}</span></span>`;

const NAME: Record<string, [string, string]> = {
  A: ['Keep counting it as coming', 'The standard formula: every open order counts as stock on its way'],
  B: ['Overdue rule', 'Write the order off once it is more than one period overdue'],
  C: ['Ask the supplier, answer always true', 'On top of the overdue rule'],
  J: ['Believe a supplier who is right 90% of the time', 'Act on each answer as if certain'],
  K: ['Believe a supplier who is right 70% of the time', 'Act on each answer as if certain'],
};

export function initExp1Charts() {
  const c1 = E.exp1.c1, pol = c1.policies as any[];
  const P = (id: string) => pol.find(p => p.id === id);
  const problems = fmt.int(c1.problems), paths = fmt.int(c1.paths), ratios = (E.exp1.by_ratio as any[]).length;

  // ---------------- lead: the business result ----------------
  {
    const a = P('A'), b = P('B');
    const pp = ((b.fill - a.fill) * 100).toFixed(1); // derived: difference of the two shares
    const host = $('#resultsLead');
    const animate = !reduceMotion();
    host.classList.add('surface-light');
    host.innerHTML = `
      <div class="rl-top">
        <p class="eyebrow-ink">The business result · ${problems} simulated problems with unreliable delivery</p>
        <h3 class="rl-head">Only <b>${fmt.pct(a.fill, 1)}</b> of customer demand was served. After one change in how an overdue order is read: <b>${fmt.pct(b.fill, 1)}</b>.</h3>
      </div>
      <div class="rl-grid">
        <figure class="rl-pane rl-a">
          <figcaption><b>Keep counting it as coming</b><small>The standard formula counts every open order as stock on its way</small></figcaption>
          <p class="rl-num"><span class="big">${fmt.pct(a.fill, 1)}</span><span>of demand served</span></p>
          <div class="rl-pic" id="rlPicA"></div>
          <p class="rl-cap">About ${Math.round(a.fill * 100)} in every 100 units customers asked for</p>
        </figure>
        <div class="rl-delta">
          <span class="rl-arrow" aria-hidden="true"></span>
          <p><span class="big">+${pp}</span><span>percentage points</span></p>
          <small>Derived: ${fmt.pct(b.fill, 1)} − ${fmt.pct(a.fill, 1)}. A gain in the share of demand served, not a ${pp}% rise and not a profit figure.</small>
        </div>
        <figure class="rl-pane rl-b">
          <figcaption><b>Overdue rule</b><small>Write the order off once it is more than one period overdue</small></figcaption>
          <p class="rl-num"><span class="big">${fmt.pct(b.fill, 1)}</span><span>of demand served</span></p>
          <div class="rl-pic" id="rlPicB"></div>
          <p class="rl-cap">About ${Math.round(b.fill * 100)} in every 100 units customers asked for</p>
        </figure>
      </div>
      <p class="rl-legend" aria-hidden="true"><span><i class="k-on"></i>Served from the shelf</span><span><i class="k-off"></i>Missed: the shelf was empty</span><span class="rl-unit">Each figure = 1% of customer demand</span></p>
      <div class="rl-why">
        <p><b>Why it worked.</b> The cut-off, more than one period overdue, matched what was known about this simulated supplier: a late order is never more than one period late. So here the rule can never write off an order that later arrives; it only stops the plan waiting for stock that will never come.</p>
        <p><b>“Written off”</b> means the order is no longer counted in the stock the plan relies on. Nothing is destroyed and nothing is written off in the accounts.</p>
      </div>
      <p class="rl-src">Mean share of demand met per problem, averaged over ${problems} simulated problems (${paths} demand paths × ${ratios} cost settings). Synthetic data, no real company. Source: exp1_policy_summary.csv. Evidence: <span class="ev conf">Confirmatory synthetic</span></p>`;
    const label = (p: any) => `${fmt.pct(p.fill, 1)} of demand served, about ${Math.round(p.fill * 100)} of every 100 units`;
    $('#rlPicA').appendChild(pictogram(a.fill, { served: L.gain, missed: L.loss, label: 'Keep counting: ' + label(a), animate }));
    $('#rlPicB').appendChild(pictogram(b.fill, { served: L.gain, missed: L.loss, label: 'Overdue rule: ' + label(b), animate }));
    if (animate && 'IntersectionObserver' in window) {
      host.classList.add('armed');
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { host.classList.add('rl-play'); io.disconnect(); } }), { threshold: 0.3 });
      io.observe(host);
    }
  }

  // ---------------- fig 1: five-policy scores ----------------
  {
    const color: Record<string, string> = { A: L.base, B: L.gain, C: L.context, J: L.context, K: L.context };
    const rows: ScoreRow[] = pol.map(p => ({
      key: p.id, value: p.score, color: color[p.id], valueText: p.score.toFixed(3), strong: p.id === 'A' || p.id === 'B',
      label: `<b>${NAME[p.id][0]}</b><small>${NAME[p.id][1]} · demand met ${fmt.pct(p.fill)}</small>`,
      tip: `<b>${NAME[p.id][0]}</b><br>Score ${p.score.toFixed(3)} (without the zero floor ${p.raw.toFixed(3)})<br>Demand met ${fmt.pct(p.fill, 1)} · stock ${p.avg_inv.toFixed(2)} periods of demand<br><small>Average over ${problems} problems</small>`,
      aria: `${NAME[p.id][0]}: score ${p.score.toFixed(3)}, without the zero floor ${p.raw.toFixed(3)}, demand met ${fmt.pct(p.fill, 1)}`,
    }));
    scoreBars($('#chart1'), rows, { refLabel: '1 = idealised reference|(not always reachable)', axisLabel: `Average score over ${problems} problems (0 to 1)`, caption: 'Average score of five policies' });
    $('#table1').appendChild(table(pol, [
      { h: 'How the open order is read', v: p => NAME[p.id][0] },
      { h: 'Score', v: p => p.score.toFixed(3), n: true },
      { h: 'Score without zero floor', v: p => p.raw.toFixed(3), n: true },
      { h: 'Demand met', v: p => fmt.pct(p.fill, 1), n: true },
      { h: 'Average stock (periods of demand)', v: p => p.avg_inv.toFixed(2), n: true },
    ], `Policy scores, unreliable delivery, ${problems} problems`));
    const n1 = E.numbers['E1-01'];
    $('#scoreDef').innerHTML = `<p><b>Register definition.</b> ${n1.unit.replace(/^score, unitless: /, 'Unitless: ')}.</p>
      <p>The reference is idealised: every unit of demand sold, with nothing ever held in stock. No policy can reach it when deliveries are uncertain, so 1 is the ruler, not the target.</p>
      <p>Where a policy makes a loss in a problem, its score there counts as 0. The table also gives each average <b>without the zero floor</b>, where losses count in full: for the overdue rule, ${P('B').score.toFixed(3)} becomes ${P('B').raw.toFixed(3)}.</p>`;
  }

  // ---------------- fig 2: score changes, each with its comparator ----------------
  {
    const con = c1.contrasts as any[];
    const CMP: Record<string, [string, string]> = {
      'B-A': ['Overdue rule', 'vs keep counting it as coming'],
      'C-B': ['Truthful supplier answer', 'vs the overdue rule alone'],
      'J-B': ['Believe a 90%-right supplier', 'vs the overdue rule'],
      'K-B': ['Believe a 70%-right supplier', 'vs the overdue rule'],
    };
    const mk = (c: any): DiffRow => ({
      key: c.id, diff: c.diff, lo: c.lo, hi: c.hi, verdict: verdictOf(c), valueText: fmt.signed(c.diff, 3),
      label: `<b>${CMP[c.id][0]}</b><small>${CMP[c.id][1]}</small><small class="rc-ci">95% interval ${fmt.signed(c.lo, 3)} to ${fmt.signed(c.hi, 3)}</small>`,
      tip: `<b>${CMP[c.id][0]} ${CMP[c.id][1]}</b><br>${fmt.signed(c.diff, 3)} score points<br>95% interval ${fmt.signed(c.lo, 3)} to ${fmt.signed(c.hi, 3)}${c.lo90 !== undefined ? `<br>90% interval ${fmt.signed(c.lo90, 4)} to ${fmt.signed(c.hi90, 4)}` : ''}<br><small>Paired on the same ${problems} problems</small>`,
      aria: `${CMP[c.id][0]} ${CMP[c.id][1]}: ${fmt.signed(c.diff, 3)} score points, 95% interval ${fmt.signed(c.lo, 3)} to ${fmt.signed(c.hi, 3)}`,
    });
    const big = con.reduce((m, c) => (Math.abs(c.diff) > Math.abs(m.diff) ? c : m), con[0]);
    const small = con.filter(c => c !== big);
    const fMin = floorTo(Math.min(0, ...con.map(c => c.lo)), 0.1), fMax = ceilTo(Math.max(0, ...con.map(c => c.hi)), 0.1);
    const zMin = floorTo(Math.min(0, ...small.map(c => c.lo)), 0.02), zMax = ceilTo(Math.max(0, ...small.map(c => c.hi)), 0.02);
    const k = ((fMax - fMin) / (zMax - zMin)).toFixed(1);
    const host = $('#chart2'); host.innerHTML = '';
    const p1 = h('div', { class: 'res-panel' }, `<p class="res-panel-h"><b>All four changes on one scale</b><span>Bar lengths can be compared directly</span></p>`);
    const p2 = h('div', { class: 'res-panel res-zoom' }, `<p class="res-panel-h"><b>Zoom: the three smaller changes</b><span>Same unit, scale stretched ${k}× so their intervals can be read</span></p>`);
    const c1h = h('div'), c2h = h('div'); p1.appendChild(c1h); p2.appendChild(c2h); host.append(p1, p2);
    diffBars(c1h, con.map(mk), { min: fMin, max: fMax, step: 0.1, axisLabel: 'Change in average score (score points)', caption: 'Score changes, full scale', tickFmt: tickSigned(0.1), zoom: { min: zMin, max: zMax, label: 'zoomed below' } });
    diffBars(c2h, small.map(mk), { min: zMin, max: zMax, step: 0.02, narrowStep: 0.04, axisLabel: `Change in average score, stretched ${k}×`, caption: 'Score changes, zoomed', tickFmt: tickSigned(0.02) });
    $('#table2').appendChild(table(con, [
      { h: 'Change', v: c => CMP[c.id][0] },
      { h: 'Compared with', v: c => CMP[c.id][1].replace(/^vs /, '') },
      { h: 'Difference', v: c => fmt.signed(c.diff, 3), n: true },
      { h: '95% interval', v: c => `${fmt.signed(c.lo, 3)} to ${fmt.signed(c.hi, 3)}`, n: true },
      { h: 'Source', v: c => c.source },
    ], 'Paired differences in average score'));
  }

  // ---------------- fig 3: by cost setting, lost vs severely late ----------------
  {
    const cat = E.catalog_exp1 as any[], br = E.exp1.by_ratio as any[], sev = E.exp1.c2;
    const keepName = 'Keep counting it as coming', ruleName = 'Write it off once more than 1 period overdue';
    const all = br.flatMap(r => [r['B-A'], r.severe]);
    const min = floorTo(Math.min(0, ...all.map(d => d.lo)), 0.1), max = ceilTo(Math.max(0, ...all.map(d => d.hi)), 0.1);
    const plain = (ratio: string) => {
      const n = parseFloat(ratio);
      return n === 1 ? 'One sale earns about what it costs to keep one unit in stock for one period.'
        : `One sale earns ${n} times what it costs to keep one unit in stock for one period.`;
    };
    type R3 = DiffRow & { a: any; b: any; ratio: string; d: any };
    const draw3 = (cohort: 'C1' | 'C2') => {
      const rows: R3[] = br.map(r => {
        const a = cat.find(c => c.cohort === cohort && c.ratio === r.ratio && c.choice === keepName);
        const b = cat.find(c => c.cohort === cohort && c.ratio === r.ratio && c.choice === ruleName);
        const d = cohort === 'C1' ? r['B-A'] : r.severe;
        const v = verdictOf(d);
        return {
          key: r.ratio, diff: d.diff, lo: d.lo, hi: d.hi, verdict: v, valueText: fmt.signed(d.diff, 3), a, b, ratio: r.ratio, d,
          label: `<span class="rt-top"><span class="rt-ratio">${r.ratio}<span class="rt-unit">profit : holding cost</span></span>${badge(v)}</span><span class="rt-plain">${plain(r.ratio)}</span><span class="rt-score">Score ${a.score.toFixed(3)} → ${b.score.toFixed(3)} · 95% interval ${fmt.signed(d.lo, 3)} to ${fmt.signed(d.hi, 3)}</span>`,
          tip: `<b>Profit to holding cost ${r.ratio}</b><br>Keep counting: score ${a.score.toFixed(3)}, demand met ${fmt.pct(a.fill)}, stock ${a.avg_inv.toFixed(2)}<br>Overdue rule: score ${b.score.toFixed(3)}, demand met ${fmt.pct(b.fill)}, stock ${b.avg_inv.toFixed(2)}<br>Difference ${fmt.signed(d.diff, 3)} (95% interval ${fmt.signed(d.lo, 3)} to ${fmt.signed(d.hi, 3)}): ${v === 'unclear' ? 'unclear, the interval crosses zero' : v}${b.raw !== b.score || a.raw !== a.score ? `<br><small>Without the zero floor: ${a.raw.toFixed(3)} vs ${b.raw.toFixed(3)}</small>` : ''}<br><small>${fmt.int(b.n)} demand paths</small>`,
          aria: `Profit to holding cost ${r.ratio}: overdue rule minus keep counting ${fmt.signed(d.diff, 3)}, 95% interval ${fmt.signed(d.lo, 3)} to ${fmt.signed(d.hi, 3)}, ${v === 'unclear' ? 'unclear, the interval crosses zero' : v}`,
        };
      });
      diffBars($('#chart3'), rows, { min, max, step: 0.1, narrowStep: 0.2, axisLabel: 'Overdue rule minus keep counting (score points)', caption: 'Change in score by cost setting', tickFmt: tickSigned(0.1), cls: 'rc-ratio', rowH: 52 });
      const lostName = cohort === 'C1' ? 'lost orders' : 'severely late orders';
      const phrase = (v: Verdict) => (v === 'helps' ? 'helps' : v === 'harms' ? 'harms' : 'is unclear');
      $('#fig3Sum').innerHTML = `With ${lostName}, the overdue rule ${rows.map((r, i) => `${i === rows.length - 1 && i > 0 ? 'and ' : ''}<b class="vw-${r.verdict}">${phrase(r.verdict)}</b> at ${r.ratio}`).join(', ')}.`;
      const tbl = $('#table3'); tbl.innerHTML = '';
      tbl.appendChild(table(rows, [
        { h: 'Profit : holding cost', v: r => r.ratio },
        { h: 'Score, keep counting', v: r => r.a.score.toFixed(3), n: true },
        { h: 'Score, overdue rule', v: r => r.b.score.toFixed(3), n: true },
        { h: 'Difference (95% interval)', v: r => `${fmt.signed(r.d.diff, 3)} (${fmt.signed(r.d.lo, 3)} to ${fmt.signed(r.d.hi, 3)})`, n: true },
        { h: 'Reading', v: r => (r.verdict === 'unclear' ? 'Unclear: interval crosses zero' : VERDICT_WORD[r.verdict]) },
        { h: 'Score without zero floor', v: r => `${r.a.raw.toFixed(3)} → ${r.b.raw.toFixed(3)}`, n: true },
        { h: 'Demand met', v: r => `${fmt.pct(r.a.fill)} → ${fmt.pct(r.b.fill)}`, n: true },
        { h: 'Stock (periods of demand)', v: r => `${r.a.avg_inv.toFixed(2)} → ${r.b.avg_inv.toFixed(2)}`, n: true },
      ], `By cost setting, ${lostName}`));
      const n = fmt.int(rows[0].b.n);
      const sub = cohort === 'C1'
        ? `Lost orders: ${n} demand paths per cost setting. An order arrives in 1, 2 or 3 periods or never, against a promised 2.`
        : `Severely late orders: ${n} demand paths per cost setting. 40% of orders take 5 to 10 periods against a promised 2 (3 to 8 overdue); none are lost.`;
      $('#fig3Sub').textContent = `${sub} Each bar is the overdue rule's score minus keep counting; the whisker is the 95% interval. “Helps” or “harms” is read from whether that interval stays on one side of zero.`;
      $('#fig3Src').innerHTML = cohort === 'C1'
        ? 'Source: decision_room_catalog_exp1.csv (C1) and independent re-analysis of the Round 4 rows. Evidence: <span class="ev conf">Confirmatory synthetic</span>; split by cost setting <span class="ev expl">Exploratory</span>'
        : 'Source: decision_room_catalog_exp1.csv (C2) and independent re-analysis of the Round 4 rows. Evidence: <span class="ev conf">Confirmatory synthetic (H5)</span>; split by cost setting <span class="ev expl">Exploratory</span>';
      const o = sev.overall;
      $('#fig3Read').innerHTML = cohort === 'C1' ? `
        <div><dt>What it shows</dt><dd>When overdue orders really are lost, the rule helps at every cost setting.</dd></div>
        <div><dt>Why it matters</dt><dd>The gain grows as a missed sale gets dearer compared with holding stock.</dd></div>
        <div><dt>What it means</dt><dd>When “overdue” really means “lost”, stop waiting for it.</dd></div>
        <div><dt>Which decision changes</dt><dd>Treat an order as lost once it is more than one period overdue, but only where the supplier's record shows late orders almost never still arrive.</dd></div>
        <div class="limit"><dt>Limits</dt><dd>Here the rule cannot be wrong: no order is ever more than one period late. Real suppliers are not this tidy.</dd></div>`
        : `
        <div><dt>What it shows</dt><dd>When late orders still arrive, the same rule can harm, do nothing clear, or help, depending on how much a sale earns.</dd></div>
        <div><dt>Why it matters</dt><dd>Averaged over all three settings the score changed by ${fmt.signed(sev.H5.diff, 3)} (${fmt.signed(sev.H5.lo, 3)} to ${fmt.signed(sev.H5.hi, 3)}); counting losses in full, ${fmt.signed(sev.H5_raw.diff, 3)} (${fmt.signed(sev.H5_raw.lo, 3)} to ${fmt.signed(sev.H5_raw.hi, 3)}). The average hides a reversal.</dd></div>
        <div><dt>What it means</dt><dd>Demand met rose from ${fmt.pct(o['Retain every order'].fill)} to ${fmt.pct(o['Overdue 1'].fill)}, but stock nearly tripled (${o['Retain every order'].avg_inv.toFixed(2)} → ${o['Overdue 1'].avg_inv.toFixed(2)} periods of demand). That is a choice of objective, not a free win.</dd></div>
        <div><dt>Which decision changes</dt><dd>Before writing an order off, check the supplier's record and weigh a missed sale against a duplicate order. Someone should own that call.</dd></div>
        <div class="limit"><dt>Limits</dt><dd>Orders written off but still due came to ${fmt.pct(o['Overdue 1'].late_after_writeoff, 1)} of demand: ${E.numbers['E1-14'].value.match(/of which ([\d.]+%)/)?.[1] ?? ''} arrived within the 50 periods; the rest were scheduled after the horizon. The split by cost setting was not in the frozen protocol.</dd></div>`;
    };
    segmented($('#fig3Seg'), v => draw3(v as 'C1' | 'C2'));
    draw3('C2');
  }
}
