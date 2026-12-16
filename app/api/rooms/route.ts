/**
 * @file app/api/rooms/route.ts
 * @description Authenticated GET (list active rooms) and POST (create room as captain) API endpoints.
 * @usedBy components/dashboard/StudyRoomsPanel.tsx
 */
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  createRoomAsCaptain,
  listActiveRooms,
  RoomQuotaError,
} from "@/features/rooms/server/roomService";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rooms = await listActiveRooms();
  return NextResponse.json({ rooms });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const record = body as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const topic = typeof record.topic === "string" ? record.topic.trim() : "";
  const isPrivate = record.isPrivate === true;

  if (name.length < 2 || name.length > 80) {
    return NextResponse.json(
      { error: "Room name must be between 2 and 80 characters." },
      { status: 400 }
    );
  }

  const displayName =
    session.user.name?.trim() || session.user.email?.split("@")[0] || "Scholar";

  try {
    const room = await createRoomAsCaptain({
      userId: session.user.id,
      name,
      topic: topic.slice(0, 80),
      isPrivate,
      isGuest: Boolean(session.user.isGuest),
      userName: displayName,
      userImage: session.user.image ?? null,
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch (error) {
    if (error instanceof RoomQuotaError) {
      return NextResponse.json({ error: error.message }, { status: 429 });
    }
    throw error;
  }
}
