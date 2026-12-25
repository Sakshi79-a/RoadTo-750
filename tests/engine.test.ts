import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAction, buildPlan, payCards, splitCash } from "../lib/engine/plan.ts";
import { factorHealth, gainBetween, gainRange } from "../lib/engine/score.ts";
import { emi, loanSaving } from "../lib/engine/homeloan.ts";
import { reportingDates } from "../lib/engine/dates.ts";
import { disputeLetter } from "../lib/engine/letter.ts";
import { reminderFile } from "../lib/engine/ics.ts";
import { rupees, rupeesShort } from "../lib/engine/money.ts";
import { SAMPLES } from "../lib/samples.ts";

const TODAY = "2026-12-22";
const [riya, arjun, meera] = SAMPLES.map((s) => s.profile);

test("cash goes to the fullest card first and never exceeds what you have", () => {
  const payments = splitCash(riya.cards, 40000);
  assert.deepEqual(payments, [{ cardId: "a", amount: 40000 }]);
  assert.equal(splitCash(riya.cards, 0).length, 0);
});

test("cash stops at 10% of each limit, where paying more no longer helps the score", () => {
  const after = payCards(riya, splitCash(riya.cards, 10_000_000));
  assert.deepEqual(after.cards.map((c) => c.balance), [10000, 6000]);
});

test("our split never does worse than splitting evenly", () => {
  for (const cash of [5000, 20000, 40000, 80000]) {
    for (const p of [riya, arjun]) {
      const ours = gainBetween(p, payCards(p, splitCash(p.cards, cash)));
      const even = gainBetween(p, payCards(p, p.cards.map((c) => ({ cardId: c.id, amount: cash / p.cards.length }))));
      assert.ok(ours >= even - 0.01, `${p.name} at ${cash}: ${ours} vs ${even}`);
    }
  }
});

test("more cash never lowers the projected score", () => {
  for (const p of [riya, arjun, meera]) {
    let last = 0;
    for (let cash = 0; cash <= 150000; cash += 2500) {
      const { projected } = buildPlan({ ...p, spareCash: cash }, TODAY);
      assert.ok(projected >= last, `${p.name} dropped to ${projected} at ${cash}`);
      last = projected;
    }
  }
});

test("cashToGoal is enough to reach 750, and ₹500 less is not", () => {
  const { cashToGoal } = buildPlan(riya, TODAY);
  assert.ok(cashToGoal);
  assert.ok(buildPlan({ ...riya, spareCash: cashToGoal }, TODAY).projected >= 750);
  assert.ok(buildPlan({ ...riya, spareCash: cashToGoal - 500 }, TODAY).projected < 750);
});

test("cashToGoal is null when paying cards can't get you there", () => {
  assert.equal(buildPlan({ ...riya, score: 560 }, TODAY).cashToGoal, null);
});

test("step gains add up to the projected change", () => {
  for (const p of [riya, arjun, meera]) {
    const plan = buildPlan(p, TODAY);
    const sum = plan.actions.reduce((s, a) => s + a.gain, 0);
    assert.ok(Math.abs(p.score + sum - plan.projected) <= 0.5);
  }
});

test("overdue comes first and takes cash before cards do", () => {
  const plan = buildPlan({ ...riya, overdue: 15000 }, TODAY);
  assert.equal(plan.actions[0].id, "overdue");
  assert.equal(plan.actions.find((a) => a.id === "pay:a")?.cash, 25000);
});

test("paying an overdue bill helps, but the late mark stays", () => {
  for (const latePayments of [0, 1, 3, 10]) {
    const before = { ...riya, overdue: 5000, latePayments };
    const after = applyAction(before, "overdue", 5000);
    assert.equal(after.latePayments, latePayments + 1);
    assert.ok(gainBetween(before, after) > 0);
    // Equal only past 8 late payments, where the curve is already flat.
    assert.ok(gainBetween(before, after) <= gainBetween(before, { ...before, overdue: 0 }));
  }
});

test("an overdue bill you can't fully cover earns no points and says what is missing", () => {
  const first = buildPlan({ ...riya, overdue: 50000 }, TODAY).actions[0];
  assert.deepEqual([first.id, first.gain, first.shortBy], ["overdue", 0, 10000]);
});

test("above 750 there is no goal to chase", () => {
  const plan = buildPlan({ ...meera, score: 780 }, TODAY);
  assert.equal(plan.goal, null);
  assert.equal(plan.saving, null);
});

test("applying a dispute removes only that error", () => {
  const after = applyAction(arjun, "dispute:x", 0);
  assert.equal(after.issues.length, 0);
  assert.deepEqual(after.cards, arjun.cards);
});

test("factor health stays between 0 and 1 for extreme profiles", () => {
  const worst = { ...riya, latePayments: 40, overdue: 1, enquiries: 60, oldestYears: 0, issues: [...arjun.issues, ...arjun.issues] };
  for (const p of [worst, { ...riya, cards: [] }, { ...riya, cards: [{ id: "z", name: "z", limit: 100, balance: 900 }] }]) {
    for (const h of Object.values(factorHealth(p))) assert.ok(h >= 0 && h <= 1);
  }
});

test("ranges are rounded to 5 points", () => assert.deepEqual(gainRange(28.5), [20, 40]));

test("EMI matches the worked example on Sure's blog: ₹50 lakh, 20 years", () => {
  assert.equal(Math.round(emi(5_000_000, 7.9, 20)), 41511);
  assert.ok(Math.abs(emi(5_000_000, 7.15, 20) - 39216) < 30);
});

test("no saving is claimed below 650, where most banks say no", () => {
  assert.equal(loanSaving(riya.homeLoan, 620, 760), null);
});

test("payments aim for RBI's reporting dates: 9th, 16th, 23rd and month-end", () => {
  assert.deepEqual(reportingDates("2026-12-01"), { payBy: "2026-12-06", showsBy: "2026-12-16" });
  assert.deepEqual(reportingDates("2026-12-14"), { payBy: "2026-12-20", showsBy: "2026-12-30" });
  assert.deepEqual(reportingDates("2026-12-22"), { payBy: "2026-12-28", showsBy: "2027-01-08" });
  assert.deepEqual(reportingDates("2026-12-30"), { payBy: "2027-01-06", showsBy: "2027-01-16" });
  assert.deepEqual(reportingDates("2027-02-24"), { payBy: "2027-02-25", showsBy: "2027-03-08" });
});

test("the letter names the lender, cites the rule and never fills in an account number", () => {
  const letter = disputeLetter(arjun, arjun.issues[0], TODAY);
  assert.match(letter, /XYZ Finance/);
  assert.match(letter, /₹100 for each calendar day/);
  assert.match(letter, /\[copy from your report\]/);
});

test("reminders are valid calendar files", () => {
  const file = reminderFile(buildPlan(riya, TODAY).actions[0], TODAY);
  assert.match(file, /^BEGIN:VCALENDAR\r\n/);
  assert.match(file, /DTSTART;VALUE=DATE:20261228/);
  assert.match(file, /SUMMARY:Pay ₹40\\,000/);
});

test("rupees use Indian grouping", () => {
  assert.equal(rupees(1234567), "₹12,34,567");
  assert.equal(rupeesShort(4500000), "₹45 lakh");
  assert.equal(rupeesShort(12000000), "₹1.2 crore");
});
