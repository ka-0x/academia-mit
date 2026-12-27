/**
 * Early Spring 2027 quantitative and security research programme.
 *
 * Two additional hours per day (120 min) of research are generated for every
 * day of the 15-week term. Each day gets a Quantitative Research session and a
 * Security Research session, except the weekly review on Sunday, which is split
 * into a quantitative portfolio review and a security portfolio review.
 *
 * The programme is cumulative: each week advances one quantitative project and
 * one security project, and each day advances one step of the week:
 *   Mon: read and frame        Tue: derive / analyse by hand
 *   Wed: implement / build lab Thu: experiment / CTF or lab exercise
 *   Fri: evaluate and compare  Sat: integrate and write the milestone
 *   Sun: weekly research review (portfolio)
 *
 * All links point to published papers, textbooks, official courses, or
 * educational platforms (pwn.college, picoCTF, Cryptopals, CTFtime).
 */

// ---------------------------------------------------------------------------
// Step templates
// ---------------------------------------------------------------------------
export const STEPS = {
  quant: [
    {
      name: 'Read and frame',
      objective: (w) => `Frame the research question "${w.question}" from primary sources and state the assumptions.`,
      activities: [
        'Primary reading task: {read}',
        'Write a 5-sentence summary of the main claim, method and evidence. Do not copy the abstract.',
        'List 2 assumptions the argument needs and 2 questions the paper leaves open.',
        'Write today\'s entry in the research log with full citations (authors, venue, year, link).',
      ],
      deliverable: 'Literature note (summary, assumptions, open questions, citations).',
      criteria: 'You can state the main claim and its evidence from memory, and name two assumptions.',
    },
    {
      name: 'Derive and analyse',
      objective: (w) => `Reproduce the mathematical or technical core for "${w.title}" by hand.`,
      activities: [
        'Derivation task: {derive}',
        'Do every step on paper without copying from the source; write each symbol\'s definition.',
        'Check one simple or limiting case by hand and state why the result is plausible.',
        'Record the assumptions, one weak step, and one point you cannot yet verify.',
      ],
      deliverable: 'Worked derivation or analysis sheet with symbols, assumptions and one checked case.',
      criteria: 'Every step can be justified; one limiting case is checked; open doubts are written down.',
    },
    {
      name: 'Implement',
      objective: (w) => `Implement the core idea of "${w.title}" from scratch and test it.`,
      activities: [
        'Implementation task: {implement}',
        'Save the code under research/quant/ (or research/security/ for security labs); comment every assumption.',
        'Write at least 3 checks: a known answer, an edge case, and an invariance or conservation check.',
        'Add a short README with how to run the code and what it does not do.',
      ],
      deliverable: 'Working implementation with tests and README.',
      criteria: 'All checks pass from a clean run; you can predict the output of a new input before running it.',
    },
    {
      name: 'Experiment',
      objective: (w) => `Run a controlled experiment for "${w.title}" and record the evidence.`,
      activities: [
        'Experiment task: {experiment}',
        'Fix the parameters before running; record them, the command and the environment.',
        'Record the results in a table or plot plus raw output; include a failure or null case.',
        'Compare the result with the published claim and note any mismatch.',
      ],
      deliverable: 'Reproducible experiment record (parameters, raw output, table or plot, comparison note).',
      criteria: 'A second run reproduces the table or plot; discrepancies against the source are explained.',
    },
    {
      name: 'Evaluate and compare',
      objective: (w) => `Stress-test the assumptions and results of "${w.title}" and state the limits.`,
      activities: [
        'Re-check each assumption against the evidence collected this week; mark each as supported, untested or violated.',
        'Test one alternative baseline, method or parameter setting and compare.',
        'Write an honest limitations paragraph, including any negative result.',
        'State whether the research question is answered, partly answered or still open, with one reason.',
      ],
      deliverable: 'Analysis memo with baseline comparison, limitations and a clear answer status.',
      criteria: 'Limitations are specific; at least one alternative is compared; negative results are reported.',
    },
    {
      name: 'Integrate and milestone',
      objective: (w) => `Integrate this week's work on "${w.title}" into the cumulative project and log the milestone.`,
      activities: [
        'Milestone task: {synthesis}',
        'Move the week\'s artifacts into the project folder; update the project README, notebook and result index.',
        'Write the next research step and one open question that follows from this week.',
        'Prepare the Sunday review: list every delivered artifact, every unfinished item and the hours spent.',
      ],
      deliverable: 'Weekly milestone artifact, updated research notebook, and next-step note.',
      criteria: 'The milestone artifact runs or reads cleanly; every session has a linked output or a written reason.',
    },
  ],
  security: [
    {
      name: 'Read and threat-model',
      objective: (w) => `Build a threat model for "${w.question}" from primary sources.`,
      activities: [
        'Primary reading task: {read}',
        'Write the threat model: attacker capabilities, assets, trust boundaries, assumptions and out-of-scope cases.',
        'State the security property at stake (memory safety, integrity, confidentiality, availability) and one real-class impact.',
        'Write today\'s entry in the security research log with full citations.',
      ],
      deliverable: 'Threat model note (capabilities, assets, assumptions, property, impact, citations).',
      criteria: 'The threat model names concrete attacker capabilities and at least one explicit non-goal.',
    },
    {
      name: 'Analyse mechanism',
      objective: (w) => `Trace the mechanism behind "${w.title}" at the level of code, assembly or protocol.`,
      activities: [
        'Analysis task: {derive}',
        'Draw the data flow or control flow by hand; label every memory region or message field involved.',
        'Identify the exact instruction, field or check where the property can fail.',
        'Record assumptions and what would need to be measured to confirm the analysis.',
      ],
      deliverable: 'Annotated mechanism or code/assembly trace with the failure point marked.',
      criteria: 'The failure point is tied to a specific instruction, field or check; assumptions are explicit.',
    },
    {
      name: 'Build local lab',
      objective: (w) => `Build a safe local environment for "${w.title}".`,
      activities: [
        'Lab task: {implement}',
        'Keep everything inside a local VM, container, or educational platform; never target systems you do not own.',
        'Write the build steps in research/security/<week>/README.md with tool versions and compiler flags.',
        'Add a cleaner or defensive variant next to the vulnerable example where relevant.',
      ],
      deliverable: 'Reproducible local lab with build script, README and tool versions.',
      criteria: 'The lab builds from scratch using only the README; the scope is strictly local or educational.',
    },
    {
      name: 'Exercise / CTF',
      objective: (w) => `Run the practical exercise for "${w.title}" and document the technical reasoning.`,
      activities: [
        'Exercise task: {experiment}',
        'Solve on the named educational platform or in your own local lab only.',
        'Keep a step log: input, tool, observation, hypothesis, next action, and the root cause.',
        'Write the technical analysis: why the flaw exists, how the fix closes it, and what it does not fix.',
      ],
      deliverable: 'Lab record or CTF solution write-up with root cause, minimal fix and limitation.',
      criteria: 'The result is reproduced from the written steps; the root cause and fix are both explained.',
    },
    {
      name: 'Evaluate defences',
      objective: (w) => `Evaluate the mitigations and limits for "${w.title}" with measurements.`,
      activities: [
        'Re-check each threat-model assumption against the evidence collected this week.',
        'Measure the mitigation where possible: compiler flag, timing, crash behaviour or success rate on your local lab.',
        'Compare your result with the published evaluation; note where your setup differs.',
        'Write the limitations and any negative or inconclusive result plainly.',
      ],
      deliverable: 'Defence evaluation memo with measurements, limitations and honest conclusion.',
      criteria: 'At least one quantitative or binary comparison is recorded; differences from the paper are explained.',
    },
    {
      name: 'Document and milestone',
      objective: (w) => `Extend and document this week's security work for "${w.title}".`,
      activities: [
        'Milestone task: {synthesis}',
        'Update the project README, artefact index and threat-model document.',
        'Add one defensive recommendation grounded in your evidence, with its cost or limitation.',
        'Prepare the Sunday review: list artefacts, unresolved items, hours and the next security milestone.',
      ],
      deliverable: 'Weekly security milestone document, lab artefact index and next-step note.',
      criteria: 'The artefact reproduces; the write-up separates what was tested from what was assumed.',
    },
  ],
};

// ---------------------------------------------------------------------------
// Week data: quantitative research (15 weeks)
// ---------------------------------------------------------------------------
export const QUANT_WEEKS = [
  {
    wk: 1,
    title: 'Floating-point representation and round-off error',
    project: 'Q1 — Numerical Reliability of Financial Computations',
    question: 'How much error does IEEE 754 double precision introduce in simple financial calculations, and where does it come from?',
    focus: ['6.100', '6.1903', 'Math 1A/1B'],
    connect: 'Uses 6.100 variables, expressions and functions to build the first numerical experiments; connects to 6.1903 Week 1 unsigned binary and Week 2 floating point for the representation of numbers in memory; uses Math 1A/1B algebra skills for exact vs approximate values.',
    prereq: '6.100 variables, arithmetic and functions; 6.1903 binary number basics; arithmetic with decimals and fractions from Math 1A/1B.',
    read: 'Read Goldberg (1991), "What Every Computer Scientist Should Know About Floating-Point Arithmetic" (ACM Computing Surveys), sections on representation and rounding; skim the Python floating-point tutorial.',
    derive: 'Write the binary64 format by hand (sign, exponent, significand, bias) and convert 0.1, 0.5 and 1/3 to binary64; show why 0.1 is not exact.',
    implement: 'Write a Python script that computes 0.1 + 0.2, prints 20 decimal places, compares exact fractions via the fractions module, and reports ulp spacing for several magnitudes.',
    experiment: 'Measure the absolute and relative error of 1000 random additions a + b in Python against Fraction arithmetic; tabulate error by magnitude and check against the machine epsilon bound.',
    synthesis: 'Write a 2-page technical note "Where double precision loses accuracy in money arithmetic" with one table and commit the script; define the project folder research/quant/ and its README.',
    resources: [
      ['Paper — Goldberg, "What Every Computer Scientist Should Know About Floating-Point Arithmetic" (ACM Computing Surveys, 1991)', 'https://dl.acm.org/doi/10.1145/103162.103163'],
      ['Textbook — Higham, Accuracy and Stability of Numerical Algorithms (SIAM)', 'https://doi.org/10.1137/1.9780898718027'],
      ['Documentation — Python floating-point tutorial', 'https://docs.python.org/3/tutorial/floatingpoint.html'],
    ],
  },
  {
    wk: 2,
    title: 'Summation error, catastrophic cancellation and compensated summation',
    project: 'Q1 — Numerical Reliability of Financial Computations',
    question: 'How does summation order change the error of a sum, and how much does Kahan or math.fsum improve it?',
    focus: ['6.100', 'Math 1A/1B'],
    connect: 'Builds on 6.100 loops and functions (Week 1–2) to write summation routines and compare them; uses Math 1A/1B algebraic manipulation to derive error bounds.',
    prereq: 'Loops, lists and functions in Python (6.100); floating-point representation and rounding from Week 1.',
    read: 'Read Higham, Accuracy and Stability of Numerical Algorithms, Chapter 4 (summation) and the Kahan (1965) paper "Further Remarks on Reducing Truncation Errors".',
    derive: 'Derive the forward error bound for recursive summation and show with algebra why cancellation loses relative accuracy for nearly equal numbers.',
    implement: 'Implement naive summation, Kahan summation and pairwise summation in Python; compare all three and math.fsum on the same test arrays.',
    experiment: 'Run the three methods on: 10^6 positive numbers, an alternating series with cancellation, and a list containing one large outlier. Tabulate error against Fraction-exact sums.',
    synthesis: 'Produce a reproducible benchmark table and a short write-up on which summation to use for portfolio return series; add the benchmark script and results file to research/quant/Q1.',
    resources: [
      ['Textbook — Higham, Accuracy and Stability of Numerical Algorithms, Chapter 4', 'https://doi.org/10.1137/1.9780898718027'],
      ['Documentation — Python math.fsum', 'https://docs.python.org/3/library/math.html#math.fsum'],
      ['Paper — Kahan, "Further Remarks on Reducing Truncation Errors" (CACM, 1965)', 'https://dl.acm.org/doi/10.1145/363707.363723'],
    ],
  },
  {
    wk: 3,
    title: 'Vectors, norms, dot products and projection',
    project: 'Q1 — Numerical Reliability of Financial Computations',
    question: 'What geometry do vectors and norms give to a list of returns, and how does projection relate to a one-asset portfolio?',
    focus: ['8.012', 'Math 1A/1B', '6.100'],
    connect: 'Starts from 8.012 Week 1 vector definitions and polar/cartesian coordinates; uses 6.100 lists to store vectors and Math 1A/1B algebra and geometry to manipulate them.',
    prereq: 'Vector components and vector addition (8.012 Week 1); lists and loops (6.100); basic algebra (Math 1A/1B).',
    read: 'Read Trefethen and Bau, Numerical Linear Algebra, Lectures 1–2 (vector norms, orthogonality); skim MIT OCW 18.06 Lecture 1 on column vectors.',
    derive: 'Prove Cauchy–Schwarz for two vectors in two dimensions using components, and derive the projection of one return vector onto another by minimising squared error algebraically.',
    implement: 'Write vector helper functions (dot, norm, add, scale) without NumPy and test them against hand-calculated 2D and 3D examples; then compare with NumPy.',
    experiment: 'For two synthetic return series, compute dot products, correlation, and the projection coefficient; vary the sample size and observe how the inner product scales.',
    synthesis: 'Write a note linking vector geometry (length, angle, projection) to return series and weights; commit the helpers and tests as the geometry base for later weeks.',
    resources: [
      ['Textbook — Trefethen & Bau, Numerical Linear Algebra (SIAM)', 'https://doi.org/10.1137/1.9780898719574'],
      ['Course — MIT OCW 18.06 Linear Algebra (Strang)', 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/'],
      ['Course — MIT OCW 18.01 Single Variable Calculus (optional bridge)', 'https://ocw.mit.edu/courses/18-01-single-variable-calculus-fall-2006/'],
    ],
  },
  {
    wk: 4,
    title: 'Matrices, linear systems and condition numbers',
    project: 'Q1 — Numerical Reliability of Financial Computations',
    question: 'Why does a nearly singular matrix destroy a linear solve, and how do we detect ill-conditioning before trusting the answer?',
    focus: ['8.012', '6.100', '6.001'],
    connect: 'Uses 8.012 Week 3 application of Newton\'s laws (simultaneous equations from forces); 6.100 lists and 6.001 Week 2 orders of growth to compare solve algorithms (O(n^2), O(n^3)).',
    prereq: 'Vectors and dot products from Week 3; arrays/lists in Python; solving 2x2 linear equations by substitution.',
    read: 'Read Trefethen & Bau Lectures 11–12 (conditioning) and the section on the condition number of a 2x2 matrix.',
    derive: 'Solve a 2x2 and a 3x3 system by Gaussian elimination by hand; compute the residual and derive the bound on relative error in terms of the condition number.',
    implement: 'Implement Gaussian elimination with partial pivoting in pure Python; test on well-conditioned and nearly singular 2x2 systems and compare with numpy.linalg.solve.',
    experiment: 'Construct the family of symmetric 2x2 systems with a small perturbation and measure the error growth of your solver as the condition number grows from 1 to 10^12.',
    synthesis: 'Deliver a tested solver and an error-vs-condition-number plot; write the Phase 1 milestone for project Q1 with a list of what is now reliable and what is not.',
    resources: [
      ['Textbook — Trefethen & Bau, Numerical Linear Algebra, Lectures 11–12', 'https://doi.org/10.1137/1.9780898719574'],
      ['Documentation — NumPy linear algebra routines', 'https://numpy.org/doc/stable/reference/routines.linalg.html'],
      ['Course — MIT OCW 18.06 (elimination and conditioning lectures)', 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/'],
    ],
  },
  {
    wk: 5,
    title: 'Taylor series, finite differences and truncation vs round-off error',
    project: 'Q2 — Covariance Estimation and Portfolio Optimization',
    question: 'How do step size and floating-point precision jointly limit a finite-difference derivative of a smooth curve?',
    focus: ['6.100', 'Math 1A/1B', '8.012'],
    connect: 'Directly uses 6.100 Week 5 curve-fitting and validation topics and 8.012 kinematics (rate of change); draws on Math 1A/1B algebra and function graphs.',
    prereq: 'Functions, polynomials and algebraic simplification (Math 1A/1B); floating-point error from Weeks 1–2; differentiation as a rate of change (8.012 Week 1–2).',
    read: 'Read the MIT OCW 18.01 notes on derivatives and Taylor approximation, and the Higham Chapter 1 section on finite differences; skim the Python math documentation for exp/log.',
    derive: 'Derive the central-difference formula and its leading truncation error using the Taylor expansion; derive the predicted U-shaped total error curve vs step size h.',
    implement: 'Implement forward and central finite differences for f(x) = exp(x) and f(x) = sin(x) in Python; run a sweep of h from 1e-1 to 1e-16.',
    experiment: 'Plot log10(error) vs log10(h) for both schemes; locate the optimal h and compare with the predicted round-off limit and truncation order.',
    synthesis: 'Write a technical note with the U-curve plot and a rule of thumb for choosing h in your own numerical code; add it to the Q2 project folder.',
    resources: [
      ['Course — MIT OCW 18.01 Single Variable Calculus (derivatives, Taylor series)', 'https://ocw.mit.edu/courses/18-01-single-variable-calculus-fall-2006/'],
      ['Textbook — Higham, Accuracy and Stability of Numerical Algorithms (Chapter 1)', 'https://doi.org/10.1137/1.9780898718027'],
      ['Course — MIT OCW 18.05 Introduction to Probability and Statistics', 'https://ocw.mit.edu/courses/18-05-introduction-to-probability-and-statistics-spring-2022/'],
    ],
  },
  {
    wk: 6,
    title: 'Random variables, expectation, variance and Monte Carlo estimators',
    project: 'Q2 — Covariance Estimation and Portfolio Optimization',
    question: 'How do sample mean and variance behave as the sample size grows, and what does the Monte Carlo standard error tell us?',
    focus: ['6.100', 'Math 1A/1B'],
    connect: 'Matches 6.100 Week 3 (probability, distributions, variance; random walks) and Week 5 (confidence, statistical significance); uses 6.100 functions and lists for simulation.',
    prereq: 'Mean, variance and standard deviation; random module and loops from 6.100; algebra of sums and expectations.',
    read: 'Read Grinstead and Snell, Introduction to Probability (free online), Chapters 6–8 on expectation, variance and the law of large numbers; skim Metropolis & Ulam (1949).',
    derive: 'Derive E[X] and Var[X] for the sample mean; show why Var[sample mean] = sigma^2 / n and derive the 1/sqrt(n) Monte Carlo error scale.',
    implement: 'Simulate 5,000 samples of the mean of n uniform random variables for n = 10, 100, 1000, 10000; compute empirical standard deviation and compare with sigma/sqrt(n).',
    experiment: 'Estimate pi and the expected value of a simple payout with Monte Carlo and measure error vs number of trials; repeat 30 times to see the spread of estimates.',
    synthesis: 'Produce a notebook section "Monte Carlo error is 1/sqrt(N)" with the experiment tables and the estimator definitions used in later portfolio work.',
    resources: [
      ['Textbook — Grinstead & Snell, Introduction to Probability (free PDF)', 'https://math.dartmouth.edu/~prob/prob/prob.pdf'],
      ['Course — MIT OCW 18.05 Introduction to Probability and Statistics', 'https://ocw.mit.edu/courses/18-05-introduction-to-probability-and-statistics-spring-2022/'],
      ['Paper — Metropolis & Ulam, "The Monte Carlo Method" (JASA, 1949)', 'https://doi.org/10.1080/01621459.1949.10483310'],
    ],
  },
  {
    wk: 7,
    title: 'Random walks, simulation and the convergence of stochastic estimates',
    project: 'Q2 — Covariance Estimation and Portfolio Optimization',
    question: 'How does a random walk accumulate variance over time, and how well does simulation reproduce the predicted variance?',
    focus: ['6.100', 'Math 1A/1B', '8.012'],
    connect: 'Uses 6.100 Week 3 random walks and stochastic programs plus Week 6 graphs/search for checking paths; uses Math 1A/1B algebra for variance of a sum of independent steps.',
    prereq: 'Expectation and variance from Week 6; loops and functions from 6.100; histogram plotting with matplotlib (6.100 recitation).',
    read: 'Read Grinstead & Snell Chapters 9–10 on random walks and Markov chains; read the Python random module documentation for reproducibility with seeds.',
    derive: 'Derive Var[S_n] = n * Var[X] for independent steps and the scaling of the typical displacement with sqrt(n).',
    implement: 'Write a random-walk simulator in Python with a fixed seed; record paths and final positions; test that n=0 gives 0 and that mean final position scales as expected.',
    experiment: 'Simulate 10,000 paths for n = 10, 100, 1000; compare the empirical distribution of S_n with the predicted variance n*Var[X]; plot a histogram and residuals.',
    synthesis: 'Write a short note connecting the random-walk model to price paths (the link to be formalised in Week 11); save simulator and plots under Q2/lab_random_walk.',
    resources: [
      ['Textbook — Grinstead & Snell, Introduction to Probability, Chapters 9–10', 'https://math.dartmouth.edu/~prob/prob/prob.pdf'],
      ['Documentation — Python random module', 'https://docs.python.org/3/library/random.html'],
      ['Textbook — Glasserman, Monte Carlo Methods in Financial Engineering (Springer)', 'https://doi.org/10.1007/978-0-387-21617-1'],
    ],
  },
  {
    wk: 8,
    title: 'Covariance matrices, correlation and shrinkage estimation',
    project: 'Q2 — Covariance Estimation and Portfolio Optimization',
    question: 'How reliable is a sample covariance matrix, and how does shrinkage change its conditioning and its portfolio out-of-sample behaviour?',
    focus: ['6.100', 'Math 1A/1B', '8.012'],
    connect: 'Uses 6.100 Week 4 continuous optimization and Week 5 validation; connects to 8.012 Week 9 moment of inertia (a matrix built from products of coordinates); uses matrix skills from Weeks 3–4.',
    prereq: 'Mean, variance, covariance and correlation; matrix multiplication from Week 4; gradient descent/bisection from 6.100 Week 4.',
    read: 'Read Markowitz (1952) "Portfolio Selection" (Journal of Finance) and Ledoit & Wolf (2004) "A well-conditioned estimator for large-dimensional covariance matrices".',
    derive: 'Write the portfolio variance w^T S w for two and three assets; compute the eigenvalues of a 2x2 covariance matrix by hand and see why one small eigenvalue means a large condition number.',
    implement: 'Implement sample covariance and Ledoit–Wolf-style shrinkage in Python (or NumPy); test on synthetic data with known covariance and on a small real or synthetic return panel.',
    experiment: 'Compare sample vs shrunk covariance conditioning and out-of-sample variance on synthetic data with n_assets close to n_observations; tabulate condition numbers and errors.',
    synthesis: 'Write the Week 8 milestone report: when the sample covariance is usable, what shrinkage changes, and the assumptions behind the data; add to Q2 with code and tables.',
    resources: [
      ['Paper — Markowitz, "Portfolio Selection" (Journal of Finance, 1952)', 'https://doi.org/10.1111/j.1540-6261.1952.tb01525.x'],
      ['Paper — Ledoit & Wolf, "A well-conditioned estimator for large-dimensional covariance matrices" (2004)', 'https://doi.org/10.1016/S0047-259X(03)00096-4'],
      ['Documentation — NumPy numpy.cov', 'https://numpy.org/doc/stable/reference/generated/numpy.cov.html'],
    ],
  },
  {
    wk: 9,
    title: 'Mean–variance portfolio model and Lagrange multipliers',
    project: 'Q2 — Covariance Estimation and Portfolio Optimization',
    question: 'How do we solve the minimum-variance portfolio with and without a sum-to-one weight constraint, and how sensitive is the answer?',
    focus: ['6.100', '8.012', 'Math 1A/1B'],
    connect: 'Applies 6.100 Week 4 continuous optimization/bisection and Week 6 graph shortest paths (optimisation over networks); uses 8.012 Week 9 rotational motion and Math 1A/1B algebra for constrained minimisation.',
    prereq: 'Covariance matrix from Week 8; minimising a quadratic function with algebra; derivatives or a search method (6.100 Week 4).',
    read: 'Read Markowitz (1952) again for the constrained problem, and DeMiguel, Garlappi & Uppal (2009) "Optimal Versus Naive Diversification" (Review of Financial Studies).',
    derive: 'Solve the two-asset minimum-variance portfolio by hand: substitute w2 = 1 - w1, differentiate, and solve; then derive the Lagrange-multiplier solution for the n-asset case.',
    implement: 'Implement the closed-form minimum-variance weights for a small covariance matrix and a projected gradient descent solver that keeps weights non-negative and sums to one.',
    experiment: 'Compare closed-form, numerical gradient descent, equal weights and naive 1/n on rolling windows of synthetic returns; record volatility, weights and turnover.',
    synthesis: 'Write a report section with the derivation, the solver tests, and one honest limitation about estimation error; this is the core of Q2.',
    resources: [
      ['Paper — DeMiguel, Garlappi & Uppal, "Optimal Versus Naive Diversification" (RFS, 2009)', 'https://doi.org/10.1093/rfs/hhm075'],
      ['Textbook — Boyd & Vandenberghe, Convex Optimization (free PDF)', 'https://web.stanford.edu/~boyd/cvxbook/'],
      ['Paper — Markowitz, "Portfolio Selection" (Journal of Finance, 1952)', 'https://doi.org/10.1111/j.1540-6261.1952.tb01525.x'],
    ],
  },
  {
    wk: 10,
    title: 'Constrained numerical optimization and out-of-sample comparison',
    project: 'Q2 — Covariance Estimation and Portfolio Optimization',
    question: 'Does adding constraints or estimated parameters improve out-of-sample portfolio performance, or does it just overfit the sample?',
    focus: ['6.100', 'Math 1A/1B'],
    connect: 'Uses 6.100 Week 9–10 dynamic programming and combinatorial optimization ideas, plus Week 5 train/validate/test; 6.100 Week 4 continuous optimization for the solver.',
    prereq: 'Gradient descent and feasibility from Week 9; train/validation/test split concept (6.100 Week 5); statistics from Week 6.',
    read: 'Read Boyd & Vandenberghe, Convex Optimization, Chapter 1 and the sections on quadratic problems and Lagrange duality (skim the heavier proofs).',
    derive: 'Set up the constrained problem (sum w = 1, w >= 0), write the Lagrangian, and derive the KKT conditions you can actually check for a small example.',
    implement: 'Extend your optimizer with transaction-cost turnover and a simple rebalancing schedule; write tests for feasibility, budget constraint and reproducibility with fixed seeds.',
    experiment: 'Run an out-of-sample split (train/validate/test) on synthetic returns with different covariance estimators and constraints; report Sharpe-like ratio, volatility and maximum drawdown — and state why these numbers do NOT prove profitability.',
    synthesis: 'Write the Phase 2 milestone for Q2: a reproducible comparison table, a clear list of assumptions and data limitations, and a decision on which method to carry into Q3.',
    resources: [
      ['Textbook — Boyd & Vandenberghe, Convex Optimization (Chapters 1 and quadratic problems)', 'https://web.stanford.edu/~boyd/cvxbook/'],
      ['Paper — DeMiguel, Garlappi & Uppal, "Optimal Versus Naive Diversification" (RFS, 2009)', 'https://doi.org/10.1093/rfs/hhm075'],
      ['Paper — Ledoit & Wolf (2004), covariance shrinkage', 'https://doi.org/10.1016/S0047-259X(03)00096-4'],
    ],
  },
  {
    wk: 11,
    title: 'Geometric Brownian motion and the Black–Scholes model',
    project: 'Q3 — Monte Carlo Asset Models and Market Microstructure',
    question: 'How is a continuous-time price model defined, and what does the Black–Scholes formula predict for a European option price?',
    focus: ['6.100', 'Math 1A/1B', '8.012'],
    connect: 'Builds on 6.100 Week 3 random walks and Week 11 classes; connects to Math 1A/1B Week 12 exponential and logarithmic functions and to 8.012 Week 6 energy conservation for a conserved limit check.',
    prereq: 'Random walks and variance of sums from Weeks 6–7; exp/log rules (Math 1A/1B Week 12); basic probability.',
    read: 'Read Black & Scholes (1973) "The Pricing of Options and Corporate Liabilities" (Journal of Political Economy) and the GBM section of Glasserman Chapter 3.',
    derive: 'Derive the discrete log-normal update S_{t+dt} = S_t exp((mu - sigma^2/2)dt + sigma sqrt(dt) Z) from the multiplicative random walk, and state every assumption.',
    implement: 'Implement a GBM path simulator and a European call/put price function; write a test that zero volatility reduces to the deterministic formula.',
    experiment: 'Simulate European option prices under GBM and compare with the closed-form Black–Scholes formula; vary steps and paths to show the discretisation and Monte Carlo errors.',
    synthesis: 'Write a note with the derivation, simulator, price comparison and explicit statement of model limitations (constant volatility, no jumps, continuous trading); open the Q3 project folder.',
    resources: [
      ['Paper — Black & Scholes, "The Pricing of Options and Corporate Liabilities" (JPE, 1973)', 'https://doi.org/10.1086/260062'],
      ['Paper — Boyle, "Options: A Monte Carlo approach" (JFE, 1977)', 'https://doi.org/10.1016/0304-405X(77)90014-9'],
      ['Textbook — Glasserman, Monte Carlo Methods in Financial Engineering', 'https://doi.org/10.1007/978-0-387-21617-1'],
    ],
  },
  {
    wk: 12,
    title: 'Variance reduction: antithetic and control variates',
    project: 'Q3 — Monte Carlo Asset Models and Market Microstructure',
    question: 'How much variance do antithetic and control variates remove from a Monte Carlo price estimate, and at what implementation cost?',
    focus: ['6.100', 'Math 1A/1B'],
    connect: 'Uses 6.100 Week 12 inheritance to structure estimators as classes; uses Math 1A/1B exponential/logarithm manipulation in the GBM update from Week 11.',
    prereq: 'Monte Carlo error scaling from Week 6; GBM simulator from Week 11; covariance/correlation from Week 8.',
    read: 'Read Glasserman, Monte Carlo Methods in Financial Engineering, Chapter 4 (variance reduction) — focus on antithetic variates and control variates.',
    derive: 'Derive the variance of the antithetic estimator with correlation rho and show the reduction factor (1 + rho)/2 for two samples; derive the optimal control-variate coefficient beta = Cov(X,C)/Var(C).',
    implement: 'Add antithetic sampling and a simple control variate (e.g. a known analytic expectation) to the Week 11 option pricer; keep each estimator in a class with a common interface.',
    experiment: 'Measure variance and runtime for crude Monte Carlo, antithetic, and control variate at 10,000–200,000 paths; compute a variance-reduction ratio and cost per accurate result.',
    synthesis: 'Deliver a reproducible benchmark table and a memo on when variance reduction pays off; state clearly that this is a numerical-methods result, not a trading strategy.',
    resources: [
      ['Textbook — Glasserman, Monte Carlo Methods in Financial Engineering, Chapter 4', 'https://doi.org/10.1007/978-0-387-21617-1'],
      ['Paper — Boyle, "Options: A Monte Carlo approach" (JFE, 1977)', 'https://doi.org/10.1016/0304-405X(77)90014-9'],
      ['Course — MIT OCW 18.05 (confidence intervals and variance)', 'https://ocw.mit.edu/courses/18-05-introduction-to-probability-and-statistics-spring-2022/'],
    ],
  },
  {
    wk: 13,
    title: 'Market microstructure: bid–ask spread and price impact estimators',
    project: 'Q3 — Monte Carlo Asset Models and Market Microstructure',
    question: 'What can a price series alone tell us about transaction costs and price impact, and where do those estimators fail?',
    focus: ['6.100', '8.012', 'Math 1A/1B'],
    connect: 'Uses 6.100 Week 13 simulation with classes and 8.012 Week 13 moment of inertia tensor / Euler equations (matrix estimation analogy); uses Math 1A/1B algebra for estimator formulas.',
    prereq: 'Autocovariance/correlation; regression through the origin by algebra (minimising squared error from Week 3); simulation skills from Q3.',
    read: 'Read Roll (1984) "A Simple Implicit Measure of the Effective Bid-Ask Spread in an Efficient Market" (Journal of Finance) and the introduction of Kyle (1985) "Continuous Auctions and Insider Trading" (Econometrica).',
    derive: 'Derive the Roll estimator s = 2 * sqrt(-Cov(r_t, r_{t-1})) from the bid-ask bounce model; write down the covariance assumption and what happens when the estimated covariance is positive.',
    implement: 'Implement a bid-ask bounce simulator and the Roll estimator with error handling for negative estimated covariance; add tests on synthetic series with known spread.',
    experiment: 'Measure the Roll estimator on simulated price series with varying spread and trade frequency; compare with the true spread and document bias, variance and failure cases.',
    synthesis: 'Write a note on what microstructure estimators can and cannot identify from prices alone; add simulator and results to Q3/microstructure.',
    resources: [
      ['Paper — Roll, "A Simple Implicit Measure of the Effective Bid-Ask Spread" (Journal of Finance, 1984)', 'https://doi.org/10.1111/j.1540-6261.1984.tb03863.x'],
      ['Paper — Kyle, "Continuous Auctions and Insider Trading" (Econometrica, 1985)', 'https://doi.org/10.2307/1913210'],
      ['Paper — Lo & MacKinlay, "Stock Market Prices Do Not Follow Random Walks" (RFS, 1988)', 'https://doi.org/10.1093/rfs/1.1.41'],
    ],
  },
  {
    wk: 14,
    title: 'Backtest overfitting, biases and multiple testing',
    project: 'Q4 — Reproducible Backtest Evaluation and Paper Draft',
    question: 'How easily can a backtest look good purely by chance, and which checks make an empirical claim credible?',
    focus: ['6.100', 'Math 1A/1B'],
    connect: 'Uses 6.100 Week 5 statistical significance and train/validate/test, Week 10 dynamic programming, and Week 14 computer architecture (performance measurement); Math 1A/1B functions for the scaling of search space.',
    prereq: 'Monte Carlo, hypothesis/confidence ideas from Weeks 6–12; portfolio pipeline from Q2; plotting and reproducibility habits from Weeks 1–13.',
    read: 'Read Bailey, Borwein, López de Prado & Zhu (2014) "Pseudo-Mathematics and Financial Charlatanism" (Notices of the AMS) and the abstract/parts of Harvey, Liu & Zhu (2016) on multiple testing in finance.',
    derive: 'Work out how the expected best Sharpe ratio of N independent random strategies grows with N; explain the multiple-testing problem with a small worked example.',
    implement: 'Build a reproducibility harness: fixed seeds, a config file, one command to regenerate every table/figure in Q2 and Q3, and a script that checks all figures exist.',
    experiment: 'Run a null experiment: search many random strategies on random data and record the best in-sample vs out-of-sample result; also test a real pipeline with a shuffled-label control.',
    synthesis: 'Write the Phase 3 milestone and the draft outline of the research report; include an overfitting audit of your own earlier results and state honestly what survives.',
    resources: [
      ['Paper — Bailey, Borwein, López de Prado & Zhu (2014), Notices of the AMS (PDF)', 'https://www.ams.org/notices/201405/rnoti-p458.pdf'],
      ['Paper — Harvey, Liu & Zhu, "…and the Cross-Section of Expected Returns" (RFS, 2016)', 'https://doi.org/10.1093/rfs/hhv059'],
      ['Paper — DeMiguel, Garlappi & Uppal (2009), out-of-sample comparison', 'https://doi.org/10.1093/rfs/hhm075'],
    ],
  },
  {
    wk: 15,
    title: 'Research report, reproducibility package and peer review',
    project: 'Q4 — Reproducible Backtest Evaluation and Paper Draft',
    question: 'Can an independent reader reproduce your quantitative results from the repository alone, and what claims does the evidence support?',
    focus: ['6.100', '6.001'],
    connect: 'Uses 6.001 Week 14–15 interpretation and universal machines (precise specifications) and 6.100 Week 15 other languages; integrates all quantitative coursework from the semester.',
    prereq: 'All Q1–Q4 artifacts; experiment records; limitations notes; knowledge of which results were negative or inconclusive.',
    read: 'Re-read the limitations sections of Markowitz (1952), Ledoit & Wolf (2004), Boyle (1977) and Bailey et al. (2014); read a recent arXiv q-fin paper of your choice and note its reproducibility section.',
    derive: 'Write the methods section of your report: define each estimator, its assumptions, and the exact experiment protocol; derive any remaining bound you cite.',
    implement: 'Finish the reproducibility package: README, environment file, one-command run, data provenance notes and a clean-clone test in a fresh folder.',
    experiment: 'Run the full pipeline from the README on a clean copy; record runtime, outputs, and any step that fails or depends on hidden state; fix and rerun.',
    synthesis: 'Complete a 6–10 page technical report on project Q4 (or the Q2–Q4 results) with abstract, related work, method, results, limitations and references, and get one peer review from a classmate or mentor; log every review comment and response.',
    resources: [
      ['Paper — Bailey et al. (2014), overfitting and out-of-sample performance', 'https://www.ams.org/notices/201405/rnoti-p458.pdf'],
      ['Paper — Harvey, Liu & Zhu (2016), multiple testing', 'https://doi.org/10.1093/rfs/hhv059'],
      ['Textbook — Higham, Accuracy and Stability of Numerical Algorithms (reference)', 'https://doi.org/10.1137/1.9780898718027'],
    ],
  },
];

// ---------------------------------------------------------------------------
// Week data: security research (15 weeks)
// ---------------------------------------------------------------------------
const PICO = 'https://play.picoctf.org/practice';
const PWNC = 'https://pwn.college';

export const SECURITY_WEEKS = [
  {
    wk: 1,
    title: 'Bits, integers and C data types: the representation layer of memory safety',
    project: 'S1 — Data Representation, Pointers and Memory Safety in C',
    question: 'How do integer width, signedness and type conversions in C create silent value changes that later become memory-safety bugs?',
    focus: ['6.1903', '6.100', 'ENGR 40M'],
    connect: 'Directly follows 6.1903 Week 1 (unsigned binary, binary operations, C basics); uses 6.100 Week 1 Python variables as a contrast; links to ENGR 40M binary numbers and codes for bit-level representation.',
    prereq: '6.1903 Week 1 unsigned binary and C basics; 6.100 variables; arithmetic in base 2.',
    read: 'Read CS:APP, Computer Systems: A Programmer\'s Perspective, Chapter 2 sections on integer representations, two\'s complement and conversions (and the C standard rules on usual arithmetic conversions).',
    derive: 'Write the 8-bit and 16-bit ranges of signed and unsigned integers; convert a negative number to two\'s complement by hand and show the overflow wrap-around in unsigned arithmetic.',
    implement: 'Build a local C lab lab_types.c: print sizeof for integer types, compare signed/unsigned comparisons, and produce one unintended wrap-around; compile with -Wall -Wextra -Wconversion -fsanitize=undefined and record every warning.',
    experiment: 'Run lab_types.c on several inputs, including boundary values and negative values converted to unsigned; record outputs, sanitizer findings, and the exact source line of each issue; state the bug class.',
    synthesis: 'Write a 1-page note "Why unsigned wraparound is a security bug class" with reproducer and compiler flags; create research/security/S1/README.md and the project artefact index.',
    resources: [
      ['Textbook — Bryant & O\'Hallaron, Computer Systems: A Programmer\'s Perspective (CS:APP), Chapter 2', 'https://csapp.cs.cmu.edu/'],
      ['Lab — pwn.college Program Security dojo (start modules)', PWNC + '/program-security'],
      ['Course — 6.1903 official class page', 'https://css.csail.mit.edu/6.1903/'],
    ],
  },
  {
    wk: 2,
    title: 'Floating point, pointers and the layout of process memory',
    project: 'S1 — Data Representation, Pointers and Memory Safety in C',
    question: 'How do pointers, arrays and floating-point encodings interact in memory, and where can an invalid pointer access become an exploitable bug?',
    focus: ['6.1903', 'CS106B', '6.100'],
    connect: 'Follows 6.1903 Week 2 (negative numbers, floating point, ASCII, signed operations, C pointers); uses CS106B Week 1–2 C++ basics; reinforces 6.100 variable model with memory addresses.',
    prereq: 'Week 1 integer representation; C basics from 6.1903; ability to compile and run a C file locally.',
    read: 'Read CS:APP Chapter 2 on IEEE 754 floating point and Chapter 3 sections on pointers, arrays and stack frames.',
    derive: 'Draw the memory layout for a C struct and an array; compute addresses by hand for int a[4] and a pointer p = a + 2; explain pointer arithmetic and undefined behaviour on out-of-bounds access.',
    implement: 'Build a local lab lab_ptrs.c with one safe pointer traversal, one out-of-bounds read and one use-after-scope-style example; compile with -fsanitize=address,undefined and keep a clean (fixed) variant.',
    experiment: 'CTF: picoCTF 2022 "buffer overflow 0" (introductory, 100 pts) on the Binary Exploitation category. Concepts: stack buffer overflow, bounds checking. Learning objective: cause the intended signal path through an unchecked input. Technical deliverable: solved challenge evidence plus a 1-page root-cause and minimal-fix analysis (do not stop at the flag).',
    synthesis: 'Write the Week 2 milestone: memory layout diagram, sanitizer evidence and the CTF analysis; update the S1 README with the exact challenge name, platform, link and outcome.',
    resources: [
      ['Textbook — CS:APP, Chapters 2–3 (floating point, pointers, stack frames)', 'https://csapp.cs.cmu.edu/'],
      ['Lab — pwn.college Memory Errors (archived dojo)', PWNC + '/archive/memory-errors'],
      ['Paper — Aleph One, "Smashing the Stack for Fun and Profit" (Phrack 49, 1996) — read for context', 'https://phrack.org/issues/49/14'],
    ],
    ctf: { platform: 'picoCTF', name: 'buffer overflow 0', event: 'picoCTF 2022', level: 'introductory, 100 pts', link: PICO + '?category=6', concepts: 'stack buffer overflow, bounds checking, crash behaviour', objective: 'overflow an unchecked stack buffer to reach the intended flag path and explain why the input is accepted' },
  },
  {
    wk: 3,
    title: 'C strings, input handling and the bounds-checking problem',
    project: 'S1 — Data Representation, Pointers and Memory Safety in C',
    question: 'Why are C string functions a recurring source of memory corruption, and what does a minimal safe alternative look like?',
    focus: ['6.1903', 'CS106B', '6.100'],
    connect: 'Prepares for 6.1903 C string functions and structs and uses CS106B Week 2–3 C++ string/vector handling; relies on Week 2 pointers.',
    prereq: 'Pointers and arrays from Week 2; C compile/run workflow; basic ASCII and null-terminated strings.',
    read: 'Read the C string functions section in CS:APP Chapter 3 and the CERT C rules on bounds checking (or the relevant cppreference pages for strcpy, strncpy, sprintf and snprintf).',
    derive: 'Trace by hand how strcpy(dst, src) overwrites memory when strlen(src) >= sizeof(dst); write the exact byte offsets of the write relative to the destination buffer.',
    implement: 'Build a local lab lab_strings.c with a vulnerable fixed-size buffer and input function; then write a bounded replacement using fgets/snprintf and compare behaviour on inputs of length 4, 16 and 64.',
    experiment: 'CTF: picoCTF 2022 "buffer overflow 1" (ret2win, 200 pts). Concepts: input overflow, saved return address, control of execution. Learning objective: measure the offset to the saved return address with a cyclic pattern and redirect control to the existing flag function. Technical deliverable: solved challenge evidence and a write-up with the memory diagram and the one-line fix.',
    synthesis: 'Write a short technical note on why strncpy is still not a safe string API; add the safe/unsafe pair and the CTF write-up to S1.',
    resources: [
      ['Reference — cppreference: strcpy, strncpy, snprintf, fgets', 'https://en.cppreference.com/w/c/string/byte'],
      ['Lab — pwn.college Memory Errors dojo', PWNC + '/archive/memory-errors'],
      ['Course — 6.1903 official class page', 'https://css.csail.mit.edu/6.1903/'],
    ],
    ctf: { platform: 'picoCTF', name: 'buffer overflow 1', event: 'picoCTF 2022', level: 'intermediate, 200 pts', link: PICO + '?category=6', concepts: 'input overflow, saved return address, ret2win', objective: 'find the exact offset with a cyclic pattern and control the return address to call the existing flag function' },
  },
  {
    wk: 4,
    title: 'Stack frames, calling conventions and the mechanics of buffer overflow',
    project: 'S1 — Data Representation, Pointers and Memory Safety in C',
    question: 'How does the stack layout on x86-64 make a buffer overflow turn into control-flow hijack, and which mitigations interrupt it?',
    focus: ['6.1903', 'CS106B'],
    connect: 'Uses CS106B Week 4–5 stack/queue and memory topics and prepares for 6.1903 Week 7–8 RISC-V stack and procedures; applies CS:APP Chapter 3.',
    prereq: 'Pointers, arrays and C strings from Weeks 2–3; basic idea of a function call and return.',
    read: 'Read Aleph One (1996), "Smashing the Stack for Fun and Profit" (Phrack 49), focusing on stack layout and overwriting the return address, and CS:APP Chapter 3 (procedure calls).',
    derive: 'Draw the stack frame for a toy function with a 16-byte buffer and a saved return address; compute the overflow length needed to reach it and mark each byte on the diagram.',
    implement: 'Create a local VM or container and build lab_overflow.c with a bounded 32-byte input into a 16-byte stack buffer; compile twice (with and without -fno-stack-protector -z execstack) and record checksec output for both.',
    experiment: 'CTF: picoCTF 2022 "buffer overflow 2" (ret2win with arguments). Concepts: stack overflow, function arguments, calling convention. Learning objective: place both the return target and the required argument values in the overflow payload. Technical deliverable: solved challenge evidence, payload notes, and a diagram of the fake call frame.',
    synthesis: 'Write the Phase 1 milestone for S1: a 2–3 page document covering representation, pointers, strings and stack overflow mechanics with a reproducible local lab and one CTF analysis; list what is not yet tested.',
    resources: [
      ['Paper — Aleph One, "Smashing the Stack for Fun and Profit" (Phrack 49, 1996)', 'https://phrack.org/issues/49/14'],
      ['Textbook — CS:APP, Chapter 3 (stack frames and procedure calls)', 'https://csapp.cs.cmu.edu/'],
      ['Lab — pwn.college Program Security dojo', PWNC + '/program-security'],
    ],
    ctf: { platform: 'picoCTF', name: 'buffer overflow 2', event: 'picoCTF 2022', level: 'intermediate, ret2win with arguments', link: PICO + '?category=6', concepts: 'stack overflow, saved return address, calling convention, fake call frame', objective: 'redirect control to the flag function and supply its required arguments through the overflow payload' },
  },
  {
    wk: 5,
    title: 'Format string vulnerabilities and the risk of attacker-controlled formats',
    project: 'S2 — Assembly, Stack Exploitation and Defences',
    question: 'Why is passing user input as a printf format string dangerous, and how does the vulnerability evolve from crash to memory disclosure to arbitrary write?',
    focus: ['6.1903'],
    connect: 'Directly follows 6.1903 C string functions and structs; uses Week 2–3 C memory knowledge and printf call mechanics.',
    prereq: 'C strings from Week 3; stack arguments and calling convention from Week 4; ability to read simple disassembly with objdump.',
    read: 'Read scut (Team TESO, 2001), "Exploiting Format String Vulnerabilities" (sections 2–4) and the OWASP format string attack page.',
    derive: 'Trace printf(buf) with buf = "%p %p %x" by hand: show which argument slots are read from registers/stack and how "%n" writes to an address taken from the stack.',
    implement: 'Build local lab_format.c with and without a `printf("%s", buf)` fix; lock down the environment to your own machine or a container and record compiler flags and platform version.',
    experiment: 'CTF: picoCTF 2024 "format string 0" (challenge 433, Easy, 50 pts) and "format string 1" (challenge 434, Easy, 100 pts). Concepts: format specifiers, stack memory disclosure, crash path. Learning objective: leak stack values and use them to reach the intended branch without guessing. Technical deliverable: solved challenge evidence and a write-up showing the input, leaked values and why the fix (a constant format string) blocks it.',
    synthesis: 'Write a memo comparing format string attacks to buffer overflows (trigger, primitive, fix); add lab_format, disassembly and CTF notes to S2.',
    resources: [
      ['Paper — scut / Team TESO, "Exploiting Format String Vulnerabilities" (2001, PDF)', 'https://cs155.stanford.edu/papers/formatstring-1.2.pdf'],
      ['Reference — OWASP: Format string attack', 'https://owasp.org/www-community/attacks/Format_string_attack'],
      ['CTF — picoCTF format string 0 (challenge 433)', PICO + '/challenge/433'],
    ],
    ctf: { platform: 'picoCTF', name: 'format string 0 and format string 1', event: 'picoCTF 2024', level: 'Easy, 50 and 100 pts', link: PICO + '/challenge/433', concepts: 'format specifiers, stack memory disclosure, input validation', objective: 'use format specifiers to disclose stack values and reach the intended program path, then explain the constant-format-string fix' },
  },
  {
    wk: 6,
    title: 'Reading assembly and reverse engineering compiled binaries',
    project: 'S2 — Assembly, Stack Exploitation and Defences',
    question: 'How do we recover a program\'s data flow and security checks from machine code when the source is unavailable?',
    focus: ['6.1903', 'ENGR 40M', 'CS106B'],
    connect: 'Matches 6.1903 Week 7 RISC-V Assembly I (basics) and ENGR 40M Week 6 binary numbers and CMOS circuits; uses CS106B Week 6 pointers and dynamic memory.',
    prereq: 'C pointers and stack layout from Weeks 2–4; binary number representation; ability to run objdump/readelf and a disassembler locally.',
    read: 'Read the reverse-engineering introduction in CS:APP Chapter 3 (x86-64 basics) or the RISC-V ISA reference sheets linked from 6.1903; skim the pwn.college Reverse Engineering slides.',
    derive: 'Compile a 10-line C function to assembly with gcc -S and with Compiler Explorer (RISC-V and x86-64); annotate each instruction by hand and match it to the C lines.',
    implement: 'Build a local lab_reverse: write a small C program with one hidden comparison, compile it, and record strings, symbols, objdump output and GDB breakpoints; write the reconstructed pseudo-code in the README.',
    experiment: 'Lab: pwn.college Reverse Engineering module (Program Security dojo). Solve the early challenges in the provided educational environment and log the tool commands and reasoning for each; do not target any system you do not own.',
    synthesis: 'Write a 1-page note on how compiler optimisation and stripping change reverse-engineering difficulty, with your annotated assembly; add to S2.',
    resources: [
      ['Lab — pwn.college Reverse Engineering module', PWNC + '/program-security/reverse-engineering'],
      ['Tool — Compiler Explorer (godbolt.org)', 'https://godbolt.org/'],
      ['Textbook — CS:APP, Chapter 3 (machine-level representation of programs)', 'https://csapp.cs.cmu.edu/'],
    ],
    lab: { platform: 'pwn.college', name: 'Reverse Engineering (Program Security dojo)', link: PWNC + '/program-security/reverse-engineering', concepts: 'disassembly, control flow recovery, static vs dynamic analysis' },
  },
  {
    wk: 7,
    title: 'Stack canaries, ASLR and return-oriented programming',
    project: 'S2 — Assembly, Stack Exploitation and Defences',
    question: 'How do canaries and address randomisation change exploitation, and how does return-oriented programming bypass non-executable memory?',
    focus: ['6.1903', 'CS106B'],
    connect: 'Follows 6.1903 Week 8 RISC-V Assembly II (stack and procedures) and CS106B Week 7–8 pointers and dynamic memory; uses Week 6 assembly reading.',
    prereq: 'Assembly reading and stack frames from Weeks 4 and 6; ability to compile with hardening flags and inspect with checksec/readelf.',
    read: 'Read Shacham (2007), "The Geometry of Innocent Flesh on the Bone: Return-into-libc without Function Calls (on the x86)" (ACM CCS), and Cowan et al. (1998), "StackGuard" (USENIX Security).',
    derive: 'Explain by hand how a stack canary is placed and checked on function return; then trace a short ROP chain as a sequence of gadgets ending in ret and state why NX alone is insufficient.',
    implement: 'On a local VM, build a toy binary with canary + NX + PIE and another with protections disabled; write a script that finds the canary byte-by-byte on the weakened binary only; document the flags.',
    experiment: 'CTF: picoCTF 2025 "PIE TIME" (Easy, 75 pts) on the Binary Exploitation category. Concepts: PIE, address leaks, control-flow redirection. Learning objective: use an address leak to compute a code address under PIE. Technical deliverable: solved challenge evidence and a note explaining what PIE does and does not protect. Also start pwn.college Return Oriented Programming challenges locally.',
    synthesis: 'Write the Week 7 milestone: canary/ASLR/ROP notes, gadget-chain diagram and CTF analysis; add to S2 with the local lab.',
    resources: [
      ['Paper — Shacham, "The Geometry of Innocent Flesh on the Bone" (ACM CCS, 2007)', 'https://doi.org/10.1145/1315245.1315313'],
      ['Paper — Cowan et al., "StackGuard: Automatic Adaptive Detection and Prevention of Buffer-Overflow Attacks" (USENIX Security, 1998)', 'https://www.usenix.org/legacy/publications/library/proceedings/sec98/full_papers/cowan/cowan.pdf'],
      ['Lab — pwn.college Return Oriented Programming module', PWNC + '/program-security/return-oriented-programming'],
    ],
    ctf: { platform: 'picoCTF', name: 'PIE TIME', event: 'picoCTF 2025', level: 'Easy, 75 pts', link: PICO + '?category=6', concepts: 'PIE, address leaks, control-flow redirection', objective: 'use an address leak to compute a target address and redirect control under PIE' },
  },
  {
    wk: 8,
    title: 'Evaluating memory-safety mitigations: overhead, coverage and limits',
    project: 'S2 — Assembly, Stack Exploitation and Defences',
    question: 'What do stack canaries, FORTIFY_SOURCE, ASLR and control-flow integrity actually prevent, and what is their measured cost?',
    focus: ['6.1903', '6.001', '6.100'],
    connect: 'Uses 6.001 Week 4 orders of growth and 6.100 Week 5 validation; connects to 6.1903 Week 8 stack/procedures and CS:APP Chapter 3.',
    prereq: 'Weeks 1–7; ability to build C programs with hardening flags and time them; basic statistics from 6.100 Week 5.',
    read: 'Read Szekeres, Payer, Wei & Song (2013), "SoK: Eternal War in Memory" (IEEE S&P), sections on attacks, defences and evaluation; skim Abadi et al. (2005), "Control-Flow Integrity" (ACM CCS).',
    derive: 'Make a table mapping each mitigation (canary, ASLR, NX, FORTIFY, CFI) to the attack step it blocks and the attack step it does not block; justify each entry from the readings.',
    implement: 'Select a small C benchmark (sorting, string processing or a tiny JSON parser) and compile it with: baseline, -fstack-protector-strong, -D_FORTIFY_SOURCE=2, and both; keep the build script and record compiler versions.',
    experiment: 'Time each build over at least 5 repetitions on the same machine; record mean/median runtime and binary size; also record whether each of your Week 4–7 reproducers is stopped by each flag.',
    synthesis: 'Write the Phase 2 milestone for S2: a mitigation evaluation table with measured overhead and protection coverage, plus a limitation note on small benchmarks and measurement noise.',
    resources: [
      ['Paper — Szekeres, Payer, Wei & Song, "SoK: Eternal War in Memory" (IEEE S&P, 2013)', 'https://doi.org/10.1109/SP.2013.10'],
      ['Paper — Abadi et al., "Control-Flow Integrity" (ACM CCS, 2005)', 'https://doi.org/10.1145/1102120.1102165'],
      ['Reference — GCC warning and sanitizer options', 'https://gcc.gnu.org/onlinedocs/gcc/Instrumentation-Options.html'],
    ],
  },
  {
    wk: 9,
    title: 'Process isolation, permissions and sandboxing',
    project: 'S3 — System Isolation, Applied Cryptography and Timing Channels',
    question: 'How do operating-system isolation mechanisms restrict a process, and where do misconfigured sandboxes leak privilege?',
    focus: ['6.001', '6.1903', '6.100'],
    connect: 'Uses 6.001 Week 10 environment model and object-oriented programming to reason about encapsulated state; connects to 6.1903 C and the final section on memory management; uses 6.100 Week 7 graph search for permission/namespace reasoning.',
    prereq: 'Process and memory basics from Weeks 1–8; Linux command line; ability to create a local container or VM.',
    read: 'Read Saltzer & Schroeder (1975), "The Protection of Information in Computer Systems" (Proceedings of the IEEE), the design principles; and Thompson (1984), "Reflections on Trusting Trust" (CACM).',
    derive: 'Write the access-control matrix for a small multi-user system; mark the least-privilege principle and one example where a single permission bit changes the security property.',
    implement: 'On a local Linux VM, run a program under unprivileged user, file permissions, and a container sandbox; write a script that demonstrates one denied action and one misconfiguration that permits it (use only your own files and environment).',
    experiment: 'Lab: pwn.college Sandboxing module (System Security dojo) and the Program Interaction archive module. Record commands, failures and the reason each sandbox enforces or fails to enforce isolation; write a 5-line threat model for each escape path.',
    synthesis: 'Write a technical note "Isolation is a policy plus a mechanism" with your access matrix and lab evidence; add to S3 and link to the future crypto weeks.',
    resources: [
      ['Paper — Saltzer & Schroeder, "The Protection of Information in Computer Systems" (Proc. IEEE, 1975)', 'https://doi.org/10.1109/PROC.1975.9792'],
      ['Paper — Thompson, "Reflections on Trusting Trust" (CACM, 1984)', 'https://doi.org/10.1145/358198.358210'],
      ['Lab — pwn.college Sandboxing module', PWNC + '/system-security/sandboxing'],
    ],
    lab: { platform: 'pwn.college', name: 'Sandboxing (System Security dojo) and Program Interaction', link: PWNC + '/system-security/sandboxing', concepts: 'process isolation, permissions, chroot/seccomp, sandbox escape' },
  },
  {
    wk: 10,
    title: 'Heap memory management and allocator misuse',
    project: 'S3 — System Isolation, Applied Cryptography and Timing Channels',
    question: 'How do malloc/free metadata and heap layout create exploitation primitives, and why are heap bugs less mechanical than stack overflows?',
    focus: ['6.1903', 'CS106B', '6.100'],
    connect: 'Directly matches 6.1903 Week 10 Memory Management and CS106B dynamic memory/pointer topics; uses 6.100 Week 11–12 classes and inheritance for allocator data structures.',
    prereq: 'Pointers, structs and stack frames from S1–S2; C dynamic allocation (malloc/free); ability to run a local VM or container.',
    read: 'Read CS:APP Chapter 9 sections on dynamic memory allocation and "Once upon a free()" (Phrack 57, 2001) for the historical view of allocator bugs; read the pwn.college Dynamic Allocator Misuse module description.',
    derive: 'Draw the chunk layout for a sequence of malloc(16), malloc(32), free, malloc(16) on a toy allocator; mark where a write past the first chunk can corrupt the next chunk header or pointer.',
    implement: 'Write a local C lab lab_heap.c with a bounded 16-byte allocation and a safe copy; add a vulnerable variant and compile with -fsanitize=address; write a pure-Python toy free-list allocator to make the mechanism concrete.',
    experiment: 'CTF: picoCTF 2024 "heap 0" (challenge 438, Easy, 50 pts). Concepts: heap layout, adjacent allocation overflow, memory corruption. Learning objective: overflow into the adjacent heap object to change its contents and reach the flag. Technical deliverable: solved challenge evidence plus a diagram of the heap chunks and a note on the minimal safe fix.',
    synthesis: 'Write the Week 10 heap exploitation and defence note; add lab_heap, the toy allocator and CTF analysis to S3.',
    resources: [
      ['Textbook — CS:APP, Chapter 9 (virtual memory and dynamic allocation)', 'https://csapp.cs.cmu.edu/'],
      ['Article — "Once upon a free()" (Phrack 57, 2001)', 'https://phrack.org/issues/57/9'],
      ['Lab — pwn.college Dynamic Allocator Misuse module', PWNC + '/program-security/dynamic-allocator-misuse'],
    ],
    ctf: { platform: 'picoCTF', name: 'heap 0', event: 'picoCTF 2024', level: 'Easy, 50 pts', link: PICO + '/challenge/438', concepts: 'heap layout, adjacent allocation overflow, memory corruption', objective: 'overflow a heap buffer into the adjacent object to change its value and reach the flag' },
  },
  {
    wk: 11,
    title: 'Hash functions, encoding and symmetric block ciphers',
    project: 'S3 — System Isolation, Applied Cryptography and Timing Channels',
    question: 'What security properties do hash functions and CBC-mode encryption promise, and how do encoding errors or padding oracles break them?',
    focus: ['6.100', '6.1903'],
    connect: 'Uses 6.100 Week 11 classes and exceptions to implement clean crypto APIs and reject bad inputs; connects to 6.1903 Week 1 binary operations (XOR, nibbles) and string handling.',
    prereq: 'Bitwise operations and byte representation (6.1903 Week 1); Python bytes and functions (6.100); basic probability for guessing bounds.',
    read: 'Read NIST FIPS 180-4 (SHA-2) overview, Vaudenay (2002), "Security Flaws Induced by CBC Padding" (EUROCRYPT), and Wang, Yin & Yu (2005), "Finding Collisions in the Full SHA-1" (CRYPTO).',
    derive: 'Trace one SHA-256 compression round or one CBC encryption/decryption step for a 1-block toy example by hand; write the padding rule for PKCS#7 by hand.',
    implement: 'Implement a toy XOR/CBC block cipher in Python on small bytes and a padded-message validator with a deliberately leaky error message (local only); keep the fixed version that returns one generic error.',
    experiment: 'CTF: picoCTF 2024 "interencdec" (challenge 418, Easy, 50 pts) and picoCTF 2025 "hashcrack" (challenge 475, Easy, 100 pts); then solve Cryptopals Set 1 (hex/base64, fixed XOR, single-byte XOR). Concepts: encoding, XOR, weak hashing. Learning objective: recognise encoding layers and distinguish encoding from encryption/hashing. Technical deliverable: solved challenge evidence and a table separating encoding, hashing and encryption with one example each.',
    synthesis: 'Write a note on why hash functions are not encryption and why unauthenticated CBC fails; add code, Cryptopals solutions and CTF analysis to S3/crypto.',
    resources: [
      ['Standard — NIST FIPS 180-4 (Secure Hash Standard, PDF)', 'https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.180-4.pdf'],
      ['Paper — Vaudenay (2002), "Security Flaws Induced by CBC Padding" (EUROCRYPT)', 'https://doi.org/10.1007/3-540-46035-7_35'],
      ['Lab — Cryptopals Set 1', 'https://cryptopals.com/sets/1'],
    ],
    ctf: { platform: 'picoCTF', name: 'interencdec and hashcrack', event: 'picoCTF 2024 / 2025', level: 'Easy, 50 and 100 pts', link: PICO + '/challenge/418', concepts: 'encodings, XOR, MD5/SHA family, password hashing, padding', objective: 'decode layered encodings, identify hash algorithms, and explain why fast hashes are weak for passwords' },
  },
  {
    wk: 12,
    title: 'Public-key cryptography: RSA from number theory to implementation pitfalls',
    project: 'S3 — System Isolation, Applied Cryptography and Timing Channels',
    question: 'How do RSA and Diffie–Hellman work, and which implementation mistakes break them in practice?',
    focus: ['6.100', 'Math 1A/1B', '6.1903'],
    connect: 'Uses 6.100 Week 12 inheritance and modular arithmetic in Python integers; connects to Math 1A/1B exponential/logarithm manipulation and 6.1903 binary arithmetic (modular exponentiation).',
    prereq: 'Modular arithmetic and large integers in Python; the idea of public/private keys; Week 11 hashing context for signatures and padding.',
    read: 'Read Diffie & Hellman (1976), "New Directions in Cryptography" (IEEE Trans. Info. Theory), Rivest, Shamir & Adleman (1978), "A Method for Obtaining Digital Signatures and Public-Key Cryptosystems" (CACM), and the introduction of Bleichenbacher (1998).',
    derive: 'Derive RSA encryption/decryption from Euler\'s theorem for a tiny example (p=3, q=11); show why e=3 with a small message (m^e < n) leaks the plaintext by taking an integer cube root.',
    implement: 'Implement toy RSA key generation (small primes), encrypt/decrypt and a small-exponent attack in Python using only integers; keep a second version that enforces a real padding scheme or use a standard library for comparison; state clearly the toy is not secure.',
    experiment: 'CTF: picoCTF 2021 "Mini RSA" (challenge 188, Easy, 70 pts) and picoCTF 2025 "EVEN RSA CAN BE BROKEN???" (challenge 470, Easy, 200 pts). Concepts: small e, poor prime generation, RSA parameter attacks. Learning objective: recover plaintexts from broken RSA parameters. Technical deliverable: solved challenge evidence and a write-up naming the broken assumption and the correct fix (RFC 8017 OAEP).',
    synthesis: 'Write the Week 12 milestone: RSA derivation, toy implementation, attack demo and mitigations; add to S3 and prepare the crypto threat-model summary.',
    resources: [
      ['Paper — Diffie & Hellman, "New Directions in Cryptography" (IEEE Trans. Info. Theory, 1976)', 'https://doi.org/10.1109/TIT.1976.1055638'],
      ['Paper — Rivest, Shamir & Adleman, "A Method for Obtaining Digital Signatures and Public-Key Cryptosystems" (CACM, 1978)', 'https://doi.org/10.1145/359340.359342'],
      ['Standard — RFC 8017 PKCS #1 v2.2 (RSA)', 'https://www.rfc-editor.org/rfc/rfc8017'],
    ],
    ctf: { platform: 'picoCTF', name: 'Mini RSA and EVEN RSA CAN BE BROKEN???', event: 'picoCTF 2021 / 2025', level: 'Easy, 70 and 200 pts', link: PICO + '/challenge/470', concepts: 'small exponent, even modulus, RSA padding', objective: 'decrypt weak RSA ciphertexts and explain why padding and prime generation matter' },
  },
  {
    wk: 13,
    title: 'Timing side channels and constant-time reasoning',
    project: 'S3 — System Isolation, Applied Cryptography and Timing Channels',
    question: 'Can a program\'s running time leak secret data, and how do we measure a timing signal above noise?',
    focus: ['6.1903', 'ENGR 40M', '3.091'],
    connect: 'Connects to 6.1903 computer architecture and memory, ENGR 40M Week 13 instrumentation amplifiers and noise (measurement and SNR), and 3.091 Week 6 semiconductors (device physics behind timing); uses 6.100 Week 5 validation for timing experiments.',
    prereq: 'Week 12 RSA modular exponentiation; basic statistics (mean/median/variance); Python timing and plotting; understanding of memory hierarchy from CS:APP.',
    read: 'Read Kocher (1996), "Timing Attacks on Implementations of Diffie-Hellman, RSA, DSS, and Other Systems" (CRYPTO), sections 1–4.',
    derive: 'Explain by hand why square-and-multiply modular exponentiation takes different time for secret exponent bits 0 and 1, and write the correlation between timing and key bit.',
    implement: 'Implement a toy square-and-multiply modular exponentiation in Python (or C) with a data-dependent branch; write a constant-time variant using a fixed operation sequence; verify equal operation counts by instrumentation.',
    experiment: 'Collect 10,000+ timing samples per key-bit category on your own machine for a fixed base/modulus; compute medians, quartiles and a simple correlation with the secret bit; report noise and repeat on both variants. State explicitly that this is a local measured signal, not an attack on any real system.',
    synthesis: 'Write a technical note on timing side channels: threat model, measurement method, result and why constant-time coding reduces the channel; add to S3 and note limitations (noise, scheduling, virtualisation).',
    resources: [
      ['Paper — Kocher, "Timing Attacks on Implementations of Diffie-Hellman, RSA, DSS, and Other Systems" (CRYPTO, 1996)', 'https://doi.org/10.1007/3-540-68697-5_9'],
      ['Textbook — CS:APP, Chapter 6 (memory hierarchy) and Chapter 5 (performance)', 'https://csapp.cs.cmu.edu/'],
      ['Lab — pwn.college Program Exploitation module (authorized local challenges)', PWNC + '/program-security/program-exploitation'],
    ],
    lab: { platform: 'pwn.college', name: 'Program Exploitation (Program Security dojo)', link: PWNC + '/program-security/program-exploitation', concepts: 'exploit primitives, controlled environment, mitigation bypass' },
  },
  {
    wk: 14,
    title: 'Microarchitectural attacks: cache timing, Meltdown and Spectre',
    project: 'S4 — Reproducible Security Evaluation, Microarchitecture and Paper Draft',
    question: 'How do speculative execution and shared caches leak data across isolation boundaries, and what do published evaluations show about mitigations?',
    focus: ['6.100', '6.1903', 'ENGR 40M'],
    connect: 'Directly uses 6.100 Week 14 computer architecture and 6.1903 assembly/memory topics; connects to ENGR 40M capacitors/inductors and circuits (hardware timing); builds on Week 13 timing measurement.',
    prereq: 'Memory hierarchy and cache basics; assembly reading; Week 13 timing experiments; ability to run controlled measurements on a local machine.',
    read: 'Read Kocher et al. (2019), "Spectre Attacks: Exploiting Speculative Execution" (IEEE S&P), Lipp et al. (2018), "Meltdown" (USENIX Security), and Gruss et al. (2016), "Flush+Reload: A High Resolution, Low Noise, L3 Cache Side-Channel Attack" (USENIX Security).',
    derive: 'Draw the pipeline and cache state for a Spectre-style bounds-check bypass by hand; explain which microarchitectural state is shared and which architectural state is not, and state the threat model of each paper.',
    implement: 'Build a local, self-contained cache-timing microbenchmark in C (array access latency over varying working-set sizes, 1 KB to 64 MB) on your own machine only; record compiler flags, CPU model and mitigations reported by the OS.',
    experiment: 'Measure access latency across working-set sizes; locate cache boundaries; then design a minimal Flush+Reload-style measurement on your own binary and report signal-to-noise. Compare the qualitative result with Gruss et al.; do not attempt to read another process\'s memory.',
    synthesis: 'Write the Week 14 milestone: threat models, your microbenchmark results, a mitigation summary (KPTI, microcode, cache partitioning) and limitations of measurements on one machine.',
    resources: [
      ['Paper — Kocher et al., "Spectre Attacks: Exploiting Speculative Execution" (IEEE S&P, 2019)', 'https://doi.org/10.1109/SP.2019.00002'],
      ['Paper — Lipp et al., "Meltdown: Reading Kernel Memory from User Space" (USENIX Security, 2018)', 'https://www.usenix.org/conference/usenixsecurity18/presentation/lipp'],
      ['Paper — Gruss et al., "Flush+Reload" (USENIX Security, 2016)', 'https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/gruss'],
    ],
  },
  {
    wk: 15,
    title: 'Security research report, reproducible artifact and responsible disclosure',
    project: 'S4 — Reproducible Security Evaluation, Microarchitecture and Paper Draft',
    question: 'What can you claim from your security experiments, what must stay local, and how should findings be documented and disclosed responsibly?',
    focus: ['6.001', '6.100', '6.1903'],
    connect: 'Uses 6.001 Week 15 universal machines and interpretation (precise specifications) and 6.100 Week 15 other languages; integrates all security coursework from 6.1903 and ENGR 40M.',
    prereq: 'All S1–S4 artifacts, labs and CTF write-ups; threat models; timing measurements from Weeks 13–14.',
    read: 'Re-read the limitations sections of Shacham (2007), Szekeres et al. (2013), Kocher (1996) and Gruss et al. (2016); read an overview of coordinated vulnerability disclosure (e.g. ISO/IEC 29147) and the picoCTF/pwn.college rules on authorized environments.',
    derive: 'Write the methods and threat-model section of your security report: scope, authorized environment, assumptions, what is out of scope, and what evidence would falsify each claim.',
    implement: 'Assemble the reproducibility package for the security track: one README, build script, lab directories, logs and expected outputs; run it on a clean copy and fix hidden dependencies.',
    experiment: 'Reproduce one key result end-to-end (for example the timing signal from Week 13 or the mitigation overhead from Week 8) from the README alone; record runtime and any variability; keep all work local and authorized.',
    synthesis: 'Complete a 6–10 page security research report (abstract, threat model, related work, method, results, limitations, defensive recommendations, references) and a disclosure/ethics checklist; request one peer review and record every comment and response.',
    resources: [
      ['Paper — Szekeres et al., "SoK: Eternal War in Memory" (IEEE S&P, 2013)', 'https://doi.org/10.1109/SP.2013.10'],
      ['Paper — Gruss et al., "Flush+Reload" (USENIX Security, 2016)', 'https://www.usenix.org/conference/usenixsecurity16/technical-sessions/presentation/gruss'],
      ['Platform — CTFtime (reputable CTF event listings for future practice)', 'https://ctftime.org/'],
    ],
  },
];

// ---------------------------------------------------------------------------
// Allocation and description builder
// ---------------------------------------------------------------------------
const QUANT_WEIGHTS = { '8.012': 2, 'Math 1A/1B': 1, '6.100': 1, '3.091': 1 };
const SECURITY_WEIGHTS = { '6.1903': 2, 'ENGR 40M': 2, CS106B: 1, '6.001': 1 };
const QUANT_KEYWORDS = /probab|variance|random|simulation|stochastic|optimis|optimiz|curve|confidence|statistic|continuous|exponential|logarithm|matrix|integral|limit/i;
const SECURITY_KEYWORDS = /binary|pointer|memory|string|struct|assembly|floating|negative|architecture|cmos|semiconductor|capacitor|inductor|noise|instrument|boolean|circuit|diode|transistor|risc-v|hash|permission|crystallography|polymers|glass/i;

function clip(text, max) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

/** Decide the daily split from the day's fixed courses and weekly topics. */
export function allocateResearch({ weekday, meetings, weekTopics }) {
  if (weekday === 'Sun') return { quant: 60, security: 60, reason: 'Weekly research review: quantitative and security portfolios.' };
  let q = 0;
  let s = 0;
  for (const m of meetings || []) {
    q += QUANT_WEIGHTS[m.code] || 0;
    s += SECURITY_WEIGHTS[m.code] || 0;
  }
  // The original fixed summary can carry a course code in a meeting without a matched code.
  const topicText = Object.values(weekTopics || {}).join(' ');
  const qHits = (topicText.match(new RegExp(QUANT_KEYWORDS.source, 'gi')) || []).length;
  const sHits = (topicText.match(new RegExp(SECURITY_KEYWORDS.source, 'gi')) || []).length;
  if (qHits >= 3) q += 1;
  if (sHits >= 3) s += 1;
  const diff = q - s;
  if (diff >= 4) return { quant: 120, security: 0, reason: `Quantitative day: mathematics/physics load and topics (score ${q} vs ${s}).` };
  if (diff <= -4) return { quant: 0, security: 120, reason: `Security day: systems/circuits load and topics (score ${q} vs ${s}).` };
  if (diff >= 2) return { quant: 90, security: 30, reason: `Quantitative-weighted split: mathematics/physics load (score ${q} vs ${s}).` };
  if (diff <= -2) return { quant: 30, security: 90, reason: `Security-weighted split: systems/circuits load (score ${q} vs ${s}).` };
  return { quant: 60, security: 60, reason: 'Balanced split: no strong single-discipline concentration today.' };
}

function connectionFor(week, weekTopics) {
  const parts = [];
  for (const code of week.focus || []) {
    const topic = weekTopics && weekTopics[code];
    if (topic) parts.push(`${code}: ${clip(topic, 120)}`);
  }
  const topicLine = parts.length ? ` Week topics in your courses: ${parts.join(' | ')}.` : '';
  return `${week.connect}${topicLine} Full readings are in content/classes/*.yaml.`;
}

function ctfLine(ctf) {
  if (!ctf) return null;
  return `CTF challenge: ${ctf.platform} — "${ctf.name}" (${ctf.event}; ${ctf.level}; link: ${ctf.link}). Concepts: ${ctf.concepts}. Learning objective: ${ctf.objective}. Technical deliverable: solved challenge evidence plus a 1-page technical analysis (root cause, why it works, the minimal fix and what the fix does not cover).`;
}

function labLine(lab) {
  if (!lab) return null;
  return `Lab resource: ${lab.platform} — "${lab.name}" (${lab.link}). Concepts: ${lab.concepts}. All work stays inside this educational environment or your own local VM; no external targets.`;
}

function buildSession({ discipline, week, stepIdx, allocation, connection }) {
  const info = week;
  const steps = STEPS[discipline];
  const step = steps[stepIdx];
  const fill = (text) =>
    text
      .replace('{read}', info.read)
      .replace('{derive}', info.derive)
      .replace('{implement}', info.implement)
      .replace('{experiment}', info.experiment)
      .replace('{synthesis}', info.synthesis);
  const activities = step.activities.map(fill);
  if (discipline === 'security') {
    const extra = stepIdx === 3 ? ctfLine(info.ctf) || labLine(info.lab) : null;
    if (extra) activities.unshift(extra);
    if (stepIdx === 2 && info.lab && !info.ctf) activities.push(labLine(info.lab));
  }
  const nextLabel =
    stepIdx < 5
      ? `${steps[stepIdx + 1].name} (next scheduled session)${stepIdx === 4 ? `; then milestone: ${clip(info.title, 70)}` : ''}`
      : `Next week: ${clip((discipline === 'quant' ? QUANT_WEEKS[week.wk] || QUANT_WEEKS[14] : SECURITY_WEEKS[week.wk] || SECURITY_WEEKS[14]).title, 90)}; then the Sunday review.`;
  const disciplineLabel = discipline === 'quant' ? 'Quantitative Research' : 'Security Research';
  const prefix = discipline === 'quant' ? 'Quant Research' : 'Security Research';
  const title = `${prefix} — ${info.title}: ${step.name}`;
  const objective = `${discipline === 'quant' ? 'Quantitative' : 'Security'} research (${allocation} min, ${info.project}) — ${step.objective(info)}`;
  const resources = [...info.resources];
  if (discipline === 'security' && info.ctf) resources.push([`CTF — ${info.ctf.platform} "${info.ctf.name}"`, info.ctf.link]);
  if (discipline === 'security' && info.lab) resources.push([`Lab — ${info.lab.platform} "${info.lab.name}"`, info.lab.link]);
  const lines = [
    `Objective: ${objective}`,
    `Research discipline: ${disciplineLabel}`,
    `Research topic: ${info.title} (step ${stepIdx + 1} of 6: ${step.name})`,
    `Project: ${info.project}`,
    `Connection to coursework: ${connection}`,
    `Prerequisites: ${info.prereq}`,
    `Research question: ${info.question}`,
    'Activities:',
    ...activities.map((a) => `- ${a}`),
    'Resources:',
    ...resources.map(([label, url]) => `- ${label}: ${url}`),
    `Deliverable: ${step.deliverable}`,
    `Completion criteria: ${step.criteria}`,
    `Continuation: ${nextLabel}`,
  ];
  if (discipline === 'security') {
    lines.push('Scope and ethics: Work only in local VMs/containers you control or on the named educational platform. Never test systems you do not own or have written permission to test.');
  } else {
    lines.push('Method note: Independent student research, not an official MIT/Stanford assignment. If you use market data, check the licence and note survivorship bias, transaction costs and overfitting.');
  }
  lines.push(`Allocation: ${allocation} min of the daily 120-minute research block.${stepIdx === 5 ? ' Saturday deep-work block.' : ''}`);
  return {
    title,
    description: lines.join('\n'),
    category: disciplineLabel,
    kind: discipline === 'quant' ? 'quant-research' : 'security-research',
    dur: allocation,
    research: { discipline, week: week.wk, step: step.name, project: info.project },
  };
}

function buildReviewSession({ wk, discipline, allocation, weekTopics }) {
  const isQuant = discipline === 'quant';
  const info = isQuant ? QUANT_WEEKS[wk - 1] : SECURITY_WEEKS[wk - 1];
  const nextInfo = isQuant ? QUANT_WEEKS[wk] || QUANT_WEEKS[14] : SECURITY_WEEKS[wk] || SECURITY_WEEKS[14];
  const disciplineLabel = isQuant ? 'Quantitative Research' : 'Security Research';
  const title = `Weekly Research Review — Week ${wk}: ${isQuant ? 'Quantitative' : 'Security'} Portfolio`;
  const focus = (isQuant
    ? ['Which mathematical concepts were investigated?', 'Which papers were studied and which derivations completed?', 'Which implementations and experiments were produced?', 'What remains unresolved?']
    : ['Which technical concepts were investigated?', 'Which papers were studied and which labs/CTF challenges completed?', 'Which tools, exploits analyses or measurements were developed?', 'What remains unresolved?']
  ).map((q) => `- ${q}`);
  const lines = [
    `Objective: Review the week's ${isQuant ? 'quantitative' : 'security'} research portfolio, verify deliverables, and set next week's research allocation.`,
    `Research discipline: ${disciplineLabel}`,
    `Research topic: Weekly research review — ${info.title}`,
    `Project: ${info.project}`,
    `Connection to coursework: ${connectionFor(info, weekTopics)}`,
    `Prerequisites: The week's six ${isQuant ? 'quantitative' : 'security'} research sessions and their artifacts.`,
    `Research question: What tangible ${isQuant ? 'mathematical, computational or empirical' : 'technical, lab or measurement'} output did this week produce, and what should change next week?`,
    'Activities:',
    ...focus,
    '- Check every scheduled research session in the calendar against an actual file, table, derivation or write-up; mark each as done, partial or missed with a reason.',
    '- Mark each session done only when its completion criteria are met; elapsed calendar time is not completion.',
    '- Update the research notebook: project status, hypotheses tested, results, limitations and open questions.',
    '- Write next week\'s research allocation: which project milestone, which readings, which lab or CTF, and what will count as done.',
    'Resources:',
    ' - This week\'s research sessions in the calendar, your research notebook (research/quant/ or research/security/), and the week\'s paper and lab links.',
    ...info.resources.map(([label, url]) => `- ${label}: ${url}`),
    'Deliverable: Weekly research review entry: session-by-session status with evidence, updated project log, unresolved questions, and a written next-week allocation.',
    'Completion criteria: Every session of the week is accounted for with a deliverable or a written reason; one next-week experiment or milestone is specified.',
    `Continuation: Next week continues ${nextInfo.project} — ${clip(nextInfo.title, 90)}.`,
  ];
  if (!isQuant) lines.push('Scope and ethics: review only local, authorized lab work and educational CTF attempts; flag anything that strayed outside authorized environments.');
  return {
    title,
    description: lines.join('\n'),
    category: disciplineLabel,
    kind: 'research-review',
    dur: allocation,
    research: { discipline, week: wk, step: 'Weekly review', project: info.project },
  };
}

/**
 * Build the 120 minutes of research sessions for one local day.
 * Returns an array of specs consumed by scripts/generate-study-plan.mjs.
 */
export function researchSpecsForDay({ week, weekday, meetings, weekTopics }) {
  const split = allocateResearch({ weekday, meetings, weekTopics });
  if (weekday === 'Sun') {
    return [
      buildReviewSession({ wk: week, discipline: 'quant', allocation: split.quant, weekTopics }),
      buildReviewSession({ wk: week, discipline: 'security', allocation: split.security, weekTopics }),
    ];
  }
  // Mon..Sat map to step 0..5.
  const stepIdx = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday);
  const out = [];
  const quantWeek = QUANT_WEEKS[week - 1];
  const securityWeek = SECURITY_WEEKS[week - 1];
  if (split.quant > 0) {
    out.push(buildSession({ discipline: 'quant', week: quantWeek, stepIdx, allocation: split.quant, connection: connectionFor(quantWeek, weekTopics) }));
  }
  if (split.security > 0) {
    out.push(buildSession({ discipline: 'security', week: securityWeek, stepIdx, allocation: split.security, connection: connectionFor(securityWeek, weekTopics) }));
  }
  return out;
}

export const RESEARCH_STEP_NAMES = { quant: STEPS.quant.map((s) => s.name), security: STEPS.security.map((s) => s.name) };
