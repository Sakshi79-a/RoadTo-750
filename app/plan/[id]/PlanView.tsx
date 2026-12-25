"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { CashSlider } from "@/components/CashSlider.tsx";
import { CheckIn } from "@/components/CheckIn.tsx";
import { Factors } from "@/components/Factors.tsx";
import { Road } from "@/components/Road.tsx";
import { StepBody, worth } from "@/components/Steps.tsx";
import { api, message } from "@/lib/client.ts";
import type { CheckIn as Result } from "@/lib/db.ts";
import { shortDate } from "@/lib/engine/dates.ts";
import { rupees, rupeesShort } from "@/lib/engine/money.ts";
import { buildPlan, type Plan } from "@/lib/engine/plan.ts";
import type { Profile } from "@/lib/engine/types.ts";

type Props = { id: string; today: string; sample: boolean; profile: Profile; done: string[]; history: Result[] };

export function PlanView({ id, today, sample, profile: saved, done: savedDone, history }: Props) {
  const router = useRouter();
  const [cash, setCash] = useState(saved.spareCash);
  const [done, setDone] = useState(savedDone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const profile = useMemo(() => ({ ...saved, spareCash: cash }), [saved, cash]);
  // Same engine as the server, so the slider answers instantly.
  const plan = useMemo(() => buildPlan(profile, today), [profile, today]);

  // The slider saves once it settles. Ticking a step waits for that save, so the server sees the same plan.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const unsaved = useRef<number | null>(null);
  async function flushCash() {
    clearTimeout(timer.current);
    if (unsaved.current === null) return;
    const spareCash = unsaved.current;
    unsaved.current = null;
    await api("PATCH", `/api/profiles/${id}`, { spareCash });
  }
  function changeCash(next: number) {
    setCash(next);
    unsaved.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flushCash().catch((e) => setError(message(e))), 500);
  }

  async function toggle(stepId: string) {
    setBusy(true);
    setError("");
    try {
      await flushCash();
      const nowDone = !done.includes(stepId);
      await api("POST", `/api/profiles/${id}/steps`, { stepId, done: nowDone });
      setDone((d) => (nowDone ? [...d, stepId] : d.filter((x) => x !== stepId)));
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Delete this plan and everything saved with it? This can't be undone.")) return;
    try {
      await api("DELETE", `/api/profiles/${id}`);
      router.push("/");
    } catch (e) {
      setError(message(e));
    }
  }

  const track = (name: string) => void api("POST", `/api/profiles/${id}/events`, { name }).catch(() => {});
  const next = plan.actions.find((a) => !done.includes(a.id));
  const rest = plan.actions.filter((a) => a !== next);
  const lastDate = plan.actions.filter((a) => a.gain >= 1 && a.showsBy).map((a) => a.showsBy!).sort().at(-1);
  const by = lastDate ? shortDate(lastDate).replace(" ", "\u00a0") : null; // keep "23 Jun" on one line
  const stepProps = (actionId: string) => ({
    profile, today, busy, done: done.includes(actionId), onToggle: () => toggle(actionId), onEvent: track,
  });

  return (
    <>
      <section className="sign">
        <h1>{headline(plan, profile)}</h1>
        <p>{subline(plan, profile, by)}</p>
      </section>
      <Road score={profile.score} projected={plan.projected} by={by} />

      {error && <p className="error" role="alert">{error}</p>}
      <div className="columns">
        <div>
          <section className="block next" aria-live="polite">
            {next ? (
              <>
                <p className="kicker">
                  Do this next{next.doBy && <>, <b>{next.doBy === today ? "today" : `by ${shortDate(next.doBy)}`}</b></>}
                </p>
                <h2>{next.title}</h2>
                <StepBody key={next.id} action={next} {...stepProps(next.id)} />
              </>
            ) : (
              <>
                <h2>That&apos;s everything for this month.</h2>
                <p>Come back when your report refreshes and enter your new score below.</p>
              </>
            )}
          </section>

          <CashSlider profile={profile} plan={plan} cash={cash} locked={done.some((d) => d.startsWith("pay:"))} onChange={changeCash} />

          <section className="block">
            <h2>{next ? "After that" : "What you've done"}</h2>
            <div className="steps">
              {rest.map((a) => (
                <details key={a.id} className={done.includes(a.id) ? "is-done" : ""}>
                  <summary>
                    <span className="step-title">{a.title}</span>
                    <span className="note">{done.includes(a.id) ? "Done" : worth(a)}</span>
                  </summary>
                  <StepBody action={a} {...stepProps(a.id)} />
                </details>
              ))}
            </div>
          </section>
        </div>

        <div>
          {plan.savingAtGoal && (
            <section className="block">
              <h2>What reaching 750 is worth</h2>
              <p className="money">{rupees(plan.savingAtGoal.monthly)}<span> less a month</span></p>
              <p>
                That&apos;s {rupeesShort(plan.savingAtGoal.total)} over {profile.homeLoan.years} years on a {rupeesShort(profile.homeLoan.amount)} home loan.
              </p>
              <p className="note">
                Compares {plan.savingAtGoal.fromRate}% with {plan.savingAtGoal.toRate}%, using typical gaps between score bands. Your bank&apos;s rates will differ.
              </p>
            </section>
          )}
          <Factors profile={profile} />
          <CheckIn
            id={id} last={history.at(-1)} doneCount={done.length} onSaved={() => router.refresh()}
            sentDisputes={profile.issues.filter((i) => done.includes(`dispute:${i.id}`))}
          />
          <p className="note manage">
            {sample ? `${profile.name} is a made-up person. ` : "Anyone with this page's link can open your plan. "}
            <button className="link" onClick={remove}>Delete this plan</button>
          </p>
        </div>
      </div>
    </>
  );
}

function headline(plan: Plan, p: Profile): string {
  if (!plan.goal) return "You're past 750. Now make it count.";
  if (plan.projected >= plan.goal) return `${p.name}, this plan could take you to 750.`;
  return `${p.name}, 750 is ${plan.goal - p.score} points away.`;
}

function subline(plan: Plan, p: Profile, by: string | null): string {
  if (!plan.goal) return "Most banks already give you their best band, so more points won't cut your rate much. Keep the score safe and ask for a better deal.";
  const money = plan.saving
    ? ` That could take ${rupees(plan.saving.monthly)} a month off a ${rupeesShort(p.homeLoan.amount)} home loan.`
    : "";
  if (plan.projected >= plan.goal) return `The estimate moves you from ${p.score} to about ${plan.projected}.${money}`;
  const more = plan.cashToGoal !== null
    ? ` Paying ${rupees(plan.cashToGoal)} this month instead of ${rupees(p.spareCash)} would get you all the way${by ? ` by ${by}` : ""}.`
    : " The rest takes time, mostly months of paying on time.";
  return `This plan gets you to about ${plan.projected}.${money}${more}`;
}
