// Chapter 04: the seven earlier projects as seven illustrated scenes.
// Lines join projects that turned on the same decision question (shared "lever" in content.ts).
// Every fact shown comes from PROJECTS and LENSES; this file only adds scene keys,
// industry names and a one-line plain-language lead for each project.
import { $$, h, reduceMotion } from '../lib/dom';
import { LENSES, PROJECTS, type Project } from '../data/content';
import { sceneSVG, type SceneKey } from './network-scenes';

interface Extra { scene: SceneKey; industry: string; alt: string; lead: string; area: string }
// Mapped by reading each project's title and problem.
const EXTRA: Record<string, Extra> = {
  '01': { scene: 'retail', industry: 'Retail', area: 'a', alt: 'a store floor with stocked shelves and a till',
    lead: 'The missing piece was a fact: a supplier delay nobody had been told about.' },
  '02': { scene: 'forecast', industry: 'Demand forecasting', area: 'b', alt: 'a forecast chart above pallets of stock',
    lead: 'Better forecast accuracy did not automatically mean a better stock decision.' },
  '03': { scene: 'aviation', industry: 'Aviation', area: 'c', alt: 'an aircraft on the apron with a spare wheel arriving on a cart',
    lead: 'Pooling spares across the network beat a naive rulebook, inside limits no optimiser may break.' },
  '04': { scene: 'maritime', industry: 'Maritime', area: 'l', alt: 'a container ship beside a terminal crane',
    lead: 'The optimiser’s edge rested on one unmeasured fact: how often ship lines refuse.' },
  '05': { scene: 'pharma', industry: 'Pharmaceuticals', area: 'e', alt: 'a cold room and insulated medicine boxes',
    lead: 'The right answer depended on the supplier’s lead time, and a regulatory floor limits what any optimiser may recommend.' },
  '06': { scene: 'perishables', industry: 'Perishables', area: 'r', alt: 'crates of bread and fresh produce beside a clock',
    lead: 'Rethinking the goal paid more than refining the method.' },
  '07': { scene: 'drone', industry: 'Autonomous delivery', area: 'f', alt: 'a delivery drone over an industrial lane, with a van on the road',
    lead: 'The new technology was not the lever: the deciding facts were still missing.' },
};
const LENS = Object.fromEntries(LENSES.map((l, i) => [l.id, { ...l, n: String(i + 1).padStart(2, '0') }]));
const shared = (a: Project, b: Project) => a.lever.filter(l => b.lever.includes(l));
const lensShort = (id: string) => LENS[id].name.replace(' and accountability', '').replace(' and constraints', '');

export function buildNetwork(map: HTMLElement, card: HTMLElement, short: Record<string, string>) {
  map.innerHTML = '';
  map.classList.add('nw');
  card.classList.add('surface-light', 'nw-card');

  map.appendChild(h('p', { class: 'nw-hint', id: 'nwHint' },
    'Seven projects, seven industries. <span>A “Shares” badge marks the projects that turned on the same decision question as the one selected<i class="nw-wide">, and a line joins them</i>. Select one to see what it found.</span>'));
  const stage = h('div', { class: 'nw-stage', role: 'toolbar', 'aria-label': 'Seven earlier projects', 'aria-describedby': 'nwHint' });
  map.appendChild(stage);
  const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lines.setAttribute('class', 'nw-links'); lines.setAttribute('aria-hidden', 'true');
  stage.appendChild(lines);

  const tiles: HTMLButtonElement[] = PROJECTS.map(p => {
    const x = EXTRA[p.id];
    const b = h('button', { type: 'button', class: 'pnode nw-tile', 'data-p': p.id, 'aria-pressed': 'false', 'aria-controls': 'netCard', 'data-area': x.area, tabindex: -1 },
      `<span class="nw-art">${sceneSVG(x.scene, 'nws' + p.id)}</span>
       <span class="nw-lab"><span class="nw-ind">${p.id} · ${x.industry}</span><span class="nw-name">${short[p.id] || p.title}</span><span class="nw-share" aria-hidden="true"></span></span>
       <span class="sr">. Illustration: ${x.alt}.</span><span class="sr nw-share-sr"></span>`) as HTMLButtonElement;
    b.addEventListener('click', () => select(p.id, true));
    stage.appendChild(b);
    return b;
  });

  map.appendChild(h('p', { class: 'nw-honest' },
    '<b>Read with care.</b> These seven projects were built separately, before this framework. They illustrate the six questions; they do not independently validate it.'));

  // keyboard: one tab stop; arrows, Home and End move between projects and select
  stage.addEventListener('keydown', e => {
    const i = tiles.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    let n = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tiles.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i + tiles.length - 1) % tiles.length;
    if (e.key === 'Home') n = 0;
    if (e.key === 'End') n = tiles.length - 1;
    if (n < 0) return;
    e.preventDefault();
    tiles[n].focus();
    select(PROJECTS[n].id, false);
  });

  // links between tiles that share a decision question
  const pairs: [Project, Project, string[]][] = [];
  PROJECTS.forEach((a, i) => PROJECTS.slice(i + 1).forEach(b => { const s = shared(a, b); if (s.length) pairs.push([a, b, s]); }));
  let current = '';
  function drawLinks() {
    const r0 = stage.getBoundingClientRect();
    lines.setAttribute('viewBox', `0 0 ${r0.width.toFixed(0)} ${r0.height.toFixed(0)}`);
    const box = (id: string) => { const r = tiles[PROJECTS.findIndex(p => p.id === id)].getBoundingClientRect(); return { x: r.left - r0.left, y: r.top - r0.top, w: r.width, h: r.height }; };
    // where the centre-to-centre line leaves a tile
    const exit = (b: { x: number; y: number; w: number; h: number }, dx: number, dy: number) => {
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2, pad = 5;
      const tx = dx ? (b.w / 2 + pad) / Math.abs(dx) : Infinity, ty = dy ? (b.h / 2 + pad) / Math.abs(dy) : Infinity;
      const t = Math.min(tx, ty);
      return [cx + dx * t, cy + dy * t];
    };
    // does segment (x1,y1)-(x2,y2) pass through rectangle o (slightly grown)?
    const hits = (o: { x: number; y: number; w: number; h: number }, x1: number, y1: number, x2: number, y2: number) => {
      const g = 4, L = o.x - g, R = o.x + o.w + g, T = o.y - g, B = o.y + o.h + g;
      for (let k = 0; k <= 40; k++) { const t = k / 40, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t; if (x > L && x < R && y > T && y < B) return true; }
      return false;
    };
    let out = '';
    for (const [a, b, s] of pairs) {
      const A = box(a.id), B = box(b.id);
      const dx = (B.x + B.w / 2) - (A.x + A.w / 2), dy = (B.y + B.h / 2) - (A.y + A.h / 2);
      const [x1, y1] = exit(A, dx, dy), [x2, y2] = exit(B, -dx, -dy);
      if ((x2 - x1) * dx + (y2 - y1) * dy <= 0) continue; // tiles touch: no visible gap to draw in
      // only draw links that run through open space; a link hidden under another tile would read as a stray dash
      const others = PROJECTS.filter(q => q.id !== a.id && q.id !== b.id).map(q => box(q.id));
      if (others.some(o => hits(o, x1, y1, x2, y2))) continue;
      const on = a.id === current || b.id === current;
      out += `<g class="nw-link${on ? ' on' : ''}" data-a="${a.id}" data-b="${b.id}" data-l="${s.join(' ')}"><line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/><circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="3"/><circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="3"/></g>`;
    }
    lines.innerHTML = out;
  }
  new ResizeObserver(() => drawLinks()).observe(stage);

  function select(id: string, scroll: boolean) {
    const p = PROJECTS.find(x => x.id === id);
    if (!p) return;
    current = id;
    tiles.forEach(t => {
      const me = t.dataset.p === id, q = PROJECTS.find(x => x.id === t.dataset.p)!;
      const s = me ? [] : shared(p, q);
      t.setAttribute('aria-pressed', String(me));
      t.tabIndex = me ? 0 : -1;
      t.classList.toggle('rel', s.length > 0);
      t.classList.toggle('unrel', !me && s.length === 0);
      $$('.nw-share', t)[0].textContent = me ? 'Selected' : s.length ? 'Shares ' + s.map(lensShort).join(' + ') : '';
      $$('.nw-share-sr', t)[0].textContent = s.length ? `. Shares the ${s.map(l => LENS[l].name).join(' and ')} question with the selected project.` : '';
    });
    $$('.nw-link', lines).forEach(l => l.classList.toggle('on', l.getAttribute('data-a') === id || l.getAttribute('data-b') === id));
    renderCard(p);
    requestAnimationFrame(drawLinks);
    // on narrow screens the card sits below the tiles: bring its top into view after a tap, if it is off screen
    if (scroll && innerWidth <= 960 && card.getBoundingClientRect().top > innerHeight - 80) card.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  }

  function renderCard(p: Project) {
    const x = EXTRA[p.id];
    const ext = '<span class="sr"> (opens in a new tab)</span><svg class="nw-ext" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2h6v6M10 2 3 9"/></svg>';
    card.innerHTML = `
      <div class="nc-top"><span class="nc-ind">${x.industry}</span><span class="nc-pid">Project ${p.id}</span></div>
      <h3>${p.title}</h3>
      <div class="nc-sec"><p class="nc-label">The business problem</p><p class="nc-problem">${p.problem}</p></div>
      <div class="nc-sec"><p class="nc-label">What it found</p><p class="nc-lead">${x.lead}</p><p class="nc-insight">${p.insight}</p></div>
      <div class="nc-figbox">
        <p class="nc-fig"${p.figureCheck ? ` data-check-claim="${p.figureCheck}"` : ''}>${p.figure}</p>
        <p class="nc-meta"><span class="ev ${p.evClass}">${p.evidence}</span><span class="nc-commit">commit ${p.commit}</span></p>
      </div>
      <div class="nc-sec"><p class="nc-label">Decision questions it illustrates</p>
        <ul class="nc-lenses">${p.lever.map(l => `<li><span class="nc-ln">${LENS[l].n}</span><span><b>${LENS[l].name}</b>${LENS[l].q}</span></li>`).join('')}</ul></div>
      <div class="nc-sec nc-limit"><p class="nc-label">Limits</p><p>${p.limit}</p></div>
      <p class="nc-links"><a href="${p.live}" target="_blank" rel="noopener">Open the live project${ext}</a><a href="${p.repo}" target="_blank" rel="noopener">Code on GitHub${ext}</a></p>`;
    if (!reduceMotion()) { card.classList.remove('swap'); void card.offsetWidth; card.classList.add('swap'); }
  }

  select('04', false);
  return (id: string) => select(id, false);
}
