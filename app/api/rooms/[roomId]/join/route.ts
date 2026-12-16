/**
 * @file app/api/rooms/[roomId]/join/route.ts
 * @description Authenticated POST endpoint to join an active study room by roomId and record joinedAt.
 * @usedBy components/dashboard/StudyRoomsPanel.tsx
 */
import { NextResponse } from "next/server";
import { auth } from "@/auth";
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

  const result = await joinRoomById({
    roomId,
    userId: session.user.id,
    userName: displayName,
    userImage: session.user.image ?? null,
    isGuest: Boolean(session.user.isGuest),
  });

  if (result.status === "not_found") {
    return NextResponse.json(
      { error: "No room found with that Room ID." },
      { status: 404 }
    );
  }

  if (result.status === "ended") {
    return NextResponse.json(
      { error: "This room has already ended." },
      { status: 410 }
    );
  }

  return NextResponse.json({ room: result.room });
}
