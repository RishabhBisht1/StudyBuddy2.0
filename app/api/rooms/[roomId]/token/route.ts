/**
 * @file app/api/rooms/[roomId]/token/route.ts
 * @description Authenticated POST endpoint that ensures participant membership and returns a LiveKit JWT token.
 * @usedBy features/rooms/components/RoomView.tsx
 */
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createRoomToken } from "@/lib/livekit";
import { joinRoomById } from "@/features/rooms/server/roomService";

export async function POST(
  _request: Request,
  context: { params: Promise<{ roomId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roomId } = await context.params;
  const displayName =
    session.user.name?.trim() || session.user.email?.split("@")[0] || "Scholar";

  const isGuest = Boolean(session.user.isGuest);
  const result = await joinRoomById({
    roomId,
    userId: session.user.id,
    userName: displayName,
    userImage: session.user.image ?? null,
    isGuest,
  });

  if (result.status === "not_found") {
    return NextResponse.json({ error: "Room not found." }, { status: 404 });
  }

  if (result.status === "ended") {
    return NextResponse.json(
      { error: "This room has ended." },
      { status: 410 }
    );
  }

  const isCaptain = result.room.captainId === session.user.id;
  const { token, serverUrl } = await createRoomToken({
    roomId: result.room.roomId,
    userId: session.user.id,
    name: displayName,
    image: session.user.image ?? null,
    isCaptain,
    isGuest,
  });

  return NextResponse.json({
    token,
    serverUrl,
    room: result.room,
    isCaptain,
  });
}
