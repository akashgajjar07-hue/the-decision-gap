import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/space-grotesk/latin-300.css';
import '@fontsource/space-grotesk/latin-400.css';
import '@fontsource/space-grotesk/latin-500.css';
import './styles/base.css';
import './styles/site.css';
import './styles/hero.css';
import './styles/sections.css';
import ev from './data/evidence.json';
import { $, $$ } from './lib/dom';
import { initWarehouse, initExp1Charts } from './sections/exp1';
import { initSea, initExp2Charts } from './sections/exp2';
import { initFramework, initNetwork, initLit } from './sections/framework';
import { initRoom } from './sections/room';

document.documentElement.classList.add('js');

// ---------- bar, menu, progress, current section ----------
const bar = $('#bar'), prog = $('#progress'), menuBtn = $<HTMLButtonElement>('#menuBtn'), nav = $('#siteNav');
const onScroll = () => {
  bar.classList.toggle('solid', scrollY > 40);
  const max = document.documentElement.scrollHeight - innerHeight;
  prog.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
};
addEventListener('scroll', onScroll, { passive: true }); onScroll();
menuBtn.addEventListener('click', () => { const o = nav.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); menuBtn.textContent = o ? 'Close' : 'Menu'; });
$$<HTMLAnchorElement>('a', nav).forEach(a => a.addEventListener('click', () => { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = 'Menu'; }));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menuBtn.click(); menuBtn.focus(); } });
const navMap: Record<string, string> = { order: '#order', call: '#order', framework: '#framework', projects: '#projects', room: '#room' };
const secIO = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const href = navMap[e.target.id];
  $$<HTMLAnchorElement>('a', nav).forEach(a => a.toggleAttribute('aria-current', a.getAttribute('href') === href));
  $$<HTMLAnchorElement>('a[aria-current]', nav).forEach(a => a.setAttribute('aria-current', 'true'));
}), { rootMargin: '-45% 0px -50% 0px' });
$$('section.chapter').forEach(s => secIO.observe(s));

// ---------- reveal on scroll ----------
const rv = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); rv.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('.rv').forEach(el => rv.observe(el));

// ---------- evidence stats ----------
const E = ev as any;
const stats = $('#evStats');
if (stats) {
  const verified = E.claims.filter((c: any) => c.status.startsWith('verified') || c.status === 'supported').length;
  stats.innerHTML = [
    [E.claims.length, 'claims in the register', `${verified} verified or supported`],
    [E.corrections.length, 'corrections logged', 'including two withdrawn claims'],
    [E.sources.length, 'sources in the ledger', 'each with how much we could read'],
    ['0', 'human participants', 'no people were studied here'],
  ].map(([n, a, b]) => `<div><b class="num">${n}</b><span>${a}</span><small>${b}</small></div>`).join('');
}

// ---------- sections ----------
const safe = (name: string, f: () => void) => { try { f(); } catch (err) { console.error(name, err); } };
safe('warehouse', initWarehouse);
safe('exp1', initExp1Charts);
safe('sea', initSea);
safe('exp2', initExp2Charts);
safe('framework', initFramework);
safe('network', initNetwork);
safe('lit', initLit);
safe('room', initRoom);

// ---------- hero: lazy 3D with a poster fallback ----------
const hero = $('#top');
const canWebGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
const saveData = (navigator as any).connection?.saveData === true;
if (canWebGL && !saveData && !location.search.includes('poster')) {
  import('./hero/hero3d.js').then(m => {
    const ok = m.initHero();
    if (ok !== false) requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('gl-on')));
  }).catch(err => { console.error('hero', err); $('#box').classList.add('no-gl'); });
} else {
  $('#box').classList.add('no-gl');
}

// ---------- chart notes: lead with the takeaway and the limits; the rest one tap away ----------
{
  const KEEP = /^(What it means|Limits)$/;
  let n = 0;
  const mark = (dl: HTMLElement) => dl.querySelectorAll(':scope > div').forEach(d => {
    const t = d.querySelector('dt')?.textContent?.trim() || '';
    d.classList.toggle('extra', !KEEP.test(t));
  });
  document.querySelectorAll<HTMLElement>('dl.read').forEach(dl => {
    if (!dl.id) dl.id = 'read' + ++n;
    mark(dl);
    new MutationObserver(() => mark(dl)).observe(dl, { childList: true });
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'read-more'; b.setAttribute('aria-controls', dl.id); b.setAttribute('aria-expanded', 'false');
    b.textContent = 'More about this chart';
    b.addEventListener('click', () => { const open = dl.classList.toggle('open'); b.setAttribute('aria-expanded', String(open)); b.textContent = open ? 'Show less' : 'More about this chart'; });
    const wrap = document.createElement('div'); wrap.className = 'read-wrap'; dl.before(wrap); wrap.append(dl, b);
  });
}
