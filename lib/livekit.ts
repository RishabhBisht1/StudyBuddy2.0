/**
 * @file lib/livekit.ts
 * @description Server-side LiveKit helpers for creating timeout-configured rooms, minting participant tokens, listing rooms, deleting rooms, and verifying webhooks.
 * @usedBy features/rooms/server/roomService.ts, app/api/rooms/[roomId]/token/route.ts, app/api/livekit/webhook/route.ts
 */
import {
  AccessToken,
  RoomServiceClient,
  WebhookReceiver,
  type WebhookEvent,
} from "livekit-server-sdk";

const INITIAL_EMPTY_TIMEOUT_SECONDS = 45;
const DEPARTURE_TIMEOUT_SECONDS = 20;
const GUEST_MAX_PARTICIPANTS = 8;
const USER_MAX_PARTICIPANTS = 16;

function getLiveKitEnv() {
  const url = process.env.LIVEKIT_URL;
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;

  if (!url || !apiKey || !apiSecret) {
    throw new Error(
      "Missing LiveKit configuration. Set LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET in .env.local."
    );
  }

  return { url, apiKey, apiSecret };
}

function getHttpUrl(livekitUrl: string): string {
  if (livekitUrl.startsWith("wss://")) {
    return livekitUrl.replace("wss://", "https://");
  }
  if (livekitUrl.startsWith("ws://")) {
    return livekitUrl.replace("ws://", "http://");
  }
  return livekitUrl;
}

function getRoomServiceClient(): RoomServiceClient {
  const { url, apiKey, apiSecret } = getLiveKitEnv();
  return new RoomServiceClient(getHttpUrl(url), apiKey, apiSecret);
}

export async function createLiveKitRoom(params: {
  roomId: string;
  isGuestRoom?: boolean;
}): Promise<void> {
  const roomService = getRoomServiceClient();
  await roomService.createRoom({
    name: params.roomId,
    emptyTimeout: INITIAL_EMPTY_TIMEOUT_SECONDS,
    departureTimeout: DEPARTURE_TIMEOUT_SECONDS,
    maxParticipants: params.isGuestRoom
      ? GUEST_MAX_PARTICIPANTS
      : USER_MAX_PARTICIPANTS,
  });
}

export async function createRoomToken(params: {
  roomId: string;
  userId: string;
  name: string;
  image: string | null;
  isCaptain: boolean;
  isGuest?: boolean;
}): Promise<{ token: string; serverUrl: string }> {
  const { url, apiKey, apiSecret } = getLiveKitEnv();

  const at = new AccessToken(apiKey, apiSecret, {
    identity: params.userId,
    name: params.name,
    metadata: JSON.stringify({
      image: params.image ?? null,
      isCaptain: params.isCaptain,
      isGuest: Boolean(params.isGuest),
    }),
    ttl: params.isGuest ? "30m" : "2h",
  });

  at.addGrant({
    roomJoin: true,
    room: params.roomId,
    canPublish: true,
    canSubscribe: true,
    roomAdmin: params.isCaptain,
  });

  const token = await at.toJwt();
  return { token, serverUrl: url };
}

export async function listLiveKitRooms(
  roomIds?: string[]
): Promise<Array<{ name: string; numParticipants: number; creationTime: number }>> {
  const roomService = getRoomServiceClient();
  const rooms = await roomService.listRooms(roomIds);
  return rooms.map((room) => ({
    name: room.name,
    numParticipants: room.numParticipants,
    creationTime: Number(room.creationTime),
  }));
}

export async function listLiveKitParticipantIdentities(
  roomId: string
): Promise<string[]> {
  const roomService = getRoomServiceClient();
  try {
    const participants = await roomService.listParticipants(roomId);
    return participants.map((participant) => participant.identity);
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (message.includes("not found") || message.includes("404")) {
      return [];
    }
    throw error;
  }
}

export async function deleteLiveKitRoom(roomId: string): Promise<void> {
  const roomService = getRoomServiceClient();

  try {
    await roomService.deleteRoom(roomId);
  } catch (error) {
    // Ignore if the LiveKit room was never opened or already closed
    const message = error instanceof Error ? error.message.toLowerCase() : "";
    if (!message.includes("not found") && !message.includes("404")) {
      throw error;
    }
  }
}

export async function verifyLiveKitWebhook(
  body: string,
  authHeader?: string
): Promise<WebhookEvent> {
  const { apiKey, apiSecret } = getLiveKitEnv();
  const receiver = new WebhookReceiver(apiKey, apiSecret);
  return receiver.receive(body, authHeader);
}
