# Francis Nyoro | Career Journey

The public learning log, portfolio and build-in-public journal of Francis Nyoro: self-study of the MIT undergraduate curricula for Course 6-3, 6-5, 17 and 18, research notes, project case studies and a public-safe overview of Khaos Group.

This is a **static, front-end-only** Astro site. Every page is pre-rendered at build time and deploys to GitHub Pages with no server. All content lives in `content/` and `public/`. Components do not hard-code facts, numbers or dates.

- **Live content** lives in `content/` as Markdown/MDX and YAML/JSON.
- **No fabricated data**: empty counts are real zeros, missing values say `[TO ADD]`, and placeholder entries are marked `[SAMPLE: delete me]` and excluded from counters.
- **Dark by default**, with a tuned light theme that follows `prefers-color-scheme` until the visitor chooses a theme.

## Stack

Astro 5 · TypeScript · React 19 islands · MDX · Tailwind CSS 4 (base layer) plus a token-driven design system in `src/styles/global.css` · custom Canvas 2D 3D graph renderer (no 3D library) · Fuse.js (command palette) · KaTeX · Fontsource (self-hosted Inter and JetBrains Mono) · Sharp (brand and OG assets).

No UI animation library, no backend, no database, no cookies, no analytics by default.

## Quick start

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
| `npm run generate:curriculum` | Re-parse the roadmap sources in `scripts/sources/` into `content/curriculum/*.yaml`. **This overwrites hand edits in those YAML files.** |
| `npm run generate:roadmaps` | Re-parse `scripts/sources/course-6.md` and `course-18.md` into `src/data/roadmaps.json` for the Career Roadmap pages. Fails if any word of the source is missing. |
| `npm run data:mit` | Refresh `src/data/mit-subjects.json` from FireRoad and MIT Hydrant (the build-time snapshot of current MIT subject data). Runs daily in the deploy workflow. |
| `npm run data:calendar` | Download the `.ics` feeds listed in `content/calendar.yaml` into `content/calendar/` for the academic calendar on `/curriculum`. Keeps the old file if a feed fails. Runs daily in the deploy workflow. |
| `npm run brand:build` | Rebuild `public/brand/*`, `public/og/*`, favicons and PWA icons from the deterministic SVG sources. |

## Project structure

```text
content/
  curriculum/        6-3.yaml, 6-5.yaml, 17.yaml, 18.yaml (stages, subjects, tiers)
  notes/             MDX study notes, shown on the matching subject page
  lectures/          YAML lecture log
  research/          MDX papers, preprints and reading notes
  projects/          MDX project case studies
  events/            MDX hackathon / CTF / conference write-ups
  blog/              MDX posts and vlog entries
  log/study-log.json Minutes studied per day and subject (drives analytics)
  site.yaml          Name, role, SEO description, notices, GitHub, analytics flag
  links.yaml         Social handles and URLs (null hides a link)
  now.yaml           "Now" strip and /now page
  semester.yaml      Current term plan (term, subjects with school and units)
  calendar.yaml      Public .ics feed URLs for the academic calendar
  calendar/          Downloaded .ics files embedded in the calendar section
  journey.yaml       Career timeline milestones
  khaos.yaml         Public-safe Khaos Group architecture, phases and principles
public/
  brand/ og/ favicon.svg icons   Brand assets
  data/github-fallback.json      Static fallback shown when the GitHub API is not configured or fails
  .well-known/security.txt       Placeholder disclosure contact (replace before publishing)
  robots.txt site.webmanifest
scripts/
  generate-curriculum.py         Roadmap parser and generator
  generate-roadmaps.py           Career Roadmap parser and generator
  fetch-mit-subjects.mjs         FireRoad + MIT Hydrant snapshot fetcher
  fetch-calendar.mjs             .ics academic calendar feed fetcher
  build-brand-assets.mjs         SVG/PNG brand asset builder
  sources/                       The supplied roadmap text files
src/
  data/              roadmaps.json, mit-subjects.json (generated snapshots)
  components/        Astro components and React islands
  content.config.ts  Zod schemas for every collection
  layouts/           BaseLayout: SEO, Open Graph, JSON-LD, theme script, header/footer
  lib/               Curriculum merging, progress, graph, formatting, URL and content loaders
  pages/             Routes (see below)
  styles/global.css  Design tokens and component styles
```

### Routes

`/` · `/journey` · `/curriculum` (tracker, `#schedule` timetable, `#calendar` academic calendar) · `/curriculum/[track]` · `/curriculum/[track]/[subject]` · `/roadmap` · `/roadmap/[subject]` · `/semester` · `/lectures` · `/research` · `/research/[slug]` · `/projects` · `/projects/[slug]` · `/events` · `/events/[slug]` · `/blog` · `/blog/[slug]` · `/khaos` · `/links` · `/about` · `/now` · `/style-guide` · `/404` · `/rss.xml` · `/search-index.json` · `/sitemap-index.xml`.

## Editing content

Read [`CONTENT_GUIDE.md`](./CONTENT_GUIDE.md) for field-by-field schemas, copy-paste templates, the sample files to delete and the rules for honest placeholders. In short:

- **Blog, research, projects, events, notes** are MDX files. The body renders through Prose with KaTeX math (`$...$`, `$$...$$`), syntax-highlighted code, heading anchors and a table of contents.
- **Lectures, study log, links, now, semester, journey, Khaos Group** are YAML/JSON.
- **Curriculum**: edit subjects, statuses, hours, problem sets and reflections in `content/curriculum/<track>.yaml`. If a YAML file fails validation, the build stops with a message naming the file and field.
- **Career Roadmap** (`/roadmap`): edit `scripts/sources/course-6.md` or `course-18.md`, then run `npm run generate:roadmaps`. Every entry is rendered in source order and nothing is dropped. Each coded subject links to `/roadmap/<code>`, which shows the roadmap notes plus current MIT data (description, instructors, units, terms, rating, hours) from the snapshot, refreshed live from FireRoad in the browser. Use `npm run data:mit` to refresh the snapshot.
- **This semester and calendar** (`/curriculum#schedule`, `/curriculum#calendar`): edit the term and its subjects (code, title, school, units, note) in `content/semester.yaml`. The timetable on the page can also be edited in the browser; use “Copy YAML” to write the change back to the file. The calendar embeds every `.ics` file in `content/calendar/`; `content/calendar.yaml` lists public feed URLs that `npm run data:calendar` downloads daily. Hydrant and Google Calendar exports can be imported in the browser.

### Placeholders and honesty rules

- Never invent completions, scores, hours, papers, events, rankings or traction.
- `status: not-started`, `date: null`, empty arrays and zero counts are valid and expected.
- Write `[TO ADD]` where a real fact is not available yet.
- Mark placeholder content with `sample: true` (and `[SAMPLE: delete me]` in titles). Sample entries are excluded from Home, Events and journey counters.
- Khaos Group is public-safe only. Do not publish investor terms, valuations, tranches or capital amounts.
- Security write-ups: authorized or retired challenges only, or issues after vendor remediation.

## Configuration

Copy `.env.example` to `.env` and set values as needed. Both files are optional; the build also reads variables from the shell or CI environment, which take priority.

| Variable | Default | Purpose |
| --- | --- | --- |
| `SITE_URL` | `https://example.com` | Public origin used for canonical URLs, Open Graph images, RSS, sitemap and JSON-LD. Set this to your real origin before going live. |
| `BASE_PATH` | `/` | Sub-path the site is served from. Use `/` for local dev, a custom domain or a `<user>.github.io` repository. Use `/<repo-name>` for a GitHub Pages project site. |

The visible site URL and contact details are in `content/site.yaml` and `content/links.yaml`; keep `SITE_URL` and `site.yaml: url` in agreement.

Optional integrations:

- **Analytics**: `content/site.yaml` → `analytics.enabled: true`, `provider: plausible | umami`, `domain: <site-id or domain>`. Cookieless scripts are injected only when enabled. Off by default.
- **GitHub activity**: set `githubUsername` and `githubRepo` in `content/site.yaml`. The Home page then fetches public repo data in the browser with `sessionStorage` caching and falls back to `public/data/github-fallback.json`.
- **Search / command palette**: `Ctrl/Cmd+K` or the header search button. Items come from `/search-index.json` (pages, all subjects, posts, papers, projects, events) plus theme and social actions.
- **Social links**: fill `url` (and optionally `handle`) in `content/links.yaml`. Links with `null` URLs are hidden in the header and footer but listed on `/links` as inactive rows.

## Deploy to GitHub Pages

The workflow is at `.github/workflows/deploy.yml`. It runs on every push to `main` and can be started manually.

1. Push this folder to a GitHub repository. If your default branch is not `main`, change the branch name in the workflow.
2. In the repository, open **Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Push to `main`. The workflow installs with `npm ci`, builds with `SITE_URL` and `BASE_PATH` taken from `actions/configure-pages`, writes `dist/.nojekyll`, uploads `dist/` and deploys it.

`actions/configure-pages` supplies the right base path automatically: empty for a `<user>.github.io` repository or a custom domain, and `/<repo-name>` for a project site. Nothing in the code needs to change because links go through `withBase()` in `src/lib/url.ts` and islands read `import.meta.env.BASE_URL`.

### Custom domain

1. Add the domain under **Settings → Pages → Custom domain** and configure DNS as GitHub instructs. Enable **Enforce HTTPS** once DNS has propagated.
2. Re-run the workflow. `configure-pages` then reports an empty base path and the custom origin, which become `BASE_PATH` and `SITE_URL` for the build.
3. If you build outside Actions, set `BASE_PATH=/` and `SITE_URL=https://your.domain` explicitly.

### Local check of a project-site build

```bash
SITE_URL=https://yourname.github.io BASE_PATH=/francis-nyoro-career npm run build
npm run preview   # open http://127.0.0.1:4321/francis-nyoro-career/
```

## Features at a glance

- **Campus** (`/curriculum`): current semester, class history, schedule, academic calendar and study activities. Class cards link to per-subject pages with notes, lectures, problem sets and resources.
- **Curriculum tracker** (`/curriculum/[track]`): track switcher including **All**; the combined view de-duplicates cross-listed subjects and shows their aliases. Views: stage roadmap (metro-line with stage nodes and subject cards), priority tier view, and analytics. Filters for search, status, level tag, stage and tier are written to the URL so links are shareable.
- **3D roadmap graph** (now on `/roadmap#mindmap`): interactive 3D mindmap of every subject in the Course 6 and Course 18 roadmaps; hover to highlight prerequisites and unlocks.
- **3D roadmap graph** (`/curriculum?view=graph`): a 3D mindmap of the whole Career Roadmap — every subject from the Course 6 and Course 18 roadmaps (154 nodes) and their prerequisite links (275 edges: 109 named in the roadmap notes, 264 listed by the MIT catalog via FireRoad, 98 confirmed by both). Built at build time in `src/lib/roadmap-graph.ts`, laid out with a small force layout in `src/lib/mindmap-layout.ts`, and drawn with a dependency-free Canvas 2D perspective renderer in `src/components/Mindmap3D.tsx`. Hover or focus a node to light up its prerequisites (gold) and the subjects it unlocks (blue); click to pin a node and read its level, roadmaps and stages, units, rating, instructors, roadmap note, direct prerequisites, direct unlocks and total downstream unlocks; search by code or title, filter by roadmap, drag to rotate, scroll or pinch to zoom, Shift-drag or right-drag to pan, arrow keys / + / − / 0 for keyboard control; a collapsed table lists all 154 subjects with prerequisites and unlocks. Reduced motion is respected.
- **Subject pages**: status, level, stage, prerequisites, topics, why it matters, resources, notes, lecture checklist, problem-set log, reflections and logged hours. Shared codes link to the cross-listed subject.
- **Analytics**: a 20-week activity heatmap, weekly bar chart, streak, totals and milestones computed only from `content/log/study-log.json`. Hours in the study log are never added to `hoursLogged` in curriculum YAML.
- **Tier view**: priorities per track with “not started” flags. Course 17 has no tier list in the source, so none is shown or invented.
- **Research**: status badges, abstract, PDF preview dialog (only if `pdf` is set), arXiv / Scholar / DOI links, BibTeX block with copy button, and prev/next navigation.
- **Projects**: tag and text filters as a React island, URL state (`?tag=` / `?q=`), case-study pages with optional cover, repository and demo links.
- **Events**: timeline plus cards, and write-up pages with format, team, result and disclosure notice.
- **Blog & vlog**: list and detail pages, reading time, table of contents, tags, prev/next links, RSS at `/rss.xml`, and click-to-load `youtube-nocookie.com` video embeds.
- **Command palette**: `Ctrl/Cmd+K`, fuzzy search over the whole site, keyboard navigation, theme toggle and social actions.
- **Accessibility and performance**: skip link, semantic landmarks, visible focus styles, `aria-current`, labelled controls, dialog semantics for the PDF preview, table alternative for the graph, short island hydration, lazy D3 import, and full `prefers-reduced-motion` support. Fonts are self-hosted; no third-party requests occur until a visitor plays a video, opens GitHub activity or analytics is enabled.

## Design and brand assets

Tokens live at the top of `src/styles/global.css`: charcoal `#0D0D0D` (dark background), deep navy `#0F2A4A`, gold `#F2C230`, antique gold `#B8892B` and bronze `#B07A3A`. Dark is the default; light uses a warm off-white and a darker gold ink for small text. See `/style-guide` for live specimens.

**Brand:** the K mark is traced from page 1 of the supplied `KHAOS_GROUP.pdf` (the embedded 600×600 JPEG) by `scripts/trace-khaos-logo.py` into `public/brand/khaos-k-mark.svg`. Variants (gold-on-dark, navy-on-light, monochrome, rounded) are generated by `scripts/build-brand-assets.mjs`. No MIT logo is used anywhere. To re-trace, run `npm run brand:trace`; to rebuild assets, run `npm run brand:build`.

## Notices

- **Independence from MIT.** Francis Nyoro is a self-directed learner following publicly available MIT OpenCourseWare materials and curriculum structures. This site and Khaos Group are independent and are not affiliated with, endorsed by or sponsored by MIT. No degree, enrollment or credential from MIT is claimed or implied.
- **Khaos Group.** An independent venture in formation. Goals, timelines and business lines are plans, not results. Nothing here is an offer or solicitation of securities or fund interests. No fund is accepting capital and no regulated financial services are provided. Investor terms, valuations, tranches and capital amounts are not published.
- **Responsible disclosure.** Security work described is authorized only. Write-ups cover retired or permitted challenges, or issues after vendor remediation. No live exploit code against real systems is published and no exploits are sold or promoted.
- **Credits and licences.** Third-party course names, curricula and materials belong to their owners. MIT OpenCourseWare and other sources are linked with attribution and remain under their own licences (for example CC BY-NC-SA 4.0); course materials are not re-hosted. Fonts: Inter and JetBrains Mono under the SIL Open Font License. KaTeX (MIT), D3 (ISC), Fuse.js (Apache 2.0).

The same notices appear in the footer, on `/about` and on `/khaos`.

## Before you publish

- [ ] Set `SITE_URL`, `site.yaml: url`, the repository branch in `.github/workflows/deploy.yml`, and enable Pages with GitHub Actions as the source.
- [ ] Replace or delete the marked sample files: `content/notes/6-100a.mdx`, `content/lectures/6-100a-lecture-01.yaml`, `content/blog/sample-building-in-public.mdx`, `content/research/sample-research-note.mdx` (with `public/papers/sample-research-note.pdf`), `content/projects/sample-backtest-skeleton.mdx`, `content/events/sample-ctf-writeup.mdx`. See `CONTENT_GUIDE.md`.
- [ ] Fill in social handles and email in `content/links.yaml`; replace the placeholder in `public/.well-known/security.txt` or delete the file.
- [ ] Fill in `content/now.yaml`, `content/semester.yaml`, `content/journey.yaml` and the `[TO ADD]` Khaos Group phases.
- [ ] Confirm the brand mark is the official Khaos Group logo, or keep the documented original mark.
