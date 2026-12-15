/**
 * @file components/dashboard/SilentFocusPanel.tsx
 * @description Renders the countdown focus timer, preset duration selector, silent mode toggle, and daily focus totals.
 * @usedBy components/dashboard/DashboardWorkspace.tsx
 */
"use client";

import { useEffect, useState } from "react";

interface SilentFocusPanelProps {
  silentMode: boolean;
  focusMinutesPreset: number;
  sessionsToday: number;
  minutesFocusedToday: number;
  activeNotebookTitle: string;
  onToggleSilentMode: () => void;
  onSelectPreset: (minutes: number) => void;
  onSessionComplete: (minutes: number) => void;
}

const PRESETS = [25, 45, 60];

function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, "0")).join(":");
}

export default function SilentFocusPanel({
  silentMode,
  focusMinutesPreset,
  sessionsToday,
  minutesFocusedToday,
  activeNotebookTitle,
  onToggleSilentMode,
  onSelectPreset,
  onSessionComplete,
}: SilentFocusPanelProps) {
  const [secondsLeft, setSecondsLeft] = useState(focusMinutesPreset * 60);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    if (!isRunning) return;

    const timerId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timerId);
          setIsRunning(false);
          onSessionComplete(focusMinutesPreset);
          return focusMinutesPreset * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [isRunning, focusMinutesPreset, onSessionComplete]);

  function handlePresetClick(minutes: number) {
    setIsRunning(false);
    setSecondsLeft(minutes * 60);
    onSelectPreset(minutes);
  }

  function handlePrimaryAction() {
    if (!isRunning && !silentMode) {
      onToggleSilentMode();
    }
    setIsRunning((prev) => !prev);
  }

  function handleReset() {
    setIsRunning(false);
    setSecondsLeft(focusMinutesPreset * 60);
  }

  const totalPresetSeconds = focusMinutesPreset * 60;
  const progressPercent =
    totalPresetSeconds > 0
      ? Math.round(
          ((totalPresetSeconds - secondsLeft) / totalPresetSeconds) * 100
        )
      : 0;

  return (
    <section className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl font-normal tracking-tight text-[#1C1B18]">
          silent mode
        </h2>
        <span className="text-xs font-medium text-[#6B6963]">
          {activeNotebookTitle}
        </span>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-2xl border border-[#E5E0D8] bg-white px-4 py-3.5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFECE6] text-[#53524f]">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-4 w-4"
            >
              <path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" />
              <path d="M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
              <path d="m2 2 20 20" />
            </svg>
          </span>
          <div>
            <p className="text-sm font-semibold text-[#1C1B18]">Silent Mode</p>
            <p className="text-xs text-[#53524f]">
              Mute notifications &amp; auto-respond to buddies
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={silentMode}
          aria-label="Toggle silent mode"
          onClick={onToggleSilentMode}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
            silentMode ? "bg-[#1B4332]" : "bg-[#D5CFC4]"
          }`}
        >
          <span
            className={`inline-block h-4.5 w-4.5 transform rounded-full bg-[#FAF9F5] shadow-xs transition-transform ${
              silentMode ? "translate-x-5.5" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      <div className="flex flex-col items-center rounded-2xl border border-[#E5E0D8] bg-white px-6 py-7 text-center">
        <div className="mb-4 flex items-center gap-1.5 rounded-xl bg-[#EFECE6] p-1">
          {PRESETS.map((minutes) => {
            const selected = minutes === focusMinutesPreset;
            return (
              <button
                key={minutes}
                type="button"
                onClick={() => handlePresetClick(minutes)}
                className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                  selected
                    ? "bg-white text-[#1C1B18] shadow-2xs"
                    : "text-[#53524f] hover:text-[#1C1B18]"
                }`}
              >
                {minutes}m
              </button>
            );
          })}
        </div>

        <p className="font-mono text-4xl font-medium tracking-tight text-[#1C1B18] tabular-nums sm:text-5xl">
          {formatDuration(secondsLeft)}
        </p>

        <p className="mt-2 text-xs text-[#53524f]">
          {isRunning
            ? silentMode
              ? "Silent focus session active"
              : "Focus session active"
            : silentMode
              ? "Silent mode armed · ready to begin"
              : "Focus timer ready"}
        </p>

        <div className="mt-4 h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-[#EFECE6]">
          <div
            className="h-full rounded-full bg-[#1B4332] transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="mt-6 flex items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrimaryAction}
            className="cursor-pointer rounded-xl bg-[#1B4332] px-5 py-2.5 text-sm font-semibold text-[#FAF9F5] transition-colors hover:bg-[#143326]"
          >
            {isRunning ? "Pause Deep Focus" : "Enter Deep Focus"}
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="cursor-pointer rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-3.5 py-2.5 text-xs font-medium text-[#53524f] transition-colors hover:bg-[#EFECE6] hover:text-[#1C1B18]"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-[#E5E0D8] bg-[#FAF9F5] p-3.5">
          <p className="text-[11px] font-semibold tracking-wide text-[#6B6963] uppercase">
            Today&apos;s blocks
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#1C1B18]">
            {sessionsToday}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E5E0D8] bg-[#FAF9F5] p-3.5">
          <p className="text-[11px] font-semibold tracking-wide text-[#6B6963] uppercase">
            Minutes focused
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-[#1B4332]">
            {minutesFocusedToday}m
          </p>
        </div>
      </div>
    </section>
  );
}
