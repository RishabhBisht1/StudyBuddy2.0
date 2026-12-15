/**
 * @file app/api/rooms/[roomId]/end/route.ts
 * @description Captain-only POST endpoint that ends the room, closes all participant timestamps, and disconnects everyone via LiveKit.
 * @usedBy features/rooms/components/RoomControls.tsx
 */
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { endRoomAsCaptain } from "@/features/rooms/server/roomService";

export async function POST(
  _request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await context.params;
  const result = await endRoomAsCaptain({
    roomId,
    userId: session.user.id,
  });

  if (result.status === "not_found") {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (result.status === "forbidden") {
    return NextResponse.json(
      { error: "Only the room captain can end the meeting for everyone." },
      { status: 403 }
    );
  }

  return NextResponse.json({ action: "ended" });
}
