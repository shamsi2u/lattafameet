"use client";
import Image from "next/image";
import Link from "next/link";
import { fmtTime, useNow, useRooms } from "@/lib/client";
import { describe } from "./describe";
import { StaleBanner } from "./StaleBanner";

export function Lobby() {
  const { data, error } = useRooms();
  const now = useNow();
  const title = process.env.NEXT_PUBLIC_SITE_NAME || "Meeting Rooms";

  const counts = { free: 0, soon: 0, busy: 0 };
  data?.rooms.forEach((r) => counts[r.state]++);

  return (
    <main className="lobby">
      <header className="lobby-head">
        <div className="brand">
          <Image src="/logo.png" alt="Lattafa" width={229} height={299} className="brand-logo" priority />
          <div>
          <h1>{title}</h1>
          {data && (
            <p className="summary">
              <span className="dot free" /> {counts.free} available
              <span className="dot soon" /> {counts.soon} starting soon
              <span className="dot busy" /> {counts.busy} busy
            </p>
          )}
          </div>
        </div>
        {now && (
          <div className="clock">
            <div className="clock-time">{fmtTime(now)}</div>
            <div className="clock-date">
              {now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}
            </div>
          </div>
        )}
      </header>

      <StaleBanner data={data} error={error} />

      {!data && !error && <p className="muted center">Loading rooms…</p>}
      {data && !data.rooms.length && <p className="muted center">No rooms found.</p>}

      <section className="grid">
        {now && data?.rooms.map((room) => {
          const d = describe(room, now);
          const meta = [
            room.capacity ? `${room.capacity} seats` : null,
            room.floor ? `Floor ${room.floor}` : null,
            room.building,
          ].filter(Boolean);
          return (
            <Link
              key={room.email}
              href={`/room/${encodeURIComponent(room.email)}`}
              className={`card tone-${d.tone}`}
            >
              <div className="card-top">
                <h2>{room.name}</h2>
                <span className="pill">{d.label}</span>
              </div>
              {meta.length > 0 && <p className="meta">{meta.join(" · ")}</p>}
              <p className="detail">{d.detail}</p>
              {d.meeting && <p className="meeting">{d.meeting}</p>}
            </Link>
          );
        })}
      </section>

      {data?.source === "mock" && (
        <p className="footnote">Showing sample data — add Azure credentials to .env.local to go live.</p>
      )}
    </main>
  );
}
