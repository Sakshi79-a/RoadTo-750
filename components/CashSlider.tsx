import type { Plan } from "@/lib/engine/plan.ts";
import type { Profile } from "@/lib/engine/types.ts";
import { pct } from "@/lib/engine/plan.ts";
import { cardUse } from "@/lib/engine/score.ts";
import { rupees } from "@/lib/engine/money.ts";

type Props = { profile: Profile; plan: Plan; cash: number; locked: boolean; onChange: (cash: number) => void };

export function CashSlider({ profile, plan, cash, locked, onChange }: Props) {
  // Past this amount every card is under 10% and more cash changes nothing.
  const useful = profile.overdue + profile.cards.reduce((sum, c) => sum + Math.max(0, c.balance - c.limit * 0.1), 0);
  const max = Math.max(Math.ceil(useful / 500) * 500, 500);
  const target = plan.cashToGoal;
  const paid = (id: string) => plan.actions.find((a) => a.id === `pay:${id}`)?.cash ?? 0;

  if (useful === 0) return null;
  return (
    <section className="block">
      <h2><label htmlFor="cash">How much can you pay this month?</label></h2>
      <output htmlFor="cash" className="cash">{rupees(cash)}</output>
      <input
        id="cash" type="range" min={0} max={max} step={500} value={Math.min(cash, max)} disabled={locked}
        aria-valuetext={`${rupees(cash)}, estimated score ${plan.projected}`}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="ends"><span>₹0</span><span>{rupees(max)}</span></div>

      {locked ? (
        <p className="note">You&apos;ve already made a payment, so this month&apos;s split is fixed. It opens again after your check-in.</p>
      ) : target !== null && target > 0 && cash < target ? (
        <button className="link" onClick={() => onChange(target)}>{rupees(target)} would reach 750. Try it</button>
      ) : null}

      <ul className="cards">
        {profile.cards.map((c) => {
          const now = cardUse(c);
          const after = (c.balance - paid(c.id)) / c.limit;
          return (
            <li key={c.id}>
              <span className="card-name">{c.name}</span>
              <span className="card-pay">{paid(c.id) ? `Pay ${rupees(paid(c.id))}` : "Nothing this month"}</span>
              <span className="fill" aria-hidden>
                <span className="fill-now" style={{ width: pct(Math.min(1, now)) }} />
                <span className="fill-after" style={{ width: pct(Math.min(1, after)) }} />
              </span>
              <span className="card-use">{paid(c.id) ? `${pct(now)} of limit used, down to ${pct(after)}` : `${pct(now)} of limit used`}</span>
            </li>
          );
        })}
      </ul>
      {profile.cards.length > 1 && (
        <p className="note">The fullest card comes first, because one maxed-out card hurts even when the others are empty.</p>
      )}
    </section>
  );
}
