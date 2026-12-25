"use client";

import { useRef, useState } from "react";
import type { Action, Issue, Profile } from "@/lib/engine/types.ts";
import { gainRange } from "@/lib/engine/score.ts";
import { rupees } from "@/lib/engine/money.ts";
import { shortDate } from "@/lib/engine/dates.ts";
import { disputeLetter } from "@/lib/engine/letter.ts";
import { reminderFile } from "@/lib/engine/ics.ts";

export function worth(a: Action): string {
  if (a.shortBy) return `You need ${rupees(a.shortBy)} more to finish this`;
  const [low, high] = gainRange(a.gain);
  if (high <= 0) return a.factor === "loan" ? "Turns points into money" : a.gain > 0 ? "A point or two" : "Protects your score";
  return low > 0 ? `About ${low} to ${high} points` : `Up to ${high} points`;
}

type StepProps = {
  action: Action; profile: Profile; today: string; done: boolean; busy: boolean;
  onToggle: () => void; onEvent: (name: "letter_copied" | "reminder_saved") => void;
};

export function StepBody({ action, profile, today, done, busy, onToggle, onEvent }: StepProps) {
  const issue = profile.issues.find((i) => action.id === `dispute:${i.id}`);

  function saveReminder() {
    const url = URL.createObjectURL(new Blob([reminderFile(action, today)], { type: "text/calendar" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "reminder.ics" });
    a.click();
    URL.revokeObjectURL(url);
    onEvent("reminder_saved");
  }

  return (
    <>
      <p>{action.why}</p>
      <ul className="how">{action.steps.map((s) => <li key={s}>{s}</li>)}</ul>
      <p className="worth">
        <b>{worth(action)}</b>
        {action.showsBy && action.gain > 0 && <>, on your report by about {shortDate(action.showsBy)}</>}
      </p>
      <div className="row">
        <button className="button" onClick={onToggle} disabled={busy} aria-pressed={done}>
          {done ? "Undo" : action.minutes === 0 ? "I'll do this" : "I've done this"}
        </button>
        {issue && <Letter issue={issue} profile={profile} today={today} onCopy={() => onEvent("letter_copied")} />}
        {action.doBy && !done && <button className="button plain" onClick={saveReminder}>Add to my calendar</button>}
      </div>
    </>
  );
}

function Letter({ issue, profile, today, onCopy }: { issue: Issue; profile: Profile; today: string; onCopy: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState(() => disputeLetter(profile, issue, shortDate(today) + " " + today.slice(0, 4)));
  const [status, setStatus] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied. Paste it into an email.");
      onCopy();
    } catch {
      setStatus("Your browser blocked copying. Select the text and copy it yourself.");
    }
  }

  return (
    <>
      <button className="button plain" onClick={() => dialog.current?.showModal()}>Open the letter</button>
      <dialog ref={dialog} aria-label="Dispute letter">
        <h2>Your letter about {issue.lender}</h2>
        <p className="note">Fill in the [brackets]. We never ask for your PAN or account number.</p>
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={16} aria-label="Letter text" />
        <p className="note" role="status">{status}</p>
        <div className="row">
          <button className="button" onClick={copy}>Copy letter</button>
          <button className="button plain" onClick={() => dialog.current?.close()}>Close</button>
        </div>
      </dialog>
    </>
  );
}
