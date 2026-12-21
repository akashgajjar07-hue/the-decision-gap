// Every number typed into the page text is checked against the evidence file built from the
// approved CSVs. If a source file changes, these tests fail until the copy is updated.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import ev from '../src/data/evidence.json';
import { PROJECTS } from '../src/data/content';
import { simulate, TEACH } from '../src/sections/warehouse';

const E = ev as any;
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const minus = (s: string) => s.replace(/-/g, '−');
const signed = (v: number, d: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const pct = (v: number) => Math.round(v * 100) + '%';
const int = (v: number) => Math.round(Math.abs(v)).toLocaleString('en-US');
const info = (c: string, q: number, w: string) => E.exp2.information.find((r: any) => r.case === c && r.q === q && r.what === w);
const pol = (id: string) => E.exp1.c1.policies.find((p: any) => p.id === id);
const con = (id: string) => E.exp1.c1.contrasts.find((p: any) => p.id === id);
const delay = (c: string) => E.exp2.delay.find((d: any) => d.case === c && d.q === 0.3).threshold;
const be = E.exp2.break_even.map((b: any) => b.break_even);

const expected: Record<string, string> = {
  'E1-02': signed(con('B-A').diff, 2),
  'c1.problems': E.exp1.c1.problems.toLocaleString('en-US'),
  'E1-03a': pct(pol('A').fill),
  'E1-03b': pct(pol('B').fill),
  'E1-03a1': (pol('A').fill * 100).toFixed(1) + '%',
  'E1-03b1': (pol('B').fill * 100).toFixed(1) + '%',
  'E1-03pp': '+' + ((pol('B').fill - pol('A').fill) * 100).toFixed(1),
  'sev11': signed(E.exp1.by_ratio[0].severe.diff, 2),
  'E2-02': int(info('B', 0.3, 'ask VSL-N1').value),
  'E2-03': int(E.exp2.trust.find((t: any) => t.case === 'B' && t.q === 0.3 && t.ship === 'VSL-N1' && t.believed === 0.9 && t.true === 0.6).value),
  'E1-06': signed(con('C-B').diff, 3),
  'E1-15': signed(E.exp1.c2.H6.diff, 3),
  'E2-05': int(info('B', 0.3, 'assume every ship accepts').value),
  'E2-04': `${pct(Math.min(...be))} to ${pct(Math.max(...be))}`,
  'E2-06a': pct(delay('A')),
  'E2-06b': pct(delay('B')),
};

describe('numbers typed in the page match the evidence', () => {
  const found = [...html.matchAll(/data-check="([^"]+)">([^<]+)</g)];
  it('every data-check span is known', () => {
    expect(found.length).toBeGreaterThan(5); // the rest are rendered at runtime and checked in qa/run-qa.mjs
    for (const [, key] of found) expect(Object.keys(expected)).toContain(key);
  });
  for (const [, key, txt] of found) {
    it(`${key} = ${txt}`, () => expect(minus(txt.trim())).toBe(minus(expected[key])));
  }
});

describe('numbers rendered at runtime match the evidence (captured by qa/run-qa.mjs)', () => {
  const f = new URL('../qa/out/runtime-checks.json', import.meta.url);
  const spans: [string, string][] = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : [];
  it.skipIf(!spans.length)('every runtime data-check key is known', () => {
    for (const [key] of spans) expect(Object.keys(expected)).toContain(key);
  });
  for (const [key, txt] of spans) it(`runtime ${key} = ${txt}`, () => expect(minus(txt.trim())).toBe(minus(expected[key])));
});

describe('evidence file agrees with the approved register', () => {
  const N = E.numbers;
  it('E1-01 baseline score', () => expect(pol('A').score.toFixed(3)).toBe(N['E1-01'].value));
  it('E1-02 gain and interval', () => {
    expect(signed(con('B-A').diff, 3)).toBe(minus(N['E1-02'].value));
    expect(`${con('B-A').lo.toFixed(3)} to ${con('B-A').hi.toFixed(3)}`).toBe(N['E1-02'].uncertainty_95);
  });
  it('E1-03 and E1-04 demand met and stock', () => {
    expect(`${pct(pol('A').fill)} -> ${pct(pol('B').fill)}`).toBe(N['E1-03'].value);
    expect(`${pol('A').avg_inv.toFixed(2)} -> ${pol('B').avg_inv.toFixed(2)}`).toBe(N['E1-04'].value);
  });
  it('E1-07, E1-08 believing fallible suppliers', () => {
    expect(minus(signed(con('J-B').diff, 3))).toBe(minus(N['E1-07'].value));
    expect(minus(signed(con('K-B').diff, 3))).toBe(minus(N['E1-08'].value));
  });
  it('E1-12 severe delay average', () => expect(minus(signed(E.exp1.c2.H5.diff, 3))).toBe(minus(N['E1-12'].value)));
  it('E1-13 by cost ratio', () => {
    const v = E.exp1.by_ratio.map((r: any) => signed(r.severe.diff, 3));
    expect(N['E1-13'].value).toContain(`1:1 ${v[0].replace('−', '-')}`);
    expect(N['E1-13'].value).toContain(`19:1 ${v[2]}`);
  });
  it('E1-14 severe demand met and stock', () => {
    const o = E.exp1.c2.overall;
    expect(N['E1-14'].value).toContain(`${pct(o['Retain every order'].fill)} -> ${pct(o['Overdue 1'].fill)} met`);
    expect(N['E1-14'].value).toContain(`stock ${o['Retain every order'].avg_inv.toFixed(2)} -> ${o['Overdue 1'].avg_inv.toFixed(2)}`);
  });
  it('E2-01 base cost and E2-02 value with interval', () => {
    expect('AED ' + int(E.exp2.base['B|0.3'])).toBe(N['E2-01'].value);
    const r = info('B', 0.3, 'ask VSL-N1');
    expect(`${int(r.value - r.ci)} to ${int(r.value + r.ci)}`).toBe(N['E2-02'].uncertainty_95.split(' (')[0]);
  });
  it('E2-04 break-even range across 18 settings', () => { expect(be.length).toBe(18); expect(N['E2-04'].value).toBe(`${pct(Math.min(...be))} to ${pct(Math.max(...be))}`); });
});

describe('scenario catalogs', () => {
  it('phone-call states are unique (fixes the 0.75 → 0.8 rounding)', () => {
    const keys = new Set(E.exp2.trust.map((t: any) => [t.case, t.q, t.ship, t.believed, t.true].join('|')));
    expect(keys.size).toBe(E.exp2.trust.length);
    expect(E.exp2.trust.length).toBe(756);
  });
  it('order states: 27, two cohorts never mixed', () => {
    expect(E.catalog_exp1.length).toBe(27);
    expect(new Set(E.catalog_exp1.map((c: any) => c.cohort))).toEqual(new Set(['C1', 'C2']));
  });
});

describe('project figures come from the claim register', () => {
  for (const p of PROJECTS.filter(p => p.figureCheck)) {
    it(`${p.id} ${p.figureCheck}`, () => {
      const claim = E.claims.find((c: any) => c.id === p.figureCheck);
      const nums = (s: string) => (s.match(/\d[\d,.]*/g) || []).map(x => x.replace(/[.,]$/, ''));
      for (const n of nums(claim.value).slice(0, 3)) expect(p.figure.replace(/,/g, '')).toContain(n.replace(/,/g, ''));
    });
  }
});

describe('teaching model', () => {
  it('stock balance holds in every case', () => {
    for (const truth of ['lost', 'late'] as const) for (const rule of ['keep', 'writeoff'] as const) {
      const s = simulate(truth, rule);
      expect(s.length).toBe(TEACH.N);
      for (const st of s) { expect(st.end).toBe(st.start - st.served); expect(st.pos).toBe(st.end + st.counted); expect(st.order).toBe(Math.max(0, TEACH.TARGET - st.pos)); }
    }
  });
  it('tells the intended story', () => {
    expect(simulate('lost', 'keep')[10].missed).toBeGreaterThan(simulate('lost', 'writeoff')[10].missed);
    expect(Math.max(...simulate('late', 'writeoff').map(s => s.start))).toBeGreaterThan(Math.max(...simulate('late', 'keep').map(s => s.start)));
  });
});
