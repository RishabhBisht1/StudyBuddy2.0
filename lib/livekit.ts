/**
 * @file lib/livekit.ts
 * @description Server-side LiveKit helpers for minting participant access tokens and deleting rooms when a captain ends a meeting.
 * @usedBy features/rooms/server/roomService.ts, app/api/rooms/[roomId]/token/route.ts
 */
import { AccessToken, RoomServiceClient } from "livekit-server-sdk";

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

export async function createRoomToken(params: {
  roomId: string;
  userId: string;
  name: string;
  image: string | null;
  isCaptain: boolean;
}): Promise<{ token: string; serverUrl: string }> {
  const { url, apiKey, apiSecret } = getLiveKitEnv();

  const at = new AccessToken(apiKey, apiSecret, {
    identity: params.userId,
    name: params.name,
    metadata: JSON.stringify({
      image: params.image ?? null,
      isCaptain: params.isCaptain,
    }),
    ttl: "2h",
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

export async function deleteLiveKitRoom(roomId: string): Promise<void> {
  const { url, apiKey, apiSecret } = getLiveKitEnv();
  const roomService = new RoomServiceClient(getHttpUrl(url), apiKey, apiSecret);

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
