import { describe, expect, it } from 'vitest';
import { EVALS, HANDOFF, SCORE_MAX, SCORES, tokens, total } from '../../src/lib/str-skills';
import it_ from '../../src/content/it.json';
import en_ from '../../src/content/en.json';

describe('str-skills score examples', () => {
  it('the parts weigh 100 points in all', () => {
    expect(SCORE_MAX.reduce((s, p) => s + p, 0)).toBe(100);
  });

  it('each example adds up to its report headline, within each part’s maximum', () => {
    expect(SCORES.map(total)).toEqual([31, 80]);
    for (const e of SCORES) {
      expect(e.points).toHaveLength(SCORE_MAX.length);
      e.points.forEach((p, i) => expect(p).toBeLessThanOrEqual(SCORE_MAX[i]));
    }
  });

  it('every skill on the page has eval scores, and every example its copy', () => {
    expect(Object.keys(EVALS).sort()).toEqual(it_.strSkills.skills.map((s) => s.id).sort());
    expect(SCORES.map((e) => e.id).sort()).toEqual(Object.keys(it_.strSkills.score.examples).sort());
    expect(it_.strSkills.score.parts).toHaveLength(SCORE_MAX.length);
  });
});

describe('handoff block tokens', () => {
  it('splits keys and labels and keeps every character', () => {
    const line = '    - { figure: adr, label: ESTIMATED, source: "comps, read 2026-11" }';
    const t = tokens(line);
    expect(t.map((x) => x.text).join('')).toBe(line);
    expect(t.filter((x) => x.kind === 'key').map((x) => x.text)).toEqual(['figure', 'label', 'source']);
    expect(t.filter((x) => x.kind === 'label').map((x) => x.text)).toEqual(['ESTIMATED']);
  });

  it('reads a key at the end of a line, and leaves list items alone', () => {
    expect(tokens('str_handoff:')).toEqual([
      { kind: 'key', text: 'str_handoff' },
      { kind: 'text', text: ':' },
    ]);
    expect(tokens('    - [82, 0.58]')).toEqual([{ kind: 'text', text: '    - [82, 0.58]' }]);
  });

  it('the block opens with str_handoff and labels its sources', () => {
    expect(HANDOFF.startsWith('str_handoff:\n')).toBe(true);
    expect(HANDOFF).toMatch(/label: REAL/);
    expect(HANDOFF).toMatch(/label: ESTIMATED/);
  });
});

describe('title claim', () => {
  // Translated, it read badly ("Funzionano al meglio con Claude"): the pill keeps the English line on both pages.
  it('stays in English on the Italian page too', () => {
    expect(it_.strSkills.claim).toBe(en_.strSkills.claim);
  });
});

describe('output samples', () => {
  const sample = (copy: typeof it_, id: string) => copy.strSkills.skills.find((k) => k.id === id)!.sample;
  // "13.354 €" and "−€1,741" (U+2212 minus) read as 13354 and -1741.
  const amount = (v: string) => Number(v.replace('−', '-').replace(/[^\d-]/g, ''));

  for (const [lang, copy] of [
    ['it', it_],
    ['en', en_],
  ] as const) {
    it(`${lang}: each listing title is as long as the count beside it, within Airbnb's limit`, () => {
      for (const r of sample(copy, 'str-listing-writer').rows) {
        const [n, max] = r.value.split('/').map(Number);
        expect([...r.label].length).toBe(n);
        expect(n).toBeLessThanOrEqual(max);
      }
    });

    it(`${lang}: the deal sample adds up from margin to net`, () => {
      const v = sample(copy, 'str-deal-analyzer').rows.map((r) => amount(r.value));
      expect(v.slice(0, -1).reduce((s, x) => s + x, 0)).toBe(v.at(-1));
    });
  }
});
