import test from 'node:test';
import assert from 'node:assert/strict';
import { notificationKindFor, notificationUrlFor } from '../src/lib/notification-routes.ts';

test('OST2 events route to cybersecurity', () => {
  assert.equal(
    notificationKindFor('OST2 — Secure Development 1001 — Course material: Stack buffer overflows', null, false),
    'cybersecurity',
  );
});

test('OST2 classification is case-insensitive', () => {
  assert.equal(
    notificationKindFor('ost2 — Secure Development 1001 — Practical exercises', null, false),
    'cybersecurity',
  );
});

test('unrelated events containing cybersecurity do not route to OST2', () => {
  const kind = notificationKindFor('Security Research — Cybersecurity case study', null, false);
  assert.notEqual(kind, 'cybersecurity');
});

test('Security Research remains classified as security', () => {
  assert.equal(notificationKindFor('Security Research — Stack canaries', null, false), 'security');
});

test('Quant Research remains classified as quant', () => {
  assert.equal(notificationKindFor('Quant Research — Portfolio model', null, false), 'quant');
});

test('project notification precedence remains correct', () => {
  assert.equal(notificationKindFor('OST2 — Secure Development 1001', null, false, 'capstone-project'), 'project');
});

test('study, exam, deadline and class classifications remain unchanged', () => {
  assert.equal(notificationKindFor('6.100 — Lecture: Objects', '6.100', false), 'study');
  assert.equal(notificationKindFor('6.100 — Problem set 1 due', '6.100', false), 'study');
  assert.equal(notificationKindFor('6.100 Lecture: Objects', '6.100', false), 'class');
  assert.equal(notificationKindFor('6.100 Final exam', '6.100', false), 'exam');
  assert.equal(notificationKindFor('Registrar deadline', null, true), 'deadline');
});

test('cybersecurity notifications link to /pathways/ost2', () => {
  assert.equal(notificationUrlFor('cybersecurity', {}), '/pathways/ost2');
  assert.equal(notificationUrlFor('cybersecurity', { courseSlug: '6-100a', researchId: 'x' }), '/pathways/ost2');
});

test('unrelated notifications cannot reach the OST2 route through text matching', () => {
  const kinds = ['class', 'due', 'exam', 'deadline', 'study', 'quant', 'security', 'review', 'project'];
  for (const kind of kinds) {
    assert.notEqual(notificationUrlFor(kind, {}), '/pathways/ost2');
  }
});

test('missing or malformed notification fields are handled safely', () => {
  assert.equal(notificationKindFor('', null, false), 'deadline');
  assert.doesNotThrow(() => notificationUrlFor('cybersecurity', {}));
  assert.equal(notificationUrlFor('cybersecurity', null), '/pathways/ost2');
});
