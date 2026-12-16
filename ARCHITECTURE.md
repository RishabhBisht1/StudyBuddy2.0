# StudyBuddy 2.0 Architecture

This document provides an overview of the StudyBuddy 2.0 Next.js (App Router) codebase, its directory layout, core data flows, and suspected unused files.

## Directory Structure

```text
StudyBuddy 2.0/
├── auth.ts                               # Auth.js (NextAuth v5) configuration with Google, GitHub, Nodemailer OTP, Guest Credentials, and MongoDB adapter
├── next.config.ts                        # Next.js configuration (cacheComponents, partialPrefetching, reactCompiler, Turbopack CSS)
├── proxy.ts                              # Next.js 16 route protection proxy redirecting unauthenticated requests to /login and guest /profile requests to /dashboard
├── package.json                          # Project dependencies and npm scripts (dev, build, start, lint)
├── tsconfig.json                         # TypeScript compiler configuration with @/* path alias mapped to project root
├── types/                                # Global TypeScript declaration files
│   └── next-auth.d.ts                    # Augments Auth.js User, Session, and JWT interfaces with isGuest flag
├── app/                                  # Next.js App Router pages, layouts, and API route handlers
│   ├── globals.css                       # Global Tailwind CSS v4 styles and base theme tokens
│   ├── layout.tsx                        # Root layout loading Geist fonts, SessionWrapper, and Navbar
│   ├── page.tsx                          # Public landing page with hero copy and landing illustration
│   ├── api/                              # Backend Route Handlers
│   │   ├── auth/[...nextauth]/route.ts   # Auth.js catch-all GET/POST route handler
│   │   ├── cron/
│   │   │   └── cleanup-rooms/route.ts    # CRON_SECRET-protected GET endpoint reaping expired/solo/stale study rooms
│   │   ├── livekit/
│   │   │   └── webhook/route.ts          # Signature-verified LiveKit webhook handler syncing participant_left and room_finished events
│   │   ├── profile/route.ts              # Authenticated GET/PATCH endpoints for reading and updating verified user profile fields
│   │   └── rooms/                        # Authenticated study room lifecycle endpoints
│   │       ├── route.ts                  # GET active rooms list & POST create room as captain
│   │       └── [roomId]/                 # Room-specific actions
│   │           ├── end/route.ts          # Captain-only POST endpoint ending the room and closing LiveKit session
│   │           ├── heartbeat/route.ts    # POST endpoint updating liveness and enforcing 20-minute solo / lifetime cutoffs
│   │           ├── join/route.ts         # POST endpoint joining an active room and recording joinedAt
│   │           ├── leave/route.ts        # POST endpoint recording participant leftAt (or ending/scheduling 15s grace end for captain)
│   │           └── token/route.ts        # POST endpoint minting LiveKit JWT tokens with captain/guest/profile metadata
│   ├── dashboard/page.tsx                # Protected dashboard page resolving session via Suspense and rendering DashboardWorkspace
│   ├── login/page.tsx                    # Client-side sign-in page supporting Google, GitHub, Email OTP, and Guest Preview
│   ├── profile/page.tsx                  # Protected profile page (verified users only) fetching user record from MongoDB and rendering ProfileForm
│   └── room/[roomId]/page.tsx            # Protected live camera study room page resolving active room via Suspense
├── components/                           # Reusable UI components and feature panels
│   ├── Navbar.tsx                        # Top navigation bar with session-aware links, user avatar, and sign-out action (hidden on /room/*)
│   ├── SessionWrapper.tsx                # Client-side NextAuth <SessionProvider> wrapper for App Router layouts
│   ├── dashboard/                        # Study workspace UI and client-side state
│   │   ├── DashboardWorkspace.tsx        # Main 3-column dashboard container coordinating notebooks, study rooms, and focus timer
│   │   ├── NotebooksPanel.tsx            # Interactive notebook selector, notes editor, and task checklist panel
│   │   ├── SilentFocusPanel.tsx          # Countdown focus timer with preset durations, silent mode toggle, and daily stats
│   │   ├── StudyRoomsPanel.tsx           # Live MongoDB-backed study room browser, creation form, and join-by-ID panel
│   │   ├── types.ts                      # TypeScript interfaces and default workspace state for dashboard features
│   │   └── useWorkspaceStore.ts          # localStorage-backed store using useSyncExternalStore for per-user workspace persistence
│   └── profile/                          # User profile UI
│       └── ProfileForm.tsx               # Client form for editing profile name, avatar URL, and bio via PATCH /api/profile
├── features/                             # Feature-first domain modules
│   └── rooms/                            # Live video study rooms feature
│       ├── types.ts                      # Shared Room, Participant, and LiveKit metadata interfaces
│       ├── server/
│       │   └── roomService.ts            # Server-side room creation, join/leave tracking, solo-timeout/expiry reaping, and captain-end archival logic
│       └── components/
│           ├── CameraGrid.tsx            # Responsive LiveKit video/avatar grid for joined participants
│           ├── ParticipantsList.tsx      # Live list of joined users showing name, avatar, and Captain badge
│           ├── RoomControls.tsx          # Video on/off, Mic on/off, and End Meeting / Leave controls
│           ├── RoomView.tsx              # LiveKitRoom container handling token fetch, audio rendering, and room-ended redirects
│           └── metadata.ts               # Helpers for parsing LiveKit participant metadata and initials
├── lib/                                  # Shared server/client utilities and database clients
│   ├── db.ts                             # Singleton MongoClient instance (cached on globalThis) for Auth.js MongoDBAdapter
│   ├── livekit.ts                        # Server-side LiveKit room creation (empty/departure timeouts), AccessToken minter, room listing/deletion, and webhook verifier
│   ├── mongoose.ts                       # Cached Mongoose connection helper (connectDB) for API routes and server pages
│   └── profile.ts                        # UserProfileData type, image URL validator, and profile serialization helper
├── models/                               # Mongoose schemas and models
│   ├── GuestLead.ts                      # Mongoose GuestLead model logging unverified guest visits (name, email, IP, timestamp) in "guest_leads"
│   ├── Room.ts                           # Mongoose Room model with captainId, isPrivate, isGuestRoom, soloSince/expiresAt timers, status, and participant stay timestamps
│   └── User.ts                           # Mongoose User model mapped to Auth.js "users" collection with StudyBuddy profile fields
├── assets/                               # Static imported image assets
│   └── landingpage.png                   # Landing page hero illustration
├── public/                               # Static public assets served from root URL
│   └── *.svg                             # Default Next.js / Vercel SVG icons
└── scripts/                              # Verification and maintenance scripts
    └── verify-guest-mode.mjs             # End-to-end verification script for guest_leads, public guest rooms, tab-close cleanup, solo timeout, and webhooks
```

## Core Data Flows

1. **Routing & Route Protection (`app/` + `proxy.ts`)**
   - `app/layout.tsx` wraps all pages in `SessionWrapper` (`SessionProvider`) and renders `Navbar` inside `<Suspense>` (hidden automatically on `/room/*` routes).
   - `proxy.ts` intercepts non-static requests using `auth()` from `auth.ts` and redirects unauthenticated visitors from `/dashboard`, `/profile`, or `/room` to `/login`.
   - Server pages (`app/dashboard/page.tsx`, `app/profile/page.tsx`, `app/room/[roomId]/page.tsx`) also verify `await auth()` inside `<Suspense>` boundaries and redirect to `/login` if no session is present.

2. **Authentication & Database Layers (`auth.ts`, `lib/db.ts`, `lib/mongoose.ts`, `models/User.ts`, `models/GuestLead.ts`)**
   - `auth.ts` configures NextAuth v5 with Google, GitHub, Nodemailer (6-digit email OTP), and Guest Preview (`Credentials`) providers, using `@auth/mongodb-adapter` backed by the singleton `MongoClient` in `lib/db.ts`.
   - Guest Preview sessions generate a synthetic 24-hex ObjectId, log `(guestId, name, email, ipAddress, userAgent)` into the separate `"guest_leads"` collection (`models/GuestLead.ts`), and mark `isGuest: true` on the JWT without touching the `"users"` collection.
   - Sessions use the `"jwt"` strategy so `proxy.ts` can validate auth cookies without hitting MongoDB on every request; `jwt` and `session` callbacks attach `user.id` and `user.isGuest`, and sync updated `name`/`image` values for non-guest accounts.
   - Application data queries (`app/profile/page.tsx` and `app/api/profile/route.ts`) reject guest sessions and connect via `connectDB()` in `lib/mongoose.ts` to query `models/User.ts` (which points to the same `"users"` collection managed by the Auth.js adapter).

3. **State & API Calls (`components/profile/`, `components/dashboard/`)**
   - **Profile Management:** `app/profile/page.tsx` fetches the user document on the server, serializes it with `serializeUserProfile` (`lib/profile.ts`), and passes it to `ProfileForm`. Submitting `ProfileForm` sends `PATCH /api/profile`, updates MongoDB via Mongoose, refreshes the NextAuth session (`update()`), and calls `router.refresh()`.
   - **Dashboard Workspace:** `DashboardWorkspace` delegates persistence to `useWorkspaceStore(userKey)`, which stores notebooks, tasks, silent mode, and daily focus metrics in browser `localStorage` via `useSyncExternalStore` (with cross-tab `storage` event syncing).
   - **Study Rooms (`features/rooms/`, `app/api/rooms/`, `app/api/livekit/webhook/`, `app/room/[roomId]/`):** Creating a room provisions a LiveKit room (`emptyTimeout: 45s`, `departureTimeout: 20s`), assigns the creator as `captainId` with a public (default) or private toggle, and opens `/room/[roomId]` with LiveKit video/audio, camera/mic toggles, participant list, solo/guest countdowns, and End Meeting controls. Guest rooms appear publicly with a `Guest Preview` badge (capped at 1 active room per guest, 45m max lifetime, and 8 concurrent guest rooms globally). Any room with only 1 active participant for 20 minutes (`soloSince`) or stale heartbeats (>3m) is automatically ended via `RoomView` heartbeats, `cleanupExpiredRooms()`, or `/api/cron/cleanup-rooms`, while LiveKit `participant_left`/`room_finished` webhooks and `pagehide` beacons keep MongoDB and LiveKit synced when tabs close.
