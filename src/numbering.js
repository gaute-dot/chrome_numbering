// Pure numbering logic: reads a Google Docs API document resource and
// produces the batchUpdate requests that bring heading numbers up to date.
// No Chrome APIs here, so it can be unit-tested in Node.

/** Name of the Docs named range that marks every prefix this extension wrote. */
export const RANGE_NAME = 'chrome_numbering_prefix';

const HEADING_RE = /^HEADING_([1-6])$/;

/**
 * Fill a template such as "Chapter {n} – " with a number.
 * {n} = full number (e.g. "2.1.3"), {#} = this level's own number (e.g. "3").
 */
export function formatPrefix(template, parts) {
  const full = parts.join('.');
  const own = String(parts[parts.length - 1]);
  return template.replace(/\{n\}/g, full).replace(/\{#\}/g, own);
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Regex that recognises a prefix produced by `template` for a number with
 * `componentCount` parts. Used only as a fallback for headings that carry no
 * named range (e.g. copy-pasted headings). Returns null when the pattern
 * would be too ambiguous to strip safely (e.g. "{n} " at level 1 would
 * also match a title like "2024 Results").
 */
export function templateToRegex(template, componentCount, { anchored = true, allowAmbiguous = false } = {}) {
  const tokenRe = /\{n\}|\{#\}/g;
  let src = anchored ? '^' : '';
  let literal = '';
  let last = 0;
  let hasToken = false;
  let m;
  while ((m = tokenRe.exec(template))) {
    const lit = template.slice(last, m.index);
    src += escapeRe(lit);
    literal += lit;
    if (m[0] === '{n}') {
      src += componentCount === 1 ? '\\d+' : `\\d+(?:\\.\\d+){${componentCount - 1}}`;
    } else {
      src += '\\d+';
    }
    hasToken = true;
    last = tokenRe.lastIndex;
  }
  const tail = template.slice(last);
  src += escapeRe(tail);
  literal += tail;
  if (!hasToken) return null;
  if (!allowAmbiguous && !literal.trim() && componentCount === 1) return null;
  return new RegExp(src);
}

function collectParagraphs(content, out) {
  for (const el of content || []) {
    if (el.paragraph) {
      out.push({
        start: el.startIndex ?? 0,
        end: el.endIndex,
        paragraph: el.paragraph,
      });
    } else if (el.table) {
      for (const row of el.table.tableRows || []) {
        for (const cell of row.tableCells || []) collectParagraphs(cell.content, out);
      }
    }
    // Table of contents content is skipped on purpose: Docs regenerates it.
  }
  return out;
}

function paragraphText(p) {
  let s = '';
  for (const e of p.paragraph.elements || []) {
    if (e.textRun) s += e.textRun.content;
    else s += '￼'.repeat((e.endIndex ?? 0) - (e.startIndex ?? 0));
  }
  return s;
}

function collectRanges(namedRanges) {
  const group = namedRanges?.[RANGE_NAME];
  const out = [];
  for (const nr of group?.namedRanges || []) {
    for (const r of nr.ranges || []) {
      out.push({ id: nr.namedRangeId, start: r.startIndex ?? 0, end: r.endIndex ?? 0 });
    }
  }
  return out;
}

function namedStyleMap(namedStyles) {
  const map = {};
  for (const s of namedStyles?.styles || []) map[s.namedStyleType] = s.paragraphStyle || {};
  return map;
}

function magnitude(dim) {
  return dim?.magnitude ?? 0;
}

function needsLeftAlign(pStyle, nStyle) {
  const align = pStyle.alignment ?? nStyle?.alignment ?? 'START';
  const indentStart = magnitude(pStyle.indentStart ?? nStyle?.indentStart);
  const indentFirst = magnitude(pStyle.indentFirstLine ?? nStyle?.indentFirstLine);
  return align !== 'START' || indentStart !== 0 || indentFirst !== 0;
}

function mergeSpans(spans) {
  const sorted = spans.filter((s) => s.end > s.start).sort((a, b) => a.start - b.start);
  const out = [];
  for (const s of sorted) {
    const prev = out[out.length - 1];
    if (prev && s.start <= prev.end) prev.end = Math.max(prev.end, s.end);
    else out.push({ ...s });
  }
  return out;
}

/** Remove the given absolute spans from paragraph text. */
function textWithout(text, pStart, spans) {
  let result = '';
  let cursor = 0;
  for (const s of spans) {
    result += text.slice(cursor, s.start - pStart);
    cursor = s.end - pStart;
  }
  return result + text.slice(cursor);
}

function allTemplates(settings) {
  return new Set([...settings.templates, ...(settings.knownTemplates || [])]);
}

/** Longest prefix match at the start of an un-marked heading (copy-paste case). */
function fallbackSpan(text, pStart, settings) {
  let best = 0;
  for (const t of allTemplates(settings)) {
    for (let c = 1; c <= 6; c++) {
      const re = templateToRegex(t, c);
      const m = re && re.exec(text);
      if (m && m[0].length > best) best = m[0].length;
    }
  }
  return best ? [{ start: pStart, end: pStart + best }] : [];
}

/**
 * Narrow a named-range span to the part that still looks like a prefix, so
 * text a user typed at the edge of the range (which Docs may fold into the
 * range) is never deleted. If nothing matches (the prefix was edited by
 * hand), the whole span is treated as the prefix.
 */
function narrowSpan(span, text, pStart, settings) {
  const spanText = text.slice(span.start - pStart, span.end - pStart);
  let best = null;
  for (const t of allTemplates(settings)) {
    for (let c = 1; c <= 6; c++) {
      const re = templateToRegex(t, c, { anchored: false, allowAmbiguous: true });
      const m = re && re.exec(spanText);
      if (m && m[0].length && (!best || m[0].length > best.len || (m[0].length === best.len && m.index < best.at))) {
        best = { at: m.index, len: m[0].length };
      }
    }
  }
  return best ? { start: span.start + best.at, end: span.start + best.at + best.len } : span;
}

/**
 * Plan the requests for one body (one document tab).
 * @returns {{requests: object[], numbered: number, changed: number}}
 */
export function planBody({ body, namedRanges, namedStyles, tabId }, settings) {
  const withTab = (range) => (tabId ? { ...range, tabId } : range);
  const paragraphs = collectParagraphs(body?.content, []);
  const styles = namedStyleMap(namedStyles);
  const ranges = collectRanges(namedRanges);

  const top = settings.topLevel;
  const bottom = Math.min(6, top + settings.depth - 1);

  // Assign each named range to the paragraph that contains its start.
  const rangesByPara = new Map();
  const orphanIds = new Set();
  for (const r of ranges) {
    const idx = paragraphs.findIndex((p) => r.start >= p.start && r.start < p.end);
    if (idx === -1) orphanIds.add(r.id);
    else {
      if (!rangesByPara.has(idx)) rangesByPara.set(idx, []);
      rangesByPara.get(idx).push(r);
    }
  }

  const counters = [0, 0, 0, 0, 0, 0];
  const perParagraph = []; // ops per paragraph, in document order
  let numbered = 0;
  let changed = 0;

  paragraphs.forEach((p, idx) => {
    const ops = [];
    const pStyle = p.paragraph.paragraphStyle || {};
    const type = pStyle.namedStyleType || 'NORMAL_TEXT';
    const hm = HEADING_RE.exec(type);
    const headingLevel = hm ? Number(hm[1]) : null;
    const inRange = headingLevel !== null && headingLevel >= top && headingLevel <= bottom;

    const text = paragraphText(p);
    const own = rangesByPara.get(idx) || [];
    const lastTextIndex = p.end - 1; // never touch the paragraph's newline
    let spans = mergeSpans(
      own.map((r) => ({ start: r.start, end: Math.min(r.end, lastTextIndex) })),
    ).map((s) => narrowSpan(s, text, p.start, settings));
    if (!own.length && inRange) spans = fallbackSpan(text, p.start, settings);

    const title = textWithout(text, p.start, spans).replace(/\n$/, '').trim();

    if (headingLevel !== null && headingLevel < top && settings.restartOnHigherHeading) {
      counters.fill(0);
    }

    let desired = null;
    if (inRange && title) {
      const k = headingLevel - top;
      counters[k] += 1;
      for (let j = k + 1; j < counters.length; j++) counters[j] = 0;
      desired = formatPrefix(settings.templates[k] ?? '{n} ', counters.slice(0, k + 1));
      numbered += 1;
    }

    const currentText =
      spans.length === 1 ? text.slice(spans[0].start - p.start, spans[0].end - p.start) : null;
    const textOk =
      desired !== null &&
      spans.length === 1 &&
      spans[0].start === p.start &&
      currentText === desired;
    const rangeOk =
      textOk && own.length === 1 && own[0].start === spans[0].start && own[0].end === spans[0].end;

    let paragraphChanged = false;

    if (desired === null) {
      // Not (or no longer) a numbered heading: remove any prefix we added earlier.
      if (own.length || spans.length) {
        for (const r of own) ops.push({ deleteNamedRange: { namedRangeId: r.id } });
        for (const s of [...spans].reverse()) {
          ops.push({ deleteContentRange: { range: withTab({ startIndex: s.start, endIndex: s.end }) } });
        }
        paragraphChanged = true;
      }
    } else if (!rangeOk) {
      for (const r of own) ops.push({ deleteNamedRange: { namedRangeId: r.id } });
      if (!textOk) {
        for (const s of [...spans].reverse()) {
          ops.push({ deleteContentRange: { range: withTab({ startIndex: s.start, endIndex: s.end }) } });
        }
        ops.push({ insertText: { location: withTab({ index: p.start }), text: desired } });
      }
      ops.push({
        createNamedRange: {
          name: RANGE_NAME,
          range: withTab({ startIndex: p.start, endIndex: p.start + desired.length }),
        },
      });
      paragraphChanged = true;
    }

    if (desired !== null) {
      const anchor = withTab({ startIndex: p.start, endIndex: p.start + 1 });
      const hasBullet = Boolean(p.paragraph.bullet) && settings.removeNativeLists;
      if (hasBullet) {
        ops.push({ deleteParagraphBullets: { range: anchor } });
        paragraphChanged = true;
      }
      if (settings.forceLeftAlign && (hasBullet || needsLeftAlign(pStyle, styles[type]))) {
        ops.push({
          updateParagraphStyle: {
            range: anchor,
            paragraphStyle: {
              alignment: 'START',
              indentStart: { magnitude: 0, unit: 'PT' },
              indentFirstLine: { magnitude: 0, unit: 'PT' },
            },
            fields: 'alignment,indentStart,indentFirstLine',
          },
        });
        paragraphChanged = true;
      }
    }

    if (paragraphChanged) changed += 1;
    perParagraph.push(ops);
  });

  // Apply from the end of the document backwards so earlier indices stay valid.
  const requests = [...orphanIds].map((id) => ({ deleteNamedRange: { namedRangeId: id } }));
  for (let i = perParagraph.length - 1; i >= 0; i--) requests.push(...perParagraph[i]);
  return { requests, numbered, changed };
}

function flattenTabs(tabs, out = []) {
  for (const t of tabs || []) {
    if (t.documentTab) out.push({ tabId: t.tabProperties?.tabId, ...t.documentTab });
    flattenTabs(t.childTabs, out);
  }
  return out;
}

/**
 * Plan requests for a whole document. Works with documents fetched with or
 * without `includeTabsContent=true`. Each tab is numbered independently.
 */
export function planDocument(doc, settings) {
  const bodies = doc.tabs?.length
    ? flattenTabs(doc.tabs)
    : [{ body: doc.body, namedRanges: doc.namedRanges, namedStyles: doc.namedStyles }];
  const result = { requests: [], numbered: 0, changed: 0 };
  for (const b of bodies) {
    const r = planBody(b, settings);
    result.requests.push(...r.requests);
    result.numbered += r.numbered;
    result.changed += r.changed;
  }
  return result;
}
