/**
 * @file app/api/profile/route.ts
 * @description Provides authenticated GET and PATCH endpoints to read and update the current user's MongoDB profile.
 * @usedBy Next.js App Router, components/profile/ProfileForm.tsx
 */
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { connectDB } from "@/lib/mongoose";
import { isValidImageUrl, serializeUserProfile } from "@/lib/profile";
import User from "@/models/User";

const MAX_NAME_LENGTH = 80;
const MAX_BIO_LENGTH = 160;
const MAX_IMAGE_LENGTH = 500;

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.isGuest) {
    return NextResponse.json(
      { error: "Guest sessions do not have a saved profile." },
      { status: 403 }
    );
  }

  await connectDB();
  const user = await User.findById(session.user.id).lean();
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    user: serializeUserProfile(user),
  });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.isGuest) {
    return NextResponse.json(
      { error: "Sign in with a verified account to save profile changes." },
      { status: 403 }
    );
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
  const image = typeof record.image === "string" ? record.image.trim() : "";
  const bio = typeof record.bio === "string" ? record.bio.trim() : "";

  if (name.length > MAX_NAME_LENGTH) {
    return NextResponse.json(
      { error: `Display name must be ${MAX_NAME_LENGTH} characters or fewer.` },
      { status: 400 }
    );
  }

  if (bio.length > MAX_BIO_LENGTH) {
    return NextResponse.json(
      { error: `Bio must be ${MAX_BIO_LENGTH} characters or fewer.` },
      { status: 400 }
    );
  }

  if (image.length > MAX_IMAGE_LENGTH) {
    return NextResponse.json(
      { error: `Image URL must be ${MAX_IMAGE_LENGTH} characters or fewer.` },
      { status: 400 }
    );
  }

  if (image && !isValidImageUrl(image)) {
    return NextResponse.json(
      { error: "Profile image must be a valid http(s) URL or relative path." },
      { status: 400 }
    );
  }

  await connectDB();
  const updated = await User.findByIdAndUpdate(
    session.user.id,
    {
      $set: {
        name,
        image,
        bio,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  ).lean();

  if (!updated) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    user: serializeUserProfile(updated),
  });
}
