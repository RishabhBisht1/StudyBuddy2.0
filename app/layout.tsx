/**
 * @file app/layout.tsx
 * @description Defines the root HTML shell, Geist fonts, NextAuth SessionWrapper, and shared Navbar layout.
 * @usedBy Next.js App Router
 */
import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "../components/Navbar";
import SessionWrapper from "../components/SessionWrapper";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "StudyBuddy",
  description: "Study together with friends and classmates or find new study buddies.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>

      <body className="min-h-full bg-[#EFECE6] px-4 pb-12 pt-8 text-[#1C1B18] sm:px-8 md:px-12 ">


        <SessionWrapper>
          <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-6xl flex-col rounded-2xl border border-[#E5E0D8] bg-[#FAF9F5] shadow-sm">
            <Suspense fallback={<div className="h-[69px] border-b border-[#E5E0D8]" />}>
              <Navbar />
            </Suspense>
            <main className="flex-1">
              {children}

            </main>
          </div>
        </SessionWrapper>


      </body>

    </html >
  );
}
