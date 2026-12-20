// The Decision Room. Decide → see the formula's answer → open evidence → decide again → what changed.
// Outcomes come only from the finite scenario catalogs (decision_room_catalog_exp1.csv and the
// One Phone Call trust grid). Nothing is stored or sent; the record can be printed or saved locally.
import ev from '../data/evidence.json';
import { $, $$, h, fmt } from '../lib/dom';

const E = ev as any;
const cat = E.catalog_exp1 as any[];
const CH = { keep: 'Keep counting it as coming', write: 'Write it off once more than 1 period overdue', ask: 'Ask the supplier (answer always true)', weight: 'Weight it by its chance of arriving' };
const row = (cohort: string, ratio: string, choice: string) => cat.find(c => c.cohort === cohort && c.ratio === ratio && c.choice === choice);
const trust = (b: number, t: number) => (E.exp2.trust as any[]).find(x => x.case === 'B' && x.q === 0.3 && x.ship === 'VSL-N1' && x.believed === b && x.true === t);
const be = (E.exp2.break_even as any[]).find(x => x.case === 'B' && x.q === 0.3 && x.ship === 'VSL-N1');
const base = E.exp2.base['B|0.3'];

interface Opt { v: string; label: string }
interface State { first?: string; second?: string; opened: Set<string>; p: Record<string, string>; why: string; goal?: string }
interface Dilemma {
  id: string; title: string; context: string; options: Opt[]; goalAsk?: Opt[];
  model: string; modelWhy: string;
  cards: { id: string; title: string; body: (st: State) => string; controls?: { key: string; label: string; opts: Opt[] } }[];
  outcome: (st: State) => string; lesson: string; source: string;
}

const ratioOpts: Opt[] = [{ v: '1:1', label: '1 : 1' }, { v: '4:1', label: '4 : 1' }, { v: '19:1', label: '19 : 1' }];
const tbl = (rows: [string, string, string, string, boolean, boolean][]) => `
  <div class="tbl-wrap"><table class="data"><thead><tr><th scope="col">Choice</th><th scope="col" class="n">Score</th><th scope="col" class="n">Demand met</th><th scope="col" class="n">Stock (periods)</th></tr></thead><tbody>
  ${rows.map(([a, b, c, d, first, second]) => `<tr class="${second ? 'mine2' : ''} ${first ? 'mine1' : ''}"><th scope="row">${a}${first ? ' <span class="tag-you">your first call</span>' : ''}${second ? ' <span class="tag-you">your final call</span>' : ''}</th><td class="n">${b}</td><td class="n">${c}</td><td class="n">${d}</td></tr>`).join('')}
  </tbody></table></div>`;

const D: Dilemma[] = [
  {
    id: 'late', title: 'Late, or lost?',
    context: 'An order of 200 units is two periods past its promised date, more than the one period the write-off rule allows. There has been no scan since it left the supplier. The system shows 20 on the shelf and 200 coming, against a target of 220.',
    options: [{ v: 'keep', label: 'Keep counting it as coming' }, { v: 'write', label: 'Write it off and reorder 200' }, { v: 'ask', label: 'Ask the supplier first' }],
    model: 'Order 0 units.', modelWhy: '20 on the shelf + 200 coming = 220, which meets the target. The formula counts the overdue order as certain to arrive. It cannot tell late from lost.',
    cards: [
      { id: 'sup', title: 'The supplier’s delivery record', controls: { key: 'world', label: 'Which record does this supplier have?', opts: [{ v: 'C1', label: 'Arrives within 3 periods, or never' }, { v: 'C2', label: 'Often 3 to 8 periods late, never lost' }] },
        body: st => st.p.world === 'C1' ? 'Orders take 1, 2 or 3 periods, or never arrive. An order more than one period overdue can only be lost.' : '40% of orders take 5 to 10 periods against a promised 2. None is ever lost: overdue means late.' },
      { id: 'cost', title: 'What a missed sale costs', controls: { key: 'ratio', label: 'Profit on a sale, compared with holding a unit for a period', opts: ratioOpts },
        body: st => `A missed sale costs ${st.p.ratio.split(':')[0]} times as much as holding one unit for a period.` },
      { id: 'askc', title: 'Can you ask?', body: () => 'In the simulation the supplier answers truthfully. Real answers can be wrong; see One Phone Call.' },
    ],
    outcome: st => {
      const map: Record<string, string> = { keep: CH.keep, write: CH.write, ask: CH.ask };
      const w = st.p.world, r = st.p.ratio;
      const rows = (['keep', 'write', 'ask'] as const).map(k => { const c = row(w, r, map[k]); return [map[k].replace(' (answer always true)', ' (truthful)'), c.score.toFixed(3), fmt.pct(c.fill), c.avg_inv.toFixed(2), st.first === k, st.second === k] as [string, string, string, string, boolean, boolean]; });
      const other = w === 'C1' ? 'C2' : 'C1';
      const b1 = row(w, r, CH.keep).best_on_score, b2 = row(other, r, CH.keep).best_on_score;
      return `${tbl(rows)}
        <p class="room-best">Best on score here: <b>${b1}</b>. ${b1 !== b2 ? `With the other delivery record it would be <b>${b2}</b>.` : `With the other delivery record it is the same.`}</p>
        <p class="room-src">${w === 'C1' ? '1,000' : '400'} simulated demand paths at ${r}; <span class="ev conf">Confirmatory synthetic</span>. ${w === 'C2' && r === '4:1' ? 'At 4 : 1 the difference between keeping and writing off is not distinguishable from zero.' : ''}</p>`;
    },
    lesson: 'What would change the answer: the supplier’s delivery record, and what a missed sale costs. Not a smarter formula. In a real business the write-off is also a decision someone has to own.',
    source: 'decision_room_catalog_exp1.csv',
  },
  {
    id: 'call', title: 'Is the answer worth acting on?',
    context: 'Five containers are at sea during a disruption. Diverting some to Khor Fakkan avoids a long wait, but ship lines refuse about 30% of diversions. You can call ship line N1 before you plan. You think its desk is right about 90% of the time.',
    options: [{ v: 'none', label: 'Plan without asking' }, { v: 'ask', label: 'Ask N1 and act on its answer' }],
    model: 'Plan without asking.', modelWhy: `The planning model hedges against refusals it cannot see. Its expected cost: ${fmt.aed(base)} (modelled, Case B).`,
    cards: [
      { id: 'perfect', title: 'If N1’s answer were always right', body: () => `A true answer would lower expected cost by ${fmt.aed(be.value_if_true)}. That is the most this question can be worth here.` },
      { id: 'real', title: 'How reliable is N1 really?', controls: { key: 'truth', label: 'N1’s true reliability (tested values)', opts: [1, 0.9, 0.8, 0.75, 0.7, 0.6, 0.5].map(v => ({ v: String(v), label: Math.round(v * 100) + '%' })) },
        body: st => `If you act as if it were 90% reliable and it is really ${Math.round(+st.p.truth * 100)}%, asking is worth ${fmt.aedSigned(trust(0.9, +st.p.truth).value)} on average.` },
      { id: 'be', title: 'Where trust stops paying', body: () => `In this setting a believed answer stops paying below about ${Math.round(be.break_even * 100)}% true reliability. Across the 18 tested settings that point ranged from 51% to 96%.` },
    ],
    outcome: st => {
      const t = +st.p.truth, c = trust(0.9, t);
      const rows: [string, string, string, string, boolean, boolean][] = [
        ['Plan without asking', '0', fmt.aed(base), '—', st.first === 'none', st.second === 'none'],
        ['Ask N1, believe it 90% right', fmt.aedSigned(c.value), fmt.aed(base - c.value), `${fmt.int(c.ci)}`, st.first === 'ask', st.second === 'ask'],
      ];
      return `<div class="tbl-wrap"><table class="data"><thead><tr><th scope="col">Choice</th><th scope="col" class="n">Saving vs not asking</th><th scope="col" class="n">Modelled expected cost</th><th scope="col" class="n">± (95%, noise)</th></tr></thead><tbody>
        ${rows.map(([a, b, c2, d, f, s]) => `<tr class="${s ? 'mine2' : ''} ${f ? 'mine1' : ''}"><th scope="row">${a}${f ? ' <span class="tag-you">your first call</span>' : ''}${s ? ' <span class="tag-you">your final call</span>' : ''}</th><td class="n">${b}</td><td class="n">${c2}</td><td class="n">${d}</td></tr>`).join('')}
        </tbody></table></div>
        <p class="room-best">With N1 really ${Math.round(t * 100)}% reliable, ${c.value > 0 ? '<b>asking pays</b>, before the cost of the call' : '<b>asking and believing costs more</b> than not asking'}.</p>
        <p class="room-src">Case B, 30% refusal, 10 × 2,000 modelled draws; <span class="ev conf">Confirmatory in a limited sense</span>. Cost of the call and delay not included.</p>`;
    },
    lesson: 'What would change the answer: how reliable the source really is, not how reliable it feels.',
    source: 'exp2_rows.csv (trust grid)',
  },
  {
    id: 'goal', title: 'Service, or stock?',
    context: 'Your supplier often delivers late but rarely loses an order: 40% of orders arrive 3 to 8 periods overdue. A missed sale costs four times as much as holding a unit for a period.',
    goalAsk: [{ v: 'fill', label: 'Meet the most demand' }, { v: 'stock', label: 'Hold the least stock' }, { v: 'score', label: 'Best overall score' }],
    options: [{ v: 'keep', label: 'Keep counting late orders' }, { v: 'write', label: 'Write off once more than 1 period overdue' }, { v: 'weight', label: 'Weight each order by its chance of arriving' }],
    model: 'Keep counting late orders.', modelWhy: 'The standard formula counts every open order. Here that is mostly right: late orders do arrive.',
    cards: [
      { id: 'res', title: 'What each choice did in the simulation', body: () => 'The table below opens with your final decision. Compare demand met, stock and score.' },
      { id: 'unc', title: 'How sure are we?', body: () => 'At this cost setting, writing off versus keeping changed the score by +0.008, with an interval from −0.000 to +0.016: not distinguishable from zero.' },
    ],
    outcome: st => {
      const map: Record<string, string> = { keep: CH.keep, write: CH.write, weight: CH.weight };
      const rows = (['keep', 'write', 'weight'] as const).map(k => { const c = row('C2', '4:1', map[k]); return [map[k], c.score.toFixed(3), fmt.pct(c.fill), c.avg_inv.toFixed(2), st.first === k, st.second === k] as [string, string, string, string, boolean, boolean]; });
      const best: Record<string, string> = { fill: CH.write, stock: CH.keep, score: CH.weight };
      const fit = st.goal ? best[st.goal] : '';
      return `${tbl(rows)}
        <p class="room-best">For your goal (${st.goal === 'fill' ? 'meet the most demand' : st.goal === 'stock' ? 'hold the least stock' : 'best overall score'}), the best fit is <b>${fit}</b>.${st.goal === 'score' ? ' The three scores are close; the differences are within the noise.' : ''}</p>
        <p class="room-src">400 simulated demand paths at 4 : 1; <span class="ev conf">Confirmatory synthetic</span>, descriptive.</p>`;
    },
    lesson: 'What would change the answer: the objective. Writing off meets more demand with about three times the stock; neither is wrong until you say what you are optimising.',
    source: 'decision_room_catalog_exp1.csv (C2, 4:1)',
  },
];

export function initRoom() {
  const root = $('#roomApp'); if (!root) return;
  let d = D[0], step = 0;
  let st: State = { opened: new Set(), p: { world: 'C1', ratio: '4:1', truth: '0.6' }, why: '' };
  const steps = ['Decide', 'The formula’s answer', 'Open the evidence', 'Decide again', 'What changed'];
  root.innerHTML = `
    <div class="room-tabs" role="tablist" aria-label="Choose a dilemma">${D.map((x, i) => `<button type="button" role="tab" aria-selected="${i === 0}" data-d="${x.id}"><span>Dilemma ${i + 1}</span>${x.title}</button>`).join('')}</div>
    <div class="room-body">
      <ol class="room-steps" aria-label="Steps">${steps.map((s, i) => `<li data-i="${i}"><span>${i + 1}</span>${s}</li>`).join('')}</ol>
      <div class="room-stage" id="roomStage" aria-live="polite"></div>
    </div>
    <p class="room-note">Your choices stay in this page. Nothing is stored or sent, and nothing here is research data.</p>`;
  const stage = $('#roomStage', root);
  $$<HTMLButtonElement>('.room-tabs button', root).forEach(b => b.addEventListener('click', () => {
    $$('.room-tabs button', root).forEach(x => x.setAttribute('aria-selected', String(x === b)));
    d = D.find(x => x.id === b.dataset.d)!; reset();
  }));
  function reset() { step = 0; st = { opened: new Set(), p: { world: 'C1', ratio: '4:1', truth: '0.6' }, why: '' }; draw(); }
  const choiceBtns = (key: 'first' | 'second') => `<div class="room-opts" role="group" aria-label="Your decision">${d.options.map(o => `<button type="button" class="room-opt" data-v="${o.v}" aria-pressed="${st[key] === o.v}">${o.label}</button>`).join('')}</div>`;
  function draw() {
    $$('.room-steps li', root).forEach((li, i) => { li.classList.toggle('done', i < step); li.classList.toggle('now', i === step); if (i === step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    let html = `<h3 class="room-title">${d.title}</h3><p class="room-context">${d.context}</p>`;
    if (step === 0) {
      if (d.goalAsk) html += `<p class="room-ask">First, what are you trying to achieve?</p><div class="room-opts" role="group" aria-label="Your goal">${d.goalAsk.map(o => `<button type="button" class="room-goal" data-v="${o.v}" aria-pressed="${st.goal === o.v}">${o.label}</button>`).join('')}</div>`;
      html += `<p class="room-ask">What do you do?</p>${choiceBtns('first')}`;
      html += `<div class="room-nav"><button type="button" class="btn primary" id="rNext" ${st.first && (!d.goalAsk || st.goal) ? '' : 'disabled'}>Lock in and see the formula’s answer</button></div>`;
    } else if (step === 1) {
      html += `<div class="room-model"><span>What the formula recommends</span><b>${d.model}</b><p>${d.modelWhy}</p></div>
        <p class="room-yours">You chose: <b>${d.options.find(o => o.v === st.first)!.label}</b>.</p>
        <div class="room-nav"><button type="button" class="btn ghost" id="rBack">Back</button><button type="button" class="btn primary" id="rNext">Open the evidence it ignored</button></div>`;
    } else if (step === 2) {
      html += `<p class="room-ask">Open what you would check before deciding again.</p><div class="room-cards">${d.cards.map(c => {
        const open = st.opened.has(c.id);
        return `<div class="room-card ${open ? 'open' : ''}"><button type="button" class="rc-h" data-c="${c.id}" aria-expanded="${open}">${c.title}</button>
          ${open ? `<div class="rc-b">${c.controls ? `<p class="rc-l">${c.controls.label}</p><div class="seg rc-seg" role="group" aria-label="${c.controls.label}" data-key="${c.controls.key}">${c.controls.opts.map(o => `<button type="button" data-v="${o.v}" aria-pressed="${st.p[c.controls!.key] === o.v}">${o.label}</button>`).join('')}</div>` : ''}<p>${c.body(st)}</p></div>` : ''}</div>`;
      }).join('')}</div>
        <div class="room-nav"><button type="button" class="btn ghost" id="rBack">Back</button><button type="button" class="btn primary" id="rNext" ${st.opened.size ? '' : 'disabled'}>Decide again</button></div>`;
    } else if (step === 3) {
      html += `<p class="room-ask">Knowing what you now know, what do you do?</p>${choiceBtns('second')}
        <label class="room-why">Why? (optional, stays on this page)<textarea id="rWhy" rows="2" maxlength="400">${st.why.replace(/</g, '&lt;')}</textarea></label>
        <div class="room-nav"><button type="button" class="btn ghost" id="rBack">Back</button><button type="button" class="btn primary" id="rNext" ${st.second ? '' : 'disabled'}>See what changed</button></div>`;
    } else {
      const changed = st.first !== st.second;
      html += `<div class="room-change"><p>${changed ? `You changed your call from <b>${lab(st.first)}</b> to <b>${lab(st.second)}</b>.` : `You kept your call: <b>${lab(st.second)}</b>.`}</p></div>
        <p class="room-ask">What the simulation shows, for the evidence you set</p>${d.outcome(st)}
        <p class="pull room-lesson">${d.lesson}</p>
        <div class="room-nav"><button type="button" class="btn ghost" id="rRestart">Try again</button><button type="button" class="btn ghost" id="rSave">Save the decision record</button><button type="button" class="btn ghost" id="rPrint">Print</button></div>`;
    }
    stage.innerHTML = html;
    wire();
  }
  const lab = (v?: string) => d.options.find(o => o.v === v)?.label ?? '';
  function wire() {
    $$<HTMLButtonElement>('.room-opt', stage).forEach(b => b.addEventListener('click', () => { if (step === 0) st.first = b.dataset.v; else st.second = b.dataset.v; draw(); focusSel('.room-opt[data-v="' + b.dataset.v + '"]'); }));
    $$<HTMLButtonElement>('.room-goal', stage).forEach(b => b.addEventListener('click', () => { st.goal = b.dataset.v; draw(); focusSel('.room-goal[data-v="' + b.dataset.v + '"]'); }));
    $$<HTMLButtonElement>('.rc-h', stage).forEach(b => b.addEventListener('click', () => { const id = b.dataset.c!; st.opened.has(id) ? st.opened.delete(id) : st.opened.add(id); draw(); focusSel(`.rc-h[data-c="${id}"]`); }));
    $$<HTMLElement>('.rc-seg', stage).forEach(g => $$<HTMLButtonElement>('button', g).forEach(b => b.addEventListener('click', () => { st.p[g.dataset.key!] = b.dataset.v!; draw(); focusSel(`.rc-seg[data-key="${g.dataset.key}"] button[data-v="${b.dataset.v}"]`); })));
    const why = $<HTMLTextAreaElement>('#rWhy', stage); if (why) why.addEventListener('input', () => { st.why = why.value; });
    $('#rNext', stage)?.addEventListener('click', () => { step++; draw(); stage.querySelector<HTMLElement>('.room-title')?.focus(); });
    $('#rBack', stage)?.addEventListener('click', () => { step--; draw(); });
    $('#rRestart', stage)?.addEventListener('click', reset);
    $('#rPrint', stage)?.addEventListener('click', () => window.print());
    $('#rSave', stage)?.addEventListener('click', save);
    const t = stage.querySelector<HTMLElement>('.room-title'); if (t) t.tabIndex = -1;
  }
  const focusSel = (sel: string) => stage.querySelector<HTMLElement>(sel)?.focus();
  function save() {
    const opened = d.cards.filter(c => st.opened.has(c.id)).map(c => `- ${c.title}: ${c.body(st).replace(/<[^>]+>/g, '')}`).join('\n');
    const txt = `THE DECISION GAP · Decision record (made on this page, not research data)
Dilemma: ${d.title}
Situation: ${d.context}
${st.goal ? `Goal: ${d.goalAsk!.find(g => g.v === st.goal)!.label}\n` : ''}First decision: ${lab(st.first)}
Formula's recommendation: ${d.model} ${d.modelWhy}
Evidence opened:
${opened || '- none'}
Final decision: ${lab(st.second)}
Reason: ${st.why || '(not given)'}
What would change the answer: ${d.lesson}
Outcome source: ${d.source} (simulated)
`;
    const a = h('a', { href: URL.createObjectURL(new Blob([txt], { type: 'text/plain' })), download: `decision-record-${d.id}.txt` });
    document.body.appendChild(a); a.click(); a.remove();
  }
  draw();
}
