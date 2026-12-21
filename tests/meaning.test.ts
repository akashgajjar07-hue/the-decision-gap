// Meaning checks: not only the numbers, but what each claim says about its threshold, comparator and scope.
// Added after Akash and Atlas's final review (see data/claim_corrections.csv).
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import ev from '../src/data/evidence.json';
import { simulate } from '../src/sections/warehouse';

const E = ev as any;
const read = (p: string) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const files = ['index.html', 'evidence.html', 'README.md',
  // every handover and reference document (history/ is a dated record of earlier wording and is excluded)
  ...readdirSync(new URL('../docs', import.meta.url), { recursive: true }).map(String).filter(f => f.endsWith('.md') && !f.startsWith('history')).map(f => 'docs/' + f),
  ...['exp1', 'warehouse', 'maritime', 'callcharts', 'room', 'framework'].map(f => `src/sections/${f}.ts`), 'src/data/content.ts', 'src/hero/hero3d.js'];
const text = Object.fromEntries(files.map(f => [f, read(f)]));
const visible = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('wording that misstates a claim is gone from every page and document', () => {
  const banned: [RegExp, string][] = [
    [/clairvoyant|planner with perfect foresight|perfect-foresight planner|1 would need perfect foresight/i, 'score 1 is an idealised reference, not a clairvoyant policy'],
    [/no new data|no new facts|only reinterpret|same information/i, 'the cut-off encodes knowledge of the supplier'],
    [/(once|when) (it (is|was) )?(one|1) period (overdue|past|late)|1\+ period/i, 'the rule is more than one period overdue'],
    [/cannot lose on average|can never lose|never has negative value/i, 'value-of-information claims are qualified'],
    [/same weight|equally certain to the model/i, 'describe the demonstrated rule, not models in general'],
    [/\d[\d,]* demand patterns/i, 'demand paths (1,000) are not demand-pattern variants (40)'],
  ];
  for (const [re, why] of banned) it(why, () => {
    const hits = files.filter(f => re.test(visible(text[f])));
    expect(hits, `${re} found in ${hits.join(', ')}`).toEqual([]);
  });
});

describe('claims keep their threshold, scope and comparator', () => {
  const claim = (id: string) => E.claims.find((c: any) => c.id === id);
  it('E1-02 states "more than one period" and that it encodes knowledge of the supplier', () => {
    expect(claim('E1-02').claim_plain).toMatch(/more than one period/);
    expect(claim('E1-02').correction).toMatch(/encodes knowledge of the supplier/);
  });
  it('E1-01 defines 1 as an idealised reference with losses floored at 0', () => {
    expect(claim('E1-01').unit).toMatch(/idealised reference/);
    expect(claim('E1-01').unit).toMatch(/floored at 0/);
  });
  it('E1-15: +0.004 is the 8-scenario average; severe delay alone is about +0.039', () => {
    expect(claim('E1-15').claim_plain).toMatch(/8 delay scenarios/);
    expect(claim('E1-15').qualification).toMatch(/severe-delay scenario alone .*\+0\.039/);
    const p = visible(text['index.html']);
    const s = p.slice(p.indexOf('+0.004') - 400, p.indexOf('+0.004') + 300);
    expect(s).toMatch(/eight robustness scenarios/);
    expect(s).toMatch(/\+0\.039/);
  });
  it('E1-05 counts 40 demand-pattern variants, not demand paths', () => {
    expect(claim('E1-05').claim_plain).toMatch(/40 demand-pattern variants/);
    expect(claim('E1-05').claim_plain).toMatch(/1,000 demand paths/);
  });
  it('the severe-delay +0.039 matches the robustness summary', () => {
    const lines = read('data/source/exp1_robustness_summary.csv').trim().split('\n').map(l => l.split(','));
    const get = (p: string) => +lines.find(l => l[0] === 'severe' && l[1] === p)![2];
    expect((get('Weighted by chance') - get('Overdue 1')).toFixed(3)).toBe('0.039');
  });
  it('every value of information claim names its conditions', () => {
    expect(claim('E2-03').qualification).toMatch(/correct model/);
    expect(claim('E1-07').qualification).toMatch(/correct model/);
  });
  it('the Decision Room and charts use the corrected rule name', () => {
    expect(E.catalog_exp1.some((c: any) => c.choice === 'Write it off once more than 1 period overdue')).toBe(true);
    expect(E.catalog_exp1.some((c: any) => /once 1 period/.test(c.choice + c.best_on_score + c.best_on_fill))).toBe(false);
  });
});

describe('the teaching model uses the experiment’s boundary', () => {
  it('one period overdue is still counted; two periods overdue is written off', () => {
    const s = simulate('lost', 'writeoff');
    const o1 = (t: number) => s[t].pipe.find(o => o.id === 'O1')!;
    expect(o1(3).counted).toBe(true);   // due period 2; period 3 = one period overdue: still counted
    expect(o1(4).counted).toBe(false);  // period 4 = two periods overdue: written off
    expect(s[3].order).toBe(0);
    expect(s[4].order).toBe(220);
  });
  it('a late order that is written off creates duplicate stock', () => {
    const s = simulate('late', 'writeoff');
    expect(Math.max(...s.map(x => x.end))).toBe(300);
  });
});

describe('recommendations never say to write off automatically', () => {
  it('each "which decision changes" note on writing off mentions the supplier record', () => {
    const t = text['src/sections/exp1.ts'];
    for (const m of t.matchAll(/Which decision changes<\/dt><dd>([^<]*)/g)) if (/write|lost/i.test(m[1])) expect(m[1]).toMatch(/supplier/);
  });
});
