# Early Spring 2027 Research-Grade Project Programme — Implementation Audit

**Status:** Audit only. No application code, curriculum data, calendar data or project specification has been changed. No commits or pushes were made.

**Scope:** The implemented programme in `content/projects/*.mdx` (17 new projects plus 3 preserved capstones and 1 sample), `src/content.config.ts`, `src/lib/project-registry.ts`, `src/pages/projects/*`, `src/components/ProjectFilter.tsx`, and the notification/activity routing in `src/lib/notifications.ts` and `src/lib/activities.ts`.

**Baseline:** `docs/early-spring-2027-project-programme-proposal.md` (approved proposal), subject to the corrections already recorded in `docs/capstone-academic-placement-audit.md`.

---

## Executive verdict

**CONDITIONALLY APPROVED**

The implementation is structurally sound: all 17 projects render, project detail pages and filters work, the content schema validates, the production build succeeds (697 pages), and all 42 tests pass. No project is falsely marked completed or mastered (all are `Upcoming`, progress 0). The routing code for project notifications is correct and tested.

However, several substantive issues must be corrected before the programme can be confidently started: Early Spring 2027 is still overloaded with 8 overlapping projects; 16 of 17 projects have no structured deliverables in front matter; the flagship specification is too thin; several projects overstate their mathematical and EECS prerequisites; and project milestones are not represented as calendar events, so project notifications never fire. These are listed in Section 6.

---

## 1. Academic quality

The programme is academically serious and well differentiated. Each of the 17 projects has a research question, learning objectives, knowledge applied/acquired, technical specification, research methodology, milestones, assessment rubric and a curated resource library. Research methodology is present for all projects, and several (Monte Carlo, cache microbenchmark, static scanner, memory-safety lab) specify error analysis, repetitions, false-positive evaluation or baselines.

Substantive weaknesses:

1. **Mathematical overclaims.** Seven projects list subjects not available in their placement period:
   - `monte-carlo-simulation-toolkit`: 18.01, 18.02, 18.05 (only 6.100 probability is available in Early Spring 2027).
   - `graph-network-analysis-tool`: 6.1200, 18.01, 18.06.
   - `mechanics-trajectory-simulator`: 18.01, 18.02 (only 8.012 vectors are available).
   - `materials-property-calculator`: 18.01, 18.02.
   - `model-fitting-toolkit`: 18.01, 18.02, 18.06, 18.05 (only 6.100 is available in Summer 2027).
   - `hardware-measurement-lab`: 18.01, 18.02, 18.05.
   - `ds-algo-harness`: 6.1200, 18.01.
   These subjects must be removed from the "knowledge applied" lists or the projects moved to later sessions. The core scope of each project does not need them.
2. **Unsupported subject reference.** `digital-logic-toolkit` lists `6.004`, which is not in the repository schedule. `ENGR 40M` and `6.1903` cover the needed material.
3. **Thin flagship specification.** `integrated-reliability-portfolio` has a one-line technical specification ("Integrate components, build cross-component tests, run experiments and report") and a one-line methodology. It does not yet define a unified architecture, component interfaces, an integration experiment plan, cross-component test matrix, reproducibility procedure or quantitative analysis plan. The research question is good; the engineering plan is not.
4. **Duration/session mismatch.** Five projects carry 6-8 week durations but are scheduled in weeks that overrun their session: `mechanics-trajectory-simulator` (weeks 9-14), `digital-logic-toolkit` (weeks 10-15), `materials-property-calculator` (weeks 11-16, scope is 2 weeks), `c-memory-safety-lab` (weeks 12-17), `cache-microbenchmark` (weeks 13-18). `ds-algo-harness` (6-8 weeks) is scheduled in a 4-week IAP. `memory-safety-research-instrument` (10-12 weeks) is scheduled in Summer 2027 but needs subjects taught during Summer 2027.
5. **Overlapping Early Spring load.** Eight projects overlap in Early Spring 2027 (weeks 5-18). The `priority` field (core/recommended/optional/deferred/flagship) distinguishes them, but the calendar contains no project milestone events, so they read as simultaneous compulsory commitments.
6. **Deliverables not structured.** Only `number-system-toolkit` has a `deliverables` array in front matter. The other 16 list deliverables only in body text, so the "Main deliverables" box is empty on their detail pages and cards.
7. **Inconsistent EECS subject coding.** `monte-carlo-simulation-toolkit` uses the full course title ("6.100 Introduction to Computer Science and Programming in Python") while every other project uses the code ("6.100").

The four earlier capstones (`small-interpreter`, `cache-aware-matrix-kernel`, `authorized-timing-measurement-framework`) are preserved, not marked completed, and correctly related via `relatedProjects`. They are less specified (no `researchQuestion`, no `resources`), which is acceptable for advanced capstones but should be noted.

---

## 2. Project-by-project findings

| Project | Academic quality | Prerequisites | Research rigour | Implementation | Verdict |
|---|---|---|---|---|---|
| number-system-toolkit | Strong; foundational | Realistic (6.100, 6.1903, 6.001, CS106B) | Good (boundaries, 0.1, round-trip) | Full (deliverables, resources, routing) | Approved |
| monte-carlo-simulation-toolkit | Strong | Overstated (18.01/18.02/18.05) | Good (CLT, standard errors, variance reduction) | Renders; no structured deliverables | Approved with corrections |
| graph-network-analysis-tool | Good | Overstated (6.1200, 18.01, 18.06) | Adequate (representation, runtime) | Renders; no structured deliverables | Approved with corrections |
| tiny-language-evaluator | Strong | Realistic (6.001 env model) | Good (scope/binding tests) | Renders; no structured deliverables | Approved |
| mechanics-trajectory-simulator | Good | Overstated (18.01, 18.02) | Adequate (step size, energy drift) | Renders; duration overruns term | Approved with corrections |
| digital-logic-toolkit | Good | Unsupported (6.004) | Adequate (truth tables, gate libs) | Renders; duration overruns term | Approved with corrections |
| materials-property-calculator | Adequate | Overstated (18.01, 18.02) | Weak (2-week scope, 6-8 week slot) | Renders; no structured deliverables | Approved with corrections |
| c-memory-safety-lab | Strong | Overstated (6.1910) | Good (sanitizers, threat model, CTF) | Renders; duration overruns term | Approved with corrections |
| cache-microbenchmark | Strong | Overstated (6.1910, 6.5900) | Good (warm-up, frequency, noise) | Renders; duration overruns term | Approved with corrections |
| secure-c-scanner | Good | Realistic (6.1903, 6.100) | Good (false positives/negatives) | Renders; no structured deliverables | Approved |
| ds-algo-harness | Good | Overstated (6.1200); 6-8 weeks in 4-week IAP | Adequate (asymptotic vs measured) | Renders; no structured deliverables | Approved with corrections |
| model-fitting-toolkit | Strong | Overstated (18.01/18.02/18.06/18.05) | Good (conditioning, validation) | Renders; no structured deliverables | Approved with corrections |
| reproducible-experiment-harness | Strong | Realistic (6.100, 6.001) | Good (leakage, seeds, audit trail) | Renders; no structured deliverables | Approved |
| cross-language-numerical-audit | Strong | Realistic (6.100, 6.1903) | Good (representation differences) | Renders; no structured deliverables | Approved |
| hardware-measurement-lab | Good | Overstated (6.1910, 18.01/18.02/18.05) | Adequate (calibration, uncertainty) | Renders; no structured deliverables | Approved with corrections |
| memory-safety-research-instrument | Strong | Realistic after Summer 2027 | Good (defined research question, baseline) | Renders; schedule infeasible | Approved with corrections |
| integrated-reliability-portfolio | Good (question) | Realistic prerequisite set | Weak (thin integration plan) | Renders; schedule infeasible (Spring 2028) | Conditionally approved |

Earlier capstones: `small-interpreter`, `cache-aware-matrix-kernel`, `authorized-timing-measurement-framework` are preserved, status `Upcoming`, progress 0, not duplicated. Their research rigour is good (roofline, timing methodology). No `researchQuestion` or `resources` fields, which is acceptable but noted.

---

## 3. Calendar and workload

- **No false IAP identification.** `content/campus.yaml` correctly places IAP 2027 at 26 Apr – 23 May 2027. `number-system-toolkit` is scheduled in the inter-semester break plus the first 3 weeks of IAP, which is consistent.
- **Existing course dates unchanged.** The programme adds project metadata only; no course, term or calendar record was modified.
- **Workload is unrealistic as catalogued.** Early Spring 2027 lists 8 projects with overlapping week ranges (5-18) alongside 75 units of coursework and 2 h/day of research. The `priority` field distinguishes core/recommended/optional/deferred, but nothing in the calendar enforces that distinction.
- **Prerequisite conflicts.** `c-memory-safety-lab` (starts week 12) requires `number-system-toolkit` (completes IAP 2027). `cache-microbenchmark` (starts week 13) requires `c-memory-safety-lab`. `memory-safety-research-instrument` requires 6.1010/6.1200, taught during Summer 2027. `integrated-reliability-portfolio` (Spring 2028) requires `cache-microbenchmark`, which is scheduled for Summer 2028.
- **No project milestones in the calendar.** The ICS files contain research (Q/S) blocks but no project milestone events. `notification-routes.ts` and `activities.ts` can route project items, but no project item is ever produced, so project notifications never fire and `projectId` is never set on activities.
- **No false completion.** All 17 projects are `status: Upcoming`, `progress: 0`. The four earlier capstones are also `Upcoming`, progress 0. No mastery is claimed.

---

## 4. Flagship project

`integrated-reliability-portfolio` has a clear and appropriate research question ("How do numerical representation, memory safety and measurement reliability interact in a computational system?") and a realistic prerequisite set. However, its technical specification, methodology, milestones and deliverables are one-line placeholders. It does not yet define:

- A unified architecture and component interfaces.
- A cross-component test matrix.
- An integration experiment with controlled variables and metrics.
- A reproducibility procedure.
- A quantitative analysis plan.
- A defensible final research report structure.

As implemented, it reads as a collection of earlier projects rather than a genuine integration study. This is the largest single academic gap in the programme.

---

## 5. Software implementation

- **Tests:** `npm test` — 42 passed, 0 failed (node:test, ~7.7 s).
- **Build:** `npm run build` (`astro check && astro build`) — succeeded, 697 pages, ~22 s. Only deprecation/unused-variable warnings; no errors.
- **Rendering:** All 17 projects render on `/projects` and `/projects/[slug]`. Detail pages resolve prerequisites and related projects to links. Resource libraries render grouped by priority.
- **Filters/status:** `ProjectFilter.tsx` filters by status, level, category, priority, discipline and tags; uses the site base path for links and covers.
- **Base path:** `withBase` and `${base}` are used in detail pages and filters; navigation is base-path aware.
- **Notifications/activities:** Routing logic is correct and covered by tests. However, no project milestones exist in calendar data, so project routing is never exercised in practice.
- **Regressions:** None detected. Existing academic functionality (calendar export, tasks, activities, research plans) remains intact; tests pass.
- **Not verified:** Responsive layout behaviour was not exercised in a browser; only the production build was run. Runtime UI behaviour is unverified.

---

## 6. Required corrections

### Critical
- None.

### High
1. Reduce the Early Spring 2027 load: keep `tiny-language-evaluator` as the primary capstone and at most one small complementary project (`digital-logic-toolkit` or `graph-network-analysis-tool`); mark the rest as deferred/optional with non-overlapping or later windows.
2. Move `integrated-reliability-portfolio` to after its last prerequisite completes (Summer 2028 at the earliest), not Spring 2028.
3. Expand the flagship specification into a genuine integration study: architecture, interfaces, cross-component test matrix, experiment plan, metrics, reproducibility procedure, quantitative analysis, report structure.
4. Add structured `deliverables` arrays to all 17 project front matter files (currently only `number-system-toolkit` has one).
5. Remove overstated math subjects from `eecsSubjects`/`mathSubjects` for the seven projects listed in Section 1.1, or move those projects to sessions where the subjects are available.
6. Fix `digital-logic-toolkit`: replace `6.004` with `ENGR 40M` and `6.1903`.
7. Fix `ds-algo-harness`: either shorten to a 4-week IAP core scope or move to a 15-week session.

### Medium
8. Align `duration` with `scheduledPeriod` for `mechanics-trajectory-simulator`, `digital-logic-toolkit`, `materials-property-calculator`, `c-memory-safety-lab` and `cache-microbenchmark` (or move them to sessions that fit 6-8 weeks).
9. Move `memory-safety-research-instrument` to Spring 2028 or Summer 2028 (it needs 6.1010 and 6.1200, available only at the end of Summer 2027).
10. Move `cache-microbenchmark` to Summer 2028 (it needs 6.1910).
11. Move `c-memory-safety-lab` to Fall 2027 (it needs `number-system-toolkit`, which completes in IAP 2027, and 6-8 weeks).
12. Add project milestone events to the calendar ICS (with `projectId:` lines) so notifications and activity routing actually fire.
13. Normalise `monte-carlo-simulation-toolkit` `eecsSubjects` to use the code `"6.100"`.

### Low
14. Add `researchQuestion` and `resources` to the three earlier capstones for consistency, or document why they are exempt.
15. Add `prerequisites` and `relatedProjects` to `authorized-timing-measurement-framework` (currently null).
16. Verify responsive layouts in a browser; this audit did not exercise them.

---

## 7. Final recommendation

The programme is a strong, coherent, research-oriented design and the implementation is technically sound (build and tests pass, all projects render, no false completion claims). It is not yet ready to begin as catalogued because of the Early Spring overload, the infeasible flagship date, the overstated prerequisites and the missing structured deliverables.

**Recommendation:** Approve the programme subject to the High-severity corrections in Section 6, and begin with `number-system-toolkit` (IAP 2027) and `tiny-language-evaluator` (Early Spring 2027, weeks 8-13) while the remaining items are corrected. Do not start `integrated-reliability-portfolio` until its specification and schedule are fixed.

---

### Terminal summary

1. Overall verdict: CONDITIONALLY APPROVED.
2. Projects inspected: 21 (17 new + 3 preserved capstones + 1 sample).
3. Tests: 42 passed, 0 failed.
4. Production build: succeeded (697 pages).
5. Findings: 0 critical, 7 high, 6 medium, 3 low.
6. Ready to begin: Yes, for `number-system-toolkit` and `tiny-language-evaluator` only; the rest require the corrections listed above.
