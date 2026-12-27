import test from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyState,
  makeActivityId,
  createDocument,
  saveDocumentContent,
  snapshotVersion,
  restoreVersion,
  updateDocument,
  setActivityStatus,
  statusOf,
  courseProgress,
  addOutcome,
  toggleEvidence,
  addGap,
  upsertReflection,
  deleteDocument,
  setVisibility,
  toggleFeatured,
  portfolioFileName,
  portfolioFrontmatter,
  parsePortfolioFile,
  isPublicPortfolio,
  githubPathFor,
  normalizeState,
} from '../src/lib/workspace.ts';
import { renderMarkdown } from '../src/lib/markdown.ts';

const course = '6-100a';
const activities = [
  { id: makeActivityId(1, 0, 'lecture', 'Intro, Objects, Variables, Branching'), week: 1, kind: 'lecture', date: '2026-12-28', title: 'Intro, Objects, Variables, Branching' },
  { id: makeActivityId(1, 1, 'pset', 'Problem Set 1'), week: 1, kind: 'pset', date: '2026-12-29', title: 'Problem Set 1' },
  { id: makeActivityId(2, 0, 'recitation', 'F-strings and REPL'), week: 2, kind: 'recitation', date: '2027-01-04', title: 'F-strings and REPL' },
];

test('activity ids are stable, unique and slugged', () => {
  assert.equal(activities[0].id, 'w01-lecture-01-intro-objects-variables-branching');
  assert.equal(new Set(activities.map((a) => a.id)).size, 3);
  assert.ok(activities[1].id.startsWith('w01-pset-02-'));
});

test('status updates are per course and feed real progress counts', () => {
  let s = emptyState();
  assert.equal(statusOf(s, course, activities[0].id), 'not-started');
  s = setActivityStatus(s, course, activities[0].id, 'mastered');
  s = setActivityStatus(s, course, activities[1].id, 'in-progress');
  assert.notEqual(statusOf(s, 'other-course', activities[0].id), 'mastered');
  const p = courseProgress(s, course, activities);
  assert.equal(p.total, 3);
  assert.equal(p.started, 2);
  assert.equal(p.completed, 1);
  assert.equal(p.mastered, 1);
  assert.equal(p.documents, 0);
});

test('documents start private with attribution and local sync state', () => {
  const doc = createDocument({ courseSlug: course, activityId: activities[0].id, title: 'Lecture 1 notes', kind: 'notes', markdown: '# Notes' });
  assert.equal(doc.visibility, 'private');
  assert.equal(doc.syncState, 'local');
  assert.equal(doc.attribution, 'Original work by Francis Nyoro');
  assert.equal(doc.versions.length, 0);
});

test('editing marks a synced document pending and snapshots keep history', () => {
  let s = emptyState();
  const doc = createDocument({ courseSlug: course, activityId: activities[0].id, title: 'Notes', markdown: 'v1' });
  s = { ...s, documents: [doc] };
  s = updateDocument(s, doc.id, { syncState: 'synced', githubSha: 'abc' });
  s = saveDocumentContent(s, doc.id, 'v2', false);
  assert.equal(s.documents[0].markdown, 'v2');
  assert.equal(s.documents[0].syncState, 'pending');
  s = saveDocumentContent(s, doc.id, 'v3', true);
  assert.equal(s.documents[0].versions.length, 1);
  assert.equal(s.documents[0].versions[0].markdown, 'v2');
  const restored = restoreVersion(s, doc.id, s.documents[0].versions[0].savedAt);
  assert.equal(restored.documents[0].markdown, 'v2');
  assert.equal(restored.documents[0].syncState, 'pending');
});

test('version history is capped to 25 entries', () => {
  let doc = createDocument({ courseSlug: course, activityId: activities[0].id, title: 'Notes', markdown: 'start' });
  for (let i = 0; i < 40; i += 1) doc = { ...doc, versions: snapshotVersion(doc, `v${i}`) };
  assert.equal(doc.versions.length, 25);
});

test('visibility and featured state are explicit', () => {
  let s = emptyState();
  const doc = createDocument({ courseSlug: course, activityId: activities[0].id, title: 'Work', markdown: 'body' });
  s = { ...s, documents: [doc] };
  s = setVisibility(s, doc.id, 'published');
  assert.equal(s.documents[0].visibility, 'published');
  s = toggleFeatured(s, doc.id);
  assert.deepEqual(s.featuredDocIds, [doc.id]);
  s = toggleFeatured(s, doc.id);
  assert.deepEqual(s.featuredDocIds, []);
  s = setVisibility(s, doc.id, 'archived');
  assert.equal(courseProgress(s, course, activities).documents, 0);
});

test('deleting a document also removes its evidence and featured links', () => {
  let s = emptyState();
  const doc = createDocument({ courseSlug: course, activityId: activities[0].id, title: 'Work' });
  s = { ...s, documents: [doc], featuredDocIds: [doc.id] };
  s = addOutcome(s, course, 'Understand branching');
  const outcomeId = s.outcomes[0].id;
  s = toggleEvidence(s, outcomeId, doc.id);
  assert.deepEqual(s.outcomes[0].evidenceDocIds, [doc.id]);
  s = deleteDocument(s, doc.id);
  assert.equal(s.documents.length, 0);
  assert.deepEqual(s.outcomes[0].evidenceDocIds, []);
  assert.deepEqual(s.featuredDocIds, []);
});

test('outcomes, gaps and reflections are scoped to a course', () => {
  let s = emptyState();
  s = addOutcome(s, course, '  Use loops  ');
  s = addOutcome(s, 'other', 'Ignore blank');
  s = addOutcome(s, course, '   ');
  assert.equal(s.outcomes.length, 2);
  assert.equal(s.outcomes[0].text, 'Use loops');
  s = addGap(s, course, { text: 'Why does float rounding happen?', kind: 'question', activityId: activities[0].id });
  assert.equal(s.gaps[0].kind, 'question');
  assert.equal(s.gaps[0].activityId, activities[0].id);
  const fields = { learned: 'Branching', struggled: 'Edge cases', resolved: 'Examples', unclear: 'Floats', next: 'Read 2.5' };
  s = upsertReflection(s, course, activities[0].id, fields);
  s = upsertReflection(s, course, activities[0].id, { ...fields, learned: 'If statements' });
  assert.equal(s.reflections.length, 1);
  assert.equal(s.reflections[0].learned, 'If statements');
});

test('normalizeState repairs corrupt or partial stored data', () => {
  const s = normalizeState({ documents: [{ id: 'd1' }, null, 'bad'], git: { repo: 'x' } });
  assert.equal(s.documents.length, 1);
  assert.equal(s.git.repo, 'x');
  assert.equal(s.git.branch, 'main');
  assert.deepEqual(normalizeState('nope').documents, []);
});

test('portfolio frontmatter round trips and only published-shaped files are public', () => {
  const doc = createDocument({
    courseSlug: course,
    activityId: activities[0].id,
    title: 'Branching "deep" dive',
    kind: 'notes',
    markdown: '# Branching\n\nText with $x^2$.',
    sourceUrl: 'https://introcomp.mit.edu/spring26',
  });
  doc.visibility = 'published';
  const file = portfolioFrontmatter(doc, '6.100', 'Intro, Objects, Variables, Branching', new Date('2027-01-02T10:00:00Z'));
  const parsed = parsePortfolioFile(file);
  assert.equal(parsed.meta.title, 'Branching "deep" dive');
  assert.equal(parsed.meta.course, '6.100');
  assert.equal(parsed.meta.courseSlug, course);
  assert.equal(parsed.meta.publishedAt, '2027-01-02T10:00:00.000Z');
  assert.ok(parsed.body.includes('# Branching'));
  assert.equal(isPublicPortfolio(parsed.meta), true);
  assert.equal(isPublicPortfolio({ title: 'x', courseSlug: 'y', publishedAt: 'z', visibility: 'private' }), false);
  assert.equal(isPublicPortfolio({ title: 'x' }), false);
  assert.ok(portfolioFileName(doc).endsWith('.md'));
  assert.equal(githubPathFor({ ...doc, githubPath: undefined }, 'content/portfolio').startsWith('content/portfolio/'), true);
  assert.equal(githubPathFor(doc, '/content/portfolio/'), `content/portfolio/${portfolioFileName(doc)}`);
});

test('markdown renderer supports headings, code, lists, tables and LaTeX', () => {
  const html = renderMarkdown(
    '# Title\n\nText with **bold** and $x^2 + y^2$.\n\n```python\nprint(1 < 2)\n```\n\n- one\n- two\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n$$\n\\frac{1}{3}\n$$',
  );
  assert.match(html, /<h1>Title<\/h1>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /class="katex"/);
  assert.match(html, /language-python/);
  assert.match(html, /print\(1 &lt; 2\)/);
  assert.match(html, /<ul><li>one<\/li><li>two<\/li><\/ul>/);
  assert.match(html, /<table>/);
  assert.match(html, /md-math/);
});

test('markdown renderer escapes HTML and blocks unsafe links, scripts and images', () => {
  const html = renderMarkdown(
    '<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[click](javascript:alert(1))\n\n[ok](https://example.com)\n\n![bad](javascript:alert(1))\n\n![good](https://example.com/a.png)\n\n`<b>code</b>`',
  );
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('href="javascript:'));
  assert.ok(!html.includes('src="javascript:'));
  assert.match(html, /href="https:\/\/example.com"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /<img src="https:\/\/example.com\/a.png"/);
  assert.match(html, /<code>&lt;b&gt;code&lt;\/b&gt;<\/code>/);
});
