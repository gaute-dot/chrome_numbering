// Service worker: runs renumbering on request (popup, shortcut) or
// automatically after typing pauses in a Google Doc (auto mode).

import { loadSettings } from './settings.js';
import { outlineDocument, planDocument, planMarks } from './numbering.js';
import { ApiError, batchUpdate, docIdFromUrl, getDocument } from './docsApi.js';

const running = new Map(); // docId -> Promise of the run in progress
const autoTimers = new Map(); // tabId -> timeout id

function summary(plan, changed) {
  const { numbered, captions, refs, broken, unresolved, off } = plan;
  return { numbered, captions, refs, broken, unresolved, off, changed };
}

/**
 * Read the document, plan and write. opts.mode: 'apply' | 'remove';
 * opts.force: switch numbering back on if it was removed for this document.
 */
async function renumberOnce(docId, interactive, opts) {
  const settings = await loadSettings();
  for (let attempt = 0; attempt < 3; attempt++) {
    const doc = await getDocument(docId, interactive);
    const plan = planDocument(doc, settings, opts);
    if (!plan.requests.length) return summary(plan, 0);
    try {
      await batchUpdate(docId, plan.requests, doc.revisionId, interactive);
      return summary(plan, plan.changed);
    } catch (e) {
      // The document changed between read and write: read again and retry.
      const conflict = e instanceof ApiError && e.status === 400 && /revision/i.test(e.message);
      if (!conflict || attempt === 2) throw e;
    }
  }
  throw new Error('The document kept changing. Try again.');
}

/** Run jobs for the same document one after another. */
async function exclusive(docId, job) {
  const previous = running.get(docId) || Promise.resolve();
  const task = previous.catch(() => {}).then(job);
  running.set(docId, task);
  try {
    return await task;
  } finally {
    if (running.get(docId) === task) running.delete(docId);
  }
}

function renumber(docId, interactive, opts) {
  return exclusive(docId, () => renumberOnce(docId, interactive, opts));
}

async function setBadge(tabId, text, title) {
  try {
    await chrome.action.setBadgeText({ tabId, text });
    if (text) await chrome.action.setBadgeBackgroundColor({ tabId, color: text === '!' ? '#d93025' : '#1a73e8' });
    await chrome.action.setTitle({ tabId, title: title || 'Docs Heading Numbering' });
  } catch {
    // Tab may have closed.
  }
}

async function renumberTab(tab, interactive, opts = {}) {
  const docId = docIdFromUrl(tab?.url);
  if (!docId) throw new Error('The active tab is not a Google Docs document.');
  await setBadge(tab.id, '…');
  try {
    const result = await renumber(docId, interactive, opts);
    const problems = result.broken.length + result.unresolved.length;
    await setBadge(tab.id, problems ? '?' : '', problems ? `${problems} reference problem(s): open the popup` : '');
    return result;
  } catch (e) {
    await setBadge(tab.id, '!', `Numbering failed: ${e.message}`);
    throw e;
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'renumber') {
    chrome.tabs
      .get(msg.tabId)
      .then((tab) => renumberTab(tab, true, { force: true }))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((e) => sendResponse({ ok: false, error: e.message }));
    return true; // async response
  }

  if (msg?.type === 'removeAll') {
    chrome.tabs
      .get(msg.tabId)
      .then((tab) => renumberTab(tab, true, { mode: 'remove' }))
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (msg?.type === 'outline') {
    (async () => {
      const tab = await chrome.tabs.get(msg.tabId);
      const docId = docIdFromUrl(tab.url);
      if (!docId) throw new Error('The active tab is not a Google Docs document.');
      const [doc, settings] = await Promise.all([getDocument(docId, true), loadSettings()]);
      return outlineDocument(doc, settings);
    })()
      .then((outline) => sendResponse({ ok: true, ...outline }))
      .catch((e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (msg?.type === 'setMarks') {
    (async () => {
      const tab = await chrome.tabs.get(msg.tabId);
      const docId = docIdFromUrl(tab.url);
      if (!docId) throw new Error('The active tab is not a Google Docs document.');
      const doc = await getDocument(docId, true);
      if (doc.revisionId !== msg.revisionId) {
        throw new Error('The document changed. Close and reopen the popup, then try again.');
      }
      const requests = planMarks(doc, msg.marks);
      if (requests.length) {
        await exclusive(docId, () => batchUpdate(docId, requests, doc.revisionId, true));
      }
      return renumberTab(tab, true, { force: true });
    })()
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (msg?.type === 'activity' && sender.tab?.id !== undefined) {
    scheduleAuto(sender.tab);
  }
  return false;
});

async function scheduleAuto(tab) {
  const settings = await loadSettings();
  if (!settings.autoMode || !docIdFromUrl(tab.url)) return;
  clearTimeout(autoTimers.get(tab.id));
  autoTimers.set(
    tab.id,
    setTimeout(() => {
      autoTimers.delete(tab.id);
      renumberTab(tab, false).catch(() => {
        /* badge already shows the error */
      });
    }, settings.autoDelaySec * 1000),
  );
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'renumber') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  renumberTab(tab, true, { force: true }).catch(() => {});
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('src/setup.html') });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  clearTimeout(autoTimers.get(tabId));
  autoTimers.delete(tabId);
});
