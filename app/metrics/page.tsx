import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { peopleByEvent, recentCheckIns, type EventName, type Source } from "@/lib/db.ts";

export const metadata: Metadata = { title: "Usage · Road to 750" };

const FUNNEL: [EventName, string][] = [
  ["profile_created", "Entered their numbers"],
  ["plan_viewed", "Saw the plan"],
  ["step_done", "Finished a step"],
  ["checked_in", "Came back with a new score"],
];
const EXTRAS: [EventName, string][] = [
  ["cash_changed", "Moved the cash slider"],
  ["reminder_saved", "Added a calendar reminder"],
  ["letter_copied", "Copied a dispute letter"],
];

export default async function Metrics({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await connection(); // always read fresh numbers
  const source: Source = (await searchParams).show === "own" ? "own" : "sample";
  const people = peopleByEvent(source);
  const checkIns = recentCheckIns(source);
  const start = people.profile_created ?? 0;
  const averageMiss = checkIns.length
    ? Math.round(checkIns.reduce((sum, c) => sum + Math.abs(c.actual - c.predicted), 0) / checkIns.length)
    : null;

  return (
    <>
      <h1>Is it working?</h1>
      <p>Real counts from this copy of the app. The number that matters is people who finish a step, not people who look at a score.</p>
      <p className="choices">
        <Link href="/metrics" aria-current={source === "sample" ? "page" : undefined}>Sample people</Link>
        <Link href="/metrics?show=own" aria-current={source === "own" ? "page" : undefined}>Own numbers</Link>
      </p>
      <div className="columns even">
        <section className="block">
          <h2>Where people drop off</h2>
          {start === 0 ? <p className="note">Nobody yet. Open a plan and it will show up here.</p> : (
            <ol className="funnel">
              {FUNNEL.map(([name, label]) => {
                const n = people[name] ?? 0;
                const share = Math.round((n / start) * 100);
                return (
                  <li key={name}>
                    <span>{label}</span><b>{n}</b>
                    <span className="bar" aria-hidden><span style={{ width: `${share}%` }} /></span>
                    <span className="note">{share}% of everyone who started</span>
                  </li>
                );
              })}
            </ol>
          )}
          <table>
            <caption>Also used</caption>
            <tbody>{EXTRAS.map(([name, label]) => <tr key={name}><th scope="row">{label}</th><td>{people[name] ?? 0}</td></tr>)}</tbody>
          </table>
        </section>
        <section className="block">
          <h2>How good are the estimates?</h2>
          {averageMiss === null ? (
            <p className="note">No check-ins yet. Each one compares our estimate with the real score, and that is how the estimates improve.</p>
          ) : (
            <>
              <p>Off by <b>{averageMiss} points</b> on average, over {checkIns.length} {checkIns.length === 1 ? "check-in" : "check-ins"}.</p>
              <table>
                <thead><tr><th scope="col">Before</th><th scope="col">Expected</th><th scope="col">Actual</th><th scope="col">Off by</th></tr></thead>
                <tbody>
                  {checkIns.map((c, i) => (
                    <tr key={i}><td>{c.before}</td><td>{c.predicted}</td><td>{c.actual}</td><td>{Math.abs(c.actual - c.predicted)}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      </div>
    </>
  );
}
