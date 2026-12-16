/**
 * @file components/dashboard/DashboardWorkspace.tsx
 * @description Coordinates the 3-column dashboard workspace combining notebooks, study rooms, and silent focus panels.
 * @usedBy app/dashboard/page.tsx
 */
"use client";

import Image from "next/image";
import { useCallback, useState } from "react";
import NotebooksPanel from "./NotebooksPanel";
import SilentFocusPanel from "./SilentFocusPanel";
import StudyRoomsPanel from "./StudyRoomsPanel";
import type { DashboardUser, Notebook } from "./types";
import { useWorkspaceStore } from "./useWorkspaceStore";

interface DashboardWorkspaceProps {
  user: DashboardUser;
}

const NOTEBOOK_ICONS: Notebook["icon"][] = [
  "book",
  "open-book",
  "pen",
  "notes",
];

function getDisplayFirstName(user: DashboardUser): string {
  if (user.name?.trim()) {
    return user.name.trim().split(/\s+/)[0];
  }
  if (user.email?.trim()) {
    return user.email.split("@")[0];
  }
  return "Scholar";
}

function getInitials(user: DashboardUser): string {
  const source = user.name?.trim() || user.email?.trim() || "S";
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function DashboardWorkspace({ user }: DashboardWorkspaceProps) {
  const userKey = user.id || user.email || "scholar";
  const [workspace, updateWorkspace] = useWorkspaceStore(userKey);
  const [imgFailed, setImgFailed] = useState(false);

  const activeNotebook =
    workspace.notebooks.find((n) => n.id === workspace.activeNotebookId) ??
    workspace.notebooks[0];

  const firstName = getDisplayFirstName(user);

  const handleSelectNotebook = useCallback(
    (id: string) => {
      updateWorkspace((prev) => ({
        ...prev,
        activeNotebookId: id,
      }));
    },
    [updateWorkspace]
  );

  const handleCreateNotebook = useCallback(
    (title: string) => {
      const id = `nb-${crypto.randomUUID().slice(0, 8)}`;
      updateWorkspace((prev) => ({
        ...prev,
        notebooks: [
          ...prev.notebooks,
          {
            id,
            title,
            icon: NOTEBOOK_ICONS[prev.notebooks.length % NOTEBOOK_ICONS.length],
            notes: "",
            tasks: [],
          },
        ],
        activeNotebookId: id,
      }));
    },
    [updateWorkspace]
  );

  const handleUpdateNotes = useCallback(
    (id: string, notes: string) => {
      updateWorkspace((prev) => ({
        ...prev,
        notebooks: prev.notebooks.map((n) =>
          n.id === id ? { ...n, notes } : n
        ),
      }));
    },
    [updateWorkspace]
  );

  const handleToggleTask = useCallback(
    (notebookId: string, taskId: string) => {
      updateWorkspace((prev) => ({
        ...prev,
        notebooks: prev.notebooks.map((n) =>
          n.id === notebookId
            ? {
                ...n,
                tasks: n.tasks.map((t) =>
                  t.id === taskId ? { ...t, done: !t.done } : t
                ),
              }
            : n
        ),
      }));
    },
    [updateWorkspace]
  );

  const handleAddTask = useCallback(
    (notebookId: string, text: string) => {
      const taskId = `task-${crypto.randomUUID().slice(0, 8)}`;
      updateWorkspace((prev) => ({
        ...prev,
        notebooks: prev.notebooks.map((n) =>
          n.id === notebookId
            ? {
                ...n,
                tasks: [...n.tasks, { id: taskId, text, done: false }],
              }
            : n
        ),
      }));
    },
    [updateWorkspace]
  );

  const handleToggleSilentMode = useCallback(() => {
    updateWorkspace((prev) => ({
      ...prev,
      silentMode: !prev.silentMode,
    }));
  }, [updateWorkspace]);

  const handleSelectPreset = useCallback(
    (minutes: number) => {
      updateWorkspace((prev) => ({
        ...prev,
        focusMinutesPreset: minutes,
      }));
    },
    [updateWorkspace]
  );

  const handleSessionComplete = useCallback(
    (minutes: number) => {
      updateWorkspace((prev) => ({
        ...prev,
        sessionsToday: prev.sessionsToday + 1,
        minutesFocusedToday: prev.minutesFocusedToday + minutes,
      }));
    },
    [updateWorkspace]
  );

  return (
    <div className="px-6 py-7 sm:px-8 sm:py-8">
      <div className="mb-8 flex flex-col gap-4 border-b border-[#E5E0D8] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          {user.image && !imgFailed ? (
            <Image
              src={user.image}
              alt={firstName}
              width={48}
              height={48}
              unoptimized
              onError={() => setImgFailed(true)}
              className="h-12 w-12 rounded-full border border-[#E5E0D8] object-cover"
            />
          ) : (
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E5E0D8] bg-[#E3EAE5] text-sm font-semibold text-[#1B4332]">
              {getInitials(user)}
            </span>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-[#1C1B18] sm:text-3xl">
                Welcome back, {firstName}
              </h1>
              {user.isGuest && (
                <span className="rounded-full border border-[#F2D5C8] bg-[#FBEAE2] px-2.5 py-0.5 text-xs font-semibold text-[#9B3B14]">
                  Guest Preview
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-[#53524f]">
              {user.email ?? "Signed in"} · Studying{" "}
              <span className="font-medium text-[#1C1B18]">
                {activeNotebook?.title}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D8] bg-[#EFECE6]/70 px-3 py-1.5 text-xs font-medium text-[#1C1B18]">
            <span
              className={`h-2 w-2 rounded-full ${
                workspace.silentMode ? "bg-[#1B4332]" : "bg-[#C85A2B]"
              }`}
            />
            {workspace.silentMode ? "Silent mode on" : "Notifications on"}
          </span>
          <span className="rounded-full border border-[#F2D5C8] bg-[#FBEAE2] px-3 py-1.5 text-xs font-medium text-[#9B3B14]">
            {workspace.minutesFocusedToday}m focused today
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-7">
        <NotebooksPanel
          notebooks={workspace.notebooks}
          activeNotebookId={workspace.activeNotebookId}
          onSelectNotebook={handleSelectNotebook}
          onCreateNotebook={handleCreateNotebook}
          onUpdateNotes={handleUpdateNotes}
          onToggleTask={handleToggleTask}
          onAddTask={handleAddTask}
        />

        <StudyRoomsPanel silentMode={workspace.silentMode} />

        <SilentFocusPanel
          silentMode={workspace.silentMode}
          focusMinutesPreset={workspace.focusMinutesPreset}
          sessionsToday={workspace.sessionsToday}
          minutesFocusedToday={workspace.minutesFocusedToday}
          activeNotebookTitle={activeNotebook?.title ?? "Study"}
          onToggleSilentMode={handleToggleSilentMode}
          onSelectPreset={handleSelectPreset}
          onSessionComplete={handleSessionComplete}
        />
      </div>
    </div>
  );
}
