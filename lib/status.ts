import type { Meeting, RoomState } from "./types";

/** A room counts as "starting soon" when the next meeting begins within this window. */
export const SOON_MINUTES = 15;

const BLOCKING = new Set(["busy", "tentative", "oof", "workingElsewhere"]);

export interface Computed {
  state: RoomState;
  current: Meeting | null;
  busyUntil: string | null;
  next: Meeting | null;
  upcoming: Meeting[];
}

export function computeStatus(meetings: Meeting[], now: Date = new Date()): Computed {
  const t = now.getTime();
  const upcoming = meetings
    .filter((m) => BLOCKING.has(m.status) && new Date(m.end).getTime() > t)
    .sort((a, b) => a.start.localeCompare(b.start));

  const current = upcoming.find((m) => new Date(m.start).getTime() <= t) ?? null;

  // Merge back-to-back / overlapping meetings so "busy until" is the real end.
  let busyUntil: string | null = null;
  if (current) {
    let end = new Date(current.end).getTime();
    for (const m of upcoming) {
      const s = new Date(m.start).getTime();
      const e = new Date(m.end).getTime();
      if (s <= end + 60_000 && e > end) end = e;
    }
    busyUntil = new Date(end).toISOString();
  }

  const next = upcoming.find((m) => new Date(m.start).getTime() > t) ?? null;

  let state: RoomState = "free";
  if (current) state = "busy";
  else if (next && new Date(next.start).getTime() - t <= SOON_MINUTES * 60_000) state = "soon";

  return { state, current, busyUntil, next, upcoming };
}
