/**
 * @file proxy.ts
 * @description Intercepts non-static requests to redirect unauthenticated users to /login and guest users away from /profile to /dashboard.
 * @usedBy Next.js App Router
 */
import { NextResponse } from "next/server";
import { auth } from "@/auth";

export const proxy = auth((req) => {
  const isLoggedIn = Boolean(req.auth);
  const isGuest = Boolean(req.auth?.user?.isGuest);
  const isProtected =
    req.nextUrl.pathname.startsWith("/dashboard") ||
    req.nextUrl.pathname.startsWith("/profile") ||
    req.nextUrl.pathname.startsWith("/room");

  if (isProtected && !isLoggedIn) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  if (isGuest && req.nextUrl.pathname.startsWith("/profile")) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};