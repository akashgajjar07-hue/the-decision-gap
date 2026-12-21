// Experiment 2: One Phone Call. The Maritime Decision Observatory: a real-coastline map, a
// container-level decision ledger synchronised with it, the two answer branches when a carrier is
// asked, and the headline comparison (expected cost without asking vs with a truthful answer from N1).
// Every result number is read from the evidence file at runtime. The charts below this block
// (carrier value, reliability, break-even) live in callcharts.ts.
import ev from '../data/evidence.json';
import { $, $$, fmt, segmented, table, reduceMotion, observeLayout } from '../lib/dom';
import { drawMap, shipSide, SHIPS, SHIP_BOXES, short, type Ship, type Route } from './maritime-map';

const E = ev as any;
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

// Scenario inputs (assumed, not results): which ship line carries which container and what it holds.
// Source: Project 04 case file at engine commit dd92913; the ship-to-container mapping is printed in this
// project's rerun log (evidence_package/rerun_outputs/exp2.log, line 1).
const BOX: Record<string, { ship: Ship; cargo: string }> = {
  K1: { ship: 'VSL-N1', cargo: 'drill kits' },
  K2: { ship: 'VSL-S1', cargo: 'tile adhesive' },
  K3: { ship: 'VSL-S1', cargo: 'tile adhesive' },
  K4: { ship: 'VSL-S2', cargo: 'LED panels' },
  K5: { ship: 'VSL-N1', cargo: 'drill kits and LED panels' },
};
const KS = Object.keys(BOX);
// Khor Fakkan truck slots (Project 04 case file): 3 in Case A; in Case B one of the 3 is taken by the fixed box K7.
const SLOTS_TOTAL = 3, SLOTS = { A: 3, B: 2 };

const ICON = {
  clock: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4.5V8l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  arrow: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 8h10M8.5 4.2 12.3 8l-3.8 3.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plane: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 9.2 14 5.6c.9-.3 1.3.9.4 1.3L9.6 9l-1.9 4.2H6.2l.9-3.4-3 .9-1 1.4H2l.6-2Z" fill="currentColor"/></svg>',
  phone: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.2 1.8 6 4.6 4.8 6.2a8 8 0 0 0 5 5l1.6-1.2 2.8 1.8-.8 2.2C6.8 14 2 9.2 2 2.6Z" fill="currentColor"/></svg>',
  yes: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8.4 3.2 3.1L13 4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  no: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
};
const list = (a: string[]) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const verb = (a: unknown[], one: string, many: string) => a.length > 1 ? many : one;
const strip = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

export function initSea() {
  const root = $('#seaApp'); if (!root) return;
  const base = E.exp2.base[`${CASE}|${Q}`];
  const plan = planFor(CASE, Q);
  if (base == null || !plan) throw new Error('One Phone Call: headline setting missing from evidence.json');
  const val = (sh: Ship) => info(CASE, Q, 'ask ' + sh);
  const n1 = val('VSL-N1');
  const baseR = rnd(base), n1R = rnd(n1.value);
  const implied = (sh: Ship) => baseR - rnd(val(sh).value);   // derived: rounded baseline minus rounded saving
  const qN = Math.round(Q * 100), qPct = qN + '%';
  const divAll = KS.filter(k => plan.route[k] === 'KF');

  let asked: Ship | null = null;

  root.innerHTML = `
    <div class="mo-top">
      <div class="mo-intro">
        <p class="mo-eyebrow">Maritime decision observatory <span class="illus-tag">Fictional importer · illustrative positions</span></p>
        <p class="mo-lede">The strait is closed. Five of the importer’s containers (<b>K1 to K5</b>) are on three ship lines. For each one the plan chooses: <strong class="w">wait</strong> for the home port, or <strong class="d">divert</strong> to Khor Fakkan and truck it in. A diversion happens only if that ship line accepts, and in ${qPct} of simulated futures a ship line refuses.</p>
      </div>
      <div class="mo-ctl">
        <span class="mo-ctl-l" id="seaPlanL">Plan shown</span>
        <div class="seg mo-seg" role="group" aria-labelledby="seaPlanL" id="seaPlan">
          <button type="button" data-v="none" aria-pressed="true">Without asking</button>
          ${SHIPS.map(s => `<button type="button" data-v="${s}" aria-pressed="false">${ICON.phone}Ask ${short(s)}</button>`).join('')}
        </div>
        <p class="mo-cost" id="seaCost" aria-live="polite"></p>
      </div>
    </div>
    <div class="mo-obs">
      <figure class="mo-figure">
        <div class="mo-map" id="seaMap"></div>
        <figcaption class="mo-legend">
          <span><i class="lg-unc" aria-hidden="true"></i>Diversion the ship line may refuse (?)</span>
          <span><i class="lg-conf" aria-hidden="true"></i>Diversion confirmed, if the answer is yes (✓)</span>
          <span><i class="lg-wait" aria-hidden="true"></i>Waiting, then to the home port</span>
          <span><i class="lg-harm" aria-hidden="true"></i>Disruption</span>
          <span><i class="lg-fixed" aria-hidden="true"></i>Fixed box, not a decision</span>
        </figcaption>
        <p class="mo-note"><b>Real coastline</b> (Natural Earth, public domain). <b>Fictional importer, ships and positions:</b> illustrative, not tracking data. Ships are not to scale.</p>
      </figure>
      <div class="mo-ledger">
        <div class="mo-ledger-h"><p class="mo-ledger-t" id="seaLedgerT">Container ledger</p><p class="mo-ledger-s" id="seaLedgerS" aria-live="polite"></p></div>
        <table class="mo-tbl" aria-labelledby="seaLedgerT" id="seaLedger"></table>
        <p class="mo-slots" id="seaSlots"></p>
      </div>
    </div>
    <section class="mo-branch" id="seaBranch" aria-live="polite" aria-labelledby="seaBranchT"></section>
    <section class="sea-verdict surface-light" aria-labelledby="seaVerdictT"></section>
    <details class="sea-more">
      <summary>Routes and air freight in every tested setting</summary>
      <div class="sea-more-in">
        <p>Each row is the best plan the model finds <em>without</em> asking, for that case and refusal rate. When an answer is known the model plans again for that answer; those re-planned routes are not in the published outputs, so they are not shown here or on the map.</p>
        <div class="tbl-wrap" id="seaTable"></div>
        <p class="sea-src">Source: exp2_rows.csv, part “information” (plan and base columns). Model: Project 04 engine at commit dd92913, ${E.exp2.batches} batches of 2,000 fresh scoring draws. Ship lines, containers, cargo and truck slots are assumed inputs from Project 04’s case file; the ship-to-container mapping is printed in the rerun log (exp2.log). Coastline: Natural Earth 1:10m (public domain). Ship positions, the anchorage, the routes and the home port’s position are illustrative, not live shipping.</p>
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
    <div class="sv-bars" role="img" aria-label="Expected cost without asking ${aed(baseR)}. Implied expected cost with a truthful answer from N1 about ${aed(impN1)}. The gap, ${aed(n1R)}, is the gross expected value of the answer.">
      <div class="sv-row">
        <p class="sv-l"><b>Without asking</b><span>expected cost</span></p>
        <div class="sv-track"><div class="sv-bar base" style="--w:1"><span class="sv-gap" style="--g:${(n1R / baseR).toFixed(4)}"></span></div></div>
        <p class="sv-v num">${aed(baseR)}</p>
      </div>
      <div class="sv-row">
        <p class="sv-l"><b>With a truthful answer from N1</b><span>implied expected cost, derived</span></p>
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
    <p class="sv-cases"><b>Case A or Case B?</b> In Case A the five containers share ${SLOTS.A} Khor Fakkan truck slots. Case B, shown here, adds two fixed boxes, K6 already inside the Gulf and K7 that its carrier lands at Khor Fakkan, which leaves ${SLOTS.B} slots for the five decisions.</p>
    <p class="sv-foot">Implied cost = ${aed(baseR)} minus ${aed(n1R)} (both rounded), derived. Expected cost averages both answers over many simulated futures; it is not a cash saving and not the cost under either answer. <span class="ev conf">Confirmatory in a limited sense</span></p>`;

  // ---------- all-settings plan table ----------
  const rows = (['B', 'A'] as const).flatMap(cs => [...new Set((E.exp2.information as any[]).filter(r => r.case === cs && r.plan).map(r => r.q as number))].sort((a, b) => a - b).map(q => ({ cs, q, p: planFor(cs, q)! })));
  const tagR = (v: Route) => v === 'KF' ? '<span class="rt d">Divert</span>' : '<span class="rt w">Wait</span>';
  $('#seaTable', root).appendChild(table(rows, [
    { h: 'Setting', v: r => `Case ${r.cs}, ${Math.round(r.q * 100)}% refusal${r.cs === CASE && Math.abs(r.q - Q) < 1e-9 ? ' <span class="here">shown above</span>' : ''}` },
    ...KS.map(k => ({ h: `${k} <small>on ${short(BOX[k].ship)}</small>`, v: (r: any) => tagR(r.p.route[k]) })),
    { h: 'Drill kits by air', v: r => int(r.p.air.drill), n: true },
    { h: 'LED panels by air', v: r => int(r.p.air.led), n: true },
    { h: 'Expected cost without asking', v: r => aed(E.exp2.base[`${r.cs}|${r.q}`]), n: true },
  ], 'Plan without asking: routes and air freight in every tested setting'));

  // ---------- dynamic parts ----------
  const mapEl = $('#seaMap', root), costEl = $('#seaCost', root), branch = $('#seaBranch', root);
  const ledger = $('#seaLedger', root), ledgerS = $('#seaLedgerS', root), slotsEl = $('#seaSlots', root);

  // highlight sync between the ledger and the map (classes only, so focus is never lost)
  let hl: string | null = null;
  const setHl = (k: string | null) => {
    hl = k;
    if (k) root.setAttribute('data-hl', k); else root.removeAttribute('data-hl');
    $$<HTMLElement>('[data-hlkey]', root).forEach(el => el.classList.toggle('is-hl', !!k && el.dataset.hlkey === k));
  };
  const bindHl = (el: HTMLElement, key: string) => {
    el.dataset.hlkey = key;
    el.addEventListener('mouseenter', () => setHl(key)); el.addEventListener('mouseleave', () => setHl(null));
    el.addEventListener('focus', () => setHl(key)); el.addEventListener('blur', () => setHl(null));
  };

  let narrow = false;
  const renderMap = () => {
    narrow = mapEl.clientWidth < 640;
    const d = drawMap({ route: plan.route, air: plan.air, asked, narrow });
    const [vx, vy, vw, vh] = d.view;
    const waits = KS.filter(k => plan.route[k] === 'WAIT');
    const askedDiv = asked ? SHIP_BOXES[asked].filter(k => plan.route[k] === 'KF') : [];
    const alt = `Map of the southern Gulf, the Strait of Hormuz and the Gulf of Oman with the real coastline; the importer, ships and positions are illustrative. ` +
      `A disruption closes the strait. Ship line N1 (K1, K5) and ship line S2 (K4) are at anchor outside the strait, near Khor Fakkan; ship line S1 (K2, K3) is still on its way across the Gulf of Oman. ` +
      `K6 is already inside the Gulf and K7 has been landed at Khor Fakkan by its carrier; both are fixed, not decisions. ` +
      `In the plan without asking, ${list(divAll)} divert to Khor Fakkan and go on by truck, ${list(waits)} wait at anchor for the home port, and ${int(plan.air.drill)} drill kits and ${int(plan.air.led)} LED panels go by air. ` +
      (asked
        ? `Ship line ${short(asked)} has been asked. If it says yes, ${askedDiv.length ? list(askedDiv) + '’s diversion is confirmed' : 'its boxes could divert with no risk of refusal'}; if it says no, ${list(SHIP_BOXES[asked])} wait. Asking does not make it accept. Diversions on the other ship lines may still be refused.`
        : `Every planned diversion may be refused by its ship line, in which case the box waits.`);
    mapEl.innerHTML = `<svg class="mo-svg" viewBox="${vx} ${vy} ${vw} ${vh}" role="img" aria-label="${alt.replace(/"/g, '&quot;')}" preserveAspectRatio="xMidYMid meet">${d.svg}</svg>` +
      `<div class="mo-pins">${d.pins.map(p => {
        const style = `left:${((p.x - vx) / vw * 100).toFixed(2)}%;top:${((p.y - vy) / vh * 100).toFixed(2)}%`;
        const cls = `mo-pin ${p.cls} at-${p.place ?? 'center'}${p.wide ? ' wide' : ''}`;
        if (p.cls.startsWith('ship')) return `<button type="button" class="${cls}" style="${style}" data-ship="${p.ship}" aria-label="${p.label}" aria-pressed="${asked === p.ship}">${p.html}</button>`;
        if (p.group) return `<span class="${cls}" style="${style}" data-grp="${p.group}" tabindex="0" role="note" aria-label="${p.label ? p.label + ': ' : ''}${strip(p.html)}">${p.html}</span>`;
        return `<span class="${cls}" style="${style}"${p.ship ? ` data-ship="${p.ship}"` : ''} aria-hidden="true">${p.html}</span>`;
      }).join('')}</div>`;
    mapEl.style.aspectRatio = `${vw} / ${vh}`;
    $$<HTMLButtonElement>('.mo-pin.ship', mapEl).forEach(b => {
      const k = b.dataset.ship as Ship;
      bindHl(b, k);
      b.addEventListener('click', () => { setPlan(asked === k ? 'none' : k); $<HTMLButtonElement>(`.mo-pin.ship[data-ship="${k}"]`, mapEl)?.focus({ preventScroll: true }); });
    });
    $$<HTMLElement>('.mo-pin[data-grp]', mapEl).forEach(el => bindHl(el, el.dataset.grp!));
    // keep every label inside the map box
    const box = mapEl.getBoundingClientRect();
    $$<HTMLElement>('.mo-pin', mapEl).forEach(el => {
      const r = el.getBoundingClientRect(); if (!r.width) return;
      let dx = 0, dy = 0;
      if (r.left < box.left + 4) dx = box.left + 4 - r.left; else if (r.right > box.right - 4) dx = box.right - 4 - r.right;
      if (r.top < box.top + 4) dy = box.top + 4 - r.top; else if (r.bottom > box.bottom - 4) dy = box.bottom - 4 - r.bottom;
      if (dx || dy) el.style.translate = `${dx.toFixed(0)}px ${dy.toFixed(0)}px`;
    });
    if (hl) setHl(hl);
  };

  const answerCell = (k: string) => {
    const b = BOX[k], kf = plan.route[k] === 'KF', sh = short(b.ship);
    if (asked === b.ship) return `<span class="ans two"><span class="y">${ICON.yes}Yes: ${kf ? 'diversion confirmed' : 'could divert*'}</span><span class="n">${ICON.no}No: waits</span></span>`;
    return kf ? `<span class="ans unc"><b aria-hidden="true">?</b>Needs ${sh} to accept</span>` : `<span class="ans none">No answer needed</span>`;
  };
  const renderLedger = () => {
    ledgerS.textContent = asked ? `${short(asked)} asked: its rows show both answers` : `Plan without asking · Case B, ${qPct} refusal`;
    const plnCell = (k: string) => plan.route[k] === 'KF' ? `<span class="pl d">${ICON.arrow}Divert</span>` : `<span class="pl w">${ICON.clock}Wait</span>`;
    const rowLabel = (k: string) => { const b = BOX[k], kf = plan.route[k] === 'KF';
      return `${k}, ${b.cargo}, on ship line ${short(b.ship)}. Plan: ${kf ? 'divert to Khor Fakkan' : 'wait for the home port'}. ` +
        (asked === b.ship ? (kf ? 'If yes, the diversion is confirmed; if no, it waits.' : 'If yes, it could divert; if no, it waits.') : kf ? `Needs ${short(b.ship)} to accept.` : 'No answer needed.'); };
    ledger.innerHTML = `
      <thead><tr><th scope="col">Container</th><th scope="col">Ship line</th><th scope="col">Plan</th><th scope="col">Carrier answer</th></tr></thead>
      <tbody class="dec"><tr class="grp"><th scope="colgroup" colspan="4">Decisions</th></tr>
      ${KS.map(k => { const b = BOX[k]; return `<tr tabindex="0" data-ship="${b.ship}" class="${asked === b.ship ? 'is-asked' : ''}" aria-label="${rowLabel(k)}">
        <th scope="row"><b class="kk">${k}</b><small>${b.cargo}</small></th><td><span class="sl"><b>${short(b.ship)}</b></span></td><td>${plnCell(k)}</td><td>${answerCell(k)}</td></tr>`; }).join('')}</tbody>
      <tbody class="fix"><tr class="grp"><th scope="colgroup" colspan="4">Fixed in Case B, not a decision</th></tr>
        <tr tabindex="0" data-grp="fixed"><th scope="row"><b class="kk">K6</b></th><td colspan="3">Already inside the Gulf; the strait does not stop it.</td></tr>
        <tr tabindex="0" data-grp="fixed"><th scope="row"><b class="kk">K7</b></th><td colspan="3">Landed at Khor Fakkan by its own carrier; it takes 1 of the ${SLOTS_TOTAL} truck slots.</td></tr></tbody>
      <tbody class="air"><tr class="grp"><th scope="colgroup" colspan="4">Air freight in the plan</th></tr>
        <tr tabindex="0" data-grp="air"><th scope="row"><b class="kk ic" role="img" aria-label="By air">${ICON.plane}</b></th><td colspan="3"><b class="num">${int(plan.air.drill)}</b> drill kits · <b class="num">${int(plan.air.led)}</b> LED panels flown in</td></tr></tbody>`;
    $$<HTMLElement>('tr[data-ship]', ledger).forEach(tr => bindHl(tr, tr.dataset.ship!));
    $$<HTMLElement>('tr[data-grp]', ledger).forEach(tr => bindHl(tr, tr.dataset.grp!));
    slotsEl.innerHTML = `<b>Khor Fakkan truck slots:</b> ${SLOTS_TOTAL} in all; K7 takes 1, leaving ${SLOTS.B} for K1 to K5. The plan without asking books ${divAll.length} (${list(divAll)}).` +
      (asked ? ` <span class="star">* With an answer known, the model plans again; those re-planned routes were not recorded.</span>` : '');
  };

  const renderCost = () => {
    costEl.innerHTML = asked
      ? `<span>Expected cost with ${short(asked)}’s truthful answer</span><b class="num">about ${aed(implied(asked))}</b><small>implied, derived: ${aed(baseR)} minus ${aed(rnd(val(asked).value))}</small>`
      : `<span>Expected cost, planning without asking</span><b class="num">${aed(baseR)}</b><small>Case B, ${qPct} refusal, simulated</small>`;
    costEl.classList.toggle('asked', !!asked);
  };

  const renderBranch = () => {
    if (!asked) {
      const unc = SHIPS.filter(s => SHIP_BOXES[s].some(k => plan.route[k] === 'KF'));
      branch.className = 'mo-branch none';
      branch.innerHTML = `
        <h3 id="seaBranchT">Without asking, the plan commits before any ship line answers</h3>
        <p>${list(divAll)} ${verb(divAll, 'is', 'are')} booked to divert, on ship ${verb(unc, 'line', 'lines')} ${list(unc.map(short))}. In ${qPct} of simulated futures a ship line refuses; a refused box falls back to waiting at anchor, and the truck slot it held goes unused. Choose <b>Ask N1</b>, <b>Ask S1</b> or <b>Ask S2</b> to see what one answer changes.</p>`;
      return;
    }
    const sh = asked, name = short(sh), boxes = SHIP_BOXES[sh];
    const div = boxes.filter(k => plan.route[k] === 'KF'), wait = boxes.filter(k => plan.route[k] === 'WAIT');
    const r = val(sh);
    const best = SHIPS.reduce((a, b) => (val(b).value > val(a).value ? b : a));
    const yes = div.length
      ? `<p class="mb-big">${list(div)} ${verb(div, 'diverts', 'divert')} to Khor Fakkan as planned, and the diversion is <b>confirmed</b>: no refusal can undo it.</p>${wait.length ? `<p>${list(wait)} ${verb(wait, 'waits', 'wait')} in the starting plan. With the yes known the model plans again, and could divert ${wait.length > 1 ? 'them' : 'it'} too.*</p>` : ''}`
      : `<p class="mb-big">${list(wait)} could now divert with <b>no risk of refusal</b>.</p><p>${list(wait)} ${verb(wait, 'waits', 'wait')} in the starting plan; with the yes known the model plans again and may give ${wait.length > 1 ? 'them' : 'it'} a truck slot.*</p>`;
    const no = `<p class="mb-big">${list(boxes)} ${verb(boxes, 'waits', 'wait')} at anchor for the home port.</p><p>${div.length ? `The planned diversion of ${list(div)} is dropped before it is committed, so its truck slot can go to other stock.*` : `${list(boxes)} already ${verb(boxes, 'waits', 'wait')} in the starting plan, so a no leaves ${boxes.length > 1 ? 'their routes' : 'its route'} unchanged.`}</p>`;
    branch.className = 'mo-branch asked';
    branch.innerHTML = `
      <div class="mb-head">
        ${shipSide('mb-ship')}<h3 id="seaBranchT">${ICON.phone}Ask ship line ${name} first: two possible answers</h3>
        <p>Each ship line refuses a diversion in <b>${qPct}</b> of simulated futures. Asking reveals ${name}’s answer before anything is committed. <b>It does not make ${name} accept.</b></p>
      </div>
      <div class="mb-two">
        <article class="mb-card yes" aria-label="If ${name} accepts">
          <p class="mb-k">${ICON.yes}<span>If ${name} accepts</span><small>about ${100 - qN} in 100 simulated futures</small></p>
          ${yes}
        </article>
        <article class="mb-card no" aria-label="If ${name} refuses">
          <p class="mb-k">${ICON.no}<span>If ${name} refuses</span><small>about ${qN} in 100 simulated futures</small></p>
          ${no}
        </article>
      </div>
      <div class="mb-ev">
        <p class="mb-ev-n"><span>Expected cost with ${name}’s truthful answer</span><b class="num">about ${aed(implied(sh))}</b><small>implied, derived: ${aed(baseR)} without asking minus ${aed(r.value)}, the gross expected value of ${name}’s answer (95% interval ${aed(r.value - r.ci)} to ${aed(r.value + r.ci)}${sh === best ? '; the most valuable of the three calls here' : `; asking ${short(best)} is worth more here`}).</small></p>
        <p class="mb-ev-x"><b>Expected cost averages both branches over the simulated futures; it is not the cost you pay in either branch.</b> The experiment did not record a separate cost for each answer, or the re-planned routes (*), so neither is shown.</p>
      </div>`;
  };

  const renderAll = () => { renderMap(); renderLedger(); renderCost(); renderBranch(); if (hl) setHl(hl); };
  const setPlan = segmented($('#seaPlan', root), v => { asked = v === 'none' ? null : v as Ship; renderAll(); });

  renderAll();
  let rw = mapEl.clientWidth;
  observeLayout(mapEl, () => { const w = mapEl.clientWidth; if (Math.abs(w - rw) > 24 || (w < 640) !== narrow) { rw = w; renderMap(); } });
  if (reduceMotion()) root.classList.add('still');
}
