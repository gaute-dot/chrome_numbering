// Pure numbering logic: reads a Google Docs API document resource and
// produces the batchUpdate requests that bring heading numbers, figure/table
// caption numbers and cross-references up to date.
// No Chrome APIs here, so it can be unit-tested in Node.

/** Name of the Docs named range that marks every prefix this extension wrote. */
export const RANGE_NAME = 'chrome_numbering_prefix';

const HEADING_RE = /^HEADING_([1-6])$/;

// ---------------------------------------------------------------------------
// Counting styles: 1, 01, A, a, I, i
// ---------------------------------------------------------------------------

export const FORMATS = ['decimal', 'decimal-zero', 'upper-alpha', 'lower-alpha', 'upper-roman', 'lower-roman'];

function toAlpha(n) {
  let s = '';
  while (n > 0) {
    n -= 1;
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26);
  }
  return s;
}

function toRoman(n) {
  const table = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let s = '';
  for (const [v, r] of table) while (n >= v) { s += r; n -= v; }
  return s;
}

/** One counter in a counting style. 0 (a missing level) is always "0". */
export function formatCounter(n, format = 'decimal') {
  if (typeof n !== 'number') return String(n);
  if (n <= 0) return '0';
  switch (format) {
    case 'decimal-zero': return String(n).padStart(2, '0');
    case 'upper-alpha': return toAlpha(n);
    case 'lower-alpha': return toAlpha(n).toLowerCase();
    case 'upper-roman': return toRoman(n);
    case 'lower-roman': return toRoman(n).toLowerCase();
    default: return String(n);
  }
}

/** Regex source for one counter in the given style(s); always also accepts "0". */
function counterPattern(formats) {
  const list = [...new Set([].concat(formats || 'decimal'))];
  const src = list.map((f) => ({
    'decimal-zero': '\\d{2,}',
    'upper-alpha': '[A-Z]{1,3}',
    'lower-alpha': '[a-z]{1,3}',
    'upper-roman': '[IVXLCDM]{1,8}',
    'lower-roman': '[ivxlcdm]{1,8}',
  }[f] || '\\d+'));
  if (!list.includes('decimal')) src.push('0');
  return src.length === 1 ? src[0] : `(?:${src.join('|')})`;
}

/**
 * Fill a template such as "Chapter {n} – " with a number.
 * {n} = full number (e.g. "2.1.3"), {#} = this level's own number (e.g. "3").
 * `formats` gives the counting style per level (default: 1, 2, 3).
 */
export function formatPrefix(template, parts, formats = []) {
  const shown = parts.map((n, i) => formatCounter(n, formats[i]));
  const full = shown.join('.');
  const own = shown[shown.length - 1];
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
export function templateToRegex(template, componentCount, { anchored = true, allowAmbiguous = false, formats = [] } = {}) {
  const comp = (i) => counterPattern(formats[i]);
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
      src += Array.from({ length: componentCount }, (_, i) => comp(i)).join('\\.');
    } else {
      src += comp(componentCount - 1);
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

/** All ranges of all named ranges whose name starts with `prefix`, with the rest of the name as `key`. */
function collectRangesByPrefix(namedRanges, prefix) {
  const out = [];
  for (const [name, group] of Object.entries(namedRanges || {})) {
    if (!name.startsWith(prefix)) continue;
    for (const nr of group.namedRanges || []) {
      for (const r of nr.ranges || []) {
        out.push({ id: nr.namedRangeId, key: name.slice(prefix.length), start: r.startIndex ?? 0, end: r.endIndex ?? 0 });
      }
    }
  }
  return out;
}

function collectRanges(namedRanges, name = RANGE_NAME) {
  const group = namedRanges?.[name];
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
  return new Set([...settings.templates, ...(settings.knownTemplates || []), settings.appendixTemplate || 'Appendix {n} – ']);
}

const ALL_FORMATS = Array(6).fill(FORMATS);

/**
 * Counting styles that may appear at each position of an existing prefix made
 * from `template`: the configured style (and plain numbers, from before a
 * style change). Letters at the top level only for the appendix template, so
 * a title like "A. Smith's theory" is never mistaken for a number.
 */
function recognisedFormats(settings, template) {
  const f = settings.formats || [];
  const appendix = template === (settings.appendixTemplate || 'Appendix {n} – ');
  return Array.from({ length: 6 }, (_, i) => [...new Set(['decimal', i === 0 && appendix ? 'upper-alpha' : f[i] || 'decimal'])]);
}

/** Longest prefix match at the start of an un-marked heading (copy-paste case). */
function fallbackSpan(text, pStart, settings) {
  let best = 0;
  for (const t of allTemplates(settings)) {
    for (let c = 1; c <= 6; c++) {
      const re = templateToRegex(t, c, { formats: recognisedFormats(settings, t) });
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
      // Inside our own range any style we may have written is accepted.
      const re = templateToRegex(t, c, { anchored: false, allowAmbiguous: true, formats: ALL_FORMATS });
      const m = re && re.exec(spanText);
      if (m && m[0].length && (!best || m[0].length > best.len || (m[0].length === best.len && m.index < best.at))) {
        best = { at: m.index, len: m[0].length };
      }
    }
  }
  return best ? { start: span.start + best.at, end: span.start + best.at + best.len } : span;
}


// ---------------------------------------------------------------------------
// Names of the hidden named ranges stored in the document
// ---------------------------------------------------------------------------

/** Numbered part of a document (set from the popup). */
export const START_NAME = 'chrome_numbering_start';
export const END_NAME = 'chrome_numbering_end';
export const SKIP_NAME = 'chrome_numbering_skip';
/** First appendix: from this heading on, the top level counts A, B, C. */
export const APPENDIX_NAME = 'chrome_numbering_appendix';
export const MARK_NAMES = [START_NAME, END_NAME, SKIP_NAME, APPENDIX_NAME];
/** Numbering switched off for this document ("Remove all numbers"). */
export const OFF_NAME = 'chrome_numbering_off';
/** Numbering was used in this document ("Renumber now" at least once): auto mode may act. */
export const ACTIVE_NAME = 'chrome_numbering_active';
/** Auto mode paused for this document. */
export const NOAUTO_NAME = 'chrome_numbering_noauto';
/** A cross-reference; the rest of the name is the target key. */
export const REF_PREFIX = 'chrome_numbering_ref|';
/** Marks a caption (or heading without headingId) as a reference target. */
export const TGT_PREFIX = 'chrome_numbering_tgt|';

const PLACEHOLDER_RE = /\[\[([^[\]\n]{1,200})\]\]/g;
const REF_TEXT_RE = /\?\?|[0-9A-Za-z]+(?:\.[0-9A-Za-z]+)*/;

// ---------------------------------------------------------------------------
// Captions
// ---------------------------------------------------------------------------

export function captionLabels(settings) {
  return String(settings.captionLabels || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Matches the start of a caption: label, optional number (or ??), separator.
 * E.g. "Figure: ", "Figure 3: ", "Table 2.1 – ", "Figur. ".
 */
function captionRegex(labels) {
  if (!labels.length) return null;
  const alt = [...labels].sort((a, b) => b.length - a.length).map(escapeRe).join('|');
  return new RegExp(`^(${alt})(?:[ \\u00a0]+(?:\\d+(?:\\.\\d+)*|(?:[A-Z]{1,3}|[IVXLCDM]{1,8})(?:\\.\\d+)+|\\?\\?))?[ \\u00a0]*[:.\\u2013\\u2014-][ \\u00a0]*`, 'i');
}

function canonicalLabel(labels, found) {
  return labels.find((l) => l.toLowerCase() === found.toLowerCase()) || found;
}

function normalizeTitle(s) {
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

// ---------------------------------------------------------------------------
// Reading a body (one document tab)
// ---------------------------------------------------------------------------

/** Indexes of paragraphs that overlap a named range with the given name. */
function markedParagraphs(paragraphs, namedRanges, name) {
  const out = new Set();
  for (const r of collectRanges(namedRanges, name)) {
    const idx = overlapIndex(paragraphs, r);
    if (idx !== -1) out.add(idx);
  }
  return out;
}

function overlapIndex(paragraphs, r) {
  return paragraphs.findIndex((p) => r.start < p.end && Math.max(r.end, r.start + 1) > p.start);
}

function startIndex(paragraphs, r) {
  return paragraphs.findIndex((p) => r.start >= p.start && r.start < p.end);
}

/**
 * Every paragraph with its kind (heading / caption), current prefix spans,
 * title and whether it belongs to the numbered part.
 */
function analyzeBody(bodyTab, settings) {
  const { body, namedRanges } = bodyTab;
  const paragraphs = collectParagraphs(body?.content, []);
  const top = settings.topLevel;
  const bottom = Math.min(6, top + settings.depth - 1);
  const labels = captionLabels(settings);
  const capRe = captionRegex(labels);

  // Prefix ranges: assigned to the paragraph that contains their start.
  const prefixByPara = new Map();
  const orphanIds = new Set();
  for (const r of collectRanges(namedRanges, RANGE_NAME)) {
    const idx = startIndex(paragraphs, r);
    if (idx === -1) orphanIds.add(r.id);
    else {
      if (!prefixByPara.has(idx)) prefixByPara.set(idx, []);
      prefixByPara.get(idx).push(r);
    }
  }

  // Numbered part: from the start-marked paragraph (default: beginning) up to,
  // but not including, the first end-marked paragraph after it (default: end).
  const starts = markedParagraphs(paragraphs, namedRanges, START_NAME);
  const ends = markedParagraphs(paragraphs, namedRanges, END_NAME);
  const skips = markedParagraphs(paragraphs, namedRanges, SKIP_NAME);
  const appendices = markedParagraphs(paragraphs, namedRanges, APPENDIX_NAME);
  // Appendices are numbered even when they come after the stop heading
  // (typical: … Conclusion | References (not numbered) | Appendix A …).
  const appendixIdx = appendices.size ? Math.min(...appendices) : Infinity;
  const startIdx = starts.size ? Math.min(...starts) : 0;
  const endIdx = Math.min(Infinity, ...[...ends].filter((i) => i > startIdx));

  const tgtByPara = new Map();
  for (const r of collectRangesByPrefix(namedRanges, TGT_PREFIX)) {
    const idx = overlapIndex(paragraphs, r);
    if (idx !== -1 && !tgtByPara.has(idx)) tgtByPara.set(idx, r.key);
  }

  const paras = paragraphs.map((p, idx) => {
    const pStyle = p.paragraph.paragraphStyle || {};
    const type = pStyle.namedStyleType || 'NORMAL_TEXT';
    const hm = HEADING_RE.exec(type);
    const headingLevel = hm ? Number(hm[1]) : null;
    const inPart = ((idx >= startIdx && idx < endIdx) || idx >= appendixIdx) && !skips.has(idx);
    const text = paragraphText(p);
    const own = prefixByPara.get(idx) || [];
    const lastTextIndex = p.end - 1; // never touch the paragraph's newline
    const ownSpans = mergeSpans(own.map((r) => ({ start: r.start, end: Math.min(r.end, lastTextIndex) })));

    const info = {
      p, idx, pStyle, type, headingLevel, text, own,
      kind: null, label: null, spans: [], title: '', included: false,
      numberableLevel: false,
      isStart: starts.has(idx), isEnd: ends.has(idx), isSkip: skips.has(idx), isAppendix: appendices.has(idx),
      targetKey: headingLevel !== null && pStyle.headingId ? `h:${pStyle.headingId}` : tgtByPara.get(idx) || null,
    };

    if (headingLevel !== null) {
      info.kind = 'heading';
      info.numberableLevel = headingLevel >= top && headingLevel <= bottom;
      info.included = info.numberableLevel && inPart;
      info.spans = ownSpans.map((s) => narrowSpan(s, text, p.start, settings));
      if (!own.length && info.included) info.spans = fallbackSpan(text, p.start, settings);
    } else {
      const m = capRe && capRe.exec(text);
      if (m) {
        info.kind = 'caption';
        info.label = canonicalLabel(labels, m[1]);
        info.spans = [{ start: p.start, end: p.start + m[0].length }];
        info.included = settings.captionsEnabled && inPart;
        // Our own range may extend past the caption prefix; never delete more than the prefix.
      } else {
        info.spans = ownSpans; // prefix left over from a former heading: remove it
      }
    }
    info.title = textWithout(text, p.start, info.spans).replace(/\n$/, '').trim();
    if (!info.title) info.included = false;
    return info;
  });

  return { paras, orphanIds };
}

/**
 * Work out every number: heading prefixes, caption prefixes and the number a
 * cross-reference to each target should show.
 */
function computeNumbers(paras, settings, removing) {
  const top = settings.topLevel;
  const counters = [0, 0, 0, 0, 0, 0];
  let capCounters = {};
  const chapterMode = settings.captionMode === 'chapter';
  const baseFormats = settings.formats || [];
  let inAppendix = false;
  let formats = baseFormats;

  for (const info of paras) {
    info.desired = null; // prefix text, or null = no prefix
    info.keepRange = false; // whether the prefix is marked as ours
    info.number = null; // number shown by cross-references

    if (info.isAppendix && !inAppendix) {
      // (only the first appendix marker counts)
      // Appendices: the top level restarts and counts A, B, C; figures become A.1.
      inAppendix = true;
      formats = ['upper-alpha', ...baseFormats.slice(1)];
      counters.fill(0);
      capCounters = {};
    }
    const perChapter = chapterMode || inAppendix;

    if (info.kind === 'heading') {
      if (info.headingLevel < top && settings.restartOnHigherHeading) {
        counters.fill(0);
        if (perChapter) capCounters = {};
      }
      if (info.included && !removing) {
        const k = info.headingLevel - top;
        counters[k] += 1;
        for (let j = k + 1; j < counters.length; j++) counters[j] = 0;
        if (k === 0 && perChapter) capCounters = {};
        const parts = counters.slice(0, k + 1);
        info.number = parts.map((n, i) => formatCounter(n, formats[i])).join('.');
        const template = k === 0 && inAppendix ? settings.appendixTemplate || 'Appendix {n} – ' : settings.templates[k] ?? '{n} ';
        info.desired = formatPrefix(template, parts, formats);
        info.keepRange = true;
      }
    } else if (info.kind === 'caption') {
      if (info.included && !removing) {
        const c = (capCounters[info.label] || 0) + 1;
        capCounters[info.label] = c;
        info.number = perChapter && counters[0] > 0 ? `${formatCounter(counters[0], formats[0])}.${c}` : String(c);
        info.desired = `${info.label} ${info.number}${settings.captionSeparator}`;
        info.keepRange = true;
      } else if (info.own.length) {
        // Previously numbered by us: back to the unnumbered form "Figure: ".
        info.desired = `${info.label}${settings.captionSeparator}`;
      } else {
        info.desired = undefined; // not ours, leave untouched
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Planning
// ---------------------------------------------------------------------------

let idCounter = 0;
function newTargetId() {
  idCounter += 1;
  return `c:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}${idCounter}`;
}

/**
 * Plan the requests for one body (one document tab).
 * @param {'apply'|'remove'} mode
 */
export function planBody(bodyTab, settings, mode = 'apply') {
  const removing = mode === 'remove';
  const { tabId, namedStyles, namedRanges } = bodyTab;
  const withTab = (range) => (tabId ? { ...range, tabId } : range);
  const styles = namedStyleMap(namedStyles);
  const { paras, orphanIds } = analyzeBody(bodyTab, settings);
  computeNumbers(paras, settings, removing);

  // Target lookup for cross-references.
  const byKey = new Map();
  const byTitle = new Map();
  for (const info of paras) {
    if (info.kind && info.title && info.targetKey) byKey.set(info.targetKey, info);
  }
  // Same title twice: prefer numbered headings, then numbered captions.
  const passes = [
    (i) => i.kind === 'heading' && i.number,
    (i) => i.kind === 'caption' && i.number,
    (i) => i.kind === 'heading',
    (i) => i.kind === 'caption',
  ];
  for (const pass of passes) {
    for (const info of paras) {
      if (!info.title || !pass(info)) continue;
      const t = normalizeTitle(info.title);
      if (!byTitle.has(t)) byTitle.set(t, info);
    }
  }
  const newTargets = new Map(); // paragraph idx -> new target key
  const targetKeyFor = (info) => {
    if (info.targetKey) return info.targetKey;
    if (!newTargets.has(info.idx)) newTargets.set(info.idx, newTargetId());
    return newTargets.get(info.idx);
  };

  const edits = paras.map(() => []); // per paragraph: { pos, delLen, ins, deleteIds, create }
  const globalOps = [...orphanIds].map((id) => ({ deleteNamedRange: { namedRangeId: id } }));
  const stats = { numbered: 0, captions: 0, refs: 0, broken: [], unresolved: [], changed: 0 };
  const changedParas = new Set();

  // 1. Heading and caption prefixes.
  for (const info of paras) {
    const { p, text, own, spans, desired } = info;
    if (info.kind === 'heading' && info.number) stats.numbered += 1;
    if (info.kind === 'caption' && info.number) stats.captions += 1;
    if (desired === undefined) continue;

    const currentText =
      spans.length === 1 ? text.slice(spans[0].start - p.start, spans[0].end - p.start) : null;
    const textOk = desired !== null && spans.length === 1 && spans[0].start === p.start && currentText === desired;

    if (desired === null) {
      if (own.length || spans.length) {
        globalOps.push(...own.map((r) => ({ deleteNamedRange: { namedRangeId: r.id } })));
        for (const s of [...spans].reverse()) {
          edits[info.idx].push({ pos: s.start, delLen: s.end - s.start, ins: '' });
        }
        changedParas.add(info.idx);
      }
      continue;
    }

    const rangeOk = info.keepRange
      ? textOk && own.length === 1 && own[0].start === spans[0].start && own[0].end === spans[0].end
      : textOk && own.length === 0;
    if (rangeOk) continue;

    globalOps.push(...own.map((r) => ({ deleteNamedRange: { namedRangeId: r.id } })));
    const create = info.keepRange ? { name: RANGE_NAME, len: desired.length } : null;
    if (textOk) {
      if (create) edits[info.idx].push({ pos: p.start, delLen: 0, ins: '', create });
    } else {
      const span = spans[0] || { start: p.start, end: p.start };
      // Multiple spans (rare): delete extra ones separately.
      for (const s of spans.slice(1)) edits[info.idx].push({ pos: s.start, delLen: s.end - s.start, ins: '' });
      if (span.start !== p.start) {
        edits[info.idx].push({ pos: span.start, delLen: span.end - span.start, ins: '' });
        edits[info.idx].push({ pos: p.start, delLen: 0, ins: desired, create });
      } else {
        edits[info.idx].push({ pos: p.start, delLen: span.end - span.start, ins: desired, create });
      }
    }
    changedParas.add(info.idx);
  }

  // 2. Existing cross-references.
  const paragraphs = paras.map((i) => i.p);
  const refRanges = collectRangesByPrefix(namedRanges, REF_PREFIX);
  const refSpans = paras.map(() => []);
  for (const r of refRanges) {
    const idx = startIndex(paragraphs, r);
    if (idx === -1) {
      globalOps.push({ deleteNamedRange: { namedRangeId: r.id } });
      continue;
    }
    const info = paras[idx];
    const end = Math.min(r.end, info.p.end - 1);
    const rangeText = info.text.slice(r.start - info.p.start, end - info.p.start);
    const m = REF_TEXT_RE.exec(rangeText);
    if (!m) {
      // The reference text was edited away: forget the reference, keep the text.
      globalOps.push({ deleteNamedRange: { namedRangeId: r.id } });
      continue;
    }
    const pos = r.start + m.index;
    refSpans[idx].push({ start: pos, end: pos + m[0].length });
    const target = byKey.get(r.key);
    let want;
    if (removing) want = target ? `[[${target.title}]]` : m[0];
    else want = target?.number ?? '??';

    if (!removing) {
      stats.refs += 1;
      if (want === '??') stats.broken.push(target ? target.title : '(deleted)');
    }
    const exact = r.start === pos && r.end === pos + m[0].length;
    if (want === m[0] && exact && !removing) continue;
    globalOps.push({ deleteNamedRange: { namedRangeId: r.id } });
    const create = removing ? null : { name: REF_PREFIX + r.key, len: want.length };
    if (want === m[0]) {
      if (create) edits[idx].push({ pos, delLen: 0, ins: '', create }); // re-mark only
    } else {
      edits[idx].push({ pos, delLen: m[0].length, ins: want, create });
    }
    changedParas.add(idx);
  }

  // 3. New [[placeholders]].
  if (!removing && settings.referencesEnabled) {
    for (const info of paras) {
      const blocked = [...info.spans, ...refSpans[info.idx]];
      PLACEHOLDER_RE.lastIndex = 0;
      let m;
      while ((m = PLACEHOLDER_RE.exec(info.text))) {
        const pos = info.p.start + m.index;
        const end = pos + m[0].length;
        if (blocked.some((s) => pos < s.end && end > s.start)) continue;
        const target = byTitle.get(normalizeTitle(m[1]));
        if (!target) {
          stats.unresolved.push(m[1]);
          continue;
        }
        const key = targetKeyFor(target);
        const want = target.number ?? '??';
        stats.refs += 1;
        if (want === '??') stats.broken.push(target.title);
        edits[info.idx].push({ pos, delLen: m[0].length, ins: want, create: { name: REF_PREFIX + key, len: want.length } });
        changedParas.add(info.idx);
      }
    }
  }

  // 4. Emit requests, last paragraph first; inside a paragraph, last position first.
  const requests = [...new Map(globalOps.map((o) => [JSON.stringify(o), o])).values()];
  for (let i = paras.length - 1; i >= 0; i--) {
    const info = paras[i];
    const { p } = info;
    let delta = 0;
    for (const e of [...edits[i]].sort((a, b) => b.pos - a.pos || b.delLen - a.delLen)) {
      if (e.delLen) {
        requests.push({ deleteContentRange: { range: withTab({ startIndex: e.pos, endIndex: e.pos + e.delLen }) } });
      }
      if (e.ins) requests.push({ insertText: { location: withTab({ index: e.pos }), text: e.ins } });
      if (e.create && e.create.len > 0) {
        requests.push({
          createNamedRange: { name: e.create.name, range: withTab({ startIndex: e.pos, endIndex: e.pos + e.create.len }) },
        });
      }
      delta += e.ins.length - e.delLen;
    }

    if (info.kind === 'heading' && info.number && !removing) {
      const anchor = withTab({ startIndex: p.start, endIndex: p.start + 1 });
      const hasBullet = Boolean(p.paragraph.bullet) && settings.removeNativeLists;
      if (hasBullet) {
        requests.push({ deleteParagraphBullets: { range: anchor } });
        changedParas.add(i);
      }
      if (settings.forceLeftAlign && (hasBullet || needsLeftAlign(info.pStyle, styles[info.type]))) {
        requests.push({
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
        changedParas.add(i);
      }
    }

    if (newTargets.has(i)) {
      // Mark the title part of the target paragraph, in its post-edit position.
      const prefixLen =
        info.desired === undefined
          ? (info.spans.length ? info.spans[info.spans.length - 1].end - p.start : 0)
          : (info.desired ?? '').length;
      const startIdx = p.start + prefixLen;
      const endIdx = p.end + delta - 1;
      if (endIdx > startIdx) {
        requests.push({
          createNamedRange: { name: TGT_PREFIX + newTargets.get(i), range: withTab({ startIndex: startIdx, endIndex: endIdx }) },
        });
      }
    }
  }

  stats.changed = changedParas.size;
  return { requests, ...stats };
}

// ---------------------------------------------------------------------------
// Whole document
// ---------------------------------------------------------------------------

function flattenTabs(tabs, out = []) {
  for (const t of tabs || []) {
    if (t.documentTab) {
      out.push({ tabId: t.tabProperties?.tabId, tabTitle: t.tabProperties?.title, ...t.documentTab });
    }
    flattenTabs(t.childTabs, out);
  }
  return out;
}

function bodiesOf(doc) {
  return doc.tabs?.length
    ? flattenTabs(doc.tabs)
    : [{ body: doc.body, namedRanges: doc.namedRanges, namedStyles: doc.namedStyles }];
}

export function isNumberingOff(doc) {
  return bodiesOf(doc).some((b) => b.namedRanges?.[OFF_NAME]);
}

/**
 * Per-document state stored as hidden markers:
 * - active: numbering has been used here (any marker of ours exists), so auto mode may act,
 * - autoPaused: auto mode switched off for this document,
 * - off: "Remove all numbers" was used; numbering is off until "Renumber now".
 */
export function documentState(doc) {
  let active = false;
  let autoPaused = false;
  for (const b of bodiesOf(doc)) {
    for (const name of Object.keys(b.namedRanges || {})) {
      if (name === NOAUTO_NAME) autoPaused = true;
      else if (name.startsWith('chrome_numbering_')) active = true;
    }
  }
  return { active, autoPaused, off: isNumberingOff(doc) };
}

/** Requests creating a marker over the document's first paragraph (always survives our edits). */
function firstParagraphMarker(bodies, name) {
  const b = bodies[0];
  const first = b && collectParagraphs(b.body?.content, [])[0];
  if (!first) return [];
  const range = { startIndex: first.start, endIndex: first.end };
  return [{ createNamedRange: { name, range: b.tabId ? { ...range, tabId: b.tabId } : range } }];
}

function deleteMarkers(bodies, name) {
  const ids = new Set();
  for (const b of bodies) {
    for (const nr of b.namedRanges?.[name]?.namedRanges || []) ids.add(nr.namedRangeId);
  }
  return [...ids].map((id) => ({ deleteNamedRange: { namedRangeId: id } }));
}

/**
 * Plan requests for a whole document. Each tab is numbered independently.
 * @param {{mode?: 'apply'|'remove', force?: boolean, auto?: boolean}} opts
 *   mode 'remove' takes all numbers out and switches numbering off for the
 *   document. 'apply' with force (a manual run) switches it back on and marks
 *   the document as using numbering. auto (an automatic run) does nothing in
 *   documents that never used numbering, where auto mode is paused, or where
 *   numbering is off.
 */
export function planDocument(doc, settings, { mode = 'apply', force = false, auto = false } = {}) {
  const result = {
    requests: [], numbered: 0, captions: 0, refs: 0, broken: [], unresolved: [], changed: 0, off: false, skipped: null,
  };
  const bodies = bodiesOf(doc);
  const state = documentState(doc);

  if (mode === 'apply' && auto && !force) {
    if (state.off) return { ...result, off: true, skipped: 'off' };
    if (!state.active) return { ...result, skipped: 'not-used' };
    if (state.autoPaused) return { ...result, skipped: 'paused' };
  }
  if (mode === 'apply' && state.off) {
    if (!force) return { ...result, off: true };
    result.requests.push(...deleteMarkers(bodies, OFF_NAME));
  }
  if (mode === 'apply' && force && !bodies.some((b) => b.namedRanges?.[ACTIVE_NAME])) {
    result.requests.push(...firstParagraphMarker(bodies, ACTIVE_NAME));
  }
  if (mode === 'remove') {
    result.off = true;
    if (!state.off) result.requests.push(...firstParagraphMarker(bodies, OFF_NAME));
  }

  for (const b of bodies) {
    const r = planBody(b, settings, mode);
    result.requests.push(...r.requests);
    for (const k of ['numbered', 'captions', 'refs', 'changed']) result[k] += r[k];
    result.broken.push(...r.broken);
    result.unresolved.push(...r.unresolved);
  }
  return result;
}

/**
 * Requests that switch auto mode on or off for this document. Switching it on
 * also marks the document as using numbering, so auto mode starts here.
 */
export function planDocumentAuto(doc, enabled) {
  const bodies = bodiesOf(doc);
  if (!enabled) {
    return bodies.some((b) => b.namedRanges?.[NOAUTO_NAME]) ? [] : firstParagraphMarker(bodies, NOAUTO_NAME);
  }
  const requests = deleteMarkers(bodies, NOAUTO_NAME);
  if (!bodies.some((b) => b.namedRanges?.[ACTIVE_NAME])) requests.push(...firstParagraphMarker(bodies, ACTIVE_NAME));
  return requests;
}

/** Key that identifies a paragraph between reading the outline and saving marks. */
function paragraphKey(tabId, start) {
  return `${tabId || ''}@${start}`;
}

/**
 * Headings (all levels) and captions for the popup's start/stop/skip pickers.
 */
export function outlineDocument(doc, settings) {
  const items = [];
  for (const b of bodiesOf(doc)) {
    const { paras } = analyzeBody(b, settings);
    for (const info of paras) {
      if (!info.kind || !info.title) continue;
      if (info.kind === 'caption' && !settings.captionsEnabled) continue;
      items.push({
        key: paragraphKey(b.tabId, info.p.start),
        kind: info.kind,
        tabTitle: b.tabTitle || '',
        level: info.headingLevel,
        label: info.label,
        title: info.title,
        numberable: info.kind === 'caption' || info.numberableLevel,
        isStart: info.isStart,
        isEnd: info.isEnd,
        isSkip: info.isSkip,
        isAppendix: info.isAppendix,
      });
    }
  }
  return {
    revisionId: doc.revisionId,
    ...documentState(doc),
    headings: items.filter((i) => i.kind === 'heading'),
    captions: items.filter((i) => i.kind === 'caption'),
  };
}

/**
 * Requests that replace the start/stop/skip markers with new ones.
 * @param {{start?: string|null, end?: string|null, skip?: string[], appendix?: string|null}} marks paragraph keys
 */
export function planMarks(doc, marks) {
  const deletes = new Map();
  const create = [];
  const wanted = [
    ...(marks.start ? [[marks.start, START_NAME]] : []),
    ...(marks.end ? [[marks.end, END_NAME]] : []),
    ...(marks.skip || []).map((k) => [k, SKIP_NAME]),
    ...(marks.appendix ? [[marks.appendix, APPENDIX_NAME]] : []),
  ];
  const found = new Set();
  for (const b of bodiesOf(doc)) {
    for (const name of MARK_NAMES) {
      for (const nr of b.namedRanges?.[name]?.namedRanges || []) {
        deletes.set(nr.namedRangeId, { deleteNamedRange: { namedRangeId: nr.namedRangeId } });
      }
    }
    for (const p of collectParagraphs(b.body?.content, [])) {
      const key = paragraphKey(b.tabId, p.start);
      for (const [k, name] of wanted) {
        if (k !== key) continue;
        found.add(k);
        const range = { startIndex: p.start, endIndex: Math.max(p.start + 1, p.end - 1) };
        create.push({ createNamedRange: { name, range: b.tabId ? { ...range, tabId: b.tabId } : range } });
      }
    }
  }
  if (wanted.some(([k]) => !found.has(k))) {
    throw new Error('The document changed. Close and reopen the popup, then try again.');
  }
  return [...deletes.values(), ...create];
}
