"use client";
import { fmtTime } from "@/lib/client";
import type { RoomsResponse } from "@/lib/types";

export function StaleBanner({ data, error }: { data: RoomsResponse | null; error: string | null }) {
  if (!error) return null;
  return (
    <div className="banner" role="alert">
      {data
        ? `Can't refresh right now — showing data from ${fmtTime(data.fetchedAt)}.`
        : "Can't load room data."}{" "}
      <span className="banner-detail">{error}</span>
    </div>
  );
}
