/**
 * @file components/profile/ProfileForm.tsx
 * @description Provides the client form for viewing study stats and updating profile name, avatar URL, and bio via PATCH /api/profile.
 * @usedBy app/profile/page.tsx
 */
"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState } from "react";
import { isValidImageUrl, type UserProfileData } from "@/lib/profile";
import { SubmitEvent } from "react";

interface ProfileFormProps {
  initialUser: UserProfileData;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.trim() || "S";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function formatDate(isoString: string | null): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatFocusTime(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
}

export default function ProfileForm({ initialUser }: ProfileFormProps) {
  const router = useRouter();
  const { update } = useSession();

  const [name, setName] = useState(initialUser.name);
  const [image, setImage] = useState(initialUser.image);
  const [bio, setBio] = useState(initialUser.bio);
  const [imgFailed, setImgFailed] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const displayName = name.trim() || initialUser.email.split("@")[0] || "Scholar";
  const trimmedImage = image.trim();
  const canPreviewImage = isValidImageUrl(trimmedImage) && !imgFailed;

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          image: trimmedImage,
          bio: bio.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Could not update your details. Please try again.");
        setSaving(false);
        return;
      }

      const updatedUser: UserProfileData = data.user;
      setName(updatedUser.name);
      setImage(updatedUser.image);
      setBio(updatedUser.bio);
      setImgFailed(false);

      await update({
        name: updatedUser.name,
        image: updatedUser.image,
      });

      router.refresh();
      setSuccess("Your details have been updated.");
    } catch {
      setError("Network error while saving your details. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="px-6 py-7 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex flex-col gap-4 border-b border-[#E5E0D8] pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            {canPreviewImage ? (
              <Image
                key={trimmedImage}
                src={trimmedImage}
                alt={displayName}
                width={52}
                height={52}
                unoptimized
                onError={() => setImgFailed(true)}
                className="h-13 w-13 rounded-full border border-[#E5E0D8] object-cover"
              />
            ) : (
              <span className="flex h-13 w-13 items-center justify-center rounded-full border border-[#E5E0D8] bg-[#E3EAE5] text-base font-semibold text-[#1B4332]">
                {getInitials(name, initialUser.email)}
              </span>
            )}
            <div>
              <span className="inline-block rounded-full bg-[#E3EAE5] px-2.5 py-0.5 text-[11px] font-medium text-[#1B4332]">
                Account Profile
              </span>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1C1B18] sm:text-3xl">
                Your Details
              </h1>
              <p className="mt-0.5 text-sm text-[#53524f]">
                Update your profile information and view your saved study details.
              </p>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="self-start rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-4 py-2 text-sm font-medium text-[#1C1B18] transition-colors hover:bg-[#EFECE6] sm:self-auto"
          >
            Back to Dashboard
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#F2D5C8] bg-[#FBEAE2] px-4 py-3 text-sm text-[#9B3B14]"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="rounded-xl border border-[#DCE5DF] bg-[#E3EAE5] px-4 py-3 text-sm font-medium text-[#1B4332]"
            >
              {success}
            </div>
          )}

          <section className="rounded-2xl border border-[#E5E0D8] bg-[#FAF9F5] p-6 shadow-sm">
            <h2 className="text-base font-semibold text-[#1C1B18]">
              Profile Information
            </h2>
            <p className="mt-1 text-xs text-[#53524f]">
              Prepopulated with details currently saved in your account.
            </p>

            <div className="mt-5 space-y-5">
              <div>
                <label
                  htmlFor="name"
                  className="mb-1.5 block text-sm font-medium text-[#1C1B18]"
                >
                  Display Name
                </label>
                <input
                  id="name"
                  name="name"
                  type="text"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your display name"
                  className="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#1C1B18] placeholder-[#8A8780] transition-colors focus:border-[#1B4332] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="image"
                  className="mb-1.5 block text-sm font-medium text-[#1C1B18]"
                >
                  Profile Image URL
                </label>
                <input
                  id="image"
                  name="image"
                  type="url"
                  maxLength={500}
                  value={image}
                  onChange={(e) => {
                    setImage(e.target.value);
                    setImgFailed(false);
                  }}
                  placeholder="https://example.com/avatar.jpg"
                  className="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#1C1B18] placeholder-[#8A8780] transition-colors focus:border-[#1B4332] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="bio"
                    className="block text-sm font-medium text-[#1C1B18]"
                  >
                    Bio
                  </label>
                  <span className="text-xs text-[#53524f]">
                    {bio.length}/160
                  </span>
                </div>
                <textarea
                  id="bio"
                  name="bio"
                  rows={3}
                  maxLength={160}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share what you're studying or your focus goals..."
                  className="w-full resize-none rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-3.5 py-2.5 text-sm text-[#1C1B18] placeholder-[#8A8780] transition-colors focus:border-[#1B4332] focus:outline-none"
                />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E5E0D8] bg-[#EFECE6]/45 p-6">
            <h2 className="text-base font-semibold text-[#1C1B18]">
              Account &amp; Study Activity
            </h2>
            <p className="mt-1 text-xs text-[#53524f]">
              Managed by your sign-in provider and focus sessions.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="email"
                  className="mb-1.5 block text-sm font-medium text-[#1C1B18]"
                >
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  value={initialUser.email}
                  readOnly
                  disabled
                  className="w-full cursor-not-allowed rounded-xl border border-[#E5E0D8] bg-[#EFECE6] px-3.5 py-2.5 text-sm text-[#53524f]"
                />
              </div>

              <div>
                <label
                  htmlFor="emailVerified"
                  className="mb-1.5 block text-sm font-medium text-[#1C1B18]"
                >
                  Email Verification
                </label>
                <input
                  id="emailVerified"
                  type="text"
                  value={
                    initialUser.emailVerified
                      ? `Verified (${formatDate(initialUser.emailVerified)})`
                      : ""
                  }
                  placeholder="Not verified"
                  readOnly
                  disabled
                  className="w-full cursor-not-allowed rounded-xl border border-[#E5E0D8] bg-[#EFECE6] px-3.5 py-2.5 text-sm text-[#53524f] placeholder-[#8A8780]"
                />
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-4 py-3">
                <p className="text-xs font-medium text-[#53524f]">Study Streak</p>
                <p className="mt-1 text-lg font-semibold text-[#1C1B18]">
                  {initialUser.studyStreak}{" "}
                  <span className="text-sm font-normal text-[#53524f]">
                    {initialUser.studyStreak === 1 ? "day" : "days"}
                  </span>
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-4 py-3">
                <p className="text-xs font-medium text-[#53524f]">
                  Total Focus Time
                </p>
                <p className="mt-1 text-lg font-semibold text-[#1C1B18]">
                  {formatFocusTime(initialUser.totalFocusMinutes)}
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-4 py-3">
                <p className="text-xs font-medium text-[#53524f]">Last Studied</p>
                <p className="mt-1 text-sm font-medium text-[#1C1B18]">
                  {initialUser.lastStudiedAt
                    ? formatDate(initialUser.lastStudiedAt)
                    : "Not yet"}
                </p>
              </div>
            </div>
          </section>

          <div className="flex items-center justify-end gap-3">
            <Link
              href="/dashboard"
              className="rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-5 py-2.5 text-sm font-medium text-[#1C1B18] transition-colors hover:bg-[#EFECE6]"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-medium text-[#FAF9F5] transition-colors hover:bg-[#143326] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Updating..." : "Update Details"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
