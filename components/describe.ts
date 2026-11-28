import { fmtDuration, fmtTime, isSameLocalDay } from "@/lib/client";
import type { RoomStatus } from "@/lib/types";

export type Tone = "free" | "soon" | "busy" | "unknown";

export interface Description {
  tone: Tone;
  label: string;
  detail: string;
  meeting: string | null;
}

export function describe(room: RoomStatus, now: Date): Description {
  if (room.error && !room.upcoming.length) {
    return { tone: "unknown", label: "Unavailable", detail: room.error, meeting: null };
  }

  if (room.state === "busy" && room.busyUntil) {
    const until = new Date(room.busyUntil);
    return {
      tone: "busy",
      label: "Busy",
      detail: `until ${fmtTime(until)} · ${fmtDuration(until.getTime() - now.getTime())} left`,
      meeting: room.current?.subject ?? "Private meeting",
    };
  }

  const next = room.next;
  if (room.state === "soon" && next) {
    return {
      tone: "soon",
      label: "Starting soon",
      detail: `${fmtTime(next.start)} · in ${fmtDuration(new Date(next.start).getTime() - now.getTime())}`,
      meeting: next.subject ?? "Private meeting",
    };
  }

  if (next && isSameLocalDay(new Date(next.start), now)) {
    const start = new Date(next.start);
    return {
      tone: "free",
      label: "Available",
      detail: `until ${fmtTime(start)} · free for ${fmtDuration(start.getTime() - now.getTime())}`,
      meeting: null,
    };
  }

  return { tone: "free", label: "Available", detail: "for the rest of the day", meeting: null };
}
