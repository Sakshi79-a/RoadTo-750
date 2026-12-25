export type Card = { id: string; name: string; limit: number; balance: number };

export type IssueKind = "not-mine" | "paid-but-open" | "wrong-late";
export type Issue = { id: string; kind: IssueKind; lender: string };

export type HomeLoan = {
  status: "planning" | "existing" | "none";
  amount: number;
  years: number;
  /** Rate a borrower in the top score band would get, in % a year. */
  bestRate: number;
};

export type Profile = {
  name: string;
  score: number;
  cards: Card[];
  /** Late payments on the report in the last 24 months. */
  latePayments: number;
  /** Rupees past due today, across all accounts. */
  overdue: number;
  /** Loan or card applications in the last 6 months. */
  enquiries: number;
  oldestYears: number;
  hasLoan: boolean;
  issues: Issue[];
  autopay: boolean;
  /** Rupees available for debt this month. */
  spareCash: number;
  homeLoan: HomeLoan;
};

export type FactorId = "payment" | "utilisation" | "age" | "mix" | "enquiries";

export type Action = {
  id: string;
  factor: FactorId | "loan";
  title: string;
  why: string;
  steps: string[];
  /** Estimated points. 0 means the step protects the score or the money, not that it is useless. */
  gain: number;
  cash: number;
  /** Rupees still missing before this step can be finished. */
  shortBy: number;
  minutes: number;
  /** ISO dates. */
  doBy: string | null;
  showsBy: string | null;
  /** True when the points take months, so a monthly check-in should not expect them yet. */
  slow: boolean;
};

export type Payment = { cardId: string; amount: number };
