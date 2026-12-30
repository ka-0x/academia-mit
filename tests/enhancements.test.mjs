import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { researchFromSources } from '../src/lib/research.ts';
import { PLAN_SEEDS } from '../src/lib/research-plans.ts';
import { notificationUrlFor } from '../src/lib/notification-routes.ts';
import {
  academicReview,
  emptyTaskState,
  masteryLevel,
  submitTask,
  tasksFromResearch,
} from '../src/lib/tasks.ts';

const ics = fs.readFileSync(new URL('../content/calendar/early-spring-2027-study-plan.ics', import.meta.url), 'utf8');
const records = researchFromSources([{ id: 'study-plan', ics }]);
const tasks = tasksFromResearch(records);

test('every research record has a complete research-learning plan', () => {
  assert.equal(PLAN_SEEDS.length, 30, '15 quantitative and 15 security weekly questions');
  assert.equal(new Set(records.map((r) => r.id)).size, records.length);
  for (const record of records) {
    assert.ok(record.plans.length >= 1, `missing plan for ${record.id}`);
    for (const plan of record.plans) {
      assert.ok(plan.motivation.length > 40, `motivation ${record.id}`);
      assert.ok(plan.objectives.length >= 2, `objectives ${record.id}`);
      assert.ok(plan.prerequisites.essential.length > 0, `prerequisites ${record.id}`);
      assert.ok(plan.competencies.length >= 3, `competencies ${record.id}`);
      assert.ok(plan.connections.length >= 1, `connections ${record.id}`);
      assert.ok(plan.deliverables.length >= 3, `deliverables ${record.id}`);
      assert.ok(plan.projects.length >= 1, `projects ${record.id}`);
      for (const project of plan.projects) {
        assert.ok(project.title && project.researchConnection && project.objective, `project fields ${record.id}`);
        assert.ok(project.technicalRequirements.length >= 3);
        assert.ok(project.expectedComplexity.length > 0);
        assert.ok(project.requiredKnowledge.length >= 2);
        assert.ok(project.deliverables.length >= 2);
        assert.ok(project.successCriteria.length >= 2);
        assert.ok(project.extensions.length >= 2);
        assert.equal(project.stages.length, 3);
      }
      assert.ok(plan.rubric.dimensions.length >= 5, `rubric ${record.id}`);
      assert.ok(plan.rubric.partialMastery && plan.rubric.mastery && plan.rubric.notYet);
      assert.ok(plan.rubric.commonMistakes.length >= 2);
      assert.match(plan.sourceNote, /not claims of novel research/i);
      // References come from the actual programme bibliography and are traceable.
      assert.ok(plan.references.length >= 1, `references ${record.id}`);
      assert.ok(plan.references.every((r) => /^https?:\/\//.test(r.url)), `source url ${record.id}`);
    }
  }
  // Reviews cover both weekly research questions.
  const review = records.find((r) => r.discipline === 'review');
  assert.ok(review && review.plans.length === 2);
});

test('every notification kind resolves to its correct route family', () => {
  const recordIds = new Set(records.map((r) => r.id));
  const classSlugs = new Set(['6-100a', '6-001', '6-1903', '8-012', '3-091', 'engr-40m', 'cs106b', 'esd-051j', 'math-1a1b-precalculus', '24-00']);
  const cases = [
    ['class', { courseSlug: '6-100a' }],
    ['due', { courseSlug: 'engr-40m' }],
    ['exam', { courseSlug: '6-1903' }],
    ['study', { courseSlug: '6-100a' }],
    ['deadline', {}],
    ['quant', { researchId: 'study-2027-01-04-2' }],
    ['security', { researchId: 'study-2027-01-04-3' }],
    ['review', { researchId: 'study-2027-01-10-89' }],
    ['project', { projectSlug: 'cache-aware-matrix-kernel' }],
  ];
  for (const [kind, ctx] of cases) {
    const url = notificationUrlFor(kind, ctx);
    const path = url.split('#')[0];
    if (['quant', 'security', 'review'].includes(kind)) {
      assert.ok(path.startsWith('/research/programme/'), `${kind} -> ${url}`);
      assert.ok(recordIds.has(path.slice('/research/programme/'.length)), `missing research page for ${url}`);
    } else if (['class', 'due', 'exam', 'study'].includes(kind)) {
      assert.ok(classSlugs.has(path.slice('/classes/'.length)), `missing class page for ${url}`);
    } else if (kind === 'project') {
      assert.ok(path.startsWith('/projects/'), `${kind} -> ${url}`);
    } else {
      assert.equal(url, '/curriculum#calendar');
    }
  }
  // A class study event without a matching class falls back to the calendar, never a research page.
  assert.equal(notificationUrlFor('study', {}), '/curriculum#calendar');
  assert.equal(notificationUrlFor('class', {}), '/curriculum#calendar');
});

test('mastery levels and academic review distinguish opening, submitting and mastery', () => {
  const researchTask = tasks.find((t) => t.kind === 'research');
  assert.ok(researchTask);
  const now = new Date('2026-12-28T12:00:00Z');
  let state = emptyTaskState();
  assert.equal(masteryLevel(researchTask, state, now), 'not-started');
  state = { ...state, statuses: { [researchTask.id]: 'in-progress' } };
  assert.equal(masteryLevel(researchTask, state, now), 'in-progress');
  // A weak submission needs improvement and stays outstanding.
  const weak = submitTask(state, researchTask, 'short answer with no evidence', now);
  state = weak.state;
  assert.equal(masteryLevel(researchTask, state, now), 'needs-improvement');
  let review = academicReview(tasks, state, now);
  assert.ok(review.needsRevision.some((v) => v.task.id === researchTask.id));
  assert.ok(review.incompleteResearch.some((v) => v.task.id === researchTask.id));
  assert.ok(review.weakAreas.length > 0);
  assert.ok(review.recommendations.length > 0);
  // A complete evidence-rich submission that passes at >=90% is mastered.
  const fence = '\u0060\u0060\u0060';
  const body = [
    'Detailed research answer with derivation and findings. '.repeat(20),
    'Findings: the experiment output shows convergence. Table of data and output below.',
    'Limitations: assumptions and scope are stated. Uncertain cases remain.',
    `${fence}python\nprint("checked")\n${fence}`,
    'Reference: https://doi.org/10.1145/103162.103163',
  ].join('\n\n');
  const strong = submitTask(state, researchTask, body, now);
  state = strong.state;
  assert.equal(strong.report.passed, true, JSON.stringify(strong.report));
  assert.ok(strong.report.score >= 90);
  assert.equal(masteryLevel(researchTask, state, now), 'mastered');
  review = academicReview(tasks, state, now);
  assert.ok(review.masteryCounts.mastered >= 1);
  assert.ok(!review.incompleteResearch.some((v) => v.task.id === researchTask.id));
});
