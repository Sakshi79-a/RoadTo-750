import type { Action } from "./types.ts";
import { addDays } from "./dates.ts";

const compact = (iso: string) => iso.replaceAll("-", "");
const escape = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replaceAll("\n", "\\n");

/** A calendar file with an alert at 9 am the day before. Works on any phone, no push permission needed. */
export function reminderFile(action: Action, today: string): string {
  const day = action.doBy && action.doBy > today ? action.doBy : addDays(today, 1);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Road to 750//EN", "BEGIN:VEVENT",
    `UID:${action.id}-${day}@road-to-750`,
    `DTSTAMP:${compact(today)}T000000Z`,
    `DTSTART;VALUE=DATE:${compact(day)}`,
    `DTEND;VALUE=DATE:${compact(addDays(day, 1))}`,
    `SUMMARY:${escape(action.title)}`,
    `DESCRIPTION:${escape(action.steps.join("\n"))}`,
    "BEGIN:VALARM", "TRIGGER:-PT15H", "ACTION:DISPLAY", `DESCRIPTION:${escape(action.title)}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", "",
  ].join("\r\n");
}
