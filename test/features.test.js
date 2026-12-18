import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDocument, outlineDocument, planMarks, OFF_NAME } from '../src/numbering.js';
import { normalize } from '../src/settings.js';
import { SimDoc } from './sim.js';

const settings = (over = {}) => normalize(over);

/** Run the planner and apply its requests; return the plan. */
function run(doc, s = settings(), opts) {
  const plan = planDocument(doc.toJSON(), s, opts);
  doc.apply(plan.requests);
  return plan;
}

/** Running again must change nothing. */
function assertStable(doc, s = settings()) {
  const again = planDocument(doc.toJSON(), s);
  assert.deepEqual(again.requests, [], `not stable: ${JSON.stringify(again.requests)}`);
}

const paper = () =>
  new SimDoc([
    ['HEADING_2', 'Introduction'],
    ['NORMAL_TEXT', 'See [[Method]] and [[Map of the area]].'],
    ['NORMAL_TEXT', 'Figure: Map of the area'],
    ['HEADING_2', 'Method'],
    ['HEADING_3', 'Data'],
    ['NORMAL_TEXT', 'Table: Sample sizes'],
    ['NORMAL_TEXT', 'Figure: Flow chart'],
    ['NORMAL_TEXT', 'As shown in Figure [[Flow chart]] and section [[Data]].'],
  ]);

test('captions are numbered through the whole document by default', () => {
  const doc = paper();
  const plan = run(doc);
  const lines = doc.lines();
  assert.equal(lines[2], 'Figure 1: Map of the area');
  assert.equal(lines[5], 'Table 1: Sample sizes');
  assert.equal(lines[6], 'Figure 2: Flow chart');
  assert.equal(plan.captions, 3);
  assertStable(doc);
});

test('captions can restart per chapter', () => {
  const doc = paper();
  const s = settings({ captionMode: 'chapter' });
  run(doc, s);
  const lines = doc.lines();
  assert.equal(lines[2], 'Figure 1.1: Map of the area');
  assert.equal(lines[5], 'Table 2.1: Sample sizes');
  assert.equal(lines[6], 'Figure 2.1: Flow chart');
  assertStable(doc, s);
});

test('cross-references are replaced and kept up to date', () => {
  const doc = paper();
  const plan = run(doc);
  let lines = doc.lines();
  assert.equal(lines[1], 'See 2 and 1.');
  assert.equal(lines[7], 'As shown in Figure 2 and section 2.1.');
  assert.equal(plan.refs, 4);
  assert.deepEqual(plan.unresolved, []);
  assertStable(doc);

  // Insert a new chapter before "Method": Method becomes 3, Data 3.1.
  const at = doc.paragraphStart(3);
  doc.text = doc.text.slice(0, at - 1) + 'New chapter\n' + doc.text.slice(at - 1);
  doc.styles.splice(3, 0, { namedStyleType: 'HEADING_2', headingId: 'h.new' });
  // Shift ranges after the insertion point by the inserted text length.
  for (const r of doc.ranges) {
    if (r.start >= at) { r.start += 12; r.end += 12; }
  }
  run(doc);
  lines = doc.lines();
  assert.equal(lines[3], 'Chapter 2 – New chapter');
  assert.equal(lines[4], 'Chapter 3 – Method');
  assert.equal(lines[8], 'As shown in Figure 2 and section 3.1.');
  assertStable(doc);
});

test('unknown placeholders are reported and left as they are', () => {
  const doc = new SimDoc([
    ['HEADING_2', 'Intro'],
    ['NORMAL_TEXT', 'See [[Nope]].'],
  ]);
  const plan = run(doc);
  assert.equal(doc.lines()[1], 'See [[Nope]].');
  assert.deepEqual(plan.unresolved, ['Nope']);
});

test('references to skipped items show ?? and are reported', () => {
  const doc = paper();
  const outline = outlineDocument(doc.toJSON(), settings());
  const flow = outline.captions.find((c) => c.title === 'Flow chart');
  doc.apply(planMarks(doc.toJSON(), { skip: [flow.key] }));
  const plan = run(doc);
  const lines = doc.lines();
  assert.equal(lines[6], 'Figure: Flow chart');
  assert.equal(lines[7], 'As shown in Figure ?? and section 2.1.');
  assert.deepEqual(plan.broken, ['Flow chart']);
  assertStable(doc);
});

test('start/stop/skip apply to captions too', () => {
  const doc = paper();
  run(doc); // everything numbered first
  const outline = outlineDocument(doc.toJSON(), settings());
  const method = outline.headings.find((h) => h.title === 'Method');
  doc.apply(planMarks(doc.toJSON(), { start: method.key }));
  run(doc);
  const lines = doc.lines();
  assert.equal(lines[0], 'Introduction');
  assert.equal(lines[2], 'Figure: Map of the area'); // before the start: back to unnumbered
  assert.equal(lines[3], 'Chapter 1 – Method');
  assert.equal(lines[6], 'Figure 1: Flow chart');
  assert.equal(lines[1], 'See 1 and ??.');
  assertStable(doc);
});

test('captions in table cells and with Norwegian labels are found', () => {
  const doc = new SimDoc([
    ['NORMAL_TEXT', 'Figur: Kart'],
    ['NORMAL_TEXT', 'Tabell. Utvalg'],
    ['NORMAL_TEXT', 'Figure skating is not a caption'],
  ]);
  run(doc);
  assert.deepEqual(doc.lines(), ['Figur 1: Kart', 'Tabell 1: Utvalg', 'Figure skating is not a caption']);
});

test('remove all numbers: reverts everything and switches numbering off', () => {
  const doc = paper();
  run(doc);
  const removed = run(doc, settings(), { mode: 'remove' });
  assert.ok(removed.off);
  assert.deepEqual(doc.lines(), [
    'Introduction',
    'See [[Method]] and [[Map of the area]].',
    'Figure: Map of the area',
    'Method',
    'Data',
    'Table: Sample sizes',
    'Figure: Flow chart',
    'As shown in Figure [[Flow chart]] and section [[Data]].',
  ]);
  assert.ok(doc.ranges.some((r) => r.name === OFF_NAME));

  // Auto mode (no force) leaves the document alone while numbering is off.
  const auto = planDocument(doc.toJSON(), settings());
  assert.equal(auto.requests.length, 0);
  assert.ok(auto.off);

  // "Renumber now" (force) switches it back on and restores all numbers.
  run(doc, settings(), { force: true });
  assert.equal(doc.lines()[1], 'See 2 and 1.');
  assert.equal(doc.lines()[3], 'Chapter 2 – Method');
  assert.ok(!doc.ranges.some((r) => r.name === OFF_NAME));
  assertStable(doc);
});

test('captions can be switched off', () => {
  const doc = paper();
  run(doc);
  run(doc, settings({ captionsEnabled: false }));
  assert.equal(doc.lines()[2], 'Figure: Map of the area');
});

test('caption separator setting is used', () => {
  const doc = new SimDoc([['NORMAL_TEXT', 'Figure: Map']]);
  const s = settings({ captionSeparator: ' – ' });
  run(doc, s);
  assert.equal(doc.lines()[0], 'Figure 1 – Map');
  assertStable(doc, s);
});

test('outline lists captions separately', () => {
  const out = outlineDocument(paper().toJSON(), settings());
  assert.deepEqual(out.captions.map((c) => `${c.label}|${c.title}`), [
    'Figure|Map of the area',
    'Table|Sample sizes',
    'Figure|Flow chart',
  ]);
  assert.equal(out.headings.length, 3);
});

// ---- Per-document auto mode ----
import { documentState, planDocumentAuto, ACTIVE_NAME, NOAUTO_NAME } from '../src/numbering.js';

test('auto mode leaves a never-numbered document alone', () => {
  const doc = paper();
  const plan = planDocument(doc.toJSON(), settings(), { auto: true });
  assert.equal(plan.requests.length, 0);
  assert.equal(plan.skipped, 'not-used');
  assert.deepEqual(documentState(doc.toJSON()), { active: false, autoPaused: false, off: false });
});

test('a manual run marks the document as used; auto mode then works there', () => {
  const doc = paper();
  run(doc, settings(), { force: true });
  assert.ok(doc.ranges.some((r) => r.name === ACTIVE_NAME));
  assert.equal(documentState(doc.toJSON()).active, true);

  // New heading added later: auto mode numbers it.
  const at = doc.paragraphStart(3);
  doc.text = `${doc.text.slice(0, at - 1)}Extra\n${doc.text.slice(at - 1)}`;
  doc.styles.splice(3, 0, { namedStyleType: 'HEADING_2', headingId: 'h.x' });
  for (const r of doc.ranges) if (r.start >= at) { r.start += 6; r.end += 6; }
  const plan = run(doc, settings(), { auto: true });
  assert.equal(plan.skipped, null);
  assert.equal(doc.lines()[3], 'Chapter 2 – Extra');
  assertStable(doc);
});

test('documents numbered before this version (no active marker) still count as used', () => {
  const doc = paper();
  run(doc); // older versions did not add the active marker
  doc.ranges = doc.ranges.filter((r) => r.name !== ACTIVE_NAME);
  assert.equal(documentState(doc.toJSON()).active, true);
});

test('pausing auto mode for one document', () => {
  const doc = paper();
  run(doc, settings(), { force: true });
  doc.apply(planDocumentAuto(doc.toJSON(), false));
  assert.ok(doc.ranges.some((r) => r.name === NOAUTO_NAME));
  assert.equal(documentState(doc.toJSON()).autoPaused, true);
  assert.deepEqual(planDocumentAuto(doc.toJSON(), false), []); // already paused

  // Change that would need renumbering: auto skips, manual run still works.
  doc.styles[4] = { namedStyleType: 'HEADING_2', headingId: 'h.4' };
  const auto = planDocument(doc.toJSON(), settings(), { auto: true });
  assert.equal(auto.skipped, 'paused');
  assert.equal(auto.requests.length, 0);
  run(doc, settings(), { force: true });
  assert.equal(doc.lines()[4], 'Chapter 3 – Data');

  // Switching back on removes the pause marker.
  doc.apply(planDocumentAuto(doc.toJSON(), true));
  assert.equal(documentState(doc.toJSON()).autoPaused, false);
});

test('switching auto on in a new document marks it as used', () => {
  const doc = paper();
  doc.apply(planDocumentAuto(doc.toJSON(), true));
  assert.deepEqual(documentState(doc.toJSON()), { active: true, autoPaused: false, off: false });
});

test('auto mode does nothing while numbering is off', () => {
  const doc = paper();
  run(doc, settings(), { force: true });
  run(doc, settings(), { mode: 'remove' });
  const auto = planDocument(doc.toJSON(), settings(), { auto: true });
  assert.equal(auto.skipped, 'off');
  assert.equal(auto.requests.length, 0);
});
