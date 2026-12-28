# Early Spring 2027 Project Programme Proposal

Status: **Proposal for review. No curriculum, calendar, research programme, project, notification or production data has been changed.**

This document designs an applied-project programme for the Early Spring 2027 academic period. It is an academic design exercise. It complements the existing curriculum and research programmes; it does not replace lectures, assignments, problem sets, laboratories or research activities.

---

## 1. Executive assessment of the existing project programme

The repository already contains a strong academic structure:

- A Course 6-3 EECS roadmap and a Course 18 Mathematics roadmap.
- An Early Spring 2027 term plan with eight subjects and 75 units.
- A 15-week quantitative research programme (Q1-Q4) and a 15-week security research programme (S1-S4).
- A Projects page with five project records, including four capstones integrated in the previous phase.
- A sample project placeholder.

The existing four capstones are well specified and academically serious. However, only one of them is realistically completable using knowledge available at the end of Early Spring 2027. The other three require subjects that are taught in Summer 2027 or later. The live Projects page shows all four as "Upcoming" with progress 0, because no calendar activity or task record exists for them. That status is correct and follows the actual records.

The main gap is a lack of smaller, stage-appropriate applied projects that let the student practise the subjects being learned during Early Spring 2027 itself. This proposal fills that gap.

### Discrepancy to report

The mission statement lists the Early Spring 2027 subjects as 18.01, 8.02, 6.1910, 6.1010, 6.1200 and 18.C20. The repository does not support that list for Early Spring 2027. According to `content/campus.yaml`, `content/semester.yaml` and `content/now.yaml`, the Early Spring 2027 subjects are:

- Math 1A/1B (Precalculus, UC Irvine)
- 6.100 (Introduction to Computer Science Programming in Python)
- 8.012 (Classical Mechanics)
- ENGR 40M (An Introduction to Making: What is EE?)
- 3.091 (Introduction to Solid State Chemistry)
- 6.001 (Structure and Interpretation of Computer Programs)
- 6.1903 (Introduction to Low-Level Programming in C and Assembly)
- CS106B (Programming Abstractions)

The six subjects listed in the mission statement are the Summer 2027 subjects in the repository. This proposal uses the repository's actual Early Spring 2027 schedule and reports the discrepancy instead of silently replacing it.

---

## 2. Exact academic sources inspected

### Repository files

- `content/campus.yaml` — academic calendar, terms, subjects, units, status.
- `content/semester.yaml` — current term plan.
- `content/now.yaml` — current focus and subjects.
- `content/journey.yaml` — career timeline.
- `content/links.yaml` — external links.
- `content/curriculum/6-3.yaml` — Course 6-3 roadmap (stages 0-11).
- `content/curriculum/18.yaml` — Course 18 roadmap (stages 0-11).
- `content/curriculum/6-5.yaml` — Course 6-5 roadmap (cross-listing context).
- `content/classes/6-100a.yaml` — 6.100 lectures, psets, exams, resources.
- `content/classes/6-1903.yaml` — 6.1903 lectures, labs, quizzes, resources.
- `content/classes/6-001.yaml` — 6.001 lectures, readings, projects.
- `content/classes/8-012.yaml`, `3-091.yaml`, `engr-40m.yaml`, `cs106b.yaml`, `math-1a1b-precalculus.yaml`, `esd-051j.yaml` — subject metadata (spot-checked).
- `content/lectures/6-100a-lecture-01.yaml` — sample lecture metadata.
- `content/notes/6-100a.mdx` — sample note.
- `content/log/study-log.json` — empty study log.
- `content/projects/*.mdx` — five project records including four capstones.
- `content/events/sample-ctf-writeup.mdx` — sample event.
- `content/research/sample-research-note.mdx` — sample research note.
- `content/calendar.yaml` and `content/calendar/*.ics` — calendar sources.
- `scripts/research-programme.mjs` — 15-week quant and security research programmes.
- `src/lib/research-plans.ts`, `src/lib/research-extras.ts` — structured research plans and resources.
- `src/lib/project-registry.ts`, `src/lib/notification-routes.ts`, `src/lib/notifications.ts`, `src/lib/activities.ts` — project routing and notifications.
- `src/pages/projects/index.astro`, `src/pages/projects/[slug].astro` — project pages.
- `src/components/ProjectFilter.tsx`, `src/components/NotificationBell.astro` — UI.
- `docs/capstone-integration-proposal.md` — previous capstone proposal.
- `docs/philosophy-integration-proposal.md` — preserved untracked file (not modified).

### External materials

The repository contains direct links to official course pages, lecture slides, problem sets, labs, exams and textbooks. This proposal uses those links as references. External PDFs and videos were not downloaded or read in full during this phase; only their URLs and the metadata recorded in the repository were used. Where a link is unavailable or not verified, that limitation is stated.

### Verified external sources used

- 6.100 official site: https://introcomp.mit.edu/spring26
- 6.1903 official site: https://llp.mit.edu/6190/FA26
- 6.001 OCW: https://ocw.mit.edu/courses/6-001-structure-and-interpretation-of-computer-programs-spring-2005/
- CS:APP: https://csapp.cs.cmu.edu/
- Goldberg (1991): https://dl.acm.org/doi/10.1145/103162.103163
- Higham (2002): https://doi.org/10.1137/1.9780898718027
- Trefethen and Bau (1997): https://doi.org/10.1137/1.9780898719574
- Markowitz (1952): https://doi.org/10.1111/j.1540-6261.1952.tb01525.x
- Ledoit and Wolf (2004): https://doi.org/10.1016/S0047-259X(03)00096-4
- Black and Scholes (1973): https://doi.org/10.1086/260062
- Roll (1984): https://doi.org/10.1111/j.1540-6261.1984.tb03863.x
- Bailey et al. (2014): https://www.ams.org/notices/201405/rnoti-p458.pdf
- Harvey et al. (2016): https://doi.org/10.1093/rfs/hhv059
- Kahan (1965): https://dl.acm.org/doi/10.1145/363707.363723
- Grinstead and Snell: https://math.dartmouth.edu/~prob/prob/prob.pdf
- MIT OCW 18.06: https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/
- MIT OCW 18.01: https://ocw.mit.edu/courses/18-01-single-variable-calculus-fall-2006/
- MIT OCW 18.05: https://ocw.mit.edu/courses/18-05-introduction-to-probability-and-statistics-spring-2022/
- Glasserman: https://doi.org/10.1007/978-0-387-21617-1
- Boyd and Vandenberghe: https://web.stanford.edu/~boyd/cvxbook/
- DeMiguel et al. (2009): https://doi.org/10.1093/rfs/hhm075
- pwn.college: https://pwn.college
- picoCTF: https://play.picoctf.org/practice
- Python docs: https://docs.python.org/3/
- NumPy docs: https://numpy.org/doc/stable/

---

## 3. Early Spring course-by-course knowledge map

The term runs 4 January 2027 to 18 April 2027 (15 weeks). No subject is marked completed. All mastery claims are conservative.

| Checkpoint | Subject | Topics covered by then | Practical skills | Potential project connections |
|---|---|---|---|---|
| Weeks 1-2 | 6.100 | Variables, branching, looping, functions, lists, mutation, scope | Write small Python programs, use REPL, read errors | Any Python project |
| Weeks 1-2 | 6.1903 | Unsigned binary, binary operations, C basics, negative numbers, floating point, pointers | Compile C with gcc, use sanitizers, inspect memory | Number systems, memory safety, C benchmarks |
| Weeks 1-2 | 6.001 | Computation, Scheme basics, procedures, recursion, orders of growth | Write Scheme programs, reason about recursion | Interpreters, evaluators |
| Weeks 1-2 | 8.012 | Vectors, coordinates, Newton's laws (start) | Vector arithmetic by hand | Physics simulation |
| Weeks 1-2 | ENGR 40M | Binary numbers and codes, basic electronics (start) | Breadboard, measurement, basic circuits | Digital logic, hardware projects |
| Weeks 1-2 | Math 1A/1B | Algebra, functions, trigonometry (start) | Algebraic manipulation | Conversion formulas, error bounds |
| Weeks 3-4 | 6.100 | Random walks, probability, distributions, variance, optimization, bisection | Simulation, plotting, statistical checks | Monte Carlo, statistical tests |
| Weeks 3-4 | 6.1903 | C strings, structs, arrays | Safe string handling, struct layout | Memory safety labs |
| Weeks 3-4 | 6.001 | Data abstraction, higher-order procedures | Abstraction barriers, HOFs | Evaluators, interpreters |
| Weeks 3-4 | 8.012 | Forces, motion, energy (progress) | Physical modelling | Trajectory simulation |
| Weeks 3-4 | 3.091 | Atomic structure, bonding (start) | Periodic table, bonding models | Materials calculator |
| Weeks 5-6 | 6.100 | Curve fitting, validation, confidence, statistical significance | Train/validate/test, plotting | Model fitting, experiment design |
| Weeks 5-6 | 6.1903 | RISC-V assembly basics, stack, procedures | Read assembly, stack diagrams | Low-level labs |
| Weeks 5-6 | 6.001 | Good programming practices, using HOFs | Code quality, testing | All software projects |
| Weeks 7-8 | 6.100 | Dictionaries, tuples, graphs, hashing, BFS, shortest paths, DFS, recursion, Dijkstra | Graph algorithms, path finding | Graph and network tools |
| Weeks 7-8 | 6.1903 | RISC-V assembly II, stack, procedures, memory management | Assembly procedures, malloc-style allocation | Memory benchmark, low-level labs |
| Weeks 7-8 | 6.001 | Data abstraction, environments (progress) | Environment diagrams | Interpreters |
| Weeks 9-10 | 6.100 | Combinatorial optimization, decision trees, knapsack, dynamic programming | DP, subset generation | Optimization tools |
| Weeks 9-10 | 6.1903 | Quizzes, memory management (progress) | Debugging, memory layout | Security labs |
| Weeks 9-10 | 6.001 | Mutation, object-oriented programming (progress) | State, objects | Interpreters |
| Weeks 11-12 | 6.100 | Classes, attributes, methods, exceptions, assertions, inheritance | OOP design, error handling | Software architecture |
| Weeks 11-12 | 6.1903 | Memory management (progress) | Allocation strategies | Benchmarks |
| Weeks 11-12 | 6.001 | Interpreters, lazy evaluation (progress) | Metacircular evaluation | Interpreters |
| Weeks 13-15 | 6.100 | Simulation with classes, graphs with classes, computer architecture, other languages | Refactoring, performance awareness | Capstone integration |
| Weeks 13-15 | 6.1903 | Memory management, exams | Final review | Capstone integration |
| Weeks 13-15 | 6.001 | Interpreters, computability (progress) | Language design | Capstone integration |

Knowledge deliberately not available during Early Spring 2027:

- Calculus (18.01, Summer 2027).
- Linear algebra (18.06, Spring 2028).
- Probability and statistics beyond 6.100's introductory treatment (18.600/18.650, Spring/Summer 2028).
- Discrete mathematics as a course (6.1200, Summer 2027).
- Algorithms beyond 6.100's graph and DP topics (6.1210, Fall 2027).
- Operating systems, architecture courses (6.1910, 6.5900, 6.1800/6.1810, 2027-2028).

---

## 4. Lecture and assignment coverage analysis

The Early Spring subjects provide a rich set of assignments and laboratories that projects should build on rather than duplicate.

### 6.100

- Seven problem sets on grounded scenarios.
- Finger exercises after most lectures.
- Three exams.
- Topics: variables, branching, looping, functions, lists, simulation, probability, optimization, data fitting, graphs, search, dynamic programming, object-oriented programming, computer architecture.
- Project opportunity: applied tools in Python that use simulation, statistics, graphs and optimization.

### 6.1903

- Six exercise sets, six labs, six postlabs, three quizzes, two exams.
- Topics: binary, C basics, pointers, strings, structs, RISC-V assembly, stack, procedures, memory management.
- Project opportunity: C programs, sanitizers, memory layout, assembly, authorized local security labs.

### 6.001

- Substantial weekly programming assignments.
- Projects: interpreters, metacircular evaluator, lazy evaluation, computability.
- Project opportunity: small interpreters and language tools.

### 8.012

- Classical mechanics: vectors, Newton's laws, energy, oscillations.
- Project opportunity: physics simulation and numerical modelling without calculus-heavy methods (use precalculus and vector algebra).

### ENGR 40M

- Making, electronics, binary codes.
- Project opportunity: digital logic, simple circuits, measurement.

### 3.091

- Solid-state chemistry, bonding, crystal structures.
- Project opportunity: materials property calculations.

### Math 1A/1B

- Precalculus: algebra, functions, trigonometry.
- Project opportunity: conversion formulas, error bounds, geometry.

### CS106B

- Programming abstractions, recursion, collections, C++.
- Project opportunity: data structure implementations and abstractions.

---

## 5. Research programme integration analysis

The Early Spring research programme consists of two parallel 15-week tracks:

- Quantitative research: Q1 numerical reliability, Q2 covariance and portfolio optimization, Q3 Monte Carlo and microstructure, Q4 reproducibility and backtest evaluation.
- Security research: S1 data representation and memory safety, S2 CTF and exploitation fundamentals, S3 web and cryptography, S4 reverse engineering and malware.

These tracks are separate from coursework and are not started at the checkpoint. They provide weekly research questions, reading lists, derivations, implementations and experiments.

Project opportunities that support the research tracks without duplicating them:

- A number-system toolkit supports Q1 as a tool.
- A C memory-safety laboratory supports S1 as a lab environment.
- A Monte Carlo and statistical simulation toolkit supports Q2 and Q6-style work as tooling.
- A graph and network tool supports 6.100 and S2 (control-flow graphs) as tooling.
- A reproducible experiment harness supports Q4 and S4 as infrastructure.
- A cache and memory microbenchmark supports Q3 and future performance work as measurement tooling.

Projects must not duplicate weekly research deliverables. They should provide reusable tools, implementations or experimental instruments for existing research questions.

---

## 6. Project discovery methodology

Candidates were discovered by matching Early Spring knowledge to real technical problems, then filtering by:

1. Defensible connection to at least one Early Spring subject.
2. Meaningful implementation, mathematical or experimental component.
3. Clear learning outcomes.
4. Evaluation method.
5. Realistic scope for a freshman with the available knowledge.
6. Distinctness from other candidates and from coursework.
7. Safety and authorization for security projects.

Sources used: repository curriculum, class schedules, research programme, research plans and extras, previous capstone proposal, and verified external course and paper links.

Weak or duplicative ideas were removed. For example, a "trading bot" was rejected because it requires probability, statistics and market data not available in Early Spring. A "full interpreter with type system" was rejected because it requires discrete math and algorithms not yet taught. A "GPU accelerator" was rejected because it requires architecture courses not yet taken.

---

## 7. Complete project catalogue

### Foundational integration projects

| ID | Title | Discipline | Level | Duration | Checkpoint |
|---|---|---|---|---|---|
| P-F1 | Number-System and Numerical-Diagnostics Toolkit | EECS + Mathematics | 1 | 3 weeks | IAP 2027 |
| P-F2 | Python Monte Carlo and Statistical Simulation Toolkit | EECS + Mathematics | 1-2 | 4 weeks | Week 6-10 |
| P-F3 | Graph Algorithms and Network Analysis Tool | EECS | 1-2 | 4 weeks | Week 8-12 |
| P-F4 | Tiny Language Evaluator with Environment Model | EECS | 1-2 | 4 weeks | Week 6-10 |
| P-F5 | Classical Mechanics Trajectory and Energy Simulator | EECS + Physics | 1 | 3 weeks | Week 4-8 |
| P-F6 | Digital Logic and Boolean Function Toolkit | EECS + Hardware | 1 | 3 weeks | Week 2-6 |
| P-F7 | Materials Property and Crystal Structure Calculator | EECS + Chemistry | 1 | 2 weeks | Week 4-8 |

### Intermediate engineering projects

| ID | Title | Discipline | Level | Duration | Checkpoint |
|---|---|---|---|---|---|
| P-I1 | Authorized C Memory-Safety Laboratory and Mitigation Guide | Security | 2 | 5 weeks | Week 4-10 |
| P-I2 | Cache and Memory Hierarchy Microbenchmark in C | Systems | 2 | 4 weeks | Week 8-14 |
| P-I3 | Secure Coding Pattern Scanner for C Source | Security + Software Engineering | 2 | 3 weeks | Week 6-10 |
| P-I4 | Data Structure and Algorithm Performance Comparison Harness | EECS | 2 | 4 weeks | Week 8-12 |
| P-I5 | Numerical Model Fitting and Validation Toolkit | EECS + Mathematics | 2 | 4 weeks | Week 5-10 |
| P-I6 | Reproducible Experiment and Backtest Harness | EECS + Research | 2 | 3 weeks | Week 10-14 |

### Advanced interdisciplinary projects

| ID | Title | Discipline | Level | Duration | Checkpoint |
|---|---|---|---|---|---|
| P-A1 | Cross-Language Numerical Representation Audit (Python and C) | EECS + Mathematics | 3 | 5 weeks | IAP 2027 |
| P-A2 | Hardware Measurement and Data Acquisition Lab | Hardware + EECS | 3 | 4 weeks | IAP 2027 (equipment dependent) |

### Research extension projects

| ID | Title | Discipline | Level | Duration | Checkpoint |
|---|---|---|---|---|---|
| P-R1 | Memory-Safety Research Instrument for C Programs | Security + Research | 3 | 6 weeks | Summer 2027 |

### Flagship projects

| ID | Title | Discipline | Level | Duration | Checkpoint |
|---|---|---|---|---|---|
| P-G1 | Integrated Systems and Numerical Reliability Portfolio | EECS + Mathematics + Security | 3 | 8 weeks | IAP 2027 |

Existing capstones are not duplicated here. They remain separate records and are audited in Section 14.

---

## 8. Full specifications for recommended projects

The following projects are recommended for Early Spring 2027 or its immediate follow-on windows. Each specification follows the required structure.

### P-F1. Number-System and Numerical-Diagnostics Toolkit

Identity:
- Title: Number-System and Numerical-Diagnostics Toolkit.
- Unique stable ID: `number-system-toolkit`.
- Discipline: EECS and Mathematics.
- Difficulty level: Moderate.
- Category: Foundational integration.
- Estimated duration: 3 weeks.
- Estimated hours per week: 12-15.
- Recommended checkpoint: IAP 2027 (26 April 2027 to 16 May 2027).

Problem and motivation:
Software that handles money, counts, indices or sensor readings can silently produce wrong answers because of integer overflow, two's-complement wrap-around or floating-point non-exactness. The errors are invisible until they cause a failure. The project is appropriate at this stage because it uses only Python, C, precalculus algebra and classical mechanics vectors.

Academic foundations:
- 6.100: Python variables, arithmetic, functions, lists, loops. Used for the Python side and test harness.
- 6.1903: C programming, pointers, memory representation, stack and heap, assembly. Used for the C side and bit-level explanation.
- 6.001: Abstraction, data, procedures. Used to structure the converter.
- CS106B: Abstractions, data structures. Used for CLI and test organization.
- Math 1A/1B: Algebra, functions, number systems. Used for conversion formulas and error bounds.
- 8.012: Vectors, coordinates. Used lightly for magnitude and ulp spacing.
- ENGR 40M: Binary numbers and codes. Used for bit-level explanation.

Learning objectives:
1. Implement a converter that prints binary, two's-complement and IEEE 754 binary64 representations and converts back.
2. Implement a diagnostic for absolute and relative error versus an exact reference and ulp spacing.
3. Produce a test suite with at least 10 cases including boundaries and negative numbers.
4. Write a 2-page technical note on where representation silently changes a value.
5. Build and run cleanly with sanitizers.

Technical scope:
- Components: `convert` (C), `diag` (Python), `tests/`, `README.md`.
- Math: binary64 layout, two's complement, ulp spacing.
- Tools: gcc, Python 3. No external libraries.

Research methodology:
- Literature review: CS:APP Chapter 2, Python floating-point tutorial, Goldberg (1991).
- Hypothesis: round-trip conversion is exact iff the value is representable; otherwise error is at most 0.5 ulp.
- Baseline: Python `float` and `struct`.
- Metrics: failing round-trips, max relative error, ulp distance.
- Limitations: only binary64; no decimal floating point.

Deliverables:
- Working C and Python code, test suite, README, technical note, one diagram.

Assessment rubric (100 points):
- Mathematical correctness — 25
- Technical correctness — 20
- Engineering quality — 20
- Depth of understanding — 15
- Research methodology — 10
- Documentation — 10

Extension opportunities:
- Extended precision and decimal floating point.
- Formal verification of conversion routines.
- Apply the toolkit to audit a small financial calculation.

Resources:
- CS:APP Chapter 2: https://csapp.cs.cmu.edu/
- Goldberg (1991): https://dl.acm.org/doi/10.1145/103162.103163
- Python floating-point tutorial: https://docs.python.org/3/tutorial/floatingpoint.html

### P-F2. Python Monte Carlo and Statistical Simulation Toolkit

Identity:
- Title: Python Monte Carlo and Statistical Simulation Toolkit.
- Unique stable ID: `monte-carlo-simulation-toolkit`.
- Discipline: EECS and Mathematics.
- Difficulty level: Moderate.
- Category: Foundational integration.
- Estimated duration: 4 weeks.
- Estimated hours per week: 8-10.
- Recommended checkpoint: Weeks 6-10 of Early Spring 2027 (after 6.100 probability and optimization).

Problem and motivation:
Monte Carlo methods appear in risk, pricing and simulation. The project teaches sampling, variance, convergence and honest error reporting. It is appropriate because 6.100 covers probability, distributions, variance, random walks and optimization.

Academic foundations:
- 6.100: Probability, distributions, variance, random walks, optimization, bisection, curve fitting.
- Math 1A/1B: Algebra, functions.
- 8.012: Vectors (for multi-dimensional sampling).

Learning objectives:
1. Implement sample mean, variance, standard error and confidence intervals.
2. Simulate random walks and measure variance accumulation.
3. Estimate a quantity by Monte Carlo and report error versus sample size.
4. Compare at least two estimators and explain bias and variance.
5. Produce a reproducible notebook with plots.

Technical scope:
- Components: `sim/` module, estimators, tests, notebook, README.
- Tools: Python 3, matplotlib. No external statistics libraries beyond standard library; NumPy optional.

Research methodology:
- Literature review: Grinstead and Snell, MIT OCW 18.05.
- Hypothesis: Monte Carlo error scales as 1/sqrt(n) for independent samples.
- Baseline: analytic values for known distributions.
- Metrics: bias, variance, coverage, runtime.
- Limitations: only independent samples; no variance reduction beyond antithetic (optional).

Deliverables:
- Python module with tests, notebook, plots, README.

Assessment rubric:
- Mathematical correctness (estimators, variance) — 25
- Technical correctness (simulation, reproducibility) — 20
- Engineering quality — 20
- Depth of understanding — 15
- Experimental rigor — 10
- Documentation — 10

Resources:
- Grinstead and Snell: https://math.dartmouth.edu/~prob/prob/prob.pdf
- MIT OCW 18.05: https://ocw.mit.edu/courses/18-05-introduction-to-probability-and-statistics-spring-2022/
- Python docs: https://docs.python.org/3/

### P-F3. Graph Algorithms and Network Analysis Tool

Identity:
- Title: Graph Algorithms and Network Analysis Tool.
- Unique stable ID: `graph-algorithms-tool`.
- Discipline: EECS.
- Difficulty level: Moderate.
- Category: Foundational integration.
- Estimated duration: 4 weeks.
- Estimated hours per week: 8-10.
- Recommended checkpoint: Weeks 8-12 (after 6.100 graphs and shortest paths).

Problem and motivation:
Graphs model networks, dependencies and paths. The project turns course algorithms into a tested, reusable tool. It is appropriate because 6.100 covers dictionaries, graphs, BFS, shortest paths, DFS, recursion and Dijkstra.

Academic foundations:
- 6.100: Dictionaries, tuples, graphs, hashing, BFS, shortest paths, DFS, recursion, Dijkstra.
- CS106B: Abstractions, recursion, collections.

Learning objectives:
1. Implement BFS, DFS, Dijkstra and (optionally) A* with tests.
2. Parse a graph from a file and output paths and distances.
3. Compare algorithm performance on at least two graph sizes.
4. Write a short analysis of when each algorithm is appropriate.
5. Produce a clean CLI and README.

Technical scope:
- Components: graph module, algorithms, parser, tests, CLI, README.
- Tools: Python 3 or C++. No external graph libraries.

Research methodology:
- Baseline: brute-force or networkx comparison (if available).
- Metrics: runtime, path correctness, memory.
- Limitations: no negative weights for Dijkstra; no parallel.

Deliverables:
- Code, tests, CLI, analysis note, README.

Assessment rubric:
- Algorithmic correctness — 25
- Technical quality — 20
- Engineering quality — 20
- Depth of understanding — 15
- Performance analysis — 10
- Documentation — 10

Resources:
- 6.100 official site: https://introcomp.mit.edu/spring26

### P-F4. Tiny Language Evaluator with Environment Model

Identity:
- Title: Tiny Language Evaluator with Environment Model.
- Unique stable ID: `tiny-language-evaluator`.
- Discipline: EECS.
- Difficulty level: Moderate.
- Category: Foundational integration.
- Estimated duration: 4 weeks.
- Estimated hours per week: 8-10.
- Recommended checkpoint: Weeks 6-10 (after 6.001 data abstraction and higher-order procedures).

Problem and motivation:
Understanding how a language executes (environments, evaluation) is the foundation of compiler, OS and security work. The project forces explicit design decisions about scope and evaluation. It is appropriate because 6.001 covers procedures, recursion, data abstraction and higher-order procedures. It is smaller than the full interpreter capstone and uses only available knowledge.

Academic foundations:
- 6.001: Procedures, recursion, data abstraction, higher-order procedures, environments.
- 6.100: Python or Scheme implementation skills.

Learning objectives:
1. Define a tiny language (arithmetic, conditionals, let, functions) with a written grammar.
2. Implement a parser and evaluator.
3. Implement lexical scope with environment frames.
4. Write a 2-3 page semantics note.
5. Pass at least 15 test programs including recursion and closures.

Technical scope:
- Components: lexer, parser, AST, evaluator, environment, tests, semantics note.
- Tools: Python 3 or Scheme. No external libraries.

Research methodology:
- Hypothesis: evaluator agrees with written semantics on all tests.
- Baseline: manual evaluation of sample programs.
- Limitations: no type system, no optimization, no concurrency.

Deliverables:
- Code, tests, semantics note, README.

Assessment rubric:
- Semantic correctness — 20
- Technical correctness — 25
- Engineering quality — 20
- Depth of understanding — 15
- Documentation — 10
- Research methodology — 10

Resources:
- 6.001 OCW: https://ocw.mit.edu/courses/6-001-structure-and-interpretation-of-computer-programs-spring-2005/

### P-F5. Classical Mechanics Trajectory and Energy Simulator

Identity:
- Title: Classical Mechanics Trajectory and Energy Simulator.
- Unique stable ID: `mechanics-trajectory-simulator`.
- Discipline: EECS and Physics.
- Difficulty level: Moderate.
- Category: Foundational integration.
- Estimated duration: 3 weeks.
- Estimated hours per week: 6-8.
- Recommended checkpoint: Weeks 4-8 (after 8.012 vectors and Newton's laws).

Problem and motivation:
Physics becomes concrete when equations are implemented and checked against conservation laws. The project is appropriate because 8.012 covers vectors, Newton's laws and energy.

Academic foundations:
- 8.012: Vectors, coordinates, Newton's laws, energy, oscillations.
- 6.100: Python, simulation, plotting.
- Math 1A/1B: Algebra, trigonometry.

Learning objectives:
1. Simulate projectile motion with drag (optional) and check energy conservation.
2. Simulate a spring-mass system and compare period with the analytic formula.
3. Plot trajectories and energy over time.
4. Write a short note on numerical error in the integration.
5. Include tests for limiting cases (zero gravity, zero initial velocity).

Technical scope:
- Components: simulator, integrator (Euler or Verlet), plots, tests, README.
- Tools: Python 3, matplotlib.

Research methodology:
- Hypothesis: energy is conserved up to integration error.
- Baseline: analytic formulas.
- Metrics: energy drift, period error.
- Limitations: no 3D (optional), no relativistic effects.

Deliverables:
- Code, plots, tests, note, README.

Assessment rubric:
- Physical correctness — 25
- Numerical correctness — 20
- Engineering quality — 20
- Depth of understanding — 15
- Documentation — 10
- Experimental rigor — 10

Resources:
- 8.012 class page: (see repository `content/classes/8-012.yaml`)

### P-F6. Digital Logic and Boolean Function Toolkit

Identity:
- Title: Digital Logic and Boolean Function Toolkit.
- Unique stable ID: `digital-logic-toolkit`.
- Discipline: EECS and Hardware.
- Difficulty level: Moderate.
- Category: Foundational integration.
- Estimated duration: 3 weeks.
- Estimated hours per week: 6-8.
- Recommended checkpoint: Weeks 2-6 (after ENGR 40M binary codes and 6.1903 binary).

Problem and motivation:
Digital logic is the bridge between binary arithmetic and hardware. The project makes truth tables, Karnaugh maps (optional) and simple circuits concrete. It is appropriate because ENGR 40M and 6.1903 cover binary numbers and codes.

Academic foundations:
- ENGR 40M: Binary numbers and codes, digital systems.
- 6.1903: Unsigned binary, binary operations.
- Math 1A/1B: Boolean algebra (via algebra).

Learning objectives:
1. Implement truth table generation for Boolean expressions.
2. Implement basic gates and combinational circuits (adder, multiplexer).
3. Optionally render a simple circuit diagram.
4. Write a note on how binary arithmetic maps to gates.
5. Include tests for all gate truth tables.

Technical scope:
- Components: expression parser, gate library, circuit builder, tests, README.
- Tools: Python 3. No external libraries.

Deliverables:
- Code, tests, note, README.

Assessment rubric:
- Correctness (truth tables, circuits) — 25
- Technical quality — 20
- Engineering quality — 20
- Depth of understanding — 15
- Documentation — 10
- Experimental rigor — 10

Resources:
- ENGR 40M class page: (see repository `content/classes/engr-40m.yaml`)

### P-F7. Materials Property and Crystal Structure Calculator

Identity:
- Title: Materials Property and Crystal Structure Calculator.
- Unique stable ID: `materials-property-calculator`.
- Discipline: EECS and Chemistry.
- Difficulty level: Introductory-Moderate.
- Category: Foundational integration.
- Estimated duration: 2 weeks.
- Estimated hours per week: 5-7.
- Recommended checkpoint: Weeks 4-8 (after 3.091 bonding and crystal structure).

Problem and motivation:
Solid-state chemistry becomes tangible when unit cell geometry and density are computed. The project is appropriate because 3.091 covers atomic structure, bonding and crystal structures.

Academic foundations:
- 3.091: Atomic structure, bonding, crystal structures.
- Math 1A/1B: Geometry, algebra.
- 6.100: Python.

Learning objectives:
1. Compute density from unit cell parameters and atomic mass.
2. Compute packing factor for simple crystal structures.
3. Build a small CLI for common structures (SC, BCC, FCC).
4. Write a note linking bonding to structure.
5. Include tests against known values.

Technical scope:
- Components: calculator, CLI, tests, README.
- Tools: Python 3.

Deliverables:
- Code, tests, note, README.

Assessment rubric:
- Physical correctness — 25
- Technical correctness — 20
- Engineering quality — 15
- Depth of understanding — 15
- Documentation — 15
- Experimental rigor — 10

Resources:
- 3.091 class page: (see repository `content/classes/3-091.yaml`)

### P-I1. Authorized C Memory-Safety Laboratory and Mitigation Guide

Identity:
- Title: Authorized C Memory-Safety Laboratory and Mitigation Guide.
- Unique stable ID: `c-memory-safety-lab`.
- Discipline: Software Security.
- Difficulty level: Moderate-High.
- Category: Intermediate engineering.
- Estimated duration: 5 weeks.
- Estimated hours per week: 8-10.
- Recommended checkpoint: Weeks 4-10 (after 6.1903 strings and structs).

Problem and motivation:
Memory safety in C is a foundational security topic. The project builds authorized local labs, sanitizer evidence and mitigation notes. It complements the security research programme S1 without duplicating its weekly deliverables.

Academic foundations:
- 6.1903: C programming, pointers, memory representation, strings, structs, assembly.
- CS:APP Chapters 2-3: integer representations, pointers, stack frames.
- ENGR 40M: Binary numbers and codes.

Learning objectives:
1. Build local C labs for integer conversion, pointers, strings and stack frames.
2. Compile with sanitizers and record warnings.
3. Write a mitigation guide with compiler flags and safe patterns.
4. Complete at least one authorized educational exercise (picoCTF buffer overflow 0/1) and write a root-cause analysis.
5. Produce a reproducible lab README.

Technical scope:
- Components: `lab_types.c`, `lab_ptrs.c`, `lab_strings.c`, `lab_overflow.c`, README, write-ups.
- Tools: gcc, clang, ASan, UBSan. No exploitation of systems not owned.

Safety guard:
- All work is local or on explicitly authorized educational platforms. No live systems, no unauthorized targets.

Research methodology:
- Literature review: CS:APP Chapters 2-3, pwn.college.
- Hypothesis: specific mitigations prevent specific bug classes.
- Baseline: vulnerable variant.
- Metrics: sanitizer findings, exploitability assessment (local only).
- Limitations: local environment only; no claim about real systems.

Deliverables:
- Lab code, README, sanitizer logs, mitigation guide, one authorized exercise write-up.

Assessment rubric:
- Technical correctness (labs, sanitizers) — 20
- Security reasoning (threat model, root cause) — 25
- Engineering quality — 20
- Depth of understanding — 15
- Research methodology — 10
- Documentation — 10

Safety penalty: any scope beyond authorized local code caps the score at 0 and is a failure.

Resources:
- CS:APP: https://csapp.cs.cmu.edu/
- pwn.college: https://pwn.college
- picoCTF: https://play.picoctf.org/practice
- 6.1903 official site: https://llp.mit.edu/6190/FA26

### P-I2. Cache and Memory Hierarchy Microbenchmark in C

Identity:
- Title: Cache and Memory Hierarchy Microbenchmark in C.
- Unique stable ID: `cache-microbenchmark`.
- Discipline: Computer Systems.
- Difficulty level: Moderate-High.
- Category: Intermediate engineering.
- Estimated duration: 4 weeks.
- Estimated hours per week: 8-10.
- Recommended checkpoint: Weeks 8-14 (after 6.1903 memory management).

Problem and motivation:
Memory hierarchy effects are invisible in source code but dominate performance. The project teaches measurement and modelling of real hardware using only C and precalculus. It is a smaller, earlier version of the later matrix kernel capstone and does not require linear algebra.

Academic foundations:
- 6.1903: C, pointers, arrays, memory layout.
- ENGR 40M: Hardware basics.
- 6.100: Python for plotting (optional).

Learning objectives:
1. Measure array traversal time for different strides and sizes.
2. Infer cache line and cache size from measurements.
3. Compare row-major and column-major traversal.
4. Write a report with methodology, results and limitations.
5. Include warm-up, repeated runs and variance reporting.

Technical scope:
- Components: benchmark harness, traversal variants, measurement, plotting, report.
- Tools: C, gcc, Python (optional plotting).

Research methodology:
- Hypothesis: traversal time changes sharply when working set exceeds cache size.
- Baseline: sequential traversal.
- Metrics: time per element, stride effect.
- Limitations: single machine, compiler optimization, noise.

Deliverables:
- Code, raw results, plots, report, README.

Assessment rubric:
- Measurement discipline — 25
- Technical correctness — 20
- Engineering quality — 20
- Depth of understanding — 15
- Documentation — 10
- Experimental rigor — 10

Resources:
- CS:APP Chapter 6 (memory hierarchy): https://csapp.cs.cmu.edu/

### P-I3. Secure Coding Pattern Scanner for C Source

Identity:
- Title: Secure Coding Pattern Scanner for C Source.
- Unique stable ID: `secure-c-scanner`.
- Discipline: Software Security and Software Engineering.
- Difficulty level: Moderate.
- Category: Intermediate engineering.
- Estimated duration: 3 weeks.
- Estimated hours per week: 6-8.
- Recommended checkpoint: Weeks 6-10 (after 6.1903 strings).

Problem and motivation:
Unsafe C patterns recur across codebases. A small static scanner that flags dangerous functions teaches program analysis basics and defensive coding. It is appropriate because 6.1903 covers C strings and pointers.

Academic foundations:
- 6.1903: C strings, pointers, structs.
- 6.100: Python, file I/O, regular expressions or parsing.
- CS106B: Data structures.

Learning objectives:
1. Parse C source files and identify unsafe function calls (strcpy, gets, sprintf without bounds).
2. Report file, line and suggested safe alternative.
3. Handle false positives with a suppression comment.
4. Include tests on sample C files.
5. Write a note on the limits of pattern-based scanning.

Technical scope:
- Components: scanner (Python), rule set, tests, sample files, README.
- Tools: Python 3. No external static analysis tools required.

Deliverables:
- Scanner, rules, tests, samples, note, README.

Assessment rubric:
- Detection correctness — 25
- Technical quality — 20
- Engineering quality — 20
- Depth of understanding — 15
- Documentation — 10
- Research methodology — 10

Resources:
- cppreference C strings: https://en.cppreference.com/w/c/string/byte

### P-I4. Data Structure and Algorithm Performance Comparison Harness

Identity:
- Title: Data Structure and Algorithm Performance Comparison Harness.
- Unique stable ID: `ds-algo-harness`.
- Discipline: EECS.
- Difficulty level: Moderate.
- Category: Intermediate engineering.
- Estimated duration: 4 weeks.
- Estimated hours per week: 8-10.
- Recommended checkpoint: Weeks 8-12 (after 6.100 graphs and CS106B collections).

Problem and motivation:
Implementing and comparing data structures teaches abstraction and performance. The project is appropriate because 6.100 and CS106B cover lists, dictionaries, graphs and recursion.

Academic foundations:
- 6.100: Lists, dictionaries, graphs, recursion.
- CS106B: Abstractions, data structures, collections.

Learning objectives:
1. Implement at least three data structures (dynamic array, linked list, hash table or BST).
2. Benchmark insert, lookup and delete.
3. Compare with Python built-ins and explain differences.
4. Write an analysis note.
5. Include tests and reproducible benchmark commands.

Technical scope:
- Components: data structure library, benchmarks, tests, README.
- Tools: Python 3 or C++.

Deliverables:
- Library, benchmarks, tests, note, README.

Assessment rubric:
- Correctness — 25
- Technical quality — 20
- Engineering quality — 20
- Depth of understanding — 15
- Performance analysis — 10
- Documentation — 10

Resources:
- 6.100 official site: https://introcomp.mit.edu/spring26

### P-I5. Numerical Model Fitting and Validation Toolkit

Identity:
- Title: Numerical Model Fitting and Validation Toolkit.
- Unique stable ID: `model-fitting-toolkit`.
- Discipline: EECS and Mathematics.
- Difficulty level: Moderate.
- Category: Intermediate engineering.
- Estimated duration: 4 weeks.
- Estimated hours per week: 8-10.
- Recommended checkpoint: Weeks 5-10 (after 6.100 curve fitting and validation).

Problem and motivation:
Model fitting and validation are core scientific skills. The project turns 6.100's curve-fitting and validation topics into a reusable tool. It is appropriate because 6.100 covers curve fitting, validation, confidence and statistical significance.

Academic foundations:
- 6.100: Curve fitting, validation, confidence, statistical significance, optimization.
- Math 1A/1B: Functions, algebra.

Learning objectives:
1. Fit polynomial and simple non-linear models to data.
2. Split data into train, validation and test sets.
3. Report error metrics and overfitting signs.
4. Include at least one real or synthetic dataset.
5. Write a note on validation pitfalls.

Technical scope:
- Components: fitting module, data splitter, metrics, tests, notebook, README.
- Tools: Python 3, matplotlib. No ML libraries required.

Deliverables:
- Module, notebook, tests, note, README.

Assessment rubric:
- Mathematical correctness — 25
- Technical correctness — 20
- Engineering quality — 20
- Depth of understanding — 15
- Experimental rigor — 10
- Documentation — 10

Resources:
- 6.100 official site: https://introcomp.mit.edu/spring26

### P-I6. Reproducible Experiment and Backtest Harness

Identity:
- Title: Reproducible Experiment and Backtest Harness.
- Unique stable ID: `reproducible-experiment-harness`.
- Discipline: EECS and Research Methods.
- Difficulty level: Moderate.
- Category: Intermediate engineering.
- Estimated duration: 3 weeks.
- Estimated hours per week: 6-8.
- Recommended checkpoint: Weeks 10-14.

Problem and motivation:
Reproducibility is a research habit. The project builds a harness with fixed seeds, config files and one-command runs. It supports the research programme Q4 without duplicating its report.

Academic foundations:
- 6.100: Functions, files, testing.
- 6.001: Abstraction, procedures.

Learning objectives:
1. Create a harness that runs experiments from a config file.
2. Fix random seeds and record environment.
3. Verify a clean-clone run.
4. Check that all outputs exist.
5. Write a short reproducibility note.

Technical scope:
- Components: harness, config, seed control, output checker, README.
- Tools: Python 3.

Deliverables:
- Harness, config, checker, note, README.

Assessment rubric:
- Reproducibility — 30
- Engineering quality — 20
- Technical correctness — 20
- Depth of understanding — 15
- Documentation — 10
- Research methodology — 5

Resources:
- Python docs: https://docs.python.org/3/

### P-A1. Cross-Language Numerical Representation Audit

Identity:
- Title: Cross-Language Numerical Representation Audit.
- Unique stable ID: `cross-language-numerical-audit`.
- Discipline: EECS and Mathematics.
- Difficulty level: High.
- Category: Advanced interdisciplinary.
- Estimated duration: 5 weeks.
- Estimated hours per week: 10-12.
- Recommended checkpoint: IAP 2027.

Problem and motivation:
The same computation in Python and C can differ due to representation and operation order. The project compares implementations and documents discrepancies. It builds on P-F1 and requires both languages.

Academic foundations:
- 6.100 and 6.1903.
- Math 1A/1B.

Learning objectives:
1. Implement the same numerical computation in Python and C.
2. Compare outputs and explain discrepancies.
3. Build a test suite covering edge cases.
4. Write a technical note.
5. Run with sanitizers.

Technical scope:
- Components: Python module, C module, comparison script, tests, note.
- Tools: Python 3, gcc.

Deliverables:
- Code, tests, comparison results, note, README.

Resources:
- CS:APP Chapter 2: https://csapp.cs.cmu.edu/

### P-A2. Hardware Measurement and Data Acquisition Lab

Identity:
- Title: Hardware Measurement and Data Acquisition Lab.
- Unique stable ID: `hardware-measurement-lab`.
- Discipline: Hardware and EECS.
- Difficulty level: High.
- Category: Advanced interdisciplinary.
- Estimated duration: 4 weeks.
- Estimated hours per week: 8-10.
- Recommended checkpoint: IAP 2027 (equipment dependent).

Problem and motivation:
Physical measurement teaches sensor noise, sampling and calibration. The project is optional because it requires equipment (ENGR 40M lab or similar).

Academic foundations:
- ENGR 40M: Electronics, measurement.
- 6.100: Data analysis, plotting.
- 8.012: Physical systems.

Learning objectives:
1. Acquire data from a sensor (temperature, light or voltage).
2. Calibrate and report uncertainty.
3. Fit a model to the data.
4. Write a lab report.
5. Include error analysis.

Technical scope:
- Components: acquisition script, calibration, analysis, report.
- Tools: Python 3, sensor hardware.

Deliverables:
- Data, analysis, report, README.

Safety and equipment note:
- Requires physical equipment and supervision. If unavailable, simulate the data and state the limitation.

Resources:
- ENGR 40M class page: (see repository `content/classes/engr-40m.yaml`)

### P-R1. Memory-Safety Research Instrument for C Programs

Identity:
- Title: Memory-Safety Research Instrument for C Programs.
- Unique stable ID: `memory-safety-research-instrument`.
- Discipline: Security and Research.
- Difficulty level: High.
- Category: Research extension.
- Estimated duration: 6 weeks.
- Estimated hours per week: 8-10.
- Recommended checkpoint: Summer 2027 (after 6.1903 and 6.1010).

Problem and motivation:
A reusable instrument for measuring memory-safety properties supports later security research. It is deferred because it benefits from 6.1010 software construction and 6.1200 discrete math.

Academic foundations:
- 6.1903, 6.1010, 6.1200 (future).

Learning objectives:
1. Build a small dynamic analysis tool (sanitizer-based) for C programs.
2. Collect and report memory-safety metrics.
3. Write a research-style report.
4. Include reproducible experiments.

Technical scope:
- Components: instrument, experiments, report.
- Tools: C, Python, sanitizers.

Deliverables:
- Instrument, experiments, report, README.

Resources:
- CS:APP: https://csapp.cs.cmu.edu/

### P-G1. Integrated Systems and Numerical Reliability Portfolio

Identity:
- Title: Integrated Systems and Numerical Reliability Portfolio.
- Unique stable ID: `integrated-reliability-portfolio`.
- Discipline: EECS, Mathematics, Security.
- Difficulty level: High.
- Category: Flagship.
- Estimated duration: 8 weeks.
- Estimated hours per week: 10-12.
- Recommended checkpoint: IAP 2027.

Problem and motivation:
The flagship integrates P-F1, P-I1 and P-I2 into one portfolio with a unified report. It demonstrates systems thinking, numerical care and security discipline.

Academic foundations:
- All Early Spring subjects.

Learning objectives:
1. Combine number-system diagnostics, memory-safety labs and cache benchmarks.
2. Produce a unified report with cross-cutting analysis.
3. Demonstrate reproducibility.
4. Present a 10-minute technical briefing.

Technical scope:
- Components: combined repository, unified report, presentation.
- Tools: Python, C, gcc.

Deliverables:
- Combined repository, report, presentation, README.

Resources:
- CS:APP: https://csapp.cs.cmu.edu/
- Goldberg (1991): https://dl.acm.org/doi/10.1145/103162.103163

---

## 9. Project prerequisites and knowledge dependencies

| Project | Directly taught knowledge | Reinforced through implementation | Additional knowledge to learn | Deliberately excluded |
|---|---|---|---|---|
| P-F1 | 6.100, 6.1903, Math 1A/1B | C, Python, testing | IEEE 754 details, sanitizers | Decimal floating point, formal verification |
| P-F2 | 6.100 probability | Simulation, plotting | Monte Carlo error, confidence intervals | Variance reduction beyond antithetic |
| P-F3 | 6.100 graphs | Algorithm implementation | Parsing, CLI design | Negative-weight shortest paths |
| P-F4 | 6.001 | Parsing, environments | Operational semantics | Type systems, optimization |
| P-F5 | 8.012, 6.100 | Numerical integration | Energy conservation checks | Relativistic mechanics |
| P-F6 | ENGR 40M, 6.1903 | Boolean algebra | Circuit design | HDL, FPGA |
| P-F7 | 3.091, Math 1A/1B | Geometry | Crystal structures | Quantum mechanics |
| P-I1 | 6.1903 | Sanitizers, debugging | Threat modelling, CTF methods | Real-system exploitation |
| P-I2 | 6.1903 | Measurement, statistics | Cache behaviour | NUMA, GPU |
| P-I3 | 6.1903, 6.100 | Parsing, analysis | Static analysis limits | Full compiler front-end |
| P-I4 | 6.100, CS106B | Benchmarking | Complexity analysis | Advanced data structures |
| P-I5 | 6.100 | Validation, statistics | Model selection | Machine learning |
| P-I6 | 6.100, 6.001 | Reproducibility | Experiment design | Distributed execution |
| P-A1 | 6.100, 6.1903 | Cross-language comparison | Floating-point details | Extended precision |
| P-A2 | ENGR 40M, 6.100 | Measurement | Uncertainty analysis | Advanced sensors |
| P-R1 | Future subjects | Instrumentation | Dynamic analysis | Kernel-level tools |
| P-G1 | All Early Spring | Integration | Technical presentation | Publication claims |

---

## 10. Recommended academic checkpoint for each project

| Project | Checkpoint | Reason |
|---|---|---|
| P-F1 | IAP 2027 | Requires 6.1903 complete (18 April 2027) |
| P-F2 | Weeks 6-10 | Requires 6.100 probability (available by Week 3) |
| P-F3 | Weeks 8-12 | Requires 6.100 graphs (available by Week 6) |
| P-F4 | Weeks 6-10 | Requires 6.001 data abstraction (available by Week 3) |
| P-F5 | Weeks 4-8 | Requires 8.012 vectors and Newton's laws (available by Week 3) |
| P-F6 | Weeks 2-6 | Requires 6.1903 binary (available Week 1) |
| P-F7 | Weeks 4-8 | Requires 3.091 bonding (available by Week 3) |
| P-I1 | Weeks 4-10 | Requires 6.1903 strings (available Week 4) |
| P-I2 | Weeks 8-14 | Requires 6.1903 memory management (available Week 9) |
| P-I3 | Weeks 6-10 | Requires 6.1903 strings (available Week 4) |
| P-I4 | Weeks 8-12 | Requires 6.100 graphs and CS106B (available Week 6) |
| P-I5 | Weeks 5-10 | Requires 6.100 curve fitting (available Week 5) |
| P-I6 | Weeks 10-14 | Requires 6.100 testing habits (available by Week 5) |
| P-A1 | IAP 2027 | Requires both languages complete |
| P-A2 | IAP 2027 | Requires equipment and 6.100 complete |
| P-R1 | Summer 2027 | Requires 6.1010 and 6.1200 |
| P-G1 | IAP 2027 | Integrates completed foundational projects |

---

## 11. Workload estimates

The Early Spring term has 75 units (approximately 75 hours per week of coursework). The research programme adds 2 hours per day (14 hours per week). The student cannot take many projects at full load during the term.

Recommended workload rules:

- No more than one core project active at a time during the term.
- Recommended projects run at 6-10 hours per week and should be started only after the relevant subject material is covered.
- Advanced and flagship projects belong in lighter windows (IAP, break, early summer).
- Total project load during the term should not exceed 10 hours per week.

| Project | Hours/week | Term weeks | Total hours | Window |
|---|---|---|---|---|
| P-F1 | 12-15 | 3 | 40 | IAP 2027 |
| P-F2 | 8-10 | 4 | 35 | Term weeks 6-10 |
| P-F3 | 8-10 | 4 | 35 | Term weeks 8-12 |
| P-F4 | 8-10 | 4 | 35 | Term weeks 6-10 |
| P-F5 | 6-8 | 3 | 21 | Term weeks 4-8 |
| P-F6 | 6-8 | 3 | 21 | Term weeks 2-6 |
| P-F7 | 5-7 | 2 | 12 | Term weeks 4-8 |
| P-I1 | 8-10 | 5 | 45 | Term weeks 4-10 |
| P-I2 | 8-10 | 4 | 35 | Term weeks 8-14 |
| P-I3 | 6-8 | 3 | 21 | Term weeks 6-10 |
| P-I4 | 8-10 | 4 | 35 | Term weeks 8-12 |
| P-I5 | 8-10 | 4 | 35 | Term weeks 5-10 |
| P-I6 | 6-8 | 3 | 21 | Term weeks 10-14 |
| P-A1 | 10-12 | 5 | 55 | IAP 2027 |
| P-A2 | 8-10 | 4 | 35 | IAP 2027 |
| P-R1 | 8-10 | 6 | 55 | Summer 2027 |
| P-G1 | 10-12 | 8 | 90 | IAP 2027 |

---

## 12. Project progression map

The progression moves from single-subject practice to integration:

1. Early weeks (2-6): P-F6 (digital logic), P-F7 (materials), P-F5 (mechanics) — small, single-subject.
2. Mid term (5-10): P-F2 (Monte Carlo), P-F4 (evaluator), P-I1 (memory safety), P-I3 (scanner), P-I5 (model fitting) — two-subject integration.
3. Late term (8-14): P-F3 (graphs), P-I2 (cache benchmark), P-I4 (data structures), P-I6 (reproducibility) — engineering discipline.
4. IAP 2027: P-F1 (number systems), P-A1 (cross-language audit), P-A2 (hardware measurement), P-G1 (flagship) — integration of completed work.
5. Summer 2027: P-R1 (research instrument) — research extension.

The existing capstones sit on top of this progression:

- Capstone 1 (number systems) becomes P-F1 at IAP 2027.
- Capstone 2 (interpreter) is split: P-F4 now, full capstone later (IAP 2028).
- Capstone 3 (matrix kernel) remains deferred to Summer 2028.
- Capstone 4 (timing framework) remains deferred to Junior Fall 2028.

---

## 13. Research and resource bibliography

All resources below are taken from the repository or from verified external sources cited in the research programme.

### Primary course sources

- 6.100 official site: https://introcomp.mit.edu/spring26
- 6.1903 official site: https://llp.mit.edu/6190/FA26
- 6.001 OCW: https://ocw.mit.edu/courses/6-001-structure-and-interpretation-of-computer-programs-spring-2005/
- MIT OCW 18.06: https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/
- MIT OCW 18.01: https://ocw.mit.edu/courses/18-01-single-variable-calculus-fall-2006/
- MIT OCW 18.05: https://ocw.mit.edu/courses/18-05-introduction-to-probability-and-statistics-spring-2022/

### Textbooks and papers

- CS:APP: https://csapp.cs.cmu.edu/
- Goldberg (1991): https://dl.acm.org/doi/10.1145/103162.103163
- Higham (2002): https://doi.org/10.1137/1.9780898718027
- Trefethen and Bau (1997): https://doi.org/10.1137/1.9780898719574
- Markowitz (1952): https://doi.org/10.1111/j.1540-6261.1952.tb01525.x
- Ledoit and Wolf (2004): https://doi.org/10.1016/S0047-259X(03)00096-4
- Black and Scholes (1973): https://doi.org/10.1086/260062
- Roll (1984): https://doi.org/10.1111/j.1540-6261.1984.tb03863.x
- Bailey et al. (2014): https://www.ams.org/notices/201405/rnoti-p458.pdf
- Harvey et al. (2016): https://doi.org/10.1093/rfs/hhv059
- Kahan (1965): https://dl.acm.org/doi/10.1145/363707.363723
- Grinstead and Snell: https://math.dartmouth.edu/~prob/prob/prob.pdf
- Glasserman: https://doi.org/10.1007/978-0-387-21617-1
- Boyd and Vandenberghe: https://web.stanford.edu/~boyd/cvxbook/
- DeMiguel et al. (2009): https://doi.org/10.1093/rfs/hhm075

### Security and systems sources

- pwn.college: https://pwn.college
- picoCTF: https://play.picoctf.org/practice
- cppreference C strings: https://en.cppreference.com/w/c/string/byte

### Documentation

- Python docs: https://docs.python.org/3/
- NumPy docs: https://numpy.org/doc/stable/

---

## 14. Projects retained, redesigned or deferred

### Existing capstones

1. Number-System and Numerical-Diagnostics Toolkit (capstone 1):
   - Retained.
   - Belongs in Early Spring progression: yes, as P-F1.
   - Prerequisites justified: yes.
   - Scope appropriate: yes.
   - Calendar placement: IAP 2027 (as proposed).

2. Small Interpreter with Documented Memory Model (capstone 2):
   - Redesigned in scope for Early Spring: split into P-F4 (tiny evaluator) now and the full capstone later.
   - Full capstone deferred to IAP 2028 because it requires 6.1200, 18.01 and 18.02.
   - Prerequisites justified: yes for the later placement.

3. Cache-Aware Matrix Kernel Benchmark with Roofline Model (capstone 3):
   - Deferred to Summer 2028.
   - Requires 18.06, 18.330, 6.1910 and 6.5900.
   - A smaller version (P-I2) is proposed for Early Spring.

4. Authorized Timing-Measurement and Analysis Framework (capstone 4):
   - Deferred to Junior Fall 2028.
   - Requires 6.1810, 18.600, 6.5900 and 6.437.

### Discrepancy between proposal and live Projects page

The capstone proposal recommends specific calendar windows. The live Projects page shows all four capstones with status "Upcoming" and progress 0. The page does not encode the recommended windows, because no calendar activities exist. This is correct: status follows actual records. If calendar activities are later approved, they should carry `projectId` references so notifications route to the exact project.

### Sample project placeholder

The file `content/projects/sample-backtest-skeleton.mdx` is marked `sample: true`. It should remain during development as a layout reference. It should be removed in a later cleanup phase, after at least one real project is published and the layout is validated. It should not be counted as a real project.

---

## 15. Recommended Early Spring project selection

Recommended selection for a freshman carrying 75 units plus 14 hours per week of research:

Core (essential integration):
- P-F1 Number-System Toolkit (IAP 2027).
- P-F4 Tiny Language Evaluator (term weeks 6-10).
- P-I1 Authorized C Memory-Safety Lab (term weeks 4-10).

Recommended (substantial):
- P-F2 Monte Carlo Toolkit (term weeks 6-10).
- P-F3 Graph Algorithms Tool (term weeks 8-12).
- P-I2 Cache Microbenchmark (term weeks 8-14).

Advanced (optional):
- P-F5 Mechanics Simulator.
- P-F6 Digital Logic Toolkit.
- P-F7 Materials Calculator.
- P-I3 Secure Coding Scanner.
- P-I4 Data Structure Harness.
- P-I5 Model Fitting Toolkit.
- P-I6 Reproducibility Harness.
- P-A1 Cross-Language Audit.
- P-A2 Hardware Measurement Lab.

Research extension:
- P-R1 Memory-Safety Research Instrument (Summer 2027).

Flagship:
- P-G1 Integrated Reliability Portfolio (IAP 2027).

The student should not attempt all of these. A realistic term selection is: one core term project (P-F4 or P-I1) plus one recommended term project (P-F2 or P-F3), with P-F1 and P-G1 in IAP 2027.

---

## 16. Risks, assumptions and unavailable resources

Risks:
- The term is already dense (75 units plus research). Project overload is the main risk.
- 6.100 and 6.1903 schedules may slip; checkpoints must move with them.
- Hardware projects (P-A2) depend on equipment and supervision.

Assumptions:
- The student completes subjects on the published schedule.
- External course links remain available.
- The student has a working C and Python toolchain.

Unavailable or not verified:
- External lecture PDFs, videos and problem sets were not downloaded or read in full. Only URLs and repository metadata were used.
- No progress evidence exists beyond `in-progress` status flags. Mastery claims are conservative.
- The study log is empty, so practised work is not verified.
- The six subjects listed in the mission statement do not match the repository's Early Spring 2027 schedule; this discrepancy is reported in Section 1.

---

## 17. Academic quality-control assessment

- Every project has a defensible curricular connection to at least one Early Spring subject.
- No project assumes knowledge not taught by its checkpoint.
- Projects are meaningfully distinct: they cover number systems, statistics, graphs, interpreters, physics, digital logic, chemistry, memory safety, performance, static analysis, data structures, model fitting, reproducibility, cross-language audit, hardware measurement, research instrumentation and integration.
- Projects are technically substantial: each requires implementation, testing and a written analysis.
- Research projects have real research questions and evaluation methods.
- Mathematical projects contain actual mathematical work (conversion formulas, error bounds, statistics, geometry).
- Quantitative projects are not merely trading-bot exercises; they focus on numerical reliability and statistics.
- Security projects are safe, authorized and technically meaningful.
- Hardware projects state realistic equipment requirements.
- Resource references are real and verified against the repository.
- Workload estimates are plausible and respect the existing curriculum.
- The programme complements rather than replaces the academic curriculum.

Weak projects were removed during discovery. The catalogue contains only candidates that meet all quality criteria.

---

## 18. Summary matrices

### Matrix A: Project summary

| Project | Discipline | Level | Prerequisites | Knowledge applied | Duration | Recommended checkpoint | Priority |
|---|---|---|---|---|---|---|---|
| P-F1 Number-System Toolkit | EECS + Math | 1 | 6.100, 6.1903 | Representation, error | 3 wk | IAP 2027 | Core |
| P-F2 Monte Carlo Toolkit | EECS + Math | 1-2 | 6.100 | Probability, simulation | 4 wk | Term wk 6-10 | Recommended |
| P-F3 Graph Algorithms Tool | EECS | 1-2 | 6.100 | Graphs, search | 4 wk | Term wk 8-12 | Recommended |
| P-F4 Tiny Evaluator | EECS | 1-2 | 6.001 | Environments, evaluation | 4 wk | Term wk 6-10 | Core |
| P-F5 Mechanics Simulator | EECS + Physics | 1 | 8.012 | Vectors, Newton's laws | 3 wk | Term wk 4-8 | Optional |
| P-F6 Digital Logic Toolkit | EECS + Hardware | 1 | ENGR 40M | Binary, gates | 3 wk | Term wk 2-6 | Optional |
| P-F7 Materials Calculator | EECS + Chemistry | 1 | 3.091 | Crystal structure | 2 wk | Term wk 4-8 | Optional |
| P-I1 Memory-Safety Lab | Security | 2 | 6.1903 | C, pointers, strings | 5 wk | Term wk 4-10 | Core |
| P-I2 Cache Microbenchmark | Systems | 2 | 6.1903 | Memory hierarchy | 4 wk | Term wk 8-14 | Recommended |
| P-I3 Secure Coding Scanner | Security + SE | 2 | 6.1903 | C strings, parsing | 3 wk | Term wk 6-10 | Optional |
| P-I4 DS/Algo Harness | EECS | 2 | 6.100, CS106B | Data structures | 4 wk | Term wk 8-12 | Optional |
| P-I5 Model Fitting Toolkit | EECS + Math | 2 | 6.100 | Curve fitting | 4 wk | Term wk 5-10 | Optional |
| P-I6 Reproducibility Harness | EECS + Research | 2 | 6.100 | Experiment design | 3 wk | Term wk 10-14 | Optional |
| P-A1 Cross-Language Audit | EECS + Math | 3 | 6.100, 6.1903 | Representation | 5 wk | IAP 2027 | Advanced |
| P-A2 Hardware Measurement Lab | Hardware + EECS | 3 | ENGR 40M | Measurement | 4 wk | IAP 2027 | Advanced |
| P-R1 Memory-Safety Instrument | Security + Research | 3 | Future subjects | Dynamic analysis | 6 wk | Summer 2027 | Research extension |
| P-G1 Integrated Portfolio | EECS + Math + Security | 3 | All Early Spring | Integration | 8 wk | IAP 2027 | Flagship |

### Matrix B: Coverage of Early Spring subjects

| Subject | Projects that apply it |
|---|---|
| Math 1A/1B | P-F1, P-F2, P-F4, P-F5, P-F6, P-F7, P-A1, P-G1 |
| 6.100 | P-F1, P-F2, P-F3, P-F5, P-F7, P-I3, P-I4, P-I5, P-I6, P-A1, P-A2, P-G1 |
| 8.012 | P-F1, P-F2, P-F5, P-G1 |
| ENGR 40M | P-F1, P-F6, P-I2, P-A2, P-G1 |
| 3.091 | P-F7, P-G1 |
| 6.001 | P-F4, P-I6, P-G1 |
| 6.1903 | P-F1, P-I1, P-I2, P-I3, P-A1, P-G1 |
| CS106B | P-F1, P-F3, P-I4, P-G1 |

---

## Final note

This proposal is analysis and design only. No production curriculum, calendar, research programme, project, notification or tracking data has been modified. No commits or pushes have been made. Awaiting explicit approval before implementation.
