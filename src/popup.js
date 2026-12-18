import { DONATE_URL, FEEDBACK_URL, NEWS, loadSettings, saveSettings } from './settings.js';
import { docIdFromUrl } from './docsApi.js';

const $ = (id) => document.getElementById(id);
const runBtn = $('run');
const autoBox = $('auto');
const startSel = $('start');
const endSel = $('end');
const appendixSel = $('appendix');
const skipList = $('skipList');
const saveBtn = $('saveMarks');

function setStatus(text, kind = '') {
  $('status').textContent = text;
  $('status').className = `status ${kind}`;
}

function resultText(res) {
  const parts = [`${res.numbered} headings`];
  if (res.captions) parts.push(`${res.captions} captions`);
  if (res.refs) parts.push(`${res.refs} references`);
  const what = parts.join(', ');
  return res.changed ? `Done: ${what} (${res.changed} paragraphs updated).` : `Up to date: ${what}.`;
}

function showWarnings(res) {
  const box = $('warnings');
  box.innerHTML = '';
  const add = (text) => box.append(Object.assign(document.createElement('p'), { textContent: text }));
  if (res?.broken?.length) {
    add(`⚠ References to unnumbered or deleted items are shown as ??: ${[...new Set(res.broken)].join(', ')}`);
  }
  if (res?.unresolved?.length) {
    add(`⚠ No heading or caption found for: ${[...new Set(res.unresolved)].map((t) => `[[${t}]]`).join(', ')}`);
  }
}

// Opened from the toolbar icon: the active tab. Opened as the panel inside
// Google Docs: the tab is given in the URL (?tabId=…&embedded=1).
const params = new URLSearchParams(location.search);
const embedded = params.has('embedded');
const tab = params.has('tabId')
  ? await chrome.tabs.get(Number(params.get('tabId')))
  : (await chrome.tabs.query({ active: true, currentWindow: true }))[0];

if (embedded) {
  document.body.classList.add('embedded');
  // Tell the page how tall the panel content is, so the panel fits it.
  const report = () => window.parent.postMessage({ dhn: 'height', h: document.documentElement.scrollHeight }, '*');
  new ResizeObserver(report).observe(document.body);
  report();
}

const docAutoBox = $('docAuto');
let docState = null;

function showDocAuto(state) {
  docState = state;
  const hint = $('docAutoHint');
  docAutoBox.checked = Boolean(state && state.active && !state.autoPaused && !state.off);
  docAutoBox.disabled = !state || state.off;
  if (!state) hint.textContent = '';
  else if (state.off) hint.textContent = 'Numbering is off for this document ("Remove all numbers"). "Renumber now" switches it on again.';
  else if (!autoBox.checked) hint.textContent = 'Auto mode is off, so this switch has no effect until auto mode is turned on.';
  else if (!state.active) hint.textContent = 'This document has not been numbered yet. Auto mode starts here after "Renumber now", or tick the box.';
  else if (state.autoPaused) hint.textContent = 'Paused for this document: numbers only change with "Renumber now".';
  else hint.textContent = 'Numbers update a few seconds after typing stops.';
}

docAutoBox.addEventListener('change', async () => {
  const enabled = docAutoBox.checked;
  docAutoBox.disabled = true;
  const res = await chrome.runtime.sendMessage({ type: 'setDocAuto', tabId: tab.id, enabled });
  if (!res?.ok) {
    docAutoBox.checked = !enabled;
    docAutoBox.disabled = false;
    setStatus(res?.error || 'Could not change the setting.', 'error');
    return;
  }
  showDocAuto({ active: res.active, autoPaused: res.autoPaused, off: res.off });
  setStatus(enabled ? 'Auto-update is on for this document.' : 'Auto-update is paused for this document.', 'ok');
  await loadOutline();
});
const settings = await loadSettings();
autoBox.checked = settings.autoMode;
$('hint').textContent = `Numbering Heading ${settings.topLevel}` +
  (settings.depth > 1 ? ` to Heading ${settings.topLevel + settings.depth - 1}` : '') + '.';

const commands = await chrome.commands.getAll();
$('shortcut').textContent = commands.find((c) => c.name === 'renumber')?.shortcut || 'not set';

const clientId = chrome.runtime.getManifest().oauth2?.client_id || '';
const setupDone = !clientId.startsWith('YOUR_CLIENT_ID');
const isDoc = Boolean(docIdFromUrl(tab?.url));

if (!setupDone) {
  runBtn.disabled = true;
  $('removeAll').disabled = true;
  setStatus('Setup not finished: click "Setup / test" below.', 'error');
} else if (!isDoc) {
  runBtn.disabled = true;
  $('removeAll').disabled = true;
  setStatus('Open a Google Docs document to use this.');
  docAutoBox.disabled = true;
} else {
  loadOutline();
}

// ---- Numbered part (start / stop / skip) ----

let revisionId = null;

function label(h, showTabs) {
  const indent = ' '.repeat(Math.max(0, h.level - 1));
  const tabName = showTabs && h.tabTitle ? `[${h.tabTitle}] ` : '';
  return `${indent}${tabName}H${h.level} · ${h.title}`;
}

async function loadOutline(message) {
  saveBtn.disabled = true;
  const res = await chrome.runtime.sendMessage({ type: 'outline', tabId: tab.id });
  if (!res?.ok) {
    setStatus(res?.error || 'Could not read the document.', 'error');
    return;
  }
  revisionId = res.revisionId;
  showDocAuto({ active: res.active, autoPaused: res.autoPaused, off: res.off });
  const headings = res.headings;
  const showTabs = new Set(headings.map((h) => h.tabTitle)).size > 1;

  startSel.innerHTML = '';
  endSel.innerHTML = '';
  appendixSel.innerHTML = '';
  appendixSel.add(new Option('No appendices', ''));
  startSel.add(new Option('Beginning of document', ''));
  endSel.add(new Option('End of document (no limit)', ''));
  for (const h of headings) {
    startSel.add(new Option(label(h, showTabs), h.key, false, h.isStart));
    endSel.add(new Option(label(h, showTabs), h.key, false, h.isEnd));
    if (h.numberable) appendixSel.add(new Option(label(h, showTabs), h.key, false, h.isAppendix));
  }

  skipList.innerHTML = '';
  const addRow = (item, text, indent) => {
    const row = document.createElement('label');
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', value: item.key, checked: item.isSkip });
    box.addEventListener('change', updateSkipCount);
    const span = document.createElement('span');
    span.textContent = text;
    span.title = item.title;
    row.style.paddingLeft = `${indent * 14}px`;
    row.append(box, span);
    skipList.append(row);
  };
  const group = (text) => skipList.append(Object.assign(document.createElement('div'), { className: 'group', textContent: text }));
  const numberable = headings.filter((h) => h.numberable);
  const captions = res.captions || [];
  if (numberable.length) group('Headings');
  for (const h of numberable) addRow(h, label(h, showTabs).trim(), h.level - settings.topLevel);
  if (captions.length) group('Figures and tables');
  for (const c of captions) addRow(c, `${c.label} · ${c.title}`, 0);
  if (!numberable.length && !captions.length) skipList.textContent = 'No headings or captions to number found.';
  if (res.off) {
    setStatus('Numbering is switched off for this document. "Renumber now" switches it on again.');
  }
  updateSkipCount();
  if ([...headings, ...captions].some((h) => h.isSkip)) $('skipBox').open = true;

  $('partBox').hidden = false;
  saveBtn.disabled = false;
  if (message) setStatus(message, 'error');
}

function updateSkipCount() {
  $('skipCount').textContent = skipList.querySelectorAll('input:checked').length;
}

saveBtn.addEventListener('click', async () => {
  const startIdx = startSel.selectedIndex;
  const endIdx = endSel.selectedIndex;
  if (endSel.value && startIdx > 0 && endIdx <= startIdx) {
    setStatus('"Stop numbering at" must be a heading after the start heading.', 'error');
    return;
  }
  saveBtn.disabled = true;
  runBtn.disabled = true;
  setStatus('Saving and renumbering…');
  const marks = {
    start: startSel.value || null,
    end: endSel.value || null,
    appendix: appendixSel.value || null,
    skip: [...skipList.querySelectorAll('input:checked')].map((b) => b.value),
  };
  const res = await chrome.runtime.sendMessage({ type: 'setMarks', tabId: tab.id, revisionId, marks });
  runBtn.disabled = false;
  if (!res?.ok) {
    if (/document changed/i.test(res?.error || '')) {
      await loadOutline('The document changed meanwhile. The list was reloaded: check the choices and save again.');
    } else {
      saveBtn.disabled = false;
      setStatus(res?.error || 'Unknown error', 'error');
    }
    return;
  }
  setStatus(resultText(res), 'ok');
  showWarnings(res);
  await loadOutline();
});

// ---- Renumber / auto mode / links ----

runBtn.addEventListener('click', async () => {
  runBtn.disabled = true;
  setStatus('Renumbering…');
  const res = await chrome.runtime.sendMessage({ type: 'renumber', tabId: tab.id });
  runBtn.disabled = false;
  if (!res?.ok) return setStatus(res?.error || 'Unknown error', 'error');
  setStatus(resultText(res), 'ok');
  showWarnings(res);
  await loadOutline();
});

$('removeAll').addEventListener('click', async () => {
  const ok = confirm(
    'Remove all heading and caption numbers from this document?\n\n' +
      'References become [[…]] placeholders again. Numbering is switched off for this ' +
      'document (also auto mode) until "Renumber now" is clicked.',
  );
  if (!ok) return;
  runBtn.disabled = true;
  $('removeAll').disabled = true;
  setStatus('Removing numbers…');
  const res = await chrome.runtime.sendMessage({ type: 'removeAll', tabId: tab.id });
  runBtn.disabled = false;
  $('removeAll').disabled = false;
  if (!res?.ok) return setStatus(res?.error || 'Unknown error', 'error');
  showWarnings(null);
  setStatus('All numbers removed. Numbering is off for this document until "Renumber now".', 'ok');
  await loadOutline();
});

autoBox.addEventListener('change', async () => {
  await saveSettings({ autoMode: autoBox.checked });
  showDocAuto(docState);
  setStatus(
    autoBox.checked
      ? 'Auto mode on for documents that use numbering. Reload open Docs tabs once if needed.'
      : 'Auto mode off.',
  );
});

$('options').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

$('setup').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: chrome.runtime.getURL('src/setup.html') });
});

$('feedback').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: FEEDBACK_URL });
});

$('version').textContent = `v${chrome.runtime.getManifest().version}`;

// One-time "What's new" box after an update (flag set by the background worker).
const { news } = await chrome.storage.local.get('news');
if (news === NEWS.version) {
  $('newsTitle').textContent = `New in ${NEWS.version}`;
  $('newsItems').innerHTML = NEWS.items.map((t) => `<li>${t}</li>`).join('');
  $('news').hidden = false;
  $('newsOk').addEventListener('click', async () => {
    await chrome.storage.local.remove('news');
    $('news').hidden = true;
  });
}

$('donate').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: DONATE_URL });
});
