/**
 * @file features/rooms/components/RoomView.tsx
 * @description Main study room client container managing LiveKit connection, camera grid, controls, and participant list.
 * @usedBy app/room/[roomId]/page.tsx
 */
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LiveKitRoom, RoomAudioRenderer } from "@livekit/components-react";
import { DisconnectReason, LogLevel, setLogLevel } from "livekit-client";
import { Check, Copy, Crown } from "lucide-react";
import type { RoomDetail } from "@/features/rooms/types";
import CameraGrid from "./CameraGrid";
import ParticipantsList from "./ParticipantsList";
import RoomControls from "./RoomControls";

interface RoomViewProps {
  initialRoom: RoomDetail;
  isCaptain: boolean;
}

function navigateToDashboard() {
  window.location.href = "/dashboard";
}

export default function RoomView({ initialRoom, isCaptain }: RoomViewProps) {
  const [token, setToken] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [endedMessage, setEndedMessage] = useState<string | null>(null);
  const [disconnectedMessage, setDisconnectedMessage] = useState<string | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  const manualExitRef = useRef(false);

  useEffect(() => {
    // Prevent expected WebRTC DataChannel close logs during server-side room deletion from triggering Next.js error overlay
    setLogLevel(LogLevel.silent);

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        window.location.reload();
      }
    }

    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchToken() {
      try {
        const res = await fetch(
          `/api/rooms/${encodeURIComponent(initialRoom.roomId)}/token`,
          { method: "POST" }
        );
        const data = (await res.json()) as {
          token?: string;
          serverUrl?: string;
          error?: string;
        };

        if (!res.ok || !data.token || !data.serverUrl) {
          if (!cancelled) {
            setError(data.error ?? "Unable to connect to the study room.");
          }
          return;
        }

        if (!cancelled) {
          setToken(data.token);
          setServerUrl(data.serverUrl);
        }
      } catch {
        if (!cancelled) {
          setError("Network error while connecting to the study room.");
        }
      }
    }

    fetchToken();
    return () => {
      cancelled = true;
    };
  }, [initialRoom.roomId]);

  useEffect(() => {
    if (isCaptain) return;

    function handlePageHide() {
      if (!manualExitRef.current) {
        navigator.sendBeacon(
          `/api/rooms/${encodeURIComponent(initialRoom.roomId)}/leave`
        );
      }
    }

    window.addEventListener("pagehide", handlePageHide);
    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [initialRoom.roomId, isCaptain]);

  const handleBeforeExit = useCallback(() => {
    manualExitRef.current = true;
  }, []);

  const handleExitComplete = useCallback(() => {
    manualExitRef.current = true;
    // Full navigation clears any cached room/LiveKit state if the user rejoins the same roomId later
    navigateToDashboard();
  }, []);

  const handleDisconnected = useCallback(
    (reason?: DisconnectReason) => {
      if (manualExitRef.current) return;

      if (
        reason === DisconnectReason.ROOM_DELETED ||
        reason === DisconnectReason.PARTICIPANT_REMOVED
      ) {
        setEndedMessage("The captain ended the meeting. Returning to dashboard...");
        setTimeout(() => {
          navigateToDashboard();
        }, 1500);
        return;
      }

      if (reason === DisconnectReason.DUPLICATE_IDENTITY) {
        setDisconnectedMessage(
          "You joined this room from another tab or device, so this session was disconnected."
        );
        return;
      }

      if (!isCaptain) {
        navigator.sendBeacon(
          `/api/rooms/${encodeURIComponent(initialRoom.roomId)}/leave`
        );
      }

      setDisconnectedMessage(
        "Disconnected from the study room. Reconnect to resume your camera and microphone."
      );
    },
    [initialRoom.roomId, isCaptain]
  );

  async function handleCopyRoomId() {
    try {
      await navigator.clipboard.writeText(initialRoom.roomId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  if (endedMessage) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-6 py-24 text-center">
        <div className="w-full rounded-2xl border border-[#E5E0D8] bg-white p-8 shadow-xs">
          <h1 className="font-serif text-2xl text-[#1C1B18]">Meeting Ended</h1>
          <p className="mt-2 text-sm text-[#53524f]">{endedMessage}</p>
          <button
            type="button"
            onClick={navigateToDashboard}
            className="mt-5 cursor-pointer rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-semibold text-[#FAF9F5] hover:bg-[#143326]"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (disconnectedMessage) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-6 py-24 text-center">
        <div className="w-full rounded-2xl border border-[#E5E0D8] bg-white p-8 shadow-xs">
          <h1 className="font-serif text-2xl text-[#1C1B18]">
            Session Disconnected
          </h1>
          <p className="mt-2 text-sm text-[#53524f]">{disconnectedMessage}</p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="cursor-pointer rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-semibold text-[#FAF9F5] hover:bg-[#143326]"
            >
              Reconnect Here
            </button>
            <button
              type="button"
              onClick={navigateToDashboard}
              className="cursor-pointer rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-4 py-2 text-sm font-medium text-[#1C1B18] hover:bg-[#EFECE6]"
            >
              Back to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center px-6 py-24 text-center">
        <div className="w-full rounded-2xl border border-[#F2D5C8] bg-white p-8 shadow-xs">
          <h1 className="font-serif text-2xl text-[#1C1B18]">
            Unable to Join Room
          </h1>
          <p className="mt-2 text-sm text-[#9B3B14]">{error}</p>
          <button
            type="button"
            onClick={navigateToDashboard}
            className="mt-5 cursor-pointer rounded-xl bg-[#1B4332] px-4 py-2 text-sm font-semibold text-[#FAF9F5] hover:bg-[#143326]"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!token || !serverUrl) {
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

  return (
    <div className="px-6 py-6 sm:px-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="flex flex-col gap-3 rounded-2xl border border-[#E5E0D8] bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-normal tracking-tight text-[#1C1B18]">
                {initialRoom.name}
              </h1>
              {isCaptain && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E3EAE5] px-2.5 py-0.5 text-xs font-semibold text-[#1B4332]">
                  <Crown className="h-3 w-3" />
                  Captain
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#53524f]">{initialRoom.topic}</p>
          </div>

          <button
            type="button"
            onClick={handleCopyRoomId}
            className="inline-flex cursor-pointer items-center gap-2 self-start rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-3.5 py-2 font-mono text-xs font-semibold text-[#1C1B18] transition-colors hover:bg-[#EFECE6] sm:self-auto"
          >
            <span>Room ID: {initialRoom.roomId}</span>
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#1B4332]" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#53524f]" />
            )}
          </button>
        </header>

        <LiveKitRoom
          token={token}
          serverUrl={serverUrl}
          connect={true}
          video={true}
          audio={true}
          onDisconnected={handleDisconnected}
          className="space-y-5"
        >
          <RoomAudioRenderer />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
            <div className="lg:col-span-3">
              <CameraGrid />
            </div>
            <ParticipantsList />
          </div>

          <div className="flex justify-center pt-1">
            <RoomControls
              roomId={initialRoom.roomId}
              isCaptain={isCaptain}
              onBeforeExit={handleBeforeExit}
              onExitComplete={handleExitComplete}
            />
          </div>
        </LiveKitRoom>
      </div>
    </div>
  );
}
