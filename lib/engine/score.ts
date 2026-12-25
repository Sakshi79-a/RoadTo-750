import type { Card, FactorId, Profile } from "./types.ts";

/**
 * Bureaus do not publish their formula, so this is an estimate and the app says so.
 *
 * Weights are the approximate public ones (BankBazaar: 35/30/15/10/10).
 * We never show a score computed from scratch. The user's real score is the anchor,
 * and the model is only used for the DIFFERENCE a step makes.
 */
export const FACTORS: Record<FactorId, { label: string; weight: number }> = {
  payment: { label: "Paying on time", weight: 0.35 },
  utilisation: { label: "How much of your card limit you use", weight: 0.3 },
  age: { label: "Age of your credit history", weight: 0.15 },
  mix: { label: "Mix of cards and loans", weight: 0.1 },
  enquiries: { label: "Recent applications", weight: 0.1 },
};

const SCORE_MIN = 300;
const SCORE_MAX = 900;

/** Halves every modelled change until check-ins give us real data to calibrate with. */
const CAUTION = 0.5;
/** The range shown around an estimate, as a share of it. */
export const SPREAD = 0.35;

type Point = [x: number, y: number];

/** Straight lines between known points. Every curve below can be read off its table. */
function curve(points: Point[], x: number): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (x <= x1) return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
  }
  return points[points.length - 1][1];
}

const UTILISATION: Point[] = [[0.1, 1], [0.3, 0.85], [0.5, 0.6], [0.75, 0.35], [1, 0.1]];
const LATE: Point[] = [[0, 1], [1, 0.7], [2, 0.5], [4, 0.25], [8, 0.1]];
const AGE: Point[] = [[0, 0.2], [2, 0.5], [5, 0.8], [10, 1]];
const ENQUIRIES: Point[] = [[0, 1], [1, 0.9], [3, 0.6], [5, 0.3], [8, 0.1]];
const ISSUE_PENALTY = { "not-mine": 0.25, "wrong-late": 0.25, "paid-but-open": 0.15 } as const;

export const cardUse = (c: Card) => (c.limit > 0 ? c.balance / c.limit : 0);

export function overallUse(cards: Card[]): number {
  const limit = cards.reduce((sum, c) => sum + c.limit, 0);
  return limit > 0 ? cards.reduce((sum, c) => sum + c.balance, 0) / limit : 0;
}

/** Health of each factor, from 0 (hurting a lot) to 1 (nothing to fix). */
export function factorHealth(p: Profile): Record<FactorId, number> {
  const penalty = p.issues.reduce((sum, i) => sum + ISSUE_PENALTY[i.kind], 0);
  const payment = curve(LATE, p.latePayments) * (p.overdue > 0 ? 0.5 : 1) - penalty;

  const worstCard = Math.max(0, ...p.cards.map(cardUse));
  const utilisation = p.cards.length
    ? 0.6 * curve(UTILISATION, overallUse(p.cards)) + 0.4 * curve(UTILISATION, worstCard)
    : 0.5; // no card means no evidence either way

  return {
    payment: Math.max(0.05, payment),
    utilisation,
    age: curve(AGE, p.oldestYears),
    mix: p.cards.length && p.hasLoan ? 1 : p.cards.length || p.hasLoan ? 0.6 : 0.2,
    enquiries: curve(ENQUIRIES, p.enquiries),
  };
}

function modelIndex(p: Profile): number {
  const health = factorHealth(p);
  const weighted = (Object.keys(FACTORS) as FactorId[]).reduce(
    (sum, id) => sum + FACTORS[id].weight * health[id],
    0,
  );
  return SCORE_MIN + (SCORE_MAX - SCORE_MIN) * weighted;
}

/** Estimated points gained by going from one state of the profile to another. */
export function gainBetween(before: Profile, after: Profile): number {
  return (modelIndex(after) - modelIndex(before)) * CAUTION;
}

export const clampScore = (n: number) => Math.min(SCORE_MAX, Math.max(SCORE_MIN, Math.round(n)));

/** An honest range, rounded to 5 so it does not look more exact than it is. */
export function gainRange(gain: number): [low: number, high: number] {
  const to5 = (n: number) => Math.round(n / 5) * 5;
  return [to5(gain * (1 - SPREAD)), to5(gain * (1 + SPREAD))];
}
