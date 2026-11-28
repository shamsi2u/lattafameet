import type { Meeting } from "./types";
import type { RoomInfo, ScheduleResult } from "./graph";

export const MOCK_ROOMS: RoomInfo[] = [
  { email: "boardroom@example.com", name: "Boardroom", capacity: 16, building: "HQ", floor: "5" },
  { email: "orchid@example.com", name: "Orchid", capacity: 8, building: "HQ", floor: "3" },
  { email: "jasmine@example.com", name: "Jasmine", capacity: 6, building: "HQ", floor: "3" },
  { email: "cedar@example.com", name: "Cedar", capacity: 4, building: "HQ", floor: "2" },
  { email: "focus-1@example.com", name: "Focus Pod 1", capacity: 2, building: "HQ", floor: "2" },
  { email: "training@example.com", name: "Training Hall", capacity: 30, building: "Annex", floor: "1" },
];

const SUBJECTS = [
  "Weekly sync",
  "Product review",
  "Interview",
  "Client call",
  "Design critique",
  "Quarterly planning",
  "1:1",
  "Vendor demo",
];

/**
 * Sample meetings positioned relative to "now" so every state shows up:
 * busy, starting soon, free, back-to-back.
 */
export function mockSchedules(now: Date = new Date()): ScheduleResult[] {
  const minute = 60_000;
  // Round to the current 5-minute mark so data is stable between refreshes.
  const base = Math.floor(now.getTime() / (5 * minute)) * 5 * minute;
  const m = (startMin: number, lenMin: number, i: number): Meeting => ({
    subject: SUBJECTS[i % SUBJECTS.length],
    start: new Date(base + startMin * minute).toISOString(),
    end: new Date(base + (startMin + lenMin) * minute).toISOString(),
    status: "busy",
  });

  const plans: Meeting[][] = [
    [m(-20, 50, 5), m(30, 30, 0), m(120, 60, 1)], // busy, back-to-back
    [m(10, 30, 3), m(90, 45, 2)], // starting soon
    [m(75, 30, 6), m(180, 60, 4)], // free for a while
    [m(-45, 90, 2)], // busy
    [], // free all day
    [m(240, 120, 7)], // free, later booking
  ];

  return MOCK_ROOMS.map((r, i) => ({ email: r.email, meetings: plans[i] ?? [], error: null }));
}
