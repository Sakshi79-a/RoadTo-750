import type { Profile } from "./engine/types.ts";

export type Sample = { id: string; blurb: string; profile: Profile };

/** Made-up people, used for the demo and the tests. */
export const SAMPLES: Sample[] = [
  {
    id: "riya",
    blurb: "One card is nearly full. She wants a home loan next year.",
    profile: {
      name: "Riya", score: 684,
      cards: [
        { id: "a", name: "HDFC card", limit: 100000, balance: 92000 },
        { id: "b", name: "SBI card", limit: 60000, balance: 21000 },
      ],
      latePayments: 0, overdue: 0, enquiries: 4, oldestYears: 4, hasLoan: true, issues: [], autopay: false,
      spareCash: 40000,
      homeLoan: { status: "planning", amount: 4500000, years: 20, bestRate: 8 },
    },
  },
  {
    id: "arjun",
    blurb: "His report shows a loan he never took. He already pays a home loan.",
    profile: {
      name: "Arjun", score: 668,
      cards: [
        { id: "a", name: "ICICI card", limit: 200000, balance: 88000 },
        { id: "b", name: "Axis card", limit: 100000, balance: 34000 },
      ],
      latePayments: 1, overdue: 0, enquiries: 1, oldestYears: 9, hasLoan: true,
      issues: [{ id: "x", kind: "not-mine", lender: "XYZ Finance" }], autopay: true,
      spareCash: 50000,
      homeLoan: { status: "existing", amount: 5800000, years: 17, bestRate: 8 },
    },
  },
  {
    id: "meera",
    blurb: "First job, first card, short history. Close to the line already.",
    profile: {
      name: "Meera", score: 731,
      cards: [{ id: "a", name: "Kotak card", limit: 50000, balance: 24000 }],
      latePayments: 0, overdue: 0, enquiries: 1, oldestYears: 1, hasLoan: false, issues: [], autopay: false,
      spareCash: 15000,
      homeLoan: { status: "planning", amount: 3500000, years: 25, bestRate: 8 },
    },
  },
];
