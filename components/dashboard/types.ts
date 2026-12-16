/**
 * @file components/dashboard/types.ts
 * @description Defines TypeScript interfaces and default state constants for the dashboard workspace.
 * @usedBy components/dashboard/DashboardWorkspace.tsx, components/dashboard/NotebooksPanel.tsx, components/dashboard/StudyRoomsPanel.tsx, components/dashboard/useWorkspaceStore.ts
 */
export interface DashboardUser {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  isGuest?: boolean;
}

export interface NotebookTask {
  id: string;
  text: string;
  done: boolean;
}

export interface Notebook {
  id: string;
  title: string;
  icon: "book" | "open-book" | "pen" | "notes";
  notes: string;
  tasks: NotebookTask[];
}

export interface WorkspaceState {
  notebooks: Notebook[];
  activeNotebookId: string;
  silentMode: boolean;
  focusMinutesPreset: number;
  sessionsToday: number;
  minutesFocusedToday: number;
}

export const DEFAULT_WORKSPACE_STATE: WorkspaceState = {
  notebooks: [
    {
      id: "philosophy-101",
      title: "Philosophy 101",
      icon: "book",
      notes:
        "Key tension in Plato's Republic Book IV: harmony between reason, spirit, and appetite.",
      tasks: [
        { id: "t-1", text: "Outline Book IV seminar questions", done: true },
        { id: "t-2", text: "Compare Aristotle's Ethics Ch. 2", done: false },
      ],
    },
    {
      id: "literature-review",
      title: "Literature Review",
      icon: "open-book",
      notes:
        "Group sources by methodology first, then contrast findings across longitudinal studies.",
      tasks: [
        { id: "t-3", text: "Annotate 3 primary journal articles", done: false },
      ],
    },
    {
      id: "creative-writing",
      title: "Creative Writing",
      icon: "pen",
      notes:
        "Opening scene draft: keep sensory details grounded in the late-afternoon library.",
      tasks: [
        { id: "t-4", text: "Draft 500-word opening vignette", done: false },
      ],
    },
    {
      id: "research-notes",
      title: "Research Notes",
      icon: "notes",
      notes:
        "Synthesizing spaced-repetition intervals with uninterrupted 45-minute deep study blocks.",
      tasks: [
        { id: "t-5", text: "Summarize methodology section", done: true },
        { id: "t-6", text: "Verify bibliography citations", done: false },
      ],
    },
  ],
  activeNotebookId: "research-notes",
  silentMode: true,
  focusMinutesPreset: 45,
  sessionsToday: 2,
  minutesFocusedToday: 90,
};
