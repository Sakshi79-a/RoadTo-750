import type { HomeLoan } from "./types.ts";

/**
 * Extra interest by score band, in percentage points over the best rate.
 * Low end of published ranges: Sure's blog (June 2026) puts 700-749 at 0.25-0.5 higher,
 * and a public comparison table puts 650-699 about 0.8 higher. Real banks differ.
 */
export const BANDS = [
  { from: 750, extra: 0, label: "750 and above" },
  { from: 700, extra: 0.25, label: "700 to 749" },
  { from: 650, extra: 0.8, label: "650 to 699" },
  { from: 300, extra: null, label: "Below 650" }, // most large banks say no
] as const;

export const bandFor = (score: number) => BANDS.find((b) => score >= b.from) ?? BANDS[BANDS.length - 1];

export function emi(principal: number, ratePct: number, years: number): number {
  const r = ratePct / 1200;
  const n = years * 12;
  if (r === 0) return principal / n;
  const growth = (1 + r) ** n;
  return (principal * r * growth) / (growth - 1);
}

export type LoanSaving = { monthly: number; total: number; fromRate: number; toRate: number };

/** What moving between two scores is worth, or null when we can't put a number on it. */
export function loanSaving(loan: HomeLoan, fromScore: number, toScore: number): LoanSaving | null {
  const from = bandFor(fromScore);
  const to = bandFor(toScore);
  if (loan.status === "none" || from.extra === null || to.extra === null || to.from <= from.from) return null;
  const fromRate = loan.bestRate + from.extra;
  const toRate = loan.bestRate + to.extra;
  const monthly = emi(loan.amount, fromRate, loan.years) - emi(loan.amount, toRate, loan.years);
  return { monthly, total: monthly * loan.years * 12, fromRate, toRate };
}
