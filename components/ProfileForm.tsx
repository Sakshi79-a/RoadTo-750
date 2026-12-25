"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, message } from "@/lib/client.ts";

type Row = Record<string, string>;

/** "1,00,000" and "₹1,00,000" are both fine. Blank becomes null, so the server can ask for it by name. */
const toNumber = (s: string) => (s.trim() ? Number(s.replace(/[₹,\s]/g, "")) : null);

const BLANK = {
  name: "", score: "", latePayments: "0", overdue: "0", enquiries: "0", oldestYears: "", spareCash: "",
  amount: "", years: "20", bestRate: "8",
};

export function ProfileForm() {
  const router = useRouter();
  const [f, setF] = useState<Row>(BLANK);
  const [cards, setCards] = useState<Row[]>([{ name: "", limit: "", balance: "" }]);
  const [issues, setIssues] = useState<Row[]>([]);
  const [hasLoan, setHasLoan] = useState(false);
  const [autopay, setAutopay] = useState(false);
  const [homeLoan, setHomeLoan] = useState("planning");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const field = (key: string, label: string, hint?: string) => (
    <label className="field">
      {label}
      <input
        value={f[key]} inputMode={key === "name" ? "text" : "decimal"} autoComplete="off"
        onChange={(e) => setF({ ...f, [key]: e.target.value })}
      />
      {hint && <span className="note">{hint}</span>}
    </label>
  );
  const edit = (rows: Row[], set: (r: Row[]) => void, i: number, key: string, value: string) =>
    set(rows.map((r, j) => (j === i ? { ...r, [key]: value } : r)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { id } = await api<{ id: string }>("POST", "/api/profiles", {
        name: f.name, score: toNumber(f.score), hasLoan, autopay,
        latePayments: toNumber(f.latePayments), overdue: toNumber(f.overdue), enquiries: toNumber(f.enquiries),
        oldestYears: toNumber(f.oldestYears), spareCash: toNumber(f.spareCash),
        cards: cards.map((c) => ({ name: c.name, limit: toNumber(c.limit), balance: toNumber(c.balance) })),
        issues,
        homeLoan: { status: homeLoan, amount: toNumber(f.amount), years: toNumber(f.years), bestRate: toNumber(f.bestRate) },
      });
      router.push(`/plan/${id}`);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <fieldset className="block">
        <legend>You</legend>
        <div className="grid">
          {field("name", "First name")}
          {field("score", "Credit score today", "Between 300 and 900")}
          {field("spareCash", "Money you can put towards debt this month (₹)")}
        </div>
      </fieldset>

      <fieldset className="block">
        <legend>Credit cards</legend>
        {cards.map((c, i) => (
          <div className="grid entry" key={i}>
            <label className="field">Card {i + 1} name<input value={c.name} placeholder="e.g. HDFC card" onChange={(e) => edit(cards, setCards, i, "name", e.target.value)} /></label>
            <label className="field">Limit (₹)<input inputMode="decimal" value={c.limit} onChange={(e) => edit(cards, setCards, i, "limit", e.target.value)} /></label>
            <label className="field">Balance now (₹)<input inputMode="decimal" value={c.balance} onChange={(e) => edit(cards, setCards, i, "balance", e.target.value)} /></label>
            <button type="button" className="link" onClick={() => setCards(cards.filter((_, j) => j !== i))}>Remove card {i + 1}</button>
          </div>
        ))}
        {cards.length < 10 && (
          <button type="button" className="button plain" onClick={() => setCards([...cards, { name: "", limit: "", balance: "" }])}>
            {cards.length ? "Add another card" : "Add a card"}
          </button>
        )}
      </fieldset>

      <fieldset className="block">
        <legend>What your report says</legend>
        <div className="grid">
          {field("latePayments", "Late payments in the last 2 years")}
          {field("overdue", "Amount overdue right now (₹)")}
          {field("enquiries", "Loan or card applications in the last 6 months", "Called “enquiries” on the report")}
          {field("oldestYears", "Age of your oldest account (years)")}
        </div>
        <label className="check"><input type="checkbox" checked={hasLoan} onChange={(e) => setHasLoan(e.target.checked)} />I have, or recently finished, a loan with EMIs</label>
        <label className="check"><input type="checkbox" checked={autopay} onChange={(e) => setAutopay(e.target.checked)} />All my cards and EMIs are on autopay</label>
      </fieldset>

      <fieldset className="block">
        <legend>Anything wrong on it?</legend>
        {issues.map((x, i) => (
          <div className="grid entry" key={i}>
            <label className="field">What&apos;s wrong
              <select value={x.kind} onChange={(e) => edit(issues, setIssues, i, "kind", e.target.value)}>
                <option value="not-mine">An account that isn&apos;t mine</option>
                <option value="paid-but-open">A loan I repaid still shows as open</option>
                <option value="wrong-late">A late payment I made on time</option>
              </select>
            </label>
            <label className="field">Lender<input value={x.lender} onChange={(e) => edit(issues, setIssues, i, "lender", e.target.value)} /></label>
            <button type="button" className="link" onClick={() => setIssues(issues.filter((_, j) => j !== i))}>Remove mistake {i + 1}</button>
          </div>
        ))}
        {issues.length < 10 && (
          <button type="button" className="button plain" onClick={() => setIssues([...issues, { kind: "not-mine", lender: "" }])}>Add a mistake</button>
        )}
      </fieldset>

      <fieldset className="block">
        <legend>Home loan</legend>
        <div className="choices">
          {[["planning", "I want one"], ["existing", "I'm paying one"], ["none", "Neither"]].map(([value, label]) => (
            <label key={value} className="check">
              <input type="radio" name="homeLoan" checked={homeLoan === value} onChange={() => setHomeLoan(value)} />{label}
            </label>
          ))}
        </div>
        {homeLoan !== "none" && (
          <div className="grid">
            {field("amount", homeLoan === "existing" ? "Amount left to pay (₹)" : "Loan amount (₹)", "e.g. 45,00,000")}
            {field("years", homeLoan === "existing" ? "Years left" : "Years to repay")}
            {field("bestRate", "Best rate on offer today (%)", "What banks advertise for top scores. 8 is only a placeholder.")}
          </div>
        )}
      </fieldset>

      {error && <p className="error" role="alert">{error}</p>}
      <button className="button" disabled={busy}>{busy ? "Building your plan…" : "Build my plan"}</button>
    </form>
  );
}
