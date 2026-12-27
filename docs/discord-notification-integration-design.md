# Khaos Group Notification Dispatcher — Phase 2 Integration Design

Design only. No website file and no Discord file was changed. Companion audit: [`discord-notification-audit.md`](./discord-notification-audit.md).

## 1. Goal and constraints

Connect existing website activity sources to the Discord bot through one central dispatcher while keeping the website as the source of truth.

Constraints from the Phase 2 brief:

- Preserve existing website notifications (browser bell, activity panel, task notifications).
- Discord is an additional destination, not a replacement.
- Centralise event classification and routing; support multiple channels per event, priorities, private/restricted events.
- Prevent duplicate delivery; support retries and delivery monitoring.
- Preserve the static Astro + GitHub Pages deployment where practical.
- Keep Discord secrets out of browser code.
- Do not introduce a complicated backend.
- Do not modify the contract during this audit.

## 2. Can static Astro do this directly?

**No.** The build is static (`astro.config.mjs` has no adapter), the site has no server runtime, and GitHub Pages cannot execute server code or hold secrets. Two limitations are decisive:

1. Build-time JSON (`/notifications.json`, `/academic-tasks.json`, `/activity-events.json`) can only be refreshed by a build. The existing GitHub Actions workflow already runs daily and on push.
2. Browser-local state (tasks, manual events, calendar imports, timetable edits, workspace drafts) never leaves the browser. No static build can see it.

**Recommended Phase 2A architecture: a small scheduled dispatcher in GitHub Actions (no new server, no database).** It runs in the same repository, reads committed sources and the built static data, signs requests, and calls the existing bot endpoint. This preserves the website deployment and requires no new hosting for the dispatcher. It handles all committed/build-time activities and is the smallest step that adds real Discord delivery.

**Phase 2B option (only when browser-local events must reach Discord): a tiny authenticated serverless endpoint/worker plus a shared event store**, or an explicit "send to Discord" button that posts to that endpoint. This should be a separate decision with a clear trigger (for example: "I want a CTF event I add in the browser to post to `#public-events`"). Do not build a full backend now.

### Option comparison

| Option | What it adds | Handles build-time/committed activities | Handles browser-local activities | Ops cost | Verdict |
| --- | --- | --- | --- | --- | --- |
| A. GitHub Actions dispatcher | Node script in repo, workflow schedule + `workflow_dispatch`, state artifact/commit | Yes | No | Very low | **Recommended now (Phase 2A)** |
| B. Serverless function + cron + small KV/DB | New deploy target, secret, state store, HTTP ingress to bot | Yes | Yes, if UI sync is added | Medium; new hosting/security surface | Only when browser events must be delivered |
| C. Full backend + database | API, auth, job queue, DB migrations | Yes | Yes | High; changes website architecture | Not justified yet |

## 3. Proposed architecture (Phase 2A)

```
Website sources (Git + build)
  content/classes/*.yaml
  content/calendar/*.ics  (fixed, generated, registrar)
  content/{research,projects,events,blog}/*.mdx
  content/khaos.yaml, journey.yaml, now.yaml
  /notifications.json, /academic-tasks.json, /activity-events.json (built)
            │
            ▼
  [1] Canonical event builder + source adapters   (server-side, Node, no browser)
            │   normalised NotificationCandidate
            ▼
  [2] Classifier + routing table                  (versioned config: priority, visibility, destinations, auto/approval)
            │
            ▼
  [3] Dispatch planner + state store              (SQLite/JSON file or GitHub Actions state; diff -> create/update/cancel candidates; stable IDs)
            │   per-destination signed requests
            ▼
  [4] Sender with outbox + retry/backoff          (HMAC SHA-256, timestamp, one request per destination)
            │
            ▼
  discord-bot  POST /internal/notifications       (existing contract; bot must be enabled + secret configured)
            │
            ▼
  Discord channels (allow-listed by config)       (public / internal / confidential policy)
            │
            ▼
  Delivery log + audit + run report               (bot store, audit log, dispatcher report)
```

The website itself is unchanged. The dispatcher is server-side code only (planned location, not created in this audit: `scripts/notifications/` or `discord/dispatcher/`), and it never ships to the browser. Secrets live in GitHub Actions secrets or the dispatcher host environment, never in `src/`, `public/`, `content/`, `PUBLIC_*` variables, or committed files.

### 3.1 Component responsibilities

| Component | Responsibility | Notes |
| --- | --- | --- |
| Source adapters | Read each existing source and emit canonical candidates. Initial adapters: (a) notifications JSON / generator for academic reminders, (b) academic tasks JSON for deadlines, (c) activity-events JSON for calendar events, (d) content collections for projects/research/events/blog/Khaos phases, (e) Git diff or workflow metadata for deployment events. | Reuse the existing generators (`getNotifications`, `getAcademicData`, `academicEventsFromSources`, `researchFromSources`, `tasksFromClasses`) rather than duplicating their parsing rules. Run adapter code through the existing `node --experimental-strip-types` pattern or compile it. |
| Canonical event builder | Normalises the different ID shapes into one delivery-safe ID and fields: `id`, `type`, `subtype`, `title`, `body`, `url`, `source`, `sourceUid`, `occurredAt`, `startsAt`, `priority`, `visibility`, `course`, `tags`, `revision`. | Must hash/normalise IDs to satisfy `^[a-zA-Z0-9:_-]{3,120}$`. Do not pass raw UIDs, `|` keys, `@`, `.`, `#` or `+` into the Discord ID. Use e.g. `academic:<source>:<sha256(uid|start|summary)[:24]>` or `research:<uid-hash>:<step>`. |
| Classifier | Maps activity to event `type`, subtype, default priority and visibility/classification. Rules are deterministic and unit-testable. | No hidden AI classification for routing. Anything uncertain defaults to no-send + approval log. |
| Routing table | Versioned JSON/YAML mapping rule → destination channel aliases, priority, mode (`auto`, `digest`, `approval`, `manual`). Validated at dispatcher start against real Discord channel config/aliases. | One activity can have several destinations. Channel aliases resolve to numeric channel IDs from a secret/env map or checked-in alias→name config plus channel ID env; never hard-code IDs in browser code. |
| Dispatch planner | Reads current candidates and previous dispatcher state; computes create/update/cancel actions; applies dedupe keys; produces a plan and a dry-run report. | Default `--dry-run`; only reports and logs. Send mode requires explicit flag in workflow. |
| State store | Persists last-seen hashes, sent delivery IDs, pending approvals, delivery status and retries. | Phase 2A can use a committed `notifications-state/` directory (or Actions cache/artifacts with a note about cache fragility). A small SQLite file in an encrypted/persistent store is the next step when the state grows. Keep state metadata only; never store secrets or confidential message bodies in Git. |
| Outbox + sender | Writes one signed request per destination; exponential backoff for 503/timeouts; stops on 4xx; treats 409 `duplicate_event` as success; logs outcome. | Uses the existing contract without changes. If multiple channels are mapped, send multiple requests with IDs suffixed by destination key: `<baseId>--<destinationKey>`. `destination` in each request is the routing key configured in the bot's `DISCORD_NOTIFY_CHANNEL_MAP`. |
| Delivery monitor | Summarises run results: sent count, duplicate-ack count, failed count, unrouted count, pending approvals. Emits workflow step summary and optionally a Discord ops report. | Do not claim delivery unless the endpoint returns 202 or an idempotent 409 duplicate ack. |
| Bot receiver (existing) | Verifies HMAC/timestamp/schema, routes, sends, dedupes. | No contract change in this audit. Later Phase 2B contract additions are listed in §6. |

### 3.2 Event lifecycle and dedupe design

- **Create**: candidate key = `type + source + sourceUid + occurrenceStart + revision`. Build delivery ID from a hash of that key. New key absent from state and not delivered → send.
- **Update**: if the source content changes but the identity is the same, do not reuse the old delivered ID for changed content (the bot would answer 409 and drop it). Either (a) treat updates as silent state changes unless they cross a user-visible threshold, or (b) send a new ID with a changed `revision` and a title prefix such as `[Update]`. Updates must be an explicit product decision; the current contract has no edit semantics.
- **Cancel/delete**: absence from the source snapshot is not enough to infer cancellation (rolling windows naturally drop old items). Only explicit markers trigger cancel handling: ICS `STATUS:CANCELLED`, task status `cancelled`, a curated cancellation field, or an explicit dispatcher command. Since the contract has no cancel event, Phase 2A logs a cancellation notice only if there is an existing Discord message mapping; otherwise it updates state silently. A future contract version should add `action: 'send'|'update'|'cancel'`.
- **Digest batching**: for high-volume streams (1,786 reminders, 720 tasks, 1,859 activity events), do not send every lecture or study session to Discord. Use scheduled digests (daily briefing at 06:00 EAT = 03:00 UTC, weekly review Sunday) and threshold events only. This keeps channels useful and under Discord rate limits.
- **Idempotency**: dispatcher state is keyed by `(baseId, destinationKey)`. The bot store is the second line of defence. Treat HTTP 409 `duplicate_event` as delivered. Retry 503/timeouts with bounded backoff; never retry 400/401/404/413/422 automatically without an alert.
- **Ordering**: no strict ordering required; channel messages are timestamped by Discord. Include `createdAt` and schedule timestamps in the body for clarity.
- **Delivery without bot availability**: if the bot is down, queue as pending/failed in state and retry on the next run. Do not mark the website build failed because Discord is unavailable; the dispatcher job should report a warning and keep the website deployment independent.
- **Rate limits**: batch and pace sends (for example, a small concurrency limit and a fixed minimum delay). Discord's own rate limits remain the final limit; the bot endpoint has no rate limiter.
- **Approval workflow**: for `approval` routes, the planner records a pending item in the state and produces a report/ops message. Approval can initially be a manual workflow dispatch input or a protected reviewer action. Do not auto-approve confidential or public announcements.

### 3.3 Multiple destinations, priorities and private events (without changing the contract yet)

- **Multiple destinations**: dispatcher fans out one request per destination key with IDs `<baseId>--<destinationKey>`. Each destination is independently deduped. `DISCORD_NOTIFY_CHANNEL_MAP` receives alias keys such as `"academic-announcements"`, `"academy-cs"`, `"group-calendar"`, etc. in addition to or instead of type names. `event.destination` is set to the alias. The existing endpoint's cast behavior makes this work, though the contract should later type `destination` explicitly.
- **Priorities**: keep priority in dispatcher state/routing (not in the current contract). Encode important messages with a clear prefix/emoji-free label (`[High]`, `[Deadline]`) and route them to channels monitored by the right roles. Later contract v2 can add a `priority` field.
- **Private/confidential**: visibility is enforced in the dispatcher. Classification levels: `public` (category 16 only), `internal` (internal channels), `restricted` (category-specific or confidential). **Confidential channels cannot receive bot messages with the current provisioned overwrites** because the bot is denied `SendMessages` there. Phase 2A must not route confidential items to Discord; they stay in the website/approval log. If confidential Discord delivery is later approved, the provisioner config must explicitly grant the bot posting in named confidential channels (least privilege, no read history), and the routing table must mark those channels `approval` only. Never route a restricted item to an internal general channel or category 16.
- **Priority/approval policy default**: automatic sends only for low-risk schedule/deadline/status updates to internal channels. Public announcements, publications, business content and anything confidential require approval.

### 3.4 Scheduling

GitHub Actions additions (Phase 2A future work, not implemented now):

- A separate workflow or job after the existing build/deploy. Suggested crons: every 15 minutes for deadline/calendar deltas, or at minimum 06:00 EAT (03:00 UTC) daily digest plus a 5-minute-before-event check is not possible with GitHub cron granularity; use the 5-minute minimum schedule if near-real-time deadlines are wanted, or keep reminders in the browser and send only digests to Discord.
- `workflow_dispatch` with inputs: `mode=dry-run|send`, `since`, `approvalId`.
- Secrets in GitHub Actions: `DISCORD_NOTIFY_WEBHOOK_SECRET`, `DISCORD_ENDPOINT_URL`, optional `DISCORD_NOTIFY_CHANNEL_MAP` if not loaded from bot config. The bot token never goes to the dispatcher or website.
- Ensure the bot endpoint is reachable from GitHub Actions over HTTPS through a reverse proxy with rate limiting; or run the dispatcher on the same private host as the bot if avoiding public ingress. Document this decision before enabling send mode.

### 3.5 Website deployment preservation

- No change to Astro output mode, no adapter, no server-side rendering required for Phase 2A.
- Existing `/notifications.json`, `/academic-tasks.json`, `/activity-events.json`, browser bell, activity panel and workspace remain the source of truth and keep working if Discord is offline.
- The dispatcher runs after build or on its own schedule; if the dispatcher fails, the website deploy is unaffected.
- Browser-local features stay browser-local in Phase 2A, with one exception to decide later: the user may want an explicit "Share to Discord" action that uses a new small API.

## 4. Activity-to-channel mapping

Channel names below are taken from `discord/provisioner/config/channels.json` and `permissions.json` (verified, not from README prose). Categories are real configured categories. Access classification:

- **Public**: category `16 — COMMUNITY & EXTERNAL COLLABORATION`; `@everyone` has view access.
- **Internal**: visible to internal roles; includes category-level restricted categories (`00`, `12`, `13`, `14`, `15`, etc.).
- **Restricted internal**: categories `00 — EXECUTIVE OFFICE`, `12 — GROUP RISK, LEGAL & GOVERNANCE`, and `14 — PEOPLE & ORGANISATION` (limited role lists).
- **Confidential**: channels in `permissions.confidentialChannels`; bot posting is currently denied by overwrites → **no automatic Discord delivery in this phase**.

Modes: **Auto** (scheduled dispatcher may send), **Digest** (auto only in batched summary), **Conditional** (auto only when a condition/flag is met, else approval), **Approval** (requires human approval before send), **None** (not sent in Phase 2A).

| Activity type | Source module / data | Destination channel(s) | Access | Priority | Mode |
| --- | --- | --- | --- | --- | --- |
| Daily academic schedule / study sessions | `src/lib/activities.ts`, `/activity-events.json`, generated study-plan ICS | `01 — daily-briefing` (digest of the day) | Internal | Normal | Digest |
| Lecture / recitation schedule changes | `getCalendarSources`, `/activity-events.json` | `01 — group-calendar`; `15 — KHAOS ACADEMY` subject channel (`computer-science`, `mathematics`, `quantitative-finance`, `cybersecurity`) based on course | Internal | Normal | Digest |
| Exam / major deadline announced | `notifications.json` (`exam`, `due`) / tasks | `15 — assessments-and-reviews`; `01 — group-calendar` for all-hands deadlines | Internal | High | Conditional (new/changed deadline only, not every repeating item) |
| Academic task due soon (24 h) / overdue / revision required | `taskNotifications()` (browser state) + task definitions from `/academic-tasks.json` | `15 — assessments-and-reviews` | Internal | High | None for browser state in 2A; Approval/manual export later. Build-time definitions can Digest "due this week" |
| Course progress and completion | `fn-academic-workspace-v1`, `courseProgress()` (browser local) | `15 — assessments-and-reviews`; optional `01 — group-achievements` for milestones | Internal | Normal | None (requires Phase 2B sync); manual approval for milestone |
| Academic tasks completed / passed rule check | `fn-academic-tasks-v1` (browser local) | `01 — group-achievements` (milestone only) | Internal | Normal | Approval (needs 2B sync) |
| Quantitative research session / milestone | `ResearchRecord` via `src/lib/research.ts`, generated ICS | `02 — active-research` (weekly milestone only); daily sessions not sent | Internal | Normal | Digest (weekly) |
| Security research session / lab milestone | Same, `discipline: security` | `04 — security-general` or `15 — cybersecurity`; not confidential research channels | Internal | Normal | Digest (weekly) |
| Weekly research review | Generated ICS `research-review` | `10 — internal-seminars` or `02 — active-research` (summary) | Internal | Normal | Digest (weekly) |
| Research note / paper draft | `content/research/*.mdx` (sample only now; future real entries) | `02 — research-proposals` (forum, early idea); `02 — research-papers` (paper/preprint); `10 — academic-papers` or `10 — published-research` when published | Internal | High | Approval; never publish sample content |
| Technical report / experiment record | Research records / future `content/research` | `02 — technical-reports` (forum) | Internal | Normal | Approval |
| CTF/hackathon participation or write-up | `content/events/*.mdx` (sample only now; future real entries) | Public write-up: `16 — security-community` for security topics or `16 — public-events` for event announcements; internal copy: `15 — cybersecurity` or `15 — practical-exercises` | Public (16 only); Internal (15) | Normal | Approval (public flag required); never include live targets or exploit details |
| Vulnerability / security finding | Not implemented | `04 — responsible-disclosure` (confidential) or `04 — security-reports` (confidential) | Confidential | High | Approval after explicit policy change; currently not deliverable (bot denied send) |
| Software project updates | `content/projects/*.mdx` (sample only now; future `status` changes) | `03 — product-development` (forum) or `11 — internal-systems` depending on project; `13 — active-projects` for cross-team | Internal | Normal | Approval/Conditional on new real (non-sample) project |
| Portfolio document published / GitHub file commit | `CourseWorkspace.tsx` GitHub publish; `content/portfolio` | `03 — code-reviews` for code/technical notes; `10 — published-research` for research writeups; `01 — group-achievements` for milestones | Internal | Normal | Conditional on explicit publish flag; public copy stays on the website |
| Website build/deployment success | `.github/workflows/deploy.yml` | `11 — deployment-and-monitoring` | Internal | Normal | Digest (daily summary or failures only) |
| Website deployment failure | Workflow result | `11 — deployment-and-monitoring`; `12 — incident-management` if service-impacting | Internal; Restricted/Confidential for incident | High | Auto for internal ops channel (if dispatcher integration added); incident requires approval |
| Engineering task assignments / reviews / releases | Not implemented | `03 — code-reviews`, `03 — testing-and-quality`, `03 — releases-and-deployments` | Internal | Normal | Approval (future source) |
| Project proposals | Not implemented; future `content/projects` or PM data | `13 — project-proposals` (forum) | Internal | Normal | Approval |
| Active project progress / task assignments | Not implemented | `13 — active-projects` (forum), `13 — task-assignments`, `13 — project-progress` | Internal | Normal | Digest/Approval when source exists |
| Project blockers and milestones | Not implemented; `content/khaos.yaml` phase status static | `13 — blockers-and-issues` (high), `13 — milestone-reviews`, `01 — group-achievements` | Internal | High for blockers | Approval |
| Completed projects | Not implemented | `13 — completed-projects`, `01 — group-achievements` | Internal | Normal | Approval |
| Group meetings and events | Not implemented; academic/extracurricular events exist browser-local | `01 — meetings-and-events`, `01 — group-calendar`; voice `group-meeting-room`; executive variants `00 — executive-meetings` | Internal; executive restricted | Normal | Approval; browser events need 2A source or 2B sync |
| Extracurricular event created/updated (manual or ICS) | `ExtracurricularEvents.tsx`, `fn-extracurricular-events-v1` (browser local) | If public: `16 — public-events`; if internal group event: `01 — group-calendar`; otherwise not sent | Public or Internal | Normal | Approval/manual only in 2A (data is browser-only); auto in 2B if sync endpoint exists |
| Meeting summaries and action items | Not implemented | `01 — meeting-summaries` | Internal | Normal | Approval |
| Company announcement | `content/khaos.yaml`, blog (manual authoring; no announcement collection yet) | `01 — company-announcements` (announcement channel); executive-only: `00 — executive-announcements` | Internal (company) / Restricted (executive) | High | Approval |
| Executive decisions / board matters | Not implemented; no confidential data on public site | `00 — management-decisions`, `00 — board-and-advisory`, `00 — confidential-executive` | Restricted/Confidential | High | Approval only; currently not deliverable (confidential channels block bot) |
| Business: Khaos Research | Not implemented (only `content/khaos.yaml` public layers) | `02 — research-general`, `02 — research-results`; announcements `02 — kr-announcements` | Internal | Normal | Approval |
| Business: Khaos Technologies | Not implemented | `03 — engineering-general`, `03 — releases-and-deployments`; `03 — kt-announcements` | Internal | Normal | Approval |
| Business: Khaos Security | Not implemented | `04 — security-general`; `04 — security-tooling`; confidential findings to confidential channels only with approval | Internal; Confidential findings | High for findings | Approval; no auto to confidential |
| Business: Khaos Markets | Not implemented | `05 — markets-general`, `05 — strategy-reviews`, `05 — backtesting` | Internal | Normal | Approval |
| Business: Khaos Capital | Not implemented | `06 — investment-research`, `06 — research-reviews`; `06 — investment-memoranda` confidential | Internal; Confidential memos | High for memos | Approval; confidential not deliverable in 2A |
| Business: Khaos Asset Management | Not implemented | `07 — institutional-research`, `07 — risk-reporting` | Internal | Normal | Approval |
| Business: Khaos Private Equity | Not implemented | `08 — deal-sourcing`, `08 — valuation-and-modelling`; `08 — due-diligence`, `08 — investment-memoranda`, `08 — deal-review` confidential | Internal; Confidential deal work | High | Approval; confidential not deliverable in 2A |
| Business: Khaos Ventures | Not implemented | `09 — venture-strategy`, `09 — spinout-pipeline`, `09 — startup-research` | Internal | Normal | Approval |
| Research library / reading groups / seminars | Static sample content only | `10 — research-library`, `10 — research-reading-groups`, `10 — internal-seminars` | Internal | Low/Normal | Approval; no sample spam |
| Employee onboarding, training, availability | Not implemented | `14 — onboarding`, `14 — internal-training`, `14 — availability-and-scheduling`, `14 — team-announcements`; personnel matters → `14 — private-personnel` confidential | Restricted internal; Confidential for personnel | Normal/High | Approval; personnel not deliverable in 2A |
| Recruitment / collaborator opportunities | Not implemented | Internal: `14 — recruitment`; public: `16 — collaboration-opportunities`, `16 — contribute-to-khaos` | Restricted/Internal/Public | Normal | Approval |
| Community public event (e.g. public workshop) | Not implemented or sample event only | `16 — public-events`, `16 — community-general`; topic rooms `16 — quant-community`, `16 — security-community` | Public | Normal | Approval; public content only |
| GitHub public activity widget | `GitHubActivity.astro` external feed | None | — | — | None (display only) |

### 4.1 Mapping notes and safeguards

1. **Public** destinations are only category 16 channels. Public content must be explicitly marked public; never send internal course data, internal calendar URLs, emails or workspace content to category 16.
2. **Confidential** channels are never automatic and are currently not deliverable because the bot is denied `SendMessages` there. Do not silently change those overwrites as part of dispatcher work.
3. **`course` field**: the bot currently ignores `event.course` when composing the Discord message; include course context in `title` or `body` if needed for Phase 2A. This is a contract/implementation gap recorded in the audit, not changed here.
4. **Announcement channels**: `company-announcements`, `kr-announcements`, etc. are internal announcement channels; only approval-mode messages should target them, since only leadership roles are broadcasters in the provisioner policy.
5. **High volume**: 1,095 `study` reminders, 720 tasks and 1,859 activity events must not be routed one-to-one. Default to digests and state-change events; individual reminders remain in the browser bell.

## 5. Recommended Phase 2 delivery stages

### Stage 1 — Read-only dispatcher dry run (safe first step)

- Add a server-side canonical event builder and routing config under a new directory (proposed `discord/dispatcher/` or `scripts/notifications/`; not created in this audit).
- Add `--dry-run` that reads committed sources/built JSON and prints the planned Discord messages per channel without sending.
- Unit tests: ID normalisation, classification, routing lookup, multi-destination fan-out, priority handling, confidential exclusion, duplicate/idempotency handling, 409-as-success, retry/backoff, dry-run makes no HTTP calls.
- Review the dry-run output with you before enabling any send.

### Stage 2 — Enable internal channels

- Configure `DISCORD_NOTIFY_WEBHOOK_SECRET` and `DISCORD_NOTIFY_CHANNEL_MAP` on the bot (with alias keys), and add GitHub Actions secrets for the dispatcher endpoint URL and secret.
- Start with a small allow-listed set: `group-calendar`, `daily-briefing`, `assessments-and-reviews`, `deployment-and-monitoring`, `company-announcements` (approval only).
- Enable scheduled digest run and a manual `workflow_dispatch` send mode.
- Add delivery monitoring report and failure alerts.
- Do not enable public category 16 or confidential routes yet.

### Stage 3 — Decide browser-state bridge (Phase 2B)

- Decide whether manual extracurricular events, task completions, workspace progress and timetable edits must reach Discord.
- If yes, add the smallest backend that fits: one authenticated endpoint for explicit user actions (or a sync job with a shared store). Keep secrets server-side; never send the bot token or signing secret to the browser. Rate-limit and validate input; keep the website working offline from Discord.
- Alternative with zero new backend: keep browser events as browser-only reminders and add a manual "copy summary" action. State this limitation clearly to users.

### Stage 4 — Contract v2 (only after Stages 1–2 prove useful)

Potential additions (design only, not in this audit): `schemaVersion`, `priority`, `visibility`, `destinations[]` or explicit alias docs, typed `destination`, `source`, `revision`, `action` (`send|update|cancel`), optional `course` rendering, message link mapping for updates/cancellations, and key rotation support. Any change needs a coordinated sender/bot version bump and tests.

## 6. Decisions requiring your approval

1. **Dispatcher host**: GitHub Actions calling the bot over HTTPS through a reverse proxy (needs a public/secure ingress) versus running the dispatcher on the same private host as the bot (recommended if the bot is already on a server). No code should be enabled for send until this is chosen.
2. **Confidential Discord delivery**: keep confidential channels closed to the bot (recommended for now), or explicitly grant posting-only access to named confidential channels after review. Do not change provisioner permissions without approval.
3. **Public announcements**: which events, if any, may go to category 16, and who approves them.
4. **Browser-local activities**: whether to keep them browser-only for now or fund a small Phase 2B bridge.
5. **Digest schedule and timezone**: suggested daily digest at 06:00 EAT (03:00 UTC) and weekly summary Sunday 18:00 EAT; confirm preferred times.
6. **Contract changes**: whether to keep the current contract unchanged for Phase 2A (recommended) and plan a versioned v2 for priority/multi-destination/cancel fields.

## 7. What this audit deliberately did not change

- No website source files, content files, scripts, workflow or package files.
- No Discord contract, bot, provisioner, config, tests or Docker files.
- Only this design document and the companion audit document were added under `docs/`.
