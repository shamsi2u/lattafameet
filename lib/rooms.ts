import "server-only";
import { getSchedules, listRooms, type RoomInfo, type ScheduleResult } from "./graph";
import { MOCK_ROOMS, mockSchedules } from "./mock";
import { computeStatus } from "./status";
import type { RoomsResponse, RoomStatus } from "./types";

export function isMockMode(): boolean {
  if (process.env.MOCK_DATA === "true") return true;
  return !process.env.AZURE_TENANT_ID || !process.env.AZURE_CLIENT_ID || !process.env.AZURE_CLIENT_SECRET;
}

const ttlMs = () => Math.max(5, Number(process.env.CACHE_SECONDS) || 30) * 1000;

// Room list changes rarely — cache it longer than schedules.
const ROOM_LIST_TTL = 15 * 60_000;
let roomCache: { rooms: RoomInfo[]; at: number } | null = null;

let cache: { data: RoomsResponse; at: number } | null = null;
let inflight: Promise<RoomsResponse> | null = null;

async function fetchFresh(): Promise<RoomsResponse> {
  const now = new Date();
  let rooms: RoomInfo[];
  let schedules: ScheduleResult[];
  let source: RoomsResponse["source"];

  if (isMockMode()) {
    rooms = MOCK_ROOMS;
    schedules = mockSchedules(now);
    source = "mock";
  } else {
    if (!roomCache || Date.now() - roomCache.at > ROOM_LIST_TTL) {
      roomCache = { rooms: await listRooms(), at: Date.now() };
    }
    rooms = roomCache.rooms;
    // Window: from 1h ago (to catch meetings in progress) to 18h ahead.
    const from = new Date(now.getTime() - 60 * 60_000);
    const to = new Date(now.getTime() + 18 * 60 * 60_000);
    schedules = await getSchedules(rooms.map((r) => r.email), from, to);
    source = "graph";
  }

  const byEmail = new Map(schedules.map((s) => [s.email, s]));
  const statuses: RoomStatus[] = rooms.map((r) => {
    const s = byEmail.get(r.email);
    return {
      ...r,
      ...computeStatus(s?.meetings ?? [], now),
      error: s ? s.error : "No schedule returned",
    };
  });

  return { rooms: statuses, fetchedAt: now.toISOString(), source };
}

/** Cached + de-duplicated so many screens polling at once cost one Graph call. */
export async function getRoomStatuses(): Promise<RoomsResponse> {
  if (cache && Date.now() - cache.at < ttlMs()) return cache.data;
  if (!inflight) {
    inflight = fetchFresh()
      .then((data) => {
        cache = { data, at: Date.now() };
        return data;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}
