/**
 * @file app/dashboard/page.tsx
 * @description Renders the authenticated dashboard page inside a Suspense boundary with a loading skeleton fallback.
 * @usedBy Next.js App Router
 */
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import DashboardWorkspace from "@/components/dashboard/DashboardWorkspace";

export const metadata: Metadata = {
  title: "Dashboard · StudyBuddy",
  description:
    "Your quiet workspace for notebooks, live study rooms, and deep focus sessions.",
};

//placeholder loading UI

function DashboardSkeleton() {
  return (
    <div className="animate-pulse px-6 py-7 sm:px-8 sm:py-8">
      <div className="mb-8 flex items-center justify-between border-b border-[#e5d8d8] pb-6">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-full bg-[#EFECE6]" />
          <div className="space-y-2">
            <div className="h-7 w-52 rounded-lg bg-[#EFECE6]" />
            <div className="h-4 w-40 rounded-lg bg-[#EFECE6]" />
          </div>
        </div>
        <div className="h-8 w-36 rounded-full bg-[#EFECE6]" />
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-7">
        <div className="space-y-3">
          <div className="h-7 w-36 rounded-lg bg-[#EFECE6]" />
          <div className="h-12 rounded-xl bg-[#EFECE6]" />
          <div className="h-12 rounded-xl bg-[#EFECE6]" />
          <div className="h-40 rounded-2xl bg-[#EFECE6]" />
        </div>
        <div className="space-y-3">
          <div className="h-7 w-32 rounded-lg bg-[#EFECE6]" />
          <div className="h-16 rounded-2xl bg-[#EFECE6]" />
          <div className="h-16 rounded-2xl bg-[#FBEAE2]/70" />
          <div className="h-14 rounded-2xl bg-[#EFECE6]" />
        </div>
        <div className="space-y-3">
          <div className="h-7 w-32 rounded-lg bg-[#EFECE6]" />
          <div className="h-16 rounded-2xl bg-[#EFECE6]" />
          <div className="h-56 rounded-2xl bg-[#EFECE6]" />
        </div>
      </div>
    </div>
  );
}

async function DashboardContent() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <DashboardWorkspace
      user={{
        id: session.user.id ?? "",
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        image: session.user.image ?? null,
        isGuest: Boolean(session.user.isGuest),
      }}
    />
  );
}

export default function DashboardPage() {
  return (
// Suspense is a built-in React boundary that lets a parent component display temporary UI (fallback) while an async child component finishes waiting on data
    <Suspense fallback={<DashboardSkeleton />}> 
      <DashboardContent />
    </Suspense>
  );
}
