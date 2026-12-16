/**
 * @file app/api/rooms/[roomId]/heartbeat/route.ts
 * @description Authenticated POST endpoint recording room liveness heartbeats and enforcing 20-minute solo and max-lifetime cutoffs.
 * @usedBy features/rooms/components/RoomView.tsx
 */
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { recordRoomHeartbeat } from "@/features/rooms/server/roomService";

export async function POST(
  _request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await context.params;
  const result = await recordRoomHeartbeat({
    roomId,
    userId: session.user.id,
  });

  if (result.status === "not_found") {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (result.status === "ended") {
    return NextResponse.json(
      { status: "ended", reason: result.reason },
      { status: 410 }
    );
  }

  return NextResponse.json({
    status: "ok",
    soloSince: result.soloSince,
    expiresAt: result.expiresAt,
    activeCount: result.activeCount,
  });
}
