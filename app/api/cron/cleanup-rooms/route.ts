/**
 * @file app/api/cron/cleanup-rooms/route.ts
 * @description Bearer-protected GET endpoint for scheduled cleanup of expired, solo-timed-out, and stale study rooms.
 * @usedBy Scheduled Cron Jobs
 */
import { NextResponse } from "next/server";
import { cleanupExpiredRooms } from "@/features/rooms/server/roomService";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 503 }
    );
  }

  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const cleanedCount = await cleanupExpiredRooms();
  return NextResponse.json({ cleanedCount });
}
