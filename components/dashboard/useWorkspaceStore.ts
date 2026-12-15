/**
 * @file components/dashboard/useWorkspaceStore.ts
 * @description Provides a localStorage-backed store hook using useSyncExternalStore for per-user dashboard persistence.
 * @usedBy components/dashboard/DashboardWorkspace.tsx
 */
"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_WORKSPACE_STATE, type WorkspaceState } from "./types";

const listeners = new Set<() => void>();
const snapshotCache = new Map<string, { raw: string | null; value: WorkspaceState }>();

function emitStoreChange() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const handleStorage = () => callback();
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", handleStorage);
  };
}

function parseWorkspace(raw: string | null): WorkspaceState {
  if (!raw) {
    return DEFAULT_WORKSPACE_STATE;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    const notebooks =
      Array.isArray(parsed.notebooks) && parsed.notebooks.length > 0
        ? parsed.notebooks
        : DEFAULT_WORKSPACE_STATE.notebooks;

    const activeNotebookId = notebooks.some(
      (n) => n.id === parsed.activeNotebookId
    )
      ? (parsed.activeNotebookId as string)
      : notebooks[0].id;

    return {
      notebooks,
      activeNotebookId,
      silentMode:
        typeof parsed.silentMode === "boolean"
          ? parsed.silentMode
          : DEFAULT_WORKSPACE_STATE.silentMode,
      focusMinutesPreset:
        typeof parsed.focusMinutesPreset === "number" &&
        parsed.focusMinutesPreset > 0
          ? parsed.focusMinutesPreset
          : DEFAULT_WORKSPACE_STATE.focusMinutesPreset,
      sessionsToday:
        typeof parsed.sessionsToday === "number"
          ? parsed.sessionsToday
          : DEFAULT_WORKSPACE_STATE.sessionsToday,
      minutesFocusedToday:
        typeof parsed.minutesFocusedToday === "number"
          ? parsed.minutesFocusedToday
          : DEFAULT_WORKSPACE_STATE.minutesFocusedToday,
    };
  } catch {
    return DEFAULT_WORKSPACE_STATE;
  }
}

function readSnapshot(storageKey: string): WorkspaceState {
  if (typeof window === "undefined") {
    return DEFAULT_WORKSPACE_STATE;
  }

  const raw = window.localStorage.getItem(storageKey);
  const cached = snapshotCache.get(storageKey);
  if (cached && cached.raw === raw) {
    return cached.value;
  }

  const value = parseWorkspace(raw);
  snapshotCache.set(storageKey, { raw, value });
  return value;
}

function getServerSnapshot(): WorkspaceState {
  return DEFAULT_WORKSPACE_STATE;
}

export function useWorkspaceStore(userKey: string) {
  const storageKey = `studybuddy:workspace:v1:${userKey}`;

  const state = useSyncExternalStore(
    subscribe,
    () => readSnapshot(storageKey),
    getServerSnapshot
  );

  const updateState = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState) => {
      const current = readSnapshot(storageKey);
      const next = updater(current);
      const raw = JSON.stringify(next);
      snapshotCache.set(storageKey, { raw, value: next });
      if (typeof window !== "undefined") {
        window.localStorage.setItem(storageKey, raw);
      }
      emitStoreChange();
    },
    [storageKey]
  );

  return [state, updateState] as const;
}
