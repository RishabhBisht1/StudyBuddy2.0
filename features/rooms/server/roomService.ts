/**
 * @file features/rooms/server/roomService.ts
 * @description Server-side study room lifecycle service for creating, joining, leaving, heartbeats, LiveKit webhooks, and reaping expired rooms.
 * @usedBy app/api/rooms/route.ts, app/api/rooms/[roomId]/join/route.ts, app/api/rooms/[roomId]/leave/route.ts, app/api/rooms/[roomId]/end/route.ts, app/api/rooms/[roomId]/token/route.ts, app/api/rooms/[roomId]/heartbeat/route.ts, app/api/livekit/webhook/route.ts, app/api/cron/cleanup-rooms/route.ts, app/room/[roomId]/page.tsx
 */
import crypto from "crypto";
import mongoose from "mongoose";
import type { WebhookEvent } from "livekit-server-sdk";
import {
  createLiveKitRoom,
  deleteLiveKitRoom,
  listLiveKitParticipantIdentities,
  listLiveKitRooms,
} from "@/lib/livekit";
import { connectDB } from "@/lib/mongoose";
import Room, { type IRoom } from "@/models/Room";
import type { ActiveRoomSummary, RoomDetail } from "@/features/rooms/types";

export const SOLO_ROOM_TIMEOUT_MS = 20 * 60 * 1000;
export const GUEST_ROOM_MAX_LIFETIME_MS = 45 * 60 * 1000;
export const USER_ROOM_MAX_LIFETIME_MS = 4 * 60 * 60 * 1000;
const CAPTAIN_GRACE_MS = 15 * 1000;
const HEARTBEAT_STALE_MS = 3 * 60 * 1000;
const ORPHAN_LIVEKIT_GRACE_MS = 90 * 1000;
const MAX_CONCURRENT_GUEST_ROOMS = 8;

export class RoomQuotaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RoomQuotaError";
  }
}

export function normalizeRoomId(raw: string): string {
  return raw.trim().toUpperCase();
}

function getFallbackExpiresAt(createdAt?: Date): Date {
  const base = createdAt ? createdAt.getTime() : Date.now();
  return new Date(base + USER_ROOM_MAX_LIFETIME_MS);
}

function serializeRoomDetail(room: {
  roomId: string;
  name: string;
  topic: string;
  captainId: mongoose.Types.ObjectId | string;
  isPrivate?: boolean;
  isGuestRoom?: boolean;
  status: "active" | "ended";
  soloSince?: Date | null;
  expiresAt?: Date;
  createdAt?: Date;
}): RoomDetail {
  const expiresAt = room.expiresAt ?? getFallbackExpiresAt(room.createdAt);
  return {
    roomId: room.roomId,
    name: room.name,
    topic: room.topic,
    captainId: room.captainId.toString(),
    isPrivate: Boolean(room.isPrivate),
    isGuestRoom: Boolean(room.isGuestRoom),
    status: room.status,
    soloSince: room.soloSince ? room.soloSince.toISOString() : null,
    expiresAt: expiresAt.toISOString(),
  };
}

function countActiveParticipants(room: IRoom): number {
  return room.participants.filter((p) => p.leftAt === null).length;
}

function syncSoloTimestamp(room: IRoom, now: Date): void {
  const activeCount = countActiveParticipants(room);
  if (activeCount === 1) {
    if (!room.soloSince) {
      room.soloSince = now;
    }
  } else {
    room.soloSince = null;
  }
}

function isRoomExpired(room: IRoom, now: Date): boolean {
  const expiresAt = room.expiresAt ?? getFallbackExpiresAt(room.createdAt);
  if (expiresAt.getTime() <= now.getTime()) {
    return true;
  }

  if (room.pendingEndAt && room.pendingEndAt.getTime() <= now.getTime()) {
    return true;
  }

  if (
    room.soloSince &&
    room.soloSince.getTime() + SOLO_ROOM_TIMEOUT_MS <= now.getTime()
  ) {
    return true;
  }

  if (countActiveParticipants(room) === 0) {
    return true;
  }

  return false;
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

async function markRoomEndedInDb(room: IRoom): Promise<void> {
  const now = new Date();
  if (room.status !== "ended") {
    room.status = "ended";
    room.endedAt = now;
    room.soloSince = null;
    room.pendingEndAt = null;
    for (const participant of room.participants) {
      if (participant.leftAt === null) {
        participant.leftAt = now;
      }
    }
    await room.save();
  }
}

async function endRoomDocument(room: IRoom): Promise<void> {
  await markRoomEndedInDb(room);
  await deleteLiveKitRoom(room.roomId);
}

export async function cleanupExpiredRooms(): Promise<number> {
  await connectDB();
  const now = new Date();
  const soloCutoff = new Date(now.getTime() - SOLO_ROOM_TIMEOUT_MS);
  const heartbeatCutoff = new Date(now.getTime() - HEARTBEAT_STALE_MS);
  const legacyCutoff = new Date(now.getTime() - USER_ROOM_MAX_LIFETIME_MS);
  const orphanCutoff = new Date(now.getTime() - ORPHAN_LIVEKIT_GRACE_MS);

  const expiredRooms = await Room.find({
    status: "active",
    $or: [
      { expiresAt: { $lte: now } },
      { pendingEndAt: { $ne: null, $lte: now } },
      { soloSince: { $ne: null, $lte: soloCutoff } },
      { lastHeartbeatAt: { $lte: heartbeatCutoff } },
      { expiresAt: { $exists: false }, createdAt: { $lte: legacyCutoff } },
      { participants: { $not: { $elemMatch: { leftAt: null } } } },
    ],
  });

  const endedIds = new Set<string>();
  if (expiredRooms.length > 0) {
    await Promise.allSettled(
      expiredRooms.map(async (room) => {
        endedIds.add(room.roomId);
        await endRoomDocument(room);
      })
    );
  }

  // Reap rooms older than 90s whose LiveKit room no longer exists or has 0 participants
  const candidateOrphans = await Room.find({
    status: "active",
    createdAt: { $lte: orphanCutoff },
    roomId: { $nin: Array.from(endedIds) },
  });

  if (candidateOrphans.length > 0) {
    try {
      const liveKitRooms = await listLiveKitRooms(
        candidateOrphans.map((r) => r.roomId)
      );
      const liveKitByName = new Map(
        liveKitRooms.map((lkRoom) => [lkRoom.name, lkRoom])
      );

      const orphansToEnd = candidateOrphans.filter((room) => {
        const lkRoom = liveKitByName.get(room.roomId);
        return !lkRoom || lkRoom.numParticipants === 0;
      });

      if (orphansToEnd.length > 0) {
        await Promise.allSettled(
          orphansToEnd.map(async (room) => {
            endedIds.add(room.roomId);
            await endRoomDocument(room);
          })
        );
      }
    } catch {
      // Skip orphan check if LiveKit API is temporarily unreachable
    }
  }

  return endedIds.size;
}

export async function listActiveRooms(): Promise<ActiveRoomSummary[]> {
  await cleanupExpiredRooms();
  const rooms = await Room.find({ status: "active", isPrivate: { $ne: true } })
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();

  return rooms.map((room) => ({
    roomId: room.roomId,
    name: room.name,
    topic: room.topic,
    captainId: room.captainId.toString(),
    isPrivate: Boolean(room.isPrivate),
    isGuestRoom: Boolean(room.isGuestRoom),
    status: room.status,
    activeCount: room.participants.filter((p) => p.leftAt === null).length,
    soloSince: room.soloSince ? room.soloSince.toISOString() : null,
    expiresAt: (
      room.expiresAt ?? getFallbackExpiresAt(room.createdAt)
    ).toISOString(),
    createdAt: room.createdAt.toISOString(),
  }));
}

export async function getActiveRoomById(
  rawRoomId: string
): Promise<RoomDetail | null> {
  const roomId = normalizeRoomId(rawRoomId);
  if (!roomId) return null;

  await connectDB();
  const room = await Room.findOne({ roomId, status: "active" });
  if (!room) return null;

  const now = new Date();
  if (isRoomExpired(room, now)) {
    await endRoomDocument(room);
    return null;
  }

  return serializeRoomDetail(room);
}

export async function createRoomAsCaptain(params: {
  userId: string;
  name: string;
  topic?: string;
  isPrivate?: boolean;
  isGuest?: boolean;
  userName: string;
  userImage?: string | null;
}): Promise<RoomDetail> {
  await cleanupExpiredRooms();

  const isGuestRoom = Boolean(params.isGuest);
  const captainObjectId = new mongoose.Types.ObjectId(params.userId);

  if (isGuestRoom) {
    // End any previous active room owned by this guest (max 1 active room per guest)
    const previousGuestRooms = await Room.find({
      captainId: captainObjectId,
      status: "active",
    });
    if (previousGuestRooms.length > 0) {
      await Promise.allSettled(
        previousGuestRooms.map((prevRoom) => endRoomDocument(prevRoom))
      );
    }

    const activeGuestRoomCount = await Room.countDocuments({
      status: "active",
      isGuestRoom: true,
    });
    if (activeGuestRoomCount >= MAX_CONCURRENT_GUEST_ROOMS) {
      throw new RoomQuotaError(
        "Guest preview rooms are currently at capacity. Please join an open room or sign in."
      );
    }
  }

  const roomId = await generateUniqueRoomId();
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() +
      (isGuestRoom ? GUEST_ROOM_MAX_LIFETIME_MS : USER_ROOM_MAX_LIFETIME_MS)
  );

  await createLiveKitRoom({ roomId, isGuestRoom });

  try {
    const created = await Room.create({
      roomId,
      name: params.name.trim(),
      topic: params.topic?.trim() || "Quiet collaborative study",
      captainId: captainObjectId,
      isPrivate: Boolean(params.isPrivate),
      isGuestRoom,
      status: "active",
      soloSince: now,
      lastHeartbeatAt: now,
      expiresAt,
      endedAt: null,
      participants: [
        {
          userId: captainObjectId,
          name: params.userName,
          image: params.userImage ?? "",
          isGuest: isGuestRoom,
          joinedAt: now,
          leftAt: null,
        },
      ],
    });

    return serializeRoomDetail(created);
  } catch (error) {
    await deleteLiveKitRoom(roomId).catch(() => {});
    throw error;
  }
}

export async function joinRoomById(params: {
  roomId: string;
  userId: string;
  userName: string;
  userImage?: string | null;
  isGuest?: boolean;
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

  const now = new Date();
  if (isRoomExpired(room, now)) {
    await endRoomDocument(room);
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
      isGuest: Boolean(params.isGuest),
      joinedAt: now,
      leftAt: null,
    });
  }

  if (room.captainId.toString() === params.userId) {
    room.pendingEndAt = null;
  }
  room.lastHeartbeatAt = now;
  syncSoloTimestamp(room, now);
  await room.save();

  return { status: "ok", room: serializeRoomDetail(room) };
}

export async function leaveOrEndRoom(params: {
  roomId: string;
  userId: string;
  grace?: boolean;
}): Promise<
  | { status: "ok"; action: "ended" | "left" | "pending_end" }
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

  if (room.status === "ended") {
    return { status: "ok", action: "ended" };
  }

  if (room.captainId.toString() === params.userId) {
    if (params.grace) {
      room.pendingEndAt = new Date(Date.now() + CAPTAIN_GRACE_MS);
      await room.save();
      return { status: "ok", action: "pending_end" };
    }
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

  if (countActiveParticipants(room) === 0) {
    await endRoomDocument(room);
    return { status: "ok", action: "ended" };
  }

  if (updated) {
    syncSoloTimestamp(room, now);
    await room.save();
  }

  return { status: "ok", action: "left" };
}

export async function recordRoomHeartbeat(params: {
  roomId: string;
  userId: string;
}): Promise<
  | {
      status: "ok";
      soloSince: string | null;
      expiresAt: string;
      activeCount: number;
    }
  | { status: "ended"; reason: "solo_timeout" | "expired" | "ended" }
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

  if (room.status === "ended") {
    return { status: "ended", reason: "ended" };
  }

  const now = new Date();
  const expiresAt = room.expiresAt ?? getFallbackExpiresAt(room.createdAt);

  if (
    room.soloSince &&
    room.soloSince.getTime() + SOLO_ROOM_TIMEOUT_MS <= now.getTime()
  ) {
    await endRoomDocument(room);
    return { status: "ended", reason: "solo_timeout" };
  }

  if (expiresAt.getTime() <= now.getTime()) {
    await endRoomDocument(room);
    return { status: "ended", reason: "expired" };
  }

  if (room.pendingEndAt && room.pendingEndAt.getTime() <= now.getTime()) {
    await endRoomDocument(room);
    return { status: "ended", reason: "expired" };
  }

  const isCaptain = room.captainId.toString() === params.userId;
  const isActiveMember =
    isCaptain ||
    room.participants.some(
      (p) => p.userId.toString() === params.userId && p.leftAt === null
    );

  if (isActiveMember) {
    if (isCaptain) {
      room.pendingEndAt = null;
    }
    room.lastHeartbeatAt = now;
    syncSoloTimestamp(room, now);
    await room.save();
  }

  return {
    status: "ok",
    soloSince: room.soloSince ? room.soloSince.toISOString() : null,
    expiresAt: expiresAt.toISOString(),
    activeCount: countActiveParticipants(room),
  };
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

export async function handleLiveKitWebhookEvent(
  event: WebhookEvent
): Promise<void> {
  const rawRoomName = event.room?.name;
  if (!rawRoomName) return;

  const roomId = normalizeRoomId(rawRoomName);
  if (!roomId) return;

  await connectDB();
  const room = await Room.findOne({ roomId, status: "active" });
  if (!room) return;

  if (event.event === "room_finished") {
    await markRoomEndedInDb(room);
    return;
  }

  if (event.event === "participant_joined") {
    const now = new Date();
    room.lastHeartbeatAt = now;
    syncSoloTimestamp(room, now);
    await room.save();
    return;
  }

  if (event.event === "participant_left") {
    const identity = event.participant?.identity;
    if (!identity) return;

    // If the same user reconnected immediately (e.g., page refresh), keep them active
    try {
      const activeIdentities = await listLiveKitParticipantIdentities(roomId);
      if (activeIdentities.includes(identity)) {
        return;
      }
    } catch {
      // Proceed with DB update if LiveKit query fails
    }

    const now = new Date();
    let updated = false;
    for (const participant of room.participants) {
      if (
        participant.userId.toString() === identity &&
        participant.leftAt === null
      ) {
        participant.leftAt = now;
        updated = true;
      }
    }

    if (
      room.captainId.toString() === identity ||
      countActiveParticipants(room) === 0
    ) {
      await endRoomDocument(room);
      return;
    }

    if (updated) {
      syncSoloTimestamp(room, now);
      await room.save();
    }
  }
}
