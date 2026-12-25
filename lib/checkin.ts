import type { Profile } from "./engine/types.ts";
import type { DoneStep } from "./db.ts";
import { applyAction } from "./engine/plan.ts";
import { clampScore } from "./engine/score.ts";

/** Steps whose points take months. A monthly check-in shouldn't expect them. */
const SLOW = new Set(["pause", "loan"]);

/**
 * Turns finished steps and a new score into next month's starting point.
 * A dispute only counts once the user says the report was really corrected.
 */
export function closeMonth(profile: Profile, done: DoneStep[], fixedIssues: string[], score: number) {
  const counted = done.filter(({ stepId }) => {
    const [kind, target] = stepId.split(":");
    return !SLOW.has(kind) && (kind !== "dispute" || fixedIssues.includes(target));
  });
  const predicted = clampScore(profile.score + counted.reduce((sum, s) => sum + s.gain, 0));
  const next = counted.reduce((p, s) => applyAction(p, s.stepId, s.cash), profile);
  return { predicted, next: { ...next, score } };
}
