import type { IssueKind, Profile } from "./engine/types.ts";

/** Thrown for bad input. The message is shown to the user, so it says what to fix. */
export class InputError extends Error {}

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});

function num(v: unknown, label: string, min: number, max: number): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new InputError(`Enter ${label}.`);
  if (v < min || v > max) {
    throw new InputError(`${label[0].toUpperCase()}${label.slice(1)} should be between ${min.toLocaleString("en-IN")} and ${max.toLocaleString("en-IN")}.`);
  }
  return v;
}

function text(v: unknown, label: string): string {
  const s = typeof v === "string" ? v.trim().slice(0, 40) : "";
  if (!s) throw new InputError(`Enter ${label}.`);
  return s;
}

const KINDS: IssueKind[] = ["not-mine", "paid-but-open", "wrong-late"];
const CRORE = 1e7;

export const parseScore = (v: unknown) => Math.round(num(v, "your score", 300, 900));
export const parseCash = (v: unknown) => Math.round(num(v, "the amount you can pay", 0, CRORE));

export function parseProfile(input: unknown): Profile {
  const p = obj(input);
  const loan = obj(p.homeLoan);
  const cards = Array.isArray(p.cards) ? p.cards.slice(0, 10) : [];
  const issues = Array.isArray(p.issues) ? p.issues.slice(0, 10) : [];
  const status = loan.status === "planning" || loan.status === "existing" ? loan.status : "none";

  return {
    name: text(p.name, "your first name"),
    score: parseScore(p.score),
    // Ids are ours, not the client's, because step ids like "pay:c0" are built from them.
    cards: cards.map(obj).map((c, i) => {
      const name = text(c.name, `a name for card ${i + 1}`);
      return {
        id: `c${i}`, name,
        limit: num(c.limit, `the limit on ${name}`, 1000, CRORE),
        balance: num(c.balance, `the balance on ${name}`, 0, CRORE),
      };
    }),
    latePayments: Math.round(num(p.latePayments, "late payments", 0, 100)),
    overdue: num(p.overdue, "the overdue amount", 0, CRORE),
    enquiries: Math.round(num(p.enquiries, "recent applications", 0, 100)),
    oldestYears: num(p.oldestYears, "the age of your oldest account", 0, 60),
    hasLoan: p.hasLoan === true,
    issues: issues.map(obj).map((x, i) => {
      const kind = KINDS.find((k) => k === x.kind);
      if (!kind) throw new InputError("Pick what is wrong with the report.");
      return { id: `i${i}`, kind, lender: text(x.lender, "the lender's name on the wrong entry") };
    }),
    autopay: p.autopay === true,
    spareCash: parseCash(p.spareCash),
    homeLoan: status === "none"
      ? { status, amount: 0, years: 0, bestRate: 0 }
      : {
          status,
          amount: num(loan.amount, "the home loan amount", 100000, 100 * CRORE),
          years: num(loan.years, "home loan years", 1, 30),
          bestRate: num(loan.bestRate, "the best rate", 5, 20),
        },
  };
}
