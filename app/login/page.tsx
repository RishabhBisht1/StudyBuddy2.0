/**
 * @file app/login/page.tsx
 * @description Renders the client-side sign-in page supporting Google, GitHub, Email OTP, and unverified Guest Preview sessions.
 * @usedBy Next.js App Router
 */
"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  OAuthSignin: "Could not start OAuth sign-in. Please check your provider settings.",
  OAuthCallbackError: "Authentication could not be completed with the provider.",
  OAuthAccountNotLinked:
    "This email is already linked to another sign-in method.",
  Verification:
    "Your verification code has expired or was already used. Request a new code.",
  CredentialsSignin:
    "Please enter a valid name (at least 2 characters) and email address.",
  Configuration:
    "This sign-in method is missing server configuration. Try GitHub or Email OTP.",
  Default: "Something went wrong while signing in. Please try again.",
};

function AuthErrorBanner({ errorCode }: { errorCode: string | null }) {
  if (!errorCode) {
    return null;
  }

  const message =
    AUTH_ERROR_MESSAGES[errorCode] ?? AUTH_ERROR_MESSAGES.Default;

  return (
    <div
      role="alert"
      className="mb-5 rounded-xl border border-[#F2D5C8] bg-[#FBEAE2] px-4 py-3 text-sm text-[#9B3B14]"
    >
      {message}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className="h-5 w-5 shrink-0"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"
      />
    </svg>
  );
}

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode =
    searchParams.get("mode") === "guest" ? "guest" : "signin";
  const errorCode = searchParams.get("error");

  const { data: session, status, update } = useSession();
  const [authMode, setAuthMode] = useState<"signin" | "guest">(initialMode);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"email" | "otp">("email");
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function requestOtp() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) return;

    setLoading(true);
    setError("");
    setNotice("");

    const res = await signIn("nodemailer", {
      email: normalizedEmail,
      redirect: false,
    });

    setLoading(false);
    if (res?.error) {
      setError("Could not send OTP. Check your email address.");
    } else {
      setStep("otp");
      setNotice("We sent a 6-digit code to your inbox. It expires in 5 minutes.");
    }
  }

  async function handleSendOtp(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    await requestOtp();
  }

  async function handleGuestSignIn(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = guestName.trim();
    const normalizedGuestEmail = guestEmail.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }

    if (!normalizedGuestEmail) {
      setError("Please enter your email address.");
      return;
    }

    setLoading(true);
    setError("");
    setNotice("");

    const res = await signIn("guest", {
      name: trimmedName,
      email: normalizedGuestEmail,
      redirect: false,
    });

    if (res?.error) {
      setLoading(false);
      setError("Please enter a valid name and email address.");
      return;
    }

    await update();
    router.push("/dashboard");
    router.refresh();
  }

  function handleOAuthSignIn(provider: "google" | "github") {
    setOauthLoading(provider);
    setError("");
    void signIn(provider, { redirectTo: "/dashboard" });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const isBusy = loading || oauthLoading !== null;
  const isGuestSession = Boolean(session?.user?.isGuest);

  return (
    <div className="flex flex-1 items-center justify-center px-6 py-12 sm:py-16">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E0D8] bg-[#FAF9F5] p-7 shadow-sm sm:p-9">
        <div className="mb-6 text-center">
          <span className="inline-block rounded-full bg-[#E3EAE5] px-3 py-1 text-xs font-medium text-[#1B4332]">
            Quiet study sanctuary
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#1C1B18]">
            Welcome to StudyBuddy
          </h1>
          <p className="mt-2 text-sm text-[#53524f]">
            {authMode === "guest"
              ? "Preview notebooks, silent focus sessions, and live study rooms without email verification."
              : "Sign in to open your notebooks, join live study rooms, and start a deep focus session."}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mb-6 grid grid-cols-2 gap-1.5 rounded-xl border border-[#E5E0D8] bg-[#EFECE6]/70 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "signin"}
            disabled={isBusy}
            onClick={() => {
              setAuthMode("signin");
              setError("");
              setNotice("");
            }}
            className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              authMode === "signin"
                ? "bg-white text-[#1C1B18] shadow-xs"
                : "text-[#53524f] hover:text-[#1C1B18]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={authMode === "guest"}
            disabled={isBusy}
            onClick={() => {
              setAuthMode("guest");
              setError("");
              setNotice("");
            }}
            className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
              authMode === "guest"
                ? "bg-white text-[#9B3B14] shadow-xs"
                : "text-[#53524f] hover:text-[#1C1B18]"
            }`}
          >
            Guest Preview
          </button>
        </div>

        {status === "authenticated" && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-[#DCE5DF] bg-[#E3EAE5]/60 px-4 py-3 text-sm text-[#1B4332]">
            <span>
              {isGuestSession
                ? "You are in Guest Preview. Sign in below or return to Dashboard."
                : "You are already signed in."}
            </span>
            <Link
              href="/dashboard"
              className="shrink-0 font-semibold underline underline-offset-4"
            >
              Go to Dashboard
            </Link>
          </div>
        )}

        <AuthErrorBanner errorCode={errorCode} />

        {authMode === "guest" ? (
          <form onSubmit={handleGuestSignIn} className="space-y-4">
            <div className="rounded-xl border border-[#F2D5C8] bg-[#FBEAE2]/70 px-4 py-3 text-xs leading-relaxed text-[#6B544A]">
              No verification code needed. Guest previews give full access to
              notebooks, focus timers, and live study rooms.
            </div>

            <div>
              <label
                htmlFor="guest-name"
                className="mb-1.5 block text-sm font-medium text-[#1C1B18]"
              >
                Your name
              </label>
              <input
                id="guest-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                placeholder="Alex Rivera"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm text-[#1C1B18] placeholder:text-[#9A968E] focus:border-[#C85A2B] focus:outline-none focus:ring-2 focus:ring-[#C85A2B]/15"
              />
            </div>

            <div>
              <label
                htmlFor="guest-email"
                className="mb-1.5 block text-sm font-medium text-[#1C1B18]"
              >
                Email address
              </label>
              <input
                id="guest-email"
                type="email"
                required
                maxLength={160}
                autoComplete="email"
                placeholder="alex@company.com"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                className="w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm text-[#1C1B18] placeholder:text-[#9A968E] focus:border-[#C85A2B] focus:outline-none focus:ring-2 focus:ring-[#C85A2B]/15"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full cursor-pointer rounded-xl bg-[#C85A2B] px-4 py-3 text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#AE4B21] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Entering preview..." : "Continue as Guest"}
            </button>
          </form>
        ) : (
          <>
            <div className="space-y-3">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleOAuthSignIn("google")}
                className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm font-semibold text-[#1C1B18] transition-colors hover:bg-[#EFECE6]/70 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <GoogleIcon />
                <span>
                  {oauthLoading === "google"
                    ? "Connecting to Google..."
                    : "Continue with Google"}
                </span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleOAuthSignIn("github")}
                className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-[#1C1B18] bg-[#1C1B18] px-4 py-3 text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#2F2D28] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <GitHubIcon />
                <span>
                  {oauthLoading === "github"
                    ? "Connecting to GitHub..."
                    : "Continue with GitHub"}
                </span>
              </button>
            </div>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-[#E5E0D8]" />
              <span className="text-xs font-medium tracking-wide text-[#6B6963] uppercase">
                or with email code
              </span>
              <div className="h-px flex-1 bg-[#E5E0D8]" />
            </div>

            {step === "email" ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-sm font-medium text-[#1C1B18]"
                  >
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-sm text-[#1C1B18] placeholder:text-[#9A968E] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full cursor-pointer rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#143326] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Sending code..." : "Send 6-Digit Code"}
                </button>
              </form>
            ) : (
              <form
                action="/api/auth/callback/nodemailer"
                method="GET"
                onSubmit={() => setLoading(true)}
                className="space-y-4"
              >
                <input type="hidden" name="email" value={normalizedEmail} />
                <input type="hidden" name="callbackUrl" value="/dashboard" />

                <div className="rounded-xl border border-[#E5E0D8] bg-[#EFECE6]/60 px-4 py-3 text-sm text-[#53524f]">
                  <p>
                    Enter the 6-digit code sent to{" "}
                    <span className="font-semibold text-[#1C1B18]">
                      {normalizedEmail}
                    </span>
                  </p>
                  {notice && (
                    <p className="mt-1 text-xs text-[#1B4332]">{notice}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="login-otp"
                    className="mb-1.5 block text-sm font-medium text-[#1C1B18]"
                  >
                    6-digit verification code
                  </label>
                  <input
                    id="login-otp"
                    name="token"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    autoComplete="one-time-code"
                    placeholder="123456"
                    value={otp}
                    onChange={(e) =>
                      setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    className="w-full rounded-xl border border-[#E5E0D8] bg-white px-4 py-3 text-center font-mono text-xl tracking-[0.35em] text-[#1C1B18] placeholder:text-[#B8B3AA] focus:border-[#1B4332] focus:outline-none focus:ring-2 focus:ring-[#1B4332]/15"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isBusy || otp.length !== 6}
                  className="w-full cursor-pointer rounded-xl bg-[#1B4332] px-4 py-3 text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#143326] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Verifying..." : "Verify & Continue"}
                </button>

                <div className="flex items-center justify-between pt-1 text-xs text-[#53524f]">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setStep("email");
                      setOtp("");
                      setError("");
                      setNotice("");
                    }}
                    className="cursor-pointer font-medium underline underline-offset-4 hover:text-[#1C1B18]"
                  >
                    Use a different email
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void requestOtp()}
                    className="cursor-pointer font-medium text-[#1B4332] underline underline-offset-4 hover:opacity-80"
                  >
                    Resend code
                  </button>
                </div>
              </form>
            )}
          </>
        )}

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-[#F2D5C8] bg-[#FBEAE2] px-4 py-2.5 text-sm text-[#9B3B14]"
          >
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center px-6 py-12 sm:py-16">
          <div className="h-96 w-full max-w-md animate-pulse rounded-2xl border border-[#E5E0D8] bg-[#EFECE6]" />
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
