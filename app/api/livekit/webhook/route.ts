/**
 * @file app/api/livekit/webhook/route.ts
 * @description Signature-verified POST endpoint handling LiveKit room_finished, participant_joined, and participant_left webhook events.
 * @usedBy LiveKit Cloud Webhooks
 */
import { NextResponse } from "next/server";
import { verifyLiveKitWebhook } from "@/lib/livekit";
import { handleLiveKitWebhookEvent } from "@/features/rooms/server/roomService";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const authHeader =
    request.headers.get("Authorization") ??
    request.headers.get("Authorize") ??
    undefined;

  try {
    const event = await verifyLiveKitWebhook(rawBody, authHeader);
    await handleLiveKitWebhookEvent(event);
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 401 }
    );
  }
}
