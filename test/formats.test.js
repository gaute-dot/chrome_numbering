import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDocument, outlineDocument, planMarks, formatCounter, formatPrefix } from '../src/numbering.js';
import { normalize } from '../src/settings.js';
import { SimDoc } from './sim.js';

const settings = (over = {}) => normalize(over);
function run(doc, s) {
  const plan = planDocument(doc.toJSON(), s);
  doc.apply(plan.requests);
  return plan;
}
function assertStable(doc, s) {
  assert.deepEqual(planDocument(doc.toJSON(), s).requests, []);
}
const keyOf = (doc, s, title) => outlineDocument(doc.toJSON(), s).headings.find((h) => h.title === title).key;

test('counters in every style', () => {
  assert.equal(formatCounter(3), '3');
  assert.equal(formatCounter(3, 'decimal-zero'), '03');
  assert.equal(formatCounter(3, 'upper-alpha'), 'C');
  assert.equal(formatCounter(28, 'lower-alpha'), 'ab');
  assert.equal(formatCounter(14, 'upper-roman'), 'XIV');
  assert.equal(formatCounter(9, 'lower-roman'), 'ix');
  assert.equal(formatCounter(0, 'upper-alpha'), '0');
  assert.equal(formatPrefix('Part {n}: ', [2], ['upper-roman']), 'Part II: ');
  assert.equal(formatPrefix('{n} ', [2, 1, 3], ['decimal', 'decimal', 'lower-alpha']), '2.1.c ');
  assert.equal(formatPrefix('{#}) ', [2, 3], ['decimal', 'lower-alpha']), 'c) ');
});

test('per-level styles, re-runs stable, switching back to numbers', () => {
  const doc = new SimDoc([
    ['HEADING_2', 'Intro'], ['HEADING_3', 'Aim'], ['HEADING_4', 'Detail'],
    ['HEADING_2', 'Method'], ['HEADING_3', 'Data'],
    ['NORMAL_TEXT', 'See [[Data]] and [[Method]].'],
  ]);
  const s = settings({ templates: ['Part {n}: ', '{n} ', '{#}) '], formats: ['upper-roman', 'decimal', 'lower-alpha'] });
  run(doc, s);
  assert.deepEqual(doc.lines(), ['Part I: Intro', 'I.1 Aim', 'a) Detail', 'Part II: Method', 'II.1 Data', 'See II.1 and II.']);
  assertStable(doc, s);
  const back = settings({ templates: ['Part {n}: ', '{n} ', '{#}) '] });
  run(doc, back);
  assert.deepEqual(doc.lines(), ['Part 1: Intro', '1.1 Aim', 'a) Detail'.replace('a)', '1)'), 'Part 2: Method', '2.1 Data', 'See 2.1 and 2.']);
  assertStable(doc, back);
});

test('zero-padded numbers', () => {
  const doc = new SimDoc([['HEADING_2', 'One'], ['HEADING_3', 'Sub'], ['HEADING_2', 'Two']]);
  const s = settings({ templates: ['{n} ', '{n} '], formats: ['decimal-zero', 'decimal-zero'] });
  run(doc, s);
  assert.deepEqual(doc.lines(), ['01 One', '01.01 Sub', '02 Two']);
  assertStable(doc, s);
});

const report = () => new SimDoc([
  ['HEADING_2', 'Introduction'],
  ['NORMAL_TEXT', 'Figure: Overview'],
  ['HEADING_2', 'Method'],
  ['NORMAL_TEXT', 'See [[Interview guide]], [[Questions]] and Figure [[Site photo]].'],
  ['HEADING_2', 'References'],
  ['HEADING_2', 'Interview guide'],
  ['HEADING_3', 'Questions'],
  ['NORMAL_TEXT', 'Figure: Site photo'],
  ['HEADING_2', 'Raw data'],
  ['NORMAL_TEXT', 'Table: Counts'],
]);

test('appendices count with letters, even after the stop heading', () => {
  const doc = report();
  const s = settings();
  doc.apply(planMarks(doc.toJSON(), { end: keyOf(doc, s, 'References'), appendix: keyOf(doc, s, 'Interview guide') }));
  run(doc, s);
  assert.deepEqual(doc.lines(), [
    'Chapter 1 – Introduction',
    'Figure 1: Overview',
    'Chapter 2 – Method',
    'See A, A.1 and Figure A.1.',
    'References',
    'Appendix A – Interview guide',
    'A.1 Questions',
    'Figure A.1: Site photo',
    'Appendix B – Raw data',
    'Table B.1: Counts',
  ]);
  assertStable(doc, s);
});

test('removing the appendix marker turns appendices back into chapters', () => {
  const doc = report();
  const s = settings();
  doc.apply(planMarks(doc.toJSON(), { appendix: keyOf(doc, s, 'Interview guide') }));
  run(doc, s);
  assert.equal(doc.lines()[5], 'Appendix A – Interview guide');
  doc.apply(planMarks(doc.toJSON(), {}));
  run(doc, s);
  assert.equal(doc.lines()[4], 'Chapter 3 – References');
  assert.equal(doc.lines()[5], 'Chapter 4 – Interview guide');
  assert.equal(doc.lines()[6], '4.1 Questions');
  assert.equal(doc.lines()[7], 'Figure 2: Site photo');
  assertStable(doc, s);
});

test('letters are not mistaken for numbers in ordinary titles and captions', () => {
  const doc = new SimDoc([
    ['HEADING_2', 'A. Smith and the theory'],
    ['NORMAL_TEXT', 'Figure Map: not a caption number'],
  ]);
  const s = settings({ templates: ['{n}. '] });
  run(doc, s);
  assert.deepEqual(doc.lines(), ['1. A. Smith and the theory', 'Figure Map: not a caption number']);
  assertStable(doc, s);
});
