import { loadSettings, saveSettings } from './settings.js';
import { docIdFromUrl } from './docsApi.js';

const $ = (id) => document.getElementById(id);
const runBtn = $('run');
const autoBox = $('auto');
const startSel = $('start');
const endSel = $('end');
const skipList = $('skipList');
const saveBtn = $('saveMarks');

function setStatus(text, kind = '') {
  $('status').textContent = text;
  $('status').className = `status ${kind}`;
}

function resultText(res) {
  return res.changed
    ? `Done: ${res.numbered} headings numbered, ${res.changed} updated.`
    : `Already up to date (${res.numbered} headings).`;
}

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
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
  setStatus('Setup not finished: click "Setup / test" below.', 'error');
} else if (!isDoc) {
  runBtn.disabled = true;
  setStatus('Open a Google Docs document to use this.');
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
  const headings = res.headings;
  const showTabs = new Set(headings.map((h) => h.tabTitle)).size > 1;

  startSel.innerHTML = '';
  endSel.innerHTML = '';
  startSel.add(new Option('Beginning of document', ''));
  endSel.add(new Option('End of document (no limit)', ''));
  for (const h of headings) {
    startSel.add(new Option(label(h, showTabs), h.key, false, h.isStart));
    endSel.add(new Option(label(h, showTabs), h.key, false, h.isEnd));
  }

  skipList.innerHTML = '';
  const numberable = headings.filter((h) => h.numberable);
  for (const h of numberable) {
    const row = document.createElement('label');
    const box = Object.assign(document.createElement('input'), { type: 'checkbox', value: h.key, checked: h.isSkip });
    box.addEventListener('change', updateSkipCount);
    const text = document.createElement('span');
    text.textContent = label(h, showTabs).trim();
    row.style.paddingLeft = `${(h.level - settings.topLevel) * 14}px`;
    text.title = h.title;
    row.append(box, text);
    skipList.append(row);
  }
  if (!numberable.length) skipList.textContent = 'No headings of the numbered levels found.';
  updateSkipCount();
  if (headings.some((h) => h.isSkip)) $('skipBox').open = true;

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
  await loadOutline();
});

autoBox.addEventListener('change', async () => {
  await saveSettings({ autoMode: autoBox.checked });
  setStatus(autoBox.checked ? 'Auto mode on. Reload open Docs tabs once if needed.' : 'Auto mode off.');
});

$('options').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

$('setup').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: chrome.runtime.getURL('src/setup.html') });
});
