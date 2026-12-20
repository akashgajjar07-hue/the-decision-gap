// Experiment 2: One Phone Call. The maritime scene, the ship-line explorer and the headline
// comparison (expected cost without asking vs with a truthful answer from N1).
// Every result number is read from the evidence file at runtime. The charts below this block
// (carrier value, reliability, break-even) live in callcharts.ts.
import ev from '../data/evidence.json';
import { $, $$, fmt, segmented, table, reduceMotion } from '../lib/dom';
import { drawScene, SHIP_BOXES, type Ship, type Route } from './maritime-scene';

const E = ev as any;
const SHIPS: Ship[] = ['VSL-N1', 'VSL-S1', 'VSL-S2'];
const short = (s: string) => s.replace('VSL-', '');
// evidence.json stores AED values to one decimal, so a stored x.5 is a tie (e.g. S1 at Case B 30%:
// source 1200.489 -> stored 1200.5). Rounding ties half to even avoids the double-rounding drift
// (1,201) and agrees with the registered value (1,200). Used for every AED figure in this block.
const rnd = (v: number) => { const r = Math.round(v); return Math.abs(v - Math.trunc(v)) === 0.5 && r % 2 !== 0 ? r - (r > v ? 1 : -1) : r; };
const aed = (v: number) => fmt.aed(rnd(v));
const int = (v: number) => fmt.int(rnd(v));
const CASE = 'B', Q = 0.3;   // the headline setting named in the owner's brief
const info = (cs: string, q: number, what: string) => (E.exp2.information as any[]).find(r => r.case === cs && Math.abs(r.q - q) < 1e-9 && r.what === what);

// The plan column records the best plan WITHOUT an answer (run_exp2.py: plan = pol(case, base)).
// It is the same on every "ask" row of a setting. Re-planned routes after an answer are not recorded.
export function parsePlan(p: string | null) {
  if (!p) return null;
  const route: Record<string, Route> = {};
  for (const m of p.matchAll(/'(K\d)': '(\w+)'/g)) route[m[1]] = m[2] as Route;
  const a = p.match(/'A_drill': (\d+)/), c = p.match(/'C_LED': (\d+)/);
  return { route, air: { drill: a ? +a[1] : 0, led: c ? +c[1] : 0 } };
}
const planFor = (cs: string, q: number) => parsePlan(info(cs, q, 'ask VSL-N1')?.plan ?? null);

// Scenario inputs (assumed, not results): which ship line carries which container, what it holds and
// where it is. Source: Project 04 case file at engine commit dd92913; the ship-to-container mapping is
// printed in this project's rerun log (evidence_package/rerun_outputs/exp2.log, line 1).
const BOX: Record<string, { ship: Ship; cargo: string }> = {
  K1: { ship: 'VSL-N1', cargo: 'drill kits' },
  K2: { ship: 'VSL-S1', cargo: 'tile adhesive' },
  K3: { ship: 'VSL-S1', cargo: 'tile adhesive' },
  K4: { ship: 'VSL-S2', cargo: 'LED panels' },
  K5: { ship: 'VSL-N1', cargo: 'drill kits and LED panels' },
};
// Khor Fakkan truck slots open to the five decisions (Project 04 case file: 3 in Case A; in Case B one of
// the 3 is taken by the fixed box K7).
const SLOTS = { A: 3, B: 2 };
const SHIP_WHERE: Record<Ship, string> = { 'VSL-N1': 'at anchor outside the strait', 'VSL-S1': 'still on its way to the Gulf of Oman', 'VSL-S2': 'at anchor outside the strait' };

const ICON = {
  clock: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.5V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  arrow: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h10M8.5 4.2 12.3 8l-3.8 3.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plane: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 9.2 14 5.6c.9-.3 1.3.9.4 1.3L9.6 9l-1.9 4.2H6.2l.9-3.4-3 .9-1 1.4H2l.6-2Z" fill="currentColor"/></svg>',
  phone: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 1.8 6 4.6 4.8 6.2a8 8 0 0 0 5 5l1.6-1.2 2.8 1.8-.8 2.2C6.8 14 2 9.2 2 2.6Z" fill="currentColor"/></svg>',
};

export function initSea() {
  const root = $('#seaApp'); if (!root) return;
  const base = E.exp2.base[`${CASE}|${Q}`];
  const plan = planFor(CASE, Q);
  if (base == null || !plan) throw new Error('One Phone Call: headline setting missing from evidence.json');
  const val = (sh: Ship) => info(CASE, Q, 'ask ' + sh);
  const n1 = val('VSL-N1');
  const baseR = rnd(base), n1R = rnd(n1.value);
  const implied = (sh: Ship) => baseR - rnd(val(sh).value);   // derived: rounded baseline minus rounded saving
  const qPct = Math.round(Q * 100) + '%';
  const slotsA = SLOTS.A, slotsB = SLOTS.B;

  let selected: Ship = 'VSL-N1';
  let asked: Ship | null = null;

  root.innerHTML = `
    <div class="sea-top">
      <div class="sea-intro">
        <p class="sea-eyebrow">The situation <span class="illus-tag">Illustrative geography, not to scale</span></p>
        <p class="sea-lede">Five containers of the importer’s stock (K1 to K5) sit on three ship lines. For each, the plan decides: <strong class="w">wait</strong> for the home port, or <strong class="d">divert</strong> to Khor Fakkan and truck it in. A diversion only happens if the ship line agrees.</p>
      </div>
      <div class="sea-ctl">
        <span class="sea-ctl-l" id="seaPlanL">Plan shown</span>
        <div class="seg sea-seg" role="group" aria-labelledby="seaPlanL" id="seaPlan">
          <button type="button" data-v="none" aria-pressed="true">Without asking</button>
          ${SHIPS.map(s => `<button type="button" data-v="${s}" aria-pressed="false">${ICON.phone}Answer from ${short(s)}</button>`).join('')}
        </div>
        <p class="sea-cost" id="seaCost" aria-live="polite"></p>
      </div>
    </div>
    <figure class="sea-stage">
      <div class="sea-scene" id="seaScene" role="img"></div>
      <figcaption class="sea-legend">
        <span><i class="lg-wait">${ICON.clock}</i>Wait for the home port</span>
        <span><i class="lg-div">${ICON.arrow}</i>Divert to Khor Fakkan</span>
        <span><i class="lg-q">?</i>Ship line may refuse (the box then waits)</span>
        <span><i class="lg-k">✓</i>Answer known before committing</span>
        <span><i class="lg-air">${ICON.plane}</i>Flown in</span>
        <span><i class="lg-harm"></i>Disruption</span>
      </figcaption>
    </figure>
    <div class="sea-explore">
      <div class="sea-pick">
        <p class="sea-pick-l" id="seaShipL">Select a ship line</p>
        <div class="sea-ships" role="group" aria-labelledby="seaShipL" id="seaShips">
          ${SHIPS.map(s => `<button type="button" data-v="${s}" aria-pressed="${s === selected}"><b>Ship line ${short(s)}</b><span>carries ${SHIP_BOXES[s].join(' and ')}</span></button>`).join('')}
        </div>
        <div class="sea-plan" id="seaPlanStrip"></div>
      </div>
      <div class="sea-detail" id="seaDetail" aria-live="polite"></div>
    </div>
    <section class="sea-verdict surface-light" aria-labelledby="seaVerdictT"></section>
    <details class="sea-more">
      <summary>Routes and air freight in every tested setting</summary>
      <div class="sea-more-in">
        <p>Each row is the best plan the model finds <em>without</em> asking, for that case and refusal rate. When an answer is known the model plans again for that answer; those re-planned routes are not in the published outputs, so they are not shown here or on the map.</p>
        <div class="tbl-wrap" id="seaTable"></div>
        <p class="sea-src">Source: exp2_rows.csv, part “information” (plan and base columns). Model: Project 04 engine at commit dd92913, ${E.exp2.batches} batches of 2,000 fresh scoring draws. Ship lines, containers, cargo and truck slots are assumed inputs from Project 04’s case file; the ship-to-container mapping is printed in the rerun log (exp2.log). Positions on the map are illustrative, not real geography or live shipping.</p>
      </div>
    </details>
    <p class="sea-next">Is N1 always the best call? The charts below compare the three ship lines at every tested refusal rate, then ask what happens when the answer might be wrong.</p>`;

  // ---------- headline comparison (fixed on the brief's setting) ----------
  const ver = $('.sea-verdict', root);
  const lo = n1.value - n1.ci, hi = n1.value + n1.ci;
  const impN1 = implied('VSL-N1');
  ver.innerHTML = `
    <div class="sv-head">
      <p class="eyebrow-ink">Is the call worth it?</p>
      <h3 id="seaVerdictT"><span class="sv-num">AED <span data-check="E2-02">${int(n1.value)}</span></span> <span class="sv-what">the gross expected value of one truthful answer from ship line N1</span></h3>
      <p class="sv-ci">95% interval ${aed(lo)} to ${aed(hi)}, simulation noise only.</p>
    </div>
    <div class="sv-bars" role="img" aria-label="Expected cost without asking ${aed(baseR)}. Implied expected cost with a truthful answer from N1 about ${aed(impN1)}. The gap, ${aed(n1R)}, is the value of the answer.">
      <div class="sv-row">
        <p class="sv-l"><b>Without asking</b><span>expected cost</span></p>
        <div class="sv-track"><div class="sv-bar base" style="--w:1"><span class="sv-gap" style="--g:${(n1R / baseR).toFixed(4)}"></span></div></div>
        <p class="sv-v num">${aed(baseR)}</p>
      </div>
      <div class="sv-row">
        <p class="sv-l"><b>With a truthful answer from N1</b><span>implied, derived from the two numbers</span></p>
        <div class="sv-track"><div class="sv-bar ask" style="--w:${(impN1 / baseR).toFixed(4)}"></div></div>
        <p class="sv-v num">about ${aed(impN1)}</p>
      </div>
      <div class="sv-gaprow"><span></span><div class="sv-gapnote" style="--w:${(impN1 / baseR).toFixed(4)}"><i class="sv-brk"></i></div><p class="sv-gaptext"><b>${aed(n1R)}</b> the gap: what the answer is worth</p></div>
      <p class="sv-axis" aria-hidden="true">Bars start at AED 0, drawn to scale</p>
    </div>
    <ul class="sv-assume" aria-label="Assumptions">
      <li><b>Case B</b></li>
      <li><b>${qPct}</b> chance a ship line refuses a diversion</li>
      <li>Simulated <b>expected</b> costs</li>
      <li><b>Before</b> the cost and the delay of asking</li>
    </ul>
    <p class="sv-cases"><b>Case A or Case B?</b> In Case A the five containers share ${slotsA} Khor Fakkan truck slots. Case B, shown here, adds two fixed boxes, one already inside the Gulf and one its carrier lands at Khor Fakkan, which leaves ${slotsB} slots for the five decisions.</p>
    <p class="sv-foot">Implied cost = ${aed(baseR)} minus ${aed(n1R)} (both rounded). Expected cost is averaged over many simulated futures; it is not a cash saving. <span class="ev conf">Confirmatory in a limited sense</span></p>`;

  // ---------- all-settings plan table ----------
  const rows = (['B', 'A'] as const).flatMap(cs => [...new Set((E.exp2.information as any[]).filter(r => r.case === cs && r.plan).map(r => r.q as number))].sort((a, b) => a - b).map(q => ({ cs, q, p: planFor(cs, q)! })));
  const tagR = (v: Route) => v === 'KF' ? '<span class="rt d">Divert</span>' : '<span class="rt w">Wait</span>';
  $('#seaTable', root).appendChild(table(rows, [
    { h: 'Setting', v: r => `Case ${r.cs}, ${Math.round(r.q * 100)}% refusal${r.cs === CASE && Math.abs(r.q - Q) < 1e-9 ? ' <span class="here">shown above</span>' : ''}` },
    ...['K1', 'K2', 'K3', 'K4', 'K5'].map(k => ({ h: `${k} <small>on ${short(BOX[k].ship)}</small>`, v: (r: any) => tagR(r.p.route[k]) })),
    { h: 'Drill kits by air', v: r => int(r.p.air.drill), n: true },
    { h: 'LED panels by air', v: r => int(r.p.air.led), n: true },
    { h: 'Expected cost without asking', v: r => aed(E.exp2.base[`${r.cs}|${r.q}`]), n: true },
  ], 'Plan without asking: routes and air freight in every tested setting'));

  // ---------- dynamic parts ----------
  const scene = $('#seaScene', root);
  const costEl = $('#seaCost', root), detail = $('#seaDetail', root), strip = $('#seaPlanStrip', root);

  const renderScene = () => {
    const w = scene.clientWidth, narrow = w < 620, compact = w < 1000;
    drawScene(scene, { route: plan.route, air: plan.air, asked, selected, narrow, compact }, sh => setShip(sh));
    const divs = Object.keys(plan.route).filter(k => plan.route[k] === 'KF');
    scene.setAttribute('aria-label', 'Illustrative map, not to scale. Three ship lines carry five containers while a disruption closes the strait. ' +
      `In the plan without asking, ${divs.join(' and ')} divert to Khor Fakkan, the others wait for the home port, and ${plan.air.drill} drill kits are flown in. ` +
      (asked ? `Ship line ${short(asked)}’s answer is known before committing.` : 'Any ship line may refuse a diversion.') + ` Ship line ${short(selected)} is selected.`);
  };

  const renderCost = () => {
    costEl.innerHTML = asked
      ? `<span>Expected cost with ${short(asked)}’s truthful answer</span><b class="num">about ${aed(implied(asked))}</b><small>implied: ${aed(baseR)} minus ${aed(rnd(val(asked).value))}</small>`
      : `<span>Expected cost, planning without asking</span><b class="num">${aed(baseR)}</b><small>Case B, ${qPct} refusal, simulated</small>`;
    costEl.classList.toggle('asked', !!asked);
  };

  const renderStrip = () => {
    strip.innerHTML = `<p class="sea-strip-l">${asked ? `Starting plan, with ${short(asked)}’s answer now known` : 'The plan without asking'}</p><ol>` +
      Object.keys(BOX).map(k => {
        const b = BOX[k], r = plan.route[k], on = b.ship === selected, known = asked === b.ship;
        const state = r === 'KF'
          ? `<span class="st d">${ICON.arrow}Divert</span>${known ? '<span class="q k">✓ known</span>' : `<span class="q">? may refuse</span>`}`
          : `<span class="st w">${ICON.clock}Wait</span>`;
        return `<li class="${on ? 'on' : ''}" data-ship="${b.ship}"><b class="kk">${k}</b><span class="by">${short(b.ship)} · ${b.cargo}</span>${state}</li>`;
      }).join('') +
      `<li class="air"><b class="kk">${ICON.plane}</b><span class="by">by air</span><span class="st a">${int(plan.air.drill)} drill kits</span><span class="q n">${int(plan.air.led)} LED panels</span></li></ol>`;
    $$<HTMLElement>('li[data-ship]', strip).forEach(li => li.addEventListener('click', () => setShip(li.dataset.ship as Ship)));
  };

  const renderDetail = () => {
    const sh = selected, name = short(sh), r = val(sh), boxes = SHIP_BOXES[sh];
    const div = boxes.filter(k => plan.route[k] === 'KF'), wait = boxes.filter(k => plan.route[k] === 'WAIT');
    const isAsked = asked === sh;
    const best = SHIPS.reduce((a, b) => (val(b).value > val(a).value ? b : a));
    const rowsH = boxes.map(k => {
      const kf = plan.route[k] === 'KF';
      return `<li><b class="kk">${k}</b><span class="by">${BOX[k].cargo}</span>${kf ? `<span class="st d">${ICON.arrow}Divert to Khor Fakkan</span>` : `<span class="st w">${ICON.clock}Wait for the home port</span>`}</li>`;
    }).join('');
    const risk = div.length
      ? (isAsked
        ? `<p class="sd-branch"><span class="k">✓ Answer known before committing.</span> If ${name} says <b>yes</b>, its diversions are accepted for certain. If it says <b>no</b>, ${boxes.join(' and ')} can only wait. Either way the model plans again for that answer; those re-planned routes are not in the published outputs.</p>`
        : `<p class="sd-branch"><span class="q">? Not known yet.</span> The plan asks ${name} to divert ${div.join(' and ')}. In ${qPct} of simulated futures a ship line refuses, and the box falls back to waiting.</p>`)
      : `<p class="sd-branch">${isAsked ? '<span class="k">✓ Answer known before committing.</span> ' : ''}${wait.join(' and ')} ${wait.length > 1 ? 'wait' : 'waits'} in the plan without asking, so ${name}’s answer only pays if a <b>yes</b> makes diverting ${wait.length > 1 ? 'one of them' : 'it'} worth a truck slot.</p>`;
    const drills = boxes.filter(k => /drill/.test(BOX[k].cargo));
    const airNote = drills.length ? `<p class="sd-air">${ICON.plane}<span>The plan also flies in ${int(plan.air.drill)} drill kits, the product ${drills.join(' and ')} ${drills.length > 1 ? 'carry' : 'carries'}.</span></p>` : '';
    detail.innerHTML = `
      <p class="sd-h"><b>Ship line ${name}</b><span>${SHIP_WHERE[sh]}</span></p>
      <ul class="sd-boxes">${rowsH}</ul>
      ${risk}${airNote}
      <div class="sd-val"><span>A truthful answer from ${name} is worth</span><b class="num">${aed(r.value)}</b><small>95% interval ${aed(r.value - r.ci)} to ${aed(r.value + r.ci)} · ${sh === best ? 'the most valuable of the three calls here' : `less than asking ${short(best)}`}</small></div>
      <button type="button" class="btn small ${isAsked ? 'ghost' : 'primary'} sd-ask">${isAsked ? 'Back to the plan without asking' : `${ICON.phone}Show the plan with ${name}’s answer`}</button>`;
    $('.sd-ask', detail).addEventListener('click', () => { setPlan(isAsked ? 'none' : sh); $<HTMLButtonElement>('.sd-ask', detail).focus({ preventScroll: true }); });
  };

  const renderAll = () => { renderScene(); renderCost(); renderStrip(); renderDetail(); };

  const setShipSeg = segmented($('#seaShips', root), v => { selected = v as Ship; renderAll(); });
  const setPlan = segmented($('#seaPlan', root), v => { asked = v === 'none' ? null : v as Ship; if (asked) { selected = asked; setShipSeg(selected, false); } renderAll(); });
  function setShip(sh: Ship) { setShipSeg(sh); }

  renderAll();
  let rw = scene.clientWidth;
  new ResizeObserver(() => { const w = scene.clientWidth; if (Math.abs(w - rw) > 24) { rw = w; renderScene(); } }).observe(scene);
  if (reduceMotion()) root.classList.add('still');
}
