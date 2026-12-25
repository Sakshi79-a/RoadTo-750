import { test } from "node:test";
import assert from "node:assert/strict";
import { closeMonth } from "../lib/checkin.ts";
import { buildPlan } from "../lib/engine/plan.ts";
import { InputError, parseProfile } from "../lib/validate.ts";
import { SAMPLES } from "../lib/samples.ts";

const [riya, arjun] = SAMPLES.map((s) => s.profile);
const asDone = (p: typeof riya) =>
  buildPlan(p, "2026-12-22").actions.map((a) => ({ stepId: a.id, cash: a.cash, gain: a.gain }));

test("a finished month updates balances, autopay and score", () => {
  const { next, predicted } = closeMonth(riya, asDone(riya), [], 715);
  assert.equal(next.score, 715);
  assert.equal(next.cards[0].balance, 52000);
  assert.equal(next.autopay, true);
  assert.equal(predicted, buildPlan(riya, "2026-12-22").projectedSoon);
});

test("pausing applications is not expected to pay off within a month", () => {
  const { next } = closeMonth(riya, asDone(riya), [], 715);
  assert.equal(next.enquiries, riya.enquiries);
});

test("a dispute stays open until the user confirms the correction", () => {
  assert.equal(closeMonth(arjun, asDone(arjun), [], 680).next.issues.length, 1);
  assert.equal(closeMonth(arjun, asDone(arjun), ["x"], 700).next.issues.length, 0);
});

test("samples pass the same validation as real input", () => {
  for (const s of SAMPLES) assert.equal(parseProfile(s.profile).score, s.profile.score);
});

test("bad input is refused with a message that says what to fix", () => {
  const bad = (change: object) => () => parseProfile({ ...riya, ...change });
  assert.throws(bad({ score: 1200 }), (e) => e instanceof InputError && /between 300 and 900/.test(e.message));
  assert.throws(bad({ score: "abc" }), InputError);
  assert.throws(bad({ name: "  " }), /first name/);
  assert.throws(bad({ cards: [{ name: "HDFC", limit: 0, balance: 0 }] }), /limit on HDFC/);
  assert.throws(() => parseProfile(null), InputError);
});
