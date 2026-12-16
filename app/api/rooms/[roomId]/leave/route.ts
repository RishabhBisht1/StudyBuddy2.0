/**
 * @file app/api/rooms/[roomId]/leave/route.ts
 * @description Authenticated POST endpoint recording a participant's leftAt timestamp or scheduling a 15s captain grace-end on tab close/reload.
 * @usedBy features/rooms/components/RoomView.tsx, features/rooms/components/RoomControls.tsx
 */
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { leaveOrEndRoom } from "@/features/rooms/server/roomService";

export async function POST(
  request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await context.params;
  const grace = new URL(request.url).searchParams.get("grace") === "1";

  const result = await leaveOrEndRoom({
    roomId,
    userId: session.user.id,
    grace,
  });

  if (result.status === "not_found") {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  return NextResponse.json({ action: result.action });
}
