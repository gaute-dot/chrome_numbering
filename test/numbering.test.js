import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDocument, formatPrefix, templateToRegex, RANGE_NAME } from '../src/numbering.js';
import { normalize } from '../src/settings.js';

const settings = (over = {}) => normalize(over);

/**
 * Build a minimal Docs API document from [style, text] pairs, optional
 * prefix named ranges given as [paragraphIndex, length].
 */
function makeDoc(paras, { ranges = [], extraStyle = {} } = {}) {
  let idx = 1;
  const content = [{ endIndex: 1, sectionBreak: {} }];
  const starts = [];
  for (const [style, text] of paras) {
    const full = `${text}\n`;
    starts.push(idx);
    content.push({
      startIndex: idx,
      endIndex: idx + full.length,
      paragraph: {
        elements: [{ startIndex: idx, endIndex: idx + full.length, textRun: { content: full } }],
        paragraphStyle: { namedStyleType: style, ...(extraStyle[starts.length - 1] || {}) },
      },
    });
    idx += full.length;
  }
  const namedRanges = ranges.length
    ? {
        [RANGE_NAME]: {
          name: RANGE_NAME,
          namedRanges: ranges.map(([p, len], i) => ({
            namedRangeId: `r${i}`,
            name: RANGE_NAME,
            ranges: [{ startIndex: starts[p], endIndex: starts[p] + len }],
          })),
        },
      }
    : undefined;
  return { revisionId: 'rev', body: { content }, namedRanges, namedStyles: { styles: [] } };
}

/** Apply the planned requests to plain paragraph texts (text ops only). */
function applyText(doc, requests) {
  let text = doc.body.content
    .filter((c) => c.paragraph)
    .map((c) => c.paragraph.elements[0].textRun.content)
    .join('');
  const base = 1;
  for (const r of requests) {
    if (r.insertText) {
      const i = r.insertText.location.index - base;
      text = text.slice(0, i) + r.insertText.text + text.slice(i);
    } else if (r.deleteContentRange) {
      const { startIndex, endIndex } = r.deleteContentRange.range;
      text = text.slice(0, startIndex - base) + text.slice(endIndex - base);
    }
  }
  return text.split('\n').slice(0, -1);
}

test('formatPrefix supports {n} and {#}', () => {
  assert.equal(formatPrefix('Chapter {n} – ', [3]), 'Chapter 3 – ');
  assert.equal(formatPrefix('{n} ', [2, 1, 4]), '2.1.4 ');
  assert.equal(formatPrefix('Section {#}: ', [2, 5]), 'Section 5: ');
});

test('numbers H2/H3/H4 hierarchically and restarts sub-levels', () => {
  const doc = makeDoc([
    ['HEADING_1', 'Report'],
    ['HEADING_2', 'Intro'],
    ['HEADING_3', 'Background'],
    ['HEADING_3', 'Scope'],
    ['HEADING_4', 'Detail'],
    ['NORMAL_TEXT', 'Body text'],
    ['HEADING_2', 'Method'],
    ['HEADING_3', 'Data'],
  ]);
  const plan = planDocument(doc, settings());
  assert.deepEqual(applyText(doc, plan.requests), [
    'Report',
    'Chapter 1 – Intro',
    '1.1 Background',
    '1.2 Scope',
    '1.2.1 Detail',
    'Body text',
    'Chapter 2 – Method',
    '2.1 Data',
  ]);
  assert.equal(plan.numbered, 6);
  const created = plan.requests.filter((r) => r.createNamedRange);
  assert.equal(created.length, 6);
  assert.ok(created.every((r) => r.createNamedRange.name === RANGE_NAME));
});

test('requests are ordered from the end of the document backwards', () => {
  const doc = makeDoc([
    ['HEADING_2', 'A'],
    ['HEADING_2', 'B'],
  ]);
  const inserts = planDocument(doc, settings()).requests.filter((r) => r.insertText);
  assert.ok(inserts[0].insertText.location.index > inserts[1].insertText.location.index);
});

test('re-running on an up-to-date document produces no requests', () => {
  const doc = makeDoc(
    [
      ['HEADING_2', 'Chapter 1 – Intro'],
      ['HEADING_3', '1.1 Sub'],
    ],
    { ranges: [[0, 'Chapter 1 – '.length], [1, '1.1 '.length]] },
  );
  const plan = planDocument(doc, settings());
  assert.equal(plan.requests.length, 0);
  assert.equal(plan.numbered, 2);
});

test('outdated numbers are replaced (heading inserted before)', () => {
  const doc = makeDoc(
    [
      ['HEADING_2', 'New first'],
      ['HEADING_2', 'Chapter 1 – Intro'],
      ['HEADING_3', '1.1 Sub'],
    ],
    { ranges: [[1, 'Chapter 1 – '.length], [2, '1.1 '.length]] },
  );
  const plan = planDocument(doc, settings());
  assert.deepEqual(applyText(doc, plan.requests), [
    'Chapter 1 – New first',
    'Chapter 2 – Intro',
    '2.1 Sub',
  ]);
});

test('prefix removed when a heading becomes normal text', () => {
  const doc = makeDoc([['NORMAL_TEXT', '1.1 Was a heading']], { ranges: [[0, 4]] });
  const plan = planDocument(doc, settings());
  assert.deepEqual(applyText(doc, plan.requests), ['Was a heading']);
  assert.ok(plan.requests.some((r) => r.deleteNamedRange));
});

test('copy-pasted heading without named range is not double-numbered', () => {
  const doc = makeDoc([
    ['HEADING_2', 'Chapter 7 – Pasted'],
    ['HEADING_3', '7.3 Pasted sub'],
  ]);
  const plan = planDocument(doc, settings());
  assert.deepEqual(applyText(doc, plan.requests), ['Chapter 1 – Pasted', '1.1 Pasted sub']);
});

test('ambiguous top-level "{n} " template does not strip a year from a title', () => {
  const doc = makeDoc([['HEADING_2', '2024 Results']]);
  const plan = planDocument(doc, settings({ templates: ['{n} ', '{n} ', '{n} ', '{n} ', '{n} ', '{n} '] }));
  assert.deepEqual(applyText(doc, plan.requests), ['1 2024 Results']);
});

test('text typed into the edge of a named range is kept', () => {
  // Range covers "Chapter 1 – Intro" (Docs grew it), only the prefix is ours.
  const doc = makeDoc([['HEADING_2', 'Chapter 1 – Intro']], { ranges: [[0, 'Chapter 1 – Intro'.length]] });
  const plan = planDocument(doc, settings());
  assert.deepEqual(applyText(doc, plan.requests), ['Chapter 1 – Intro']);
  const created = plan.requests.find((r) => r.createNamedRange).createNamedRange.range;
  assert.equal(created.endIndex - created.startIndex, 'Chapter 1 – '.length);
});

test('old template is recognised after the template is changed', () => {
  const doc = makeDoc([['HEADING_2', 'Chapter 1 – Intro']], { ranges: [[0, 'Chapter 1 – '.length]] });
  const s = settings({
    templates: ['Kapittel {n}: ', '{n} ', '{n} ', '{n} ', '{n} ', '{n} '],
    knownTemplates: ['Chapter {n} – '],
  });
  assert.deepEqual(applyText(doc, planDocument(doc, s).requests), ['Kapittel 1: Intro']);
});

test('empty headings are not numbered', () => {
  const doc = makeDoc([
    ['HEADING_2', ''],
    ['HEADING_2', 'Real'],
  ]);
  assert.deepEqual(applyText(doc, planDocument(doc, settings()).requests), ['', 'Chapter 1 – Real']);
});

test('configurable top level and depth', () => {
  const doc = makeDoc([
    ['HEADING_1', 'One'],
    ['HEADING_2', 'Sub'],
    ['HEADING_3', 'Not numbered'],
  ]);
  const s = settings({ topLevel: 1, depth: 2, templates: ['{n}. ', '{n} ', '{n} ', '{n} ', '{n} ', '{n} '] });
  assert.deepEqual(applyText(doc, planDocument(doc, s).requests), ['1. One', '1.1 Sub', 'Not numbered']);
});

test('restartOnHigherHeading resets numbering at Heading 1', () => {
  const doc = makeDoc([
    ['HEADING_1', 'Part A'],
    ['HEADING_2', 'X'],
    ['HEADING_1', 'Part B'],
    ['HEADING_2', 'Y'],
  ]);
  const s = settings({ restartOnHigherHeading: true });
  assert.deepEqual(applyText(doc, planDocument(doc, s).requests), [
    'Part A',
    'Chapter 1 – X',
    'Part B',
    'Chapter 1 – Y',
  ]);
});

test('centered or indented headings are aligned left; bullets removed', () => {
  const doc = makeDoc(
    [
      ['HEADING_2', 'Centered'],
      ['HEADING_3', 'Listed'],
    ],
    {
      extraStyle: {
        0: { alignment: 'CENTER' },
        1: { indentStart: { magnitude: 36, unit: 'PT' } },
      },
    },
  );
  doc.body.content[2].paragraph.bullet = { listId: 'l1' };
  const reqs = planDocument(doc, settings()).requests;
  assert.equal(reqs.filter((r) => r.updateParagraphStyle).length, 2);
  assert.equal(reqs.filter((r) => r.deleteParagraphBullets).length, 1);
  const style = reqs.find((r) => r.updateParagraphStyle).updateParagraphStyle;
  assert.equal(style.paragraphStyle.alignment, 'START');
});

test('alignment inherited from the named style is detected', () => {
  const doc = makeDoc([['HEADING_2', 'Chapter 1 – T']], { ranges: [[0, 'Chapter 1 – '.length]] });
  doc.namedStyles = { styles: [{ namedStyleType: 'HEADING_2', paragraphStyle: { alignment: 'CENTER' } }] };
  const reqs = planDocument(doc, settings()).requests;
  assert.equal(reqs.length, 1);
  assert.ok(reqs[0].updateParagraphStyle);
});

test('document tabs are numbered independently with tabId in ranges', () => {
  const a = makeDoc([['HEADING_2', 'A']]);
  const b = makeDoc([['HEADING_2', 'B']]);
  const doc = {
    revisionId: 'rev',
    tabs: [
      { tabProperties: { tabId: 't.0' }, documentTab: a, childTabs: [{ tabProperties: { tabId: 't.1' }, documentTab: b }] },
    ],
  };
  const reqs = planDocument(doc, settings()).requests.filter((r) => r.insertText);
  assert.deepEqual(reqs.map((r) => [r.insertText.location.tabId, r.insertText.text]), [
    ['t.0', 'Chapter 1 – '],
    ['t.1', 'Chapter 1 – '],
  ]);
});

test('templateToRegex refuses ambiguous patterns', () => {
  assert.equal(templateToRegex('{n} ', 1), null);
  assert.ok(templateToRegex('{n} ', 2).test('1.2 x'));
  assert.ok(!templateToRegex('{n} ', 2).test('12 x'));
  assert.equal(templateToRegex('Static ', 1), null);
});
