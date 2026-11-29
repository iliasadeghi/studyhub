# Graph Report - classroom  (2026-11-29)

## Corpus Check
- 165 files · ~68,109 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 5, .example 1)

## Summary
- 920 nodes · 4115 edges · 26 communities (20 shown, 6 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 32 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Shared UI and Settings Forms
- Services and Zustand Stores
- Admin Console Pages
- App Shell and Layout
- Dashboard and Notes Markdown
- Router and Auth Pages
- Class Detail Tabs
- Messaging and Teacher Booking
- Subject Illustrations
- Task Board Drag and Drop
- Core Schema Migration
- Calendar View
- Priority Badges and Tags
- Admin RPC Functions
- Day Panel and Class Cards
- School Settings and Audit Log
- Due-Date Grouping
- Admin Conversation RPCs
- Menu and Checkbox Primitives
- Auth User Lifecycle
- Conversation Creation RPC
- Vite Env Types

## God Nodes (most connected - your core abstractions)
1. `cn()` - 99 edges
2. `Button` - 92 edges
3. `useUIStore` - 64 edges
4. `EmptyState()` - 49 edges
5. `Input` - 48 edges
6. `Card()` - 47 edges
7. `useProfile()` - 44 edges
8. `useClassStore` - 38 edges
9. `useTeacherStore` - 38 edges
10. `subjectVars()` - 37 edges

## Surprising Connections (you probably didn't know these)
- `submit()` --calls--> `loadUserData()`  [EXTRACTED]
  src/features/classes/JoinClassForm.tsx → src/services/userData.ts
- `save()` --calls--> `toast()`  [EXTRACTED]
  src/features/settings/OfficeHoursSection.tsx → src/stores/uiStore.ts
- `save()` --calls--> `toast()`  [EXTRACTED]
  src/features/settings/ProfileSections.tsx → src/stores/uiStore.ts
- `rpc()` --calls--> `unwrap()`  [EXTRACTED]
  src/services/admin.ts → src/stores/sync.ts
- `hoursFor()` --indirect_call--> `officeHourFromRow()`  [INFERRED]
  src/services/userData.ts → src/services/rows.ts

## Import Cycles
- None detected.

## Communities (26 total, 6 thin omitted)

### Community 0 - "Shared UI and Settings Forms"
Cohesion: 0.06
Nodes (93): Props, State, ChoiceChips(), ChoiceChipsProps, LinkEditor(), add(), normalizeUrl(), SubtaskEditor() (+85 more)

### Community 1 - "Services and Zustand Stores"
Cohesion: 0.05
Nodes (100): AuthProvider(), subscribeToOwnProfile(), accessFor(), create(), Row, createNote(), Props, isSupabaseConfigured (+92 more)

### Community 2 - "Admin Console Pages"
Cohesion: 0.08
Nodes (65): Badge(), Avatar(), PageHeader(), Skeleton(), AdminArchivePage(), act(), Deleting, loadArchive() (+57 more)

### Community 3 - "App Shell and Layout"
Cohesion: 0.05
Nodes (57): ThemeSync(), AnnouncementBanner(), readDismissed(), TONES, Burst(), Celebration(), COLORS, Command (+49 more)

### Community 4 - "Dashboard and Notes Markdown"
Cohesion: 0.10
Nodes (38): Card(), CardHeader(), CardHeaderProps, CardProps, EmptyState(), ProgressRing(), ClassOverview(), Stat() (+30 more)

### Community 5 - "Router and Auth Pages"
Cohesion: 0.07
Nodes (40): admin(), AdminArchivePage, AdminAuditPage, AdminClassesPage, AdminModerationPage, AdminOverviewPage, AdminSchoolPage, AdminUsersPage (+32 more)

### Community 6 - "Class Detail Tabs"
Cohesion: 0.09
Nodes (33): TabItem, Tabs(), TabsProps, ClassDetailPage(), Tab, ClassNotesList(), ClassRoster(), ClassGroup() (+25 more)

### Community 7 - "Messaging and Teacher Booking"
Cohesion: 0.10
Nodes (28): MessagesPage, PeoplePage, ConversationList(), item(), MessagesPage(), ThreadPanel(), BookingForm(), BookingModal() (+20 more)

### Community 8 - "Subject Illustrations"
Cohesion: 0.11
Nodes (32): ArtProps, CodeArt(), EnglishArt(), Halo(), HistoryArt(), LanguagesArt(), MathArt(), ScienceArt() (+24 more)

### Community 9 - "Task Board Drag and Drop"
Cohesion: 0.10
Nodes (26): Props, Props, BoardView(), DOT, Props, Draggable(), Droppable(), Id (+18 more)

### Community 10 - "Core Schema Migration"
Cohesion: 0.12
Nodes (36): bookings_student_idx, bookings_teacher_idx, class_members_student_idx, classes_teacher_idx, conversations_teacher_idx, events_owner_idx, messages_conversation_idx, notes_class_idx (+28 more)

### Community 11 - "Calendar View"
Cohesion: 0.17
Nodes (22): CalendarChip(), ChipContent(), chipStyle(), CalendarPage(), findItem(), onDragEnd(), Mode, DayCell() (+14 more)

### Community 12 - "Priority Badges and Tags"
Cohesion: 0.13
Nodes (24): BadgeProps, SubjectTag(), Tone, tones, Tooltip(), FocusNowCard(), onDragEnd(), PriorityBadge() (+16 more)

### Community 13 - "Admin RPC Functions"
Cohesion: 0.16
Nodes (18): public.admin_archive_class(), public.admin_archive_user(), public.admin_class(), public.admin_delete_class(), public.admin_delete_user(), public.admin_list_classes(), public.admin_list_users(), public.admin_reassign_class() (+10 more)

### Community 14 - "Day Panel and Class Cards"
Cohesion: 0.20
Nodes (16): TaskCheckbox(), DayPanel(), BOOKING_PREFIX, isBookingEvent(), artBackground(), SubjectArt(), ClassCard(), MiniTaskRow() (+8 more)

### Community 15 - "School Settings and Audit Log"
Cohesion: 0.22
Nodes (9): audit_log_created_idx, public.admin_update_settings(), public.assert_admin(), public.audit_log, public.feature(), public.get_public_settings(), public.handle_new_user(), public.log_admin() (+1 more)

### Community 16 - "Due-Date Grouping"
Cohesion: 0.29
Nodes (7): Group(), DUE_GROUP_LABELS, DUE_GROUP_ORDER, DueGroup, dueGroupFor(), groupTasksByDue(), WEEKDAY_SHORT

### Community 17 - "Admin Conversation RPCs"
Cohesion: 0.24
Nodes (4): public.admin_list_conversations(), public.admin_user_detail(), public.admin_view_conversation(), public.mark_conversation_read()

### Community 18 - "Menu and Checkbox Primitives"
Cohesion: 0.25
Nodes (4): Menu(), MenuItem, MenuProps, TaskCheckboxProps

### Community 19 - "Auth User Lifecycle"
Cohesion: 0.40
Nodes (4): on_auth_user_created, public.delete_my_account(), public.handle_new_user(), public.delete_my_account()

## Knowledge Gaps
- **6 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `cn()` connect `Calendar View` to `Shared UI and Settings Forms`, `Services and Zustand Stores`, `Admin Console Pages`, `App Shell and Layout`, `Dashboard and Notes Markdown`, `Router and Auth Pages`, `Class Detail Tabs`, `Messaging and Teacher Booking`, `Subject Illustrations`, `Task Board Drag and Drop`, `Priority Badges and Tags`, `Day Panel and Class Cards`, `Due-Date Grouping`, `Menu and Checkbox Primitives`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._
- **Should `Shared UI and Settings Forms` be split into smaller, more focused modules?**
  _Cohesion score 0.05695830886670581 - nodes in this community are weakly interconnected._
- **Why does `Button` connect `Shared UI and Settings Forms` to `Services and Zustand Stores`, `Admin Console Pages`, `App Shell and Layout`, `Dashboard and Notes Markdown`, `Router and Auth Pages`, `Class Detail Tabs`, `Messaging and Teacher Booking`, `Task Board Drag and Drop`, `Calendar View`, `Day Panel and Class Cards`?**
  _High betweenness centrality (0.057) - this node is a cross-community bridge._
- **Should `Services and Zustand Stores` be split into smaller, more focused modules?**
  _Cohesion score 0.0501453488372093 - nodes in this community are weakly interconnected._
- **Why does `useUIStore` connect `Shared UI and Settings Forms` to `Services and Zustand Stores`, `App Shell and Layout`, `Dashboard and Notes Markdown`, `Router and Auth Pages`, `Class Detail Tabs`, `Messaging and Teacher Booking`, `Task Board Drag and Drop`, `Calendar View`, `Priority Badges and Tags`, `Day Panel and Class Cards`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `Admin Console Pages` be split into smaller, more focused modules?**
  _Cohesion score 0.07698476343223737 - nodes in this community are weakly interconnected._
- **Should `App Shell and Layout` be split into smaller, more focused modules?**
  _Cohesion score 0.0519219736087206 - nodes in this community are weakly interconnected._