/**
 * @file components/dashboard/StudyRoomsPanel.tsx
 * @description Renders the live MongoDB-backed study room browser, room creation form, and join-by-room-ID interface.
 * @usedBy components/dashboard/DashboardWorkspace.tsx
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe, Lock, RefreshCw } from "lucide-react";
import type { ActiveRoomSummary } from "@/features/rooms/types";

interface StudyRoomsPanelProps {
  silentMode: boolean;
}

export default function StudyRoomsPanel({ silentMode }: StudyRoomsPanelProps) {
  const router = useRouter();
  const [panelMode, setPanelMode] = useState<"browse" | "create" | "join-code">(
    "browse"
  );
  const [rooms, setRooms] = useState<ActiveRoomSummary[]>([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState(true);
  const [roomName, setRoomName] = useState("");
  const [roomTopic, setRoomTopic] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  const loadActiveRooms = useCallback(async () => {
    try {
      const res = await fetch("/api/rooms", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { rooms?: ActiveRoomSummary[] };
      if (Array.isArray(data.rooms)) {
        setRooms(data.rooms);
      }
    } finally {
      setIsLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    void loadActiveRooms();
  }, [loadActiveRooms]);

  function handleRefreshRooms() {
    setIsLoadingRooms(true);
    void loadActiveRooms();
  }

  async function handleCreateSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = roomName.trim();
    if (!trimmedName || isCreating) return;

    setCreateError("");
    setIsCreating(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          topic: roomTopic.trim() || "Quiet collaborative study",
          isPrivate,
        }),
      });
      const data = (await res.json()) as {
        room?: { roomId: string };
        error?: string;
      };

      if (!res.ok || !data.room?.roomId) {
        setCreateError(data.error ?? "Could not create room.");
        return;
      }

      setRoomName("");
      setRoomTopic("");
      setIsPrivate(false);
      router.push(`/room/${encodeURIComponent(data.room.roomId)}`);
    } catch {
      setCreateError("Network error while creating room.");
    } finally {
      setIsCreating(false);
    }
  }

  async function joinAndNavigate(roomId: string) {
    if (isJoining) return;
    setJoinError("");
    setIsJoining(true);
    try {
      const res = await fetch(
        `/api/rooms/${encodeURIComponent(roomId)}/join`,
        { method: "POST" }
      );
      const data = (await res.json()) as {
        room?: { roomId: string };
        error?: string;
      };

      if (!res.ok || !data.room?.roomId) {
        setJoinError(data.error ?? "No active room found for that Room ID.");
        return;
      }

      router.push(`/room/${encodeURIComponent(data.room.roomId)}`);
    } catch {
      setJoinError("Network error while joining room.");
    } finally {
      setIsJoining(false);
    }
  }

  function handleJoinCodeSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const normalized = joinCode.trim().toUpperCase();
    if (!normalized) return;
    joinAndNavigate(normalized);
  }

  return (
    <section className="flex flex-col gap-4 lg:border-r lg:border-[#E5E0D8] lg:pr-7">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl font-normal tracking-tight text-[#1C1B18]">
          study rooms
        </h2>
        <span className="text-xs text-[#53524f]">
          {silentMode ? "Silent focus" : "Check-ins on"}
        </span>
      </div>

      <div className="space-y-3">
        <button
          type="button"
          onClick={() => {
            setCreateError("");
            setPanelMode((prev) => (prev === "create" ? "browse" : "create"));
          }}
          className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-[#1C1B18]/75 bg-white px-4 py-3.5 text-left transition-colors hover:bg-[#EFECE6]/50"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#DCE5DF] text-lg font-medium text-[#1B4332]">
            +
          </span>
          <div>
            <p className="text-sm font-semibold text-[#1C1B18]">
              Create New Room
            </p>
            <p className="text-xs text-[#53524f]">
              Start a live video room as captain
            </p>
          </div>
        </button>

        {panelMode === "create" && (
          <form
            onSubmit={handleCreateSubmit}
            className="space-y-2.5 rounded-2xl border border-[#E5E0D8] bg-white p-3.5"
          >
            <input
              type="text"
              required
              minLength={2}
              maxLength={80}
              placeholder="Room name (e.g. Morning Thesis Sprint)"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-3 py-2 text-sm text-[#1C1B18] placeholder:text-[#9A968E] focus:border-[#1B4332] focus:outline-none"
            />
            <input
              type="text"
              maxLength={80}
              placeholder="Topic or goal (optional)"
              value={roomTopic}
              onChange={(e) => setRoomTopic(e.target.value)}
              className="w-full rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-3 py-2 text-sm text-[#1C1B18] placeholder:text-[#9A968E] focus:border-[#1B4332] focus:outline-none"
            />
            <div className="space-y-1.5 pt-0.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsPrivate(false)}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                    !isPrivate
                      ? "border-[#1B4332] bg-[#E3EAE5] text-[#1B4332]"
                      : "border-[#E5E0D8] bg-[#FAF9F5] text-[#53524f] hover:bg-[#EFECE6]"
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" />
                  Public
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrivate(true)}
                  className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                    isPrivate
                      ? "border-[#C85A2B] bg-[#FBEAE2] text-[#9B3B14]"
                      : "border-[#E5E0D8] bg-[#FAF9F5] text-[#53524f] hover:bg-[#EFECE6]"
                  }`}
                >
                  <Lock className="h-3.5 w-3.5" />
                  Private
                </button>
              </div>
              <p className="text-[11px] text-[#6B6963]">
                {isPrivate
                  ? "Hidden from the public list — only joinable with the Room ID."
                  : "Listed under Open study rooms so anyone can join."}
              </p>
            </div>
            {createError && (
              <p className="text-xs text-[#9B3B14]">{createError}</p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPanelMode("browse")}
                className="cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium text-[#53524f] hover:bg-[#EFECE6]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="cursor-pointer rounded-lg bg-[#1B4332] px-3.5 py-1.5 text-xs font-semibold text-[#FAF9F5] hover:bg-[#143326] disabled:opacity-60"
              >
                {isCreating ? "Creating..." : "Create & Join"}
              </button>
            </div>
          </form>
        )}

        <button
          type="button"
          onClick={() => {
            setJoinError("");
            setPanelMode((prev) =>
              prev === "join-code" ? "browse" : "join-code"
            );
          }}
          className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-[#F2D5C8] bg-[#FBEAE2] px-4 py-3.5 text-left transition-colors hover:bg-[#F7DFD4]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5D3C4] text-[#C85A2B]">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
            >
              <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
              <polyline points="10 17 15 12 10 7" />
              <line x1="15" x2="3" y1="12" y2="12" />
            </svg>
          </span>
          <div>
            <p className="text-sm font-semibold text-[#1C1B18]">
              Join Room by ID
            </p>
            <p className="text-xs text-[#6B544A]">
              Enter a Room ID (e.g. SB-4A9F1C)
            </p>
          </div>
        </button>

        {panelMode === "join-code" && (
          <form
            onSubmit={handleJoinCodeSubmit}
            className="space-y-2 rounded-2xl border border-[#F2D5C8] bg-white p-3.5"
          >
            <div className="flex gap-2">
              <input
                type="text"
                required
                placeholder="Room ID (e.g. SB-4A9F1C)"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value);
                  setJoinError("");
                }}
                className="min-w-0 flex-1 rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-3 py-2 font-mono text-sm uppercase text-[#1C1B18] placeholder:normal-case placeholder:text-[#9A968E] focus:border-[#C85A2B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isJoining}
                className="cursor-pointer rounded-xl bg-[#C85A2B] px-3.5 py-2 text-xs font-semibold text-[#FAF9F5] hover:bg-[#AE4B21] disabled:opacity-60"
              >
                {isJoining ? "Joining..." : "Join"}
              </button>
            </div>
            {joinError && (
              <p className="text-xs text-[#9B3B14]">{joinError}</p>
            )}
          </form>
        )}
      </div>

      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold tracking-wide text-[#6B6963] uppercase">
            Open study rooms
          </p>
          <button
            type="button"
            onClick={handleRefreshRooms}
            disabled={isLoadingRooms}
            title="Refresh active rooms"
            className="inline-flex cursor-pointer items-center gap-1 text-xs text-[#53524f] hover:text-[#1C1B18]"
          >
            <RefreshCw
              className={`h-3 w-3 ${isLoadingRooms ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        {isLoadingRooms ? (
          <div className="space-y-2">
            <div className="h-14 animate-pulse rounded-2xl bg-[#EFECE6]" />
            <div className="h-14 animate-pulse rounded-2xl bg-[#EFECE6]" />
          </div>
        ) : rooms.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#E5E0D8] bg-white/50 px-4 py-4 text-center text-xs text-[#53524f]">
            No active rooms right now. Create one to start studying!
          </p>
        ) : (
          rooms.map((room) => (
            <button
              key={room.roomId}
              type="button"
              disabled={isJoining}
              onClick={() => joinAndNavigate(room.roomId)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E5E0D8] bg-white/80 px-4 py-3 text-left transition-colors hover:bg-white disabled:opacity-60"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-medium text-[#1C1B18]">
                    {room.name}
                  </p>
                  {room.isGuestRoom && (
                    <span className="shrink-0 rounded-full bg-[#FBEAE2] px-2 py-0.5 text-[10px] font-semibold text-[#9B3B14]">
                      Guest Preview
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-[#53524f]">
                  {room.activeCount} in room ·{" "}
                  <span className="font-mono">{room.roomId}</span>
                </p>
              </div>
              <span className="shrink-0 text-xs font-medium text-[#1B4332]">
                Join ›
              </span>
            </button>
          ))
        )}
      </div>
    </section>
  );
}
