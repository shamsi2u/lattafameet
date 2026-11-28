export type RoomState = "free" | "soon" | "busy";

export interface Meeting {
  subject: string | null;
  /** ISO-8601 UTC */
  start: string;
  /** ISO-8601 UTC */
  end: string;
  /** Graph freeBusyStatus: busy | tentative | oof | workingElsewhere | free | unknown */
  status: string;
}

export interface RoomStatus {
  email: string;
  name: string;
  capacity: number | null;
  building: string | null;
  floor: string | null;
  state: RoomState;
  /** Meeting in progress (back-to-back meetings merged into busyUntil). */
  current: Meeting | null;
  /** End of the current busy block, ISO UTC. */
  busyUntil: string | null;
  /** Next meeting that hasn't started yet. */
  next: Meeting | null;
  /** All meetings in the fetched window that haven't ended, sorted. */
  upcoming: Meeting[];
  /** Per-room error from Graph (e.g. mailbox not found / access denied). */
  error: string | null;
}

export interface RoomsResponse {
  rooms: RoomStatus[];
  /** ISO UTC time the data was fetched from Graph (or generated). */
  fetchedAt: string;
  source: "graph" | "mock";
}
