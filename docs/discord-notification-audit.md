# Khaos Group Website Notification Architecture Audit

Audit for Phase 2 of the Discord integration. This is an audit and architecture design only. No website file and no Discord file was changed.

Repository: `francis-nyoro-career` (workspace `/home/frankie/Documents/francis-nyoro-career`). Audit date: 2026-12-27.

Evidence was taken from the current source tree, the generated `dist/` artifacts from the last local build (2026-12-27T08:51Z), `.github/workflows/deploy.yml`, and the Discord configuration under `discord/`. The companion design is in [`discord-notification-integration-design.md`](./discord-notification-integration-design.md).

---

## 1. Website notification architecture

### 1.1 Site and build shape

- Astro 5.18.2 with React 19 islands, MDX, Tailwind and the sitemap integration (`package.json`, `astro.config.mjs`). `astro.config.mjs` sets no `output` option and no adapter, so the site builds as static files.
- `npm run build` is `astro check && astro build`. Pages and JSON endpoints are emitted into `dist/`.
- Deployment is GitHub Pages via `.github/workflows/deploy.yml`. Triggers: push to `main`, a daily schedule at `23 5 * * *` UTC, and `workflow_dispatch`. Steps: `npm ci`, `npm run data:mit`, `npm run data:calendar`, `npm run build`, then upload and deploy `dist/`.
- There is no server runtime, no database, no API server, no service worker and no background worker. All persistence outside Git is browser `localStorage`.
- There is currently no website-to-Discord code. No file under `src/` imports `discord/`, and no Discord secret appears in website code or workflow files.

### 1.2 Verified claim: generate at build time, deliver in the browser

The claim in `discord/README.md` is correct and slightly incomplete:

1. **Build time**: `src/pages/notifications.json.ts` calls `getNotifications()` and emits `/notifications.json`. `src/pages/academic-tasks.json.ts` emits `/academic-tasks.json`. `src/pages/activity-events.json.ts` emits `/activity-events.json`. The generators call `Date.now()` during the build and compute rolling windows from that instant.
2. **Browser time**: `src/components/NotificationBell.astro` fetches `/notifications.json` and `/academic-tasks.json`, reads browser `localStorage`, computes which reminders are due, and uses the browser `Notification` API only while a tab is open. `src/components/ActivityPanel.astro` fetches `/activity-events.json` and merges browser-local events. `src/components/AcademicCommandCentre.tsx` computes task notifications locally.
3. **What "page-specific notification data" means**: the bell is rendered from `BaseLayout.astro` on every page, but it fetches the single site-wide `/notifications.json` plus `/academic-tasks.json`. There is no per-page notification payload. Page-specific data comes from browser-local stores (`fn-academic-workspace-v1`, `fn-extracurricular-events-v1`, `fn-calendar-imports-v1`, `fn-timetable-v1`). The bell and activity panel are the only notification consumers.

Last local build artifacts (services `getNotifications`, `getAcademicData`, `academicEventsFromSources`):

| Artifact | Size | `generatedAt` | Items |
| --- | ---: | --- | ---: |
| `dist/notifications.json` | 631,524 bytes | 2026-12-27T08:51:19.112Z | 1,786 reminders |
| `dist/academic-tasks.json` | 818,684 bytes | 2026-12-27T08:51:16.239Z | 720 tasks |
| `dist/activity-events.json` | 1,180,428 bytes | 2026-12-27T08:51:16.427Z | 1,859 events |

`notifications.json` kind counts: `study` 1,095, `class` 363, `quant` 78, `security` 78, `due` 70, `deadline` 62, `review` 24, `exam` 16.
`academic-tasks.json` kind counts: `lecture` 306, `research` 180, `pset` 96, `recitation` 48, `exercise` 38, `review` 30, `exam` 22.
`activity-events.json` category counts: `coursework` 959, `lecture` 388, `research` 210, `examination` 184, `other` 118.

### 1.3 Notification-generation modules

| File | Responsibility |
| --- | --- |
| `src/lib/notifications.ts` | Build-time generator for `/notifications.json`. `getNotifications()` reads `content/classes/*.yaml` for the current term (`getSemester().term`) and every `.ics` from `content/calendar/`. Window: `now - 1 day` to `now + 90 days`. Emits `ReminderItem` values. Also exports `timeHint()` and the `NotificationKind` union. |
| `src/pages/notifications.json.ts` | Astro static endpoint. Returns `getNotifications()` as JSON with `Content-Type: application/json; charset=utf-8`. |
| `src/lib/tasks.ts` | Unified academic task, assessment and accountability engine. Pure functions: `tasksFromClasses()`, `tasksFromResearch()`, state transitions, rubric assessment (`assessText`, `submitTask`), statistics, and `taskNotifications()`. Defines `AcademicTask`, `TaskEngineState`, `TaskNotification`, localStorage keys and the `tasks-changed` event. |
| `src/lib/academic-data.ts` | Build-time aggregation shared by the research pages, `/academic-tasks.json` and the command centre. Fixed research window 2026-11-01 to 2027-07-01. Combines `researchFromSources()` with tasks from class YAML and research records. Caches the result in a module variable. |
| `src/pages/academic-tasks.json.ts` | Astro static endpoint returning `{ generatedAt, term, tasks }` from `getAcademicData()`. |
| `src/lib/research.ts` | Parses research records from the generated study-plan calendar events that carry `X-STUDY-KIND` (`quant-research`, `security-research`, `research-review`) or matching summaries. Stable `id = researchIdFromUid(uid)` and URL `/research/programme/<id>`. |
| `src/lib/activities.ts` | Shared academic + extracurricular event model. ICS-to-`ActivityEvent` mapping, manual event validation/creation, `.ics` invite parsing with duplicate detection, browser storage, activity selection (`pickActivities`), countdown formatting, and 7-interval reminder logic (`REMINDER_HOURS = [72, 36, 24, 12, 6, 3, 1]`, `reminderTriggers`, `applicableReminders`, `dueReminders`, `nextReminder`, `reminderKey`). |
| `src/pages/activity-events.json.ts` | Astro static endpoint returning `{ generatedAt, events }` for academic calendar events from `getCalendarSources()` over `now - 180 days` to `now + 900 days`. All-day events are skipped. |
| `src/lib/calendar.ts` | Reads `content/calendar.yaml` feeds and every `.ics` file in `content/calendar/` into `CalendarSource[]` (id, label, raw iCalendar). The single calendar source loader for the whole site. |
| `src/lib/classes.ts` | Build-time parser and module cache for `content/classes/*.yaml`. Exposes `getClasses()`, `getClass()`, `getClassSlugs()`, and the `ClassData`/`ClassEntry` shapes. |
| `src/lib/ics.ts` | Shared RFC 5545 iCalendar parser (`parseIcs`) with RRULE expansion. Used by notifications, tasks, activity events, research records, the calendar island and the study-plan generator. Exports `IcsEvent` and `ParsedCalendar`. |
| `src/lib/site.ts` | Zod-validated loaders for `content/site.yaml`, `links.yaml`, `now.yaml`, `semester.yaml`, `journey.yaml`, `khaos.yaml` and `content/log/study-log.json`. Provides `getSemester()`, which filters the current-term classes used by notifications and tasks. |
| `src/lib/workspace.ts` | Browser-local academic workspace model: documents, activity status, learning outcomes, knowledge gaps, reflections, featured documents, portfolio frontmatter and `STORAGE_KEY = 'fn-academic-workspace-v1'`. Saves with a `workspace-changed` event. |
| `src/lib/github.ts` | GitHub REST helper used by publishing actions (`getViewer`, `listRepos`, `createRepo`, `getFile`, `saveFile`, `deleteFile`, `recentCommits`). Safe optimistic-concurrency checks with SHA. |
| `src/components/NotificationBell.astro` | Client-side consumer and delivery engine for the header bell. |
| `src/components/ActivityPanel.astro` | Global NOW / UP NEXT / COMING UP floating panel rendered from `BaseLayout.astro`. |
| `src/components/ExtracurricularEvents.tsx` + `src/styles/extracurricular.css` | Manual extracurricular event form, `.ics` import preview/confirm, duplicate warnings, edit and delete. Mounted on `/curriculum#extracurricular`. |
| `src/components/AcademicCommandCentre.tsx` | Task dashboard and interaction surface: start, submit rule-check evidence, exempt/reschedule, filters, statistics, task notifications list. Mounted on `/command-centre`. |
| `src/components/CourseWorkspace.tsx` | Per-class workspace island on `/classes/[slug]`: activity status, documents, versions, outcomes/gaps/reflections, GitHub publish/unpublish. |
| `src/components/ResearchWorkspace.tsx` | Research record workspace on `/research/programme/[id]`: creates a workspace document, saves drafts, submits rule-check attempts, can publish. |
| `src/components/AcademicCalendar.tsx` | Calendar island on `/curriculum`: parses embedded calendar sources and browser-imported `.ics` files. |
| `src/components/TodayPlan.tsx` | Today/Tomorrow card on `/curriculum`, computed in the browser from `initialSources` (the same `.ics` sources) with a 30 s clock. |
| `src/components/SemesterTimetable.tsx` | Semester timetable editor; local edits stored in `fn-timetable-v1`; emits a YAML snippet to copy into `content/semester.yaml`. |
| `src/components/GitHubActivity.astro` | Displays public GitHub events/repos from the GitHub API with a 30-minute `localStorage` cache. It is a display widget and an external data source, not an internal activity source. |

### 1.4 Notification data structures and schemas

**`ReminderItem` / `NotificationsData`** (`src/lib/notifications.ts`)

- `ReminderItem`: `id`, `kind` (`class|due|exam|deadline|study|quant|security|review`), `title`, `course: string|null`, `start` (`YYYY-MM-DDTHH:mm` local-style string or full ISO instant), optional `end` ISO, `allDay`, optional `location`, optional `objective`, `url` (path without base).
- `NotificationsData`: `generatedAt`, `items[]`.
- Construction:
  - YAML class entries: only entries whose label/title contains `due` or whose `kind === 'exam'`. Default times `23:59` for due and `09:00` for exam unless `timeHint()` finds an explicit time. ID `y-<djb2 hash of slug|date|text>`.
  - Calendar events: every timed or all-day event in the rolling window. Category decided by `kindOf()`: `Quant Research` → `quant`, `Security Research` → `security`, `Weekly Research Review` → `review`, summaries containing ` — ` → `study`, registrar/no course → `deadline`, `due` → `due`, exam words → `exam`, lecture/recitation words → `class`, else `deadline`. ID `c-<djb2 hash of source.id|uid|start|summary>`. Duplicate suppression: an all-day calendar `due` is skipped when a class YAML due exists for the same course code and date.
  - Research kinds get the first `Objective:` line (max 180 chars) as `objective` and URL `/research/programme/<researchIdFromUid(uid)>`. Course items link to `/classes/<slug>#academic-workspace`; other calendar items link to `/curriculum#calendar`.

**`AcademicTask` / `TaskNotification`** (`src/lib/tasks.ts`)

- `AcademicTask`: `id`, `title`, `course`, `courseSlug`, `kind` (`lecture|recitation|exercise|pset|project|research|review|exam|other`), `description`, `scheduledDate`, `start`, `end`, `deadline`, `durationMin`, `objectives[]`, `prerequisites`, `deliverables`, `completionCriteria`, `rubricId`, `workspaceUrl`, `resources[]`, `priority` (`normal|high`), `source` (`class-yaml|research-programme`), `sourceId`.
- `TaskNotification`: `id`, `taskId`, `kind` (`available|due-soon|overdue|revision|awaiting-review`), `title`, `message`, `course`, `whenIso`, `url`, `priority`.
- Task IDs: `class:<slug>:w<week>:<entryIndex>:<kind>` with a separate `:finger-exercise` task for lectures with a finger exercise; `research:<uid>` for programme records.
- Notification IDs: `task-revision:<taskId>:<submissionId|today>`, `task-review:<taskId>:<submissionId|today>`, `task-overdue:<taskId>:<today>`, `task-due:<taskId>:<today>`, `task-available:<taskId>:<today>`. Daily IDs deliberately repeat each day for persistent overdue/due-soon items. `revision` and `awaiting-review` change when a new submission exists.
- Task state (`TaskEngineState`, localStorage `fn-academic-tasks-v1`): statuses map, submission attempts with assessment reports, append-only log entries, exemptions with optional `newDeadline`. Statuses: `upcoming`, `available`, `in-progress`, `submitted`, `under-assessment`, `revision-required`, `awaiting-review`, `completed`, `overdue`, `excused`, `cancelled`. `overdue` is derived; `cancelled` exists in the model but no current UI sets it.
- Assessment is a deterministic text rule check (`assessText`) only. It does not execute code, does not use AI and is not human review. The report carries limitations and `verificationMethod: 'automated-rule-check'`.

**`ActivityEvent` and activity reminders** (`src/lib/activities.ts`)

- `ActivityEvent`: `id`, `uid`, `title`, `category` (15 labels, e.g. `lecture`, `coursework`, `research`, `cybersecurity`, `hackathon`), `start`/`end` ISO UTC, `allDay`, optional `organizer`, `course`, `description`, `location`, `meetingUrl`, `registrationUrl`, `websiteUrl`, `notes`, `source` (`academic|manual|ics`), `sourceId`, `createdAt` ms, `status` (`confirmed|cancelled`), optional `recurrence`.
- `ReminderInstance`: `event`, `hours`, `triggerMs`. `reminderKey(eventId, hours)` returns `<eventId>|<hours>h`; the bell appends `|<event.start>` for its storage key so editing the start time resets sent state.
- `parseInvite()`: max 512 KB, max 25 events, rejects non-VCALENDAR, skips cancelled VEVENTs with a warning, expands RRULE within `now - 10 years` to `now + 2 years`, strips HTML, requires http(s) URLs, ignores all-day events.
- `pickActivities()` selects active and future events by actual start/end; overlaps are preserved in `now[]`.

**Other relevant shapes**

- `ClassData` / `ClassEntry` (`src/lib/classes.ts`): slug, code, title, term, school, units, weeks with dated entries (`kind`, `title`, `label`, `date`, `readings`, `coverage`, `links`, `note`).
- `ResearchRecord` (`src/lib/research.ts`): uid, id, title, question, discipline (`quant|security|review`), project, step, date, start/end, objectives, resources, deliverables, criteria, URL.
- `WorkspaceState` (`src/lib/workspace.ts`): documents (with versions, visibility, sync state, GitHub path/SHA), activityStatus, outcomes, gaps, reflections, featuredDocIds, git settings (owner, repo, branch, basePath, and a browser-held token).
- `IcsEvent` (`src/lib/ics.ts`): parsed calendar event including UID, start/end ISO, all-day flag, summary, description, location, recurrence expansion and `xProps` (used for `X-STUDY-KIND`, `X-RESEARCH-STEP`, `X-RESEARCH-PROJECT`).

### 1.5 Notification-consuming components and exact behaviour

**`src/components/NotificationBell.astro`** (rendered from `src/layouts/BaseLayout.astro` on every page)

- Fetches `/notifications.json` and `/academic-tasks.json` on load. No service worker.
- Reads three local sources:
  - `items` from `/notifications.json`.
  - `taskNotifications(taskList, loadTaskState(), now)` for tasks.
  - `loadCustomEvents()` for extracurricular events, excluding `source === 'academic'` and cancelled events.
- Local storage keys: `fn-notif-read-v1`, `fn-notif-sent-v1`, `fn-ext-rem-read-v1`, `fn-ext-rem-sent-v1`, `fn-notif-alerts-v1`.
- First section "Next 24 hours": calendar/class items where `now >= start - 24h` and `now <= end` (uses `end` if present, else `start`). "Coming up this week": items starting after 24 h and within 7 days, capped at 8. Task notifications appear in their own section when present. Extracurricular reminders appear when a trigger is due or the next trigger is within 72 h.
- Extracurricular trigger window in the bell: `reminderTriggers(ev)` filtered to triggers after `ev.createdAt`; a due trigger is one with `triggerMs <= now` and `now - triggerMs <= 24h`. This is wider than the library's 15-minute `dueReminders` grace, because the bell wants a persistent "Reminder · N h" entry in the panel. Browser alerts fire once per key through `fn-ext-rem-sent-v1`.
- Browser alerts: require `Notification.permission === 'granted'` and `fn-notif-alerts-v1 === '1'` (set only when the user clicks "Turn on browser alerts"). Uses `new Notification(...)` with `tag` set to the item/reminder key. On click, focuses the window and navigates to the item URL. Alerts fire on load and on a 60 s interval, `visibilitychange`, `storage` events, `activities-changed` and `tasks-changed`.
- Opening the bell marks active calendar items and due extracurricular reminders as read; task notifications are marked read when clicked. There is no server-side read state.
- Message UI: the footer says "Each reminder shows 24 hours before"; the actual window starts 24 h before an item and stays until its end (or start for all-day). Browser alerts say "Get a system alert 24 hours before each item." Custom events use the seven exact intervals instead.
- `workspace-changed` is not listened to by the bell, so a same-tab workspace status change does not by itself refresh bell task notifications (task state uses `tasks-changed`).

**`src/components/ActivityPanel.astro`**

- Fetches `/activity-events.json` and merges `loadCustomEvents()` through `mergeEvents()` (cancelled entries dropped; duplicate `id|start` dropped). Academic events are marked `source: 'academic'` and `createdAt: 0`.
- Displays NOW (all active events, LIVE badge), UP NEXT and COMING UP by real start/end; shows FREE TIME when none. Shows countdowns, location, organizer, links, and `nextReminder()` in the panel (display only).
- Persists minimized state in `fn-activity-panel-minimized-v1`; refreshes every 15 s and on `activities-changed`, `storage`, `visibilitychange`; does not send notifications itself.

**`src/components/ExtracurricularEvents.tsx`**

- Loads academic events from `/activity-events.json` for duplicate detection against custom events.
- Create/edit/delete custom events in `fn-extracurricular-events-v1` via `saveCustomEvents()`; dispatches `activities-changed`.
- Validation (`validateManualEvent`): title, organizer length, category, valid date/time/IANA timezone via `zonedDateTimeToUtc`, end after start, max 7 days, http(s) URLs, description ≤ 4000 chars, notes ≤ 1000; strips HTML from description/notes.
- Duplicate warning uses `findDuplicate()` (UID+start minute, or normalized title+same start minute). User can cancel or save anyway.
- ICS upload uses `parseInvite()`, shows preview with selectable events and duplicate labels; confirming imports selected non-duplicate events with `createdAt = now`.
- Delete removes the event from storage after confirmation. Cancel is not a UI action for custom events; ICS cancelled events are skipped at import. Editing updates the event but keeps its original `id` and `createdAt` (base event); reminder keys include start time so a time change resets the key; creation time stays original.

**`src/components/AcademicCommandCentre.tsx`**

- Fetches `/academic-tasks.json`; state from `loadTaskState()`; listens to `storage` and `tasks-changed`.
- Renders current task notifications, today schedule, in-progress, completed today, performance stats, heatmap, upcoming deadlines, outstanding obligations with filters, and the last 40 log entries.
- User actions: Start/Revise (status transitions), Submit evidence (calls `submitTask`, saves attempt, rule-check report and status), Exempt/reschedule (uses `window.prompt` for a reason; optional UI has no date picker for the new deadline in this view), and expand/collapse. Every change calls `saveTaskState()`, which dispatches `tasks-changed`.

**`src/components/CourseWorkspace.tsx`**

- Loads and saves `WorkspaceState` in `fn-academic-workspace-v1`; dispatches `workspace-changed`.
- User actions: change activity status (`not-started|in-progress|completed|reviewed|mastered`), create documents, edit markdown with snapshots, restore versions, change visibility (`private|published|archived`), feature documents, manage outcomes/evidence, gaps and reflections, delete documents.
- Publishing: uses the GitHub token saved in `WorkspaceState.git` to `PUT` the markdown file into `<basePath>` (default `content/portfolio`) on the configured repo/branch; unpublishing calls `DELETE`; "Pull from GitHub" reloads. A successful commit to `main` is what triggers the deploy workflow. Files under `content/portfolio` are read by `src/pages/portfolio/index.astro` and `[slug].astro` via `import.meta.glob`; no `content/portfolio/` directory exists in the current tree.
- This is the only user action that changes committed repository content directly from the browser. It does not create a notification or a Discord event.

**`src/components/ResearchWorkspace.tsx`**

- Loads workspace and task state from localStorage. "Start work" creates a research writeup document; editing saves workspace; submission calls `submitTask()` and saves task state; publishing reuses workspace GitHub fields. No server notification.

**`src/components/AcademicCalendar.tsx`**

- Parses `initialSources` from `getCalendarSources()` and browser-imported ICS sources stored in `fn-calendar-imports-v1`. Imports can be added, selected/deselected and removed. They are visible only in that browser and are not included in `/notifications.json`, `/activity-events.json`, `/academic-tasks.json`, the activity panel or reminders.

**`src/components/SemesterTimetable.tsx`**

- Edits term and subject rows locally in `fn-timetable-v1`; can reset to the built `content/semester.yaml`; displays a YAML snippet for manual copy. Local edits do not change `/notifications.json` or tasks.

**`src/components/TodayPlan.tsx`**

- Parses `initialSources` in the browser for the selected day and next day. Pure display; no alert generation.

### 1.6 Activity sources that produce notifications

| Source | File(s) / storage | Feeds | Notes |
| --- | --- | --- | --- |
| Class schedules (term) | `content/classes/*.yaml` via `getClasses()` and `getSemester()` | `notifications.json` (due/exam), `academic-tasks.json` (all task kinds), activity panel only indirectly? No: `/activity-events.json` is calendar-only; class sessions also appear in `content/calendar/early-spring-2027.ics` and the generated plan | Current files: 3-091, 6-001, 6-100a, 6-1903, 8-012, cs106b, engr-40m, esd-051j, math-1a1b-precalculus. Eight declare term `Early Spring 2027`; `esd-051j` declares `Summer 2027`, so `getNotifications()`/`getAcademicData()` exclude it from the current term. |
| Fixed academic calendar | `content/calendar/early-spring-2027.ics` | Notifications, activity panel, calendar, TodayPlan, generated study plan | 81 VEVENTs; includes class meetings, due dates, exams. |
| Generated study plan | `content/calendar/early-spring-2027-study-plan.ics` produced by `scripts/generate-study-plan.mjs` using `scripts/research-programme.mjs` | Notifications (`study`, `quant`, `security`, `review`), tasks, activity panel, research programme pages | 1,488 VEVENTs (1,473 timed + 15 all-day per `docs/study-plan-report.md`). Term 2026-12-28 to 2027-04-11, EAT (UTC+3), 16 h/day, daily quant + security research and weekly portfolio reviews. |
| MIT Registrar feed | `content/calendar/mit-registrar.ics`, downloaded by `scripts/fetch-calendar.mjs` from `content/calendar.yaml` | Notifications as `deadline`, calendar | 215 VEVENTs. Feed refresh only happens inside the GitHub Actions build workflow. |
| Other calendar file | `content/calendar/academic-2028.ics` | Calendar / notifications if its events fall in the rolling windows | 6 VEVENTs. |
| Browser tasks state | `fn-academic-tasks-v1` | Bell task section and command centre notifications | Runtime only. Created by user actions. |
| Browser extracurricular events | `fn-extracurricular-events-v1` | Bell extracurricular reminders, activity panel | Runtime only. Manual create/edit/delete or ICS import. |
| Browser workspace state | `fn-academic-workspace-v1` | Course/research progress display; no reminders directly | Can publish markdown to GitHub. |
| Browser calendar imports | `fn-calendar-imports-v1` | Academic calendar UI only | Not connected to reminders or panel. |
| Browser timetable edits | `fn-timetable-v1` | Semester timetable UI only | Not connected to reminders or build. |
| Static collections | `content/blog`, `content/notes`, `content/lectures`, `content/research`, `content/projects`, `content/events`, `content/curriculum` | Pages and static lists only | No notification generation. |

### 1.7 Scripts, build hooks and schedules

| Script / hook | Role | Notification relevance |
| --- | --- | --- |
| `package.json` scripts | `build`, `check`, `test`, `data:mit`, `data:calendar`, `generate:curriculum`, `generate:roadmaps`, `brand:build`, `clean:samples`, `lint`, `format` | No notification or Discord script. `generate-study-plan.mjs` exists but has no `package.json` alias; it is run manually or by an external step and writes the committed generated ICS and `docs/study-plan-report.md`. |
| `scripts/fetch-calendar.mjs` | Reads `content/calendar.yaml` feeds and downloads ICS files into `content/calendar/<id>.ics` | Runs in the deploy workflow before build. No parsing or diffing. |
| `scripts/fetch-mit-subjects.mjs` | Downloads FireRoad/Hydrant snapshot into `src/data/mit-subjects.json` | Runs daily in workflow. Not a notification source. |
| `scripts/generate-study-plan.mjs` | Reads class YAML, fixed ICS and research programme; writes generated ICS and report | Source of 1,488 study/research calendar events and 180 research tasks. It uses `Date.now`? No: term constants are fixed. |
| `scripts/research-programme.mjs` | Step templates, `QUANT_WEEKS`, `SECURITY_WEEKS`, `allocateResearch`, `researchSpecsForDay` | Content generator only. |
| `scripts/generate-curriculum.py`, `scripts/generate-roadmaps.py` | Generate static curriculum/roadmap data | No notification role. |
| `scripts/build-brand-assets.mjs`, `scripts/trace-khaos-logo.py`, `scripts/clean-samples.mjs` | Brand and sample helpers | No notification role. |
| `.github/workflows/deploy.yml` | Push to `main`, daily cron 05:23 UTC, manual dispatch; Pages deployment. Permissions: `contents: read`, `pages: write`, `id-token: write` | Rebuilds JSON endpoints on every run. No secrets for external services, no dispatch step. Workshop: daily refresh of MIT snapshot and calendar can change notification items without a human commit. |
| `npm test` | Node test runner over `tests/*.test.mjs`: `activities.test.mjs`, `tasks.test.mjs`, `workspace.test.mjs` | Covers activity selection, ICS parsing, timezone handling, reminders, duplicate detection, task lifecycle/notifications, workspace model. No Discord delivery tests on the website side. |

### 1.8 User interactions that create, modify or complete an activity

| User action | UI | Storage / effect | Current notification effect |
| --- | --- | --- | --- |
| Create a manual extracurricular event | `ExtracurricularEvents.tsx` on `/curriculum#extracurricular` | Appends to `fn-extracurricular-events-v1`; `activities-changed` | 7-interval reminders in bell only while a tab is open; panel updates. |
| Edit an extracurricular event | Same | Updates entry; retains id and createdAt; `activities-changed` | Next reminder keys include start time, so a time edit starts fresh sent keys. |
| Delete an extracurricular event | Same (confirm dialog) | Removes entry; `activities-changed` | Pending/old reminder list drops it; sent-key history remains in localStorage. |
| Import `.ics` events | Same | Adds selected events as `source: 'ics'`, `createdAt = now`; only triggers after creation apply | Same as manual. |
| Import/remove a personal calendar | `AcademicCalendar.tsx` | `fn-calendar-imports-v1` | Calendar view only. |
| Edit semester timetable | `SemesterTimetable.tsx` | `fn-timetable-v1` | None. |
| Change activity status / create / edit / publish / delete documents | `CourseWorkspace.tsx` | `fn-academic-workspace-v1`; publish commits markdown to GitHub `content/portfolio` | None directly; commit triggers site rebuild through `deploy.yml` if pushed to `main`. |
| Start, submit or exempt an academic task | `AcademicCommandCentre.tsx`, `ResearchWorkspace.tsx`, course workspace | `fn-academic-tasks-v1`; `tasks-changed` | Bell task notifications update locally; no external delivery. |
| Open/read notifications or enable browser alerts | `NotificationBell.astro` | `fn-notif-*`, `fn-ext-rem-*` | Local state only. |
| Minimize / restore activity panel | `ActivityPanel.astro` | `fn-activity-panel-minimized-v1` | None. |
| Edit repository content | Git / MDX / YAML / ICS edits | Commit to `main`; CI build | Next build produces a fresh JSON snapshot; no automatic outbound notification. |

---

## 2. Activity inventory

Status key:

- **Implemented**: working code and data exist, with a defined source of truth.
- **Partial**: some model/UI exists, but important parts are browser-only, sample-only or not linked to notifications.
- **Static only**: represented in committed content or config, with no live workflow around it.
- **Not implemented**: no data or workflow exists yet.

### 2.1 Academic activities and course progress

| ID | Activity | Status | Source of truth | How changes are represented | Notification today |
| --- | --- | --- | --- | --- | --- |
| A1 | Lectures and recitations | Implemented | `content/classes/*.yaml` weeks/entries; fixed `content/calendar/early-spring-2027.ics` | YAML edit and commit; ICS entries | `notifications.json` (`class`), `/activity-events.json`, calendar, TodayPlan |
| A2 | Generated study sessions and daily schedule | Implemented | `content/calendar/early-spring-2027-study-plan.ics` generated from class YAML + `scripts/research-programme.mjs` | Re-run generator; commit ICS | `notifications.json` (`study`), `/activity-events.json`, tasks |
| A3 | Course progress (activity status, documents, outcomes, gaps, reflections) | Partial | Browser `fn-academic-workspace-v1`; curriculum progress in `content/curriculum/*.yaml` may also be static | Statuses saved locally; no server sync; published docs become GitHub files | None; not in `/notifications.json` |
| A4 | Assignments (problem sets, labs, exercises, finger exercises, projects) | Partial | Task definitions built from class YAML in `tasksFromClasses()`; due dates also in ICS | Definitions via YAML/build; completion/submission only in browser `fn-academic-tasks-v1` | Bell task notifications (`available`, `due-soon`, `overdue`, `revision`) locally |
| A5 | Assessments and exams | Partial | Class YAML `kind: exam` and calendar exam entries; task definitions | Definitions via YAML/ICS; rule-check submissions and status locally | `exam` reminders (build); task notifications locally; rule-check feedback in command centre only |
| A6 | Academic calendar events | Implemented | `content/calendar/*.ics` via `getCalendarSources()` | Replace/refresh ICS files (manual or daily `data:calendar`); commit | `notifications.json` deadline/class/due/etc; `/activity-events.json`; `/academic-tasks.json` where matching course |
| A7 | Academic task deadlines (build-time task set) | Implemented | `getAcademicData()` from class YAML current term + research records | Source changes on commit/calendar refresh; 720 tasks in last build | Local task notifications only; no push/reminder server |
| A8 | Academic progress statistics, streaks, heatmap | Implemented | Computed from tasks + browser `fn-academic-tasks-v1` logs | Local submissions/completions | None |

### 2.2 Research activities, publications and reports

| ID | Activity | Status | Source of truth | Changes | Notification today |
| --- | --- | --- | --- | --- | --- |
| R1 | Quantitative research programme sessions | Implemented | Generated ICS events with `X-STUDY-KIND: quant-research`; `scripts/research-programme.mjs`; `researchFromSources()` | Generator re-run and commit | `quant` reminders (78 in last build), research pages, tasks |
| R2 | Security research programme sessions (labs/CTF-style exercises) | Implemented | Same generated ICS with `X-STUDY-KIND: security-research`; `X-RESEARCH-*` fields | Generator re-run and commit | `security` reminders (78), research pages, tasks |
| R3 | Weekly research reviews (quant and security portfolios) | Implemented | Generated ICS with `X-STUDY-KIND: research-review` on Sundays | Generator re-run and commit | `review` reminders (24), tasks (`review`), research pages |
| R4 | Research records, notes and papers | Static only (sample) | `content/research/sample-research-note.mdx`, collection schema in `src/content.config.ts` (status draft/preprint/published, DOI, arXiv, PDF, BibTeX) | MDX commit | None beyond generic site deploy |
| R5 | Technical reports / experiment records | Partial | Generated research task deliverables and `docs/study-plan-report.md`; no dedicated collection | Generated content or manual commits | None |
| R6 | Research proposals and active Khaos Research projects | Not implemented as workflow | No proposals collection; `content/khaos.yaml` only describes business layers/phases | Manual edits to `khaos.yaml` | None |

### 2.3 CTF and cybersecurity activities

| ID | Activity | Status | Source of truth | Changes | Notification today |
| --- | --- | --- | --- | --- | --- |
| C1 | Security labs / CTF exercises inside research programme | Partial | Generated study-plan ICS descriptions/instructions (e.g. pwn.college, picoCTF references in `research-programme.mjs`) | Generator/commit | Generic `security` reminders; no separate CTF event record |
| C2 | CTF/hackathon/conference event participation and write-ups | Static only (sample) | `content/events/sample-ctf-writeup.mdx`, schema `category: hackathon|ctf|conference|other`, `format`, `team`, `result`, `externalUrl`, `sample` | MDX commit | None beyond site deploy |
| C3 | Vulnerability findings and responsible disclosure | Not implemented | No model or data | None | None |

### 2.4 Engineering, software, deployments and infrastructure

| ID | Activity | Status | Source of truth | Changes | Notification today |
| --- | --- | --- | --- | --- | --- |
| E1 | Software projects and case studies | Static only (sample) | `content/projects/sample-backtest-skeleton.mdx`; schema status `planned|active|shipped|archived`, tags, tech, repo, demo | MDX commit | None |
| E2 | Portfolio document publishing and code/GitHub sync | Partial | Browser `fn-academic-workspace-v1`; remote GitHub files under `content/portfolio` via `src/lib/github.ts`; portfolio pages read committed markdown | Publish/unpublish commits via GitHub API; site rebuilds on push to `main` | None; commit triggers deploy only |
| E3 | Website builds and GitHub Pages deployments | Implemented (GitHub native) | `.github/workflows/deploy.yml` runs | Push to `main`, daily schedule, manual dispatch | None |
| E4 | Engineering tasks, code reviews, releases and infrastructure events | Not implemented | No models or data | None | None |

### 2.5 Projects, tasks, milestones and meetings

| ID | Activity | Status | Source of truth | Changes | Notification today |
| --- | --- | --- | --- | --- | --- |
| P1 | Academic tasks and obligations | Implemented | `src/lib/tasks.ts` derived from class YAML and research records; state local | YAML/ICS source changes; browser state changes | Local bell task notifications; no external delivery |
| P2 | Academic project tasks (`kind: project` from class YAML notes) | Partial | `tasksFromClasses()` classification of class note entries containing "project" | YAML edits | Local task notifications |
| P3 | Group project management (proposals, active projects, task assignments, progress, blockers, milestones, completion) | Not implemented | No data model | None | None |
| P4 | Khaos Group phases/milestones | Static only | `content/khaos.yaml` phases (status in-progress/not-started/complete, gates, activities) and `content/journey.yaml` milestones (categories learning/venture/research/event; most dates null) | Manual YAML commit | None; site deploy only |
| P5 | Extracurricular events (hackathons, workshops, conferences, etc.) | Implemented (browser-local) | `fn-extracurricular-events-v1` via `ExtracurricularEvents.tsx`; also academic events from `/activity-events.json` | Manual form, edit, delete, ICS import; `activities-changed` | Bell 7-interval reminders + panel, browser-only |
| P6 | Group/company meetings and events | Not implemented | No meeting records; only Discord channels exist | None | None |
| P7 | Meeting summaries and action items | Not implemented | None | None | None |

### 2.6 Company announcements, business and people activities

| ID | Activity | Status | Source of truth | Changes | Notification today |
| --- | --- | --- | --- | --- | --- |
| B1 | Company announcements | Partial / static only | `content/khaos.yaml` overview and phases; `content/blog/*.mdx` (one sample post). No announcements collection or blog publishing workflow beyond Git | YAML/MDX commit | None |
| B2 | Khaos business-specific activities (KR, KT, KS, KM, KC, KAM, KPE, KV) | Static only (high-level) | `content/khaos.yaml` layers/businesses/phases; `src/pages/khaos.astro`; comments forbid investor-deck data in this public file | Manual YAML commit | None |
| B3 | Investment memos, deals, trading strategies, portfolio/risk reports, venture pipeline | Not implemented | No data or UI | None | None |
| B4 | Research library, papers, textbooks, seminars, reading groups | Static only (sample) | `content/research` sample; `content/notes` sample; `content/lectures` sample; no library workflow | Git commits | None |
| B5 | Employee/collaborator activities (recruitment, onboarding, training, availability, internal training) | Not implemented | No user accounts, roles, HR data or database; no employee model | None | None |
| B6 | Community and external collaboration | Partial / static only | Public site pages and sample content; `content/events` schema; no member accounts or contribution workflow | Manual commits | None |
| B7 | GitHub public activity feed widget | Implemented (external display) | GitHub API live data cached in `localStorage` for 30 min (`GitHubActivity.astro`) | External GitHub events | None; it is not self-authored activity state |

No business, HR, finance, or security operations data exists in the repository. This is expected: the public website deliberately avoids confidential material, and only academic and personal-learning records are implemented.

---

## 3. Notification lifecycle and limitations

### 3.1 Answers to the lifecycle questions

| Question | Answer | Evidence |
| --- | --- | --- |
| When are notifications generated? | Static JSON is generated only during `astro build` (or `astro dev` request build). Browser notifications are computed at page load and every 60 s while a tab is open. | `notifications.json.ts`, `academic-tasks.json.ts`, `activity-events.json.ts`, `NotificationBell.astro` |
| During builds or at runtime? | Both, in separate layers. Build: `/notifications.json`, `/academic-tasks.json`, `/activity-events.json` (rolling windows from build time). Runtime: task notifications, custom event reminders, browser display/alerts. No server runtime exists. | Same files; `astro.config.mjs` static output |
| Can user actions trigger notifications? | Only locally in the same browser (`tasks-changed`, `activities-changed`, storage). Publishing a workspace document commits to GitHub and may trigger a new site build via the deploy workflow, but no notification is produced from that build. | `saveTaskState`, `saveCustomEvents`, `CourseWorkspace.tsx`, `deploy.yml` |
| Can notification changes be detected reliably? | No baseline is stored and no diff exists. Each build recomputes a fresh snapshot around `Date.now()`. Changes are detectable only by comparing two builds or by reading source files; browser-local changes are invisible to builds and to other devices. | `getNotifications()` uses `const nowMs = Date.now()`; workflow has no diff step |
| Do notifications have stable unique identifiers? | Mixed. Academic `ActivityEvent` IDs are stable per occurrence (`academic:<source>:<uid>:<start>`); manual/ICS event IDs are stable while stored. Reminder item IDs are 32-bit non-cryptographic hashes and change when summary text changes. Task IDs are stable; task notification IDs for due/overdue/available include a day key, and revision/review IDs include the submission ID. Many current IDs contain characters not allowed by the Discord event ID regex (`@`, `.`, `|`, `#`, `+`, etc.). | `notifications.ts` `hash()`; `tasks.ts`; `activities.ts`; `discord/shared/contracts/notifications.ts` |
| Are updates, deletions and cancellations represented? | Weakly. Custom events have `status: 'cancelled'` in the model and delete removes them; ICS `STATUS:CANCELLED` is skipped on import and cancelled custom events are filtered. Completed/excused/cancelled tasks stop producing notifications. Deleted calendar/task sources simply disappear on next build. There is no update, correction or cancellation event in the Discord contract. | `activities.ts`, `NotificationBell.astro`, `tasks.ts`, Discord contract |
| Could repeated builds produce duplicate notifications? | Not today, because builds do not send anything. A naive future sender that sends every build would duplicate items, especially because rolling windows repeat the same items on every build and task notification IDs repeat daily. Deduplication must happen in the dispatcher and receiver. | `getNotifications()` window; task IDs; contract `hasDelivered(id)` |
| Can notifications be delivered without rebuilding the website? | No for build-generated items (`notifications.json` is static). GitHub Actions can run a scheduled rebuild or a separate scheduled dispatcher, but a running website does not regenerate JSON. Browser-local items never leave the browser. | Static hosting; `deploy.yml` schedule only rebuilds the site |
| Does the current architecture support scheduled reminders? | Only while a tab is open: 60 s browser timer, browser Notification API, localStorage sent keys. No service worker, Web Push, email, SMS or server scheduler. The bell's 24 h window and custom event 7 intervals depend on an open tab. | `NotificationBell.astro` |

### 3.2 Limitations caused by the static architecture

1. **No server-side scheduler** for 72/36/24/12/6/3/1 h reminders, due-soon checks, overdue daily summaries or deadline alerts. If no tab is open, nothing fires.
2. **Browser-only state** for tasks, workspace progress, manual events, timetable edits and calendar imports. These cannot be read by a build, another browser, or a Discord dispatcher without exporting or syncing them.
3. **Build-time snapshots**: rolling windows are anchored at build time; items shift in and out without an event log. Daily scheduled rebuilds are the only refresh mechanism for external calendar feeds.
4. **No durable notification outbox/state**. There is no record of what was sent, to which destination, when, or whether it succeeded.
5. **Weak identity for delivery**: hash-based IDs and human-readable task IDs are not delivery-safe keys. A dispatcher must normalise them into stable, collision-resistant IDs (for example hash of canonical event type, source, source UID/occurrence, start, and revision).
6. **No change history**: Git history exists for committed content, but the site does not read commit diffs. Detecting "new" versus "updated" versus "cancelled" needs a state store or Git diff logic.
7. **Multiple browser copies** can each show and mark reminders differently; read/sent state is not shared.
8. **Static output means secrets must never enter the build**: `BASE_PATH`/`SITE_URL` are public variables. Any future Discord secret belongs only in a server-side process or CI secret store, never in Astro `PUBLIC_` variables, client bundles or `content/`.
9. **Publishing token risk already exists** in the current workspace design: `WorkspaceState.git.token` lives in browser localStorage while publishing directly to GitHub. This is separate from Discord, but any future server-side token handling must not copy that pattern.
10. **No user identity or membership model**: no accounts, so private/restricted Discord notifications cannot be targeted per user today. They can only be targeted per Discord channel/role.

---

## 4. Discord notification contract review (`discord/shared/contracts/notifications.ts`, `discord/bot/src/notification-endpoint.ts`, `discord/bot/src/index.ts`, `discord/bot/src/health.ts`)

### 4.1 Accepted event types

`NOTIFICATION_TYPES = ['academic', 'research', 'ctf', 'engineering', 'announcement', 'meeting', 'milestone']`.

There is no type for course progress, assessment results, deployments, security incidents, company/business operations, HR or general project-task updates beyond the seven values above.

### 4.2 Fields

| Field | Required | Rules |
| --- | --- | --- |
| `id` | Yes | Regex `^[a-zA-Z0-9:_-]{3,120}$`. Safe uppercase/lowercase letters, digits, colon, underscore, hyphen. Must be globally unique for delivery identity. |
| `type` | Yes | One of the seven enum values. |
| `title` | Yes | 1–200 characters. |
| `body` | Optional | Max 2000 characters; defaults to `''` when omitted by parser. |
| `url` | Yes | Valid URL max 500 characters and must match `^https?://` (both HTTP and HTTPS are accepted by the schema, although the README recommends HTTPS). |
| `createdAt` | Yes | ISO 8601 datetime string. Not checked for freshness or future skew by the receiver. |
| `course` | Optional | Max 80 characters; informational only, not used by routing or rendering decisions in the endpoint. The sender in `index.ts` does not include `course` in the Discord message. |
| `destination` | Optional | Regex `^[a-z0-9-]{1,64}$`. Intended as a routing key; not validated as a notification type. |

There are no fields for priority, confidentiality/visibility, multiple destinations, source system, schema version, occurrence time, or update/cancel semantics. Unknown keys are stripped by Zod's default object parsing.

### 4.3 Signing requirements

- Exact raw request body is signed. Headers: `x-khaos-timestamp` (Unix seconds, 9–12 digits) and `x-khaos-signature` (hex HMAC-SHA256, lowercase/uppercase accepted by comparing lowercased input).
- Input to HMAC: `` `${timestamp}.${rawBody}` `` with the shared secret.
- Secret must be at least 32 characters in `verifyNotificationRequest` and `loadBotConfig` (`DISCORD_NOTIFY_WEBHOOK_SECRET`). Empty secret disables the endpoint (HTTP 404 `notification_endpoint_disabled`).
- Signature comparison uses `crypto.timingSafeEqual` over hex-decoded buffers after a length check.
- No key ID, version, or rotation field is present.

### 4.4 Timestamp and replay validation

- Maximum clock skew: 300 seconds (`MAX_CLOCK_SKEW_SECONDS`), symmetric (`abs(now - timestamp) > 300` fails).
- Failure reasons and HTTP statuses in the endpoint:
  - missing header → 401 `missing_headers`
  - bad timestamp format → 400 `bad_timestamp`
  - timestamp out of window → 400 `timestamp_out_of_window`
  - bad signature → 401 `bad_signature`
  - malformed JSON or schema failure → 400 `invalid_payload`
- Replay protection relies on the time window plus the delivered-ID store. A valid request with the same ID inside the window after successful delivery returns 409. Failed or rejected requests are not marked delivered, so they may be retried/replayed; each invalid signature or rejection produces a new audit line.

### 4.5 Duplicate-event behaviour

- `NotificationStore.hasDelivered(id)` checks only records with `status === 'delivered'`.
- On duplicate delivery attempt: audit log `notify.duplicate`, HTTP `409 { ok: false, error: 'duplicate_event' }`, no Discord message is sent.
- `markDelivered` writes a metadata record and persists the log. The store keeps the last 1,000 records; only delivered records load into the in-memory dedupe map. Errors are silently ignored when reading corrupt JSON.
- Failed sends append a `failed` record and return 503; rejected/unrouted requests append a `rejected` record and return 422. These records do not block later retries with the same ID.
- **Duplicate acknowledgement recommendation for the future sender**: treat `409` with `error === 'duplicate_event'` as **successful idempotent delivery** and do not retry. Record it as already delivered. This is safe only because the current endpoint checks delivered state before sending and a duplicate means a prior success. The sender must not reuse an ID for changed content or a different destination: a new version needs a new deterministic ID (for example, include a revision or destination suffix). The sender should treat 503, timeouts and 429 (if a proxy adds one) as retryable; 400/401/404/413/422 as non-retryable configuration or payload errors that need logging and alerting.

### 4.6 Channel routing

- The bot reads `DISCORD_NOTIFY_CHANNEL_MAP`, a JSON object of key → numeric channel ID (17–20 digits).
- Routing key = `event.destination` if present, else `event.type`. In code, `event.destination as NotificationEvent['type']` is only a TypeScript cast; at runtime the string is looked up directly in the map. This means any destination key in the map works, even though it is not one of the seven event types. This is an undocumented but useful hook for channel-alias routing; the audit treats it as a contract gap to fix deliberately later, not as a change now.
- One event request routes to exactly one channel. There is no fan-out or multi-channel support in the contract or endpoint.
- If no channel resolves: 422 `no_destination_channel`, audit `notify.unrouted`, and a rejected delivery record.
- `index.ts` sends via `client.channels.fetch(channelId)`, requires `isTextBased()` and a `send` method, then posts plain content: `**title**`, optional body, and URL. `allowedMentions: { parse: [] }` suppresses mentions.
- Channel permissions are the actual visibility boundary. The bot can post only where its role/overwrites allow. Verified from `discord/provisioner/src/plan.ts` and `permissions.json`:
  - Confidential channels (`confidentialChannels`, 18 names including `confidential-executive`, `private-personnel`, `due-diligence`, `deal-sourcing`, `both investment-memoranda`, security report/testing channels) deny the bot `ReadMessageHistory`, `SendMessages`, `SendMessagesInThreads`, `AddReactions`, `AttachFiles`. **The bot cannot currently post to confidential channels.** Treat this as a safety feature: private/confidential Discord delivery needs an explicit future configuration decision, not a silent override.
  - Internal channels allow the bot to view and post.
  - Announcement channels allow the bot to post (`SendMessages` is present in the bot overwrite) even though broadcasters are otherwise limited to leadership roles.
  - Community category grants `@everyone` view; the bot inherits posting access there. Only routes explicitly classified as public should target category 16.
  - The bot role has no `Administrator`.

### 4.7 Delivery failure behaviour

- Discord send failure: audit `notify.failed`, append `failed` record, return `503 { ok: false, error: 'delivery_failed' }`. No record is marked delivered, so a retry with the same ID can succeed.
- Unrouted events: appended as `rejected`, returned 422. Retrying after fixing channel mapping is allowed.
- HTTP request limits: body capped at 64 KiB in `health.ts`; larger requests get 413. Requests to `/internal/notifications` with methods other than POST get 405. Missing handler (endpoint disabled) gets 404.
- Sender crash between Discord send and `markDelivered` can lead to a duplicate message on retry because the delivered record was not persisted. The reverse race exists too: two concurrent requests with the same ID can both pass `hasDelivered` before either `markDelivered`, causing double sends. Delivery is therefore at-least-once in failure cases, not strictly exactly-once.

### 4.8 Security strengths and limitations

Strengths:

- HMAC-SHA256 with constant-time compare; secret length enforced; disabled by default; no token in endpoint code; bot token only in bot process.
- Body size cap, schema validation, URL protocol restriction, body/secret never written to delivery logs (metadata only), mentions disabled.
- Read-only health status reports only endpoint enabled/disabled and uptime; no secrets.
- Website has no access to Discord secrets and cannot call the endpoint directly under the current design.

Limitations:

1. **Single destination per event** and no priority/visibility fields. Workarounds today are multiple signed requests with separate deterministic IDs, or routing keys encoded as `destination`.
2. **Routing configuration is a single env JSON map** for all event types; changing a route requires a bot restart. No per-guild or per-rule configuration file, no channel alias validation against the provisioner config.
3. **Dedupe store is local file storage for one container**; not safe for horizontal replicas, not atomic, bounded to 1,000 records, and a corrupt file resets dedupe state. Old events beyond the window could be re-delivered if repeated.
4. **No rate limiting** on the endpoint beyond the reverse proxy layer; a valid secret holder can flood delivery attempts/audit logs.
5. **Transport security is deployment-dependent**: the bot listens on plain HTTP. Docker Compose publishes `127.0.0.1:3001` and the container binds `0.0.0.0` internally; any remote sender must use a TLS reverse proxy or private network. A future GitHub Actions sender would need a publicly reachable HTTPS ingress or a relay, which is a new attack surface and should be authenticated and rate-limited at the proxy.
6. **No payload freshness check** (`createdAt` can be arbitrary if the signature is valid); only timestamp freshness of the request is checked. A compromised sender can replay a previously delivered event with a new ID, because idempotency is keyed only on `id`.
7. **No update/cancel/retraction** semantics. Editing a sent notification cannot update it, and cancellation needs a deliberate resolver channel or message flow that does not exist yet.
8. **Discord message content is plain markdown**: `allowedMentions` blocks pings, but there is no escaping of markdown or link preview controls; a sender bug could produce misleading formatting or links. URLs only need `http(s)://`, not a website host allowlist.
9. **No schema version**: adding/removing required fields later requires coordinated sender/receiver rollout.
10. **`destination` is loosely typed** by casting, and `course` is accepted but unused in the delivered message. Contract consumers cannot rely on those fields behaving as documented.
11. **Endpoint runs in the bot process**: the bot must be online for delivery; outages return 503 and rely on sender retries. If the bot is down, the website is unaffected, which is correct.

### 4.9 Contract verdict for Phase 2 (no changes made)

The contract is a sound minimal **transport** for Phase 2A if the dispatcher fans out per destination and uses stable, namespaced event IDs. Before a full Phase 2B it should gain, in a deliberate versioned change: `schemaVersion`, `priority`, `visibility`/`classification`, `destinations` or routing aliases, `source`, occurrence times, `revision`, idempotent duplicate acknowledgement conventions, and documented update/cancel semantics. Until then, private/confidential routing must be enforced in the dispatcher and must not rely on the endpoint alone.

---

## 5. Key audit findings

1. The current notification system is fully static + browser-local. It has no outbound delivery path and no server state.
2. The only implemented live activities are academic schedule/research-programme data, browser task state, browser extracurricular events and workspace publishing.
3. Business, HR, deals, security findings and group project management do not exist in the website. The website explicitly keeps Khaos Group content public-safe.
4. The Discord endpoint is disabled by default and currently cannot post to confidential channels. Confidential notifications are an explicit policy decision, not an automatic route.
5. The endpoint's 409 duplicate response must be treated as idempotent success by a future sender; 503/retries need a sender outbox and backoff.
6. The existing static architecture needs a small server-side or scheduled dispatcher for Discord delivery. A full backend/database is not required for Phase 2A. Browser-only state cannot be delivered without a future sync mechanism.
