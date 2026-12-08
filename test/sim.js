// Tiny Google Docs simulator for tests: holds paragraphs and named ranges,
// produces Docs API JSON, and applies batchUpdate requests to itself.
// Approximates Docs behaviour for the request types the extension uses.

export class SimDoc {
  /** @param {Array<[string, string, object?]>} paras [namedStyleType, text, extra paragraphStyle] */
  constructor(paras) {
    this.styles = paras.map(([style, , extra], i) => ({
      namedStyleType: style,
      ...(style.startsWith('HEADING') ? { headingId: `h.${i}` } : {}),
      ...(extra || {}),
    }));
    this.text = paras.map(([, t]) => `${t}\n`).join('');
    this.ranges = []; // { id, name, start, end } in document indices
    this.nextId = 1;
    this.rev = 1;
  }

  /** Paragraph texts without newlines. */
  lines() {
    return this.text.split('\n').slice(0, -1);
  }

  paragraphStart(i) {
    const lines = this.lines();
    let idx = 1;
    for (let k = 0; k < i; k++) idx += lines[k].length + 1;
    return idx;
  }

  /** Add a named range over (part of) paragraph i: [offset, offset+len) or the whole text. */
  mark(name, i, offset = 0, len) {
    const start = this.paragraphStart(i) + offset;
    const end = start + (len ?? this.lines()[i].length - offset);
    this.ranges.push({ id: `n${this.nextId++}`, name, start, end });
  }

  toJSON() {
    const content = [{ endIndex: 1, sectionBreak: {} }];
    let idx = 1;
    this.lines().forEach((line, i) => {
      const full = `${line}\n`;
      content.push({
        startIndex: idx,
        endIndex: idx + full.length,
        paragraph: {
          elements: [{ startIndex: idx, endIndex: idx + full.length, textRun: { content: full } }],
          paragraphStyle: { ...this.styles[i] },
        },
      });
      idx += full.length;
    });
    const namedRanges = {};
    for (const r of this.ranges) {
      namedRanges[r.name] ??= { name: r.name, namedRanges: [] };
      namedRanges[r.name].namedRanges.push({ namedRangeId: r.id, name: r.name, ranges: [{ startIndex: r.start, endIndex: r.end }] });
    }
    return { revisionId: `rev${this.rev}`, body: { content }, namedRanges, namedStyles: { styles: [] } };
  }

  apply(requests) {
    for (const r of requests) {
      if (r.insertText) {
        const pos = r.insertText.location.index;
        const t = r.insertText.text;
        this.text = this.text.slice(0, pos - 1) + t + this.text.slice(pos - 1);
        for (const nr of this.ranges) {
          if (nr.start >= pos) nr.start += t.length;
          if (nr.end > pos || (nr.end === pos && nr.start + t.length === pos + t.length && nr.start > pos)) nr.end += t.length;
        }
      } else if (r.deleteContentRange) {
        const { startIndex: a, endIndex: b } = r.deleteContentRange.range;
        if (this.text.slice(a - 1, b - 1).includes('\n')) throw new Error('deleting a newline');
        this.text = this.text.slice(0, a - 1) + this.text.slice(b - 1);
        const len = b - a;
        const shift = (x) => (x <= a ? x : x >= b ? x - len : a);
        for (const nr of this.ranges) {
          nr.start = shift(nr.start);
          nr.end = shift(nr.end);
        }
        this.ranges = this.ranges.filter((nr) => nr.end > nr.start);
      } else if (r.createNamedRange) {
        const { startIndex, endIndex } = r.createNamedRange.range;
        if (endIndex <= startIndex) throw new Error('empty named range');
        this.ranges.push({ id: `n${this.nextId++}`, name: r.createNamedRange.name, start: startIndex, end: endIndex });
      } else if (r.deleteNamedRange) {
        const before = this.ranges.length;
        this.ranges = this.ranges.filter((nr) => nr.id !== r.deleteNamedRange.namedRangeId);
        if (this.ranges.length === before) throw new Error(`no named range ${r.deleteNamedRange.namedRangeId}`);
      } else if (r.updateParagraphStyle || r.deleteParagraphBullets) {
        // Style changes don't affect text or ranges.
      } else {
        throw new Error(`unsupported request ${Object.keys(r)[0]}`);
      }
    }
    this.rev += 1;
  }
}
