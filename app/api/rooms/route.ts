import { NextResponse } from "next/server";
import { getRoomStatuses } from "@/lib/rooms";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getRoomStatuses();
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[api/rooms]", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
