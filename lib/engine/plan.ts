import type { Action, Card, IssueKind, Payment, Profile } from "./types.ts";
import { cardUse, clampScore, gainBetween } from "./score.ts";
import { bandFor, loanSaving, type LoanSaving } from "./homeloan.ts";
import { addDays, reportingDates, shortDate } from "./dates.ts";
import { rupees } from "./money.ts";

/** Below 10% of the limit, paying more saves interest but stops moving the score. */
const TARGET_USE = 0.1;
const STEP = 500;
/** Most banks give their best rate from here, so going higher barely changes what you pay. */
export const GOAL = 750;

/**
 * Splits this month's cash across cards. Each ₹500 goes to whichever card is fullest,
 * because bureaus look at the worst single card as well as the total.
 */
export function splitCash(cards: Card[], cash: number): Payment[] {
  const left = cards.map((c) => ({ ...c }));
  const paid = new Map<string, number>();
  let remaining = Math.max(0, cash);

  while (remaining > 0) {
    const fullest = left.filter((c) => cardUse(c) > TARGET_USE).sort((a, b) => cardUse(b) - cardUse(a))[0];
    if (!fullest) break;
    const amount = Math.min(STEP, remaining, Math.ceil(fullest.balance - fullest.limit * TARGET_USE));
    fullest.balance -= amount;
    remaining -= amount;
    paid.set(fullest.id, (paid.get(fullest.id) ?? 0) + amount);
  }
  return [...paid].map(([cardId, amount]) => ({ cardId, amount }));
}

export const payCards = (p: Profile, payments: Payment[]): Profile => ({
  ...p,
  cards: p.cards.map((c) => {
    const amount = payments.find((x) => x.cardId === c.id)?.amount ?? 0;
    return { ...c, balance: Math.max(0, c.balance - amount) };
  }),
});

/**
 * What the profile looks like once a step has worked. The plan uses it to estimate gains,
 * and the monthly check-in uses it to update the saved profile, so the two can't disagree.
 */
export function applyAction(p: Profile, id: string, cash: number): Profile {
  const [kind, target] = id.split(":");
  switch (kind) {
    case "overdue":
      // Paying stops the damage, but the late mark stays on the report.
      return { ...p, overdue: 0, latePayments: p.latePayments + 1 };
    case "pay":
      return payCards(p, [{ cardId: target, amount: cash }]);
    case "dispute":
      return { ...p, issues: p.issues.filter((i) => i.id !== target) };
    case "autopay":
      return { ...p, autopay: true };
    case "pause":
      return { ...p, enquiries: 0 };
    default:
      return p;
  }
}

const ISSUE_TEXT: Record<IssueKind, { title: (l: string) => string; why: string }> = {
  "not-mine": {
    title: (l) => `Dispute the ${l} account that isn't yours`,
    why: "Someone else's missed payments are being counted as yours. It could also be fraud, so don't leave it.",
  },
  "paid-but-open": {
    title: (l) => `Get your paid-off ${l} loan marked closed`,
    why: "You finished paying, but lenders still see an open debt.",
  },
  "wrong-late": {
    title: (l) => `Dispute the late payment ${l} reported by mistake`,
    why: "Paying on time counts more than anything else, so one wrong entry costs a lot.",
  },
};

export type Plan = {
  /** Steps that raise the score or protect it, best first. */
  actions: Action[];
  /** Score if every counted step works. */
  projected: number;
  /** Same, without the steps that take months. */
  projectedSoon: number;
  /** 750, or null when the score is already there. */
  goal: number | null;
  /** Least cash on cards that reaches the goal along with the other steps, or null if cash alone can't. */
  cashToGoal: number | null;
  saving: LoanSaving | null;
  /** What reaching the goal would save, even if this plan falls short of it. */
  savingAtGoal: LoanSaving | null;
};

function buildActions(p: Profile, today: string): Action[] {
  const actions: Action[] = [];
  const { payBy, showsBy } = reportingDates(today);
  const base = { gain: 0, cash: 0, shortBy: 0, doBy: null, showsBy: null, slow: false };
  let cash = p.spareCash;

  if (p.overdue > 0) {
    const shortBy = Math.max(0, p.overdue - cash);
    cash = Math.max(0, cash - p.overdue);
    actions.push({
      ...base, id: "overdue", factor: "payment", minutes: 10,
      title: `Pay the ${rupees(p.overdue)} that is overdue`,
      why: "Every extra day late does more damage, so this comes before everything else. The late mark stays for a while, but it stops growing.",
      steps: ["Pay the full overdue amount in the lender's own app or site.", "Save the receipt until your report shows it."],
      cash: p.overdue, shortBy, doBy: today, showsBy,
    });
  }

  for (const { cardId, amount } of splitCash(p.cards, cash)) {
    const card = p.cards.find((c) => c.id === cardId)!;
    const after = (card.balance - amount) / card.limit;
    actions.push({
      ...base, id: `pay:${cardId}`, factor: "utilisation", minutes: 5,
      title: `Pay ${rupees(amount)} towards your ${card.name}`,
      why: `You're using ${pct(cardUse(card))} of its limit. This brings it down to ${pct(after)}.`,
      steps: [
        `Pay by ${shortDate(payBy)}, so it posts before your bank next reports to the bureaus.`,
        "Don't wait for the bill. The balance on the reporting date is the one that counts.",
      ],
      cash: amount, doBy: payBy, showsBy,
    });
  }

  for (const issue of p.issues) {
    const text = ISSUE_TEXT[issue.kind];
    actions.push({
      ...base, id: `dispute:${issue.id}`, factor: "payment", minutes: 10,
      title: text.title(issue.lender), why: text.why,
      steps: [
        "Send the letter we've written to the bureau and to the lender.",
        "They have 30 days to fix it. After that they owe you ₹100 for each day of delay.",
      ],
      doBy: addDays(today, 2), showsBy: addDays(today, 32),
    });
  }

  if (p.enquiries > 0) {
    const until = addDays(today, 183);
    actions.push({
      ...base, id: "pause", factor: "enquiries", minutes: 0, slow: true,
      title: `Don't apply for any new credit until ${shortDate(until)}`,
      why: `Your report shows ${p.enquiries} recent ${p.enquiries === 1 ? "application" : "applications"}. Each one looks like a search for money, and they fade with time.`,
      steps: ["Skip card offers, buy-now-pay-later and “check your eligibility” forms.", "Checking your own score is fine. It never lowers it."],
      showsBy: until,
    });
  }

  if (!p.autopay && (p.cards.length > 0 || p.hasLoan)) {
    actions.push({
      ...base, id: "autopay", factor: "payment", minutes: 10,
      title: "Turn on autopay for every card and EMI",
      why: "It adds no points today. It stops one forgotten bill from undoing the rest of this plan.",
      steps: ["Set cards to pay the total due, or at least the minimum.", "Keep the money in that account two days before the due date."],
      doBy: addDays(today, 7),
    });
  }

  if (p.cards.length === 0) {
    actions.push({
      ...base, id: "first-card", factor: "mix", minutes: 30,
      title: "Get a card backed by a fixed deposit",
      why: "Lenders can't score what they can't see. These cards are easy to get and build a history.",
      steps: ["Ask your own bank for one against a small deposit.", "Use it for one bill a month and pay it in full."],
      doBy: addDays(today, 14),
    });
  }
  return actions;
}

/** Works out each step's gain on top of the steps before it, so the parts add up to the whole. */
function addGains(p: Profile, actions: Action[]): Action[] {
  const alone = new Map(actions.map((a) => [a.id, a.shortBy ? 0 : gainBetween(p, applyAction(p, a.id, a.cash))]));
  const rank = (a: Action) => (a.id === "overdue" ? Infinity : a.slow ? -1 : alone.get(a.id)!);
  let state = p;
  return [...actions]
    .sort((a, b) => rank(b) - rank(a))
    .map((a) => {
      if (a.shortBy) return a;
      const after = applyAction(state, a.id, a.cash);
      const gain = gainBetween(state, after);
      state = after;
      return { ...a, gain };
    });
}

const total = (actions: Action[]) => actions.reduce((sum, a) => sum + a.gain, 0);

function cashToReach(p: Profile, goal: number, today: string): number | null {
  const reaches = (cash: number) => {
    const actions = addGains(p, buildActions({ ...p, spareCash: cash }, today));
    return clampScore(p.score + total(actions)) >= goal;
  };
  const most = p.overdue + p.cards.reduce((sum, c) => sum + c.balance, 0);
  if (!reaches(most)) return null;
  let [low, high] = [0, Math.ceil(most / STEP)];
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (reaches(mid * STEP)) high = mid;
    else low = mid + 1;
  }
  return low * STEP;
}

export function buildPlan(p: Profile, today: string): Plan {
  const actions = addGains(p, buildActions(p, today));
  const projected = clampScore(p.score + total(actions));
  const goal = p.score < GOAL ? GOAL : null;

  const saving = loanSaving(p.homeLoan, p.score, projected);
  if (p.homeLoan.status !== "none") actions.push(loanStep(p, projected, goal));

  return {
    actions,
    projected,
    projectedSoon: clampScore(p.score + total(actions.filter((a) => !a.slow))),
    goal,
    cashToGoal: goal ? cashToReach(p, goal, today) : null,
    saving,
    savingAtGoal: goal ? loanSaving(p.homeLoan, p.score, goal) : null,
  };
}

/** The point of the whole plan: turn the better score into a better rate. */
function loanStep(p: Profile, projected: number, goal: number | null): Action {
  const step = { id: "loan", factor: "loan" as const, gain: 0, cash: 0, shortBy: 0, minutes: 20, doBy: null, showsBy: null, slow: true };
  const alsoCounts = "Score isn't the only thing: down payment, job type and the property count too.";

  if (p.homeLoan.status === "existing") {
    const reached = bandFor(projected).from;
    const line = reached > bandFor(p.score).from ? reached : goal;
    return {
      ...step,
      title: goal ? `Once your score passes ${line}, ask your bank to review your home loan rate` : "Ask your bank to review your home loan rate",
      why: "A better score only saves money if the bank reprices you, and it may not offer on its own.",
      steps: ["Ask what spread you pay over the repo rate, and what a new customer with your score gets.", alsoCounts],
    };
  }
  return {
    ...step,
    title: goal ? `Wait for ${goal} before you apply for a home loan, if you can` : "Compare home loan offers",
    why: goal
      ? "The rate you start with can follow you for years, and applying early adds another enquiry to your report."
      : "Your score is already in the top band. From here, comparing lenders saves more than extra points.",
    steps: [goal ? "When you get there, ask at least three lenders for a quote." : "Ask at least three lenders for a quote.", alsoCounts],
  };
}

export const pct = (x: number) => `${Math.round(x * 100)}%`;
