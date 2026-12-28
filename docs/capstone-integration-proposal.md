# Capstone Integration Proposal: Research-Grade Projects for the EECS + Mathematics Programme

Status: **Proposal for review. No curriculum, calendar, research programme or production data has been changed.**

This document is an academic audit and project-design deliverable. It designs capstone projects that complement the existing EECS (Course 6-3) and Mathematics (Course 18) programme and the existing 15-week quantitative and security research programmes. It does not duplicate or redesign any of them.

---

## Part I — Academic progression audit

### 1.1 Sources of truth inspected

- `content/curriculum/6-3.yaml` — Course 6-3 EECS roadmap (stages 0–11, ~80 subjects, topics, prerequisites, levels).
- `content/curriculum/18.yaml` — Course 18 Mathematics roadmap (stages 0–11, ~100+ subjects).
- `content/curriculum/6-5.yaml` — Course 6-5 EECS roadmap (for cross-listing context).
- `content/campus.yaml` — academic calendar (terms, dates, subjects per term, units, status).
- `content/semester.yaml` — current term plan (Early Spring 2027).
- `scripts/research-programme.mjs` — 15-week quantitative + 15-week security research programmes.
- `src/lib/research-plans.ts`, `src/lib/research-extras.ts` — enhanced research questions, projects, resources.
- `content/lectures/`, `content/notes/`, `content/log/study-log.json` — activity/progress records.

### 1.2 Checkpoint

- **Current date (system):** 2026-12-28.
- **Current academic term (per `campus.yaml`):** Early Spring 2027 (Freshman), 4 Jan 2027 – 18 Apr 2027, 15 weeks.
- **Academic stage:** Freshman, at the start of the programme. No subject is marked `completed`. Eight subjects are marked `in-progress` in Early Spring 2027.

Subjects in the current term (Early Spring 2027, 75 units):

| Code | Title | Track | Status |
|---|---|---|---|
| Math 1A/1B | Precalculus (UC Irvine) | — | in-progress |
| 6.100 | Introduction to Computer Science Programming in Python | 6-3 | in-progress |
| 8.012 | Classical Mechanics | 6-3 | in-progress |
| ENGR 40M | An Introduction to Making: What is EE? (Stanford) | — | in-progress |
| 3.091 | Introduction to Solid State Chemistry | 6-3 | in-progress |
| 6.001 | Structure and Interpretation of Computer Programs | 6-3 | in-progress |
| 6.1903 | Introduction to Low-Level Programming in C and Assembly | 6-3 | in-progress |
| CS106B | Programming Abstractions (Stanford) | — | in-progress |

Research activity in this term: the 15-week quantitative research programme (Q1–Q4) and the 15-week security research programme (S1–S4), each one question per week, cumulative. These are separate from coursework and are `not-started`.

### 1.3 Knowledge classification at the checkpoint

Using the required three-way classification (Covered / Practised / Demonstrated mastery):

- **Covered (material has appeared in the programme):** The eight subjects above, plus their listed topics where the roadmap records them (6.1200 discrete math, 6.1903 C/pointers/assembly, 6.1020 software construction, etc. are scheduled later and are not yet covered). Most 6-3 and 18 subjects have empty `topics` arrays in the YAML, so topic-level coverage is not recorded; I treat them as not-yet-covered at topic level.
- **Practised (completed exercises/assignments/labs):** None verified. `content/log/study-log.json` is empty, lecture entries are samples, problem sets are `not-started`. No evidence of practised work exists in the repository.
- **Demonstrated mastery (independent application to unfamiliar problems):** None. No portfolio entries, no completed problem sets, no research artifacts exist yet.

Uncertainty to state plainly: the repository contains no progress evidence beyond the `in-progress` status flags. I cannot confirm which lectures have been watched or which exercises attempted. All mastery claims below are therefore conservative and based on scheduled completion dates, not on verified work.

### 1.4 Conclusion for project design

Because no subject is completed at the checkpoint, any capstone placed now would have to assume knowledge not yet acquired. Capstones are therefore placed at integration milestones after meaningful subject completion, not at the current week. The first realistic milestone is the end of Early Spring 2027.

---

## Part II — Upcoming academic preparation

Key subjects that complete by each milestone (from `campus.yaml` and `content/curriculum`):

- **End of Early Spring 2027 (Freshman):** Math 1A/1B, 6.100, 8.012, ENGR 40M, 3.091, 6.001, 6.1903, CS106B.
- **IAP 2027 (4 weeks):** 6.S185 Retro Game Development, 6.S088 Algorithmic Problem Solving, 6.9610 Battlecode (pass/fail, light).
- **Summer 2027 (Freshman):** 18.01, 8.02, 6.1910, 6.1010, 6.1200, 18.C20, ESD.051J, CS107.
- **Fall 2027 (Sophomore):** 18.02, 18.03, 6.2000, 6.1210, 6.1020, 6.1800, SP.248.
- **IAP 2028 (4 weeks):** 6.9630 Pokerbots, 6.S092 PCB Design, 6.S188 Digital Clock.
- **Spring 2028 (Sophomore):** 18.06, 18.600, 18.200, 6.1220, 18.031, 6.3000.
- **Summer 2028 (Sophomore):** 18.C06 (alt), 6.437, 18.650, 6.1400, 18.065, 18.090.
- **Junior Fall 2028 onward:** architecture, OS, circuits, signals, security, advanced subjects (not yet scheduled in detail).

Knowledge gaps at the first milestone (end of Early Spring 2027): no calculus yet (18.01 is Summer 2027), no linear algebra (18.06 is Spring 2028), no probability (18.600 is Spring 2028), no algorithms beyond 6.1210 (Fall 2027), no OS/architecture (2028+). So early capstones must be built on programming, C/assembly, discrete math (6.1200 is Summer 2027, so even discrete math is not yet available at the first milestone), and physics/chemistry.

This is a real constraint. The first capstone must use only: Python (6.100), C/assembly (6.1903), SICP-style abstraction (6.001), C++ abstractions (CS106B), classical mechanics (8.012), solid-state chemistry (3.091), electronics (ENGR 40M), and precalculus (Math 1A/1B). No calculus, no linear algebra, no probability.

---

## Part III — Research discovery

Promising directions discovered by inspecting the curriculum and the existing research programmes. Each is grounded in subjects the programme actually contains or will contain.

1. **Numerical representation and reliability (Q1, weeks 1–4).** IEEE 754, two's complement, integer overflow, summation error, conditioning. Source base: CS:APP Chapter 2, Higham (SIAM), Trefethen & Bau. Capstone opportunity: a verified number-system and numerical-diagnostics tool.
2. **Memory safety in C (S1, weeks 1–4).** Integer conversions, pointers, strings, stack frames, mitigations. Source base: CS:APP Chapters 2–3, pwn.college, picoCTF. Capstone opportunity: a reproducible, instrumented local lab and analysis harness (authorized, local only).
3. **Linear algebra and numerical methods (18.06, 18.330, 6.1910).** Matrix operations, conditioning, Gaussian elimination, cache effects. Source base: Trefethen & Bau, MIT OCW 18.06. Capstone opportunity: a cache-aware matrix kernel benchmark with a roofline model.
4. **Systems performance (6.1060, 6.5900, 6.1910).** Profiling, cache optimization, microarchitecture, measurement. Source base: MIT 6.1060/6.5900. Capstone opportunity: a measurement and reporting framework for small programs.
5. **Probability and statistics (18.600, 18.650, 6.437).** Distributions, inference, covariance, shrinkage. Source base: Grinstead & Snell, Markowitz, Ledoit & Wolf. Capstone opportunity: a reproducible Monte Carlo and covariance-estimation lab (already covered by Q2–Q3 research; a capstone here would duplicate — so instead a tooling/visualization capstone).
6. **Market microstructure and backtest evaluation (Q3–Q4).** Roll estimator, multiple testing, overfitting. Source base: Roll (1984), Bailey et al. (2014), Harvey et al. (2016). Capstone opportunity: a reproducibility harness and audit tool (supports Q4 without duplicating its report).
7. **Interpreters and language implementation (6.001, 6.100).** Environments, evaluation, abstraction. Source base: SICP. Capstone opportunity: a small interpreter with a documented memory model.
8. **Distributed systems and databases (6.5840, 6.5831) — future.** Replication, consistency, transactions. Source base: MIT 6.5840/6.5831. Capstone opportunity: a small replicated key-value store (Level 5, Junior/Senior).

Selection principle: pick directions where the programme already supplies the knowledge and where a capstone adds engineering or scientific value beyond the research weekly questions, without duplicating deliverables.

---

## Part IV — Recommended capstone projects

### Capstone 1 — Number-System and Numerical-Diagnostics Toolkit

**A. Project identity**
- Title: Number-System and Numerical-Diagnostics Toolkit
- Category: Foundational integration (engineering + mathematical reasoning)
- Academic level: Undergraduate, Level 1 (Foundational integration)
- Estimated duration: 3 weeks, ~12–15 h/week (≈ 40 h total)
- Recommended calendar placement: 26 Apr 2027 – 16 May 2027 (inter-semester break + first 3 weeks of IAP 2027), or alternatively the first 3 weeks of Summer 2027 at reduced load. See Part VI.
- Difficulty: Moderate
- Type: Engineering capstone with a small research note

**B. Research and engineering motivation**
Real-world problem: software that handles money, counts, indices or sensor readings silently produces wrong answers because of integer overflow, two's-complement wrap-around, or floating-point non-exactness. This affects financial systems, embedded controllers and data pipelines. The problem matters because the errors are invisible until they cause a failure. It is technically interesting because representation, precision and rounding interact in non-obvious ways. It is appropriate at this stage because it uses only Python, C, precalculus algebra and classical mechanics vectors, all of which are in progress or completed by end of Early Spring 2027. It is more valuable than a coursework assignment because it requires a working, tested, documented tool plus a written analysis, not just exercises.

**C. Knowledge applied**

Previously covered (by end of Early Spring 2027):
- 6.100 — Python variables, arithmetic, functions, lists, loops; used to build the Python side and the test harness.
- 6.1903 — C programming, pointers, memory representation, stack/heap, assembly, machine-level instructions; used for the C side and for explaining representation in memory.
- 6.001 — abstraction, data, procedures, interpreters; used to structure the converter as composable functions.
- CS106B — abstractions, data structures; used for the CLI and test organization.
- Math 1A/1B — algebra, functions, number systems; used for conversion formulas and error bounds.
- 8.012 — vectors, coordinates; used lightly for the "magnitude/ulp spacing" view.
- ENGR 40M — binary numbers and codes; used for the bit-level explanation.

Previously practised: none verified at the checkpoint; treat all as "to be practised during the capstone."

Knowledge requiring further mastery: C undefined behaviour, compiler warnings, reproducible builds.

New knowledge introduced by the project: IEEE 754 binary64 layout (sign/exponent/significand/bias), ulp spacing, two's complement, integer conversion rules, a minimal CLI and test harness. These are introduced with a learning pathway (CS:APP Ch. 2, Python docs) rather than assumed.

**D. Interdisciplinary integration**
EECS side: C and Python implementation, memory representation, compilation with sanitizers, CLI design. Mathematics side: algebraic conversion between bases, exact vs approximate values, error magnitude. The two interact: the mathematical conversion formulas are implemented and then checked against the actual bit patterns produced by the compiler, so a mismatch reveals an implementation or assumption error.

**E. Project objectives (measurable)**
1. Implement a converter that, given a decimal input, prints its binary, two's-complement (8/16/32/64-bit) and IEEE 754 binary64 representations, and converts back.
2. Implement a diagnostic that reports absolute and relative error of a computation vs an exact (Fraction/Decimal) reference, and ulp spacing at a given magnitude.
3. Produce a test suite with at least 10 cases including boundary values, negative numbers, and a known non-exact value (0.1).
4. Write a 2-page technical note "Where integer and floating-point representation silently changes a value," with one table and one diagram.
5. Build and run cleanly with `gcc -Wall -Wextra -Wconversion -fsanitize=undefined` and a Python test command.

**F. Technical scope and architecture**
- Components: `convert` (C, representation), `diag` (Python, error/ulp), `tests/` (C and Python), `README.md` (build/run).
- Math formulation: binary64 = sign · 2^(e-1023) · 1.mantissa; two's complement = 2^n + x for negative x; ulp at magnitude m = 2^(floor(log2|m|)-52).
- Tools: gcc, Python 3, pytest or unittest. No external libraries.
- Leave design choices open: CLI shape, output format, whether to add a small web/REPL front-end.

**G. Research methodology**
- Literature review: CS:APP Ch. 2 (representation, two's complement, IEEE 754, conversions); Python floating-point tutorial; Goldberg (1991) (skim).
- Hypothesis: for inputs in a given range, the round-trip conversion is exact iff the value is representable; otherwise error ≤ 0.5 ulp.
- Baseline: Python's `float` and `struct` module behaviour.
- Metrics: number of failing round-trips, max relative error, ulp distance.
- Limitations: only binary64; no decimal floating point; no extended precision.

**H. Deliverables**
Working C and Python code, test suite, README, technical note (PDF/MD), one diagram. Success = all tests pass from a clean clone and the note defends the 0.5-ulp claim with evidence.

**I. Assessment rubric (100 points)**
- Mathematical correctness (representation formulas, ulp) — 25
- Technical correctness (round-trips, edge cases) — 20
- Engineering quality (build, sanitizers, tests, README) — 20
- Depth of understanding (can explain a failing case live) — 15
- Research methodology (hypothesis, baseline, metrics, limitations) — 10
- Documentation (note, diagram, citations) — 10
- Penalties: a project that runs but cannot explain a failing case caps at 60.

**J. Further exploration**
- Extended precision and decimal floating point (IEEE 754 decimal).
- Formal verification of conversion routines (move toward Level 3/4).
- Apply the toolkit to audit a real small financial calculation (supports Q1 research).

**K. Professional and research value**
Demonstrates: C and Python competence, understanding of number representation, testing discipline, technical writing. Evidence: clean build with sanitizers, reproducible tests, a defended technical note. Does not claim employment or admission.

---

### Capstone 2 — Small Interpreter with a Documented Memory Model

**A. Project identity**
- Title: Small Interpreter with a Documented Memory Model
- Category: Intermediate engineering (systems + abstraction)
- Academic level: Level 2 (Intermediate engineering)
- Estimated duration: 6 weeks, ~15 h/week (≈ 90 h)
- Recommended calendar placement: 19 Sep 2027 – 30 Oct 2027 (first 6 weeks of Fall 2027, alongside 18.02/18.03/6.2000/etc. at reduced intensity) OR 4 Jan 2028 – 14 Feb 2028. See Part VI. Prefer the second window to avoid overloading Fall 2027.
- Difficulty: Moderate–High
- Type: Engineering capstone

**B. Motivation**
Real-world problem: understanding how a language actually executes (environments, evaluation, memory) is the foundation of compiler, OS and security work. Most students use languages without knowing their execution model. The project forces explicit design decisions about scope, evaluation order and memory. It prepares for 6.1810 (OS), 6.1910 (architecture) and the security research programme, without duplicating them.

**C. Knowledge applied**

Previously covered (by the placement window, assuming Summer 2027 complete):
- 6.100, 6.1010 — programming abstractions, data structures, recursion.
- 6.001 — SICP: substitution model, environments, metacircular evaluator, lazy evaluation.
- 6.1903 — C memory model, stack/heap, pointers (for the "documented memory model" part).
- 6.1200 — discrete math, logic, proofs (for the small formal semantics section).
- CS106B — abstractions, recursion, collections.
- 18.01/18.02 — for any numeric built-ins and complexity discussion.

Knowledge requiring further mastery: parsing, AST design, garbage collection basics.

New knowledge introduced: lexical analysis, recursive-descent parsing, AST, environment frames, a mark-and-sweep or reference-counting allocator, and a short operational-semantics note. Introduced via SICP and a standard text (introduced with a reading list).

**D. Interdisciplinary integration**
EECS: parsing, AST, evaluation, memory management, C/Python implementation. Mathematics: formal rules for evaluation (small-step operational semantics), complexity of environment lookup. The semantics document makes the math explicit and checkable.

**E. Objectives**
1. Define a small language (arithmetic, conditionals, functions, let-bindings, lists) with a written grammar.
2. Implement a parser and an interpreter in Python (or C) producing an AST.
3. Implement lexical scope with environment frames and closures.
4. Implement one memory-management strategy (reference counting or mark-and-sweep) and document it.
5. Write a 3–5 page "Language definition and operational semantics" note.
6. Pass a test suite of at least 20 programs including edge cases (recursion, shadowing, closures).

**F. Technical scope and architecture**
- Components: lexer, parser, AST, evaluator, environment, memory manager, test runner, semantics note.
- Leave open: language choice (Python host vs C host), GC strategy, whether to add a REPL.

**G. Research methodology**
- Literature review: SICP (evaluator chapters), a standard parsing reference (introduced).
- Hypothesis: the interpreter agrees with the written semantics on all test programs.
- Baseline: Python's own eval on equivalent expressions (where comparable).
- Metrics: number of passing tests, memory usage on a recursive program, time to evaluate.
- Limitations: no type system, no optimization, no concurrency.

**H. Deliverables**
Code, test suite, semantics note, memory-model note, README. Success = all tests pass from clean clone and the semantics note is internally consistent with the implementation (checked by spot review).

**I. Assessment rubric (100 points)**
- Mathematical correctness (semantics, scope rules) — 20
- Technical correctness (evaluation, closures, recursion) — 25
- Engineering quality (parser robustness, tests, README) — 20
- Depth of understanding (live modification of the language) — 15
- Research methodology (semantics note, limitations, baseline) — 10
- Documentation — 10
- Penalties: interpreter that runs but cannot explain closure capture caps at 60.

**J. Further exploration**
- Add a type checker (Level 3).
- Compile to a small bytecode VM (Level 4).
- Connect to 6.1810 OS project (implement a tiny OS syscall interface).

**K. Professional and research value**
Demonstrates: language implementation, formal reasoning, memory management, testing. Evidence: semantics note, test suite, live demo of adding a feature.

---

### Capstone 3 — Cache-Aware Matrix Kernel Benchmark with Roofline Model

**A. Project identity**
- Title: Cache-Aware Matrix Kernel Benchmark with Roofline Model
- Category: Advanced systems and mathematical modelling
- Academic level: Level 3
- Estimated duration: 8 weeks, ~15 h/week (≈ 120 h)
- Recommended calendar placement: 22 May 2028 – 16 Jul 2028 (Summer 2028, early-to-mid) OR 4 Sep 2028 – 29 Oct 2028 (Junior Fall 2028). Prefer Summer 2028 if 18.06/18.330/6.1910/6.5900 are complete; otherwise Junior Fall 2028. See Part VI.
- Difficulty: High
- Type: Experimental investigation + engineering

**B. Motivation**
Real-world problem: matrix operations are the bottleneck in ML, graphics and quantitative computing; naive implementations waste cache and memory bandwidth. The project teaches measurement and modelling of real hardware, not just algorithm design. It is appropriate after 18.06 (linear algebra), 18.330 (numerical analysis), 6.1910 (computation structures) and 6.5900 (architecture) are complete.

**C. Knowledge applied**

Previously covered (by placement):
- 18.06 — linear algebra: matrices, norms, conditioning.
- 18.330 — numerical analysis: floating point, stability, conditioning.
- 6.1910 — computation structures: memory hierarchies, pipelining, instruction sets.
- 6.5900 — architecture: caches, out-of-order, superscalar, memory consistency.
- 6.1060 — performance engineering: profiling, cache optimization, vectorization (if taken).
- 6.1210/6.1220 — algorithms and complexity.
- 18.01/18.02 — calculus for continuous models.

Knowledge requiring further mastery: performance measurement methodology, statistical treatment of timings, roofline model.

New knowledge introduced: cache blocking/tiling, SIMD basics, roofline model, perf counters, experimental design for performance. Introduced via 6.1060-style material and Williams et al. (2009) roofline paper.

**D. Interdisciplinary integration**
EECS: microarchitecture, caches, profiling, SIMD, memory hierarchy. Mathematics: matrix algebra, norms, conditioning, arithmetic intensity, roofline bounds. The roofline model is the bridge: it predicts performance from arithmetic intensity and peak bandwidth/compute, and the experiment tests the prediction.

**E. Objectives**
1. Implement matrix multiplication in 4 variants: naive, cache-blocked, vectorized (SIMD or compiler hints), and (optionally) parallel.
2. Measure runtime and (where available) cache misses and bandwidth on at least 3 matrix sizes.
3. Compute arithmetic intensity and plot a roofline model; compare predicted vs measured.
4. Report speedup and identify the bottleneck (compute vs memory) for each variant.
5. Write a 5–7 page experimental report with methodology, results, limitations.

**F. Technical scope and architecture**
- Components: kernel variants, benchmark harness (fixed seeds/sizes, warm-up, repeated runs), measurement (time; perf counters optional), plotting, report.
- Tools: C/C++, gcc/clang, (optional) perf, Python for plotting. No external ML libs.
- Leave open: blocking sizes, SIMD intrinsics vs compiler pragmas, whether to use threads.

**G. Research methodology**
- Literature review: Williams, Waterman, Patterson (2009) "Roofline: An Insightful Visual Performance Model"; 6.1060/6.5900 notes; Trefethen & Bau (conditioning).
- Hypothesis: cache-blocked variant reaches higher arithmetic intensity and moves the bottleneck from memory to compute for large matrices.
- Baseline: naive triple loop.
- Metrics: GFLOP/s, cache miss rate (if available), speedup, arithmetic intensity.
- Statistical analysis: median of repeated runs, report variance; state environment (CPU, compiler, flags).
- Limitations: single machine, no NUMA, compiler auto-vectorization may confound; results are machine-specific.

**H. Deliverables**
Code, benchmark harness, raw results, roofline plot, report, README. Success = reproducible from clean clone on the author's machine with documented environment; report defends the bottleneck claim with numbers.

**I. Assessment rubric (100 points)**
- Mathematical correctness (arithmetic intensity, roofline) — 20
- Technical correctness (kernels, measurement) — 20
- Engineering quality (harness, reproducibility, README) — 20
- Depth of understanding (live explanation of a result) — 15
- Experimental rigor (repeats, variance, environment, limitations) — 15
- Documentation/report — 10
- Penalties: a fast kernel with no measurement discipline caps at 50.

**J. Further exploration**
- Extend to sparse matrices or a real ML kernel (Level 4).
- Port to an accelerator (GPU/FPGA) — future, requires 6.5931.
- Apply to a quantitative workload (matrix ops in Q2/Q3 research).

**K. Professional and research value**
Demonstrates: performance engineering, experimental discipline, hardware awareness, technical writing. Evidence: roofline plot, raw data, reproducible harness, defended conclusions.

---

### Capstone 4 — Authorized Timing-Measurement and Analysis Framework (Security Lab Tool)

**A. Project identity**
- Title: Authorized Timing-Measurement and Analysis Framework
- Category: Research-grade integration (security + statistics)
- Academic level: Level 4
- Estimated duration: 10 weeks, ~12 h/week (≈ 120 h)
- Recommended calendar placement: 4 Sep 2028 – 12 Nov 2028 (Junior Fall 2028) or later. See Part VI.
- Difficulty: High
- Type: Experimental investigation / tool (authorized local use only)

**B. Motivation**
Real-world problem: security research and defensive engineering need rigorous, reproducible measurement of timing and side effects, on code you own, to understand and mitigate information leakage. The project builds measurement discipline and statistical analysis, not an attack. It complements the security research programme (S1–S4) by providing a reusable measurement tool and a defensible methodology; it does not duplicate CTF work or vulnerability reproduction on systems not owned.

Scope guard: all measurements are performed on the student's own code or on provided, isolated lab binaries. No live systems, no unauthorized targets.

**C. Knowledge applied**

Previously covered (by placement, Junior Fall 2028):
- 6.1903, 6.1910 — C, assembly, architecture, memory hierarchy.
- 6.5900 — microarchitecture, caches.
- 6.1800/6.1810 — OS, processes, scheduling (if available).
- 18.600/18.650 — probability, statistics, inference.
- 6.437 — inference and information (if taken).
- 6.1400 — computability/complexity (for reasoning about leakage).
- Security research S1–S4 — threat modelling, local labs.

Knowledge requiring further mastery: statistical experimental design, timing-measurement pitfalls (warm-up, noise, core migration), responsible disclosure.

New knowledge introduced: high-resolution timing, experimental design for side channels, statistical distinguishability tests, leakage metrics, mitigation evaluation. Introduced via authorized academic material and a reading list.

**D. Interdisciplinary integration**
EECS: microarchitecture, OS scheduling, measurement, tooling. Mathematics: probability, statistics, hypothesis testing, information-theoretic leakage metrics. The statistics decide whether an observed timing difference is real or noise; the architecture explains where it comes from.

**E. Objectives**
1. Build a measurement harness that times a provided function under controlled conditions (fixed inputs, warm-up, repeated trials, pinned core where possible).
2. Implement at least two statistical tests (e.g., t-test and a non-parametric test) to decide whether two timing distributions differ.
3. Measure leakage on a small, self-owned example (e.g., a table lookup vs a constant-time comparison) and report effect size and confidence.
4. Evaluate one mitigation (e.g., constant-time rewrite) and quantify its cost.
5. Write a 6–8 page report: threat model, methodology, results, limitations, defensive recommendation.

**F. Technical scope and architecture**
- Components: harness, statistical module, experiment scripts, raw data, report.
- Tools: C/C++, Python (scipy optional; if unavailable, implement tests by hand), perf (optional).
- Leave open: which mitigation, which statistical tests, whether to add a visualization.

**G. Research methodology**
- Literature review: authorized academic papers on timing channels and constant-time programming (introduced); CS:APP; 6.5900 notes.
- Hypothesis: the vulnerable version leaks timing information distinguishable by the tests; the mitigated version does not (at a chosen threshold).
- Baseline: a non-leaking reference implementation.
- Metrics: p-value, effect size, number of trials to distinguish, overhead of mitigation.
- Limitations: results are environment-specific; no claim about real systems; measurement noise.

**H. Deliverables**
Harness, statistical module, raw data, report, README. Success = reproducible on the author's machine, report defends the leakage/mitigation claim with numbers and states limitations.

**I. Assessment rubric (100 points)**
- Mathematical correctness (statistics, metrics) — 25
- Technical correctness (measurement, harness) — 20
- Engineering quality (reproducibility, README) — 15
- Depth of understanding (live explanation) — 15
- Research methodology (threat model, baseline, limitations) — 15
- Documentation/report — 10
- Penalties: any scope beyond authorized local code caps at 0 and is a failure; a project that claims a real-system vulnerability without authorization fails.

**J. Further exploration**
- Extend to cache or power side channels (requires more advanced hardware access — future).
- Contribute measurement methodology to the security research programme's lab template.
- Formal verification of constant-time code (Level 5).

**K. Professional and research value**
Demonstrates: security research discipline, statistical reasoning, defensive engineering, responsible scope. Evidence: threat model, raw data, reproducible harness, defended mitigation with cost.

---

## Part V — Comparative evaluation

| Project | Level | Main EECS subjects | Main Math subjects | Research connection | Duration | Difficulty | Practical relevance | Portfolio value |
|---|---|---|---|---|---|---|---|---|
| 1. Number-System Toolkit | 1 | 6.100, 6.1903, 6.001, CS106B | Math 1A/1B, 8.012 | Supports Q1 (numerical reliability) as a tool | 3 wk | Moderate | High (financial/embedded) | Medium |
| 2. Small Interpreter | 2 | 6.001, 6.100/6.1010, 6.1903, 6.1200 | 18.01/18.02 | Prepares for OS/security research | 6 wk | Mod–High | Medium | High |
| 3. Cache-Aware Matrix Kernel | 3 | 6.1910, 6.5900, 6.1060, 6.1210/6.1220 | 18.06, 18.330, 18.01/18.02 | Supports quant HPC workloads | 8 wk | High | High | High |
| 4. Timing-Measurement Framework | 4 | 6.1903, 6.1910, 6.5900, 6.1800/6.1810 | 18.600, 18.650, 6.437 | Complements security research (S1–S4) | 10 wk | High | High (defensive) | Very high |

---

## Part VI — Recommended calendar placement

Placement follows the principles: after prerequisite subjects complete, with adequate time, avoiding exam bottlenecks, reasonable weekly load. Weekly loads assume the term's coursework continues; capstone hours are additional.

| Capstone | Placement window | Term context | Weekly load | Prerequisites complete by then? |
|---|---|---|---|---|
| 1 | 26 Apr 2027 – 16 May 2027 (3 wk) | Inter-semester break + IAP 2027 weeks 1–3 | 12–15 h/wk | Yes (Early Spring 2027 subjects complete 18 Apr 2027) |
| 2 | 4 Jan 2028 – 14 Feb 2028 (6 wk) | IAP 2028 + first 2 wk of Spring 2028 | 15 h/wk | Yes (Summer/Fall 2027 complete) |
| 3 | 22 May 2028 – 16 Jul 2028 (8 wk) | Summer 2028 weeks 1–8 | 15 h/wk | Yes if 18.06/18.330/6.1910/6.5900 done; else move to Junior Fall 2028 |
| 4 | 4 Sep 2028 – 12 Nov 2028 (10 wk) | Junior Fall 2028 weeks 1–10 | 12 h/wk | Yes if 6.1810/18.600/6.5900 done; else move later |

Notes:
- Capstone 1's alternative placement is the first 3 weeks of Summer 2027 at 8 h/wk, if IAP 2027 is fully used by its 3 courses.
- Capstone 2 must not be placed in Fall 2027 at full load; that term already has 78 units (~73 h/wk). The January 2028 window is preferred.
- Capstone 3 depends on 6.5900 and 18.330; if either slips, move to Junior Fall 2028 without reducing scope.
- Capstone 4 is Level 4 and is intentionally placed late; a Level 5 (independent research) capstone is left as a future opportunity after Junior Fall 2028, not yet specified, to avoid overloading the programme.

Each capstone may be split into components (proposal/literature review, design, implementation, evaluation, report) as calendar activities, but they remain one coherent capstone.

---

## Part VII — Final professor's recommendation

If I were genuinely supervising this student, I would assign **Capstone 1 first**, then **Capstone 2**, and hold Capstones 3 and 4 as milestones.

Reasoning:
1. Capstone 1 is the only one whose prerequisites are fully satisfied by the first completed term, and it addresses a real, common, silent failure mode (representation error) with a small, verifiable, documented tool. It builds the habit of testing against exact references and writing a defended note — the core of research discipline — at a scale a Freshman can finish.
2. Capstone 2 follows once the student has SICP and a second programming course behind them; it forces explicit design decisions (grammar, scope, memory) and produces a semantics document, which is the step from "writing programs" to "defining systems."
3. Capstones 3 and 4 are held until the mathematical and systems foundations (linear algebra, numerical analysis, architecture, statistics) are genuinely in place. Assigning them earlier would require assuming knowledge the programme has not yet delivered, which would defeat the purpose.

Capabilities to develop: disciplined testing, exact-vs-approximate reasoning, technical writing with evidence, reproducibility, and honest limitation statements. These prepare the student for the next academic stage (Sophomore/Junior systems and mathematics) and for the existing research programmes, which already demand the same habits at higher difficulty.

I would not assign more than these four now. The programme is already dense (75–79 units per 15-week term plus 15 h/week research). Adding capstones must not displace coursework or research; they must sit in the lighter windows (breaks, IAP, early-summer weeks) and scale with available time.

---

## Implementation restrictions respected

This document is a proposal only. No curriculum, calendar, research programme, activity, script, UI or navigation file has been modified. No calendar entries have been created. Implementation (spec files, calendar integration, tracking updates, validation) is deferred until the user approves this proposal.
