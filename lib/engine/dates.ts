/** Dates are plain ISO strings (yyyy-mm-dd) worked out in UTC, so results never depend on the time zone. */
const parse = (iso: string) => new Date(`${iso}T00:00:00Z`);
const format = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return format(d);
}

export const daysBetween = (from: string, to: string) =>
  Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);

/** Days a payment may take to post with the lender. Our assumption, on the safe side. */
const POSTING_DAYS = 3;
/** Days a bureau has to load a lender's file. */
const BUREAU_DAYS = 3;

/**
 * RBI directions in force from 1 July 2026 (RBI/DOR/2025-26/110, para 10(2)):
 * lenders report as on the 9th, 16th, 23rd and last day of each month. Repayments and
 * balance changes are included every time. Files are due within 4 days, or by the 5th
 * of the next month for the month-end one.
 *
 * So a payment should post before the next reporting date, and shows up about a week after it.
 */
export function reportingDates(today: string): { payBy: string; showsBy: string } {
  const start = parse(today);
  const [year, month] = [start.getUTCFullYear(), start.getUTCMonth()];
  const day = (m: number, d: number) => format(new Date(Date.UTC(year, month + m, d)));

  const cutoffs = [0, 1].flatMap((m) => [
    ...[9, 16, 23].map((d) => ({ asOn: day(m, d), dueAtBureau: day(m, d + 4) })),
    { asOn: day(m + 1, 0), dueAtBureau: day(m + 1, 5) },
  ]);
  const next = cutoffs.find((c) => addDays(c.asOn, -POSTING_DAYS) >= today)!;
  return { payBy: addDays(next.asOn, -POSTING_DAYS), showsBy: addDays(next.dueAtBureau, BUREAU_DAYS) };
}

const formatter = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
export const shortDate = (iso: string) => formatter.format(parse(iso));
