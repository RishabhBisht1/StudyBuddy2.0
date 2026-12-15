/**
 * @file components/SessionWrapper.tsx
 * @description Wraps application children in NextAuth's client-side SessionProvider for session synchronization.
 * @usedBy app/layout.tsx
 */
/**
 * Client-side wrapper for NextAuth's <SessionProvider>.
 * - Needed because `app/layout.tsx` is a Server Component and cannot run React Context directly.
 * - Syncs session state across Client Components using `useSession()` and re-validates on tab focus.
 * - Note: Server Components/Actions can read sessions directly via `await auth()` without this.
 */

"use client";

import React from "react";
import { SessionProvider } from "next-auth/react";

interface SessionWrapperProps {
  children: React.ReactNode;
}

export default function SessionWrapper({ children }: SessionWrapperProps) {
  return <SessionProvider>{children}</SessionProvider>;
}