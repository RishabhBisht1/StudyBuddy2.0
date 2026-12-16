/**
 * @file app/room/[roomId]/page.tsx
 * @description Protected Next.js page rendering the live camera study room inside a Suspense boundary.
 * @usedBy Next.js App Router
 */
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import RoomView from "@/features/rooms/components/RoomView";
import { getActiveRoomById } from "@/features/rooms/server/roomService";

function RoomSkeleton() {
  return (
    <div className="px-6 py-12 sm:px-8">
      <div className="mx-auto max-w-6xl animate-pulse space-y-4">
        <div className="h-14 rounded-2xl bg-[#EFECE6]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          <div className="h-96 rounded-2xl bg-[#EFECE6] lg:col-span-3" />
          <div className="h-96 rounded-2xl bg-[#EFECE6]" />
        </div>
      </div>
    </div>
  );
}

async function RoomContent({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { roomId } = await params;
  const room = await getActiveRoomById(roomId);

  if (!room) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-6 py-24 text-center">
        <div className="w-full rounded-2xl border border-[#E5E0D8] bg-white p-8 shadow-xs">
          <h1 className="font-serif text-2xl text-[#1C1B18]">
            Room Unavailable
          </h1>
          <p className="mt-2 text-sm text-[#53524f]">
            This study room does not exist or has already been ended by the
            captain.
          </p>
          <Link
            href="/dashboard"
            className="mt-5 inline-block rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-semibold text-[#FAF9F5] hover:bg-[#143326]"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isCaptain = room.captainId === session.user.id;
  const isGuest = Boolean(session.user.isGuest);
  return (
    <RoomView initialRoom={room} isCaptain={isCaptain} isGuest={isGuest} />
  );
}

export default function RoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  return (
    <Suspense fallback={<RoomSkeleton />}>
      <RoomContent params={params} />
    </Suspense>
  );
}
