# Francis Nyoro | Career Journey

**Public learning log, portfolio and build-in-public journal.**

Francis Nyoro is building a career in **Quantitative & Security** through self-directed study of the MIT curriculum, research-led practice and the founder-led venture **Khaos Group**. This site is the public record of that work: curriculum progress, class workspaces, research programmes, projects, writing and the calendar that holds them together.

- **Repository:** [github.com/ka-0x/academia-mit](https://github.com/ka-0x/academia-mit)
- **Stack:** Astro 5 · TypeScript · React 19 islands · MDX · Tailwind CSS 4 · token-driven design system
- **Deployment:** GitHub Pages via GitHub Actions (see [Deployment](#deployment))

---

## Contents

- [About the project](#about-the-project)
- [Features](#features)
- [Website navigation](#website-navigation)
- [Technology stack](#technology-stack)
- [Project architecture](#project-architecture)
- [Getting started](#getting-started)
- [Content and data management](#content-and-data-management)
- [Academic scheduling and notifications](#academic-scheduling-and-notifications)
- [Deployment](#deployment)
- [Development and contribution](#development-and-contribution)
- [Roadmap and future development](#roadmap-and-future-development)
- [Credits and contact](#credits-and-contact)

---

## About the project

This is a **static, front-end-only Astro site**. Every page is pre-rendered at build time and deploys to GitHub Pages with no server. All facts, dates, hours and progress counts come from files in `content/` and `public/`; components never hard-code numbers.

The site is built around four ideas:

1. **Honest progress.** Curriculum status, hours, lectures and study time are computed from the files. Empty counts are real zeros, missing values say `[TO ADD]`, and placeholder entries are marked `sample: true` and excluded from counters.
2. **Public evidence of mastery.** Course workspaces let notes, solutions, code and derivations be written, checked with rubrics and published as a public portfolio. Private drafts stay in the browser.
3. **Research-led practice.** A 15-week quantitative and security research programme turns each weekly question into a structured learning plan with objectives, references, a project specification and a rubric.
4. **Build in public, with limits.** Khaos Group is described only in public-safe terms. No investor terms, valuations, tranches or capital amounts are published. Security write-ups cover authorized or retired challenges only.

The site is dark by default, with a tuned light theme that follows `prefers-color-scheme` until the visitor chooses a theme.

---

## Features

### Academic curriculum

- **Three curricula, one tracker:** MIT Course 6-3 (Computer Science and Engineering), 6-5 (Electrical Engineering with Computing) and 18 (Mathematics).
- **Combined view** de-duplicates cross-listed subjects and shows their aliases.
- **Three views:** stage roadmap (metro-line with stage nodes and subject cards), priority tier view, and a 3D mindmap.
- **Filters** for search, status, level tag, stage and tier, written to the URL so links are shareable.
- **Subject pages** with status, level, stage, prerequisites, topics, why it matters, resources, notes, lecture checklist, problem-set log, reflections and logged hours.
- **Analytics:** a 20-week activity heatmap, weekly bar chart, streak, totals and milestones, computed only from `content/log/study-log.json`. Hours in the study log are never added to `hoursLogged` in curriculum YAML.

### Campus and class workspaces

- **Campus view** (`/curriculum`) with the current term, class history, schedule, academic calendar and study activities.
- **Class pages** (`/classes/[slug]`) mirror the public MIT class calendar: lectures, recitations, exams, problem sets, readings, office hours and assignments.
- **Academic workspace** per course: a deterministic rule-checked task engine (submissions, rubrics, attempts, exemptions and an audit log) that runs in the browser.
- **Public academic portfolio** (`/portfolio`): published work only. Private drafts never appear.
- **Academic Command Centre** (`/command-centre`): one view of scheduled, completed, overdue, failed-review and exempted work, with evidence and consistency checks.

### Academic scheduling and calendar

- **Semester plan** (`/semester`): term, subjects, units, goals and a weekly plan.
- **Timetable** on `/curriculum#schedule`, editable in the browser; use "Copy YAML" to write changes back to `content/semester.yaml`.
- **Academic calendar** on `/curriculum#calendar`: every `.ics` file in `content/calendar/` is embedded. Public feeds in `content/calendar.yaml` are downloaded daily by the deploy workflow. Hydrant and Google Calendar exports can be imported in the browser.
- **.ics export** for Google Calendar and study sessions.
- **Floating activity panel** (bottom-right on every page): Now / Up next / Coming up, using real schedule times; "Free time" only when nothing is scheduled; times shown in Africa/Nairobi; titles link to their destinations.
- **Notification bell** (header): upcoming exams, due dates and academic deadlines within 90 days, with "24 hours before" logic in the browser.

### Research

- **Research notes and papers** (`/research`) with status badges, abstract, PDF preview dialog, arXiv/Scholar/DOI links, BibTeX with copy button and prev/next navigation.
- **Research programme** (`/research/programme/[id]`): 15 weeks of quantitative and security questions, each with a structured learning plan (purpose, objectives, prerequisites, competencies, connections, deliverables, project specification and rubric).
- **Research workspace** per record for tracking progress against the programme.

### Projects, events and writing

- **Projects** (`/projects`) with tag and text filters as a React island, URL state (`?tag=` / `?q=`), and case-study pages with optional cover, repository and demo links.
- **Events** (`/events`) as a timeline plus cards, with write-up pages (format, team, result, disclosure notice).
- **Blog and vlog** (`/blog`) with list and detail pages, reading time, table of contents, tags, prev/next links, RSS at `/rss.xml`, and click-to-load `youtube-nocookie.com` embeds.
- **Journey** (`/journey`) career timeline with milestones.
- **Khaos Group** (`/khaos`) public-safe overview: layers, phases, gates, principles and public updates.

### Site-wide

- **Command palette** (`Ctrl/Cmd+K`): fuzzy search over the whole site, keyboard navigation, theme toggle and social actions.
- **Search index** at `/search-index.json` (pages, all subjects, posts, papers, projects, events).
- **Accessibility and performance:** skip link, semantic landmarks, visible focus styles, `aria-current`, labelled controls, dialog semantics for the PDF preview, table alternative for the graph, short island hydration, lazy D3 import, full `prefers-reduced-motion` support. Fonts are self-hosted; no third-party requests occur until a visitor plays a video, opens GitHub activity or analytics is enabled.

---

## Website navigation

| Route | Purpose |
| --- | --- |
| `/` | Home: hero, now strip, stats, curricula, Khaos teaser, research, projects, writing |
| `/journey` | Career timeline |
| `/curriculum` | Campus: current term, schedule (`#schedule`), academic calendar (`#calendar`), study activities |
| `/curriculum/[track]` | Curriculum tracker for `6-3`, `6-5`, `18` or `all` |
| `/curriculum/[track]/[subject]` | Subject page |
| `/roadmap` | Career roadmap (Course 6 and 18) |
| `/roadmap/[subject]` | Roadmap subject detail with MIT snapshot data |
| `/semester` | This semester plan |
| `/lectures` | Lecture log |
| `/research` | Research notes and programme entry point |
| `/research/[slug]` | Research entry |
| `/research/programme/[id]` | Research workspace and learning plan |
| `/projects` | Projects with filters |
| `/projects/[slug]` | Project case study |
| `/events` | Events and write-ups |
| `/events/[slug]` | Event write-up |
| `/blog` | Blog and vlog |
| `/blog/[slug]` | Post or vlog |
| `/khaos` | Khaos Group public overview |
| `/command-centre` | Academic Command Centre |
| `/portfolio` | Semester portfolio (published work) |
| `/portfolio/[slug]` | Published work detail |
| `/classes/[slug]` | Class page and academic workspace |
| `/contact` | Contact and social links |
| `/about` | About |
| `/now` | Now page |
| `/style-guide` | Live design tokens and components |
| `/404` | Not found |
| `/rss.xml` | RSS feed |
| `/search-index.json` | Search index |
| `/sitemap-index.xml` | Sitemap |

The header keeps seven primary links (Home, Campus, Roadmap, Research, Projects, Blog, Contact). Nine more destinations (Journey, This semester, Lectures, Events, Khaos Group, About, Now, Portfolio, Command Centre) are reachable through the "More" menu on desktop and the mobile menu.

---

## Technology stack

| Category | Technology |
| --- | --- |
| Framework | Astro 5 (static output) |
| Language | TypeScript |
| UI islands | React 19 (`@astrojs/react`) |
| Content | MDX (`@astrojs/mdx`), Zod schemas in `src/content.config.ts` |
| Styling | Tailwind CSS 4 (base layer) plus a token-driven design system in `src/styles/global.css` |
| Search | Fuse.js (command palette) |
| Math | KaTeX |
| Fonts | Fontsource (self-hosted Inter and JetBrains Mono) |
| Images | Sharp (brand and OG assets) |
| Graph | Custom Canvas 2D renderer (no 3D library); D3 available for lazy import |
| Build | Vite (via Astro) |
| Testing | Node test runner (`node --test`) |
| Lint/format | ESLint, Prettier |
| Deployment | GitHub Pages via GitHub Actions |

No backend, no database, no cookies, no analytics by default.

---

## Project architecture

```text
content/                  Live content (Markdown/MDX, YAML, JSON)
  curriculum/             6-3.yaml, 6-5.yaml, 18.yaml (stages, subjects, tiers)
  notes/                  MDX study notes
  lectures/               YAML lecture log
  research/               MDX papers, preprints and reading notes
  projects/               MDX project case studies
  events/                 MDX hackathon / CTF / conference write-ups
  blog/                   MDX posts and vlog entries
  log/study-log.json      Minutes studied per day and subject
  site.yaml               Name, role, SEO, notices, GitHub, analytics flag
  links.yaml              Social handles and URLs (null hides a link)
  now.yaml                Now strip and /now page
  semester.yaml           Current term plan
  calendar.yaml           Public .ics feed URLs
  calendar/               Downloaded .ics files
  journey.yaml            Career timeline milestones
  khaos.yaml              Public-safe Khaos Group data
  campus.yaml             Class history and academic dates
  classes/                Class YAML (lectures, exams, psets, readings)
  portfolio/              Published academic work (Markdown)
public/                   Static assets, brand, OG, papers, fallback data
scripts/                  Generators and fetchers (curriculum, roadmaps, MIT subjects, calendar, brand)
src/
  components/             Astro components and React islands
  content.config.ts       Zod schemas for every collection
  data/                   roadmaps.json, mit-subjects.json (generated snapshots)
  layouts/                BaseLayout: SEO, Open Graph, JSON-LD, theme, header, footer
  lib/                    Curriculum, progress, graph, formatting, URL, content loaders, tasks, activities, notifications
  pages/                  Routes (see Website navigation)
  styles/                 global.css tokens and component styles
discord/                  Optional Khaos Group Discord bot and provisioner
tests/                    Node tests for activities, calendar export, enhancements, tasks, workspace
.github/workflows/        Deploy workflow
```

Important runtime pieces:

- `src/lib/url.ts` — `withBase()` for base-path-safe links and islands reading `import.meta.env.BASE_URL`.
- `src/lib/tasks.ts` — task engine, rubrics and localStorage state.
- `src/lib/activities.ts` — activity model, calendar mapping, manual events, reminders.
- `src/lib/notifications.ts` and `src/lib/notification-routes.ts` — notification bell data and routing.
- `src/components/ActivityPanel.astro` — floating activity panel.
- `src/pages/activity-events.json.ts`, `academic-tasks.json.ts`, `notifications.json.ts` — build-time data endpoints.

---

## Getting started

Requirements: Node.js 20.3+ (developed on Node 24) and npm. Python 3 with PyYAML is needed only for regenerating the curriculum YAML.

```bash
npm install
npm run dev       # http://127.0.0.1:4321
npm run build     # astro check + static build into dist/
npm run preview   # serve dist/ at http://127.0.0.1:4321
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the local dev server on 127.0.0.1. |
| `npm run build` | Type-check with `astro check`, then build the static site to `dist/`. |
| `npm run preview` | Preview the production build locally. |
| `npm run check` | Run `astro check` only. |
| `npm run lint` | Run ESLint over `.astro`, `.ts`, `.tsx` and `.js`. |
| `npm run format` / `format:check` | Prettier write / check. |
| `npm run generate:curriculum` | Re-parse roadmap sources in `scripts/sources/` into `content/curriculum/*.yaml`. Overwrites hand edits in those YAML files. |
| `npm run generate:roadmaps` | Re-parse `scripts/sources/course-6.md` and `course-18.md` into `src/data/roadmaps.json`. Fails if any word of the source is missing. |
| `npm run data:mit` | Refresh `src/data/mit-subjects.json` from FireRoad and MIT Hydrant. |
| `npm run data:calendar` | Download the `.ics` feeds listed in `content/calendar.yaml` into `content/calendar/`. |
| `npm run brand:build` | Rebuild `public/brand/*`, `public/og/*`, favicons and PWA icons from SVG sources. |
| `npm run brand:trace` | Re-trace the K mark from `KHAOS_GROUP.pdf`. |
| `npm run clean:samples` | Remove sample content entries. |
| `npm test` | Run Node tests. |

Configuration: copy `.env.example` to `.env` and set `SITE_URL` and `BASE_PATH`. Both are optional; the build also reads variables from the shell or CI, which take priority.

| Variable | Default | Purpose |
| --- | --- | --- |
| `SITE_URL` | `https://example.com` | Public origin for canonical URLs, Open Graph, RSS, sitemap and JSON-LD. |
| `BASE_PATH` | `/` | Sub-path the site is served from. Use `/` for local dev, a user site or custom domain; use `/<repo-name>` for a GitHub Pages project site. |

Optional integrations: analytics (Plausible or Umami, off by default), GitHub activity (set `githubUsername` and `githubRepo` in `content/site.yaml`), command palette (`Ctrl/Cmd+K`), social links (`content/links.yaml`).

---

## Content and data management

All visitor-facing content lives in `content/` or `public/`. See [`CONTENT_GUIDE.md`](./CONTENT_GUIDE.md) for field-by-field schemas, templates and honesty rules.

- **Blog, research, projects, events, notes** are MDX files. Bodies render through Prose with KaTeX math, syntax-highlighted code, heading anchors and a table of contents.
- **Lectures, study log, links, now, semester, journey, Khaos Group, campus, classes** are YAML/JSON.
- **Curriculum:** edit `content/curriculum/<track>.yaml`. If a file fails validation, the build stops with a message naming the file and field.
- **Career roadmap** (`/roadmap`): edit `scripts/sources/course-6.md` or `course-18.md`, then run `npm run generate:roadmaps`. Every entry renders in source order; nothing is dropped.
- **This semester and calendar** (`/curriculum#schedule`, `/curriculum#calendar`): edit `content/semester.yaml`. The timetable can also be edited in the browser; use "Copy YAML" to write the change back.
- **Academic tasks and workspaces:** runtime state lives in the browser (`localStorage`) because the site has no backend. Publishing work writes Markdown to `content/portfolio/` in the repository.
- **Placeholders:** never invent completions, scores, hours, papers, events, rankings or traction. Use `[TO ADD]`, `null`, empty arrays and zero counts. Mark placeholders with `sample: true`.

---

## Academic scheduling and notifications

The scheduling layer connects four pieces:

1. **Sources:** `content/classes/*.yaml` (exams and due items) and the `.ics` calendars in `content/calendar/` (class meetings, due dates, deadlines).
2. **Notification bell:** `src/lib/notifications.ts` builds a reminder list for the next 90 days. Class files supply exam and due reminders; calendars supply meetings and deadlines. The browser applies "24 hours before" logic because the site is static.
3. **Floating activity panel:** `src/components/ActivityPanel.astro` fetches `/activity-events.json` (build-time output from `src/pages/activity-events.json.ts`) and shows Now / Up next / Coming up from the shared activity model. Academic activities link to class or research destinations; extracurricular events link to their meeting, registration or website URL. Times are shown in Africa/Nairobi.
4. **Command Centre:** `src/components/AcademicCommandCentre.tsx` reads tasks from `/academic-tasks.json.ts` and local state to show scheduled, completed, overdue, failed-review and exempted work.

Data flow: class YAML and research programme records → build-time endpoints (`academic-tasks.json`, `activity-events.json`, `notifications.json`) → browser islands and panels → `localStorage` for task state, submissions, logs, exemptions and custom events.

The research programme feeds research tasks and research-kind activities; class YAML feeds class tasks and class-kind activities. The two data sources are separate and are not synchronized with each other.

---

## Deployment

The workflow is at `.github/workflows/deploy.yml`. It runs on every push to `main`, on a daily schedule (05:23 UTC) and can be started manually.

1. Push this folder to a GitHub repository. If the default branch is not `main`, change the branch name in the workflow.
2. In the repository, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Push to `main`. The workflow installs with `npm ci`, refreshes MIT subject data (`npm run data:mit`), refreshes academic calendar feeds (`npm run data:calendar`), builds with `SITE_URL` and `BASE_PATH` from `actions/configure-pages`, writes `dist/.nojekyll`, uploads `dist/` and deploys it.

`actions/configure-pages` supplies the right base path automatically: empty for a `<user>.github.io` repository or custom domain, and `/<repo-name>` for a project site. Nothing in the code needs to change because links go through `withBase()` in `src/lib/url.ts`.

### Custom domain

1. Add the domain under **Settings → Pages → Custom domain** and configure DNS as GitHub instructs. Enable **Enforce HTTPS** once DNS has propagated.
2. Re-run the workflow. `configure-pages` then reports an empty base path and the custom origin, which become `BASE_PATH` and `SITE_URL`.
3. If you build outside Actions, set `BASE_PATH=/` and `SITE_URL=https://your.domain` explicitly.

### Local check of a project-site build

```bash
SITE_URL=https://yourname.github.io BASE_PATH=/academia-mit npm run build
npm run preview   # open http://127.0.0.1:4321/academia-mit/
```

---

## Development and contribution

Contributions that improve accessibility, usability, responsiveness, reliability and the overall visitor experience are welcome.

When contributing:

1. Keep changes focused and avoid unrelated modifications.
2. Preserve existing content, links and working interactions unless changes are intentional.
3. Test layouts on both mobile and desktop screen sizes.
4. Verify navigation, buttons, contact actions and chatbot interactions.
5. Review your Git diff before committing.
6. Never commit API keys, credentials, access tokens or other sensitive information.

### Suggested Git workflow

```bash
git checkout -b feature/your-change
git add <files-you-changed>
git commit -m "Describe your changes"
git push -u origin feature/your-change
```

### Testing

```bash
npm test                       # Node tests
npm run check                  # Astro type check
npm run lint                   # ESLint
npm run format:check           # Prettier
```

Tests use fictional data and local storage. They do not connect to Cloudflare or any external service.

---

## Roadmap and future development

Completed in the current codebase: curriculum tracker and subject pages; campus and class workspaces; academic task engine and Command Centre; semester timetable and academic calendar; floating activity panel and notification bell; research programme and workspaces; projects, events, blog/vlog; journey and Khaos Group; command palette and search; 3D roadmap mindmap; analytics.

Planned or open items (from the codebase and content, not presented as finished):

- Fill in `[TO ADD]` values in `content/site.yaml`, `content/links.yaml`, `content/now.yaml`, `content/semester.yaml`, `content/journey.yaml` and `content/khaos.yaml`.
- Replace or delete sample files (`content/notes/6-100a.mdx`, `content/lectures/6-100a-lecture-01.yaml`, `content/blog/sample-building-in-public.mdx`, `content/research/sample-research-note.mdx` with `public/papers/sample-research-note.pdf`, `content/projects/sample-backtest-skeleton.mdx`, `content/events/sample-ctf-writeup.mdx`).
- Set `SITE_URL`, `site.yaml: url`, the repository branch in `.github/workflows/deploy.yml`, and enable Pages with GitHub Actions as the source.
- Fill in social handles and email; replace the placeholder in `public/.well-known/security.txt` or delete it.
- Confirm the brand mark is the official Khaos Group logo, or keep the documented original mark.
- Real-device verification of passkey and kiosk flows is not claimed.

### Before you publish

- [ ] `npm run check` and `npm run lint` pass.
- [ ] `npm run build` passes and you have clicked through `npm run preview`.
- [ ] No `[TO ADD]` remains where you have real information.
- [ ] All sample entries are deleted or replaced; no `sample: true` remains unless intentional.
- [ ] No financial terms for Khaos Group and no unauthorized security details appear.
- [ ] `content/site.yaml: url` matches `SITE_URL`.
- [ ] Social URLs in `content/links.yaml` open real profiles.

---

## Credits and contact

- **Author:** Francis Nyoro — self-directed learner in computer science, electrical engineering and mathematics.
- **Location:** Nairobi, Kenya.
- **Email:** frankie.ka0x@gmail.com
- **GitHub:** [github.com/ka-0x](https://github.com/ka-0x)
- **Repository:** [github.com/ka-0x/academia-mit](https://github.com/ka-0x/academia-mit)

Third-party course names, curricula and materials belong to their owners. MIT and other sources are linked with attribution and remain under their own licences (for example CC BY-NC-SA 4.0); course materials are not re-hosted. Fonts: Inter and JetBrains Mono under the SIL Open Font License. KaTeX (MIT), D3 (ISC), Fuse.js (Apache 2.0).

Notices (independence from MIT, Khaos Group, responsible disclosure, credits) are defined in `content/site.yaml` and rendered in the footer, on `/about` and on `/khaos`.

---

**Francis Nyoro**

*Building a career in Quantitative & Security via MIT.*
```

Now I need to verify the README file written. Then git status, commit, push. Let me first check if there are any issues in Markdown maybe. I'll run a quick markdown lint? Not available. Let me at least check git diff.<|end|><|start|> помощник to=run_terminal_command<|channel|>analysis <|constrain|>xml<|message|><rfl:parameter name="command">
cd /home/frankie/Documents/francis-nyoro-career && git status && git diff --stat