import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { Profile } from "./engine/types.ts";

/** Node's built-in SQLite. One file, no server, plain SQL. */
const file = process.env.DB_PATH ?? "data/app.db";
mkdirSync(dirname(file), { recursive: true });
const db = new DatabaseSync(file);
db.exec(`
  PRAGMA busy_timeout = 3000;
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS profiles (
    id         TEXT PRIMARY KEY,
    source     TEXT NOT NULL CHECK (source IN ('own', 'sample')),
    data       TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  -- Steps ticked off since the last check-in.
  CREATE TABLE IF NOT EXISTS done_steps (
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    step_id    TEXT NOT NULL,
    cash       INTEGER NOT NULL,
    gain       REAL NOT NULL,
    done_at    TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (profile_id, step_id)
  );
  -- What we predicted against what happened. This is how the estimates get better.
  CREATE TABLE IF NOT EXISTS checkins (
    id         INTEGER PRIMARY KEY,
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    before     INTEGER NOT NULL,
    predicted  INTEGER NOT NULL,
    actual     INTEGER NOT NULL,
    at         TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS events (
    id         INTEGER PRIMARY KEY,
    profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    at         TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS events_by_name ON events (name, profile_id);
`);

export type DoneStep = { stepId: string; cash: number; gain: number };
export type CheckIn = { before: number; predicted: number; actual: number; at: string };
export type Source = "own" | "sample";

export const EVENTS = [
  "profile_created", "plan_viewed", "cash_changed", "letter_copied", "reminder_saved", "step_done", "checked_in",
] as const;
export type EventName = (typeof EVENTS)[number];

export function logEvent(profileId: string, name: EventName) {
  db.prepare("INSERT INTO events (profile_id, name) VALUES (?, ?)").run(profileId, name);
}

export function createProfile(profile: Profile, source: Source): string {
  const id = randomUUID();
  db.prepare("INSERT INTO profiles (id, source, data) VALUES (?, ?, ?)").run(id, source, JSON.stringify(profile));
  logEvent(id, "profile_created");
  return id;
}

export function getProfile(id: string): { profile: Profile; source: Source } | null {
  const row = db.prepare("SELECT data, source FROM profiles WHERE id = ?").get(id);
  return row ? { profile: JSON.parse(row.data as string), source: row.source as Source } : null;
}

export function saveProfile(id: string, profile: Profile) {
  db.prepare("UPDATE profiles SET data = ? WHERE id = ?").run(JSON.stringify(profile), id);
}

/** Removes the profile and, through ON DELETE CASCADE, everything tied to it. */
export function deleteProfile(id: string) {
  db.prepare("DELETE FROM profiles WHERE id = ?").run(id);
}

export function doneSteps(id: string): DoneStep[] {
  const rows = db.prepare("SELECT step_id, cash, gain FROM done_steps WHERE profile_id = ? ORDER BY done_at, rowid").all(id);
  return rows.map((r) => ({ stepId: r.step_id as string, cash: r.cash as number, gain: r.gain as number }));
}

export function setStepDone(id: string, step: DoneStep) {
  db.prepare("INSERT OR IGNORE INTO done_steps (profile_id, step_id, cash, gain) VALUES (?, ?, ?, ?)")
    .run(id, step.stepId, step.cash, step.gain);
  logEvent(id, "step_done");
}

export function undoStep(id: string, stepId: string) {
  db.prepare("DELETE FROM done_steps WHERE profile_id = ? AND step_id = ?").run(id, stepId);
}

export function checkIns(id: string): CheckIn[] {
  return db.prepare("SELECT before, predicted, actual, at FROM checkins WHERE profile_id = ? ORDER BY id").all(id)
    .map((r) => ({ ...r }) as CheckIn);
}

/** Saves the check-in, the updated profile and a clean step list together, or none of them. */
export function saveCheckIn(id: string, next: Profile, result: Omit<CheckIn, "at">) {
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("INSERT INTO checkins (profile_id, before, predicted, actual) VALUES (?, ?, ?, ?)")
      .run(id, result.before, result.predicted, result.actual);
    saveProfile(id, next);
    db.prepare("DELETE FROM done_steps WHERE profile_id = ?").run(id);
    logEvent(id, "checked_in");
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** Distinct people who did each thing at least once. */
export function peopleByEvent(source: Source): Record<string, number> {
  const rows = db.prepare(`
    SELECT e.name, COUNT(DISTINCT e.profile_id) AS people
    FROM events e JOIN profiles p ON p.id = e.profile_id
    WHERE p.source = ?
    GROUP BY e.name
  `).all(source);
  return Object.fromEntries(rows.map((r) => [r.name, r.people as number]));
}

export function recentCheckIns(source: Source): CheckIn[] {
  return db.prepare(`
    SELECT c.before, c.predicted, c.actual, c.at
    FROM checkins c JOIN profiles p ON p.id = c.profile_id
    WHERE p.source = ? ORDER BY c.id DESC LIMIT 20
  `).all(source).map((r) => ({ ...r }) as CheckIn);
}
