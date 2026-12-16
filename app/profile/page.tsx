/**
 * @file app/profile/page.tsx
 * @description Fetches the signed-in user's profile from MongoDB on the server and renders ProfileForm.
 * @usedBy Next.js App Router
 */
import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { connectDB } from "@/lib/mongoose";
import { serializeUserProfile } from "@/lib/profile";
import User from "@/models/User";
import ProfileForm from "@/components/profile/ProfileForm";

export const metadata: Metadata = {
  title: "Your Details · StudyBuddy",
  description: "View and update your StudyBuddy profile details.",
};

function ProfileSkeleton() {
  return (
    <div className="animate-pulse px-6 py-7 sm:px-8 sm:py-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-6">
          <div className="flex items-center gap-3.5">
            <div className="h-13 w-13 rounded-full bg-[#EFECE6]" />
            <div className="space-y-2">
              <div className="h-4 w-24 rounded-full bg-[#EFECE6]" />
              <div className="h-7 w-40 rounded-lg bg-[#EFECE6]" />
              <div className="h-4 w-64 rounded-lg bg-[#EFECE6]" />
            </div>
          </div>
          <div className="h-9 w-36 rounded-xl bg-[#EFECE6]" />
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E5E0D8] p-6">
          <div className="h-5 w-36 rounded-lg bg-[#EFECE6]" />
          <div className="h-10 rounded-xl bg-[#EFECE6]" />
          <div className="h-10 rounded-xl bg-[#EFECE6]" />
          <div className="h-24 rounded-xl bg-[#EFECE6]" />
        </div>

        <div className="space-y-4 rounded-2xl border border-[#E5E0D8] p-6">
          <div className="h-5 w-44 rounded-lg bg-[#EFECE6]" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="h-10 rounded-xl bg-[#EFECE6]" />
            <div className="h-10 rounded-xl bg-[#EFECE6]" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="h-20 rounded-xl bg-[#EFECE6]" />
            <div className="h-20 rounded-xl bg-[#EFECE6]" />
            <div className="h-20 rounded-xl bg-[#EFECE6]" />
          </div>
        </div>
      </div>
    </div>
  );
}

async function ProfileContent() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.isGuest) {
    redirect("/dashboard");
  }

  await connectDB();
  const dbUser = session.user.id
    ? await User.findById(session.user.id).lean()
    : await User.findOne({ email: session.user.email }).lean();

  const initialUser = serializeUserProfile(dbUser, {
    name: session.user.name,
    email: session.user.email,
    image: session.user.image,
  });

  return <ProfileForm initialUser={initialUser} />;
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileContent />
    </Suspense>
  );
}
