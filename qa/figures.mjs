// Exhaustive figure audit: every supported state of every interactive figure is set in the real page
// and its rendered marks, numbers and text alternatives are compared with the single source of truth
// (the teaching model's simulate() for the warehouse; src/data/evidence.json for everything else).
// Run after `npx vitest run` (which writes qa/out/expected-warehouse.json) with `npm run preview` up:
//   CHROME=<path> node qa/figures.mjs
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://localhost:4173/';
const OUT = new URL('./out/', import.meta.url).pathname; mkdirSync(OUT, { recursive: true });
const ev = JSON.parse(readFileSync(new URL('../src/data/evidence.json', import.meta.url)));
const WH = JSON.parse(readFileSync(OUT + 'expected-warehouse.json'));
const results = []; let fails = 0;
const rec = (area, name, ok, detail = '') => { results.push({ area, name, ok, detail }); if (!ok) { fails++; console.log('FAIL', area, name, detail); } };
// the site rounds AED values half-to-even on exact .5 ties (S1 1200.5 -> 1,200, matching the register)
const rnd = v => { const f = Math.floor(v); const d = v - f; return Math.abs(d - 0.5) < 1e-9 ? (f % 2 === 0 ? f : f + 1) : Math.round(v); };
const aed = v => 'AED ' + Math.abs(rnd(v)).toLocaleString('en-US');
const num = s => +String(s).replace(/[^\d.\-−]/g, '').replace('−', '-');

const b = await chromium.launch({ executablePath: process.env.CHROME });
const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
await p.goto(BASE + 'index.html?poster', { waitUntil: 'networkidle' });

// ---------- 1. warehouse: 3 truths x 2 rules x 11 periods = 66 ----------
for (const truth of ['ontime', 'late', 'lost']) for (const rule of ['keep', 'writeoff']) {
  await p.click(`#wh [data-k="truth"] [data-v="${truth}"]`); await p.click(`#wh [data-k="rule"] [data-v="${rule}"]`);
  for (let t = 0; t <= 10; t++) {
    await p.$eval('#whT', (el, t) => { el.value = String(t); el.dispatchEvent(new Event('input')); }, t);
    const e = WH.find(r => r.truth === truth && r.rule === rule && r.t === t);
    const got = await p.evaluate(() => {
      const zone = z => [...document.querySelectorAll(`#whScene g.wx-c[data-z="${z}"]`)].filter(g => g.classList.contains('on'));
      const tiles = Object.fromEntries([...document.querySelectorAll('#whLedger .wx-tile')].map((d, i) => [d.querySelector('span').textContent.trim() + '#' + i, d.querySelector('b').textContent.trim()]));
      return { rack: zone('rack').length + zone('over').length, lane: zone('lane').length, tray: zone('tray').length,
        tiles, aria: document.querySelector('#whScene').getAttribute('aria-label'), live: document.querySelector('#whLive').textContent,
        miss: document.querySelector('#whLedger .wx-miss b')?.textContent };
    });
    const v = Object.values(got.tiles).map(Number);
    // tile order: opening, arrived, sold, closing | on the shelf, counted, position, order
    const want = [e.opening, e.inbound, e.served, e.end, e.end, e.counted, e.pos, e.order];
    const id = `${truth}/${rule}/p${t}`;
    rec('warehouse', id + ' period summary', JSON.stringify(v) === JSON.stringify(want), `got ${v} want ${want}`);
    rec('warehouse', id + ' cartons on shelf = closing / 20', got.rack === Math.round(e.end / 20), `${got.rack} vs ${e.end}`);
    rec('warehouse', id + ' dashed cartons = counted / 20', got.lane === Math.round(e.counted / 20), `${got.lane} vs ${e.counted}`);
    rec('warehouse', id + ' struck-out tray = removed / 20', got.tray === Math.round(e.dropped / 20), `${got.tray} vs ${e.dropped}`);
    rec('warehouse', id + ' text alternative agrees', got.aria.includes(`${e.end} units on the shelf`) && got.aria.includes(`${e.counted} units counted`) && got.aria.includes(`orders ${e.order}`) && got.live.includes(`missed so far: ${e.missed}`), got.aria.slice(0, 90));
    rec('warehouse', id + ' customers missed', +got.miss === e.missed, `${got.miss} vs ${e.missed}`);
  }
}

// ---------- 2. lost versus late: 2 scenes x 3 stages ----------
const LL = { 0: { truth: 'lost', ts: [3, 4, 6] }, 1: { truth: 'late', ts: [3, 4, 7] } };
const cards = await p.$$('#lostLate .ll-steps');
for (let k = 0; k < cards.length; k++) {
  const btns = await cards[k].$$('button');
  for (let i = 0; i < btns.length; i++) {
    await btns[i].click();
    const txt = await p.evaluate(k => document.querySelectorAll('#lostLate .ll-steps')[k].closest('article, .ll-card, section, div').parentElement.innerText, k);
    const meta = LL[k] || LL[0]; const e = WH.find(r => r.truth === meta.truth && r.rule === 'writeoff' && r.t === meta.ts[i]);
    rec('lost-late', `${meta.truth} stage ${i + 1}`, !!e && txt.includes(String(e.end)) && !/undefined|NaN/.test(txt), `period ${meta.ts[i]} shelf ${e?.end}`);
  }
}

// ---------- 3. carrier information value: 2 cases x 7 refusal rates x 3 ship lines = 42 ----------
const qs = [...new Set(ev.exp2.information.map(r => r.q))].sort();
for (const cs of ['A', 'B']) for (const q of qs) {
  await p.click(`#ccCase [data-v="${cs}"]`); await p.click(`#ccQ [data-v="${q}"]`);
  const bars = await p.textContent('#ccBars');
  for (const ship of ['N1', 'S1', 'S2']) {
    const r = ev.exp2.information.find(r => r.case === cs && r.q === q && r.what === 'ask VSL-' + ship);
    rec('carrier value', `Case ${cs} ${q * 100}% ${ship}`, bars.includes(aed(r.value)), `${aed(r.value)} not in bars`);
  }
}

// ---------- 4. reliability: 18 settings x 42 believed/actual cells = 756 tested states ----------
let cells = 0;
for (const cs of ['A', 'B']) for (const q of [0.1, 0.3, 0.5]) for (const ship of ['VSL-N1', 'VSL-S1', 'VSL-S2']) {
  await p.click(`#ccTCase [data-v="${cs}"]`); await p.click(`#ccTQ [data-v="${q}"]`); await p.click(`#ccTShip [data-v="${ship}"]`);
  const labels = await p.$$eval('#chart5 g.cell', gs => gs.map(g => [+g.dataset.b, +g.dataset.t, g.getAttribute('aria-label')]));
  const rows = ev.exp2.trust.filter(r => r.case === cs && r.q === q && r.ship === ship);
  rec('reliability', `Case ${cs} ${q * 100}% ${ship}: cell count`, labels.length === rows.length, `${labels.length} cells vs ${rows.length} tested states`);
  for (const r of rows) {
    const l = labels.find(x => x[0] === r.believed && x[1] === r.true);
    // cell label: "Believed b%, actually t%: +1,737, saving" (near zero shows 0)
    const shown = l ? num(l[2].split(':')[1].split(',').slice(0, -1).join('')) : NaN;
    const ok = !!l && Math.abs(shown - rnd(r.value)) <= 1;
    if (!ok) rec('reliability', `Case ${cs} ${q} ${ship} b${r.believed} t${r.true}`, false, l ? l[2] : 'missing');
    cells++;
  }
}
rec('reliability', `all tested states rendered and equal to the data (${cells})`, cells === ev.exp2.trust.length, `${cells} of ${ev.exp2.trust.length}`);
// teaching tool default and arithmetic
await p.click('#ccTCase [data-v="B"]'); await p.click('#ccTQ [data-v="0.3"]'); await p.click('#ccTShip [data-v="VSL-N1"]');
await p.click('#ccBel [data-v="0.9"]'); await p.click('#ccTrue [data-v="0.6"]'); await p.fill('#callCost', '0'); await p.dispatchEvent('#callCost', 'input');
const tool = await p.textContent('#ccResult');
rec('reliability', 'teaching tool default shows AED 2,940 extra cost', tool.includes('AED 2,940') && /extra/i.test(tool), tool.slice(0, 80));
for (const cost of [0, 500, 3000]) {
  await p.fill('#callCost', String(cost)); await p.dispatchEvent('#callCost', 'input');
  const cell = await p.textContent('#cellRead');
  const r = ev.exp2.trust.find(r => r.case === 'B' && r.q === 0.3 && r.ship === 'VSL-N1' && r.believed === 0.9 && r.true === 0.6);
  rec('reliability', `arithmetic with cost AED ${cost}`, cell.includes(aed(r.value - cost)), cell.replace(/\s+/g, ' ').slice(0, 100));
}

// ---------- 5. break-even: 18 settings ----------
const be = await p.textContent('#fig6');
for (const r of ev.exp2.break_even) rec('break-even', `Case ${r.case} ${r.q * 100}% ${r.ship}`, be.includes((r.break_even * 100).toFixed(1)), `${(r.break_even * 100).toFixed(1)}% not found`);
const range = await p.textContent('#ccBreak');
const bes = ev.exp2.break_even.map(r => r.break_even);
rec('break-even', 'headline range', range.includes(`${Math.round(Math.min(...bes) * 100)}%`) && range.includes(`${Math.round(Math.max(...bes) * 100)}%`), range.slice(0, 80));
rec('break-even', '75% generalisation appears only as a correction', !/75%[^.]*(is enough|threshold for all|universal)/i.test(await p.textContent('#callCharts')) || (await p.textContent('#callCharts')).includes('withdrawn'));

// ---------- 6. Decision Room: every dilemma, goal, first call, evidence setting (one at a time) and revised call ----------
const tabs = await p.$$eval('#roomApp [role="tab"]', ts => ts.map(t => t.dataset.d));
let paths = 0;
const toEvidence = async (d, goal, first) => {
  await p.click(`#roomApp [role="tab"][data-d="${d}"]`);
  if (await p.$('#rRestart')) await p.click('#rRestart');
  if (goal) await p.click(`#roomStage .room-goal[data-v="${goal}"]`);
  await p.click(`#roomStage .room-opt[data-v="${first}"]`); await p.click('#rNext'); await p.click('#rNext');
  for (const c of await p.$$eval('#roomStage .rc-h', hs => hs.map(h => h.dataset.c))) if (await p.getAttribute(`#roomStage .rc-h[data-c="${c}"]`, 'aria-expanded') !== 'true') await p.click(`#roomStage .rc-h[data-c="${c}"]`);
};
for (const d of tabs) {
  await p.click(`#roomApp [role="tab"][data-d="${d}"]`);
  if (await p.$('#rRestart')) await p.click('#rRestart');
  const firsts = await p.$$eval('#roomStage .room-opt', bs => bs.map(b => b.dataset.v));
  const goals = await p.$$eval('#roomStage .room-goal', bs => bs.map(b => b.dataset.v));
  for (const goal of goals.length ? goals : [null]) for (const first of firsts) {
    await toEvidence(d, goal, first);
    const segs = await p.$$eval('#roomStage .rc-seg', gs => gs.map(g => [g.dataset.key, [...g.querySelectorAll('button')].map(b => b.dataset.v)]));
    const combos = [{}]; for (const [k, vs] of segs) for (const v of vs) combos.push({ [k]: v });
    for (const combo of combos) {
      const seconds = firsts;
      for (const second of seconds) {
        await toEvidence(d, goal, first);
        for (const [k, v] of Object.entries(combo)) await p.click(`#roomStage .rc-seg[data-key="${k}"] [data-v="${v}"]`);
        await p.click('#rNext');
        await p.click(`#roomStage .room-opt[data-v="${second}"]`); await p.click('#rNext');
        const out = await p.textContent('#roomStage');
        paths++;
        rec('decision room', `${d} goal=${goal} first=${first} ${JSON.stringify(combo)} second=${second}`, /Simulation result/i.test(out) && !/undefined|NaN|null/.test(out), out.replace(/\s+/g, ' ').slice(0, 80));
      }
    }
  }
}
rec('decision room', `branches walked: ${paths}`, paths > 20);
rec('decision room', 'nothing stored', await p.evaluate(() => localStorage.length + sessionStorage.length + document.cookie.length) === 0);

// ---------- 7. seven project cards ----------
const PROJECTS = JSON.parse(readFileSync(OUT + 'expected-projects.json'));
for (const pr of PROJECTS) {
  await p.click(`#netMap .pnode[data-p="${pr.id}"]`);
  const card = await p.evaluate(() => ({ t: document.querySelector('#netCard').innerText, links: [...document.querySelectorAll('#netCard a')].map(a => [a.href, a.target, a.rel]) }));
  rec('projects', `${pr.id} ${pr.title}: title, problem and limits`, card.t.includes(pr.title) && card.t.includes(pr.limit.slice(0, 30)), '');
  rec('projects', `${pr.id}: live and GitHub links`, card.links.some(l => l[0] === pr.live && l[1] === '_blank') && card.links.some(l => l[0] === pr.repo && l[1] === '_blank'), JSON.stringify(card.links));
}

// ---------- 8. maritime ledger agrees with the plan ----------
for (const ask of ['none', 'VSL-N1', 'VSL-S1', 'VSL-S2']) {
  await p.click(`#seaPlan [data-v="${ask}"]`);
  const t = await p.textContent('#seaApp');
  rec('maritime', `plan shown: ${ask}`, t.includes('AED 84,985') && t.includes('5,080') && !/undefined|NaN/.test(t) && (ask === 'none' || (/accepts/i.test(t) && /refuses/i.test(t))), '');
}

rec('console', 'no errors during the audit', errs.length === 0, errs.slice(0, 3).join(' | '));
writeFileSync(OUT + 'figures-report.json', JSON.stringify({ total: results.length, failed: fails, results }, null, 1));
const by = {}; for (const r of results) { by[r.area] ??= [0, 0]; by[r.area][r.ok ? 0 : 1]++; }
for (const [a, [ok, bad]] of Object.entries(by)) console.log(`${a}: ${ok} passed, ${bad} failed`);
console.log(`\n${results.length - fails} passed, ${fails} failed`);
await b.close();
process.exit(fails ? 1 : 0);
