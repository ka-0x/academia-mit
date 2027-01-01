import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JOURNEY_STATE_VERSION,
  MASTERY_CRITERIA,
  MILESTONE_REQUIREMENTS,
  allRequirementsChecked,
  canMarkCompleted,
  canMarkMastered,
  computeStats,
  dayCompletionPercent,
  dayStatus,
  dayTitleFor,
  dedupeEvents,
  defaultMilestoneProgress,
  groupEventsByDate,
  nairobiDateOf,
  normalizeState,
  themeForDay,
  transitionMilestone,
  updateMilestoneFields,
} from '../src/lib/journey.ts';

function makeDay(date, milestones) {
  return { date, dayNumber: 1, title: 'Day 1', theme: 't', milestones };
}

const ms = (id) => ({ id, uid: id, title: id, category: 'coursework', start: '2027-01-04T03:00:00Z', end: '2027-01-04T04:00:00Z', timeLabel: '06:00-07:00' });

test('default milestone progress has unchecked requirements and mastery', () => {
  const p = defaultMilestoneProgress();
  assert.equal(p.status, 'not-started');
  for (const r of MILESTONE_REQUIREMENTS) assert.equal(p.requirements[r.id], false);
  for (const c of MASTERY_CRITERIA) assert.equal(p.masteryChecks[c.id], false);
});

test('cannot mark completed until all requirements checked', () => {
  let s = { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
  const id = 'm1';
  s = updateMilestoneFields(s, id, { requirements: { attend: true } });
  assert.throws(() => transitionMilestone(s, id, 'completed-awaiting', '2027-01-04T00:00:00Z'));
  // check all
  for (const r of MILESTONE_REQUIREMENTS) s = updateMilestoneFields(s, id, { requirements: { [r.id]: true } });
  const s2 = transitionMilestone(s, id, 'completed-awaiting', '2027-01-04T00:00:00Z');
  const p = s2.milestones[id];
  assert.equal(p.status, 'completed-awaiting');
});

test('cannot mark mastered without mastery criteria and reflection', () => {
  let s = { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
  const id = 'm1';
  for (const r of MILESTONE_REQUIREMENTS) s = updateMilestoneFields(s, id, { requirements: { [r.id]: true } });
  s = transitionMilestone(s, id, 'completed-awaiting', '2027-01-04T00:00:00Z');
  assert.throws(() => transitionMilestone(s, id, 'mastered', '2027-01-04T00:00:00Z'));
  for (const c of MASTERY_CRITERIA) s = updateMilestoneFields(s, id, { masteryChecks: { [c.id]: true } });
  s = updateMilestoneFields(s, id, { reflection: 'learned X' });
  const s2 = transitionMilestone(s, id, 'mastered', '2027-01-04T00:00:00Z');
  assert.equal(s2.milestones[id].status, 'mastered');
  assert.ok(s2.milestones[id].masteredAt);
});

test('daily status follows defined rules', () => {
  const day = makeDay('2027-01-04', [ms('a'), ms('b')]);
  let s = { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
  assert.equal(dayStatus(day, s), 'Incomplete');
  // complete both
  for (const id of ['a','b']) {
    for (const r of MILESTONE_REQUIREMENTS) s = updateMilestoneFields(s, id, { requirements: { [r.id]: true } });
    s = transitionMilestone(s, id, 'completed-awaiting', '2027-01-04T00:00:00Z');
  }
  assert.equal(dayStatus(day, s), 'Completed');
  // master both without evidence -> Proficient
  for (const id of ['a','b']) {
    for (const c of MASTERY_CRITERIA) s = updateMilestoneFields(s, id, { masteryChecks: { [c.id]: true } });
    s = updateMilestoneFields(s, id, { reflection: 'r' });
    s = transitionMilestone(s, id, 'mastered', '2027-01-04T00:00:00Z');
  }
  assert.equal(dayStatus(day, s), 'Proficient');
  // add evidence -> Mastered
  for (const id of ['a','b']) s = updateMilestoneFields(s, id, { evidence: 'link' });
  assert.equal(dayStatus(day, s), 'Mastered');
  // exceptional evidence -> Exceptional
  s = { ...s, dailyExceptional: { '2027-01-04': 'extension' } };
  assert.equal(dayStatus(day, s), 'Exceptional');
});

test('exceptional not auto-awarded without evidence', () => {
  const day = makeDay('2027-01-04', [ms('a')]);
  let s = { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
  for (const r of MILESTONE_REQUIREMENTS) s = updateMilestoneFields(s, 'a', { requirements: { [r.id]: true } });
  s = transitionMilestone(s, 'a', 'completed-awaiting', '2027-01-04T00:00:00Z');
  for (const c of MASTERY_CRITERIA) s = updateMilestoneFields(s, 'a', { masteryChecks: { [c.id]: true } });
  s = updateMilestoneFields(s, 'a', { reflection: 'r' });
  s = transitionMilestone(s, 'a', 'mastered', '2027-01-04T00:00:00Z');
  // no evidence
  assert.notEqual(dayStatus(day, s), 'Exceptional');
  assert.equal(dayStatus(day, s), 'Proficient');
});

test('day completion percent uses requirements', () => {
  const day = makeDay('2027-01-04', [ms('a')]);
  let s = { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
  s = updateMilestoneFields(s, 'a', { requirements: { attend: true } });
  const pct = dayCompletionPercent(day, s);
  assert.ok(pct > 0 && pct < 100);
});

test('normalizeState restores progress', () => {
  const s = { version: JOURNEY_STATE_VERSION, milestones: { m1: { status: 'mastered', requirements: { attend: true }, masteryChecks: { explain: true }, reflection: 'r', evidence: 'e', masteredAt: 'x', reopened: false } }, dailyExceptional: { '2027-01-04': 'ext' } };
  const n = normalizeState(s);
  assert.equal(n.milestones.m1.status, 'mastered');
  assert.equal(n.dailyExceptional['2027-01-04'], 'ext');
  // malformed
  assert.deepEqual(normalizeState(null), { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} });
  assert.deepEqual(normalizeState({}), { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} });
});

test('dedupeEvents removes duplicates', () => {
  const evs = [
    { uid: 'u1', summary: 'A', description: '', start: '2027-01-04T03:00:00Z', end: '2027-01-04T04:00:00Z', allDay: false },
    { uid: 'u1', summary: 'A', description: '', start: '2027-01-04T03:00:00Z', end: '2027-01-04T04:00:00Z', allDay: false },
  ];
  assert.equal(dedupeEvents(evs).length, 1);
});

test('nairobiDateOf groups by Africa/Nairobi', () => {
  // 2027-01-04T00:30Z = 03:30 Nairobi same day
  assert.equal(nairobiDateOf('2027-01-04T00:30:00Z'), '2027-01-04');
});

test('groupEventsByDate splits allDay and timed', () => {
  const evs = [
    { uid: 'w', summary: 'Weekly Objectives — Week 1', description: '', start: '2027-01-04T00:00:00Z', end: '2027-01-05T00:00:00Z', allDay: true },
    { uid: 't', summary: '6.100 — Lecture', description: '', start: '2027-01-04T03:00:00Z', end: '2027-01-04T04:00:00Z', allDay: false },
  ];
  const groups = groupEventsByDate(evs, 'Africa/Nairobi');
  assert.equal(groups.length, 1);
  assert.equal(groups[0].allDayEvents.length, 1);
  assert.equal(groups[0].timedEvents.length, 1);
});

test('computeStats produces consistent counts', () => {
  const day = makeDay('2027-01-04', [ms('a')]);
  let s = { version: JOURNEY_STATE_VERSION, milestones: {}, dailyExceptional: {} };
  for (const r of MILESTONE_REQUIREMENTS) s = updateMilestoneFields(s, 'a', { requirements: { [r.id]: true } });
  s = transitionMilestone(s, 'a', 'completed-awaiting', '2027-01-04T00:00:00Z');
  const stats = computeStats([day], s, 'Early Spring 2027', 'Africa/Nairobi', '2027-01-04');
  assert.equal(stats.totalDays, 1);
  assert.equal(stats.completedMilestones, 1);
  assert.equal(stats.daysCompleted, 1);
  assert.equal(stats.overallProgress, 100);
});

test('themeForDay and dayTitleFor deterministic', () => {
  assert.equal(typeof themeForDay(1, []), 'string');
  assert.match(dayTitleFor(1, '2027-01-04', 'Weekly Objectives — Week 1'), /Week 1/);
});
