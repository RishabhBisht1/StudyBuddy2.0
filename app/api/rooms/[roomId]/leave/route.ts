/**
 * @file app/api/rooms/[roomId]/leave/route.ts
 * @description Authenticated POST endpoint recording a participant's leftAt timestamp (or ending the room if called by captain).
 * @usedBy features/rooms/components/RoomView.tsx, features/rooms/components/RoomControls.tsx
 */
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { leaveOrEndRoom } from "@/features/rooms/server/roomService";

export async function POST(
  _request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await context.params;
  const result = await leaveOrEndRoom({
    roomId,
    userId: session.user.id,
  });

  if (result.status === "not_found") {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  return NextResponse.json({ action: result.action });
}
