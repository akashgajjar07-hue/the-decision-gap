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
import './styles/warehouse.css';
import './styles/maritime.css';
import './styles/room.css';
import './styles/network.css';
import './styles/results.css';
import './styles/callcharts.css';
import ev from './data/evidence.json';
import { $, $$, observeLayout, installFocusIndicators } from './lib/dom';
import { initExp1Charts } from './sections/exp1';
import { initWarehouse, initLostLate } from './sections/warehouse';
import { initSea } from './sections/maritime';
import { initCallCharts } from './sections/callcharts';
import { initFramework, initNetwork, initLit } from './sections/framework';
import { initRoom } from './sections/room';

document.documentElement.classList.add('js');
installFocusIndicators();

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
safe('lostLate', initLostLate);
safe('exp1', initExp1Charts);
safe('sea', initSea);
safe('callCharts', initCallCharts);
safe('framework', initFramework);
safe('network', initNetwork);
safe('lit', initLit);
safe('room', initRoom);

// HERO:START (owned by the hero work)
// ---------- hero: the open-order story (plain DOM, always on) and the lazy Two Minds scene ----------
import { initStory } from './hero/story'; // (imports are hoisted; kept inside the hero region)
const story = initStory();
const hero = $('#top'), stage = $('#box');
const canWebGL = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
const saveData = (navigator as any).connection?.saveData === true;
// Without WebGL the poster is the scene; pin its labels to where the poster shows them
const POSTER = { desk: { w: 1600, h: 1000, gap: [1030, 217], node: [1030, 398], human: [646, 163], machine: [1420, 162], b: [1029, 612] },
  mob: { w: 780, h: 860, gap: [389, 285], node: [389, 435], human: [175, 834], machine: [585, 834], b: [389, 611] } };
function pinPosterTags() {
  const P = matchMedia('(max-width:860px)').matches ? POSTER.mob : POSTER.desk;
  const W = stage.clientWidth, H = stage.clientHeight, s = Math.max(W / P.w, H / P.h);
  const ox = (W - P.w * s) / 2, oy = (H - P.h * s) / 2;
  // labels are centred on their point (translate -50%); keep each one inside the stage on very narrow phones
  const at = (el: HTMLElement, xy: number[]) => { const hw = el.offsetWidth / 2 + 6; const x = Math.min(W - hw, Math.max(hw, ox + xy[0] * s)); el.style.transform = `translate3d(${x.toFixed(1)}px, ${(oy + xy[1] * s).toFixed(1)}px, 0)`; };
  at($('#tGap'), P.gap); at($('#tHuman'), P.human); at($('#tMachine'), P.machine); at($('#tB'), P.b);
  $('#tGap').style.setProperty('--lead', Math.max(0, (P.node[1] - P.gap[1]) * s - 28).toFixed(0) + 'px');
  $('#tB').style.setProperty('--lead', '0px');
  // on desktop the readout sits under the gap, as it does over the live scene
  const read = $('#heroRead');
  if (P === POSTER.desk) {
    const g = parseFloat(getComputedStyle($('#copy')).left) || 16, cw = read.offsetWidth, cr = $('#copy').getBoundingClientRect().right - stage.getBoundingClientRect().left;
    read.style.left = (W < 1200 ? g : Math.max(cr + 16, Math.min(W - cw - g, ox + P.node[0] * s - cw / 2))) + 'px';
  } else read.style.left = '';
}
function noGL() {
  hero.classList.remove('gl-boot'); stage.classList.add('no-gl'); hero.classList.add('tags-on', 'still', 'nogl');
  $('#pause').hidden = true; // nothing moves without WebGL
  pinPosterTags(); observeLayout(stage, pinPosterTags);
}
if (canWebGL && !saveData && !location.search.includes('poster')) {
  // the opening assembles from darkness, so the still poster only stays up when motion is reduced
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && location.hash !== '#clean') hero.classList.add('gl-boot');
  import('./hero/hero3d.js')
    .then(m => m.initHero(story))
    .then(ok => { if (ok) requestAnimationFrame(() => hero.classList.add('gl-on')); else noGL(); })
    .catch(err => { console.error('hero', err); noGL(); });
} else noGL();
// HERO:END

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
