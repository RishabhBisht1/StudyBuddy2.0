/**
 * @file components/dashboard/NotebooksPanel.tsx
 * @description Renders the interactive notebook switcher, notes editor, and per-notebook task checklist.
 * @usedBy components/dashboard/DashboardWorkspace.tsx
 */
"use client";

import { useState } from "react";
import type { Notebook } from "./types";

interface NotebooksPanelProps {
  notebooks: Notebook[];
  activeNotebookId: string;
  onSelectNotebook: (id: string) => void;
  onCreateNotebook: (title: string) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onToggleTask: (notebookId: string, taskId: string) => void;
  onAddTask: (notebookId: string, text: string) => void;
}

function NotebookIcon({ icon }: { icon: Notebook["icon"] }) {
  switch (icon) {
    case "book":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4 shrink-0"
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />
        </svg>
      );
    case "open-book":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4 shrink-0"
        >
          <path d="M12 7v14" />
          <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
        </svg>
      );
    case "pen":
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4 shrink-0"
        >
          <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
        </svg>
      );
    default:
      return (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4 shrink-0"
        >
          <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
          <path d="M14 2v4a2 2 0 0 0 2 2h4" />
          <path d="M10 9H8" />
          <path d="M16 13H8" />
          <path d="M16 17H8" />
        </svg>
      );
  }
}

export default function NotebooksPanel({
  notebooks,
  activeNotebookId,
  onSelectNotebook,
  onCreateNotebook,
  onUpdateNotes,
  onToggleTask,
  onAddTask,
}: NotebooksPanelProps) {
  const [isAddingNotebook, setIsAddingNotebook] = useState(false);
  const [newNotebookTitle, setNewNotebookTitle] = useState("");
  const [newTaskText, setNewTaskText] = useState("");

  const activeNotebook =
    notebooks.find((n) => n.id === activeNotebookId) ?? notebooks[0];

  function handleCreateSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = newNotebookTitle.trim();
    if (!trimmed) return;
    onCreateNotebook(trimmed);
    setNewNotebookTitle("");
    setIsAddingNotebook(false);
  }

  function handleAddTaskSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed || !activeNotebook) return;
    onAddTask(activeNotebook.id, trimmed);
    setNewTaskText("");
  }

  return (
    <section className="flex flex-col gap-5 lg:border-r lg:border-[#E5E0D8] lg:pr-7">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl font-normal tracking-tight text-[#1C1B18]">
          my notebooks
        </h2>
        <button
          type="button"
          onClick={() => setIsAddingNotebook((prev) => !prev)}
          className="cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium text-[#53524f] transition-colors hover:bg-[#EFECE6] hover:text-[#1C1B18]"
        >
          {isAddingNotebook ? "Cancel" : "+ New"}
        </button>
      </div>

      {isAddingNotebook && (
        <form onSubmit={handleCreateSubmit} className="flex gap-2">
          <input
            type="text"
            placeholder="Notebook title..."
            value={newNotebookTitle}
            onChange={(e) => setNewNotebookTitle(e.target.value)}
            autoFocus
            className="min-w-0 flex-1 rounded-xl border border-[#E5E0D8] bg-white px-3 py-2 text-sm text-[#1C1B18] placeholder:text-[#9A968E] focus:border-[#1B4332] focus:outline-none"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-xl bg-[#1B4332] px-3.5 py-2 text-xs font-semibold text-[#FAF9F5] transition-colors hover:bg-[#143326]"
          >
            Add
          </button>
        </form>
      )}

      <ul className="space-y-1.5">
        {notebooks.map((notebook) => {
          const isActive = notebook.id === activeNotebook?.id;
          return (
            <li key={notebook.id}>
              <button
                type="button"
                onClick={() => onSelectNotebook(notebook.id)}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors ${
                  isActive
                    ? "border border-[#E5E0D8] bg-white shadow-2xs"
                    : "border border-transparent hover:bg-[#EFECE6]/70"
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5 text-sm font-medium text-[#1C1B18]">
                  <span className="text-[#53524f]">
                    <NotebookIcon icon={notebook.icon} />
                  </span>
                  <span className="truncate">{notebook.title}</span>
                </span>
                {isActive && (
                  <span className="shrink-0 rounded-md bg-[#C85A2B] px-2 py-0.5 text-[11px] font-medium text-[#FAF9F5]">
                    active study
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {activeNotebook && (
        <div className="mt-1 rounded-2xl border border-[#E5E0D8] bg-white/80 p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-[#6B6963] uppercase">
              Scratchpad · {activeNotebook.title}
            </span>
            <span className="text-[11px] text-[#8A867D]">Saved locally</span>
          </div>

          <textarea
            rows={3}
            value={activeNotebook.notes}
            onChange={(e) => onUpdateNotes(activeNotebook.id, e.target.value)}
            placeholder="Jot down key concepts, citations, or questions..."
            className="w-full resize-none rounded-xl border border-[#E5E0D8] bg-[#FAF9F5] px-3 py-2.5 text-sm leading-relaxed text-[#1C1B18] placeholder:text-[#9A968E] focus:border-[#1B4332] focus:outline-none"
          />

          <div className="mt-3 border-t border-[#E5E0D8]/80 pt-3">
            <p className="mb-2 text-xs font-semibold tracking-wide text-[#6B6963] uppercase">
              Study checklist
            </p>
            <ul className="space-y-1.5">
              {activeNotebook.tasks.map((task) => (
                <li key={task.id}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-1.5 py-1 text-sm hover:bg-[#EFECE6]/60">
                    <input
                      type="checkbox"
                      checked={task.done}
                      onChange={() => onToggleTask(activeNotebook.id, task.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#1B4332]"
                    />
                    <span
                      className={
                        task.done
                          ? "text-[#8A867D] line-through"
                          : "text-[#1C1B18]"
                      }
                    >
                      {task.text}
                    </span>
                  </label>
                </li>
              ))}
            </ul>

            <form onSubmit={handleAddTaskSubmit} className="mt-2.5 flex gap-2">
              <input
                type="text"
                placeholder="Add a study task..."
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-[#E5E0D8] bg-[#FAF9F5] px-3 py-1.5 text-xs text-[#1C1B18] placeholder:text-[#9A968E] focus:border-[#1B4332] focus:outline-none"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-lg border border-[#E5E0D8] bg-[#EFECE6] px-2.5 py-1.5 text-xs font-medium text-[#1C1B18] transition-colors hover:bg-[#E5E0D8]"
              >
                Add
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
