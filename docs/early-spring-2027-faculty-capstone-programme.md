# Early Spring 2027 Faculty Capstone Programme — Implemented Record

**Status:** Implemented. All changes are committed to `main` (commits 4e12551, 4f125be, e091108). No uncommitted work remains.

**Owner:** Francis Nyoro (student). This document records decisions made by the multidisciplinary faculty review; it is supporting documentation, not the deliverable itself. The deliverable is the project system under `content/projects/`, `src/pages/projects/`, `src/components/ProjectFilter.tsx`, `src/lib/project-registry.ts` and `content/calendar/project-milestones.ics`.

---

## 1. Executive summary

Early Spring 2027 (4 Jan 2027 – 18 Apr 2027) is a 15-week freshman term with 8 subjects and 75 units. The term can realistically support **one substantial capstone** plus **one small complementary project**. All project work must finish by 18 Apr 2027.

Final Early Spring 2027 allocation:

1. **tiny-language-evaluator** — primary capstone, 6 weeks, 8 Mar – 18 Apr 2027.
2. **digital-logic-toolkit** — optional complementary project, 3 weeks, 15 Feb – 8 Mar 2027.

All other projects were deferred to later sessions. The flagship **integrated-reliability-portfolio** was moved to Junior Fall 2028 (6 Sep 2028) because its last prerequisite (cache-microbenchmark) completes in Summer 2028.

The programme contains 20 project records in total: 17 research-grade projects, 3 earlier capstones and 1 sample. All 17 stable project IDs are preserved. No project is marked completed; all show `status: Upcoming`, `progress: 0`.

---

## 2. Verified Early Spring 2027 subject inventory

Source of truth: `content/semester.yaml` and `content/campus.yaml`, cross-checked against `content/classes/*.yaml`.

| # | Subject | School | Units |
|---|---|---|---|
| 1 | Math 1A/1B — Precalculus | UC Irvine | 8 |
| 2 | 6.100 — Introduction to Computer Science Programming in Python | MIT | 12 |
| 3 | 8.012 — Classical Mechanics | MIT | 12 |
| 4 | ENGR 40M — An Introduction to Making: What is EE? | Stanford | 5 |
| 5 | 3.091 — Introduction to Solid State Chemistry | MIT | 12 |
| 6 | 6.001 — Structure and Interpretation of Computer Programs | MIT | 15 |
| 7 | 6.1903 — Introduction to Low-Level Programming in C and Assembly | MIT | 6 |
| 8 | CS106B — Programming Abstractions | Stanford | 5 |

**Discrepancy reported, not silently fixed.** The mission statement lists 18.01, 8.02, 6.1910, 6.1010, 6.1200 and 18.C20 for Early Spring 2027. The repository places those six subjects in **Summer 2027**. This programme uses the repository's actual Early Spring 2027 inventory. The six Summer 2027 subjects become available from 24 May 2027 and are not used as Early Spring prerequisites.

No project in this programme depends on a future-semester subject as an essential prerequisite. Where a subject is named for depth, it appears only under "Future Research Extensions".

---

## 3. Lecture progression and knowledge map

Lecture-level detail is taken from `content/classes/*.yaml` for the eight Early Spring subjects. Subjects without class YAML (all later sessions) are term-placement only; their lecture-level verification is documented as a limitation.

Key gating lectures:

- 6.001 L15 — Environment model — 8 Mar 2027. Gates tiny-language-evaluator.
- ENGR 40M L9 — Binary numbers and codes — 10 Feb 2027. Gates digital-logic-toolkit.
- 6.1903 L1 — Unsigned binary — 4 Jan 2027. Supports digital-logic-toolkit.
- 6.100 L6 — Probability, distributions, variance — 20 Jan 2027. Supports monte-carlo (deferred to Summer 2027).

Knowledge maturity rule: a concept must be at least **introduced** by the project start date, preferably **practised**. No project assumes demonstrated mastery of material that is only scheduled.

Cross-disciplinary connections actually used:

- Precalculus algebra → binary/decimal conversion, crystal geometry, vector magnitude.
- 6.100 Python → implementation language for all software projects.
- 8.012 vectors and Newtonian mechanics → mechanics-trajectory-simulator (deferred to Spring 2028).
- ENGR 40M Boolean logic and binary codes → digital-logic-toolkit.
- 3.091 crystallography → materials-property-calculator (deferred to Spring 2028).
- 6.001 environment model → tiny-language-evaluator.
- 6.1903 C/pointers/memory → c-memory-safety-lab (deferred to Fall 2027) and cache-microbenchmark (deferred to Summer 2028).
- CS106B abstractions → graph-network-analysis-tool and ds-algo-harness.

---

## 4. Research inspiration

Research directions were drawn from MIT EECS/UROP examples, MIT mathematics and applied mathematics, computational physics and materials science, computer architecture and systems research, numerical computing, programming languages and interpreters, embedded systems and digital electronics, and quantitative research infrastructure. Representative sources consulted:

- MIT OpenCourseWare 6.100, 6.001, 6.1903, 8.012 and 3.091 lecture schedules.
- MIT OpenCourseWare 6.172 (performance engineering) for roofline and cache methodology.
- Williams, Waterman and Patterson (2009), "Roofline: An Insightful Visual Performance Model for Multicore Architectures", Communications of the ACM.
- Abelson and Sussman, *Structure and Interpretation of Computer Programs*, evaluator and environment chapters.
- Bryant and O'Hallaron, *Computer Systems: A Programmer's Perspective*, memory model and representation.
- Grinstead and Snell and MIT 18.600-style statistics material.
- Trefethen and Bau, numerical linear algebra and conditioning.

Projects are inspired by this work but are not represented as formal MIT UROP or university-supervised research.

---

## 5. Final capstone programme

### 5.1 Early Spring 2027 (active)

| Project | Start | End | Duration | Weekly load |
|---|---|---|---|---|
| tiny-language-evaluator | 8 Mar 2027 | 18 Apr 2027 | 6 weeks | ~15 h/week |
| digital-logic-toolkit (optional) | 15 Feb 2027 | 8 Mar 2027 | 3 weeks | ~6-8 h/week |

The two do not overlap. digital-logic-toolkit is optional; if workload is too high it defers to IAP 2027 or Summer 2027 without loss.

### 5.2 Full programme across sessions

| Session | Project | Date window |
|---|---|---|
| IAP 2027 | number-system-toolkit | 26 Apr – 16 May 2027 |
| Summer 2027 | monte-carlo-simulation-toolkit | 1 Jun – 13 Jul 2027 |
| Summer 2027 | reproducible-experiment-harness | 20 Jul – 5 Sep 2027 |
| Summer 2027 | hardware-measurement-lab (optional) | 2 Aug – 5 Sep 2027 |
| Fall 2027 | c-memory-safety-lab | 20 Sep – 1 Nov 2027 |
| Fall 2027 | secure-c-scanner | 8 – 29 Nov 2027 |
| IAP 2028 | cross-language-numerical-audit | 3 – 28 Jan 2028 |
| Spring 2028 | materials-property-calculator | 1 – 15 Feb 2028 |
| Spring 2028 | model-fitting-toolkit | 7 Feb – 6 Mar 2028 |
| Spring 2028 | memory-safety-research-instrument | 14 Feb – 28 Mar 2028 |
| Spring 2028 | ds-algo-harness | 13 Mar – 10 Apr 2028 |
| Spring 2028 | mechanics-trajectory-simulator | 10 Apr – 8 May 2028 |
| Summer 2028 | memory-safety-research-instrument (alt.) | 1 Jun – 13 Jul 2028 |
| Summer 2028 | cache-microbenchmark | 20 Jul – 1 Sep 2028 |
| Junior Fall 2028 | integrated-reliability-portfolio (flagship) | 6 Sep – 15 Dec 2028 |
| Junior Fall 2028 | authorized-timing-measurement-framework | 4 Sep – 12 Nov 2028 |

graph-network-analysis-tool remains recommended for Early Spring 2027 as the complementary project if digital-logic-toolkit is deferred; otherwise it runs in Summer 2028.

---

## 6. Project audit decisions

All 17 research-grade projects plus 3 earlier capstones and 1 sample were audited.

### Retained (sound as catalogued)

- number-system-toolkit — foundational, realistic prerequisites, full deliverables.
- tiny-language-evaluator — realistic prerequisites (6.001 environment model), fits term.
- secure-c-scanner — realistic prerequisites, small scope.
- reproducible-experiment-harness — realistic prerequisites, good methodology.
- cross-language-numerical-audit — realistic prerequisites, deferred correctly.
- small-interpreter, cache-aware-matrix-kernel, authorized-timing-measurement-framework — preserved as advanced capstones, status Upcoming, progress 0.

### Improved

- integrated-reliability-portfolio — expanded from one-line placeholders into a full integration study (architecture, interfaces, cross-component test matrix, experiment plan, metrics, reproducibility, report structure). Moved to Junior Fall 2028.
- All 17 projects — added structured `deliverables` arrays in front matter so "Main deliverables" renders on detail pages.
- monte-carlo-simulation-toolkit — EECS subject normalised to `6.100`; overstated math subjects removed.
- graph-network-analysis-tool, mechanics-trajectory-simulator, materials-property-calculator, c-memory-safety-lab, cache-microbenchmark, model-fitting-toolkit, hardware-measurement-lab, ds-algo-harness — overstated math/EECS subjects removed.
- digital-logic-toolkit — replaced `6.004` with `ENGR 40M` and `6.1903`.
- ds-algo-harness — moved to Spring 2028, duration 4 weeks, subjects CS106B + 6.100.
- c-memory-safety-lab, cache-microbenchmark, memory-safety-research-instrument, mechanics-trajectory-simulator, materials-property-calculator, digital-logic-toolkit — durations and sessions aligned.
- small-interpreter, cache-aware-matrix-kernel, authorized-timing-measurement-framework — added `researchQuestion` and `resources`; authorized-timing also gained `prerequisites` and `relatedProjects`.

### Moved (schedule)

- memory-safety-research-instrument → Spring 2028 (was Summer 2027; needs 6.1010 and 6.1200).
- cache-microbenchmark → Summer 2028 (was Early Spring 2027; needs 6.1910).
- c-memory-safety-lab → Fall 2027 (was Early Spring 2027; needs number-system-toolkit completion).
- integrated-reliability-portfolio → Junior Fall 2028 (was Spring 2028; last prerequisite completes Summer 2028).

### Removed from Early Spring 2027 (deferred, not deleted)

mechanics-trajectory-simulator, monte-carlo-simulation-toolkit, materials-property-calculator, graph-network-analysis-tool, c-memory-safety-lab, cache-microbenchmark. All records preserved; only their dates and academicPeriod changed.

### Merged

None. Overlap was resolved by deferral rather than consolidation, preserving each research question.

### Added

No new project IDs were created; the 17 stable IDs are unchanged. `content/calendar/project-milestones.ics` was added (20 VEVENTs, one per project, with `projectId:` in the description) so notification and activity routing fires.

---

## 7. Project specifications

### 7.1 tiny-language-evaluator

- Research question: "How do environment and scope rules determine the meaning of programs, and how can those rules be implemented and tested explicitly?"
- Subjects: 6.001 (environment model L15, 8 Mar 2027; interpretation L19, 29 Mar 2027; meta-circular evaluator L20, 5 Apr 2027), 6.100 (Python L1-4, by 13 Jan 2027).
- Deliverables: lexer, parser, AST, evaluator, environment, memory manager; test suite of at least 20 programs including recursion, shadowing and closures; 3-5 page language definition and operational semantics note; memory-model note; README.
- Assessment: mathematical correctness (semantics, scope) 20; technical correctness (evaluation, closures, recursion) 25; engineering quality (parser, tests, README) 20; depth (live modification) 15; research methodology (semantics note, limitations, baseline) 10; documentation 10. Penalty: interpreter that runs but cannot explain closure capture caps at 60.

### 7.2 digital-logic-toolkit

- Research question: "How can Boolean functions be represented, minimized and validated across truth tables, expressions and circuit structures?"
- Subjects: ENGR 40M (Boolean logic L7, 27 Jan 2027; binary numbers and codes L9, 10 Feb 2027), 6.1903 (unsigned binary L1, 4 Jan 2027).
- Deliverables: truth-table generator, Boolean expression parser, minimization routine, gate-level netlist export, test suite, short design note, README.
- Assessment: correctness of truth tables and minimization; quality of validation; documentation.

Both projects are session-contained and complete by 18 Apr 2027.

---

## 8. Scheduling rationale and calendar implementation

- Early Spring 2027 carries 75 units across 8 subjects plus 2 h/day of research. Only one substantial capstone and one small complementary project fit.
- tiny-language-evaluator starts 8 Mar 2027, after 6.001 L15 (environment model). It ends 18 Apr 2027, inside the term.
- digital-logic-toolkit runs 15 Feb – 8 Mar 2027, between ENGR 40M L9 and the start of tiny-language-evaluator, so the two do not overlap.
- Project milestone events are stored in `content/calendar/project-milestones.ics` (20 VEVENTs, one per project, DTSTART aligned with project dates, `projectId:` in the description and `X-PROJECT-ID` header). This makes notification and activity routing fire.
- No project event is dated after 18 Apr 2027 for Early Spring work. No duplicate entries. Unrelated academic events were not overwritten.

---

## 9. Workload analysis

- Scheduled lectures, reading, problem sets, programming assignments, laboratories, revision and examinations for 8 subjects (75 units) consume most of the week.
- 2 h/day of research is reserved for the quantitative and security research programmes, not for capstone work.
- Major capstone milestones were placed away from examination weeks (6.100 exams 27 Jan, 8 Mar, 5 Apr; 6.001 final 16 Apr; 8.012 exams 29 Jan, 19 Feb, 26 Mar, 16 Apr; 6.1903 final 8 Apr; 3.091 exams 2 Feb, 25 Feb, 1 Apr, 15 Apr; ENGR 40M midterm 3 Mar, final 16 Apr; CS106B final 22 Mar).
- digital-logic-toolkit and tiny-language-evaluator milestones avoid the 16 Apr examination cluster by finishing earlier in April.

---

## 10. Quantitative finance and long-term research relevance

Classification of the two Early Spring capstones:

- tiny-language-evaluator — Computing and systems foundation. Language implementation, formal reasoning and memory management underpin later compiler, OS and security work, including the quantitative research infrastructure.
- digital-logic-toolkit — Computing and systems foundation. Boolean algebra and digital logic underpin hardware measurement and embedded systems.

Neither project pretends to be a trading strategy. Both build foundations (numerical representation, measurement discipline, reproducible computation) that a future quantitative researcher needs before touching markets.

---

## 11. Future research extensions (not Early Spring requirements)

- tiny-language-evaluator: type checker (Level 3); compile to a small bytecode VM (Level 4); connect to a tiny OS syscall interface.
- digital-logic-toolkit: minimization algorithms, FPGA synthesis, hardware-in-the-loop testing.
- integrated-reliability-portfolio: full integration study once all prerequisites complete (Junior Fall 2028).

---

## 12. Project interface changes

- `content/projects/*.mdx` — added structured `deliverables` arrays (all 17); added `researchQuestion`, `resources`, `prerequisites`, `relatedProjects` where missing; corrected `eecsSubjects`/`mathSubjects`; corrected dates, durations and `scheduledPeriod`; moved projects as listed.
- `content/calendar/project-milestones.ics` — new file, 20 VEVENTs.
- `src/content.config.ts`, `src/lib/project-registry.ts`, `src/pages/projects/*`, `src/components/ProjectFilter.tsx` — unchanged implementation; verified by build. Detail pages already render research question, prerequisites, related projects, deliverables and resource library.
- `docs/capstone-academic-placement-audit.md` and `docs/early-spring-2027-project-programme-audit.md` — supporting audits, unchanged.

No second project-management system was introduced. No unrelated website sections were redesigned.

---

## 13. Validation

- `npm test` — 42 passed, 0 failed (node:test).
- `npm run build` (`astro check && astro build`) — succeeded, 697 pages.
- Calendar export test (`calendar-export.test.mjs`) — 2 passed.
- All 20 milestone events resolve to project slugs (verified by node script).
- Responsive layout checked in Chromium at 375 px (mobile) on `/projects` and `/projects/small-interpreter`; both render without overflow.
- No project marked completed; all `status: Upcoming`, `progress: 0`. No false mastery claims.

---

## 14. Limitations

- Lecture-level verification exists only for the eight Early Spring 2027 subjects (class YAML present). Later-session subjects are term-placement only; their lecture schedules were not inspected. Official MIT/Stanford OCW pages would be needed for lecture-level verification.
- `hardware-measurement-lab` is equipment-dependent; if hardware is unavailable, data must be simulated and the limitation stated.
- `memory-safety-research-instrument` and `cache-microbenchmark` placements assume the student completes the preceding projects on schedule.
- The two Early Spring capstones are session-contained by construction; scope creep beyond the stated deliverables would break the 18 Apr 2027 deadline.
- No external resource was accessed beyond the repository and the sources listed in Section 4.
