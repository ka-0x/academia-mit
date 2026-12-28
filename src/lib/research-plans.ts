/**
 * Research-learning enhancement layer.
 *
 * Every weekly research question in the Early Spring 2027 programme gets a
 * structured learning plan: purpose, objectives, prerequisites, competencies,
 * connections, deliverables, an advanced project specification and an
 * assessment rubric. The source references come from the programme's own
 * bibliography (real papers, textbooks, standards and courses) and are carried
 * on each research record. Project ideas here are proposed learning exercises,
 * not claims of original research contributions.
 */

export interface ResearchProjectStage {
  name: string;
  requirements: string[];
}

import { extrasFor, type RealWorldProject, type LibraryResource } from './research-extras.ts';

export interface ResearchProjectSpec {
  title: string;
  researchConnection: string;
  objective: string;
  technicalRequirements: string[];
  expectedComplexity: string;
  requiredKnowledge: string[];
  deliverables: string[];
  successCriteria: string[];
  extensions: string[];
  stages: ResearchProjectStage[];
}


export interface ResearchRubricDimension {
  dimension: string;
  criteria: string;
  evidence: string;
  standard: string;
}

export interface ResearchPlan {
  week: number;
  discipline: 'quant' | 'security';
  title: string;
  question: string;
  motivation: string;
  objectives: string[];
  prerequisites: { essential: string[]; helpful: string[]; advanced: string[] };
  competencies: string[];
  connections: string[];
  references: { label: string; url: string }[];
  deliverables: string[];
  projects: ResearchProjectSpec[];
  realWorldProjects: RealWorldProject[];
  resourceLibrary: LibraryResource[];
  rubric: {
    dimensions: ResearchRubricDimension[];
    partialMastery: string;
    mastery: string;
    notYet: string;
    commonMistakes: string[];
    nextSteps: string;
  };
  sourceNote: string;
}

interface SeedProject {
  title: string;
  connection: string;
  objective: string;
  requirements: [string, string, string];
  complexity: string;
  knowledge: string[];
  deliverables: string[];
  success: string[];
  extensions: string[];
}

export interface PlanSeed {
  week: number;
  discipline: 'quant' | 'security';
  title: string;
  question: string;
  prereq: string;
  focus: string[];
  resources: [string, string][];
  projectPathway: string;
  motivation: string;
  objectives: string[];
  helpful?: string[];
  advanced?: string[];
  connections?: string[];
  commonMistakes?: string[];
  project: SeedProject;
  realWorldProjects?: RealWorldProject[];
  resourceLibrary?: LibraryResource[];
}

function splitList(value: string): string[] {
  return value
    .split(/;|\.\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Build the full structured plan from a compact, question-specific seed. */
export function buildResearchPlan(seed: PlanSeed, allSeeds: PlanSeed[], resources: { label: string; url: string }[] = []): ResearchPlan {
  const { title, discipline, week, question } = seed;
  const prev = allSeeds.find((s) => s.discipline === discipline && s.week === week - 1);
  const next = allSeeds.find((s) => s.discipline === discipline && s.week === week + 1);
  const p = seed.project;
  const essential = splitList(seed.prereq);
  const extras = extrasFor(seed.discipline, seed.week);
  const realWorldProjects = seed.realWorldProjects ?? extras.realWorldProjects;
  const resourceLibrary = seed.resourceLibrary ?? extras.resourceLibrary;

  const connections = [
    `Builds on ${seed.projectPathway}.`,
    ...(prev ? [`Previous question in this pathway: “${prev.title}”.`] : []),
    ...(next ? [`Next question in this pathway: “${next.title}”.`] : []),
    ...(seed.connections ?? []),
  ];

  const competencies = [
    `Explain and justify the core ideas behind “${title}” without relying on the source text.`,
    `Produce written evidence that answers: ${question}`,
    `Build and evaluate the project artifact “${p.title}”, and defend its assumptions and limits.`,
    `Compare the results with the established literature and state what remains uncertain.`,
  ];

  const project: ResearchProjectSpec = {
    title: p.title,
    researchConnection: p.connection,
    objective: p.objective,
    technicalRequirements: p.requirements,
    expectedComplexity: p.complexity,
    requiredKnowledge: p.knowledge,
    deliverables: p.deliverables,
    successCriteria: p.success,
    extensions: p.extensions,
    stages: [
      { name: 'Core implementation', requirements: [p.requirements[0], 'Write tests or checks against a known result or reference implementation.'] },
      { name: 'Advanced implementation', requirements: [p.requirements[1], 'Document assumptions, failure cases and measured limitations.'] },
      { name: 'Research-level extension', requirements: [p.requirements[2], ...p.extensions.slice(0, 1)] },
    ],
  };

  const deliverables = [
    `Worked derivation or analysis sheet for “${title}” with assumptions and one checked case.`,
    `Reproducible artifact: ${p.deliverables[0]}`,
    `Experiment or evaluation record: ${p.deliverables[1]}`,
    `Technical report that cites the programme sources and distinguishes established results from your own work.`,
  ];

  const dimensions: ResearchRubricDimension[] = [
    {
      dimension: 'Theoretical understanding',
      criteria: `State the central question “${question}” in your own words and explain why it matters.`,
      evidence: 'Written explanation, definitions and assumptions in the research record.',
      standard: 'Correct, precise and free of copied abstract text; every assumption named.',
    },
    {
      dimension: 'Mathematical and analytical reasoning',
      criteria: `Justify the derivation or mechanism behind “${title}”.`,
      evidence: 'Step-by-step derivation or trace, with symbols and limiting cases or failure points checked.',
      standard: 'Every step can be defended; one independent check is shown.',
    },
    {
      dimension: 'Technical implementation',
      criteria: `Implement the project “${p.title}”.`,
      evidence: 'Source code or artifact, README, tests/checks and run instructions.',
      standard: 'Runs from a clean checkout; tests pass; known limitations are stated honestly.',
    },
    {
      dimension: 'Experimental methodology and interpretation',
      criteria: 'Run the required experiment or evaluation and interpret the results.',
      evidence: 'Parameters, raw output, table or plot, baseline comparison and limitations.',
      standard: 'A second run reproduces the result; mismatches with sources are explained.',
    },
    {
      dimension: 'Research communication and defence',
      criteria: 'Present the findings as a short technical report and answer critical questions.',
      evidence: 'Report with traceable citations, limitations section and a 5-minute defence outline.',
      standard: 'Claims match evidence; citations are complete; limitations are specific.',
    },
  ];

  return {
    week,
    discipline,
    title,
    question,
    motivation: seed.motivation,
    objectives: seed.objectives,
    prerequisites: {
      essential,
      helpful: seed.helpful ?? seed.focus.map((code) => `${code} course background`),
      advanced: seed.advanced ?? p.knowledge,
    },
    competencies,
    connections,
    references: resources.length > 0 ? resources : seed.resources.map(([label, url]) => ({ label, url })),
    deliverables,
    projects: [project],
    realWorldProjects,
    resourceLibrary,
    rubric: {
      dimensions,
      notYet: 'The core question is not answered and no reproducible evidence exists. Re-read the primary source, restate the definitions, and complete the core implementation first.',
      partialMastery: 'The question is partly answered and some evidence exists, but at least one mandatory dimension (derivation, implementation, experiment or limitations) is weak or missing.',
      mastery: 'All five dimensions meet the standard, the project runs reproducibly, the derivation is defended, and the report separates established findings from your own work.',
      commonMistakes: [
        ...(seed.commonMistakes ?? []),
        'Presenting a copied abstract or tutorial output as independent understanding.',
        'Claiming a result without parameters, code, raw output or a checked limiting case.',
        'Omitting limitations, assumptions or mismatches with the cited source.',
      ],
      nextSteps: 'Revise the weakest rubric dimension, add the missing evidence, re-run the checks and resubmit. Record the feedback in the research log.',
    },
    sourceNote:
      'Established sources are the programme bibliography listed on this record (papers, textbooks, standards and courses). Objectives, projects, stages and rubric criteria are proposed learning exercises designed for this independent programme; they are not claims of novel research results. Where sources are not available, verify the citation before relying on a claim.',
  };
}

export const PLAN_SEEDS: PlanSeed[] = [
  {
    week: 1, discipline: 'quant', title: 'Floating-point representation and round-off error',
    question: 'How much error does IEEE 754 double precision introduce in simple financial calculations, and where does it come from?',
    prereq: '6.100 variables, arithmetic and functions; 6.1903 binary number basics; arithmetic with decimals and fractions from Math 1A/1B.',
    focus: ['6.100', '6.1903', 'Math 1A/1B'], projectPathway: 'Q1 — Numerical Reliability of Financial Computations',
    resources: [
      ['Paper — Goldberg, "What Every Computer Scientist Should Know About Floating-Point Arithmetic" (ACM Computing Surveys, 1991)', 'https://dl.acm.org/doi/10.1145/103162.103163'],
      ['Textbook — Higham, Accuracy and Stability of Numerical Algorithms (SIAM)', 'https://doi.org/10.1137/1.9780898718027'],
      ['Documentation — Python floating-point tutorial', 'https://docs.python.org/3/tutorial/floatingpoint.html'],
    ],
    motivation: 'Every numerical finance and scientific result depends on binary64 arithmetic. Goldberg (1991) and Higham show that representation and rounding create systematic error, so trusting a computed price without an error model is a methodological failure.',
    objectives: [
      'Convert decimal fractions such as 0.1 and 1/3 into IEEE 754 binary64 and prove where rounding occurs.',
      'Quantify relative and absolute error for a discounted-cash-flow calculation and compare with exact rational arithmetic.',
      'Implement compensated arithmetic checks and state the conditions under which round-off becomes material.',
    ],
    commonMistakes: ['Treating 0.1 as exact in binary', 'Reporting decimal digits without an error bound'],
    project: {
      title: 'Binary64 Audit Toolkit for Financial Calculations',
      connection: 'Directly measures the round-off error described by Goldberg (1991) and Higham in calculations the programme will use all term.',
      objective: 'Build a reproducible Python toolkit that contrasts binary64, Decimal and Fraction arithmetic on present-value, annuity and simple return calculations and reports certified error bounds.',
      requirements: [
        'Implement a parser and exact Fraction engine for a small financial expression language, then compute every expression in binary64, decimal128 and exact rational arithmetic.',
        'Implement a certified error bound using unit roundoff and condition estimates; run a systematic sweep over magnitudes and cancellation cases and plot relative error.',
        'Write a report that reproduces Goldberg’s examples, identifies where binary64 loses digits in finance, and recommends a tolerance policy with evidence.',
      ],
      complexity: 'High. Requires careful numerical analysis, exact arithmetic, testing and experiment design across three arithmetic models.',
      knowledge: ['IEEE 754 binary64', 'rounding and unit roundoff', 'condition numbers', 'Python Decimal and Fraction'],
      deliverables: ['Python package with tests and CLI', 'experiment notebook with plots, raw results and error-bound tables'],
      success: ['Known rational cases match exact results within the stated bound', 'A second run reproduces all plots and tables from the README commands'],
      extensions: ['Add interval arithmetic and compare bound tightness', 'Extend to stochastic discounted cash flows with Monte Carlo error reporting'],
    },
  },
  {
    week: 2, discipline: 'quant', title: 'Summation error, catastrophic cancellation and compensated summation',
    question: 'How does summation order change the error of a sum, and how much does Kahan or math.fsum improve it?',
    prereq: 'Loops, lists and functions in Python (6.100); floating-point representation and rounding from Week 1.',
    focus: ['6.100', 'Math 1A/1B'], projectPathway: 'Q1 — Numerical Reliability of Financial Computations',
    resources: [
      ['Textbook — Higham, Accuracy and Stability of Numerical Algorithms, Chapter 4', 'https://doi.org/10.1137/1.9780898718027'],
      ['Documentation — Python math.fsum', 'https://docs.python.org/3/library/math.html#math.fsum'],
      ['Paper — Kahan, "Further Remarks on Reducing Truncation Errors" (CACM, 1965)', 'https://dl.acm.org/doi/10.1145/363707.363723'],
    ],
    motivation: 'Portfolio cash-flow aggregation and risk sums are sensitive to summation order. Higham’s error analysis and Kahan’s compensated summation explain why a naive loop can lose accuracy even for moderate data.',
    objectives: [
      'Derive forward error bounds for naive, Kahan and pairwise summation.',
      'Design and run an adversarial experiment with mixed magnitudes and cancellation.',
      'Explain when compensated summation is worth its cost and when exact summation is required.',
    ],
    project: {
      title: 'Adversarial Summation Benchmark for Portfolio Cash Flows',
      connection: 'Tests Kahan’s method and Higham’s bounds on the cash-flow sums used in later portfolio and pricing projects.',
      objective: 'Build a benchmark harness that compares naive, Kahan, Neumaier, pairwise and math.fsum summation on generated and real-shaped portfolio cash-flow streams.',
      requirements: [
        'Implement the summation variants in Python and in C, with exact reference totals using integers or Fraction where possible.',
        'Generate adversarial streams (large positive and negative entries, gradual underflow, varying length) and measure error, runtime and memory.',
        'Analyse results against Higham’s bound and produce a decision guide for which method to use in numerical finance code.',
      ],
      complexity: 'High. Combines numerical analysis, C/Python implementation, benchmarking and careful statistical comparison.',
      knowledge: ['floating-point error analysis', 'Kahan and Neumaier summation', 'benchmark methodology'],
      deliverables: ['Benchmark repository with C and Python implementations', 'Evidence report with tables, plots and decision guide'],
      success: ['Exact reference is matched within predicted bounds', 'Order-of-magnitude differences between methods are demonstrated and explained'],
      extensions: ['Add parallel tree summation and measure reproducibility', 'Apply to streaming risk aggregation with chunk boundaries'],
    },
  },
  {
    week: 3, discipline: 'quant', title: 'Vectors, norms, dot products and projection',
    question: 'What geometry do vectors and norms give to a list of returns, and how does projection relate to a one-asset portfolio?',
    prereq: 'Vector components and vector addition (8.012 Week 1); lists and loops (6.100); basic algebra (Math 1A/1B).',
    focus: ['8.012', 'Math 1A/1B', '6.100'], projectPathway: 'Q1 — Numerical Reliability of Financial Computations',
    resources: [
      ['Textbook — Trefethen & Bau, Numerical Linear Algebra (SIAM)', 'https://doi.org/10.1137/1.9780898719574'],
      ['Course — MIT OCW 18.06 Linear Algebra (Strang)', 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/'],
    ],
    motivation: 'Norms and projections are the language of least squares, factor models and portfolio geometry. Trefethen & Bau show that geometric intuition predicts numerical behaviour.',
    objectives: [
      'Compute and compare L1, L2 and L-infinity norms and orthogonal projections in code.',
      'Derive the normal equations for a one-factor return model and interpret the residual.',
      'Explain geometric conditioning effects using singular values and test them numerically.',
    ],
    project: {
      title: 'Return-Space Geometry Explorer with Numerical Diagnostics',
      connection: 'Turns vector geometry and projection into a tool that visualizes factor-model residuals and conditioning for return histories.',
      objective: 'Implement a small numerical linear algebra library and an interactive analysis notebook that projects asset returns onto factor directions and measures numerical sensitivity.',
      requirements: [
        'Implement norm, dot product, projection and Gram-Schmidt without NumPy, then cross-check against NumPy.',
        'Experiment with nearly collinear return vectors and quantify loss of orthogonality and projection error.',
        'Write a report linking geometry, conditioning and least-squares factor estimates with reproducible figures.',
      ],
      complexity: 'Medium-high. Requires from-scratch linear algebra, numerical stability testing and careful interpretation.',
      knowledge: ['inner products', 'norms', 'orthogonal projection', 'Gram-Schmidt stability'],
      deliverables: ['Linear algebra module with tests', 'Notebook and report with sensitivity experiments'],
      success: ['Tests pass against analytic examples and NumPy tolerances', 'Conditioning effects are demonstrated, not merely asserted'],
      extensions: ['Add Householder QR and compare stability with Gram-Schmidt', 'Extend to multi-factor regression with collinearity diagnostics'],
    },
  },
  {
    week: 4, discipline: 'quant', title: 'Matrices, linear systems and condition numbers',
    question: 'Why does a nearly singular matrix destroy a linear solve, and how do we detect ill-conditioning before trusting the answer?',
    prereq: 'Vectors and dot products from Week 3; arrays/lists in Python; solving 2x2 linear equations by substitution.',
    focus: ['8.012', '6.100', '6.001'], projectPathway: 'Q1 — Numerical Reliability of Financial Computations',
    resources: [
      ['Textbook — Trefethen & Bau, Numerical Linear Algebra, Lectures 11–12', 'https://doi.org/10.1137/1.9780898719574'],
      ['Documentation — NumPy linear algebra routines', 'https://numpy.org/doc/stable/reference/routines.linalg.html'],
      ['Course — MIT OCW 18.06 (elimination and conditioning lectures)', 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/'],
    ],
    motivation: 'Portfolio and regression solves routinely meet ill-conditioned matrices. Trefethen & Bau explain why residual smallness does not imply accuracy and how condition numbers predict error amplification.',
    objectives: [
      'Derive matrix norms, condition number and the backward-error bound for solving Ax = b.',
      'Implement LU with partial pivoting and estimate conditioning empirically.',
      'Diagnose ill-conditioning using pivots, residual checks and singular values, and justify a decision rule.',
    ],
    project: {
      title: 'Conditioning Lab for Portfolio Linear Systems',
      connection: 'Operationalizes Trefethen & Bau’s conditioning analysis on covariance and factor-model systems used later in Q2.',
      objective: 'Build a reproducible lab that solves generated and market-shaped linear systems with multiple solvers and reports error against exact solutions and condition estimates.',
      requirements: [
        'Implement Gaussian elimination with partial pivoting and an iterative refinement loop; compare with NumPy solve and least squares.',
        'Generate matrices with controlled condition numbers using singular values, add perturbations to A and b, and measure forward and backward error.',
        'Produce a diagnostic report and a reusable function that flags unreliable solves before downstream portfolio decisions are made.',
      ],
      complexity: 'High. Requires numerical analysis, solver implementation, experiment design and statistical presentation.',
      knowledge: ['LU factorization', 'partial pivoting', 'condition number', 'forward and backward error'],
      deliverables: ['Solver module with test suite', 'Conditioning experiment report with reusable diagnostic'],
      success: ['Measured error tracks condition-number predictions across orders of magnitude', 'Diagnostic flags unstable systems without false confidence'],
      extensions: ['Add Cholesky and compare on near-singular positive-definite matrices', 'Study regularization as an alternative to direct solve'],
    },
  },
  {
    week: 5, discipline: 'quant', title: 'Taylor series, finite differences and truncation vs round-off error',
    question: 'How do step size and floating-point precision jointly limit a finite-difference derivative of a smooth curve?',
    prereq: 'Functions, polynomials and algebraic simplification (Math 1A/1B); floating-point error from Weeks 1–2; differentiation as a rate of change (8.012 Week 1–2).',
    focus: ['6.100', 'Math 1A/1B', '8.012'], projectPathway: 'Q2 — Covariance Estimation and Portfolio Optimization',
    resources: [
      ['Course — MIT OCW 18.01 Single Variable Calculus (derivatives, Taylor series)', 'https://ocw.mit.edu/courses/18-01-single-variable-calculus-fall-2006/'],
      ['Textbook — Higham, Accuracy and Stability of Numerical Algorithms (Chapter 1)', 'https://doi.org/10.1137/1.9780898718027'],
      ['Course — MIT OCW 18.05 Introduction to Probability and Statistics', 'https://ocw.mit.edu/courses/18-05-introduction-to-probability-and-statistics-spring-2022/'],
    ],
    motivation: 'Derivatives appear in Greeks, optimization gradients and risk sensitivities. Truncation error shrinks with step size while round-off grows, so Higham’s analysis gives a principled choice of step size and method.',
    objectives: [
      'Derive truncation error for forward, backward and central differences from Taylor’s theorem.',
      'Measure the V-shaped error curve across step sizes and locate the optimal h.',
      'Implement Richardson extrapolation and complex-step differentiation and compare accuracy and applicability.',
    ],
    project: {
      title: 'Automatic Differentiation and Finite-Difference Error Study',
      connection: 'Compares the numerical differentiation methods whose error theory is developed this week on option-pricing and portfolio functions.',
      objective: 'Build a small automatic-differentiation (forward-mode dual numbers) and finite-difference toolkit, then empirically map truncation and round-off error on smooth financial functions.',
      requirements: [
        'Implement dual-number automatic differentiation and finite differences for scalar and vector functions, with tests against analytic derivatives.',
        'Sweep step sizes on functions including exp, sin, bond price and Black–Scholes-style smooth payoffs; record error against high-precision references.',
        'Write a report deriving the observed optimal step sizes, explaining failures of complex-step or AD where they occur, and publishing reproducible plots and code.',
      ],
      complexity: 'High. Requires calculus, implementation of AD, high-precision references and careful experimental design.',
      knowledge: ['Taylor series', 'finite differences', 'Richardson extrapolation', 'dual numbers'],
      deliverables: ['Differentiation toolkit with tests', 'Error study report and reproducible notebooks'],
      success: ['Measured error matches theoretical scaling slopes', 'Automatic differentiation matches analytic derivatives to near machine precision'],
      extensions: ['Add reverse-mode AD for gradients of portfolio objectives', 'Compare AD with finite differences inside an optimizer'],
    },
  },
  {
    week: 6, discipline: 'quant', title: 'Random variables, expectation, variance and Monte Carlo estimators',
    question: 'How do sample mean and variance behave as the sample size grows, and what does the Monte Carlo standard error tell us?',
    prereq: 'Mean, variance and standard deviation; random module and loops from 6.100; algebra of sums and expectations.',
    focus: ['6.100', 'Math 1A/1B'], projectPathway: 'Q2 — Covariance Estimation and Portfolio Optimization', resources: [],
    motivation: 'Monte Carlo prices, risk estimates and bootstrap tests all rely on sampling error. Metropolis and Ulam (1949) established the method, and modern practice requires an honest standard-error and confidence-interval analysis.',
    objectives: [
      'Derive the expectation and variance of sample estimators and the Monte Carlo standard error.',
      'Verify the square-root convergence rate with controlled simulations and confidence coverage checks.',
      'Explain the difference between statistical error and systematic bias in a simulation.',
    ],
    project: {
      title: 'Monte Carlo Estimator Validation Suite',
      connection: 'Builds the sampling-error machinery needed for covariance estimation, option pricing and bootstrap backtests later in the programme.',
      objective: 'Implement a reusable simulation lab that tests estimator convergence, confidence interval coverage and bias on distributions relevant to returns.',
      requirements: [
        'Implement sample mean/variance, standard error and confidence intervals with tests against closed-form values for known distributions.',
        'Run repeated simulation experiments across sample sizes and skewed/heavy-tailed distributions; record bias, variance and coverage.',
        'Produce a report explaining where normal-theory intervals fail and when bootstrap or robust alternatives are required.',
      ],
      complexity: 'Medium-high. Requires probability theory, simulation design and careful statistical reporting.',
      knowledge: ['expectation and variance', 'law of large numbers', 'central limit theorem', 'confidence intervals'],
      deliverables: ['Simulation library with tests', 'Validation report with plots and coverage tables'],
      success: ['Empirical convergence matches theoretical rate within simulation error', 'Coverage failures are identified and explained'],
      extensions: ['Add bootstrap confidence intervals and compare coverage', 'Test variance reduction through stratified sampling'],
    },
  },
  {
    week: 7, discipline: 'quant', title: 'Random walks, simulation and the convergence of stochastic estimates',
    question: 'How does a random walk accumulate variance over time, and how well does simulation reproduce the predicted variance?',
    prereq: 'Expectation and variance from Week 6; loops and functions from 6.100; histogram plotting with matplotlib (6.100 recitation).',
    focus: ['6.100', 'Math 1A/1B', '8.012'], projectPathway: 'Q2 — Covariance Estimation and Portfolio Optimization', resources: [],
    motivation: 'Random walks are the discrete skeleton of diffusion models. Glasserman’s treatment links simulation output to theoretical variance and convergence, which is essential before trusting path-dependent estimates.',
    objectives: [
      'Derive the mean and variance of a simple random walk and of scaled increments.',
      'Simulate paths and compare empirical distributions with closed-form predictions.',
      'Measure convergence of path-dependent estimators and justify the number of paths used.',
    ],
    project: {
      title: 'Random-Walk Convergence and Path-Dependent Estimator Lab',
      connection: 'Tests the variance accumulation law and simulation convergence that underpin the GBM model in Week 11.',
      objective: 'Build a vectorized simulator that studies random-walk variance, first-passage statistics and convergence of a barrier-style estimator with reproducible experiments.',
      requirements: [
        'Implement random-walk simulators with independent streams and tests for step mean, variance and scaling behaviour.',
        'Estimate variance over time and a path-dependent barrier probability; compare against analytic or high-sample references and quantify bias and standard error.',
        'Write a report that explains convergence diagnostics and includes a reproducible plot pipeline.',
      ],
      complexity: 'Medium-high. Requires simulation engineering, statistical diagnostics and numerical validation.',
      knowledge: ['random walks', 'variance scaling', 'Monte Carlo convergence', 'vectorized simulation'],
      deliverables: ['Simulator package with tests and CLI', 'Experiment report with convergence diagnostics'],
      success: ['Empirical variance matches theory across time steps', 'Estimator uncertainty is quantified and reproducible'],
      extensions: ['Add a reflection principle check for first-passage probabilities', 'Compare vectorized full-path storage with memory-light streaming simulation'],
    },
  },
  {
    week: 8, discipline: 'quant', title: 'Covariance matrices, correlation and shrinkage estimation',
    question: 'How reliable is a sample covariance matrix, and how does shrinkage change its conditioning and its portfolio out-of-sample behaviour?',
    prereq: 'Mean, variance, covariance and correlation; matrix multiplication from Week 4; gradient descent/bisection from 6.100 Week 4.',
    focus: ['6.100', 'Math 1A/1B', '8.012'], projectPathway: 'Q2 — Covariance Estimation and Portfolio Optimization', resources: [],
    motivation: 'Sample covariance matrices are noisy and often poorly conditioned when assets approach sample size. Markowitz (1952) and Ledoit & Wolf (2004) define the estimation problem and a principled shrinkage response.',
    objectives: [
      'Derive sample covariance, correlation and why eigenvalues become unstable in high dimension.',
      'Implement Ledoit–Wolf or constant-correlation shrinkage and verify positive definiteness and conditioning.',
      'Compare estimation error and minimum-variance portfolio out-of-sample performance against the sample covariance baseline.',
    ],
    project: {
      title: 'Covariance Shrinkage and Portfolio Conditioning Study',
      connection: 'Directly evaluates Ledoit & Wolf (2004) on the portfolio problem introduced by Markowitz and used in Weeks 9–10.',
      objective: 'Build a reproducible covariance-estimation study comparing sample, diagonal and shrink-to-identity/constant-correlation estimators on simulated and real-shaped return panels.',
      requirements: [
        'Implement multiple covariance estimators with numerical checks for symmetry and positive definiteness and unit tests on analytic panels.',
        'Run rolling out-of-sample experiments measuring eigenvalue spectrum, condition number, estimation loss and minimum-variance portfolio risk.',
        'Report where shrinkage helps, where it harms, and how results depend on sample length and asset count.',
      ],
      complexity: 'High. Requires matrix analysis, estimator implementation, time-series splitting and careful evaluation.',
      knowledge: ['covariance estimation', 'eigenvalues and conditioning', 'shrinkage', 'out-of-sample evaluation'],
      deliverables: ['Covariance estimation module', 'Experiment study with tables, plots and reproducibility instructions'],
      success: ['Estimators pass positive-definiteness and analytic tests', 'Out-of-sample comparison includes uncertainty and baseline fairness'],
      extensions: ['Add factor-model covariance and compare', 'Test shrinkage intensity sensitivity and cross-validated selection'],
    },
  },
  {
    week: 9, discipline: 'quant', title: 'Mean–variance portfolio model and Lagrange multipliers',
    question: 'How do we solve the minimum-variance portfolio with and without a sum-to-one weight constraint, and how sensitive is the answer?',
    prereq: 'Covariance matrix from Week 8; minimising a quadratic function with algebra; derivatives or a search method (6.100 Week 4).',
    focus: ['6.100', '8.012', 'Math 1A/1B'], projectPathway: 'Q2 — Covariance Estimation and Portfolio Optimization', resources: [],
    motivation: 'Mean–variance optimization is the canonical portfolio problem. Markowitz (1952) and Boyd & Vandenberghe provide the model and convex formulation; DeMiguel et al. (2009) show why naive diversification is a serious baseline.',
    objectives: [
      'Derive minimum-variance weights with and without the sum-to-one constraint using Lagrange multipliers.',
      'Check KKT conditions and verify the constrained optimum numerically.',
      'Measure weight sensitivity to covariance noise and compare with equal weights.',
    ],
    project: {
      title: 'Analytic and Numerical Portfolio Optimizer with Sensitivity Analysis',
      connection: 'Turns the Lagrange-multiplier derivation into a tested optimizer and quantifies the fragility highlighted by DeMiguel et al. (2009).',
      objective: 'Implement analytic and numerical minimum-variance solvers under weight constraints and build a sensitivity report that explains when optimization beats equal weighting.',
      requirements: [
        'Derive and code the closed-form solutions, verify KKT conditions and cross-check with a numerical convex solver on random positive-definite covariance matrices.',
        'Perturb covariances and constraints, record weight instability and compare realized variance with equal-weight and shrunk-covariance portfolios.',
        'Write a report proving the formulas, reporting sensitivity results and stating the practical limits of mean–variance optimization.',
      ],
      complexity: 'High. Requires constrained optimization, matrix algebra, solver implementation and empirical evaluation.',
      knowledge: ['quadratic optimization', 'Lagrange multipliers', 'KKT conditions', 'portfolio risk'],
      deliverables: ['Portfolio solver library with derivation notes and tests', 'Sensitivity and baseline comparison report'],
      success: ['Analytic and numerical solutions agree within tolerance', 'Sensitivity claims are supported by reproducible perturbation experiments'],
      extensions: ['Add long-only constraints via an active-set or projected method', 'Add transaction-cost-aware rebalancing evaluation'],
    },
  },
  {
    week: 10, discipline: 'quant', title: 'Constrained numerical optimization and out-of-sample comparison',
    question: 'Does adding constraints or estimated parameters improve out-of-sample portfolio performance, or does it just overfit the sample?',
    prereq: 'Gradient descent and feasibility from Week 9; train/validation/test split concept (6.100 Week 5); statistics from Week 6.',
    focus: ['6.100', 'Math 1A/1B'], projectPathway: 'Q2 — Covariance Estimation and Portfolio Optimization', resources: [],
    motivation: 'Adding constraints can stabilize portfolios but also overfit or mis-specify them. Boyd & Vandenberghe provide the optimization framework and DeMiguel et al. (2009) show why out-of-sample validation is mandatory.',
    objectives: [
      'Formulate constrained portfolio problems and implement a working projected-gradient or interior-point-style solver.',
      'Design a leakage-free rolling train/validation/test evaluation protocol.',
      'Compare constrained, unconstrained, equal-weight and shrunk-covariance portfolios and interpret the differences honestly.',
    ],
    project: {
      title: 'Out-of-Sample Portfolio Competition Platform',
      connection: 'Combines the optimization and covariance work into an honest out-of-sample tournament against the naive baseline.',
      objective: 'Build a reproducible backtest harness that runs multiple portfolio strategies through identical rolling splits and reports performance, turnover and statistical uncertainty.',
      requirements: [
        'Implement a constraint-capable solver and a deterministic rolling evaluation harness with tests for split boundaries and no look-ahead.',
        'Evaluate at least five strategies including equal weight, sample minimum-variance, shrunk covariance and constrained variants; report returns, volatility, turnover and drawdowns.',
        'Write an analysis explaining whether complexity improves out-of-sample results and naming the main sources of overfitting.',
      ],
      complexity: 'Very high. Requires solver engineering, careful backtest design, statistical reporting and reproducibility.',
      knowledge: ['constrained optimization', 'rolling validation', 'performance metrics', 'overfitting risks'],
      deliverables: ['Backtest platform with tests and configuration', 'Strategy comparison report with raw results and figures'],
      success: ['A second run reproduces all metrics exactly', 'Baseline fairness and split leakage checks are demonstrated'],
      extensions: ['Add turnover penalties and rebalancing schedules', 'Run regime-split and sensitivity analyses across lookback windows'],
    },
  },
  {
    week: 11, discipline: 'quant', title: 'Geometric Brownian motion and the Black–Scholes model',
    question: 'How is a continuous-time price model defined, and what does the Black–Scholes formula predict for a European option price?',
    prereq: 'Random walks and variance of sums from Weeks 6–7; exp/log rules (Math 1A/1B Week 12); basic probability.',
    focus: ['6.100', 'Math 1A/1B', '8.012'], projectPathway: 'Q3 — Monte Carlo Asset Models and Market Microstructure', resources: [],
    motivation: 'Black–Scholes (1973) is the reference point for option pricing and Glasserman and Boyle (1977) show how to test it by simulation. Understanding the derivation and its assumptions is foundational for quantitative finance.',
    objectives: [
      'Derive geometric Brownian motion from log returns and the Black–Scholes formula for European calls and puts.',
      'Implement an exact GBM simulator and compare Monte Carlo prices with the closed-form formula and put–call parity.',
      'Analyse sensitivity to volatility, strike, maturity and discretisation using reproducible experiments.',
    ],
    project: {
      title: 'Black–Scholes Verification and Greeks Engine',
      connection: 'Verifies the Black–Scholes model and its Greeks against Boyle’s Monte Carlo approach using exact simulation and numerical checks.',
      objective: 'Build a tested options-pricing library with analytic Black–Scholes prices, simulation, Greeks and a convergence study.',
      requirements: [
        'Implement analytic call/put prices and delta, gamma, vega, theta and rho with tests for put–call parity and limiting cases.',
        'Implement exact GBM sampling and variance-reduced estimators; run convergence experiments across path counts and parameter regimes, including the measure-change estimator.',
        'Write a report deriving the formula, checking assumptions and quantifying simulation error and discretisation bias.',
      ],
      complexity: 'High. Requires stochastic calculus intuition, numerical methods and careful validation.',
      knowledge: ['GBM', 'risk-neutral pricing', 'Black–Scholes formula', 'Monte Carlo error'],
      deliverables: ['Pricing library with test suite', 'Verification report with convergence plots'],
      success: ['Prices and Greeks pass analytic and parity tests', 'Simulation confidence intervals contain the analytic price at the stated rate'],
      extensions: ['Add finite-difference PDE solver and compare with analytic and Monte Carlo prices', 'Price path-dependent options such as barriers and Asians'],
    },
  },
  {
    week: 12, discipline: 'quant', title: 'Variance reduction: antithetic and control variates',
    question: 'How much variance do antithetic and control variates remove from a Monte Carlo price estimate, and at what implementation cost?',
    prereq: 'Monte Carlo error scaling from Week 6; GBM simulator from Week 11; covariance/correlation from Week 8.',
    focus: ['6.100', 'Math 1A/1B'], projectPathway: 'Q3 — Monte Carlo Asset Models and Market Microstructure', resources: [],
    motivation: 'Simulation cost matters in pricing and risk. Glasserman (Chapter 4) formalizes antithetic, control-variate and stratified estimators, and Boyle (1977) demonstrates Monte Carlo option pricing.',
    objectives: [
      'Derive variance reduction ratios and the optimal control-variate coefficient.',
      'Implement antithetic, control-variate and stratified estimators on option payoffs.',
      'Measure variance reduction and runtime honestly using standardized metrics.',
    ],
    project: {
      title: 'Variance-Reduction Benchmark for Option Pricing',
      connection: 'Extends the Week 11 simulator with Glasserman’s variance-reduction estimators and measures real efficiency gains.',
      objective: 'Create a reproducible benchmark comparing crude, antithetic, control-variate and stratified Monte Carlo for European and Asian options.',
      requirements: [
        'Implement each estimator as a reusable module with tests for unbiasedness on cases with analytic answers.',
        'Run repeated experiments measuring variance, RMSE, runtime and variance-reduction factor per estimator across parameters and confidence levels.',
        'Write a report that derives expected gains and explains mismatch between theory and measured runtime.',
      ],
      complexity: 'High. Requires statistical derivation, simulation engineering and benchmark methodology.',
      knowledge: ['antithetic variates', 'control variates', 'stratified sampling', 'RMSE and efficiency'],
      deliverables: ['Estimator library with tests', 'Benchmark report with reproducible tables and plots'],
      success: ['Estimator bias is statistically indistinguishable from zero', 'Variance reduction factors and runtime costs are reported with uncertainty'],
      extensions: ['Add importance sampling for rare-event tail payoffs', 'Combine control variates with randomized quasi-Monte Carlo'],
    },
  },
  {
    week: 13, discipline: 'quant', title: 'Market microstructure: bid–ask spread and price impact estimators',
    question: 'What can a price series alone tell us about transaction costs and price impact, and where do those estimators fail?',
    prereq: 'Autocovariance/correlation; regression through the origin by algebra (minimising squared error from Week 3); simulation skills from Q3.',
    focus: ['6.100', '8.012', 'Math 1A/1B'], projectPathway: 'Q3 — Monte Carlo Asset Models and Market Microstructure', resources: [],
    motivation: 'Roll (1984) links negative serial covariance to effective spread, Kyle (1985) models informed trading and price impact, and Lo & MacKinlay (1988) test random-walk behaviour; these estimators shape transaction-cost assumptions.',
    objectives: [
      'Derive the Roll spread estimator and the Kyle lambda regression from their models.',
      'Implement estimators and test them on simulated order-flow models and real price data if available.',
      'Identify assumptions that cause estimators to fail, including trends, discrete ticks and microstructure noise.',
    ],
    project: {
      title: 'Microstructure Estimator Stress-Test Harness',
      connection: 'Tests Roll, Kyle-style and random-walk estimators on controlled market simulators to reveal their failure modes.',
      objective: 'Build a simulator and estimator suite that compares estimated spread and price impact with known ground truth across market conditions.',
      requirements: [
        'Implement Roll’s covariance estimator, a price-impact regression and variance-ratio or autocorrelation tests, with analytic tests where possible.',
        'Simulate order-flow scenarios with varying spread, informed trading, trends and tick size; measure estimator bias, variance and breakdown points.',
        'Write a report stating when a price series alone is insufficient and which data would be needed to identify costs.',
      ],
      complexity: 'High. Requires econometric derivation, simulation design and robust data analysis.',
      knowledge: ['serial covariance', 'Roll estimator', 'Kyle lambda', 'variance ratio tests'],
      deliverables: ['Estimator and simulator package', 'Stress-test report with failure-mode analysis'],
      success: ['Estimators recover ground truth under their assumptions', 'Documented failures are reproduced under violated assumptions'],
      extensions: ['Add high-frequency noise models and noise-robust estimators', 'Estimate liquidity measures on an authorised public dataset and report data limitations'],
    },
  },
  {
    week: 14, discipline: 'quant', title: 'Backtest overfitting, biases and multiple testing',
    question: 'How easily can a backtest look good purely by chance, and which checks make an empirical claim credible?',
    prereq: 'Monte Carlo, hypothesis/confidence ideas from Weeks 6–12; portfolio pipeline from Q2; plotting and reproducibility habits from Weeks 1–13.',
    focus: ['6.100', 'Math 1A/1B'], projectPathway: 'Q4 — Reproducible Backtest Evaluation and Paper Draft', resources: [],
    motivation: 'Bailey et al. (2014) show how strategy selection inflates backtest performance, Harvey et al. (2016) quantify multiple-testing thresholds, and DeMiguel et al. (2009) insist on out-of-sample baselines.',
    objectives: [
      'Explain selection bias, data snooping and multiple testing using a probabilistic model.',
      'Implement deflated-performance or multiple-testing adjustments and false-discovery checks.',
      'Audit an existing backtest for look-ahead, survivorship, selection and cost biases and prove credibility with robustness tests.',
    ],
    project: {
      title: 'Backtest Credibility Audit and Deflation Toolkit',
      connection: 'Applies Bailey et al. and Harvey et al. to audit a strategy search and quantify how much of the apparent performance is chance.',
      objective: 'Build a toolkit that simulates strategy search under a null, computes multiple-testing adjustments and audits a real reproducible backtest pipeline.',
      requirements: [
        'Implement a null-strategy search simulation and deflated Sharpe / multiple-testing adjustment with tests on synthetic data of known significance.',
        'Apply the audit to a backtest from Q2, documenting every bias check, robustness perturbation and out-of-sample result.',
        'Write a report that states which claims survive scrutiny and which fail, with a checklist others can reuse.',
      ],
      complexity: 'Very high. Requires statistics, simulation, code audit and disciplined scientific writing.',
      knowledge: ['multiple testing', 'deflated performance', 'backtest biases', 'null simulation'],
      deliverables: ['Audit toolkit with tests', 'Credibility report and reusable bias checklist'],
      success: ['Type I error and adjustment behaviour are validated on synthetic experiments', 'Every audit claim is linked to code, data and a reproducible test'],
      extensions: ['Add combinatorial purged cross-validation comparison', 'Estimate false discovery rate on a family of candidate strategies'],
    },
  },
  {
    week: 15, discipline: 'quant', title: 'Research report, reproducibility package and peer review',
    question: 'Can an independent reader reproduce your quantitative results from the repository alone, and what claims does the evidence support?',
    prereq: 'All Q1–Q4 artifacts; experiment records; limitations notes; knowledge of which results were negative or inconclusive.',
    focus: ['6.100', '6.001'], projectPathway: 'Q4 — Reproducible Backtest Evaluation and Paper Draft', resources: [],
    motivation: 'Research credibility depends on reproducibility and honest limits. Bailey et al. (2014), Harvey et al. (2016) and Higham’s numerical care define standards a reader can check from the repository.',
    objectives: [
      'Assemble a clean reproducibility package with documented environments, commands and expected outputs.',
      'Write a research report that separates established results, your replications and original exercises.',
      'Conduct a peer-review exercise against the rubric and record unresolved limitations and next steps.',
    ],
    project: {
      title: 'Quantitative Research Reproducibility Package and Paper Draft',
      connection: 'Integrates Q1–Q4 artifacts into a single auditable research package and paper draft suitable for a serious portfolio or research application.',
      objective: 'Produce a reproducible repository, a concise research paper draft and a peer-review dossier covering one complete quantitative question from the programme.',
      requirements: [
        'Package code, environment lockfile, data provenance, deterministic seeds and a one-command pipeline; test from a clean environment.',
        'Write a paper-style report with abstract, related work, methods, results, limitations and references, plus a reproducibility appendix mapping every claim to an artifact.',
        'Run an independent replication check and a structured peer-review pass; record issues and resolutions in a response letter.',
      ],
      complexity: 'Very high. Requires synthesis of all earlier work, engineering hygiene and academic writing.',
      knowledge: ['reproducible research', 'research writing', 'peer review', 'artifact packaging'],
      deliverables: ['Reproducible repository with clean-run verification', 'Paper draft, reproducibility appendix and peer-review response'],
      success: ['An independent reader can reproduce the main tables and figures from the README alone', 'Every claim is supported by evidence and every limitation is stated'],
      extensions: ['Prepare a conference-style poster and 10-minute presentation', 'Submit the artifact to an open-source or student research venue after review'],
    },
  },
  {
    week: 1, discipline: 'security', title: 'Bits, integers and C data types: the representation layer of memory safety',
    question: 'How do integer width, signedness and type conversions in C create silent value changes that later become memory-safety bugs?',
    prereq: '6.1903 Week 1 unsigned binary and C basics; 6.100 variables; arithmetic in base 2.',
    focus: ['6.1903', '6.100', 'ENGR 40M'], projectPathway: 'S1 — Data Representation, Pointers and Memory Safety in C', resources: [],
    motivation: 'CS:APP Chapter 2 and real vulnerability classes show that signedness, truncation and promotion rules silently change values. This week starts the security pathway by treating representation as an attack surface.',
    objectives: [
      'Explain two’s-complement ranges, conversions and integer promotion rules in C with concrete examples.',
      'Reproduce integer overflow and signedness bugs in local code and diagnose them with compiler warnings and sanitizers.',
      'Write a safe fixed-width arithmetic helper and test its boundary behaviour.',
    ],
    commonMistakes: ['Assuming signed overflow wraps in C (it is undefined behaviour)', 'Ignoring implicit conversion warnings'],
    project: {
      title: 'Integer Bug Range-Lab and Fixed-Width Arithmetic Library',
      connection: 'Turns CS:APP representation rules into a local lab that demonstrates silent value changes and a tested defensive alternative.',
      objective: 'Build a local, authorized C lab with reproducible integer-bug cases plus a small checked-arithmetic library with tests.',
      requirements: [
        'Write minimal C programs demonstrating truncation, signed/unsigned comparison, overflow and conversion bugs; compile with sanitizers and record diagnostics on a local VM only.',
        'Implement checked add/subtract/multiply helpers for fixed-width types with property-style boundary tests and clear overflow reporting.',
        'Produce a report mapping each bug to CS:APP rules, showing the sanitizer output and explaining the safer API design.',
      ],
      complexity: 'High. Requires careful C semantics, sanitizer tooling, test design and precise technical writing.',
      knowledge: ['two’s complement', 'integer promotions', 'undefined behaviour', 'UBSan/ASan diagnostics'],
      deliverables: ['C lab programs with build script and captured output', 'Checked arithmetic library with tests and analysis report'],
      success: ['Every bug is reproduced from clean build instructions with sanitizer evidence', 'Boundary tests cover minima, maxima and mixed signedness conversions'],
      extensions: ['Add a small property-based fuzzer for arithmetic helpers', 'Audit a real open-source C parser for one integer-conversion class and report responsibly'],
    },
  },
  {
    week: 2, discipline: 'security', title: 'Floating point, pointers and the layout of process memory',
    question: 'How do pointers, arrays and floating-point encodings interact in memory, and where can an invalid pointer access become an exploitable bug?',
    prereq: 'Week 1 integer representation; C basics from 6.1903; ability to compile and run a C file locally.',
    focus: ['6.1903', 'CS106B', '6.100'], projectPathway: 'S1 — Data Representation, Pointers and Memory Safety in C', resources: [],
    motivation: 'CS:APP Chapters 2–3 and Aleph One’s classic Phrack article show how pointer arithmetic and process layout turn a small mistake into memory corruption. This lab builds the mental model used for all later exploitation work.',
    objectives: [
      'Map code, data, stack and heap segments and predict pointer arithmetic results.',
      'Demonstrate an out-of-bounds access in a local program and explain it with addresses and layout.',
      'Explain floating-point encoding and why type confusion with pointers is unsafe.',
    ],
    project: {
      title: 'Process Memory Map Visualizer and Safe Bounds Lab',
      connection: 'Grounds pointer and memory-layout concepts from CS:APP in a local visualization and a hardened bounds-checking exercise.',
      objective: 'Build a local C tool that prints memory layout and pointer arithmetic experiments, then implement a bounds-checked vector with sanitizer-verified tests.',
      requirements: [
        'Create local C exercises that print stack/heap addresses, array layouts and pointer differences; compile with and without ASan/UBSan and compare.',
        'Implement a bounds-checked dynamic array in C with tests for edge cases and deliberate invalid accesses caught under sanitizers.',
        'Write a report explaining the observed memory layout, what the sanitizer caught and which bugs remain possible without hardware or compiler support.',
      ],
      complexity: 'High. Requires C pointer fluency, memory-layout reasoning and sanitizer-driven testing.',
      knowledge: ['process memory layout', 'pointer arithmetic', 'ASan/UBSan', 'bounds checking'],
      deliverables: ['Local-lab source and reproducible build script', 'Bounds-checked array library and memory-layout report'],
      success: ['All sanitizer findings are reproducible and explained with addresses', 'Library tests pass normal cases and flag invalid cases cleanly'],
      extensions: ['Compare with a memory-safe language implementation and list guarantees', 'Add a guard-page allocator experiment on Linux'],
    },
  },
  {
    week: 3, discipline: 'security', title: 'C strings, input handling and the bounds-checking problem',
    question: 'Why are C string functions a recurring source of memory corruption, and what does a minimal safe alternative look like?',
    prereq: 'Pointers and arrays from Week 2; C compile/run workflow; basic ASCII and null-terminated strings.',
    focus: ['6.1903', 'CS106B', '6.100'], projectPathway: 'S1 — Data Representation, Pointers and Memory Safety in C', resources: [],
    motivation: 'The C reference documentation for strcpy, strncpy, snprintf and fgets records subtle termination and size rules that repeatedly cause corruption in real software.',
    objectives: [
      'Explain null termination, length limits and return-value pitfalls of common C string functions.',
      'Reproduce and diagnose classic string bugs locally with sanitizers and fuzzing.',
      'Design and test a minimal safe string builder with explicit error handling.',
    ],
    project: {
      title: 'C String Function Differential Tester and Safe Builder',
      connection: 'Directly tests the unsafe C string APIs from the reference documentation against a safe, checked alternative.',
      objective: 'Build a local differential test harness for C string functions and a small safe string builder with reproducible tests.',
      requirements: [
        'Write corpus-driven tests comparing bounded and unbounded string operations, including missing null terminators, overlapping copies and truncated inputs.',
        'Implement a safe string builder API with explicit capacity, append, formatting and termination guarantees, tested under ASan/UBSan.',
        'Report failure cases with minimized inputs, source-level causes and a migration recommendation for each unsafe pattern.',
      ],
      complexity: 'High. Requires precise C edge-case analysis, fuzz-style testing and API design.',
      knowledge: ['C string semantics', 'buffer bounds', 'differential testing', 'ASan/UBSan'],
      deliverables: ['Differential test harness with minimized corpus', 'Safe string builder library and technical report'],
      success: ['Each documented string pitfall has a failing test and a safe replacement test', 'Safe API passes all sanitizer runs with no undefined behaviour'],
      extensions: ['Add a lightweight coverage-guided fuzzing pass on local binaries', 'Compare with C++ std::string and Rust String guarantees and costs'],
    },
  },
  {
    week: 4, discipline: 'security', title: 'Stack frames, calling conventions and the mechanics of buffer overflow',
    question: 'How does the stack layout on x86-64 make a buffer overflow turn into control-flow hijack, and which mitigations interrupt it?',
    prereq: 'Pointers, arrays and C strings from Weeks 2–3; basic idea of a function call and return.',
    focus: ['6.1903', 'CS106B'], projectPathway: 'S1 — Data Representation, Pointers and Memory Safety in C', resources: [],
    motivation: 'Aleph One (1996) and CS:APP Chapter 3 explain how saved return addresses and stack frames turn an overflow into control-flow hijack; later mitigations build on this mechanism.',
    objectives: [
      'Diagram x86-64 stack frames, register conventions and a buffer overflow write path.',
      'Reproduce a controlled overflow in a local vulnerable binary and explain each mitigation’s effect.',
      'Write a defensive bounds-checked version and compare generated assembly.',
    ],
    project: {
      title: 'Local Stack-Frame Overflow Anatomy Lab',
      connection: 'Builds a safe, local reproduction of Aleph One’s stack-overflow mechanism to explain control-flow hijack and mitigations.',
      objective: 'Create an authorized local VM lab with a deliberately vulnerable toy binary, annotated disassembly and mitigation comparisons, plus a fixed implementation.',
      requirements: [
        'Build local toy binaries with and without stack canaries, NX and PIE; inspect with objdump/readelf and map buffer-to-return-address offsets.',
        'Demonstrate control of a return address on the hardened-disabled local binary only; then record what changes with each mitigation enabled.',
        'Implement and test a bounds-safe version, and write a report with diagrams linking each step to calling-convention rules.',
      ],
      complexity: 'High. Requires assembly reading, debugger work, system hardening knowledge and disciplined lab documentation.',
      knowledge: ['x86-64 calling convention', 'stack frames', 'buffer overflows', 'NX, PIE, canaries'],
      deliverables: ['Reproducible local-lab VM/build notes and annotated disassembly', 'Mitigation comparison and fixed-code report'],
      success: ['Offset and control-flow claims are verified against debugger evidence', 'Report explains which mitigations stop which step, with local evidence only'],
      extensions: ['Add an off-by-one overwrite variant and explain stack alignment effects', 'Evaluate compiler stack-protector variants on the same toy binary'],
    },
  },
  {
    week: 5, discipline: 'security', title: 'Format string vulnerabilities and the risk of attacker-controlled formats',
    question: 'Why is passing user input as a printf format string dangerous, and how does the vulnerability evolve from crash to memory disclosure to arbitrary write?',
    prereq: 'C strings from Week 3; stack arguments and calling convention from Week 4; ability to read simple disassembly with objdump.',
    focus: ['6.1903'], projectPathway: 'S2 — Assembly, Stack Exploitation and Defences', resources: [],
    motivation: 'The Stanford format-string paper and OWASP guidance document how attacker-controlled format strings become leaks and writes (2001-era vulnerable programs still teach the pattern clearly).',
    objectives: [
      'Explain how variadic printf consumes stack/register arguments and why attacker-controlled formats break memory safety.',
      'Reproduce crash and memory-disclosure effects in a local toy program, then demonstrate the safe fix.',
      'Use compiler format warnings and tests to prevent the class of bug.',
    ],
    project: {
      title: 'Format-String Vulnerability Demonstration and Safe Logging Library',
      connection: 'Realizes the format-string failure progression from the Stanford/TESO paper in a local lab and replaces it with a safe logging API.',
      objective: 'Build a local vulnerable toy binary to demonstrate crash and leak mechanics, then design and test a safe formatting wrapper.',
      requirements: [
        'Create an authorized local toy program with an attacker-controlled format bug; demonstrate crash and controlled stack disclosure with debugger evidence.',
        'Implement a safe logging/formatting library that fixes the format string and validates arguments, with tests and compiler -Wformat integration.',
        'Write a report tracing the bug from calling convention to effect, and documenting how the safe API eliminates it without breaking legitimate formatting.',
      ],
      complexity: 'High. Requires calling-convention understanding, debugger skill and defensive API design.',
      knowledge: ['variadic arguments', 'printf format specifiers', 'stack disclosure', 'safe logging APIs'],
      deliverables: ['Local lab binary, build notes and debugger captures', 'Safe formatting library with tests and report'],
      success: ['Every described effect is reproduced locally and linked to assembly', 'Compiler warnings catch the original pattern and safe API tests cover format edge cases'],
      extensions: ['Add static-analysis checks for dangerous format use in a small codebase', 'Compare with modern C23/Python-style safe formatting patterns'],
    },
  },
  {
    week: 6, discipline: 'security', title: 'Reading assembly and reverse engineering compiled binaries',
    question: 'How do we recover a program\'s data flow and security checks from machine code when the source is unavailable?',
    prereq: 'C pointers and stack layout from Weeks 2–4; binary number representation; ability to run objdump/readelf and a disassembler locally.',
    focus: ['6.1903', 'ENGR 40M', 'CS106B'], projectPathway: 'S2 — Assembly, Stack Exploitation and Defences', resources: [],
    motivation: 'CS:APP Chapter 3 and modern binary analysis show that security properties must be understandable at machine level. Reverse engineering is a core skill in vulnerability research and verification.',
    objectives: [
      'Read compiler-generated x86-64 assembly for functions, branches, loops, structs and calls.',
      'Recover a hidden validation rule from a local compiled toy binary using static and dynamic analysis.',
      'Document recovered data flow and security checks with reproducible evidence.',
    ],
    project: {
      title: 'Stripped-Binary Reverse Engineering Report',
      connection: 'Applies CS:APP machine-code reading and pwn.college reverse-engineering practice to recover and document a binary’s validation logic.',
      objective: 'Analyse a set of authorized local CTF-style toy binaries, reconstruct their checks in C or pseudocode, and verify each reconstruction with inputs.',
      requirements: [
        'Build or use local vulnerable toy binaries; record disassembly, control-flow structure and data references for each check.',
        'Reconstruct validation logic in readable pseudocode and produce an input that passes each check, verifying dynamically in the local lab.',
        'Write a report separating static evidence, dynamic evidence and assumptions, with commands and outputs a reader can reproduce.',
      ],
      complexity: 'High. Requires assembly fluency, tooling discipline and precise technical documentation.',
      knowledge: ['x86-64 assembly', 'objdump/readelf', 'debuggers', 'control-flow reconstruction'],
      deliverables: ['Annotated disassembly and reconstructed pseudocode', 'Verified inputs and reproducible reverse-engineering report'],
      success: ['Reconstructed checks predict binary behaviour on fresh test inputs', 'Every claim is backed by a quoted instruction or debugger observation'],
      extensions: ['Add a small script to identify common validation patterns automatically', 'Compare compiler optimisation levels and explain changed assembly'],
    },
  },
  {
    week: 7, discipline: 'security', title: 'Stack canaries, ASLR and return-oriented programming',
    question: 'How do canaries and address randomisation change exploitation, and how does return-oriented programming bypass non-executable memory?',
    prereq: 'Assembly reading and stack frames from Weeks 4 and 6; ability to compile with hardening flags and inspect with checksec/readelf.',
    focus: ['6.1903', 'CS106B'], projectPathway: 'S2 — Assembly, Stack Exploitation and Defences', resources: [],
    motivation: 'Shacham (2007) introduced return-oriented programming and Cowan et al. (1998) introduced StackGuard. Together they frame the attacker–defender cycle that dominates modern memory-safety research.',
    objectives: [
      'Explain canary checks, ASLR entropy and why non-executable memory pushed attackers to code reuse.',
      'Build a local, authorized ROP proof-of-concept on a weakened toy binary and explain each gadget constraint.',
      'Document what canaries, ASLR and PIE do and do not prevent.',
    ],
    project: {
      title: 'Local ROP Gadget-Chain Lab with Mitigation Matrix',
      connection: 'Turns Shacham’s ROP analysis and Cowan’s StackGuard into a local lab with a measured mitigation matrix.',
      objective: 'Construct and document a working ROP chain against a deliberately weakened local toy binary, and measure its behaviour across hardening configurations.',
      requirements: [
        'Identify gadgets with local tooling and document register, memory and stack constraints for each gadget used in a toy chain.',
        'Build a reproducible local chain for a weakened binary only; run the same input against canary, ASLR and PIE variants and record failures.',
        'Write a report explaining the mechanism, the mitigation matrix and defensive lessons, with all artifacts kept local.',
      ],
      complexity: 'Very high. Requires assembly, gadget analysis, debugger work and rigorous lab discipline.',
      knowledge: ['ASLR', 'stack canaries', 'ROP gadget search', 'PIE and NX'],
      deliverables: ['Local lab binary/build notes and gadget documentation', 'Reproducible chain demonstration and mitigation matrix report'],
      success: ['Chain works reliably on the intentionally weakened local binary', 'Each mitigation variant failure is observed and explained from evidence'],
      extensions: ['Add a ret2libc comparison and explain symbol-resolution constraints', 'Evaluate control-flow integrity conceptually against the same chain'],
    },
  },
  {
    week: 8, discipline: 'security', title: 'Evaluating memory-safety mitigations: overhead, coverage and limits',
    question: 'What do stack canaries, FORTIFY_SOURCE, ASLR and control-flow integrity actually prevent, and what is their measured cost?',
    prereq: 'Weeks 1–7; ability to build C programs with hardening flags and time them; basic statistics from 6.100 Week 5.',
    focus: ['6.1903', '6.001', '6.100'], projectPathway: 'S2 — Assembly, Stack Exploitation and Defences', resources: [],
    motivation: 'Szekeres et al. (2013) survey memory-safety attacks and defences, while Abadi et al. (2005) formalize control-flow integrity. Measuring overhead and gaps is more credible than assuming mitigations are complete.',
    objectives: [
      'Map each mitigation to the attack steps it blocks and those it leaves open.',
      'Measure runtime and binary-size overhead for hardening flags on a reproducible benchmark.',
      'Evaluate coverage gaps such as data-only attacks and non-control-flow corruption.',
    ],
    project: {
      title: 'Hardening Overhead and Coverage Benchmark',
      connection: 'Operationalizes the Szekeres et al. survey and Abadi et al. CFI concepts with measured overhead and a coverage matrix.',
      objective: 'Build a reproducible C benchmark that measures performance and size costs of common hardening options and maps them against an attack taxonomy.',
      requirements: [
        'Build a mixed benchmark suite (allocation, string processing, numerical loops, recursion) and compile it under a matrix of hardening flags.',
        'Measure runtime, variance, binary size and observable protection effects; use repeated trials and report confidence intervals.',
        'Write a report with an attack-to-mitigation coverage matrix and an evidence-based recommendation for project defaults.',
      ],
      complexity: 'High. Requires build tooling, benchmarking statistics and security taxonomy reasoning.',
      knowledge: ['GCC sanitizers and hardening flags', 'CFI concepts', 'benchmark methodology', 'attack taxonomy'],
      deliverables: ['Benchmark harness and flag matrix scripts', 'Overhead measurements and mitigation coverage report'],
      success: ['Measurements are reproducible with confidence intervals', 'Coverage matrix entries are justified by cited source or experiment'],
      extensions: ['Add Clang CFI or sanitizer comparison where available', 'Test an allocator hardening feature and report observed behaviour'],
    },
  },
  {
    week: 9, discipline: 'security', title: 'Process isolation, permissions and sandboxing',
    question: 'How do operating-system isolation mechanisms restrict a process, and where do misconfigured sandboxes leak privilege?',
    prereq: 'Process and memory basics from Weeks 1–8; Linux command line; ability to create a local container or VM.',
    focus: ['6.001', '6.1903', '6.100'], projectPathway: 'S3 — System Isolation, Applied Cryptography and Timing Channels', resources: [],
    motivation: 'Saltzer & Schroeder (1975) established least privilege and protection principles, and Thompson (1984) showed trust boundaries are subtle. Sandboxes are only as strong as their configuration and kernel enforcement.',
    objectives: [
      'Explain user/kernel isolation, capabilities, namespaces and permission checks in Linux.',
      'Inspect a local sandbox configuration and demonstrate a deliberate misconfiguration leak in an isolated VM.',
      'Produce a hardening checklist grounded in least-privilege principles and test it.',
    ],
    project: {
      title: 'Local Sandbox Policy Audit and Isolation Test Suite',
      connection: 'Applies Saltzer & Schroeder’s least-privilege principles and Thompson’s trust lessons to a local Linux sandbox audit.',
      objective: 'Create a local VM/container lab that tests isolation boundaries, detects common misconfigurations and validates a hardened baseline.',
      requirements: [
        'Build local lab configurations (namespaces, users, permissions, mounts) and write tests that probe access to files, processes and network as intended.',
        'Introduce controlled misconfigurations in the local lab, observe privilege or data leaks, then apply and verify a hardened configuration.',
        'Write a report covering threat model, test evidence, residual risks and a practical least-privilege checklist.',
      ],
      complexity: 'High. Requires Linux systems knowledge, container/VM lab work and careful isolation testing.',
      knowledge: ['Linux permissions', 'namespaces and capabilities', 'least privilege', 'sandbox threat modelling'],
      deliverables: ['Local sandbox lab definitions and probe test suite', 'Hardening report and checklist with verified evidence'],
      success: ['Tests distinguish insecure and hardened local configurations', 'Report links each finding to a principle and a reproducible check'],
      extensions: ['Compare with seccomp filters or AppArmor profiles in the local lab', 'Audit a small open-source service container configuration and report safely'],
    },
  },
  {
    week: 10, discipline: 'security', title: 'Heap memory management and allocator misuse',
    question: 'How do malloc/free metadata and heap layout create exploitation primitives, and why are heap bugs less mechanical than stack overflows?',
    prereq: 'Pointers, structs and stack frames from S1–S2; C dynamic allocation (malloc/free); ability to run a local VM or container.',
    focus: ['6.1903', 'CS106B', '6.100'], projectPathway: 'S3 — System Isolation, Applied Cryptography and Timing Channels', resources: [],
    motivation: 'CS:APP Chapter 9 explains virtual memory and allocation, while Phrack’s “Once upon a free()” documents how allocator metadata turns heap bugs into primitives. Heap exploitation requires reasoning about allocator state and layout.',
    objectives: [
      'Explain heap chunk layout, free-list behaviour and why use-after-free and double-free are powerful.',
      'Reproduce a local heap bug in a weakened toy allocator or glibc lab and explain the state transitions.',
      'Compare heap and stack exploitation mechanics and state why heap work is less deterministic.',
    ],
    project: {
      title: 'Toy Allocator Heap Lab and Detector Tests',
      connection: 'Uses CS:APP allocation concepts and Once upon a free() to build a local toy allocator where heap corruption is observable and testable.',
      objective: 'Implement a simplified allocator with metadata, build deliberate local misuse cases and test sanitizer/detector responses.',
      requirements: [
        'Implement a toy free-list allocator in C with alignment, splitting and metadata, plus a test suite of valid allocation patterns.',
        'Create local misuse cases (use-after-free, double-free, overflow into metadata); observe behaviour under ASan/glibc checks and document what changes.',
        'Write a report analysing allocator state, determinism and detection limits compared with stack overflows.',
      ],
      complexity: 'Very high. Requires C memory management, allocator implementation, debugger and sanitizer evidence.',
      knowledge: ['heap chunk layout', 'free lists', 'use-after-free', 'double-free', 'ASan'],
      deliverables: ['Toy allocator implementation with tests', 'Misuse lab evidence and heap-vs-stack analysis report'],
      success: ['Allocator passes correctness tests and misuse cases are reproducible locally', 'Detector and debugger evidence matches the written explanation'],
      extensions: ['Add tcache-like size classes to the toy allocator and document changes', 'Test a local hardened allocator feature and report observed mitigations'],
    },
  },
  {
    week: 11, discipline: 'security', title: 'Hash functions, encoding and symmetric block ciphers',
    question: 'What security properties do hash functions and CBC-mode encryption promise, and how do encoding errors or padding oracles break them?',
    prereq: 'Bitwise operations and byte representation (6.1903 Week 1); Python bytes and functions (6.100); basic probability for guessing bounds.',
    focus: ['6.100', '6.1903'], projectPathway: 'S3 — System Isolation, Applied Cryptography and Timing Channels', resources: [],
    motivation: 'NIST FIPS 180-4 defines secure hash properties and Vaudenay (2002) showed padding oracles break CBC encryption. Cryptopals Set 1 demonstrates why encoding errors defeat otherwise sound primitives.',
    objectives: [
      'Explain collision, preimage and padding-oracle security properties and their limits.',
      'Implement or complete Cryptopals-style exercises in local Python and explain each failure mode.',
      'Build a constant-time-conscious, well-tested toy library and document why custom crypto is unsafe for production.',
    ],
    project: {
      title: 'Cryptopals-Style Attack Lab and Authenticated-Encryption Comparison',
      connection: 'Applies Vaudenay’s padding-oracle analysis and FIPS hash properties to a local set of exercises and a defensive comparison.',
      objective: 'Complete a curated local Cryptopals-style lab on encoding and CBC behaviour, then demonstrate why authenticated encryption is required.',
      requirements: [
        'Implement a local toy CBC encrypt/decrypt and padding-oracle demonstration on synthetic data, with tests for correct padding and error handling.',
        'Complete Cryptopals Set 1-style exercises locally and write explanations of each attack and the property violated.',
        'Compare with a standard library AEAD construction in a short report; state clearly that the toy implementation is educational and not production-safe.',
      ],
      complexity: 'High. Requires byte-level reasoning, careful implementation and security-property analysis.',
      knowledge: ['hash properties', 'CBC mode and padding', 'padding oracle attacks', 'AEAD compared with CBC'],
      deliverables: ['Local lab code and solved-exercise notes', 'Comparison report separating toy/educational code from production-safe crypto'],
      success: ['All local tests and attacks work only on toy data with documented steps', 'Report explains the violated property and the defensive remedy precisely'],
      extensions: ['Add a timing-safe MAC comparison exercise locally', 'Audit a small open-source crypto usage pattern for padding or encoding mistakes'],
    },
  },
  {
    week: 12, discipline: 'security', title: 'Public-key cryptography: RSA from number theory to implementation pitfalls',
    question: 'How do RSA and Diffie–Hellman work, and which implementation mistakes break them in practice?',
    prereq: 'Modular arithmetic and large integers in Python; the idea of public/private keys; Week 11 hashing context for signatures and padding.',
    focus: ['6.100', 'Math 1A/1B', '6.1903'], projectPathway: 'S3 — System Isolation, Applied Cryptography and Timing Channels', resources: [],
    motivation: 'Diffie & Hellman (1976) and Rivest, Shamir & Adleman (1978) founded public-key cryptography; RFC 8017 specifies RSA padding, where implementation mistakes have real consequences.',
    objectives: [
      'Explain RSA key generation, encryption/signatures and Diffie–Hellman from modular arithmetic.',
      'Implement a small educational toy RSA and demonstrate classic pitfalls such as small messages, bad padding and shared factors.',
      'Relate implementation requirements to RFC 8017 and explain why standard libraries are mandatory in practice.',
    ],
    project: {
      title: 'Toy RSA and Diffie–Hellman Pitfall Lab',
      connection: 'Turns the original RSA and Diffie–Hellman papers and RFC 8017 into a local educational implementation with controlled pitfall demonstrations.',
      objective: 'Build a small Python toy RSA/Diffie–Hellman lab with number-theory tests and documented failure cases on synthetic keys only.',
      requirements: [
        'Implement modular exponentiation, key generation for small educational keys and tests for correctness and edge cases.',
        'Demonstrate pitfalls on toy keys (no padding, reused nonce or shared factor scenario) and explain each mathematical reason.',
        'Write a report comparing the toy lab with RFC 8017 practice and listing rules for safe use of real libraries.',
      ],
      complexity: 'High. Requires number theory, careful implementation and security-reasoning discipline.',
      knowledge: ['modular arithmetic', 'RSA', 'Diffie–Hellman', 'padding schemes'],
      deliverables: ['Toy cryptography lab with tests', 'Pitfall demonstration notes and RFC 8017 comparison report'],
      success: ['Mathematical correctness tests pass; pitfalls are reproduced only on toy keys', 'Report clearly forbids using toy crypto for real secrets'],
      extensions: ['Add small-message broadcast or common-modulus demonstration on synthetic data', 'Compare textbook RSA with a standard library OAEP call in a test vector check'],
    },
  },
  {
    week: 13, discipline: 'security', title: 'Timing side channels and constant-time reasoning',
    question: 'Can a program\'s running time leak secret data, and how do we measure a timing signal above noise?',
    prereq: 'Week 12 RSA modular exponentiation; basic statistics (mean/median/variance); Python timing and plotting; understanding of memory hierarchy from CS:APP.',
    focus: ['6.1903', 'ENGR 40M', '3.091'], projectPathway: 'S3 — System Isolation, Applied Cryptography and Timing Channels', resources: [],
    motivation: 'Kocher (1996) showed that timing leaks secret keys in real implementations. CS:APP Chapters 5–6 explain the performance and memory-hierarchy sources of timing variation.',
    objectives: [
      'Explain how secret-dependent branches and memory accesses create timing signals.',
      'Design a statistically rigorous timing measurement on local synthetic code and distinguish signal from noise.',
      'Rewrite a toy secret-dependent function in constant-time style and verify improvements with measurements.',
    ],
    project: {
      title: 'Local Timing-Side-Channel Measurement and Constant-Time Refactor',
      connection: 'Applies Kocher’s timing-attack methodology to a local toy secret-dependent operation and tests a constant-time replacement.',
      objective: 'Build a reproducible timing experiment that detects a synthetic timing leak above machine noise, then verifies a constant-time refactor.',
      requirements: [
        'Implement a local toy function with secret-dependent control flow or memory access and a constant-time-style alternative; ensure no real secrets are used.',
        'Design repeated interleaved measurements with medians/quantiles and confidence checks; report signal, noise and sample-size requirements.',
        'Write a report explaining the source of leakage in compiler/assembly terms and honestly stating measurement limits and platform caveats.',
      ],
      complexity: 'Very high. Requires statistics, performance measurement, assembly reading and careful experimental controls.',
      knowledge: ['timing side channels', 'constant-time coding principles', 'statistical significance', 'CPU noise sources'],
      deliverables: ['Local benchmark and analysis scripts', 'Measured leak report and constant-time refactor evidence'],
      success: ['Measurement protocol distinguishes leak and fixed versions reproducibly', 'Report separates demonstrated local effect from general claims about hardware'],
      extensions: ['Inspect generated assembly for branches and vectorisation differences', 'Test one compiler flag change and report its effect on timing variation'],
    },
  },
  {
    week: 14, discipline: 'security', title: 'Microarchitectural attacks: cache timing, Meltdown and Spectre',
    question: 'How do speculative execution and shared caches leak data across isolation boundaries, and what do published evaluations show about mitigations?',
    prereq: 'Memory hierarchy and cache basics; assembly reading; Week 13 timing experiments; ability to run controlled measurements on a local machine.',
    focus: ['6.100', '6.1903', 'ENGR 40M'], projectPathway: 'S4 — Reproducible Security Evaluation, Microarchitecture and Paper Draft', resources: [],
    motivation: 'Kocher et al. (2019), Lipp et al. (2018) and Gruss et al. (2016) established speculative-execution and cache attacks; the literature also shows mitigations trade security against performance.',
    objectives: [
      'Explain speculation, cache state and Flush+Reload mechanics from the published papers.',
      'Reproduce a safe local cache-timing measurement or a published hardware-feature probe without targeting other users’ data.',
      'Summarise published mitigation evaluations and identify what they do and do not cover.',
    ],
    commonMistakes: ['Attempting to attack systems or data you do not own', 'Claiming a Spectre exploit from a simple timing plot'],
    project: {
      title: 'Local Cache-Timing Measurement Study and Mitigation Literature Review',
      connection: 'Builds on Kocher, Lipp, Gruss and the Week 13 timing protocol to measure a local cache effect and review published mitigation evidence.',
      objective: 'Produce a local, harmless cache-timing experiment on your own synthetic data plus a rigorous literature review of microarchitectural mitigations and their limits.',
      requirements: [
        'Implement a safe local memory-access timing experiment using synthetic data only, with repeated trials, cache-size sweeps and statistical controls.',
        'Compare your measurements with the Flush+Reload paper’s claims within the limits of your hardware; document platform differences.',
        'Write a critical review of Spectre/Meltdown mitigation evaluations, separating measured data from vendor claims and open questions.',
      ],
      complexity: 'Very high. Requires systems knowledge, experimental rigour and careful ethical boundaries.',
      knowledge: ['CPU caches', 'speculative execution', 'Flush+Reload', 'mitigation evaluation'],
      deliverables: ['Local synthetic timing experiment code and data', 'Measurement report and mitigation literature review'],
      success: ['Experiment never accesses non-synthetic or other-user data', 'Claims are bounded by measured platform evidence and cited papers'],
      extensions: ['Test whether a mitigation-relevant configuration change is visible in your local timing data', 'Replicate a published cache-probe pattern on synthetic data and report differences'],
    },
  },
  {
    week: 15, discipline: 'security', title: 'Security research report, reproducible artifact and responsible disclosure',
    question: 'What can you claim from your security experiments, what must stay local, and how should findings be documented and disclosed responsibly?',
    prereq: 'All S1–S4 artifacts, labs and CTF write-ups; threat models; timing measurements from Weeks 13–14.',
    focus: ['6.001', '6.100', '6.1903'], projectPathway: 'S4 — Reproducible Security Evaluation, Microarchitecture and Paper Draft', resources: [],
    motivation: 'Szekeres et al. (2013) model the memory-safety arms race and responsible disclosure norms determine how defensive findings reach vendors and users safely. Clear claims and reproducible artifacts are the standard.',
    objectives: [
      'Assemble a clean reproducibility artifact for a security experiment with ethics and scope notes.',
      'Write a security research report with threat model, method, evidence, limitations and responsible-disclosure plan.',
      'Run a peer-review/red-team check on your own claims and record every correction.',
    ],
    project: {
      title: 'Security Research Artifact and Responsible-Disclosure Dossier',
      connection: 'Synthesizes S1–S4 into a publication-style artifact while enforcing local-only experiments and responsible disclosure practice.',
      objective: 'Package one complete defensive security investigation with reproducible local artifacts, a paper draft and a disclosure decision record.',
      requirements: [
        'Package code, environment, synthetic test data, build commands and expected outputs; verify from a clean VM without real or third-party secrets.',
        'Write a security paper draft covering threat model, related work, method, results, defensive recommendations and limitations.',
        'Run an independent replication check and a disclosure review; document what remains local, what could be shared publicly, and why.',
      ],
      complexity: 'Very high. Requires synthesis of all earlier labs, writing quality and ethical judgment.',
      knowledge: ['reproducible security artifacts', 'threat modelling', 'responsible disclosure', 'peer review'],
      deliverables: ['Reproducible local artifact with clean-run verification', 'Security paper draft and disclosure decision record'],
      success: ['An independent reader can reproduce the defensive result locally', 'No claim exceeds evidence and no real system or secret is targeted'],
      extensions: ['Prepare a defensive conference poster or talk proposal', 'Contribute a responsible fix or test case to an open-source project with permission'],
    },
  },
];
