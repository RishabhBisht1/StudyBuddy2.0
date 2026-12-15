# Codebase Organization & Documentation Rules

- **Mandatory File Headers:** Every newly created or heavily refactored `.ts`, `.tsx`, `.js`, or `.jsx` file MUST begin with a 3-line JSDoc header (`@file`, `@description`, `@usedBy`).
- **Keep `ARCHITECTURE.md` Synced:** Whenever you create, rename, move, or delete a file, you MUST update the file tree and descriptions in `ARCHITECTURE.md` in the same turn.
- **Feature-First Structure:** Place new components, hooks, and helper functions inside feature-specific folders (`src/features/<feature-name>/`) rather than dumping everything into global `components/` or `utils/` folders. Keep `src/app/` routes thin—only handle routing, layouts, and data fetching boundaries there.
- **No Orphaned Files:** If you replace an old component or utility with a new approach, delete the obsolete file instead of leaving dead code behind.