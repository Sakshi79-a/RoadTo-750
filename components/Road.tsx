import { gainRange } from "@/lib/engine/score.ts";
import { bandFor } from "@/lib/engine/homeloan.ts";
import { GOAL } from "@/lib/engine/plan.ts";

const MILESTONES = [650, 700, 750, 800];

/** The score as a stretch of road: where you are, where the plan takes you, and how sure we are. */
export function Road({ score, projected, by }: { score: number; projected: number; by: string | null }) {
  const from = Math.min(630, score - 40);
  const to = Math.max(840, projected + 45);
  const at = (s: number) => `${((Math.min(to, Math.max(from, s)) - from) / (to - from)) * 100}%`;
  const [low, high] = gainRange(projected - score);
  const moved = projected > score;

  const summary = moved
    ? `Your score is ${score}. The plan is estimated to take it to about ${projected}, somewhere between ${score + low} and ${score + high}.`
    : `Your score is ${score}, in the ${bandFor(score).label} band.`;

  return (
    <div className="road-wrap" role="img" aria-label={summary}>
      <div className="stones">
        {MILESTONES.filter((m) => m > from + 8).map((m) => (
          <span key={m} className={`stone ${m === GOAL ? "goal" : ""} ${projected >= m ? "passed" : ""}`} style={{ left: at(m) }}>
            {m}
          </span>
        ))}
      </div>
      <div className="road">
        {moved && <span className="range" style={{ left: at(score + low), right: `calc(100% - ${at(score + high)})` }} />}
        {moved && <span className="travel" style={{ left: at(score), right: `calc(100% - ${at(projected)})` }} />}
        <span className="dot" style={{ left: at(score) }} />
        {moved && <span className="dot plan" style={{ left: at(projected) }} />}
      </div>
      <div className="road-labels">
        <span className={moved ? "before" : "centre"} style={{ left: at(score) }}><b>{score}</b>today</span>
        {moved && <span className="after" style={{ left: at(projected) }}><b>about {projected}</b>{by ? `by ${by}` : "with this plan"}</span>}
      </div>
    </div>
  );
}
