---
type: "query"
date: "2026-11-29T18:29:17.652825+00:00"
question: "Why does useUIStore connect 11 communities?"
contributor: "graphify"
outcome: "useful"
source_nodes: ["useUIStore", "toast()", "pushToast", "openTaskForm"]
---

# Q: Why does useUIStore connect 11 communities?

## Answer

Traced via graphify explain useUIStore (src/stores/uiStore.ts L44), degree 64, almost all inbound imports from about 38 files across settings, calendar, dashboard, tasks, classes, notes, teachers booking, layouts and global UI. It is one Zustand store holding unrelated app-wide UI state: toasts (pushToast, used in 16 selectors), the global task form (openTaskForm, 11), command palette, shortcuts modal, sidebar toggle and the celebration burst. It bridges communities because every feature needs toasts or the shared task modal, not because of shared domain logic. Graphify clusters it into Shared UI and Settings Forms, its heaviest consumer, so that label is misleading. The non-hook toast() helper (L75) is a separate node, used by 11 more files including services/messages.ts, services/roster.ts, stores/sync.ts and stores/schoolStore.ts, so the data layer also depends on the UI store. Bypass: 5 files use window.confirm instead of an in-app dialog (DayPanel, ClassDetailPage, ClassRoster, NoteReader, ClassManager).

## Outcome

- Signal: useful

## Source Nodes

- useUIStore
- toast()
- pushToast
- openTaskForm