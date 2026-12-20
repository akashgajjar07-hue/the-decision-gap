// Chapter 03 (six lenses), chapter 04 (seven-project network) and chapter 06 (published studies).
import { $, $$, svg, text, h } from '../lib/dom';
import { LENSES, PROJECTS, STUDIES } from '../data/content';
import { buildNetwork } from './network-view';

const PNAME = Object.fromEntries(PROJECTS.map(p => [p.id, p.title]));

export function initFramework() {
  const tabs = $('#fwTabs'), panel = $('#fwPanel');
  if (!tabs) return;
  LENSES.forEach((l, i) => {
    const b = h('button', { type: 'button', role: 'tab', id: 'lens-' + l.id, 'aria-controls': 'fwPanel', 'aria-selected': String(i === 0), tabindex: i === 0 ? 0 : -1 },
      `<span class="fw-n">${String(i + 1).padStart(2, '0')}</span><span class="fw-name">${l.name}</span>`);
    b.addEventListener('click', () => select(i));
    tabs.appendChild(b);
  });
  const btns = $$<HTMLButtonElement>('button', tabs);
  tabs.addEventListener('keydown', e => {
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    let n = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = (i + 1) % btns.length;
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = (i + btns.length - 1) % btns.length;
    if (e.key === 'Home') n = 0; if (e.key === 'End') n = btns.length - 1;
    if (n >= 0) { e.preventDefault(); select(n); btns[n].focus(); }
  });
  function select(i: number) {
    const l = LENSES[i];
    btns.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; });
    panel.setAttribute('aria-labelledby', 'lens-' + l.id);
    panel.innerHTML = `
      <p class="fw-q">${l.q}</p>
      <div class="fw-grid">
        <div><span>What would change the answer here</span><p>${l.change}</p></div>
        <div><span>Seen in this project</span><p>${l.example}</p></div>
        <div><span>Decision Quality element</span><p>${l.dq}</p></div>
        <div><span>Earlier investigations where it was the lever</span><p>${l.projects.map(p => `<a href="#projects" data-proj="${p}">${p} ${PNAME[p]}</a>`).join('<br>')}</p></div>
      </div>`;
    $$<HTMLAnchorElement>('a[data-proj]', panel).forEach(a => a.addEventListener('click', () => selectProject(a.dataset.proj!)));
  }
  select(0);
}

// ---------- seven projects ----------
const ICONS: Record<string, string> = {
  shelf: 'M-11,-9 h22 M-11,0 h22 M-11,9 h22 M-11,-12 v24 M11,-12 v24 M-7,-7 h5 v5 h-5 z M1,2 h6 v5 h-6 z',
  wave: 'M-12,4 C-8,-8 -4,-8 0,0 C4,8 8,8 12,-4 M-12,10 h24',
  aircraft: 'M-12,1 L12,-1 M-2,0 L-6,-9 M-2,0 L-6,9 M8,-1 L10,-5 M8,0 L10,4',
  ship: 'M-12,3 L12,3 L8,9 L-8,9 Z M-8,3 v-6 h6 v6 M0,3 v-9 h6 v9',
  capsule: 'M-10,-3 a5,5 0 0 1 5,-5 h10 a5,5 0 0 1 0,10 h-10 a5,5 0 0 1 -5,-5 z M0,-8 v10',
  leaf: 'M-9,9 C-9,-4 0,-10 10,-10 C10,2 2,10 -9,9 Z M-9,9 L4,-4',
  drone: 'M-10,-6 h6 M4,-6 h6 M-7,-6 v4 M7,-6 v4 M-7,-2 h14 v5 h-14 z M0,3 v5',
};
const SHORT: Record<string, string> = { '01': 'Planning Desk', '02': 'Forecast vs Instinct', '03': 'Grounded No More', '04': 'Against the Current', '05': 'The Last Dose', '06': 'Before It Spoils', '07': 'Case for Flight' };
let selectProject: (id: string) => void = () => {};

export function initNetwork() {
  const map = $('#netMap'), card = $('#netCard');
  if (!map || !card) return;
  selectProject = buildNetwork(map, card, SHORT);
}

export function initLit() {
  const host = $('#lit'); if (!host) return;
  host.innerHTML = STUDIES.map(s => `
    <article class="study">
      <p class="st-who">${s.who} · ${s.year}</p>
      <h3><a href="${s.url}" rel="noopener">${s.title}</a></h3>
      <p class="st-venue">${s.venue} <span class="ev pub">Published</span></p>
      <p>${s.finding}</p>
      <p class="st-pop">${s.population}</p>
      <p class="st-use"><b>Why it is here.</b> ${s.useHere}</p>
    </article>`).join('');
}
