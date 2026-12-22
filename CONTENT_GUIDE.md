# Content Guide

Everything a visitor reads comes from `content/` or `public/`. This guide covers each file type, the fields that are checked at build time, and the rules that keep the site honest.

If a file is invalid, the build stops with:

```text
[content] content/<path> is invalid:
  - <field>: <reason>
```

Fix the field named in the message. Run `npm run dev` while editing; changes reload in the browser.

## Quick cheat sheet: publish new content

Do these in order. Each step is a file edit; the build validates everything.

1. **Add a blog post or vlog.** Create `content/blog/<slug>.mdx` with `title`, `description`, `date` and a body. It appears on `/blog` and in RSS. Tag with `khaos` to also list it under Public updates on `/khaos`.
2. **Add a research note or paper.** Create `content/research/<slug>.mdx` with `title`, `description`, `date`, `status`. Set `pdf` to a path under `public/papers/` to enable the preview dialog.
3. **Add a project case study.** Create `content/projects/<slug>.mdx` with `title`, `description`, `date`. Optional `cover`, `repo`, `demo`.
4. **Add an event or CTF write-up.** Create `content/events/<slug>.mdx` with `title`, `description`, `date`, `format`. Mark `sample: true` only for placeholders.
5. **Add a study note.** Create `content/notes/<slug>.mdx` with `title`, `description`, `date`. It shows on the matching subject page when its slug matches a subject id.
6. **Log a lecture.** Add an entry to `content/lectures.yaml` (or a new file in `content/lectures/`) with `date`, `subject`, `topic`, `minutes`.
7. **Mark a subject completed or in progress.** Edit `content/curriculum/<track>.yaml`: set `status`, `startedOn`, `completedOn`, `hoursLogged`, `problemSets`, `reflections` for that subject. Run `npm run build` to validate.
8. **Log study time.** Add a dated entry to `content/log/study-log.json` with `subject` and `minutes`. Analytics recompute from this file only.
9. **Update the “now” strip.** Edit `content/now.yaml`.
10. **Update Khaos Group.** Edit `content/khaos.yaml` (public-safe only: no investor terms, valuations, tranches or capital amounts).
11. **Commit and push.** `git add -A && git commit -m "content: ..."` then push to `main`. GitHub Actions builds and deploys.

Before publishing, delete or replace the sample files listed in the Placeholders table below and fill in `[TO ADD]` values.

## Ground rules

1. **Do not invent content.** No made-up grades, scores, rankings, hours, paper acceptances, event results, revenue, users or partnerships. If a fact is not known yet, write `[TO ADD]` or leave it `null`.
2. **Empty is truthful.** `status: not-started`, `date: null`, `hoursLogged: 0` and `[]` are valid. Counters computed from the files are real zeros until you log real work.
3. **Sample entries are placeholders.** Set `sample: true` and keep `[SAMPLE: delete me]` in the title. Sample entries are excluded from Home, Events and journey counters. Delete or replace them before publishing.
4. **Dates** are `YYYY-MM-DD` and are formatted in UTC. A `null` date shows a fallback such as “Date to add”.
5. **Links** must be full `https://…` URLs (or `mailto:` where noted). Use `null` for a missing link; do not use `#` or example URLs.
6. **Khaos Group is public-safe.** Never add investor terms, valuations, tranches, capital amounts, fundraising targets or cap tables.
7. **Security work is authorized only.** Write-ups cover retired or permitted challenges, or issues after vendor remediation. No live exploit code against real systems.

## Semester timetable and academic calendar

Both live under the tracker on `/curriculum` (and the timetable also shows on `/semester`).

- **Timetable: `content/semester.yaml`.** `term` is the term name, for example `Early Spring`. Each entry under `subjects` takes `code`, `title`, `school`, `units` and optional `note`:

  ```yaml
  term: "Early Spring"
  subjects:
    - code: "6.100A"
      title: "Introduction to Computer Science Programming"
      school: "MIT"
      units: 6
      note: "Optional note"
  ```

  The total units and subject count are computed from this file. On the page you can edit rows in the browser (saved in that browser only) and copy the matching YAML back into `content/semester.yaml` to make the change permanent.
- **Academic calendar: `content/calendar/*.ics`.** Every `.ics` file in that folder is embedded in the page. To refresh a public feed automatically, add it to `content/calendar.yaml` (`id`, `label`, `url`); `npm run data:calendar` downloads it into `content/calendar/<id>.ics`, and the deploy workflow runs it daily. Put only public URLs there: the downloaded file is committed. Private calendar files (Hydrant or Google Calendar exports) can be imported in the browser and stay there.

### Placeholders

| Where | Convention |
| --- | --- |
| Titles / text | `[TO ADD]` or `[TO ADD] — what is missing` |
| YAML fields that allow it | `null` (renders an honest empty state) |
| Sample files | `sample: true` + `[SAMPLE: delete me]` in the title |
| Sample files to delete or replace | `content/notes/6-100a.mdx`, `content/lectures/6-100a-lecture-01.yaml`, `content/blog/sample-building-in-public.mdx`, `content/research/sample-research-note.mdx` with `public/papers/sample-research-note.pdf`, `content/projects/sample-backtest-skeleton.mdx`, `content/events/sample-ctf-writeup.mdx` |

## MDX collections

Blog, research, projects, events and notes are MDX files under their folder. The body supports GitHub-flavoured Markdown, tables, footnotes, code blocks with Shiki highlighting and KaTeX math:

```mdx
Inline math: $e^{i\pi} + 1 = 0$

$$
\frac{\partial V}{\partial t} + \frac{1}{2}\sigma^2 S^2 \frac{\partial^2 V}{\partial S^2} + rS\frac{\partial V}{\partial S} - rV = 0
$$
```

Markdown headings `##` and `###` become the table of contents and get anchor links. A code block gets a copy button. Do not add an `h1` in the body; the title frontmatter renders it.

### Blog and vlog — `content/blog/<slug>.mdx`

The file path becomes the URL: `content/blog/my-first-post.mdx` → `/blog/my-first-post`.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | yes | Page and card title. |
| `description` | string | yes | Summary for cards, RSS and meta description. |
| `date` | date | yes | Publish date. |
| `updated` | date or null | no | Shown in the post sidebar when set. |
| `tags` | string[] | no | Shown as tags. Posts tagged `khaos` (see `khaos.yaml: updatesTag`) also appear under Public updates on `/khaos`. |
| `format` | `text` \| `vlog` | no | Default `text`. Use `vlog` for a video post. |
| `video` | URL or null | no | YouTube URL (watch, youtu.be, shorts or embed). The player uses `youtube-nocookie.com` and loads only after a click. |
| `featured` | boolean | no | Reserved for highlighting. |
| `draft` | boolean | no | `true` hides the post from the list, routes, RSS and search. |
| `sample` | boolean | no | `true` marks a placeholder and excludes it from Home counters. |

```mdx
---
title: "What I studied this week"
description: "A short note on linear algebra and the first problem set."
date: 2027-01-10
tags: ["study-log", "18.06"]
format: "text"
draft: false
sample: false
---

## What changed

Two lectures and half of a problem set. The hard part was not the computation.

## Next

Finish the problem set and write down where I got stuck.
```

For a vlog, set `format: "vlog"` and `video: "https://www.youtube.com/watch?v=VIDEO_ID"`. Do not paste iframe embed code into the body.

### Research — `content/research/<slug>.mdx`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | yes | Paper or note title. |
| `abstract` | string | yes | Shown on cards, the detail page and in schema.org metadata. |
| `status` | `draft` \| `preprint` \| `published` | yes | Say exactly what it is. Never use `published` for a draft. |
| `date` | date | yes | Date on the entry. |
| `tags` | string[] | no | Topic tags. |
| `pdf` | path or URL, or null | no | A site path like `/papers/my-paper.pdf` (file in `public/papers/`) or a full URL. Enables the **Preview PDF** dialog and an “Open in new tab” link. |
| `arxiv` | URL or null | no | arXiv abstract page. |
| `scholar` | URL or null | no | Google Scholar link. |
| `doi` | string or null | no | Bare DOI (`10.1234/abc`) or a full `https://doi.org/…` URL. A bare DOI is linked through `doi.org`. |
| `bibtex` | string or null | no | Raw BibTeX, shown in a block with a copy button. |
| `featured` | boolean | no | Prefer this entry on the Home page. |
| `sample` | boolean | no | Placeholder flag. |

```mdx
---
title: "[TO ADD] Working title"
abstract: "One paragraph that states the question, method and what is (not yet) known."
status: "draft"
date: 2027-01-15
tags: ["quant"]
pdf: null
arxiv: null
scholar: null
doi: null
bibtex: |
  @misc{nyoro2027,
    author = {Nyoro, Francis},
    title = {Working title},
    year = {2027},
    note = {Draft}
  }
sample: false
---

## Question

[TO ADD]

## Method

[TO ADD]
```

Only attach a PDF, arXiv, Scholar or DOI link when the real item exists publicly. A draft can have `pdf: null` and no links.

### Projects — `content/projects/<slug>.mdx`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | yes | Project name. |
| `summary` | string | yes | One or two sentences for cards and meta description. |
| `tags` | string[] | yes | At least one. Drives the filter chips on `/projects`. |
| `date` | date | yes | Project date shown on the card. |
| `status` | `planned` \| `active` \| `shipped` \| `archived` | yes | Use `shipped` only for finished, working projects. |
| `repo` | URL or null | no | Public repository. |
| `demo` | URL or null | no | Live demo. |
| `cover` | path or URL, or null | no | For example `/images/projects/my-cover.png` (file in `public/images/projects/`). |
| `tech` | string[] | no | Shown in the sidebar and card footer. |
| `featured` | boolean | no | Prefer this project on the Home page. |
| `sample` | boolean | no | Placeholder flag. |

Suggested body sections: **Problem**, **Approach**, **Result**, **Limits**, **What I would change**. State real results only; “not yet evaluated” is a valid result.

### Events — `content/events/<slug>.mdx`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | yes | Event or write-up title. |
| `date` | date or null | no | Event date. `null` is allowed and shows “Date to add”. |
| `endDate` | date or null | no | Optional end date for multi-day events. |
| `category` | `hackathon` \| `ctf` \| `conference` \| `other` | yes | Shown as a badge. CTF events with `sample: false` count toward the Home “CTF events” stat. |
| `format` | `online` \| `in-person` \| `hybrid` | no | Default `online`. |
| `team` | string or null | no | Team name or “Solo”. |
| `result` | string or null | no | Your real placement or outcome. Leave `null` if not recorded. |
| `externalUrl` | URL or null | no | Official event or scoreboard page. |
| `tags` | string[] | no | Topic tags. |
| `sample` | boolean | no | Placeholder flag. |

Write-ups must follow the responsible-disclosure notice. Do not publish live flags, credentials or exploit code against real systems.

### Study notes — `content/notes/<name>.mdx`

Notes render on the subject page whose code or alias matches `course`. They are matched on the base code, so `6.100A`, `6.100B` and aliases resolve correctly (`baseCode` strips trailing letters).

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | yes | Note title. |
| `course` | string | yes | Subject code, e.g. `6.100A`. Must match a curriculum code or alias. |
| `date` | date | yes | Date written. |
| `updated` | date or null | no | Optional. |
| `summary` | string | no | Short description. |
| `sample` | boolean | no | Placeholder flag. |

```mdx
---
title: "6.100A — Lecture 1 notes"
course: "6.100A"
date: 2027-01-08
summary: "What computation is, and the first cost model."
sample: false
---

## Key idea

[TO ADD]
```

## YAML and JSON content

### Lectures — `content/lectures/<file>.yaml`

One lecture per YAML file. Entries with a matching `course` code appear as a checklist on that subject page and in `/lectures`.

```yaml
# Remove sample: true when this becomes a real record.
course: "6.100A"          # code or alias in the curriculum
lecture: 1                 # number or string
title: "Lecture 1 — What is computation?"
date: null                 # YYYY-MM-DD once completed, or null
link: null                 # https://… (for example the OCW lecture page)
notes: "notes/6-100a.mdx"  # optional path under content/, or null
provider: "MIT OpenCourseWare"
sample: true
```

Use `sample: true` only for placeholders. Real entries should have `sample: false` or omit it, and a real `date` when the lecture is done.

### Study log — `content/log/study-log.json`

A JSON array. Every entry adds minutes to the analytics heatmap, weekly chart, streak and hours totals on the curriculum Analytics tab.

```json
[
  { "date": "2027-01-08", "subject": "6.100A", "minutes": 45, "note": "Lecture 1 and exercises." },
  { "date": "2027-01-08", "subject": "18.01", "minutes": 30, "note": "Problem set 1, part A." }
]
```

| Field | Type | Notes |
| --- | --- | --- |
| `date` | string | `YYYY-MM-DD`. |
| `subject` | string | Subject code or alias; used to label the entry. |
| `minutes` | integer | 1–1440. |
| `note` | string | Optional. Defaults to empty. |

Leave the file as `[]` until you have real study time to log. Do not add synthetic minutes to make charts look active.

Progress shown in the tracker comes from `status` in the curriculum YAML. `hoursLogged` on a subject is a separate manual number. Analytics charts use only the study log and never add the two together.

### Site settings — `content/site.yaml`

```yaml
name: "Francis Nyoro"
shortName: "Francis Nyoro"
role: "…"
tagline: "…"
description: "…"
url: "https://example.com"     # must match SITE_URL
location: "Nairobi, Kenya"
githubUsername: null           # set both to enable GitHub activity on Home
githubRepo: null
contactEmail: null             # email or null
analytics:
  enabled: false               # true loads a cookieless script behind this flag
  provider: "plausible"        # plausible | umami
  domain: null                 # Plausible domain or Umami website id
notices:
  mit: "…"
  khaos: "…"
  security: "…"
  credits: "…"
```

The four notices are rendered in the footer, on `/about` and on `/khaos`. Edit them in all one place (this file).

### Links — `content/links.yaml`

Each social has `id`, `label`, `icon`, `handle` and `url`. **Use `null` for the URL when you do not have a profile yet.** A social with a `null` URL is hidden in the header and footer; on `/links` it appears as a dashed, unclickable row marked “[TO ADD]”. Supported icon names are in `src/components/Icon.astro` (`linkedin`, `github`, `x`, `scholar`, `youtube`, `globe`, `terminal`, `flag`, `rss`, …).

Set `contact.email` (or `site.yaml: contactEmail`) to show an email link on `/links` and in structured data. `contact.location` appears on the contact card.

### Now — `content/now.yaml`

```yaml
updated: null                  # YYYY-MM-DD when you last edited this
focus: null                    # short line for the Now strip and /now
currentSubjects: []            # subject codes, e.g. ["6.100A", "18.01"]
currentProject: null           # shown in the Now strip
latestLog: null                # one-line latest log
reading: []                    # list of book / paper titles
location: "Nairobi, Kenya"
```

`null` or empty values render honest empty states such as “Not set yet”.

### Semester — `content/semester.yaml`

```yaml
term: null                              # e.g. "Spring 2027 (self-study)"
academicNote: "Self-study of the MIT curriculum"
hoursTarget: null                       # number of hours or null
subjects:
  - code: null                          # curriculum code or null
    title: "[TO ADD] Subject title"
    goal: null
weeklyPlan:
  - day: "Monday"
    focus: "[TO ADD]"
    hours: null
goals:
  - text: "[TO ADD]"
    done: false
```

The `/semester` page shows an empty state when `subjects` is empty. Hours shown there come from the study log for the current week; no weekly totals are invented.

### Journey — `content/journey.yaml`

Milestones appear as a timeline on `/journey`. Dates can be `null` (“Date to add”). Use `category`: `learning`, `venture`, `research` or `event`. `link` is an optional internal path (`/blog/...`, `/research/...`) or URL.

```yaml
milestones:
  - id: "phase-0-start"
    date: null
    category: "venture"
    title: "Start of Phase 0 for Khaos Group"
    summary: "A public log, research habits and the first foundations."
    details:
      - "[TO ADD] detail"
    link: "/khaos"
```

### Khaos Group — `content/khaos.yaml`

Public-safe overview only. Fields: `name`, `status`, `tagline`, `summary`, `layers[]` (`id`, `title`, `subtitle`, `businesses[]` with `name` and nullable `description`), `phases[]` (`id`, `name`, `title`, `status`: `in-progress` | `not-started` | `complete`; `outline`: `solid` | `dashed`; `summary`; `gates[]`; `activities[]`), `principles[]` and `updatesTag` (default `khaos`).

```yaml
phases:
  - id: 1
    name: "Phase 1"
    title: "[TO ADD]"
    status: "not-started"
    outline: "dashed"        # use "solid" only for the phase that is beginning now
    summary: "[TO ADD] — public-safe description."
    gates: ["[TO ADD]"]
    activities: ["[TO ADD]"]
```

Phase 0 is interactive and selected by default on `/khaos`; later phases remain dashed until their gates are defined. Do **not** add investor terms, valuations, tranches, capital amounts or investor-only detail.

### Curriculum — `content/curriculum/<track>.yaml`

Tracks: `6-3`, `6-5`, `17`, `18`.

**Warning:** `npm run generate:curriculum` rebuilds these four files from the roadmap text files in `scripts/sources/` and resets hand-added `status`, `hoursLogged`, `problemSets`, `reflections`, `notes` and dates. Only run it when you intend to replace the YAML from the sources, and keep a backup of your progress first.

To track progress, edit the subject entries directly:

```yaml
- id: "6-100a"            # stable id used in URLs and links
  code: "6.100A"
  title: "…"
  kind: "course"          # or "area" for a knowledge area
  level: "C"              # E Essential, C Core, A Advanced, S Specialization, O Optional
  status: "not-started"   # not-started | in-progress | completed | paused
  startedOn: null         # YYYY-MM-DD or null
  completedOn: null
  hoursLogged: 0
  tier: null              # 1–3 or null
  stageId: 4
  stages: [4]
  prerequisites: ["6-101"]
  problemSets:
    - label: "Problem Set 1"
      status: "not-started"   # not-started | in-progress | completed
      date: null
      link: null
  reflections:
    - date: 2027-01-08
      text: "What was hard, what changed in how I think about it."
```

- **Progress** is computed from `status`: a subject is completed only when `status: completed`. Nothing is pre-completed.
- **Prerequisites** drive the graph and the “Unlocks” / “Requires” relations. Codes must match another subject's `code` or alias; references to subjects outside the roadmap stay as plain text.
- **Cross-listed subjects** (for example `24.04[J]` and `17.01[J]`, `15.302[J]` and `17.045[J]`, `18.C06` and `18.06`) are merged in the combined view. Keep `aliases` intact so both codes find the same page.
- **Tiers** live under `tiers:` per track. Course 17 has no tier list in the source; leave `tiers: {}` rather than inventing one.
- **Knowledge areas** (`kind: area`) are not counted as subjects and have no status.
- **Stage `reviewCourses`** are codes for review material shown with a stage, not extra subjects.

## Assets

| What | Where | Notes |
| --- | --- | --- |
| PDFs | `public/papers/` | Reference as `pdf: "/papers/file.pdf"`. The base path is added automatically. `sample-research-note.pdf` is a labelled placeholder used by the sample research entry to demonstrate the preview dialog; delete it with that entry. |
| Project covers | `public/images/projects/` | Reference as `cover: "/images/projects/file.png"`. |
| Other images in MDX | `public/images/` | Use `![Alt text](/images/example.png)`. Write real alt text. |
| Open Graph image | `public/og/default.png` | 1200×630. Rebuild with `npm run brand:build` after editing the SVG source. |
| Brand marks | `public/brand/` | Original geometric K mark; see the note in `README.md`. |
| Disclosure contact | `public/.well-known/security.txt` | Replace the placeholder and expire date, or delete the file. |

Prefer `.webp` or compressed `.png` for large images and keep covers near 1200×675. Do not commit large PDFs you do not own; link to the public location instead.

## Publishing checklist

1. `npm run check` and `npm run lint` pass.
2. `npm run build` passes and you have clicked through `npm run preview`.
3. No `[TO ADD]` remains where you have real information.
4. All sample entries are deleted or replaced; no `sample: true` remains unless intentional.
5. No financial terms for Khaos Group and no unauthorized security details appear.
6. `content/site.yaml: url` matches `SITE_URL`.
7. Social URLs in `content/links.yaml` open real profiles.
