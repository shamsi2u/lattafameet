"use client";
import Image from "next/image";
import Link from "next/link";
import { fmtTime, isSameLocalDay, useNow, useRooms } from "@/lib/client";
import { describe } from "./describe";
import { StaleBanner } from "./StaleBanner";

export function RoomView({ email }: { email: string }) {
  const { data, error } = useRooms();
  const now = useNow();
  const room = data?.rooms.find((r) => r.email === email.toLowerCase());

  if (data && !room) {
    return (
      <main className="room tone-unknown">
        <div className="room-main">
          <h1 className="room-name">Room not found</h1>
          <p className="room-detail">{email}</p>
          <Link href="/" className="back">
            ← All rooms
          </Link>
        </div>
      </main>
    );
  }

  if (!room || !now) {
    return (
      <main className="room tone-unknown">
        <StaleBanner data={data} error={error} />
        <div className="room-main">
          <p className="room-detail">{error ? "Can't load room data." : "Loading…"}</p>
        </div>
      </main>
    );
  }

  const d = describe(room, now);
  const today = room.upcoming.filter((m) => {
    const start = new Date(m.start);
    return start > now && isSameLocalDay(start, now);
  });

  return (
    <main className={`room tone-${d.tone}`}>
      <StaleBanner data={data} error={error} />
      <header className="room-head">
        <Link href="/" className="room-brand" aria-label="All rooms">
          <Image src="/logo.png" alt="Lattafa" width={229} height={299} className="room-logo" priority />
          <span className="back">← All rooms</span>
        </Link>
        <span className="room-clock">{fmtTime(now)}</span>
      </header>

      <div className="room-main">
        <h1 className="room-name">{room.name}</h1>
        <div className="room-state">{d.label}</div>
        <div className="room-detail">{d.detail}</div>
        {d.meeting && <div className="room-meeting">{d.meeting}</div>}
      </div>

      <aside className="room-agenda">
        <h3>Later today</h3>
        {today.length === 0 ? (
          <p className="muted">No more bookings today.</p>
        ) : (
          <ul>
            {today.slice(0, 6).map((m) => (
              <li key={m.start + m.end}>
                <span className="agenda-time">
                  {fmtTime(m.start)}–{fmtTime(m.end)}
                </span>
                <span className="agenda-subject">{m.subject ?? "Private meeting"}</span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </main>
  );
}
