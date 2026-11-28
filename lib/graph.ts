import "server-only";
import type { Meeting } from "./types";

const GRAPH = "https://graph.microsoft.com/v1.0";

export interface RoomInfo {
  email: string;
  name: string;
  capacity: number | null;
  building: string | null;
  floor: string | null;
}

export interface ScheduleResult {
  email: string;
  meetings: Meeting[];
  error: string | null;
}

// ---------- auth (client credentials) ----------

let token: { value: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
  if (token && Date.now() < token.expiresAt - 60_000) return token.value;

  const tenant = process.env.AZURE_TENANT_ID!;
  const body = new URLSearchParams({
    client_id: process.env.AZURE_CLIENT_ID!,
    client_secret: process.env.AZURE_CLIENT_SECRET!,
    scope: "https://graph.microsoft.com/.default",
    grant_type: "client_credentials",
  });

  const res = await fetch(
    `https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`,
    { method: "POST", body, cache: "no-store" },
  );
  const json = await res.json();
  if (!res.ok) {
    throw new Error(`Token request failed: ${json.error_description ?? json.error ?? res.status}`);
  }
  token = { value: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
  return token.value;
}

async function graph<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = path.startsWith("http") ? path : `${GRAPH}${path}`;
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${await getToken()}`,
      "Content-Type": "application/json",
      Prefer: 'outlook.timezone="UTC"',
      ...init.headers,
    },
  });
  if (!res.ok) {
    let detail = `${res.status} ${res.statusText}`;
    try {
      const j = await res.json();
      if (j?.error?.message) detail = `${j.error.code}: ${j.error.message}`;
    } catch {}
    throw new Error(`Graph ${init.method ?? "GET"} ${path.split("?")[0]} failed — ${detail}`);
  }
  return res.json() as Promise<T>;
}

// ---------- rooms ----------

interface GraphRoom {
  emailAddress: string;
  displayName: string;
  capacity?: number | null;
  building?: string | null;
  floorNumber?: number | null;
  floorLabel?: string | null;
}

export async function listRooms(): Promise<RoomInfo[]> {
  const configured = (process.env.ROOM_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  // Try the Places API for names/capacity. If it fails and rooms are configured
  // explicitly, fall back to plain emails so the display still works.
  let all: GraphRoom[] = [];
  try {
    let next: string | undefined = "/places/microsoft.graph.room?$top=100";
    while (next) {
      const page: { value: GraphRoom[]; "@odata.nextLink"?: string } = await graph(next);
      all.push(...page.value);
      next = page["@odata.nextLink"];
    }
  } catch (err) {
    if (!configured.length) throw err;
    all = [];
  }

  const toInfo = (r: GraphRoom): RoomInfo => ({
    email: r.emailAddress.toLowerCase(),
    name: r.displayName.replace(/\s+/g, " ").trim(),
    capacity: r.capacity ?? null,
    building: r.building ?? null,
    floor: r.floorLabel ?? (r.floorNumber != null ? String(r.floorNumber) : null),
  });

  if (configured.length) {
    const byEmail = new Map(all.map((r) => [r.emailAddress.toLowerCase(), r]));
    return configured.map((email) => {
      const r = byEmail.get(email);
      return r
        ? toInfo(r)
        : { email, name: email.split("@")[0], capacity: null, building: null, floor: null };
    });
  }

  return all.map(toInfo).sort((a, b) => a.name.localeCompare(b.name));
}

// ---------- schedules ----------

interface GraphScheduleItem {
  status: string;
  subject?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
}

interface GraphSchedule {
  scheduleId: string;
  scheduleItems?: GraphScheduleItem[];
  error?: { message?: string; responseCode?: string };
}

/** Graph returns UTC times without a suffix when Prefer: outlook.timezone="UTC". */
function utc(dt: string): string {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(dt) ? dt : `${dt}Z`).toISOString();
}

export async function getSchedules(
  emails: string[],
  from: Date,
  to: Date,
): Promise<ScheduleResult[]> {
  if (!emails.length) return [];
  const results: ScheduleResult[] = [];

  // getSchedule accepts up to 20 mailboxes per call. The "user" in the path can
  // be any mailbox the app can read; we use the first room of each chunk.
  for (let i = 0; i < emails.length; i += 20) {
    const chunk = emails.slice(i, i + 20);
    const data: { value: GraphSchedule[] } = await graph(
      `/users/${encodeURIComponent(chunk[0])}/calendar/getSchedule`,
      {
        method: "POST",
        body: JSON.stringify({
          schedules: chunk,
          startTime: { dateTime: from.toISOString().slice(0, 19), timeZone: "UTC" },
          endTime: { dateTime: to.toISOString().slice(0, 19), timeZone: "UTC" },
          availabilityViewInterval: 15,
        }),
      },
    );

    for (const s of data.value) {
      results.push({
        email: s.scheduleId.toLowerCase(),
        error: s.error ? (s.error.message ?? s.error.responseCode ?? "Unknown error") : null,
        meetings: (s.scheduleItems ?? []).map((it) => ({
          subject: it.subject?.trim() || null,
          start: utc(it.start.dateTime),
          end: utc(it.end.dateTime),
          status: it.status,
        })),
      });
    }
  }
  return results;
}
