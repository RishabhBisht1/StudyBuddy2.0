/**
 * @file components/Navbar.tsx
 * @description Renders the top navigation bar with route links, authenticated user avatar, and sign-out action.
 * @usedBy app/layout.tsx
 */
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useState } from "react";
import { isValidImageUrl } from "@/lib/profile";

function getInitials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.trim() || "S";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function Navbar() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const [imgFailed, setImgFailed] = useState(false);

  if (pathname?.startsWith("/room")) {
    return null;
  }

  const user = session?.user;
  const isGuest = Boolean(user?.isGuest);
  const displayName = user?.name || user?.email?.split("@")[0] || "Scholar";

  return (
    <header className="flex flex-col gap-4 border-b border-[#E5E0D8] px-6 py-5 text-[#1C1B18] sm:flex-row sm:items-center sm:justify-between sm:px-8">
      <div className="flex items-center gap-3">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[#1C1B18] transition-opacity hover:opacity-80 sm:text-3xl"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5E0D8] bg-[#EFECE6] text-base text-[#1B4332]"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />
            </svg>
          </span>
          <span>StudyBuddy</span>
        </Link>
      </div>

      {status === "authenticated" && user ? (
        <nav className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <Link
            href="/dashboard"
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
              pathname === "/dashboard"
                ? "bg-[#E3EAE5] text-[#1B4332]"
                : "text-[#53524f] hover:bg-[#EFECE6] hover:text-[#1C1B18]"
            }`}
          >
            Dashboard
          </Link>

          {isGuest ? (
            <div
              title="Guest preview session"
              className="flex items-center gap-2 rounded-xl border border-[#F2D5C8] bg-[#FBEAE2]/70 px-3 py-1.5 text-[#1C1B18]"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#C85A2B] text-[11px] font-semibold text-[#FAF9F5]">
                {getInitials(user.name, user.email)}
              </span>
              <span className="max-w-35 truncate text-sm font-medium">
                {displayName}
              </span>
              <span className="rounded-full bg-[#FAF9F5] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[#9B3B14] uppercase">
                Guest
              </span>
            </div>
          ) : (
            <Link
              href="/profile"
              title="Your Details"
              className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 transition-colors ${
                pathname === "/profile"
                  ? "border-[#DCE5DF] bg-[#E3EAE5] text-[#1B4332]"
                  : "border-[#E5E0D8] bg-[#EFECE6]/70 text-[#1C1B18] hover:bg-[#E5E0D8]/60"
              }`}
            >
              {isValidImageUrl(user.image) && !imgFailed ? (
                <Image
                  key={user.image}
                  src={user.image}
                  alt={displayName}
                  width={26}
                  height={26}
                  unoptimized
                  onError={() => setImgFailed(true)}
                  className="h-6 w-6 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1B4332] text-[11px] font-semibold text-[#FAF9F5]">
                  {getInitials(user.name, user.email)}
                </span>
              )}
              <span className="max-w-35 truncate text-sm font-medium">
                {displayName}
              </span>
            </Link>
          )}

          {isGuest && (
            <Link
              href="/login"
              className="rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-medium text-[#FAF9F5] transition-colors hover:bg-[#143326]"
            >
              Sign in
            </Link>
          )}

          <button
            type="button"
            onClick={() => signOut({ redirectTo: "/" })}
            className="cursor-pointer rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-4 py-2 text-sm font-medium text-[#1C1B18] transition-colors hover:bg-[#EFECE6]"
          >
            {isGuest ? "Exit Guest" : "Sign out"}
          </button>
        </nav>
      ) : (
        <nav className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-xl px-5 py-2.5 text-base font-medium text-[#1C1B18] transition-colors hover:bg-[#EFECE6] sm:text-lg"
          >
            LogIn
          </Link>
          <Link
            href="/login"
            className="rounded-xl bg-[#1B4332] px-5 py-2.5 text-base font-medium text-[#FAF9F5] transition-colors hover:bg-[#143326] sm:text-lg"
          >
            SignUp
          </Link>
        </nav>
      )}
    </header>
  );
}
