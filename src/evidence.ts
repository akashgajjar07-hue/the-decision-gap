import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/space-grotesk/latin-400.css';
import '@fontsource/space-grotesk/latin-500.css';
import './styles/base.css';
import './styles/site.css';
import './styles/evidence.css';
import ev from './data/evidence.json';
import { $, $$, h, installFocusIndicators } from './lib/dom';

document.documentElement.classList.add('js');
installFocusIndicators();
const E = ev as any;
const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// bar
const menuBtn = $<HTMLButtonElement>('#menuBtn'), nav = $('#siteNav'), prog = $('#progress');
menuBtn.addEventListener('click', () => { const o = nav.classList.toggle('open'); menuBtn.setAttribute('aria-expanded', String(o)); menuBtn.textContent = o ? 'Close' : 'Menu'; });
$$<HTMLAnchorElement>('a', nav).forEach(a => a.addEventListener('click', () => { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); menuBtn.textContent = 'Menu'; }));
addEventListener('scroll', () => { const m = document.documentElement.scrollHeight - innerHeight; prog.style.transform = `scaleX(${m > 0 ? scrollY / m : 0})`; }, { passive: true });

// evidence label → class
export function evClass(label: string) {
  const l = label.toLowerCase();
  if (l.startsWith('blocked')) return 'blocked';
  if (l.startsWith('published')) return 'pub';
  if (l.startsWith('reproduced')) return 'rep';
  if (l.startsWith('exploratory')) return 'expl';
  if (l.startsWith('illustr')) return 'illus';
  return 'conf';
}

// benchmark table
const bench = ['B-01', 'B-02', 'B-03', 'B-04', 'B-06', 'B-07'].map(id => E.numbers[id]);
$('#benchTable').innerHTML = `<caption class="sr">InventoryBench reproduction</caption><thead><tr><th scope="col">What</th><th scope="col">Value</th><th scope="col">Evidence</th></tr></thead><tbody>${bench.map(b => `<tr><th scope="row">${esc(b.plain_label)}<small>${esc(b.must_show_with === '-' ? '' : b.must_show_with)}</small></th><td class="n">${esc(b.value)}</td><td><span class="ev ${evClass(b.evidence_label)}">${esc(b.evidence_label)}</span></td></tr>`).join('')}</tbody>`;

// claims
const groups = [['all', 'All'], ['conf', 'Confirmatory'], ['rep', 'Reproduced'], ['pub', 'Published'], ['expl', 'Exploratory'], ['blocked', 'Blocked']];
const fl = $('#claimFilters');
fl.innerHTML = groups.map(([v, l], i) => `<button type="button" data-v="${v}" aria-pressed="${i === 0}">${l} <span>${v === 'all' ? E.claims.length : E.claims.filter((c: any) => evClass(c.evidence_label) === v).length}</span></button>`).join('');
const list = $('#claimList');
function renderClaims(f: string) {
  const rows = E.claims.filter((c: any) => f === 'all' || evClass(c.evidence_label) === f);
  list.innerHTML = rows.map((c: any) => `
    <details class="claim">
      <summary><span class="c-id">${esc(c.id)}</span><span class="c-text">${esc(c.claim_plain)}</span><span class="c-val num">${esc(c.value)}</span><span class="c-st st-${esc(c.status.split(' ')[0])}">${esc(c.status)}</span></summary>
      <dl>
        <div><dt>Evidence</dt><dd><span class="ev ${evClass(c.evidence_label)}">${esc(c.evidence_label)}</span></dd></div>
        <div><dt>Unit</dt><dd>${esc(c.unit)}</dd></div>
        <div><dt>Denominator</dt><dd>${esc(c.denominator)}</dd></div>
        <div><dt>Compared with</dt><dd>${esc(c.comparator)}</dd></div>
        <div><dt>95% interval</dt><dd>${esc(c.uncertainty_95)}</dd></div>
        <div><dt>Source file</dt><dd><code>${esc(c.source_file)}</code></dd></div>
        <div><dt>Commit or version</dt><dd>${esc(c.commit_or_version)}</dd></div>
        <div><dt>Data rights</dt><dd>${esc(c.data_rights)}</dd></div>
        <div><dt>How it was checked</dt><dd>${esc(c.checked_by)}</dd></div>
        <div class="wide"><dt>Qualification</dt><dd>${esc(c.qualification)}</dd></div>
        ${c.correction && c.correction !== '-' ? `<div class="wide"><dt>Correction</dt><dd>${esc(c.correction)}</dd></div>` : ''}
      </dl>
    </details>`).join('');
}
fl.addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (!b) return; $$('button', fl).forEach(x => x.setAttribute('aria-pressed', String(x === b))); renderClaims(b.dataset.v!); });
renderClaims('all');

// corrections
$('#corTable').innerHTML = `<thead><tr><th scope="col">Item</th><th scope="col">Was</th><th scope="col">Now</th><th scope="col">Raised by</th></tr></thead><tbody>${E.corrections.map((c: any) => `<tr><th scope="row">${esc(c.item)}</th><td data-l="Was">${esc(c.was)}</td><td data-l="Now">${esc(c.now)}</td><td data-l="Raised by">${esc(c.raised_by)}</td></tr>`).join('')}</tbody>`;

// sources
const srcT = $('#srcTable');
function renderSources(q: string) {
  const rows = (E.sources as any[]).filter(s => !q || (s.authors + s.title + s.venue + s.relevance + s.finding).toLowerCase().includes(q.toLowerCase()));
  srcT.innerHTML = `<thead><tr><th scope="col">Source</th><th scope="col">What we take from it</th><th scope="col">How much we read</th></tr></thead><tbody>${rows.map(s => {
    const u = s.doi_or_url.startsWith('http') ? s.doi_or_url : 'https://doi.org/' + s.doi_or_url;
    return `<tr><th scope="row"><span class="s-au">${esc(s.authors)} (${esc(s.year)})</span><a href="${esc(u)}" rel="noopener">${esc(s.title)}</a><small>${esc(s.venue)}</small></th><td data-l="What we take from it">${esc(s.finding)}</td><td data-l="How much we read">${esc(s.access_status)}</td></tr>`;
  }).join('')}</tbody>`;
}
$<HTMLInputElement>('#srcSearch').addEventListener('input', e => renderSources((e.target as HTMLInputElement).value));
renderSources('');
