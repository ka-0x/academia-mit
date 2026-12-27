import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  RUBRICS,
  assessText,
  canTransition,
  currentStreak,
  effectiveStatus,
  emptyTaskState,
  exemptTask,
  filterTaskViews,
  heatmap,
  outstandingTasks,
  performanceStats,
  submitTask,
  taskNotifications,
  taskView,
  tasksFromClasses,
  tasksFromResearch,
  transitionStatus,
  weeklySummary,
} from '../src/lib/tasks.ts';
import { parseIcs } from '../src/lib/ics.ts';
import { researchFromSources, researchIdFromUid, researchRecordFromEvent } from '../src/lib/research.ts';

const ics = fs.readFileSync(new URL('../content/calendar/early-spring-2027-study-plan.ics', import.meta.url), 'utf8');
const records = researchFromSources([{ id: 'study-plan', ics }]);
const researchTasks = tasksFromResearch(records);

const classFixture = [
  {
    slug: '6-100a',
    code: '6.100',
    title: 'Intro to CS',
    term: 'Early Spring 2027',
    weeks: [
      {
        number: 1,
        entries: [
          { date: '2026-12-28', kind: 'lecture', number: 1, title: 'Intro, Objects, Variables, Branching', readings: '2.1-2.4', links: { slides: 'https://example.com/slides.pdf', fingerExercise: 'https://example.com/fx' } },
          { date: '2026-12-28', kind: 'pset', label: 'Pset 1 released after class', link: 'https://example.com/ps1' },
          { date: '2027-01-03', kind: 'note', label: 'Pset 1 due (11:59 PM)' },
          { date: '2026-12-29', kind: 'note', label: 'First day of office hours' },
          { date: '2027-01-08', kind: 'exam', title: 'Quiz 1 (9:30-10:00 AM)' },
        ],
      },
    ],
  },
];
const classTasks = tasksFromClasses(classFixture);
const allTasks = [...classTasks, ...researchTasks];
const taskBySuffix = (suffix) => allTasks.find((t) => t.id.endsWith(suffix));
const lecture = taskBySuffix(':lecture');
const fx = taskBySuffix(':finger-exercise');
const due = classTasks.find((t) => t.title.includes('due'));
const researchTask = researchTasks[0];

test('ICS parser keeps custom X- properties', () => {
  const parsed = parseIcs(ics, { expandFrom: Date.parse('2026-11-01T00:00:00Z'), expandTo: Date.parse('2027-07-01T00:00:00Z'), maxPerEvent: 1000 });
  const quant = parsed.events.find((e) => e.xProps?.['X-STUDY-KIND'] === 'quant-research');
  assert.ok(quant);
  assert.ok(quant.xProps['X-RESEARCH-PROJECT'].length > 0);
  assert.ok(quant.xProps['X-RESEARCH-DISCIPLINE'] === 'quant');
});

test('every scheduled research session becomes a research record with real content', () => {
  assert.equal(records.length, 210);
  assert.equal(records.filter((r) => r.discipline === 'quant').length, 90);
  assert.equal(records.filter((r) => r.discipline === 'security').length, 90);
  assert.equal(records.filter((r) => r.discipline === 'review').length, 30);
  assert.equal(new Set(records.map((r) => r.id)).size, records.length);
  const first = records[0];
  assert.ok(first.question.length > 20, 'question text present');
  assert.ok(first.objectives.length > 0);
  assert.ok(first.resources.length > 0, 'resources present');
  assert.ok(first.resources.every((r) => r.url.startsWith('http')), 'resource URLs present');
  assert.ok(first.url.startsWith('/research/programme/'));
  assert.match(first.uid, /^study-\d{4}-\d{2}-\d{2}-\d+@/);
  assert.ok(first.criteria.length > 0);
  // Only research events become records.
  assert.equal(researchRecordFromEvent({ uid: 'x', summary: 'Deep Study — 6.100', description: '', location: '', start: '2026-12-28T04:00:00.000Z', end: '2026-12-28T05:00:00.000Z', allDay: false, xProps: { 'X-STUDY-KIND': 'deep-study' } }), null);
});

test('research records keep stable IDs linked to the calendar UID', () => {
  assert.equal(researchIdFromUid('study-2026-12-28-2@francis-nyoro'), 'study-2026-12-28-2');
  assert.equal(researchTask.id, `research:${records[0].uid}`);
  assert.equal(researchTask.workspaceUrl, records[0].url);
  assert.equal(researchTask.scheduledDate, records[0].start.slice(0, 10));
  // Re-parsing the same source gives the same IDs, so notes can be preserved.
  const again = researchFromSources([{ id: 'study-plan', ics }]);
  assert.deepEqual(again.map((r) => r.id), records.map((r) => r.id));
});

test('class schedules generate lecture, finger exercise, pset and exam tasks with direct workspace links', () => {
  assert.ok(lecture && fx && due);
  assert.equal(lecture.kind, 'lecture');
  assert.equal(lecture.course, '6.100');
  assert.equal(lecture.workspaceUrl.startsWith('/classes/6-100a#activity-w01-lecture-01-'), true);
  assert.equal(fx.kind, 'exercise');
  assert.equal(fx.workspaceUrl, lecture.workspaceUrl);
  assert.equal(due.kind, 'pset');
  assert.equal(due.workspaceUrl.startsWith('/classes/6-100a#activity-'), true);
  // The administrative office-hours note and the release note do not become tasks.
  assert.equal(classTasks.some((t) => t.title.includes('office hours')), false);
  assert.equal(classTasks.some((t) => t.title.includes('Quiz 1') && t.kind === 'exam'), true);
  // Comments like "released after class" are not due-date tasks.
  assert.equal(classTasks.filter((t) => t.title.includes('released')).every((t) => t.kind === 'pset'), true);
  // Scheduled start and formal deadline are separate fields.
  assert.notEqual(lecture.start, lecture.deadline);
  // Finger exercises are separate tasks from their lecture.
  assert.notEqual(fx.id, lecture.id);
});

test('rubrics vary by activity type and thresholds follow defaults', () => {
  assert.notEqual(RUBRICS['lecture-notes'].passThreshold, RUBRICS['research-deliverable'].passThreshold);
  assert.equal(RUBRICS['lecture-notes'].passThreshold, 80);
  assert.equal(RUBRICS['problem-set'].passThreshold, 85);
  assert.equal(RUBRICS['research-deliverable'].passThreshold, 85);
  assert.equal(RUBRICS['exam-mastery'].passThreshold, 90);
  assert.ok(RUBRICS['exercise-code'].criteria.some((c) => c.id === 'code' && c.mandatory));
  assert.ok(RUBRICS['research-deliverable'].criteria.some((c) => c.id === 'findings' && c.mandatory));
  assert.notDeepEqual(RUBRICS['mathematics'].criteria.map((c) => c.id), RUBRICS['lecture-notes'].criteria.map((c) => c.id));
});

test('rule check enforces mandatory criteria even with a high total from other criteria', () => {
  const codeTask = allTasks.find((t) => t.kind === 'exercise');
  // Long explanation but no code block: mandatory "code" fails.
  const report = assessText(codeTask, 'This is a long explanation of my approach and design reasoning. '.repeat(12));
  assert.equal(report.passed, false);
  assert.equal(report.mandatorySatisfied, false);
  assert.equal(report.verificationMethod, 'automated-rule-check');
  assert.match(report.limitations, /NOT executed|not executed|not.*executed/i);
});

test('submission that fails goes to revision-required, then resubmission passes and completes', () => {
  let s = emptyTaskState();
  const before = new Date('2026-12-28T08:00:00Z');
  assert.equal(effectiveStatus(lecture, s, before), 'available');
  const body = '## Branching\n\nBecause programs need decisions, an if statement checks a condition. Example: if x > 2: print(x). Check: test x=1 and x=3.\n\nA variable means a name bound to a value. '.repeat(4);
  const first = submitTask(s, lecture, body, before);
  assert.equal(first.report.passed, true, 'complete notes pass the lecture rubric');
  assert.equal(effectiveStatus(lecture, first.state, before), 'completed');
  assert.equal(first.state.submissions.length, 1);
  assert.equal(first.state.submissions[0].attempt, 1);
  assert.ok(first.state.logs.some((l) => l.type === 'assessment-passed'));
  assert.ok(first.state.logs.some((l) => l.type === 'task-completed'));

  // Failed attempt
  const bad = submitTask(s, lecture, 'too short', before);
  assert.equal(bad.report.passed, false);
  assert.equal(effectiveStatus(lecture, bad.state, before), 'revision-required');
  assert.ok(bad.state.logs.some((l) => l.type === 'revision-requested'));
  // Attempts are preserved, never overwritten.
  const second = submitTask(bad.state, lecture, body, before);
  assert.equal(second.attempt, 2);
  assert.equal(second.state.submissions.filter((x) => x.taskId === lecture.id).length, 2);
  assert.equal(second.state.submissions[0].body, 'too short');
  assert.equal(effectiveStatus(lecture, second.state, before), 'completed');
});

test('empty submission is refused and opening a task does not complete it', () => {
  const s = emptyTaskState();
  assert.throws(() => submitTask(s, lecture, '   '));
  const now = new Date('2026-12-28T08:00:00Z');
  let next = transitionStatus(s, lecture.id, 'available', 'in-progress', now);
  assert.equal(effectiveStatus(lecture, next, now), 'in-progress');
  assert.notEqual(effectiveStatus(lecture, next, now), 'completed');
  assert.notEqual(effectiveStatus(lecture, emptyTaskState(), now), 'completed');
});

test('task state machine rejects invalid transitions', () => {
  assert.equal(canTransition('upcoming', 'available'), true);
  assert.equal(canTransition('available', 'in-progress'), true);
  assert.equal(canTransition('submitted', 'under-assessment'), true);
  assert.equal(canTransition('under-assessment', 'completed'), true);
  assert.equal(canTransition('under-assessment', 'revision-required'), true);
  assert.equal(canTransition('completed', 'in-progress'), false);
  assert.equal(canTransition('available', 'completed'), false);
  assert.equal(canTransition('overdue', 'completed'), false);
  assert.throws(() => transitionStatus(emptyTaskState(), lecture.id, 'available', 'completed'));
});

test('overdue tasks persist across weeks and months and new tasks do not clear them', () => {
  const now = new Date('2027-03-15T12:00:00Z');
  const state = emptyTaskState();
  const view = taskView(lecture, state, now);
  assert.equal(view.status, 'overdue');
  assert.ok(view.overdueDays > 60);
  const out = outstandingTasks(allTasks, state, now);
  assert.ok(out.some((v) => v.task.id === lecture.id));
  assert.ok(out.some((v) => v.task.id === researchTask.id));
  // Even if a later task is completed, the old one remains outstanding.
  const done = submitTask(state, researchTask, '## Findings\n\nBecause ... result found. '.repeat(20) + '\n```\nx=1\n```\nLimitations: small sample. https://example.com/ref', now);
  const out2 = outstandingTasks(allTasks, done.state, now);
  assert.equal(out2.some((v) => v.task.id === researchTask.id), false);
  assert.equal(out2.some((v) => v.task.id === lecture.id), true);
});

test('completed and exempted tasks produce no outstanding reminders', () => {
  const now = new Date('2026-12-28T08:00:00Z');
  const s = emptyTaskState();
  let next = submitTask(s, lecture, '## Notes\n\nBecause it means a name. Example: x = 1. Check x = 2? '.repeat(8), now).state;
  assert.equal(taskNotifications([lecture], next, now).length, 0);
  const exempted = exemptTask(s, lecture, 'Approved reschedule: travel', now);
  assert.equal(effectiveStatus(lecture, exempted, now), 'excused');
  assert.equal(taskNotifications([lecture], exempted, now).length, 0);
  assert.ok(exempted.logs.some((l) => l.type === 'task-exempted'));
  assert.throws(() => exemptTask(s, lecture, '   '));
});

test('revision-required notification links directly to the task workspace', () => {
  const now = new Date('2026-12-28T08:00:00Z');
  const bad = submitTask(emptyTaskState(), lecture, 'short', now);
  const notes = taskNotifications([lecture], bad.state, now);
  const rev = notes.find((n) => n.kind === 'revision');
  assert.ok(rev);
  assert.equal(rev.url, lecture.workspaceUrl);
  assert.match(rev.message, /%|rubric/);
  // Same workspace URL as the task, even after the calendar date is in the past.
  const later = taskNotifications([lecture], bad.state, new Date('2027-02-01T10:00:00Z'));
  assert.equal(later.find((n) => n.kind === 'revision').url, lecture.workspaceUrl);
});

test('overdue notification is daily, idempotent and links to the workspace', () => {
  const day1 = new Date('2027-01-05T08:00:00Z');
  const day2 = new Date('2027-01-06T08:00:00Z');
  const s = emptyTaskState();
  const n1 = taskNotifications([lecture], s, day1).filter((n) => n.kind === 'overdue');
  const n1b = taskNotifications([lecture], s, day1).filter((n) => n.kind === 'overdue');
  const n2 = taskNotifications([lecture], s, day2).filter((n) => n.kind === 'overdue');
  assert.equal(n1.length, 1);
  assert.equal(n1[0].id, n1b[0].id);
  assert.notEqual(n1[0].id, n2[0].id);
  assert.equal(n1[0].url, lecture.workspaceUrl);
  assert.equal(researchTask.workspaceUrl.startsWith('/research/programme/'), true);
  const rn = taskNotifications([researchTask], s, new Date('2027-01-10T08:00:00Z'));
  assert.ok(rn.some((n) => n.url === researchTask.workspaceUrl));
});

test('research submission requires findings, substance and limitations for a pass', () => {
  const now = new Date('2026-12-28T10:00:00Z');
  const weak = submitTask(emptyTaskState(), researchTask, 'I read the paper. It was interesting and I learned a lot about the topic.'.repeat(4), now);
  assert.equal(weak.report.passed, false);
  const strong = [
    '## Research question', researchTask.description,
    '## Findings', 'We computed the error for many random samples and found a relative error of 2.1e-16, which matches theory. The derivation confirms this result because the bound depends on machine epsilon. This conclusion holds under the stated assumptions and was observed across all test cases in the experiment.',
    '## Evidence', '```python\nprint(1)\n```\nRaw output table: n=100 -> error 1e-15.',
    '## Limitations', 'Assumption: only double precision. Limitation: small sample, not covered: float32.',
    '## References', 'https://doi.org/10.1145/103162.103163',
  ].join('\n\n');
  const ok = submitTask(emptyTaskState(), researchTask, strong, now);
  assert.equal(ok.report.passed, true);
  assert.equal(ok.report.mandatorySatisfied, true);
  assert.equal(ok.state.submissions[0].report.verificationMethod, 'automated-rule-check');
});

test('performance stats, on-time rate, streak and heatmap use real logs only', () => {
  const now = new Date('2027-01-02T12:00:00Z');
  let s = emptyTaskState();
  assert.equal(performanceStats(allTasks, s, now).passRate, null);
  assert.equal(currentStreak(s, now), 0);
  const passBody = '## Notes\n\nBecause it means a name. Example: x = 1. Check x = 2? '.repeat(8);
  const r1 = submitTask(s, lecture, passBody, new Date('2027-01-01T10:00:00Z'));
  s = r1.state;
  const successful = allTasks.find((t) => t.id === researchTask.id) ?? researchTask;
  const res = submitTask(s, successful, '## Findings\n\nfound result because test\n```\ncode\n```\nLimitations: assumptions. https://example.com '.repeat(12), new Date('2027-01-02T09:00:00Z'));
  s = res.state;
  const stats = performanceStats(allTasks, s, now);
  assert.equal(stats.totalAttempts, 2);
  assert.equal(stats.passedAttempts, 2);
  assert.equal(stats.passRate, 100);
  assert.equal(stats.completed, 2);
  assert.equal(currentStreak(s, now), 2);
  const heat = heatmap(s, now, 7);
  assert.equal(heat.length, 7);
  assert.equal(heat.reduce((n, c) => n + c.count, 0), 4);
  assert.ok(stats.scheduled > stats.completed);
});

test('filters and weekly summary use saved records', () => {
  const now = new Date('2027-01-02T12:00:00Z');
  const out = outstandingTasks(allTasks, emptyTaskState(), now);
  const onlyMath = filterTaskViews(out, { kind: 'research' });
  assert.ok(onlyMath.length > 0 && onlyMath.every((v) => v.task.kind === 'research'));
  const firstCourse = filterTaskViews(out, { course: '6-100a' });
  assert.ok(firstCourse.length > 0 && firstCourse.every((v) => v.task.courseSlug === '6-100a'));
  const summary = weeklySummary(allTasks, emptyTaskState(), now);
  assert.equal(summary.outstanding, out.length);
  assert.match(summary.text, /outstanding task/);
});
