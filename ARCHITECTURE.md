# StudyBuddy 2.0 Architecture

This document provides an overview of the StudyBuddy 2.0 Next.js (App Router) codebase, its directory layout, core data flows, and suspected unused files.

## Directory Structure

```text
StudyBuddy 2.0/
├── auth.ts                               # Auth.js (NextAuth v5) configuration with Google, GitHub, Nodemailer OTP, and MongoDB adapter
├── next.config.ts                        # Next.js configuration (cacheComponents, partialPrefetching, reactCompiler, Turbopack CSS)
├── proxy.ts                              # Next.js 16 route protection proxy redirecting unauthenticated /dashboard, /profile, and /room requests to /login
├── package.json                          # Project dependencies and npm scripts (dev, build, start, lint)
├── tsconfig.json                         # TypeScript compiler configuration with @/* path alias mapped to project root
├── app/                                  # Next.js App Router pages, layouts, and API route handlers
│   ├── globals.css                       # Global Tailwind CSS v4 styles and base theme tokens
│   ├── layout.tsx                        # Root layout loading Geist fonts, SessionWrapper, and Navbar
│   ├── page.tsx                          # Public landing page with hero copy and landing illustration
│   ├── api/                              # Backend Route Handlers
│   │   ├── auth/[...nextauth]/route.ts   # Auth.js catch-all GET/POST route handler
│   │   ├── profile/route.ts              # Authenticated GET/PATCH endpoints for reading and updating user profile fields
│   │   └── rooms/                        # Authenticated study room lifecycle endpoints
│   │       ├── route.ts                  # GET active rooms list & POST create room as captain
│   │       └── [roomId]/                 # Room-specific actions
│   │           ├── end/route.ts          # Captain-only POST endpoint ending the room and closing LiveKit session
│   │           ├── join/route.ts         # POST endpoint joining an active room and recording joinedAt
│   │           ├── leave/route.ts        # POST endpoint recording participant leftAt (or ending if captain)
│   │           └── token/route.ts        # POST endpoint minting LiveKit JWT tokens with captain/profile metadata
│   ├── dashboard/page.tsx                # Protected dashboard page resolving session via Suspense and rendering DashboardWorkspace
│   ├── login/page.tsx                    # Client-side sign-in page supporting Google, GitHub, and Email OTP
│   ├── profile/page.tsx                  # Protected profile page fetching user record from MongoDB and rendering ProfileForm
│   └── room/[roomId]/page.tsx            # Protected live camera study room page resolving active room via Suspense
├── components/                           # Reusable UI components and feature panels
│   ├── Navbar.tsx                        # Top navigation bar with session-aware links, user avatar, and sign-out action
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
│       │   └── roomService.ts            # Server-side room creation, join/leave tracking, and captain-end archival logic
│       └── components/
│           ├── CameraGrid.tsx            # Responsive LiveKit video/avatar grid for joined participants
│           ├── ParticipantsList.tsx      # Live list of joined users showing name, avatar, and Captain badge
│           ├── RoomControls.tsx          # Video on/off, Mic on/off, and End Meeting / Leave controls
│           ├── RoomView.tsx              # LiveKitRoom container handling token fetch, audio rendering, and room-ended redirects
│           └── metadata.ts               # Helpers for parsing LiveKit participant metadata and initials
├── lib/                                  # Shared server/client utilities and database clients
│   ├── db.ts                             # Singleton MongoClient instance (cached on globalThis) for Auth.js MongoDBAdapter
│   ├── livekit.ts                        # Server-side LiveKit AccessToken minter and RoomServiceClient room deletion helper
│   ├── mongoose.ts                       # Cached Mongoose connection helper (connectDB) for API routes and server pages
│   └── profile.ts                        # UserProfileData type, image URL validator, and profile serialization helper
├── models/                               # Mongoose schemas and models
│   ├── Room.ts                           # Mongoose Room model with captainId, status ("active"|"ended"), and participant stay timestamps
│   └── User.ts                           # Mongoose User model mapped to Auth.js "users" collection with StudyBuddy profile fields
├── assets/                               # Static imported image assets
│   └── landingpage.png                   # Landing page hero illustration
└── public/                               # Static public assets served from root URL
    └── *.svg                             # Default Next.js / Vercel SVG icons
```

## Core Data Flows

1. **Routing & Route Protection (`app/` + `proxy.ts`)**
   - `app/layout.tsx` wraps all pages in `SessionWrapper` (`SessionProvider`) and renders `Navbar`.
   - `proxy.ts` intercepts non-static requests using `auth()` from `auth.ts` and redirects unauthenticated visitors from `/dashboard` or `/profile` to `/login`.
   - Server pages (`app/dashboard/page.tsx`, `app/profile/page.tsx`) also verify `await auth()` inside `<Suspense>` boundaries and redirect to `/login` if no session is present.

2. **Authentication & Database Layers (`auth.ts`, `lib/db.ts`, `lib/mongoose.ts`, `models/User.ts`)**
   - `auth.ts` configures NextAuth v5 with Google, GitHub, and Nodemailer (6-digit email OTP) providers, using `@auth/mongodb-adapter` backed by the singleton `MongoClient` in `lib/db.ts`.
   - Sessions use the `"jwt"` strategy so `proxy.ts` can validate auth cookies without hitting MongoDB on every request; `jwt` and `session` callbacks attach `user.id` and sync updated `name`/`image` values.
   - Application data queries (`app/profile/page.tsx` and `app/api/profile/route.ts`) connect via `connectDB()` in `lib/mongoose.ts` and query `models/User.ts` (which points to the same `"users"` collection managed by the Auth.js adapter).

3. **State & API Calls (`components/profile/`, `components/dashboard/`)**
   - **Profile Management:** `app/profile/page.tsx` fetches the user document on the server, serializes it with `serializeUserProfile` (`lib/profile.ts`), and passes it to `ProfileForm`. Submitting `ProfileForm` sends `PATCH /api/profile`, updates MongoDB via Mongoose, refreshes the NextAuth session (`update()`), and calls `router.refresh()`.
   - **Dashboard Workspace:** `DashboardWorkspace` delegates persistence to `useWorkspaceStore(userKey)`, which stores notebooks, tasks, study rooms, silent mode, and daily focus metrics in browser `localStorage` via `useSyncExternalStore` (with cross-tab `storage` event syncing).

   - **Study Rooms (`features/rooms/`, `app/api/rooms/`, `app/room/[roomId]/`):** Creating a room assigns the creator as `captainId` and opens `/room/[roomId]` with LiveKit video/audio, camera/mic toggles, participant list, and End Meeting controls. Non-captain leaves record `leftAt` on their participant entry; captain ends mark `status: "ended"`, close all open `leftAt` timestamps, preserve the room history in MongoDB, and delete the LiveKit room so all participants are disconnected immediately.
