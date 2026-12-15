/**
 * @file features/rooms/server/roomService.ts
 * @description Server-side study room lifecycle service for creating, joining, leaving, and captain-ending rooms.
 * @usedBy app/api/rooms/route.ts, app/api/rooms/[roomId]/join/route.ts, app/api/rooms/[roomId]/leave/route.ts, app/api/rooms/[roomId]/end/route.ts, app/api/rooms/[roomId]/token/route.ts, app/room/[roomId]/page.tsx
 */
import crypto from "crypto";
import mongoose from "mongoose";
import { deleteLiveKitRoom } from "@/lib/livekit";
import { connectDB } from "@/lib/mongoose";
import Room, { type IRoom } from "@/models/Room";
import type { ActiveRoomSummary, RoomDetail } from "@/features/rooms/types";

export function normalizeRoomId(raw: string): string {
  return raw.trim().toUpperCase();
}

function serializeRoomDetail(room: {
  roomId: string;
  name: string;
  topic: string;
  captainId: mongoose.Types.ObjectId | string;
  status: "active" | "ended";
}): RoomDetail {
  return {
    roomId: room.roomId,
    name: room.name,
    topic: room.topic,
    captainId: room.captainId.toString(),
    status: room.status,
  };
}

async function generateUniqueRoomId(): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = `SB-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const existing = await Room.exists({ roomId: code });
    if (!existing) {
      return code;
    }
  }
  throw new Error("Could not generate a unique room ID.");
}

export async function listActiveRooms(): Promise<ActiveRoomSummary[]> {
  await connectDB();
  const rooms = await Room.find({ status: "active" })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  return rooms.map((room) => ({
    roomId: room.roomId,
    name: room.name,
    topic: room.topic,
    captainId: room.captainId.toString(),
    status: room.status,
    activeCount: room.participants.filter((p) => p.leftAt === null).length,
    createdAt: room.createdAt.toISOString(),
  }));
}

export async function getActiveRoomById(
  rawRoomId: string
): Promise<RoomDetail | null> {
  const roomId = normalizeRoomId(rawRoomId);
  if (!roomId) return null;

  await connectDB();
  const room = await Room.findOne({ roomId, status: "active" }).lean();
  if (!room) return null;

  return serializeRoomDetail(room);
}

export async function createRoomAsCaptain(params: {
  userId: string;
  name: string;
  topic?: string;
  userName: string;
  userImage?: string | null;
}): Promise<RoomDetail> {
  await connectDB();
  const roomId = await generateUniqueRoomId();
  const now = new Date();
  const captainObjectId = new mongoose.Types.ObjectId(params.userId);

  const created = await Room.create({
    roomId,
    name: params.name.trim(),
    topic: params.topic?.trim() || "Quiet collaborative study",
    captainId: captainObjectId,
    status: "active",
    endedAt: null,
    participants: [
      {
        userId: captainObjectId,
        name: params.userName,
        image: params.userImage ?? "",
        joinedAt: now,
        leftAt: null,
      },
    ],
  });

  return serializeRoomDetail(created);
}

export async function joinRoomById(params: {
  roomId: string;
  userId: string;
  userName: string;
  userImage?: string | null;
}): Promise<
  | { status: "ok"; room: RoomDetail }
  | { status: "not_found" }
  | { status: "ended" }
> {
  const roomId = normalizeRoomId(params.roomId);
  if (!roomId) {
    return { status: "not_found" };
  }

  await connectDB();
  const room = await Room.findOne({ roomId });
  if (!room) {
    return { status: "not_found" };
  }

  if (room.status === "ended") {
    return { status: "ended" };
  }

  const alreadyActive = room.participants.some(
    (p) => p.userId.toString() === params.userId && p.leftAt === null
  );

  if (!alreadyActive) {
    room.participants.push({
      userId: new mongoose.Types.ObjectId(params.userId),
      name: params.userName,
      image: params.userImage ?? "",
      joinedAt: new Date(),
      leftAt: null,
    });
    await room.save();
  }

  return { status: "ok", room: serializeRoomDetail(room) };
}

async function endRoomDocument(room: IRoom): Promise<void> {
  const now = new Date();
  if (room.status !== "ended") {
    room.status = "ended";
    room.endedAt = now;
    for (const participant of room.participants) {
      if (participant.leftAt === null) {
        participant.leftAt = now;
      }
    }
    await room.save();
  }

  await deleteLiveKitRoom(room.roomId);
}

export async function leaveOrEndRoom(params: {
  roomId: string;
  userId: string;
}): Promise<
  | { status: "ok"; action: "ended" | "left" }
  | { status: "not_found" }
> {
  const roomId = normalizeRoomId(params.roomId);
  if (!roomId) {
    return { status: "not_found" };
  }

  await connectDB();
  const room = await Room.findOne({ roomId });
  if (!room) {
    return { status: "not_found" };
  }

  if (room.captainId.toString() === params.userId) {
    await endRoomDocument(room);
    return { status: "ok", action: "ended" };
  }

  const now = new Date();
  let updated = false;
  for (const participant of room.participants) {
    if (
      participant.userId.toString() === params.userId &&
      participant.leftAt === null
    ) {
      participant.leftAt = now;
      updated = true;
    }
  }

  if (updated) {
    await room.save();
  }

  return { status: "ok", action: "left" };
}

export async function endRoomAsCaptain(params: {
  roomId: string;
  userId: string;
}): Promise<
  | { status: "ok" }
  | { status: "not_found" }
  | { status: "forbidden" }
> {
  const roomId = normalizeRoomId(params.roomId);
  if (!roomId) {
    return { status: "not_found" };
  }

  await connectDB();
  const room = await Room.findOne({ roomId });
  if (!room) {
    return { status: "not_found" };
  }

  if (room.captainId.toString() !== params.userId) {
    return { status: "forbidden" };
  }

  await endRoomDocument(room);
  return { status: "ok" };
}
