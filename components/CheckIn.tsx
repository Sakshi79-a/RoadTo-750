"use client";

import { useState } from "react";
import type { Issue } from "@/lib/engine/types.ts";
import type { CheckIn as Result } from "@/lib/db.ts";
import { api, message } from "@/lib/client.ts";

type Props = { id: string; sentDisputes: Issue[]; last: Result | undefined; doneCount: number; onSaved: () => void };

export function CheckIn({ id, sentDisputes, last, doneCount, onSaved }: Props) {
  const [score, setScore] = useState("");
  const [fixed, setFixed] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("POST", `/api/profiles/${id}/checkins`, { score: score.trim() ? Number(score) : null, fixedIssues: fixed });
      onSaved();
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  return (
    <section className="block">
      <h2>Monthly check-in</h2>
      {last && (
        <p className="result">
          Last time you went from {last.before} to <b>{last.actual}</b>. We expected about {last.predicted}.
        </p>
      )}
      <p className="note">
        {doneCount
          ? "When your report refreshes, enter the new score. We'll update your balances and build next month's plan."
          : "Finish a step first, then come back with your new score."}
      </p>
      <form onSubmit={save}>
        <label className="field">
          New score
          <input inputMode="numeric" value={score} onChange={(e) => setScore(e.target.value)} placeholder="e.g. 712" />
        </label>
        {sentDisputes.map((i) => (
          <label key={i.id} className="check">
            <input
              type="checkbox" checked={fixed.includes(i.id)}
              onChange={(e) => setFixed(e.target.checked ? [...fixed, i.id] : fixed.filter((x) => x !== i.id))}
            />
            The {i.lender} entry has been corrected
          </label>
        ))}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="button" disabled={busy}>{busy ? "Saving…" : "Save and plan next month"}</button>
      </form>
    </section>
  );
}
