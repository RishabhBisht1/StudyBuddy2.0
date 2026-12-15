/**
 * @file lib/profile.ts
 * @description Defines UserProfileData types, image URL validation, and profile serialization helpers.
 * @usedBy app/api/profile/route.ts, app/profile/page.tsx, components/Navbar.tsx, components/profile/ProfileForm.tsx
 */
export interface UserProfileData {
  name: string;
  email: string;
  image: string;
  emailVerified: string | null;
  bio: string;
  studyStreak: number;
  totalFocusMinutes: number;
  lastStudiedAt: string | null;
}

export function isValidImageUrl(value?: string | null): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

interface RawUserRecord {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  emailVerified?: Date | string | null;
  bio?: string | null;
  studyStreak?: number | null;
  totalFocusMinutes?: number | null;
  lastStudiedAt?: Date | string | null;
}

export function serializeUserProfile(
  user: RawUserRecord | null | undefined,
  fallback?: { name?: string | null; email?: string | null; image?: string | null }
): UserProfileData {
  return {
    name: user?.name ?? fallback?.name ?? "",
    email: user?.email ?? fallback?.email ?? "",
    image: user?.image ?? fallback?.image ?? "",
    emailVerified: user?.emailVerified
      ? new Date(user.emailVerified).toISOString()
      : null,
    bio: user?.bio ?? "",
    studyStreak: user?.studyStreak ?? 0,
    totalFocusMinutes: user?.totalFocusMinutes ?? 0,
    lastStudiedAt: user?.lastStudiedAt
      ? new Date(user.lastStudiedAt).toISOString()
      : null,
  };
}
