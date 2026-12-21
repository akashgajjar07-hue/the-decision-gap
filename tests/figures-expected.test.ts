// Writes the teaching model's expected state for every warehouse combination (3 truths x 2 rules x 11 periods = 66)
// to qa/out/expected-warehouse.json. qa/figures.mjs then checks the rendered page against it, so the
// simulation is the single source of truth for the scene, the period summary, the callouts and the text alternative.
import { describe, it, expect } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { simulate, TEACH } from '../src/sections/warehouse';
import { PROJECTS } from '../src/data/content';

describe('warehouse expected states for the browser figure audit', () => {
  it('covers all 66 combinations and writes them out', () => {
    const rows: any[] = [];
    for (const truth of ['ontime', 'late', 'lost'] as const) for (const rule of ['keep', 'writeoff'] as const) {
      const s = simulate(truth, rule);
      expect(s.length).toBe(TEACH.N);
      for (const st of s) {
        const dropped = st.pipe.filter(o => !o.counted).reduce((a, o) => a + o.q, 0);
        // internal identities the drawing relies on
        expect(st.start).toBe(st.opening + st.inbound);
        expect(st.end).toBe(st.start - st.served);
        expect(st.pos).toBe(st.end + st.counted);
        expect(st.order).toBe(Math.max(0, TEACH.TARGET - st.pos));
        rows.push({ truth, rule, t: st.t, opening: st.opening, inbound: st.inbound, served: st.served, unmet: st.unmet, end: st.end, counted: st.counted, pos: st.pos, order: st.order, missed: st.missed, dropped });
      }
    }
    expect(rows.length).toBe(66);
    mkdirSync(new URL('../qa/out/', import.meta.url), { recursive: true });
    writeFileSync(new URL('../qa/out/expected-warehouse.json', import.meta.url), JSON.stringify(rows));
  });
});

describe('project cards expected content for the browser figure audit', () => {
  it('writes the seven projects', () => {
    expect(PROJECTS.length).toBe(7);
    writeFileSync(new URL('../qa/out/expected-projects.json', import.meta.url), JSON.stringify(PROJECTS.map(p => ({ id: p.id, title: p.title, limit: p.limit, live: p.live, repo: p.repo }))));
  });
});
