# Capstone Academic Placement Audit

**Status:** Audit only. No project catalogue, calendar, curriculum, research programme or application data has been changed. Implementation of any schedule change requires explicit approval.

**Scope:** All 17 research-grade projects in `content/projects/*.mdx` (stable IDs preserved). The three earlier capstones (`small-interpreter`, `cache-aware-matrix-kernel`, `authorized-timing-measurement-framework`) are preserved and are not re-allocated here. The sample project (`sample-backtest-skeleton`) is excluded.

**Method:** This audit is built from the repository's actual class schedules (`content/classes/*.yaml`), academic calendar (`content/campus.yaml`), curriculum roadmaps (`content/curriculum/*.yaml`), semester plan (`content/semester.yaml`) and project records (`content/projects/*.mdx`). Where a subject has no class YAML in the repository, only its term placement is used and the limitation is stated.

---

## Part I — Curriculum analysis

### 1.1 Academic calendar (from `content/campus.yaml`)

| Session | Level | Start | End | Duration |
|---|---|---|---|---|
| Early Spring 2027 | Freshman | 2027-01-04 | 2027-04-18 | 15 weeks |
| Inter-semester Break | Freshman | 2027-04-19 | 2027-04-25 | 1 week |
| IAP 2027 | Freshman | 2027-04-26 | 2027-05-23 | 4 weeks |
| Summer 2027 | Freshman | 2027-05-24 | 2027-09-05 | 15 weeks |
| Fall Transition | Sophomore | 2027-09-06 | 2027-09-08 | 3 days |
| Fall 2027 | Sophomore | 2027-09-09 | (classes begin) | 15 weeks |
| IAP 2028 | Sophomore | 2028-01-03 | 2028-01-28 | 4 weeks |
| Spring 2028 | Sophomore | 2028-01-31 | 2028-05-14 | 15 weeks |
| Summer 2028 | Sophomore | 2028-05-22 | 2028-09-03 | 15 weeks |
| Junior Fall 2028 | Junior | 2028-09-06 | (classes begin) | 15 weeks |

### 1.2 Important discrepancy to report

The mission statement and the user's prompt describe Early Spring 2027 as containing 18.01, 8.02, 6.1910, 6.1010, 6.1200 and 18.C20. The repository does not support that list for Early Spring 2027. According to `content/campus.yaml` and `content/semester.yaml`, the Early Spring 2027 subjects are:

- Math 1A/1B (Precalculus, UC Irvine)
- 6.100 (Introduction to Computer Science Programming in Python)
- 8.012 (Classical Mechanics)
- ENGR 40M (An Introduction to Making: What is EE?, Stanford)
- 3.091 (Introduction to Solid State Chemistry)
- 6.001 (Structure and Interpretation of Computer Programs)
- 6.1903 (Introduction to Low-level Programming in C and Assembly)
- CS106B (Programming Abstractions, Stanford)

The six subjects in the mission statement are the **Summer 2027** subjects in the repository. This audit uses the repository's actual Early Spring 2027 schedule and reports the discrepancy instead of silently replacing it. The subjects 18.01, 8.02, 6.1910, 6.1010, 6.1200 and 18.C20 become available in Summer 2027.

### 1.3 Early Spring 2027 subjects and lecture progression

The following knowledge maps are built from `content/classes/*.yaml` for the eight Early Spring 2027 subjects. Only these subjects have class YAML files in the repository.

**6.100 — Introduction to Computer Science Programming in Python (Jan 4 – Apr 18, 2027).**
Lecture availability by date:
- 2027-01-04 L1 Intro, objects, variables, branching
- 2027-01-06 L2 Looping, enumeration, functions
- 2027-01-11 L3 Lists, mutation, scope
- 2027-01-13 L4 Wrap-up functions, simulation, stochastic programs
- 2027-01-19 L5 Random walks, functions as arguments
- 2027-01-20 L6 Probability, distributions, variance
- 2027-01-25 L7 Continuous optimization, bisection search
- 2027-02-01 L9 Curve-fitting, validation
- 2027-02-03 L10 Confidence, statistical significance
- 2027-02-08 L11 Dictionaries, tuples, graphs
- 2027-02-10 L12 Hashing, sets, BFS, shortest paths
- 2027-02-15 L13 Depth-first search, recursion
- 2027-02-17 L14 Dijkstra's algorithm, other graph problems
- 2027-03-01 L15 Review, lambda, comprehensions
- 2027-03-03 L16 Combinatorial optimization, decision trees
- 2027-03-10 L18 Knapsack, dynamic programming
- 2027-03-15 L19 Classes, attributes, methods
- 2027-03-17 L20 Exceptions, assertions
- 2027-03-24 L21 Inheritance
- 2027-03-29 L22 Revisit simulation using classes
- 2027-03-31 L23 Revisit graphs using classes
- 2027-04-07 L25 Computer architecture
- 2027-04-12 L26 Other programming languages
Exams: 2027-01-27 (covers L1-6), 2027-03-08 (covers L1-14), 2027-04-05 (covers L1-23).

**6.001 — Structure and Interpretation of Computer Programs (Jan 4 – Apr 18, 2027).**
- 2027-01-04 L1 Introduction to computation
- 2027-01-06 L2 Scheme basics (SICP 1.1)
- 2027-01-11 L3 Procedures, processes, recursion (SICP 1.2)
- 2027-01-13 L4 Orders of growth (SICP 1.2)
- 2027-01-18 L5 Data abstraction (SICP 2.1)
- 2027-01-20 L6 Higher-order procedures (SICP 1.3)
- 2027-02-02 L7 Good programming practices
- 2027-02-08 L8 Using higher-order procedures (SICP 1.3, 2.2.4)
- 2027-02-15 L9 Symbols and quotation (SICP 2.3)
- 2027-02-17 L10 Tagged data (SICP 2.4)
- 2027-02-22 L11 Advanced data types
- 2027-02-24 L12 Data mutation (SICP 3.3.1-3.3.3)
- 2027-03-01 L13 Trees, graphs and search
- 2027-03-03 L14 Graphs and search
- 2027-03-08 L15 Environment model (SICP 3.1, 3.2)
- 2027-03-10 L16 Object-oriented programming I
- 2027-03-22 L17 Object-oriented programming II
- 2027-03-24 L18 Object-oriented programming III
- 2027-03-29 L19 Interpretation
- 2027-04-05 L20 The meta-circular evaluator (SICP 4.1)
- 2027-04-07 L21 Lazy evaluation (SICP 4.2, 3.5)
- 2027-04-12 L22 Asynchronous computing (SICP 3.4)
- 2027-04-14 L23 Universal machines
- 2027-04-13 L25 Peer-to-peer computing research (guest)
- 2027-04-15 L26 Computability
Quizzes: 2027-02-12, 2027-04-02. Final: 2027-04-16.

**6.1903 — Introduction to Low-level Programming in C and Assembly (Jan 4 – Apr 8, 2027).**
- 2027-01-04 L1 Unsigned binary, binary operations, C basics
- 2027-01-11 L2 Negative numbers, floating point, ASCII, Unicode, pointers
- 2027-02-01 L3 C string functions, structs
- 2027-02-15 L4 RISC-V assembly I (basics)
- 2027-02-22 L5 RISC-V assembly II (stack and procedures)
- 2027-03-08 L6 Memory management
Quizzes/exams: 2027-01-18 (topics 1-2), 2027-02-11 (C topics L1-3), 2027-03-01 (assembly), 2027-03-22 (cumulative L1-6), 2027-04-08 (all material).

**8.012 — Classical Mechanics (Jan 4 – Apr 18, 2027).**
- 2027-01-04 L1 Intro and vector definitions
- 2027-01-05 L2 Motion in Cartesian and polar coordinates
- 2027-01-06 L3 Newton's laws and forces
- 2027-01-18 L4 Application of Newton's laws I
- 2027-01-19 L5 Application of Newton's laws II
- 2027-01-20 L6 Momentum
- 2027-01-25 L7 Collisions I
- 2027-01-26 L8 Rocket motion
- 2027-02-08 L9 Energy
- 2027-02-09 L10 Potential energy
- 2027-02-10 L11 Energy conservation
- 2027-02-15 L12 Collisions II
- 2027-03-01 L13 Fixed axis rotation
- 2027-03-02 L14 Moment of inertia
- 2027-03-03 L15 Rotational and translational motion
- 2027-03-08 L16 Rigid body motion
- 2027-03-09 L17 Gyroscopic motion I
- 2027-03-10 L18 Gyroscopic motion II
- 2027-03-22 L19 Cavendish experiment
- 2027-03-29 L20 Moment of inertia tensor
- 2027-03-30 L21 Euler's equations / accelerated reference frames
- 2027-03-31 L22 Accelerated and rotating reference frames
- 2027-04-12 L23 Central force motion and Kepler's laws
- 2027-04-13 L24 Foundations of relativity
Exams: 2027-01-29, 2027-02-19, 2027-03-26, 2027-04-16.

**ENGR 40M — An Introduction to Making (Jan 4 – Apr 18, 2027).**
- 2027-01-04 L1 Course overview, charge, current, voltage
- 2027-01-06 L2 Sign conventions, KVL/KCL, power
- 2027-01-08 L3 KCL, KVL, energy flow; devices
- 2027-01-18 L4 Device models, resistors, sources, diodes
- 2027-01-20 L5 Solving circuits: nodal analysis
- 2027-01-25 L6 More circuits: superposition
- 2027-01-27 L7 Boolean logic and the useless box
- 2027-02-08 L8 MOS devices and CMOS circuits
- 2027-02-10 L9 Binary numbers and codes
- 2027-02-15 L10 Light and multiplexing
- 2027-02-17 L11 Sound and music
- 2027-03-01 L12 Capacitors and inductors
- 2027-03-08 L13 RC circuits and impedance
- 2027-03-10 L14 RC filters
- 2027-03-22 L15 Bode plots and dB
- 2027-03-24 L16 Operational amplifiers
- 2027-03-31 L17 Instrumentation amplifiers and noise
- 2027-04-02 L18 Inductors and fun inductor circuits
Midterm: 2027-03-03 (through capacitors). Final: 2027-04-16.

**3.091 — Introduction to Solid State Chemistry (Jan 4 – Apr 18, 2027).**
- 2027-01-04 L1 Introduction
- 2027-01-05 L2 The periodic table
- 2027-01-06 L3 Atomic models
- 2027-01-07 L4 Atomic spectra
- 2027-01-18 L5 Shell models and quantum numbers
- 2027-01-19 L6 Electron shell model, quantum numbers, potential energy surface
- 2027-01-20 L7 Aufbau principle and atomic orbitals
- 2027-01-21 L8 Ionization energy and potential energy surface
- 2027-01-22 L9 Lewis structures I
- 2027-02-01 L10 Lewis structures II
- 2027-02-03 L11 Shapes of molecules and VSEPR
- 2027-02-04 L12 Molecular orbitals
- 2027-02-05 L13 Hybridization
- 2027-02-08 L14 Intermolecular forces
- 2027-02-09 L15 Semiconductors
- 2027-02-10 L16 Doping
- 2027-02-11 L17 Metals
- 2027-02-22 L18 Introduction to crystallography
- 2027-02-23 L19 Introduction to crystallography (cont.)
- 2027-02-24 L20 X-ray emission and absorption
- 2027-03-08 L21 X-ray diffraction techniques I
- 2027-03-09 L22 X-ray diffraction techniques II
- 2027-03-10 L23 Point and line defects I
- 2027-03-11 L24 Point and line defects II
- 2027-03-22 L25 Introduction to glassy solids
- 2027-03-23 L26 Engineering glass properties
- 2027-03-24 L27 Reaction rates
- 2027-03-25 L28 Introduction to aqueous solutions
- 2027-03-29 L29 Acids and bases I
- 2027-03-30 L30 Acids and bases II
- 2027-03-31 L31 Exam review
- 2027-04-12 L32 Polymers I
- 2027-04-13 L33 Polymers II
- 2027-04-14 L34 Introduction to organic chemistry
Exams: 2027-02-02, 2027-02-25, 2027-04-01, 2027-04-15.

**CS106B — Programming Abstractions (Jan 6 – Mar 22, 2027).**
- 2027-01-06 L1 Welcome to CS106B
- 2027-01-08 L2 From Python to C++
- 2027-01-11 L3 More C++: parameters and testing
- 2027-01-13 L4 Vectors and grids
- 2027-01-15 L5 Stacks and queues
- 2027-01-18 L6 Sets and maps
- 2027-01-20 L7 Big O and asymptotic analysis
- 2027-01-22 L8 Introduction to recursion
- 2027-01-25 L10 Recursion sequences
- 2027-01-27 L9 Fractals
- 2027-01-29 L11 Backtracking 1
- 2027-02-01 L12 Backtracking 2
- 2027-02-03 L13 C++ classes
- 2027-02-05 L14 StackInt and C/C++ arrays
- 2027-02-08 L15 Pointers
- 2027-02-10 L16 Pointers II
- 2027-02-12 L17 Heaps
- 2027-02-15 L18 Ethics of prioritization
- 2027-02-17 L19 Linked lists 1
- 2027-02-19 L20 Linked lists 2
- 2027-02-22 L21 BST intro
- 2027-02-24 L22 More BSTs
- 2027-02-26 L23 Sorting
- 2027-03-01 L24 Huffman coding
- 2027-03-03 L25 Hashing
- 2027-03-05 L26 Graphs
- 2027-03-15 L27 Graphs, continued
- 2027-03-17 L28 Final exam review and course wrap-up
Final exam: 2027-03-22.

**Math 1A/1B — Precalculus (Jan 4 – Apr 18, 2027).** Precalculus only: algebra, functions, polynomials, rational expressions, exponentials, logarithms, trigonometry. No calculus, no linear algebra, no probability theory.

### 1.4 Later sessions (subject availability only; no lecture-level detail in repository)

The repository contains no class YAML or lecture schedule for the following subjects. Only their term placement is known. Lecture-level verification for these subjects would require consulting the official MIT OCW pages.

- **IAP 2027 (Apr 26 – May 23, 2027):** 6.S185 (Retro Game Development), 6.S088 (Algorithmic Problem Solving), 6.9610 (Battlecode). All pass/fail, light.
- **Summer 2027 (May 24 – Sep 5, 2027):** 18.01 (Single Variable Calculus), 8.02 (Electricity and Magnetism), 6.1910 (Computation Structures), 6.1010 (Fundamentals of Programming), 6.1200 (Mathematics for Computer Science), 18.C20 (Introduction to Computational Science and Engineering, second half), ESD.051J (Engineering Innovation and Design), CS107 (Computer Organization and Systems, Stanford). ESD.051J has a class YAML with lecture topics (design process, usability, branding, etc.).
- **Fall 2027 (Sep 9 – Dec 2027):** 18.02 (Multivariable Calculus), 18.03 (Differential Equations), 6.2000 (Electrical Circuits), 6.1210 (Introduction to Algorithms), 6.1020 (Software Construction), 6.1800 (Computer Systems Engineering), SP.248 (The NEET Experience).
- **IAP 2028 (Jan 3 – Jan 28, 2028):** 6.9630 (Pokerbots), 6.S092 (PCB Design), 6.S188 (Build a Digital Clock).
- **Spring 2028 (Jan 31 – May 14, 2028):** 18.06 (Linear Algebra), 18.600 (Probability and Random Variables), 18.200 (Principles of Discrete Applied Mathematics), 6.1220 (Design and Analysis of Algorithms), 18.031 (System Functions and the Laplace Transform), 6.3000 (Signal Processing).
- **Summer 2028 (May 22 – Sep 3, 2028):** 18.C06 (Linear Algebra and Optimization, alternative), 6.437 (Inference and Information), 18.650 (Fundamentals of Statistics), 6.1400 (Computability and Complexity Theory), 18.065 (Matrix Methods in Data Analysis, Signal Processing, and Machine Learning), 18.090 (Introduction to Mathematical Reasoning).
- **Junior Fall 2028 (from Sep 6, 2028):** advanced subjects (architecture, OS, circuits, signals, security, advanced math) not yet scheduled in detail.

### 1.5 Knowledge classification rules used in this audit

For every project placement, the audit distinguishes four states of knowledge:

- **Scheduled to be studied:** the subject appears in a future term.
- **Introduced:** the relevant lecture has occurred by the project start date.
- **Practised:** an assignment, problem set or lab on the topic is due or completed before the project start.
- **Demonstrated:** the topic has been applied in prior project work.

A project may use a concept only if that concept is at least **introduced** by the project start date, and preferably **practised**. No project in this audit assumes demonstrated mastery of material that is only scheduled.


---

## Part II — Project prerequisite matrix

All 17 projects mapped against the actual course knowledge they require. "Available by" dates refer to the Early Spring 2027 lecture schedule above (or to the later session in which the subject is taught).

| # | Project (ID) | Current placement | Knowledge required (course + lecture) | Available by | Feasible in current placement? |
|---|---|---|---|---|---|
| 1 | number-system-toolkit | IAP 2027 (Apr 26 – May 16) | 6.100 Python (L1-4, Jan 4-13); 6.1903 C/binary/pointers (L1-2, Jan 4-11); 6.001 abstraction (L1-6, by Jan 20); CS106B abstractions (L1-4, by Jan 13); Math 1A/1B algebra (by Feb); 8.012 vectors (L1, Jan 4) | 2027-01-20 (6.001 L6) | Yes |
| 2 | monte-carlo-simulation-toolkit | Early Spring 2027, weeks 5-10 (Feb 8 – Mar 21) | 6.100 probability/distributions/variance (L6, Jan 20); random walks (L5, Jan 19); optimization/bisection (L7, Jan 25); curve fitting/validation (L9, Feb 1); confidence (L10, Feb 3); 8.012 vectors (L1, Jan 4) | 2027-02-03 (6.100 L10) | Yes, if start on/after Feb 8 |
| 3 | graph-network-analysis-tool | Early Spring 2027, weeks 7-12 (Mar 1 – Apr 18) | 6.100 graphs/BFS/shortest paths/Dijkstra (L11-14, Feb 8-17); CS106B graphs (L26, Mar 5) | 2027-02-17 (6.100 L14) | Yes, Python-only variant can start Feb 22 |
| 4 | tiny-language-evaluator | Early Spring 2027, weeks 8-13 (Mar 8 – Apr 18) | 6.001 data abstraction (L5, Jan 18); higher-order procedures (L6, Jan 20); environment model (L15, Mar 8); 6.100 Python (L1-4) | 2027-03-08 (6.001 L15) | Yes, if start on/after Mar 8 |
| 5 | mechanics-trajectory-simulator | Early Spring 2027, weeks 9-14 (Mar 15 – Apr 26) | 8.012 vectors (L1, Jan 4); Newton's laws (L3, Jan 6); energy conservation (L9-11, Feb 8-10); collisions (L7, L12, Jan 25/Feb 15); 6.100 simulation/plotting (L4/L6, Jan 13/20) | 2027-02-15 (8.012 L12) | Yes, but 6-8 weeks from Mar 15 overruns the term; needs shorter duration or earlier start |
| 6 | digital-logic-toolkit | Early Spring 2027, weeks 10-15 (Mar 22 – May 3) | ENGR 40M Boolean logic (L7, Jan 27); binary numbers and codes (L9, Feb 10); 6.1903 unsigned binary (L1, Jan 4) | 2027-02-10 (ENGR 40M L9) | Yes, but 6-8 weeks from Mar 22 overruns the term; needs shorter duration or earlier start |
| 7 | materials-property-calculator | Early Spring 2027, weeks 11-16 (Mar 29 – May 10) | 3.091 crystallography (L18-19, Feb 22-23); X-ray (L20, Feb 24); defects (L23-24, Mar 10-11); Math 1A/1B geometry/algebra (by Mar); 6.100 Python (L1-4) | 2027-03-11 (3.091 L24) | Yes, but 6-8 weeks from Mar 29 overruns the term; original scope is 2 weeks, so align duration to 2-3 weeks |
| 8 | c-memory-safety-lab | Early Spring 2027, weeks 12-17 (Apr 5 – May 23) | 6.1903 C strings (L3, Feb 1); pointers (L2, Jan 11); memory management (L6, Mar 8); 6.1910 is listed but is a Summer 2027 subject | 2027-03-08 (6.1903 L6) | Partially: 6.1910 not available in Early Spring; project can run on 6.1903 only, but 6-8 weeks from Apr 5 overruns the term and the prerequisite (number-system-toolkit) completes in IAP 2027 |
| 9 | cache-microbenchmark | Early Spring 2027, weeks 13-18 (Apr 12 – May 31) | 6.1903 C/pointers/arrays/memory layout (L1-6, by Mar 8); ENGR 40M hardware basics (L1-6, by Jan 25) | 2027-03-08 (6.1903 L6) | No: 6-8 weeks from Apr 12 overruns the term; 6.1910 (Summer 2027) and 6.5900 are not yet available |
| 10 | secure-c-scanner | IAP 2027 (Apr 26 – May 23) | 6.1903 C strings/pointers (L2-3, by Feb 1); 6.100 Python/file I/O (L1-4); CS106B data structures (L4-6, by Jan 18) | 2027-02-01 (6.1903 L3) | Yes, if IAP is used (4 weeks fits 3-week scope) |
| 11 | ds-algo-harness | IAP 2027 (Apr 26 – May 23) | 6.100 lists/dicts/graphs/recursion (L3/L11-13, by Feb 15); CS106B collections (L4-6, by Jan 18); 6.1200 is Summer 2027, 6.1210 is Fall 2027, 6.1220 is Spring 2028 | 2027-02-15 (6.100 L13) | Partially: can implement basic structures on 6.100/CS106B knowledge, but advanced comparison needs 6.1210/6.1220; 6-8 weeks exceeds IAP (4 weeks) |
| 12 | model-fitting-toolkit | Summer 2027 (May 24 – ...) | 6.100 curve fitting/validation/confidence (L9-10, Feb 1-3); optimization (L7, Jan 25); Math 1A/1B functions/algebra (by Mar) | 2027-02-03 (6.100 L10) | Partially: 6.100 knowledge is available, but the project lists 18.01/18.02/18.06/18.05, of which only 18.01 is Summer 2027; 18.06/18.05 are Spring/Summer 2028 |
| 13 | reproducible-experiment-harness | Summer 2027 (after Early Spring) | 6.100 functions/files/testing (L1-4, by Jan 13); 6.001 abstraction (L1-6, by Jan 20); prereq monte-carlo-simulation-toolkit | 2027-01-20 (6.001 L6) | Yes, if monte-carlo is completed first; 8-10 weeks fits Summer (15 weeks) |
| 14 | cross-language-numerical-audit | Fall 2027 (deferred) | 6.100 (L1-4); 6.1903 (L1-3, by Feb 1); prereqs number-system-toolkit + c-memory-safety-lab | 2027-02-01 (6.1903 L3) | Partially: prerequisites are not both complete until c-memory-safety-lab finishes (Fall 2027 in this audit); 8-10 weeks exceeds a 4-week IAP |
| 15 | hardware-measurement-lab | Fall 2027 (deferred) | ENGR 40M electronics/measurement (L1-6, by Jan 25); 6.1910 (Summer 2027); Math 1A/1B + 18.01/18.02/18.05 | 2027-01-25 (ENGR 40M L6) | Partially: 6.1910 is Summer 2027, so earliest Fall 2027; equipment dependent |
| 16 | memory-safety-research-instrument | Summer 2027 (deferred) | 6.1903 (L1-6, by Mar 8); 6.1010 (Summer 2027); 6.1200 (Summer 2027) | 2027-09-05 (end of Summer 2027, for 6.1010/6.1200) | No as currently placed (Summer 2027): 6.1010 and 6.1200 are taught during Summer 2027, so the project cannot start until Summer 2027 ends; also 6 weeks exceeds the available late-Summer window |
| 17 | integrated-reliability-portfolio | Spring 2028 (flagship) | Prereqs: number-system-toolkit, c-memory-safety-lab, cache-microbenchmark, model-fitting-toolkit, reproducible-experiment-harness, hardware-measurement-lab | Depends on last prereq | No as currently placed (Spring 2028): cache-microbenchmark and hardware-measurement-lab are not complete until Summer/Fall 2027 or later, so the flagship cannot start in Spring 2028 |

### 2.1 Per-project prerequisite-to-knowledge detail

**number-system-toolkit.** Uses 6.100 (Python variables, arithmetic, functions, lists), 6.1903 (C basics, pointers, binary, floating point), 6.001 (abstraction, data, procedures), CS106B (abstractions), Math 1A/1B (algebra, conversion formulas), 8.012 (vectors, magnitude, ulp spacing, light use), ENGR 40M (binary numbers and codes). All of these are introduced by 2027-01-20 (6.001 L6) at the latest. IAP 2027 placement is sound. New learning: IEEE 754 details, ulp spacing, sanitizers. Appropriate level.

**monte-carlo-simulation-toolkit.** Uses 6.100 probability (L6 Jan 20), distributions (L6), variance (L6), random walks (L5 Jan 19), optimization/bisection (L7 Jan 25), curve fitting (L9 Feb 1), confidence (L10 Feb 3). Math 1A/1B functions. 8.012 vectors for multi-dimensional sampling. The mathSubjects field lists 18.01/18.05, which are not available in Early Spring; the project must scope to discrete probability from 6.100 and vectors from 8.012, deferring continuous-distribution and linear-algebra extensions. New learning: Monte Carlo error scaling, confidence intervals, reproducible notebooks. Appropriate level.

**graph-network-analysis-tool.** Uses 6.100 graphs (L11 Feb 8), BFS/shortest paths (L12 Feb 10), DFS/recursion (L13 Feb 15), Dijkstra (L14 Feb 17), dictionaries (L11). CS106B abstractions and collections (L4-6, by Jan 18; graphs L26 Mar 5). The project lists 6.1200 and 18.06, which are not available until Summer 2027 / Spring 2028; these are not needed for the core BFS/DFS/Dijkstra scope. New learning: graph parsing, CLI design, performance comparison. Appropriate level. Python-only variant can start Feb 22.

**tiny-language-evaluator.** Uses 6.001 procedures/recursion (L3-4, Jan 11-13), data abstraction (L5, Jan 18), higher-order procedures (L6, Jan 20), environment model (L15, Mar 8). 6.100 Python implementation skills (L1-4). The environment model is the gating lecture (Mar 8); the project cannot start before that date. Interpretation (L19, Mar 29) and the meta-circular evaluator (L20, Apr 5) extend depth if time permits. New learning: operational semantics, lexical scope, closures. Appropriate level. Fits in the last 6 weeks of the term.

**mechanics-trajectory-simulator.** Uses 8.012 vectors (L1, Jan 4), Newton's laws (L3, Jan 6), collisions (L7 Jan 25, L12 Feb 15), energy (L9-11, Feb 8-10), 6.100 simulation and plotting (L4 Jan 13, L6 Jan 20). The gating topic is energy conservation (Feb 8-10). The project lists 18.01 and 18.02, which are not available until Summer 2027 / Fall 2027; the project must avoid calculus-based integration and use precalculus vector algebra and simple numerical integration (Euler/Verlet), which is consistent with the 8.012 level. New learning: numerical integration error, energy drift. Appropriate level.

**digital-logic-toolkit.** Uses ENGR 40M Boolean logic (L7, Jan 27) and binary numbers and codes (L9, Feb 10); 6.1903 unsigned binary (L1, Jan 4); Math 1A/1B algebra (by Feb). The gating topic is binary codes (Feb 10). The project lists 6.004, which is not in the repository's schedule; ENGR 40M and 6.1903 cover the needed material. New learning: truth tables, gate libraries, combinational circuits. Appropriate level. Small (3-4 weeks).

**materials-property-calculator.** Uses 3.091 crystallography (L18-19, Feb 22-23), X-ray (L20, Feb 24), defects (L23-24, Mar 10-11); Math 1A/1B geometry/algebra; 6.100 Python. The gating topic is defects (Mar 10-11). The project lists 18.01 and 18.02, which are not available until Summer/Fall 2027; the calculations use precalculus geometry (unit cell parameters, density, packing factor), which is sufficient. New learning: crystal structure geometry. Appropriate level. Small (2 weeks).

**c-memory-safety-lab.** Uses 6.1903 C basics (L1, Jan 4), pointers (L2, Jan 11), strings (L3, Feb 1), memory management (L6, Mar 8). The project lists 6.1910, which is a Summer 2027 subject; the lab can be completed on 6.1903 alone. The prerequisite (number-system-toolkit) completes in IAP 2027, so c-memory-safety-lab cannot start before IAP 2027 ends. New learning: sanitizers, threat modelling, CTF methods (authorized). Appropriate level. Needs 6-8 weeks, so it belongs in a 15-week session, not IAP.

**cache-microbenchmark.** Uses 6.1903 C/pointers/arrays/memory layout (L1-6, by Mar 8); ENGR 40M hardware basics (L1-6, by Jan 25). The project lists 6.1910 and 6.5900, which are not available until Summer 2027 or later; the benchmark can be completed on 6.1903 alone (cache effects are observable without 6.1910). New learning: measurement discipline, cache behaviour. Appropriate level. Needs 6-8 weeks.

**secure-c-scanner.** Uses 6.1903 C strings/pointers (L2-3, by Feb 1); 6.100 Python/file I/O/regex (L1-4); CS106B data structures (L4-6, by Jan 18). Available by Feb 1. New learning: static analysis limits, pattern-based scanning. Appropriate level. Small (3 weeks).

**ds-algo-harness.** Uses 6.100 lists/dictionaries/graphs/recursion (L3, L11-13, by Feb 15); CS106B collections and abstractions (L4-6, by Jan 18). The project lists 6.1200 (Summer 2027), 6.1210 (Fall 2027), 6.1220 (Spring 2028); these are needed for advanced algorithm analysis but not for implementing and benchmarking basic structures. New learning: complexity analysis, benchmarking. Appropriate level. Needs 6.1210/6.1220 for the full comparison scope.

**model-fitting-toolkit.** Uses 6.100 curve fitting (L9, Feb 1), validation (L9), confidence (L10, Feb 3), statistical significance (L10), optimization (L7, Jan 25); Math 1A/1B functions/algebra. Available by Feb 3. The project lists 18.01/18.02/18.06/18.05; of these, 18.01 is Summer 2027, 18.02/18.03 are Fall 2027, 18.06/18.05 are Spring 2028. The core fitting (polynomial, train/validate/test) needs only precalculus and 6.100; the advanced statistical validation needs 18.05/18.06. New learning: model selection, overfitting. Appropriate level.

**reproducible-experiment-harness.** Uses 6.100 functions/files/testing (L1-4, by Jan 13); 6.001 abstraction (L1-6, by Jan 20). Prerequisite: monte-carlo-simulation-toolkit. Available by Jan 20. New learning: experiment design, reproducibility. Appropriate level. Small (3 weeks).

**cross-language-numerical-audit.** Uses 6.100 (L1-4) and 6.1903 (L1-3, by Feb 1). Prerequisites: number-system-toolkit + c-memory-safety-lab. Available by Feb 1 for the knowledge, but the prerequisites complete in IAP 2027 and Fall 2027 respectively. New learning: cross-language representation differences. Appropriate level. Advanced (8-10 weeks).

**hardware-measurement-lab.** Uses ENGR 40M electronics/measurement (L1-6, by Jan 25); 6.100 data analysis/plotting (L4/L6, by Jan 20); 8.012 physical systems (L1-6, by Jan 26). The project lists 6.1910 (Summer 2027) and 18.01/18.02/18.05 (Summer 2027 / Fall 2027 / Spring 2028). Available for the basic lab by Jan 26, but the full scope needs 6.1910 (Summer 2027). New learning: sensor calibration, uncertainty analysis. Appropriate level. Equipment dependent.

**memory-safety-research-instrument.** Uses 6.1903 (L1-6, by Mar 8). The project lists 6.1010 (Summer 2027) and 6.1200 (Summer 2027), which are required for the software-construction and discrete-math components. Available only after Summer 2027 ends (Sep 5, 2027). New learning: dynamic analysis, research-style reporting. Appropriate level. Advanced (6 weeks).

**integrated-reliability-portfolio.** Flagship. Prerequisites: number-system-toolkit, c-memory-safety-lab, cache-microbenchmark, model-fitting-toolkit, reproducible-experiment-harness, hardware-measurement-lab. Available only after the last prerequisite completes. New learning: integration, technical presentation. Appropriate level. Flagship (12-16 weeks).


---

## Part III — Early Spring 2027 recommendations

### 3.1 What knowledge is available by each potential start date

| Start date | 6.100 | 6.001 | 6.1903 | 8.012 | ENGR 40M | 3.091 | CS106B |
|---|---|---|---|---|---|---|---|
| Jan 4 (week 1) | L1-2 | L1-2 | L1 | L1-3 | L1-3 | L1-4 | L1-2 |
| Jan 18 (week 3) | L1-6 | L1-6 | L1-2 | L1-6 | L1-6 | L1-9 | L1-6 |
| Feb 1 (week 5) | L1-7, L9 | L1-8 | L1-3 | L1-8 | L1-7 | L1-13 | L1-12 |
| Feb 15 (week 7) | L1-14 | L1-10 | L1-4 | L1-12 | L1-11 | L1-17 | L1-19 |
| Mar 1 (week 9) | L1-16 | L1-14 | L1-5 | L1-15 | L1-14 | L1-20 | L1-24 |
| Mar 15 (week 11) | L1-19 | L1-16 | L1-6 | L1-18 | L1-16 | L1-24 | L1-27 |
| Apr 1 (week 13) | L1-23 | L1-19 | L1-6 (complete Apr 8) | L1-22 | L1-17 | L1-31 | complete |
| Apr 18 (end) | L1-26 | L1-26 | complete | L1-24 | L1-18 | L1-34 | complete |

### 3.2 Recommended Early Spring 2027 allocation

Early Spring 2027 carries 75 units of coursework across 8 subjects plus 2 hours per day of quantitative/security research. The session can realistically support one substantial capstone and one small complementary project. All work must complete by 2027-04-18.

**Primary capstone: tiny-language-evaluator**
- Start: 2027-03-08 (after 6.001 L15 Environment model).
- Complete: 2027-04-18.
- Duration: 6 weeks.
- Justification: 6.001 L15 (environment model) is the gating lecture (2027-03-08). L19 (interpretation, 2027-03-29) and L20 (meta-circular evaluator, 2027-04-05) extend depth if time permits. 6.100 Python skills (L1-4, Jan 4-13) are available. The project completes inside the term. It does not require any Summer 2027 subject.
- Scope note: keep to lexical scope and closures; defer the full meta-circular evaluator unless 6.001 L20 is absorbed.

**Complementary project (optional, only if workload permits): digital-logic-toolkit**
- Start: 2027-02-15 (after ENGR 40M L9 binary numbers and codes, 2027-02-10).
- Complete: 2027-03-08.
- Duration: 3 weeks.
- Justification: ENGR 40M L7 (Boolean logic, 2027-01-27) and L9 (binary numbers and codes, 2027-02-10) plus 6.1903 L1 (unsigned binary, 2027-01-04) are available. The project ends exactly when tiny-language-evaluator begins, so the two do not overlap. It is small (6-8 hours per week) and uses only precalculus algebra.
- If workload is too high, this project should be deferred to IAP 2027 or Summer 2027; it does not depend on any later subject.

### 3.3 Projects deferred out of Early Spring 2027 (with reasons)

- **mechanics-trajectory-simulator** (was weeks 9-14, overrunning the term). Knowledge (8.012 energy, 2027-02-08/10; collisions, 2027-02-15) is available, but 6-8 weeks from 2027-03-15 overruns 2027-04-18. Moved to Spring 2028 (see Part IV) as a light complementary project.
- **monte-carlo-simulation-toolkit** (was weeks 5-10). Knowledge is available by 2027-02-03, but running it in Early Spring alongside tiny-language-evaluator and digital-logic-toolkit would overload the session. Moved to Summer 2027, where 18.01 (calculus) extends its scope.
- **materials-property-calculator** (was weeks 11-16, overrunning). Knowledge available by 2027-03-11; scope is 2 weeks. Moved to Spring 2028 as a small project.
- **graph-network-analysis-tool** (was weeks 7-12). Knowledge available by 2027-02-17. Deferred to Summer 2027 to avoid Early Spring overload; a Python-only variant could run in Early Spring if desired.
- **c-memory-safety-lab** (was weeks 12-17). Requires the prerequisite number-system-toolkit (IAP 2027) and needs 6-8 weeks; cannot fit in Early Spring. Moved to Fall 2027.
- **cache-microbenchmark** (was weeks 13-18). Overruns the term and needs 6.1910 (Summer 2027). Moved to Summer 2028.
- **number-system-toolkit** stays in IAP 2027 (already correctly placed).

### 3.4 Early Spring scope adjustments required

- **monte-carlo-simulation-toolkit:** remove 18.01/18.05/18.02 from its required-knowledge list for the Early-Spring-era version; scope to discrete probability from 6.100 plus vectors from 8.012. (Full continuous version waits for Summer 2027.)
- **graph-network-analysis-tool:** remove 6.1200/18.06 from required knowledge; core scope needs only 6.100 + CS106B.
- **mechanics-trajectory-simulator:** remove 18.01/18.02; use precalculus vector algebra and simple numerical integration.
- **materials-property-calculator:** remove 18.01/18.02; use precalculus geometry.
- **c-memory-safety-lab:** remove 6.1910 from Early-Spring-era requirements; note that 6.1910 (Summer 2027) deepens the lab but is not a prerequisite.
- **digital-logic-toolkit:** remove 6.004 (not scheduled in the repository); ENGR 40M and 6.1903 cover the needed material.

---

## Part IV — Subsequent session recommendations

### 4.1 IAP 2027 (Apr 26 – May 23, 2027, 4 weeks, light: 15 units, pass/fail)

- **number-system-toolkit** (core): 2027-04-26 to 2027-05-16 (3 weeks). Already correctly placed. Justification: 6.1903 complete 2027-04-08; 6.100/6.001/CS106B complete 2027-04-18; Math 1A/1B complete 2027-04-18. Fits IAP with 1 week buffer.
- No second project: IAP has 3 pass/fail courses (15 units). Adding a second project would exceed the available time.

### 4.2 Summer 2027 (May 24 – Sep 5, 2027, 15 weeks, 79 units)

Available knowledge added: 18.01, 8.02, 6.1910, 6.1010, 6.1200, 18.C20, ESD.051J, CS107.

- **monte-carlo-simulation-toolkit** (core): 2027-06-01 to 2027-07-13 (6 weeks). Justification: 6.100 probability complete (2027-04-18); 18.01 begins 2027-05-24, so continuous distributions can be introduced as 18.01 progresses. 6 weeks fits with 9 weeks remaining.
- **reproducible-experiment-harness** (core): 2027-07-20 to 2027-09-05 (7 weeks). Justification: prerequisite monte-carlo completes 2027-07-13; 6.100 functions/files/testing complete. Fits in the remaining 7 weeks, ending exactly at Summer's close. (8-10 week original scope reduced to 7 weeks core; the extra features are optional.)
- **hardware-measurement-lab** (deferred, optional): 2027-08-02 to 2027-09-05 (5 weeks). Justification: 6.1910 (Summer 2027) becomes available 2027-05-24; ENGR 40M complete 2027-04-18. Equipment dependent; if unavailable, simulate data and state the limitation. Runs in parallel with the tail of reproducible-experiment-harness (overlap Aug 2 – Sep 5); flag workload risk.
- Projects not placed in Summer 2027: cross-language-numerical-audit (needs c-memory-safety-lab, Fall 2027), memory-safety-research-instrument (needs 6.1010/6.1200, available only at Summer's end), c-memory-safety-lab (needs 6.1020, Fall 2027).

### 4.3 Fall 2027 (Sep 9 – Dec 2027, 15 weeks, 78 units)

Available knowledge added: 18.02, 18.03, 6.2000, 6.1210, 6.1020, 6.1800.

- **c-memory-safety-lab** (core): 2027-09-20 to 2027-11-01 (6 weeks). Justification: prerequisite number-system-toolkit complete (IAP 2027); 6.1903 complete (Early Spring); 6.1020 (software construction) begins 2027-09-09 and strengthens the lab. Needs 6-8 weeks; 6 weeks fits.
- **secure-c-scanner** (recommended): 2027-11-08 to 2027-11-29 (3 weeks). Justification: 6.1903 complete; 6.1020 strengthens parsing. Fits with buffer before the end of Fall.
- **hardware-measurement-lab** (if not completed in Summer 2027): 2027-09-13 to 2027-10-11 (4 weeks). Justification: 6.1910 complete (Summer 2027). (Place only one of the Summer/Fall slots.)
- Projects not placed in Fall 2027: memory-safety-research-instrument (needs 6.1010/6.1200, available since Summer 2027 end, but deferred to Spring 2028 to avoid Fall overload), cross-language-numerical-audit (needs c-memory-safety-lab, complete 2027-11-01; can start 2027-11-08 but would overlap secure-c-scanner; deferred to IAP 2028).

### 4.4 IAP 2028 (Jan 3 – Jan 28, 2028, 4 weeks, light: 12 units)

- **cross-language-numerical-audit** (advanced): 2028-01-03 to 2028-01-28 (4 weeks). Justification: prerequisites (number-system-toolkit, IAP 2027; c-memory-safety-lab, Fall 2027) complete; 6.1903 complete. Original scope 8-10 weeks reduced to 4-week core (two computations, test suite, note); full scope would need Summer 2028. New knowledge (6.1910) already available from Summer 2027.

### 4.5 Spring 2028 (Jan 31 – May 14, 2028, 15 weeks, 72 units)

Available knowledge added: 18.06, 18.600, 18.200, 6.1220, 18.031, 6.3000.

- **model-fitting-toolkit** (core): 2028-02-07 to 2028-03-06 (4 weeks). Justification: 6.100 curve fitting complete (Early Spring 2027); 18.06 begins 2028-01-31, so linear-algebra-based validation becomes available as the course progresses. 4 weeks fits.
- **ds-algo-harness** (recommended): 2028-03-13 to 2028-04-10 (4 weeks). Justification: 6.1220 (design and analysis of algorithms) begins 2028-01-31; basic structures can be implemented from 6.100/CS106B knowledge, and the comparison deepens with 6.1220. 4 weeks fits.
- **mechanics-trajectory-simulator** (complementary, light): 2028-04-10 to 2028-05-08 (4 weeks). Justification: uses only Early Spring 2027 knowledge (8.012, 6.100); deferred to reduce Early Spring load. Fits the remaining window. (Overlap with ds-algo-harness ends 2028-04-10; mechanics starts 2028-04-10, no overlap.)
- **materials-property-calculator** (optional, small): 2028-02-01 to 2028-02-15 (2 weeks). Justification: uses only 3.091 (Early Spring 2027) and precalculus. Fits early in the term before model-fitting-toolkit.
- **memory-safety-research-instrument** (advanced): 2028-02-14 to 2028-03-28 (6 weeks). Justification: 6.1010 (Summer 2027) and 6.1200 (Summer 2027) complete; 6.1903 complete. 6 weeks fits, but overlaps model-fitting-toolkit (Feb 7 – Mar 6) and ds-algo-harness (Mar 13 – Apr 10). Flag workload risk; consider moving to Summer 2028.

### 4.6 Summer 2028 (May 22 – Sep 3, 2028, 15 weeks, 72 units)

Available knowledge added: 18.C06/18.06, 6.437, 18.650, 6.1400, 18.065, 18.090.

- **memory-safety-research-instrument** (if not completed in Spring 2028): 2028-06-01 to 2028-07-13 (6 weeks). Justification: 6.1010/6.1200 complete (Summer 2027). Fits early Summer.
- **cache-microbenchmark** (recommended): 2028-07-20 to 2028-09-01 (6 weeks). Justification: 6.1903 complete (Early Spring 2027); 6.1910 complete (Summer 2027). Needs 6-8 weeks; 6 weeks fits with 3 days buffer before Summer ends.
- **graph-network-analysis-tool** (if deferred from Early Spring 2027): 2028-06-01 to 2028-07-13 (6 weeks) — would conflict with memory-safety-research-instrument; place only one. (Recommended: keep graph-network-analysis-tool in Early Spring 2027 as the complementary project.)

### 4.7 Junior Fall 2028 (from Sep 6, 2028, 15 weeks)

Available knowledge: advanced subjects (architecture, OS, circuits, signals, security, advanced math) begin.

- **integrated-reliability-portfolio** (flagship): 2028-09-06 to 2028-12-15 (15 weeks, allowing 12-16 week scope). Justification: all prerequisites complete by Summer 2028 (cache-microbenchmark 2028-09-01, model-fitting 2028-03-06, reproducible 2027-09-05, hardware-measurement by Summer 2027 or Fall 2027, c-memory-safety-lab 2027-11-01, number-system 2027-05-16). The flagship starts after the last prerequisite (cache-microbenchmark, 2028-09-01) and runs through Junior Fall 2028. This is later than the originally proposed Spring 2028, but it is the earliest point at which all prerequisite projects are complete.
- **authorized-timing-measurement-framework** (advanced capstone, preserved): 2028-09-04 to 2028-11-12 (10 weeks). Already scheduled; runs in parallel with the flagship. Flag workload risk; the two overlap fully. Consider running the timing framework first (Sep 4 – Nov 12) and the flagship second (Nov 15 – Feb 2029), or vice versa.


---

## Part V — Scheduling conflicts

### 5.1 Projects currently extending beyond their intended session

| Project | Current placement | Problem |
|---|---|---|
| mechanics-trajectory-simulator | Weeks 9-14 of Early Spring 2027 | 6-8 weeks from 2027-03-15 overruns 2027-04-18 |
| digital-logic-toolkit | Weeks 10-15 of Early Spring 2027 | 6-8 weeks from 2027-03-22 overruns 2027-04-18 (and IAP 2027) |
| materials-property-calculator | Weeks 11-16 of Early Spring 2027 | 6-8 weeks from 2027-03-29 overruns 2027-04-18; original scope is 2 weeks |
| c-memory-safety-lab | Weeks 12-17 of Early Spring 2027 | 6-8 weeks from 2027-04-05 overruns 2027-04-18 and IAP 2027; prerequisite (number-system-toolkit) not complete until IAP 2027 |
| cache-microbenchmark | Weeks 13-18 of Early Spring 2027 | 6-8 weeks from 2027-04-12 overruns the term; needs 6.1910 (Summer 2027) |
| c-memory-safety-lab (IAP variant) | IAP 2027, weeks 1-4 | 6-8 week scope does not fit 4-week IAP |
| ds-algo-harness | IAP 2027, weeks 1-4 | 6-8 week scope exceeds 4-week IAP; advanced comparison needs 6.1210/6.1220 |
| memory-safety-research-instrument | Summer 2027 | 6.1010 and 6.1200 are taught during Summer 2027, so the project cannot start until 2027-09-05; 6 weeks exceeds the remaining window |
| integrated-reliability-portfolio | Spring 2028 | Prerequisites (cache-microbenchmark, hardware-measurement-lab) not complete until Summer/Fall 2027 or later |
| reproducible-experiment-harness | Summer 2027, 8-10 weeks | 8-10 weeks from 2027-07-20 overruns Summer 2027 (ends 2027-09-05) by 2-4 weeks |

### 5.2 Projects scheduled before their prerequisites

| Project | Prerequisite | Prerequisite completion | Project start (current) | Conflict |
|---|---|---|---|---|
| c-memory-safety-lab | number-system-toolkit | 2027-05-16 (IAP 2027) | 2027-04-05 | Starts before prerequisite completes |
| cache-microbenchmark | c-memory-safety-lab | 2027-05-23 (IAP 2027, if c-memory-safety-lab stayed in IAP) | 2027-04-12 | Starts before prerequisite completes |
| cross-language-numerical-audit | c-memory-safety-lab | 2027-11-01 (Fall 2027) | Fall 2027 (deferred) | Deferred, but must wait for c-memory-safety-lab |
| model-fitting-toolkit | monte-carlo-simulation-toolkit | 2027-07-13 (Summer 2027) | Summer 2027 (after Early Spring) | Partially: 6.100 knowledge available, but the prerequisite monte-carlo is not complete until Summer 2027 |
| integrated-reliability-portfolio | cache-microbenchmark, hardware-measurement-lab, model-fitting-toolkit, reproducible-experiment-harness | 2028-09-01 at the earliest | Spring 2028 | Starts before prerequisites complete |
| memory-safety-research-instrument | 6.1010, 6.1200 | 2027-09-05 (end of Summer 2027) | Summer 2027 | Starts before subjects are taught |

### 5.3 Projects overlapping excessively

- **Early Spring 2027** currently lists 8 of the 17 projects with overlapping week ranges (weeks 5-18), far beyond what 75 units of coursework plus 2 hours per day of research can support.
- **Summer 2027** would host monte-carlo, reproducible-experiment-harness and hardware-measurement-lab simultaneously (Jun-Sep), overlapping with 79 units of coursework.
- **Junior Fall 2028** would host integrated-reliability-portfolio (12-16 weeks) and authorized-timing-measurement-framework (10 weeks) fully in parallel, doubling the capstone load in one session.

### 5.4 Projects scheduled before their subject knowledge

| Project | Subject claimed | Subject availability | Conflict |
|---|---|---|---|
| monte-carlo-simulation-toolkit | 18.01, 18.05 | Summer 2027 / Spring 2028 | Math subjects not available in Early Spring 2027 |
| graph-network-analysis-tool | 6.1200, 18.06 | Summer 2027 / Spring 2028 | Math subjects not available in Early Spring 2027 |
| mechanics-trajectory-simulator | 18.01, 18.02 | Summer 2027 / Fall 2027 | Math subjects not available in Early Spring 2027 |
| materials-property-calculator | 18.01, 18.02 | Summer 2027 / Fall 2027 | Math subjects not available in Early Spring 2027 |
| c-memory-safety-lab | 6.1910 | Summer 2027 | Subject not available in Early Spring 2027 |
| cache-microbenchmark | 6.1910, 6.5900 | Summer 2027 / later | Subjects not available in Early Spring 2027 |
| model-fitting-toolkit | 18.01, 18.02, 18.06, 18.05 | Summer 2027 / Fall 2027 / Spring 2028 | Math subjects not available in Summer 2027 except 18.01 |
| hardware-measurement-lab | 6.1910, 18.01/18.02/18.05 | Summer 2027 / Fall 2027 / Spring 2028 | Subjects not available before Summer 2027 |
| memory-safety-research-instrument | 6.1010, 6.1200 | Summer 2027 | Subjects not available before Summer 2027 ends |
| ds-algo-harness | 6.1200, 6.1210, 6.1220 | Summer 2027 / Fall 2027 / Spring 2028 | Subjects not available in IAP 2027 |
| digital-logic-toolkit | 6.004 | Not scheduled in the repository | Subject does not exist in the repository's schedule |

---

## Part VI — Academic quality assessment

### 6.1 Projects that are appropriately placed (quality: good)

- **number-system-toolkit** (IAP 2027): foundational, 3 weeks, all knowledge available. Good level and scope.
- **tiny-language-evaluator** (Early Spring 2027, last 6 weeks): uses 6.001 environment model, appropriate level, session-contained after scope note.
- **secure-c-scanner** (Fall 2027): small, well-scoped, uses available knowledge.
- **reproducible-experiment-harness** (Summer 2027): supports research programme Q4 without duplicating it.

### 6.2 Projects that are too advanced for their current placement

- **c-memory-safety-lab** (was Early Spring 2027): lists 6.1910, which is Summer 2027. The lab is also 6-8 weeks, too long for the remaining Early Spring weeks or for IAP. Moved to Fall 2027.
- **cache-microbenchmark** (was Early Spring 2027): lists 6.1910 and 6.5900, not available until Summer 2027 or later. 6-8 weeks overruns the term. Moved to Summer 2028.
- **memory-safety-research-instrument** (was Summer 2027): requires 6.1010 and 6.1200, taught during Summer 2027. Cannot start until Summer 2027 ends. Moved to Spring 2028 (or Summer 2028).
- **integrated-reliability-portfolio** (was Spring 2028): flagship requiring cache-microbenchmark and hardware-measurement-lab, not complete until Summer/Fall 2027 or later. Moved to Junior Fall 2028.

### 6.3 Projects that are too elementary or insufficiently supported

- **materials-property-calculator** (was Early Spring 2027, weeks 11-16): scope is 2 weeks but scheduled for 6-8 weeks. The scheduledPeriod and duration fields are inconsistent. Align duration to 2 weeks and place in Spring 2028 as a small project.
- **digital-logic-toolkit** (was Early Spring 2027, weeks 10-15): scope is 3 weeks but scheduled for 6-8 weeks. Align duration to 3-4 weeks. The eecsSubjects field lists 6.004, which is not in the repository's schedule; replace with ENGR 40M and 6.1903.

### 6.4 Projects with inconsistent or overstated prerequisites

- **monte-carlo-simulation-toolkit:** mathSubjects lists 18.01 and 18.05, but Early Spring 2027 has only Math 1A/1B (precalculus). The project's actual knowledge base is 6.100 probability (introduced 2027-01-20) and 8.012 vectors. Continuous-distribution and linear-algebra extensions require 18.01 (Summer 2027) and 18.06 (Spring 2028).
- **graph-network-analysis-tool:** mathSubjects lists 18.01 and 18.06 (planned); eecsSubjects lists 6.1200. None are available in Early Spring 2027. Core scope needs only 6.100 + CS106B.
- **mechanics-trajectory-simulator:** mathSubjects lists 18.01 and 18.02. Not available in Early Spring 2027. Core scope needs 8.012 + 6.100 + Math 1A/1B.
- **model-fitting-toolkit:** mathSubjects lists 18.01, 18.02, 18.06, 18.05. Only 18.01 is Summer 2027; the rest are Fall 2027 or Spring/Summer 2028. Core scope needs 6.100 + Math 1A/1B.
- **hardware-measurement-lab:** mathSubjects lists 18.01, 18.02, 18.05. Not all available until Spring 2028. Basic lab needs ENGR 40M + 6.100 + 8.012.
- **ds-algo-harness:** eecsSubjects lists 6.1200 (Summer 2027). Basic structures need only 6.100 + CS106B.

### 6.5 Projects that overlap excessively with another project

- **tiny-language-evaluator** and **small-interpreter** (advanced capstone, preserved): both are interpreters. tiny-language-evaluator is the foundational version (Early Spring 2027, 6 weeks); small-interpreter is the advanced version (IAP 2028, 6 weeks). They are sequential, not overlapping, which is correct. No change needed.
- **cache-microbenchmark** and **cache-aware-matrix-kernel** (advanced capstone, preserved): both are cache/performance projects. cache-microbenchmark is foundational (Summer 2028, 6 weeks); cache-aware-matrix-kernel is advanced (Summer 2028, 8 weeks, already scheduled). They would overlap in Summer 2028. Recommend running cache-microbenchmark first (Jun 1 – Jul 13) and cache-aware-matrix-kernel second (Jul 20 – Sep 13, but Summer 2028 ends Sep 3, so reduce to 6 weeks or move to Fall 2028).
- **c-memory-safety-lab** and **memory-safety-research-instrument**: both are memory-safety projects. Sequential (Fall 2027 then Spring/Summer 2028), which is correct.

### 6.6 Overall quality verdict

The 17 projects are academically serious, well-specified and have good resource libraries. Their main defects are scheduling, not content:
1. Too many projects scheduled in Early Spring 2027 (8 of 17).
2. Several projects overrunning their session.
3. Several projects scheduled before their prerequisites or before the relevant lectures.
4. Math subject claims that exceed the actual Early Spring 2027 curriculum.
5. The flagship (integrated-reliability-portfolio) scheduled before its prerequisites complete.

No project needs to be deleted or fundamentally redesigned. Scope adjustments are limited to removing unavailable subjects from prerequisite lists and aligning durations with sessions.

---

## Part VII — Final recommended allocation

### 7.1 Session-by-session summary

| Session | Projects | Total project weeks | Notes |
|---|---|---|---|
| Early Spring 2027 | tiny-language-evaluator (6 wk); digital-logic-toolkit (3 wk, optional) | 9 wk spread over 15 wk | One primary + one small complementary; non-overlapping |
| IAP 2027 | number-system-toolkit (3 wk) | 3 wk in 4 wk | Already correctly placed |
| Summer 2027 | monte-carlo-simulation-toolkit (6 wk); reproducible-experiment-harness (7 wk); hardware-measurement-lab (5 wk, optional) | 18 wk in 15 wk | Overlap risk on hardware-measurement-lab; consider deferring it to Fall 2027 |
| Fall 2027 | c-memory-safety-lab (6 wk); secure-c-scanner (3 wk); hardware-measurement-lab (4 wk, if not Summer) | 9-13 wk in 15 wk | Sequential, with buffer |
| IAP 2028 | cross-language-numerical-audit (4 wk, core scope) | 4 wk in 4 wk | Scope reduced from 8-10 weeks |
| Spring 2028 | materials-property-calculator (2 wk); model-fitting-toolkit (4 wk); ds-algo-harness (4 wk); mechanics-trajectory-simulator (4 wk); memory-safety-research-instrument (6 wk, optional) | 14-20 wk in 15 wk | Overlap risk if all five run; recommend dropping memory-safety-research-instrument to Summer 2028 |
| Summer 2028 | memory-safety-research-instrument (6 wk); cache-microbenchmark (6 wk) | 12 wk in 15 wk | Sequential, with 3 weeks buffer |
| Junior Fall 2028 | integrated-reliability-portfolio (12-16 wk) | 12-16 wk in 15+ wk | Flagship; starts after last prerequisite (cache-microbenchmark, 2028-09-01) |

### 7.2 Recommended allocation table (all 17 projects)

| # | Project | Recommended session | Start | Complete | Duration | Priority |
|---|---|---|---|---|---|---|
| 1 | number-system-toolkit | IAP 2027 | 2027-04-26 | 2027-05-16 | 3 wk | core |
| 2 | monte-carlo-simulation-toolkit | Summer 2027 | 2027-06-01 | 2027-07-13 | 6 wk | core |
| 3 | graph-network-analysis-tool | Early Spring 2027 (optional complementary) or Summer 2027 | 2027-02-22 (if Early Spring) | 2027-04-05 | 6 wk | recommended |
| 4 | tiny-language-evaluator | Early Spring 2027 | 2027-03-08 | 2027-04-18 | 6 wk | recommended |
| 5 | mechanics-trajectory-simulator | Spring 2028 | 2028-04-10 | 2028-05-08 | 4 wk | recommended |
| 6 | digital-logic-toolkit | Early Spring 2027 (optional complementary) | 2027-02-15 | 2027-03-08 | 3 wk | recommended |
| 7 | materials-property-calculator | Spring 2028 | 2028-02-01 | 2028-02-15 | 2 wk | optional |
| 8 | c-memory-safety-lab | Fall 2027 | 2027-09-20 | 2027-11-01 | 6 wk | core |
| 9 | cache-microbenchmark | Summer 2028 | 2028-07-20 | 2028-09-01 | 6 wk | recommended |
| 10 | secure-c-scanner | Fall 2027 | 2027-11-08 | 2027-11-29 | 3 wk | recommended |
| 11 | ds-algo-harness | Spring 2028 | 2028-03-13 | 2028-04-10 | 4 wk | optional |
| 12 | model-fitting-toolkit | Spring 2028 | 2028-02-07 | 2028-03-06 | 4 wk | core |
| 13 | reproducible-experiment-harness | Summer 2027 | 2027-07-20 | 2027-09-05 | 7 wk | core |
| 14 | cross-language-numerical-audit | IAP 2028 | 2028-01-03 | 2028-01-28 | 4 wk | deferred (advanced) |
| 15 | hardware-measurement-lab | Summer 2027 or Fall 2027 | 2027-08-02 (Summer) or 2027-09-13 (Fall) | 2027-09-05 or 2027-10-11 | 4-5 wk | deferred |
| 16 | memory-safety-research-instrument | Spring 2028 or Summer 2028 | 2028-02-14 (Spring) or 2028-06-01 (Summer) | 2028-03-28 or 2028-07-13 | 6 wk | deferred (advanced) |
| 17 | integrated-reliability-portfolio | Junior Fall 2028 | 2028-09-06 | 2028-12-15 | 12-16 wk | flagship |

### 7.3 Key changes from the current schedule

1. Early Spring 2027 reduced from 8 projects to 1 primary (+ 1 optional small complementary). All Early Spring capstones now complete by 2027-04-18.
2. number-system-toolkit stays in IAP 2027 (correct).
3. c-memory-safety-lab moved from Early Spring 2027 to Fall 2027 (needs 6.1020 and the prerequisite number-system-toolkit).
4. cache-microbenchmark moved from Early Spring 2027 to Summer 2028 (needs 6.1910).
5. monte-carlo-simulation-toolkit moved from Early Spring 2027 to Summer 2027 (benefits from 18.01).
6. memory-safety-research-instrument moved from Summer 2027 to Spring/Summer 2028 (needs 6.1010/6.1200, available only at Summer 2027's end).
7. integrated-reliability-portfolio moved from Spring 2028 to Junior Fall 2028 (needs all prerequisites, the last of which completes Summer 2028).
8. cross-language-numerical-audit moved from Fall 2027 to IAP 2028 (needs c-memory-safety-lab, complete Fall 2027).
9. mechanics-trajectory-simulator, materials-property-calculator, ds-algo-harness moved to Spring 2028.
10. hardware-measurement-lab moved to Summer 2027 or Fall 2027 (needs 6.1910).

### 7.4 Scope adjustments required (for implementation phase, pending approval)

- monte-carlo-simulation-toolkit: drop 18.01/18.02/18.05 from required knowledge for the Early-Spring-era version; add them back in Summer 2027.
- graph-network-analysis-tool: drop 6.1200/18.06; core scope needs only 6.100 + CS106B.
- mechanics-trajectory-simulator: drop 18.01/18.02; use precalculus vector algebra.
- materials-property-calculator: drop 18.01/18.02; use precalculus geometry; align duration to 2 weeks.
- digital-logic-toolkit: drop 6.004 (not scheduled); use ENGR 40M + 6.1903; align duration to 3-4 weeks.
- c-memory-safety-lab: drop 6.1910 from required knowledge; note it deepens the lab.
- ds-algo-harness: note that full comparison needs 6.1210/6.1220; basic scope needs only 6.100 + CS106B.
- model-fitting-toolkit: note that advanced validation needs 18.05/18.06; core scope needs 6.100 + Math 1A/1B.
- hardware-measurement-lab: note that full scope needs 6.1910; basic lab needs ENGR 40M + 6.100 + 8.012.
- cross-language-numerical-audit: reduce to 4-week core scope in IAP 2028 (full 8-10 week scope needs Summer 2028).
- reproducible-experiment-harness: reduce to 7-week core scope in Summer 2027.
- cache-microbenchmark / cache-aware-matrix-kernel overlap in Summer 2028: run sequentially or move cache-aware-matrix-kernel to Fall 2028.
- integrated-reliability-portfolio / authorized-timing-measurement-framework overlap in Junior Fall 2028: run sequentially.

### 7.5 What this audit does not change

- No project has been deleted. All 17 stable IDs are preserved.
- No project's research objective, technical depth or resource library has been reduced.
- No course, calendar date, milestone or curriculum record has been modified.
- The three earlier capstones (small-interpreter, cache-aware-matrix-kernel, authorized-timing-measurement-framework) are preserved with their existing schedules.
- `docs/philosophy-integration-proposal.md` is left untouched (unrelated user change).

### 7.6 Limitations

- External materials (MIT OCW pages, textbooks, papers) were not re-crawled during this audit. Only the URLs and metadata already stored in the repository were used. Where a link is unavailable or not verified, that limitation is stated.
- Lecture-level detail is available only for the eight Early Spring 2027 subjects that have class YAML files. For Summer 2027 and later subjects, only term placement is known; lecture-level verification would require consulting official MIT OCW pages.
- No completion or mastery evidence exists in the repository (study log is empty, no problem sets marked complete). All placements assume scheduled completion dates, not verified work.
- Workload estimates assume the 16-hour day target from the study plan report; if that target is unsustainable, the complementary projects should be dropped first, never the primary capstone or fixed classes.

