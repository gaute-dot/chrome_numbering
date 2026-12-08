// Settings shared by the background worker, popup and options page.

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
