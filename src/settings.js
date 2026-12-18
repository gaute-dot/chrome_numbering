// Settings shared by the background worker, popup and options page.

// Donation page, linked from the panel and the settings page.
export const DONATE_URL = 'https://buymeacoffee.com/gautebiversen';

export const DEFAULTS = Object.freeze({
  /** Heading style used as the top numbering level (2 = "Heading 2"). */
  topLevel: 2,
  /** How many heading levels below and including the top level are numbered. */
  depth: 3,
  /** Prefix template per numbering level. {n} = full number, {#} = own number. */
  templates: ['Chapter {n} – ', '{n} ', '{n} ', '{n} ', '{n} ', '{n} '],
  /** Every template ever saved, so old prefixes are still recognised. */
  knownTemplates: [],
  /** Restart numbering when a heading above the top level appears (e.g. Heading 1). */
  restartOnHigherHeading: false,
  /** Align numbered headings to the left with no indent. */
  forceLeftAlign: true,
  /** Remove Google Docs' own bullets/list numbering from numbered headings. */
  removeNativeLists: true,
  /** Number figure/table captions ("Figure: …" → "Figure 3: …"). */
  captionsEnabled: true,
  /** Caption labels, comma-separated. Each label is counted separately. */
  captionLabels: 'Figure, Table, Figur, Tabell',
  /** Text between caption number and caption text. */
  captionSeparator: ': ',
  /** 'document' = Figure 1, 2, 3 … ; 'chapter' = Figure 2.1, 2.2 … (restart per top-level heading). */
  captionMode: 'document',
  /** Replace [[Title]] placeholders with the number of that heading or caption. */
  referencesEnabled: true,
  /** Renumber automatically after typing pauses. */
  autoMode: false,
  /** Seconds of no typing before an automatic renumber. */
  autoDelaySec: 3,
});

export function normalize(raw) {
  const s = { ...DEFAULTS, ...(raw || {}) };
  s.topLevel = clamp(Number(s.topLevel) || DEFAULTS.topLevel, 1, 6);
  s.depth = clamp(Number(s.depth) || DEFAULTS.depth, 1, 7 - s.topLevel);
  s.templates = Array.from({ length: 6 }, (_, i) =>
    typeof s.templates?.[i] === 'string' ? s.templates[i] : DEFAULTS.templates[i],
  );
  s.knownTemplates = Array.isArray(s.knownTemplates) ? s.knownTemplates : [];
  s.captionMode = s.captionMode === 'chapter' ? 'chapter' : 'document';
  s.captionLabels = typeof s.captionLabels === 'string' ? s.captionLabels : DEFAULTS.captionLabels;
  s.captionSeparator = typeof s.captionSeparator === 'string' && s.captionSeparator ? s.captionSeparator : DEFAULTS.captionSeparator;
  s.autoDelaySec = clamp(Number(s.autoDelaySec) || DEFAULTS.autoDelaySec, 1, 60);
  return s;
}

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

export async function loadSettings() {
  const { settings } = await chrome.storage.sync.get('settings');
  return normalize(settings);
}

export async function saveSettings(partial) {
  const current = await loadSettings();
  const next = normalize({ ...current, ...partial });
  next.knownTemplates = [...new Set([...current.knownTemplates, ...current.templates, ...next.templates])];
  await chrome.storage.sync.set({ settings: next });
  return next;
}
