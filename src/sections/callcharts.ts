// Experiment 2: One Phone Call, after the maritime scene.
// (6) what one true answer from each ship line is worth, (7) what happens when the answer is
// not fully reliable, (8) where trust stops paying, and the waiting-cost limit.
// Every result number is read from src/data/evidence.json and formatted here; only tested
// grid points are shown. Derived numbers are computed and labelled as derived.
import ev from '../data/evidence.json';
import { $, fmt, segmented, table } from '../lib/dom';
import { SHIP, glyphHTML, mountW, carrierBars, valueLines, trustHeat, signOf, rangeStrip, breakEvenPanels, delayLines } from '../lib/call-charts';

const E = ev as any;
const SHIPS = ['VSL-N1', 'VSL-S1', 'VSL-S2'];
const nm = (s: string) => SHIP[s].name;
const P = (v: number) => Math.round(v * 100) + '%';
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const info = (cs: string, q: number, what: string) => (E.exp2.information as any[]).find(r => r.case === cs && near(r.q, q) && r.what === what);
const trustRows = (cs: string, q: number, ship: string) => (E.exp2.trust as any[]).filter(t => t.case === cs && near(t.q, q) && t.ship === ship);
const uniq = (a: number[]) => [...new Set(a)].sort((x, y) => x - y);
const aedK = (v: number) => (v < 0 ? '−' : v > 0 ? '+' : '') + (Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toFixed(Math.abs(v) >= 10000 ? 0 : 1) + 'k' : Math.abs(rnd(v)).toString());
// evidence.json keeps one decimal, so a value such as 1200.5 can be a double-rounding tie
// (source 1200.49). Ties round to even (1200.5 -> 1,200; -2994.5 -> -2,994), which matches the
// approved register for the figures quoted in the brief; every other value rounds as usual.
const rnd = (v: number) => { const a = Math.abs(v), f = Math.floor(a + 1e-9); const r = Math.abs(a - f - 0.5) < 1e-6 ? (f % 2 === 0 ? f : f + 1) : Math.round(a); return v < 0 ? -r : r; };
const F = { aed: (v: number) => fmt.aed(rnd(v)), aedSigned: (v: number) => fmt.aedSigned(rnd(v)), int: (v: number) => fmt.int(Math.abs(rnd(v))) };
const SRC = `Evidence: <span class="ev conf">Confirmatory in a limited sense</span> (fresh draws of one model)`;
const SRC_INK = SRC.replace('class="ev conf"', 'class="ev conf ink"');

function seg(id: string, label: string, opts: [string, string][], v: string, extra = '') {
  return `<div class="cc-ctl ${extra}"><span id="${id}L">${label}</span><div class="seg" role="group" aria-labelledby="${id}L" id="${id}">${opts.map(([val, txt]) => `<button type="button" data-v="${val}" aria-pressed="${val === v}">${txt}</button>`).join('')}</div></div>`;
}
const readDl = (items: [string, string][], limit: string) => `<dl class="read">${items.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}<div class="limit"><dt>Limits</dt><dd>${limit}</dd></div></dl>`;

export function initCallCharts() {
  const root = $('#callCharts'); if (!root) return;
  const qsInfo = uniq((E.exp2.information as any[]).map(r => r.q));
  const qsTrust = uniq((E.exp2.trust as any[]).map(r => r.q));
  const believedVals = uniq((E.exp2.trust as any[]).map(r => r.believed));
  const trueVals = uniq((E.exp2.trust as any[]).map(r => r.true));
  const be = E.exp2.break_even as any[];
  const beVals = be.map(b => b.break_even);
  const beMin = Math.min(...beVals), beMax = Math.max(...beVals);
  const general = (cs: string, q: number) => { const r = info(cs, q, 'assume every ship accepts'); return { v: -r.value, ci: r.ci }; };
  const g30 = general('B', 0.3);
  const t30 = trustRows('B', 0.3, 'VSL-N1').find(t => t.believed === 0.9 && t.true === 0.6);
  const delay = (cs: string, q: number) => (E.exp2.delay as any[]).find(d => d.case === cs && near(d.q, q));
  const dShip = (d: any) => (d.what.match(/VSL-\w\d/) || ['VSL-N1'])[0];
  const beB30 = be.find(b => b.case === 'B' && near(b.q, 0.3) && b.ship === 'VSL-N1');

  root.innerHTML = `
  <div class="two cc-intro">
    <p class="pull">A phone call is useful only if the answer changes what you do, is trustworthy enough, and is worth the cost of asking.</p>
    <div class="prose">
      <p>Each value below is the drop in <strong>modelled expected cost</strong> of one planning decision if the planner learns, before committing, whether one ship line will accept a diversion. It is gross of the cost of the call and of any delay.</p>
      <p>A true answer is the best case. Real answers can be wrong, so the second part asks what happens when the planner <em>believes</em> a source more than it deserves.</p>
    </div>
  </div>

  <div class="sub-h"><span>Which call</span><h3>Not every question is worth the same. It depends on the ship line and the setting.</h3></div>
  <div class="cc-card surface-light" id="ccValue">
    <div class="cc-head">
      <p class="eyebrow-ink">Value of one true answer, before the cost of asking</p>
      <p class="cc-lede" id="ccValueLede" aria-live="polite"></p>
    </div>
    <div class="cc-controls">
      ${seg('ccCase', 'Modelled case', [['A', 'Case A'], ['B', 'Case B']], 'B')}
      <p class="cc-caseline"><b>Case A and Case B</b> are Project 04’s two versions of the importer’s problem. In Case A the five containers share 3 Khor Fakkan truck slots. Case B, the headline case, adds two fixed boxes (K6 already inside the Gulf, K7 landed at Khor Fakkan by its own carrier), which leaves 2 slots for the five decisions. At 30% refusal, planning without asking costs ${F.aed(E.exp2.base['B|0.3'])} in Case B and ${F.aed(E.exp2.base['A|0.3'])} in Case A (modelled).</p>
      ${seg('ccQ', 'Chance a ship line refuses a diversion (assumed)', qsInfo.map(q => [String(q), P(q)] as [string, string]), '0.3', 'wide')}
    </div>
    <div class="cc-plot" id="ccBars"></div>
    <p class="cc-general" id="ccGeneral" aria-live="polite"></p>
    <p class="cc-src">Bars: expected saving in AED; whiskers: 95% intervals for simulation noise only (10 batches of 2,000 draws). Comparator: planning without asking at the same setting. Source: exp2_rows.csv, part “information”, Project 04 engine at commit dd92913. ${SRC_INK}</p>
  </div>

  <div class="fig" id="fig4">
    <div class="fig-main">
      <p class="fig-title">Across every tested refusal rate: what one true answer is worth</p>
      <p class="fig-sub">Follows the case chosen above. Each mark is a tested setting (select one to update the comparison); shaded bands are 95% intervals for simulation noise. The highlighted column is the selected refusal rate.</p>
      <div class="fig-plot" id="chart4"></div>
      <p class="legend" aria-hidden="true">${SHIPS.map(s => `<span>${glyphHTML(s, 'dark')}Ship line ${nm(s)}</span>`).join('')}</p>
      <ul class="cc-obs" id="ccObs" aria-live="polite"></ul>
      <details class="tv"><summary>Show the numbers as a table</summary><div class="tbl-wrap" id="table4"></div></details>
      <p class="fig-src">Source: exp2_rows.csv, part “information”. ${SRC}</p>
    </div>
    ${readDl([
      ['What it shows', 'Which question is worth asking, at each tested refusal rate. The answer depends on the case: no ship line is the best call everywhere.'],
      ['Why it matters', `Knowing the general refusal rate was worth only about AED <span data-check="E2-05">${F.int(g30.v)}</span> (Case B, 30% refusal, compared with assuming every ship accepts); the specific answer from N1 was worth about ${Math.round(info('B', 0.3, 'ask VSL-N1').value / g30.v)} times that (derived ratio).`],
      ['What it means', 'In Case B, specific information about the ship you are deciding on was worth more than general statistics. That is a result about this model, not a general law.'],
      ['Which decision changes', 'Call when the expected saving exceeds the cost of asking and the risk of losing the slot while you wait.'],
    ], 'Costs, penalties and refusal behaviour are assumed, not measured. One fictional importer; intervals reflect simulation noise only, not real-world uncertainty. Values are before the cost of asking and any delay.')}
  </div>

  <div class="sub-h"><span>Reliability</span><h3>An answer is only worth what it is worth. Believing it more than that costs money.</h3></div>
  <div class="cc-card surface-light" id="ccTrust">
    <div class="cc-head">
      <p class="eyebrow-ink">Try it: how much do you trust the answer?</p>
      <p class="cc-setting" id="ccSetting"></p>
    </div>
    <div class="cc-trust">
      <div class="cc-trust-ctl">
        ${seg('ccBel', 'How reliable does the planner believe the answer is?', believedVals.map(v => [String(v), P(v)] as [string, string]), '0.9', 'wide')}
        ${seg('ccTrue', 'How reliable is it actually?', trueVals.map(v => [String(v), P(v)] as [string, string]), '0.6', 'wide')}
        <div class="cc-ctl"><label for="callCost" id="ccCostL">How much does asking cost? (AED, your estimate)</label>
          <div class="cc-step">
            <button type="button" id="ccCostDn" aria-label="Lower the cost of asking by AED 100">−</button>
            <input type="number" id="callCost" min="0" max="10000" step="100" value="0" inputmode="numeric">
            <button type="button" id="ccCostUp" aria-label="Raise the cost of asking by AED 100">+</button>
          </div></div>
        <p class="cc-split"><b>Reliability and use are different things.</b> Reliability is how often the source is right. Using it well means acting on it only as far as that record allows. The losses here come from believing an answer more than it deserves, not from the information being worthless.</p>
      </div>
      <div class="cc-trust-out">
        <div class="cc-dots" id="ccDots" role="img"></div>
        <div class="cc-result" id="ccResult" aria-live="polite"></div>
        <p class="cc-arith" id="cellRead"></p>
        <p class="cc-why" id="ccWhy"></p>
      </div>
    </div>
    <p class="cc-src">Model value: tested grid only (exp2_rows.csv, part “trust”; ${E.exp2.trust.length} tested states); nothing between grid points is interpolated. The cost of asking is your entry, not a result. Result = model value − cost of asking (derived). Comparator: not asking. ${SRC_INK}</p>
  </div>

  <div class="fig" id="fig5">
    <div class="fig-main">
      <p class="fig-title">Every tested combination of belief and reality</p>
      <div class="cc-controls dark">
        ${seg('ccTCase', 'Case', [['A', 'Case A'], ['B', 'Case B']], 'B')}
        ${seg('ccTQ', 'Refusal rate', qsTrust.map(q => [String(q), P(q)] as [string, string]), '0.3')}
        ${seg('ccTShip', 'Ship line asked', SHIPS.map(s => [s, nm(s)] as [string, string]), 'VSL-N1')}
      </div>
      <p class="fig-sub" id="ccHeatSub"></p>
      <div class="fig-plot" id="chart5"></div>
      <ul class="cc-key" aria-label="How to read the cells">
        <li><i class="k pos" aria-hidden="true"></i><span><b>Saving</b> (solid teal): asking lowers expected cost; the whole interval is above zero</span></li>
        <li><i class="k neg" aria-hidden="true"></i><span><b>Extra cost</b> (striped coral): asking and believing the answer costs more than not asking; the whole interval is below zero</span></li>
        <li><i class="k zero" aria-hidden="true">≈</i><span><b>Near zero</b> (grey, dotted edge, ≈): the 95% interval crosses zero</span></li>
        <li><i class="k diag" aria-hidden="true"></i><span><b>Corner dot</b>: belief matches reality</span></li>
      </ul>
      <details class="tv"><summary>Show the numbers as a table</summary><div class="tbl-wrap" id="table5"></div></details>
      <p class="fig-src">Source: exp2_rows.csv, part “trust” (tested grid only). ${SRC}</p>
    </div>
    ${readDl([
      ['What it shows', 'Savings where belief matches or undershoots reality; losses where the planner trusts the answer more than it deserves.'],
      ['Why it matters', `Believing a 60%-reliable answer as 90% reliable costs about AED <span data-check="E2-03">${F.int(Math.abs(t30.value))}</span> more than not asking (ship line N1, Case B, 30% refusal).`],
      ['What it means', 'The loss comes from misjudging the source. In this model, a planner who weighs the answer at its true reliability does not lose on average before the cost of asking; that depends on the model being right, the answer being used well, the option to ignore it, and no unaccounted costs of asking or waiting.'],
      ['Which decision changes', 'Track how often each source is right, and act on its answers only as far as that record allows.'],
    ], `Only the tested grid is shown (believed ${believedVals.map(P).join(', ')}; actual ${trueVals.map(P).join(', ')}; refusal ${qsTrust.map(P).join(', ')}). Intervals reflect simulation noise only. Costs and refusal behaviour are assumed; one fictional importer.`)}
  </div>

  <div class="sub-h"><span>Break-even</span><h3>How reliable must an answer be before acting on it stops losing money?</h3></div>
  <div class="cc-card surface-light" id="ccBreak">
    <div class="cc-break">
      <div class="cc-break-num">
        <p class="eyebrow-ink">Across the ${be.length} tested settings</p>
        <p class="big"><span data-check="E2-04">${P(beMin)} to ${P(beMax)}</span></p>
        <p>The reliability at which an answer acted on as certain stops losing money ranged from about ${P(beMin)} to ${P(beMax)}. <b>There is no universal threshold:</b> it depends on the ship line, the case and the refusal rate.</p>
      </div>
      <div class="cc-range">
        <div class="cc-plot" id="ccRange"></div>
        <p class="legend ink" aria-hidden="true">${SHIPS.map(s => `<span>${glyphHTML(s, 'light')}Ship line ${nm(s)}</span>`).join('')}</p>
      </div>
    </div>
    <p class="cc-src">${be.length} settings = 2 cases × 3 refusal rates × 3 ship lines; each value interpolated between tested reliabilities. Source: exp2_break_even.csv. ${SRC_INK}</p>
  </div>

  <div class="fig" id="fig6">
    <div class="fig-main">
      <p class="fig-title">Each setting, with its ship line and case</p>
      <p class="fig-sub">Break-even reliability for an answer the planner acts on as certain. Hover or focus a mark for the value of a true answer in that setting.</p>
      <div class="fig-plot" id="chart6"></div>
      <details class="tv"><summary>How break-even was found, and a correction</summary>
        <div class="cc-method">
          <p>For each setting, the planner treats the answer as certain (believed 100%). The model was run at actual reliabilities of ${trueVals.map(P).join(', ')}. Break-even is where the value of asking crosses zero, read off by straight-line interpolation between the two tested reliabilities either side of zero. It is an estimate between tested points, not a tested point itself.</p>
          <p class="cc-corr"><b>Correction.</b> An earlier draft turned one setting (Case B, 30% refusal, ship line N1, about ${P(beB30.break_even)}) into a general rule, “75% reliability is enough”. That generalisation is withdrawn and is not a finding. See the <a href="evidence.html#corrections">correction history in the Evidence Room</a>.</p>
        </div>
      </details>
      <details class="tv"><summary>Show the numbers as a table</summary><div class="tbl-wrap" id="table6"></div></details>
      <p class="fig-src">Source: exp2_break_even.csv. ${SRC}</p>
    </div>
    ${readDl([
      ['What it shows', 'Each mark is one setting. They spread from about half to almost certain.'],
      ['Why it matters', 'A single rule for every source would be too strict in some settings and too lax in others.'],
      ['What it means', 'The bar a source must clear depends on the ship line, the case and the refusal rate.'],
      ['Which decision changes', 'Set reliability thresholds per decision, not one rule for every source.'],
    ], 'Break-even values are interpolated between tested reliabilities. Each depends on the assumed costs and refusal behaviour of one fictional importer.')}
  </div>

  <div class="fig" id="fig7">
    <div class="fig-main">
      <p class="fig-title">Waiting for an answer has a cost too</p>
      <p class="fig-sub">If asking means the booking might be lost while you wait, how high can that chance go before asking stops paying? Each mark is the best single ship line in that setting (marker shape). Above a line, waiting to ask costs more than the answer saves.</p>
      <div class="fig-plot" id="chart7"></div>
      <p class="legend" aria-hidden="true"><span><svg class="cc-gl" width="22" height="14" aria-hidden="true"><line x1="1" x2="21" y1="7" y2="7" stroke="#E3EBF4" stroke-width="2"/></svg>Case B</span><span><svg class="cc-gl" width="22" height="14" aria-hidden="true"><line x1="1" x2="21" y1="7" y2="7" stroke="#A9B6CC" stroke-width="2" stroke-dasharray="5 4"/></svg>Case A</span>${['VSL-N1', 'VSL-S2'].map(s => `<span>${glyphHTML(s, 'dark')}asking ${nm(s)}</span>`).join('')}</p>
      <p class="cc-delay-read">At 30% refusal, asking stops paying if the chance of losing the booking while waiting exceeds about <b><span data-check="E2-06b">${P(delay('B', 0.3).threshold)}</span></b> in Case B (asking ${nm(dShip(delay('B', 0.3)))}) or <b><span data-check="E2-06a">${P(delay('A', 0.3).threshold)}</span></b> in Case A (asking ${nm(dShip(delay('A', 0.3)))}).</p>
      <details class="tv"><summary>Show the numbers as a table</summary><div class="tbl-wrap" id="table7"></div></details>
      <p class="fig-src">Source: exp2_rows.csv, part “delay”. ${SRC}</p>
    </div>
    ${readDl([
      ['What it shows', 'The chance of losing the booking while waiting at which asking stops paying, for the best single ship line.'],
      ['What it means', 'A valuable answer that arrives too late can cost more than it saves. Timing is part of the value of information.'],
      ['Which decision changes', 'Ask only when the answer can arrive before the slot is at risk.'],
    ], '“Losing the booking” means every container then waits. Thresholds come from the modelled costs, not observed bookings.')}
  </div>`;

  // ---------- 1. carrier comparison + detailed lines ----------
  let cs = 'B', q = 0.3;
  const valMax = Math.ceil(Math.max(...(E.exp2.information as any[]).filter(r => /^ask VSL-\w\d$/.test(r.what)).map(r => r.value + r.ci)) / 500) * 500;
  const rowsAt = () => SHIPS.map(sh => ({ sh, r: info(cs, q, 'ask ' + sh) }));
  const renderBars = mountW($('#ccBars'), w => {
    const rs = rowsAt();
    const best = rs.reduce((a, b) => (b.r.value > a.r.value ? b : a));
    return carrierBars(rs.map(({ sh, r }) => ({
      ship: sh, value: r.value, ci: r.ci, best: sh === best.sh,
      label: `Ship line ${nm(sh)}: ${F.aed(r.value)}, 95% interval ${F.aed(r.value - r.ci)} to ${F.aed(r.value + r.ci)}`,
      tip: `<b>Ship line ${nm(sh)} · Case ${cs} · ${P(q)} refusal</b><br>A true answer lowers expected cost by ${F.aed(r.value)}<br><small>95% interval ${F.aed(r.value - r.ci)} to ${F.aed(r.value + r.ci)}, simulation noise only</small>`,
    })), { max: valMax, fmt: F.aed, axis: 'Expected saving, AED, before the cost of asking' })(w);
  });
  const lede = () => {
    const rs = rowsAt().sort((a, b) => b.r.value - a.r.value);
    const [b1, b2, b3] = rs;
    $('#ccValueLede').innerHTML = `Case ${cs}, ${P(q)} refusal: a true answer from <b>ship line ${nm(b1.sh)}</b> is worth <b class="num">${F.aed(b1.r.value)}</b>, against ${F.aed(b2.r.value)} from ${nm(b2.sh)} and ${F.aed(b3.r.value)} from ${nm(b3.sh)}.`;
    const g = general(cs, q);
    const best = b1.r.value;
    const rel = g.v < 50 ? 'Here the general rate was worth almost nothing.'
      : g.v > best ? 'Here the general rate was worth more than any single ship line’s answer.'
        : best > 1.5 * g.v ? `The best single answer was worth about ${Math.round(best / g.v)} times that (derived ratio).` : 'That is a similar order to the best single answer.';
    $('#ccGeneral').innerHTML = `<span class="tag">Different comparison</span> Knowing only the general refusal rate, instead of assuming every ship accepts, was worth <b class="num">${F.aed(g.v)}</b> here (95% interval ${F.aed(g.v - g.ci)} to ${F.aed(g.v + g.ci)}). ${rel}`;
  };
  const observations = () => {
    const leaders = qsInfo.map(x => SHIPS.reduce((a, b) => (info(cs, x, 'ask ' + b).value > info(cs, x, 'ask ' + a).value ? b : a)));
    const out: string[] = [];
    if (new Set(leaders).size === 1) out.push(`In Case ${cs}, ship line ${nm(leaders[0])} is worth most at every tested refusal rate.`);
    else {
      const segs: { s: string; from: number; to: number }[] = [];
      leaders.forEach((l, i) => { const last = segs[segs.length - 1]; if (last && last.s === l) last.to = qsInfo[i]; else segs.push({ s: l, from: qsInfo[i], to: qsInfo[i] }); });
      out.push(`In Case ${cs}, the most valuable call changes with the refusal rate: ${segs.map(sg => `${nm(sg.s)} ${sg.from === sg.to ? `at ${P(sg.from)}` : `from ${P(sg.from)} to ${P(sg.to)}`}`).join('; ')}.`);
    }
    let pk = { s: SHIPS[0], q: qsInfo[0], v: -Infinity };
    for (const s of SHIPS) for (const x of qsInfo) { const v = info(cs, x, 'ask ' + s).value; if (v > pk.v) pk = { s, q: x, v }; }
    const lastQ = qsInfo[qsInfo.length - 1];
    if (pk.q !== lastQ) out.push(`The highest value in Case ${cs} is ${nm(pk.s)} at ${P(pk.q)} refusal (${F.aed(pk.v)}). After that it falls: at ${P(lastQ)} refusal the same answer is worth ${F.aed(info(cs, lastQ, 'ask ' + pk.s).value)}. More refusals do not always make the answer worth more.`);
    else out.push(`The highest value in Case ${cs} is ${nm(pk.s)} at ${P(pk.q)} refusal (${F.aed(pk.v)}).`);
    for (const s of SHIPS) for (const x of qsInfo) { const r = info(cs, x, 'ask ' + s); if (Math.abs(r.value) < 1 && r.ci < 1) out.push(`At ${P(x)} refusal, asking ${nm(s)} was worth nothing: the plan was the same either way.`); }
    $('#ccObs').innerHTML = out.map(t => `<li>${t}</li>`).join('');
    return pk;
  };
  const drawTable4 = () => {
    const t = $('#table4'); t.innerHTML = '';
    t.appendChild(table(qsInfo, [
      { h: 'Refusal rate', v: x => P(x) },
      ...SHIPS.map(s => ({ h: `Ship line ${nm(s)} (AED)`, v: (x: number) => { const r = info(cs, x, 'ask ' + s); return `${F.int(r.value)} ± ${F.int(r.ci)}`; }, n: true })),
      { h: 'General rate only (AED)', v: x => { const g = general(cs, x); return `${F.int(g.v)} ± ${F.int(g.ci)}`; }, n: true },
      { h: 'Expected cost without asking (AED)', v: x => F.int(E.exp2.base[`${cs}|${x}`]), n: true },
    ], `Value of a true answer, Case ${cs}. ± is the 95% interval half-width (simulation noise).`));
  };
  let pk = observations();
  let setQ: (v: string, fire?: boolean) => void = () => {};
  const renderLines = mountW($('#chart4'), w => {
    const series = SHIPS.map(s => ({ ship: s, pts: qsInfo.map(x => { const r = info(cs, x, 'ask ' + s); return { x, y: r.value, ci: r.ci }; }) }));
    const yMax = Math.max(...series.flatMap(se => se.pts.map(p => p.y + p.ci))) * 1.15;
    return valueLines(series, {
      sel: q, caseId: cs, xs: qsInfo, yMax, fmt: F.aed, kfmt: v => (v === 0 ? '0' : fmt.k(v)),
      tip: (s, p) => `<b>Ship line ${nm(s)} · Case ${cs} · ${P(p.x)} refusal</b><br>${F.aed(p.y)} saved by one true answer<br><small>95% interval ${F.aed(p.y - p.ci)} to ${F.aed(p.y + p.ci)}</small>`,
      onPick: x => { setQ(String(x)); ($('#chart4').querySelector('g.mark[data-x="' + x + '"]') as SVGElement | null)?.focus(); },
      note: { ship: pk.s, x: pk.q, text: `Highest: ${nm(pk.s)}, ${F.aed(pk.v)}\nat ${P(pk.q)} refusal` },
    })(w);
  });
  const updateValue = () => { lede(); pk = observations(); renderBars(); renderLines(); drawTable4(); };
  segmented($('#ccCase'), v => { cs = v; updateValue(); });
  setQ = segmented($('#ccQ'), v => { q = +v; updateValue(); });
  lede(); drawTable4();

  // ---------- 2. reliability: teaching tool + heatmap ----------
  const st = { cs: 'B', q: 0.3, ship: 'VSL-N1', b: 0.9, t: 0.6, cost: 0 };
  const cellOf = (b: number, t: number) => trustRows(st.cs, st.q, st.ship).find(x => near(x.believed, b) && near(x.true, t));
  const costIn = $<HTMLInputElement>('#callCost');
  const dots = (b: number, t: number) => {
    const n = 20, nb = Math.round(b * n), nt = Math.round(t * n);
    const row = (k: number, other: number, kind: 'bel' | 'act') => Array.from({ length: n }, (_, i) => {
      const right = i < k;
      const cls = right ? (kind === 'bel' && i >= other ? 'over' : kind === 'act' && i >= other ? 'under' : 'ok') : 'no';
      return `<i class="d ${cls}"></i>`;
    }).join('');
    const over = Math.max(0, nb - nt), under = Math.max(0, nt - nb);
    const el = $('#ccDots');
    el.innerHTML = `<p class="dk-h">Illustration: what each reliability means out of 20 answers</p><div class="dr"><span>Planner expects <b>${nb} of 20</b> to be right</span><div class="dd">${row(nb, nt, 'bel')}</div></div>
      <div class="dr"><span>On average <b>${nt} of 20</b> are right</span><div class="dd">${row(nt, nb, 'act')}</div></div>
      <p class="dk"><span><i class="d ok"></i>right</span><span><i class="d no"></i>wrong</span>${over ? `<span><i class="d over"></i>${over} fewer right than expected</span>` : ''}${under ? `<span><i class="d under"></i>${under} more right than expected</span>` : ''}</p>`;
    el.setAttribute('aria-label', `Illustration out of 20 answers: the planner expects ${nb} to be right; on average ${nt} are right.${over ? ` That is ${over} fewer right answers than expected. The illustration does not identify which answers are wrong.` : ''}${under ? ` That is ${under} more right answers than expected.` : ''}`);
  };
  const renderTool = () => {
    const c = cellOf(st.b, st.t);
    const net = c.value - st.cost, lo = net - c.ci, hi = net + c.ci;
    const sg = signOf(net, c.ci);
    dots(st.b, st.t);
    const word = sg === 'pos' ? 'Expected saving compared with not asking' : sg === 'neg' ? 'Extra expected cost compared with not asking' : 'About break-even: the interval crosses zero';
    // a loss is shown as a positive extra cost so the label and the number do not form a double negative
    const big = sg === 'neg' ? F.aed(-net) : (sg === 'zero' ? '≈ ' : '') + F.aedSigned(net);
    const ivl = sg === 'neg' ? `95% interval ${F.aed(-hi)} to ${F.aed(-lo)} extra, simulation noise only` : `95% interval ${F.aedSigned(lo)} to ${F.aedSigned(hi)}, simulation noise only`;
    $('#ccResult').innerHTML = `<span>${word}</span><b class="num ${sg}">${big}</b><small>${ivl}</small>`;
    $('#cellRead').innerHTML = `<span class="eq"><span>Value of acting on the answer, before the cost of asking (tested)</span><b>${F.aedSigned(c.value)}</b></span><span class="op" aria-label="minus">−</span><span class="eq"><span>Cost of asking (your entry)</span><b>${F.aed(st.cost)}</b></span><span class="op" aria-label="equals">=</span><span class="eq"><span>Net value after the cost of asking (derived)</span><b class="${sg}">${F.aedSigned(net)}</b></span>`;
    let why: string;
    if (Math.abs(c.value) < 1 && c.ci < 1) why = `At this belief the planner never acts on the answer, so the answer changes nothing${st.cost ? ' and only the cost of asking remains' : ''}.`;
    else if (st.b > st.t) why = 'The planner trusts the answer more than it deserves, so it acts on wrong answers as if they were right.';
    else if (st.b < st.t) why = 'The planner doubts a good answer, so it leaves part of the value unused. Safer, but wasteful.';
    else why = 'Belief matches reality: the answer is used at its true worth.';
    const beRow = be.find(b => b.case === st.cs && near(b.q, st.q) && b.ship === st.ship);
    if (beRow) why += ` Break-even for this setting: an answer acted on as certain (believed 100%) stops losing money once it is right about ${(beRow.break_even * 100).toFixed(1)}% of the time or more; this applies to this ship line and setting only (interpolated).`;
    $('#ccWhy').textContent = why;
    $('#ccSetting').innerHTML = `Setting: <b>ship line ${nm(st.ship)}</b> · Case ${st.cs} · ${P(st.q)} refusal <span>(change it in the full grid below)</span>`;
  };
  const max5 = () => Math.max(...trustRows(st.cs, st.q, st.ship).map(t => Math.abs(t.value)), 1);
  let setB: (v: string, fire?: boolean) => void = () => {}, setT: (v: string, fire?: boolean) => void = () => {};
  const renderHeat = mountW($('#chart5'), w => trustHeat({
    rows: believedVals.slice().reverse(), cols: trueVals,
    cell: (b, t) => { const c = cellOf(b, t); return c ? { v: c.value - st.cost, ci: c.ci } : null; },
    picked: [st.b, st.t], max: max5(), fmt: v => F.aedSigned(v).replace('AED ', ''), short: aedK, uid: 'cc5',
    onPick: (b, t) => { setB(String(b), false); setT(String(t), false); st.b = b; st.t = t; update(); ($('#chart5').querySelector(`g.cell[data-b="${b}"][data-t="${t}"]`) as SVGElement | null)?.focus(); },
  })(w));
  const drawTable5 = () => {
    const t = $('#table5'); t.innerHTML = '';
    t.appendChild(table(believedVals.slice().reverse(), [
      { h: 'Believed ↓ / actual →', v: b => P(b) },
      ...trueVals.map(tv => ({ h: P(tv), v: (b: number) => { const c = cellOf(b, tv); return c ? `${F.int(c.value)} ± ${F.int(c.ci)}` : 'not tested'; }, n: true })),
    ], `Model value of asking ${nm(st.ship)} in AED (before the cost of asking), Case ${st.cs}, ${P(st.q)} refusal`));
    $('#ccHeatSub').textContent = `Ship line ${nm(st.ship)}, Case ${st.cs}, ${P(st.q)} refusal. Rows: how reliable the planner believes the answer is. Columns: how reliable it actually is. Each cell is the expected saving (+) or extra cost (−) in AED compared with not asking${st.cost ? `, minus your cost of asking (${F.aed(st.cost)})` : ''}. Select a cell to load it into the tool above.`;
  };
  const update = () => { renderTool(); renderHeat(); };
  setB = segmented($('#ccBel'), v => { st.b = +v; update(); });
  setT = segmented($('#ccTrue'), v => { st.t = +v; update(); });
  const setCost = (v: number, write = true) => { st.cost = Math.max(0, Math.min(10000, Math.round(v) || 0)); if (write) costIn.value = String(st.cost); update(); drawTable5(); };
  costIn.addEventListener('input', () => setCost(+costIn.value, false));
  costIn.addEventListener('change', () => setCost(+costIn.value));
  $('#ccCostDn').addEventListener('click', () => setCost(st.cost - 100));
  $('#ccCostUp').addEventListener('click', () => setCost(st.cost + 100));
  segmented($('#ccTCase'), v => { st.cs = v; update(); drawTable5(); });
  segmented($('#ccTQ'), v => { st.q = +v; update(); drawTable5(); });
  segmented($('#ccTShip'), v => { st.ship = v; update(); drawTable5(); });
  renderTool(); drawTable5();

  // ---------- 3. break-even ----------
  const beTip = (b: any) => `<b>Case ${b.case} · ship line ${nm(b.ship)} · ${P(b.q)} refusal</b><br>Break-even reliability ${(b.break_even * 100).toFixed(1)}% (interpolated)<br><small>Value if the answer is always true: ${F.aed(b.value_if_true)}</small>`;
  const beLabel = (b: any) => `Case ${b.case}, ${P(b.q)} refusal, ship line ${nm(b.ship)}: break-even ${(b.break_even * 100).toFixed(1)}%`;
  mountW($('#ccRange'), rangeStrip(be.map(b => ({ v: b.break_even, ship: b.ship, label: beLabel(b), tip: beTip(b) })), { lo: beMin, hi: beMax, rangeLabel: `${P(beMin)} to ${P(beMax)}` }));
  mountW($('#chart6'), breakEvenPanels(be.map(b => ({ caseId: b.case, q: b.q, ship: b.ship, v: b.break_even, tip: beTip(b), label: beLabel(b) }))));
  $('#table6').appendChild(table(be, [
    { h: 'Case', v: b => b.case }, { h: 'Refusal rate', v: b => P(b.q), n: true },
    { h: 'Ship line', v: b => nm(b.ship) }, { h: 'Break-even reliability', v: b => (b.break_even * 100).toFixed(1) + '%', n: true },
    { h: 'Value if always true (AED)', v: b => F.int(b.value_if_true), n: true },
  ], `Break-even reliability, ${be.length} settings`));

  // ---------- 4. waiting cost ----------
  const dRows = E.exp2.delay as any[];
  const dSeries = ['B', 'A'].map(c => ({ caseId: c, pts: dRows.filter(d => d.case === c).sort((a, b) => a.q - b.q).map(d => ({ x: d.q, y: d.threshold, ship: dShip(d) })) }));
  mountW($('#chart7'), delayLines(dSeries, { sel: 0.3, tip: (c, p) => `<b>Case ${c} · ${P(p.x)} refusal</b><br>Asking ${nm(p.ship)} stops paying if the chance of losing the booking while waiting exceeds ${(p.y * 100).toFixed(1)}%` }));
  $('#table7').appendChild(table(dRows.slice().sort((a, b) => a.case.localeCompare(b.case) || a.q - b.q), [
    { h: 'Case', v: d => d.case }, { h: 'Refusal rate', v: d => P(d.q), n: true }, { h: 'Ship line asked (best single)', v: d => nm(dShip(d)) },
    { h: 'Stops paying above', v: d => (d.threshold * 100).toFixed(1) + '%', n: true },
  ], 'Chance of losing the booking at which asking stops paying'));
}
