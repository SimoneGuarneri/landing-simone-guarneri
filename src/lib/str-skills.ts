/**
 * Figures for the /str-skills/ page, from the str-skills repository (github.com/SimoneGuarneri/str-skills).
 * The words around them live in `strSkills` in it.json / en.json.
 * shortcut: a static snapshot; refresh SCORES and EVALS from the release-gate run before each merge.
 */

/** str-market-research's potential score: points per part, in the order of `strSkills.score.parts`. */
export const SCORE_MAX = [30, 25, 20, 15, 10] as const;

export interface ScoreExample {
  id: 'bologna' | 'padova';
  points: readonly number[];
  /** The example's full report, as a path in the str-skills repository. */
  report: string;
}

/** The two synthetic examples, from the reports they link to. */
export const SCORES: readonly ScoreExample[] = [
  { id: 'bologna', points: [0, 4.7, 14.9, 5, 6.3], report: 'skills/str-market-research/examples/synthetic-bologna/report.md' },
  { id: 'padova', points: [30, 25, 14.1, 5, 6.1], report: 'skills/str-deal-analyzer/examples/synthetic-padova/report.md' },
];

/** The headline score, as the reports round it. */
export const total = (e: ScoreExample) => Math.round(e.points.reduce((s, p) => s + p, 0));

/** Share of eval checks passed (%), with the skill and plain Claude, per skill id. Latest full run: November 2026. */
export const EVALS: Readonly<Record<string, { with: number; without: number }>> = {
  'str-listing-writer': { with: 94, without: 75 },
  'str-compliance-check': { with: 90, without: 56 },
  'str-market-research': { with: 95, without: 45 },
  'str-deal-analyzer': { with: 100, without: 78 },
};

/** Verbatim copy of str-market-research/examples/synthetic-bologna/handoff.yaml. */
export const HANDOFF = `str_handoff:
  version: 1
  subject: { type: apartment, guests: 3, bedrooms: 1, zone: "Bolognina, Bologna", country: IT }
  currency: EUR
  adr: 94
  occupancy: 0.698
  ramp_up_year1: 0.7
  monthly:
    - [82, 0.58]
    - [92, 0.72]
    - [95, 0.74]
    - [98, 0.76]
    - [105, 0.80]
    - [96, 0.74]
    - [88, 0.66]
    - [78, 0.52]
    - [98, 0.76]
    - [104, 0.80]
    - [90, 0.68]
    - [92, 0.62]
  comps_occupancy_median: 0.71
  supply_growth_pct: 0.04
  regulation: unverified
  offpeak_revenue_share: 0.69
  sources:
    - { figure: adr, label: ESTIMATED, source: "pasted Airbnb comps, asking price -12%, read 2026-11" }
    - { figure: occupancy, label: ESTIMATED, source: "review-based proxy on pasted comps; InsideBnB 2026-09 cross-check 64% (capped)" }
    - { figure: monthly, label: REAL, source: "regional tourism statistics, Bologna 2025 (shape only)" }
    - { figure: supply_growth_pct, label: REAL, source: "InsideBnB 2026-09 vs 2025-09 listing counts" }
`;

export type Token = { kind: 'key' | 'label' | 'text'; text: string };

/** One YAML line split into keys, REAL / ESTIMATED labels and the rest, for the page's code block. */
export const tokens = (line: string): Token[] => {
  const out: Token[] = [];
  let at = 0;
  for (const m of line.matchAll(/([a-z_0-9]+)(?=:(?:\s|$))|\b(REAL|ESTIMATED)\b/g)) {
    if (m.index > at) out.push({ kind: 'text', text: line.slice(at, m.index) });
    out.push({ kind: m[1] ? 'key' : 'label', text: m[0] });
    at = m.index + m[0].length;
  }
  if (at < line.length) out.push({ kind: 'text', text: line.slice(at) });
  return out;
};
