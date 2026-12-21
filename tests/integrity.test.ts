// The research files under data/source/ must stay byte-identical to the approved evidence package.
// Post-approval wording or citation updates live in data/claim_corrections.csv, data/source_updates.csv
// and data/correction_additions.csv, and are applied by scripts/build_data.py.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const list = readFileSync(new URL('../data/SOURCE_SHA256.txt', import.meta.url), 'utf8').trim().split('\n').map(l => l.trim().split(/\s+/));
describe('approved research files are unchanged', () => {
  it('lists the source files', () => expect(list.length).toBeGreaterThan(10));
  for (const [hash, name] of list) it(name, () => {
    const got = createHash('sha256').update(readFileSync(new URL('../data/source/' + name.replace(/^\*/, ''), import.meta.url))).digest('hex');
    expect(got).toBe(hash);
  });
});
