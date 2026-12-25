import type { FactorId, Profile } from "@/lib/engine/types.ts";
import { FACTORS, factorHealth, overallUse } from "@/lib/engine/score.ts";
import { pct } from "@/lib/engine/plan.ts";
import { rupees } from "@/lib/engine/money.ts";

const count = (n: number, one: string, many: string) => `${n || "No"} ${n === 1 ? one : many}`;

function fact(id: FactorId, p: Profile): string {
  switch (id) {
    case "payment":
      return [
        p.overdue > 0 && `${rupees(p.overdue)} overdue now`,
        `${count(p.latePayments, "late payment", "late payments")} in 2 years`,
        p.issues.length > 0 && `${count(p.issues.length, "mistake", "mistakes")} on the report`,
      ].filter(Boolean).join(", ");
    case "utilisation":
      return p.cards.length ? `Using ${pct(overallUse(p.cards))} across your cards. Under 30% is good.` : "No cards yet";
    case "age":
      return `Oldest account is ${p.oldestYears} ${p.oldestYears === 1 ? "year" : "years"} old. Keep it open.`;
    case "mix":
      return p.cards.length && p.hasLoan ? "You have both" : p.cards.length ? "Cards only" : p.hasLoan ? "Loans only" : "Neither yet";
    case "enquiries":
      return `${count(p.enquiries, "application", "applications")} in 6 months`;
  }
}

const level = (h: number) => (h >= 0.8 ? ["good", "Good"] : h >= 0.5 ? ["fair", "Room to improve"] : ["poor", "Holding you back"]);

export function Factors({ profile }: { profile: Profile }) {
  const health = factorHealth(profile);
  // Biggest drag first: how unhealthy it is, times how much it counts.
  const ids = (Object.keys(FACTORS) as FactorId[]).sort(
    (a, b) => FACTORS[b].weight * (1 - health[b]) - FACTORS[a].weight * (1 - health[a]),
  );
  return (
    <section className="block">
      <h2>What&apos;s behind your score</h2>
      <ul className="factors">
        {ids.map((id) => {
          const [tone, word] = level(health[id]);
          return (
            <li key={id}>
              <span className="factor-name">{FACTORS[id].label}</span>
              <span className={`tag ${tone}`}>{word}</span>
              <span className={`meter ${tone}`} aria-hidden><span style={{ width: pct(health[id]) }} /></span>
              <span className="note">{fact(id, profile)}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
