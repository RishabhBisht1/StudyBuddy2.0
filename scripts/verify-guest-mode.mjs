/**
 * @file scripts/verify-guest-mode.mjs
 * @description End-to-end verification script testing guest login isolation, guest_leads logging, public guest rooms, tab-close cleanup, 20-minute solo timeout, and LiveKit webhooks.
 * @usedBy npm run verify
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { RoomServiceClient } from "livekit-server-sdk";
import { MongoClient, ObjectId } from "mongodb";

const BASE_URL = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3000";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local is required to run verification.");
  }

  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const rawValue = trimmed.slice(eqIndex + 1).trim();
    const value = rawValue.replace(/^["']|["']$/g, "");
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function getHttpUrl(livekitUrl) {
  if (livekitUrl.startsWith("wss://")) {
    return livekitUrl.replace("wss://", "https://");
  }
  if (livekitUrl.startsWith("ws://")) {
    return livekitUrl.replace("ws://", "http://");
  }
  return livekitUrl;
}

class CookieSession {
  constructor(baseUrl) {
    this.baseUrl = baseUrl;
    this.cookies = new Map();
  }

  updateCookies(headers) {
    const setCookies =
      typeof headers.getSetCookie === "function"
        ? headers.getSetCookie()
        : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(";");
      const eqIdx = pair.indexOf("=");
      if (eqIdx > 0) {
        const name = pair.slice(0, eqIdx).trim();
        const value = pair.slice(eqIdx + 1).trim();
        if (value === "") {
          this.cookies.delete(name);
        } else {
          this.cookies.set(name, value);
        }
      }
    }
  }

  cookieHeader() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  async fetch(pathname, options = {}) {
    const headers = new Headers(options.headers || {});
    const cookie = this.cookieHeader();
    if (cookie) {
      headers.set("Cookie", cookie);
    }

    const response = await fetch(`${this.baseUrl}${pathname}`, {
      ...options,
      headers,
    });
    this.updateCookies(response.headers);
    return response;
  }

  async signInAsGuest({ name, email, ipAddress }) {
    const csrfRes = await this.fetch("/api/auth/csrf");
    assert.equal(csrfRes.status, 200, "GET /api/auth/csrf should return 200");
    const { csrfToken } = await csrfRes.json();
    assert.ok(csrfToken, "csrfToken must be present");

    const body = new URLSearchParams({
      csrfToken,
      name,
      email,
      json: "true",
    });

    const callbackRes = await this.fetch("/api/auth/callback/guest", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "x-forwarded-for": ipAddress,
        "user-agent": "StudyBuddy-Verify/1.0",
      },
      body: body.toString(),
      redirect: "manual",
    });

    assert.ok(
      callbackRes.status >= 200 && callbackRes.status < 400,
      `Guest login failed with status ${callbackRes.status}`
    );

    const sessionRes = await this.fetch("/api/auth/session");
    assert.equal(sessionRes.status, 200);
    const session = await sessionRes.json();
    assert.ok(session?.user?.id, "Guest session must include user.id");
    return session;
  }
}

function signLiveKitWebhookJwt(body, apiKey, apiSecret) {
  const sha256 = crypto.createHash("sha256").update(body).digest("base64");
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(
    JSON.stringify({ alg: "HS256", typ: "JWT" })
  ).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: apiKey,
      nbf: now - 5,
      exp: now + 60,
      sha256,
    })
  ).toString("base64url");
  const signingInput = `${header}.${payload}`;
  const signature = crypto
    .createHmac("sha256", apiSecret)
    .update(signingInput)
    .digest("base64url");
  return `${signingInput}.${signature}`;
}

async function main() {
  loadEnvLocal();

  const mongoUri = process.env.MONGODB_URI;
  const livekitUrl = process.env.LIVEKIT_URL;
  const livekitApiKey = process.env.LIVEKIT_API_KEY;
  const livekitApiSecret = process.env.LIVEKIT_API_SECRET;

  assert.ok(mongoUri, "MONGODB_URI is required");
  assert.ok(livekitUrl && livekitApiKey && livekitApiSecret, "LiveKit env vars are required");

  const mongoClient = new MongoClient(mongoUri);
  await mongoClient.connect();
  const db = mongoClient.db();
  const roomService = new RoomServiceClient(
    getHttpUrl(livekitUrl),
    livekitApiKey,
    livekitApiSecret
  );

  const testEmails = [
    `verify-guest-1-${Date.now()}@example.com`,
    `verify-guest-2-${Date.now()}@example.com`,
  ];
  const createdRoomIds = [];

  try {
    // 1. Guest sign-in writes ONLY to guest_leads (not users) and blocks /profile
    const guest1 = new CookieSession(BASE_URL);
    const session1 = await guest1.signInAsGuest({
      name: "Alex Recruiter",
      email: testEmails[0],
      ipAddress: "203.0.113.42",
    });

    assert.equal(session1.user.isGuest, true, "Session user must have isGuest=true");
    assert.equal(session1.user.name, "Alex Recruiter");
    assert.equal(session1.user.email, testEmails[0]);
    assert.ok(ObjectId.isValid(session1.user.id), "Guest id must be a valid ObjectId");

    const leadDoc = await db
      .collection("guest_leads")
      .findOne({ guestId: session1.user.id });
    assert.ok(leadDoc, "Guest login must insert a record into guest_leads");
    assert.equal(leadDoc.email, testEmails[0]);
    assert.equal(leadDoc.ipAddress, "203.0.113.42");
    assert.ok(leadDoc.createdAt instanceof Date, "guest_leads must record createdAt");

    const userCollision = await db.collection("users").findOne({
      $or: [{ email: testEmails[0] }, { _id: new ObjectId(session1.user.id) }],
    });
    assert.equal(userCollision, null, "Guest login must NOT write to users collection");

    const profileApiGet = await guest1.fetch("/api/profile");
    assert.equal(profileApiGet.status, 403, "GET /api/profile must return 403 for guests");

    const profileApiPatch = await guest1.fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Hack", bio: "", image: "" }),
    });
    assert.equal(profileApiPatch.status, 403, "PATCH /api/profile must return 403 for guests");

    const profilePageRes = await guest1.fetch("/profile", { redirect: "manual" });
    assert.ok(
      profilePageRes.status >= 300 && profilePageRes.status < 400,
      "/profile must redirect guest sessions"
    );
    console.log("PASS [1/7] Guest login isolated to guest_leads & /profile blocked");

    // 2. Public guest room creation & visibility in dashboard API + LiveKit
    const create1Res = await guest1.fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Recruiter Live Room",
        topic: "Phase 4 Verification",
        isPrivate: false,
      }),
    });
    assert.equal(create1Res.status, 201, "POST /api/rooms should return 201");
    const { room: room1 } = await create1Res.json();
    createdRoomIds.push(room1.roomId);
    assert.equal(room1.isGuestRoom, true);
    assert.equal(room1.isPrivate, false);
    assert.ok(room1.soloSince, "Newly created room must initialize soloSince");

    const listRes = await guest1.fetch("/api/rooms");
    assert.equal(listRes.status, 200);
    const { rooms: activeList } = await listRes.json();
    const listedRoom1 = activeList.find((r) => r.roomId === room1.roomId);
    assert.ok(listedRoom1, "Public guest room must appear in GET /api/rooms");
    assert.equal(listedRoom1.isGuestRoom, true);

    const lkRooms1 = await roomService.listRooms([room1.roomId]);
    assert.equal(lkRooms1.length, 1, "LiveKit room must exist after creation");
    console.log("PASS [2/7] Public guest room listed in dashboard API & active in LiveKit");

    // 3. Max 1 active room per guest + tab-close (/leave) deletes both MongoDB & LiveKit
    const create2Res = await guest1.fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Recruiter Room Two",
        isPrivate: false,
      }),
    });
    assert.equal(create2Res.status, 201);
    const { room: room2 } = await create2Res.json();
    createdRoomIds.push(room2.roomId);

    const room1AfterSecondCreate = await db
      .collection("rooms")
      .findOne({ roomId: room1.roomId });
    assert.equal(
      room1AfterSecondCreate?.status,
      "ended",
      "Creating a 2nd room as guest must end their 1st room"
    );
    const lkRooms1After = await roomService.listRooms([room1.roomId]);
    assert.equal(lkRooms1After.length, 0, "1st LiveKit room must be deleted");

    const leaveRes = await guest1.fetch(`/api/rooms/${room2.roomId}/leave`, {
      method: "POST",
    });
    assert.equal(leaveRes.status, 200);
    const leaveData = await leaveRes.json();
    assert.equal(leaveData.action, "ended");

    const room2AfterLeave = await db
      .collection("rooms")
      .findOne({ roomId: room2.roomId });
    assert.equal(room2AfterLeave?.status, "ended", "MongoDB room must be ended after leave/tab-close");
    assert.ok(
      room2AfterLeave?.participants?.every((p) => p.leftAt !== null),
      "All participant leftAt timestamps must be closed"
    );
    const lkRooms2After = await roomService.listRooms([room2.roomId]);
    assert.equal(lkRooms2After.length, 0, "LiveKit room must be deleted after leave/tab-close");
    console.log("PASS [3/7] Max-1-guest-room cap & tab-close (/leave) delete MongoDB + LiveKit");

    // 4. Solo tracking: cleared on 2nd join, restarted on leave, auto-deleted at 20 minutes
    const create3Res = await guest1.fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Solo Timeout Test Room",
        isPrivate: false,
      }),
    });
    assert.equal(create3Res.status, 201);
    const { room: room3 } = await create3Res.json();
    createdRoomIds.push(room3.roomId);

    const guest2 = new CookieSession(BASE_URL);
    await guest2.signInAsGuest({
      name: "Second Buddy",
      email: testEmails[1],
      ipAddress: "198.51.100.7",
    });

    const joinRes = await guest2.fetch(`/api/rooms/${room3.roomId}/join`, {
      method: "POST",
    });
    assert.equal(joinRes.status, 200);
    const room3WithTwo = await db.collection("rooms").findOne({ roomId: room3.roomId });
    assert.equal(room3WithTwo?.soloSince, null, "soloSince must clear when 2nd participant joins");

    const leaveGuest2Res = await guest2.fetch(`/api/rooms/${room3.roomId}/leave`, {
      method: "POST",
    });
    assert.equal(leaveGuest2Res.status, 200);
    const room3BackToSolo = await db.collection("rooms").findOne({ roomId: room3.roomId });
    assert.equal(room3BackToSolo?.status, "active");
    assert.ok(room3BackToSolo?.soloSince instanceof Date, "soloSince must restart when count drops to 1");

    // Backdate soloSince to 21 minutes ago and trigger heartbeat
    await db.collection("rooms").updateOne(
      { roomId: room3.roomId },
      { $set: { soloSince: new Date(Date.now() - 21 * 60 * 1000) } }
    );

    const hbRes = await guest1.fetch(`/api/rooms/${room3.roomId}/heartbeat`, {
      method: "POST",
    });
    assert.equal(hbRes.status, 410, "Heartbeat after 20m solo must return 410");
    const hbData = await hbRes.json();
    assert.equal(hbData.reason, "solo_timeout");

    const room3Ended = await db.collection("rooms").findOne({ roomId: room3.roomId });
    assert.equal(room3Ended?.status, "ended", "Room must be ended in MongoDB after 20m solo");
    const lkRooms3After = await roomService.listRooms([room3.roomId]);
    assert.equal(lkRooms3After.length, 0, "LiveKit room must be deleted after 20m solo");
    console.log("PASS [4/7] Solo room auto-deletes in MongoDB + LiveKit at 20 minutes");

    // 5. LiveKit webhook verification & participant_left cleanup
    const create4Res = await guest1.fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Webhook Cleanup Test Room",
        isPrivate: false,
      }),
    });
    assert.equal(create4Res.status, 201);
    const { room: room4 } = await create4Res.json();
    createdRoomIds.push(room4.roomId);

    const badWebhookRes = await fetch(`${BASE_URL}/api/livekit/webhook`, {
      method: "POST",
      headers: { Authorization: "Bearer invalid.jwt.token" },
      body: JSON.stringify({ event: "room_finished", room: { name: room4.roomId } }),
    });
    assert.equal(badWebhookRes.status, 401, "Invalid webhook signature must return 401");

    const webhookBody = JSON.stringify({
      event: "participant_left",
      room: { name: room4.roomId, numParticipants: 0 },
      participant: { identity: session1.user.id },
    });
    const webhookJwt = signLiveKitWebhookJwt(
      webhookBody,
      livekitApiKey,
      livekitApiSecret
    );
    const goodWebhookRes = await fetch(`${BASE_URL}/api/livekit/webhook`, {
      method: "POST",
      headers: {
        "Content-Type": "application/webhook+json",
        Authorization: webhookJwt,
      },
      body: webhookBody,
    });
    assert.equal(goodWebhookRes.status, 200, "Signed LiveKit webhook must return 200");

    const room4AfterWebhook = await db.collection("rooms").findOne({ roomId: room4.roomId });
    assert.equal(room4AfterWebhook?.status, "ended", "Webhook participant_left must end room");
    const lkRooms4After = await roomService.listRooms([room4.roomId]);
    assert.equal(lkRooms4After.length, 0, "Webhook cleanup must delete LiveKit room");
    console.log("PASS [5/7] LiveKit webhook rejects invalid tokens & syncs participant_left");

    // 6. Stale-room reaper via GET /api/rooms when solo room exceeds 20m without heartbeat
    const create5Res = await guest1.fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Lazy Reaper Test Room",
        isPrivate: false,
      }),
    });
    assert.equal(create5Res.status, 201);
    const { room: room5 } = await create5Res.json();
    createdRoomIds.push(room5.roomId);

    await db.collection("rooms").updateOne(
      { roomId: room5.roomId },
      { $set: { soloSince: new Date(Date.now() - 21 * 60 * 1000) } }
    );

    const listAfterExpiryRes = await guest2.fetch("/api/rooms");
    assert.equal(listAfterExpiryRes.status, 200);
    const { rooms: activeAfterExpiry } = await listAfterExpiryRes.json();
    assert.equal(
      activeAfterExpiry.some((r) => r.roomId === room5.roomId),
      false,
      "Reaped solo room must not appear in GET /api/rooms"
    );

    const room5AfterReap = await db.collection("rooms").findOne({ roomId: room5.roomId });
    assert.equal(room5AfterReap?.status, "ended", "Reaper must mark expired solo room ended");
    const lkRooms5After = await roomService.listRooms([room5.roomId]);
    assert.equal(lkRooms5After.length, 0, "Reaper must delete LiveKit room");
    console.log("PASS [6/7] Stale/solo reaper deletes abandoned rooms in MongoDB + LiveKit");

    // 7. Captain 15s grace window: reload cancels pendingEndAt, closed tab expires and cleans up
    const create6Res = await guest1.fetch("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Grace Refresh Test Room",
        isPrivate: false,
      }),
    });
    assert.equal(create6Res.status, 201);
    const { room: room6 } = await create6Res.json();
    createdRoomIds.push(room6.roomId);

    const graceRes = await guest1.fetch(`/api/rooms/${room6.roomId}/leave?grace=1`, {
      method: "POST",
    });
    assert.equal(graceRes.status, 200);
    const graceData = await graceRes.json();
    assert.equal(graceData.action, "pending_end");

    const room6Pending = await db.collection("rooms").findOne({ roomId: room6.roomId });
    assert.equal(room6Pending?.status, "active", "Room must stay active during 15s refresh grace");
    assert.ok(room6Pending?.pendingEndAt instanceof Date, "pendingEndAt must be set");

    // Simulate reload fetching token within grace window
    const reloadTokenRes = await guest1.fetch(`/api/rooms/${room6.roomId}/token`, {
      method: "POST",
    });
    assert.equal(reloadTokenRes.status, 200, "Reloading within 15s grace must restore session");
    const room6Reloaded = await db.collection("rooms").findOne({ roomId: room6.roomId });
    assert.equal(room6Reloaded?.pendingEndAt, null, "Reloading must clear pendingEndAt");

    // Simulate actual tab close: trigger grace=1 and backdate pendingEndAt past 15s
    await guest1.fetch(`/api/rooms/${room6.roomId}/leave?grace=1`, { method: "POST" });
    await db.collection("rooms").updateOne(
      { roomId: room6.roomId },
      { $set: { pendingEndAt: new Date(Date.now() - 20 * 1000) } }
    );
    await guest2.fetch("/api/rooms");
    const room6Expired = await db.collection("rooms").findOne({ roomId: room6.roomId });
    assert.equal(room6Expired?.status, "ended", "Expired grace window must end room in MongoDB");
    const lkRooms6After = await roomService.listRooms([room6.roomId]);
    assert.equal(lkRooms6After.length, 0, "Expired grace window must delete LiveKit room");
    console.log("PASS [7/7] Captain refresh survives 15s grace; closed tab deletes MongoDB + LiveKit");

    console.log("\nAll 7 Phase 4 verification checks passed.");
  } finally {
    // Clean up temporary test documents and LiveKit rooms
    await Promise.allSettled(
      createdRoomIds.map((roomId) => roomService.deleteRoom(roomId))
    );
    if (createdRoomIds.length > 0) {
      await db.collection("rooms").deleteMany({ roomId: { $in: createdRoomIds } });
    }
    await db.collection("guest_leads").deleteMany({ email: { $in: testEmails } });
    await mongoClient.close();
  }
}

main().catch((err) => {
  console.error("Verification failed:", err);
  process.exit(1);
});
