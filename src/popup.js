import { loadSettings, saveSettings } from './settings.js';
import { docIdFromUrl } from './docsApi.js';

const runBtn = document.getElementById('run');
const statusEl = document.getElementById('status');
const autoBox = document.getElementById('auto');
const hint = document.getElementById('hint');

function setStatus(text, kind = '') {
  statusEl.textContent = text;
  statusEl.className = `status ${kind}`;
}

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const settings = await loadSettings();
autoBox.checked = settings.autoMode;
hint.textContent = `Numbering Heading ${settings.topLevel}` +
  (settings.depth > 1 ? ` to Heading ${settings.topLevel + settings.depth - 1}` : '') + '.';

const clientId = chrome.runtime.getManifest().oauth2?.client_id || '';
if (clientId.startsWith('YOUR_CLIENT_ID')) {
  runBtn.disabled = true;
  setStatus('Setup not finished: click "Setup / test" below.', 'error');
} else if (!docIdFromUrl(tab?.url)) {
  runBtn.disabled = true;
  setStatus('Open a Google Docs document to use this.');
}

const commands = await chrome.commands.getAll();
const cmd = commands.find((c) => c.name === 'renumber');
document.getElementById('shortcut').textContent = cmd?.shortcut || 'not set';

runBtn.addEventListener('click', async () => {
  runBtn.disabled = true;
  setStatus('Renumbering…');
  const res = await chrome.runtime.sendMessage({ type: 'renumber', tabId: tab.id });
  runBtn.disabled = false;
  if (!res?.ok) return setStatus(res?.error || 'Unknown error', 'error');
  setStatus(
    res.changed
      ? `Done: ${res.numbered} headings numbered, ${res.changed} updated.`
      : `Already up to date (${res.numbered} headings).`,
    'ok',
  );
});

autoBox.addEventListener('change', async () => {
  await saveSettings({ autoMode: autoBox.checked });
  setStatus(autoBox.checked ? 'Auto mode on. Reload open Docs tabs once if needed.' : 'Auto mode off.');
});

document.getElementById('options').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

document.getElementById('setup').addEventListener('click', (e) => {
  e.preventDefault();
  chrome.tabs.create({ url: chrome.runtime.getURL('src/setup.html') });
});
