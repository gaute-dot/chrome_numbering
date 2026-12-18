// Service worker: runs renumbering on request (popup, shortcut) or
// automatically after typing pauses in a Google Doc (auto mode).

import { NEWS, compareVersions, loadSettings } from './settings.js';
import { documentState, outlineDocument, planDocument, planDocumentAuto, planMarks } from './numbering.js';
import { ApiError, batchUpdate, docIdFromUrl, getDocument } from './docsApi.js';
import { friendlyError } from './errors.js';

const running = new Map(); // docId -> Promise of the run in progress
const autoTimers = new Map(); // tabId -> timeout id

function summary(plan, changed) {
  const { numbered, captions, refs, broken, unresolved, off, skipped } = plan;
  return { numbered, captions, refs, broken, unresolved, off, skipped, changed };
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

// Documents where auto mode currently does nothing (never numbered, paused or
// off), so typing there doesn't call the API every few seconds. Short-lived:
// a colleague may switch numbering on, and manual actions clear the entry.
const autoSkip = new Map(); // docId -> expiry timestamp
const AUTO_SKIP_MS = 60_000;

async function renumberTab(tab, interactive, opts = {}) {
  const docId = docIdFromUrl(tab?.url);
  if (!docId) throw new Error('This tab is not a Google Docs document.');
  if (!opts.auto) {
    autoSkip.delete(docId);
    await setBadge(tab.id, '…');
  }
  try {
    const result = await renumber(docId, interactive, opts);
    if (result.skipped) {
      autoSkip.set(docId, Date.now() + AUTO_SKIP_MS);
      return result;
    }
    const problems = result.broken.length + result.unresolved.length;
    await setBadge(tab.id, problems ? '?' : '', problems ? `${problems} reference problem(s): open the popup` : '');
    return result;
  } catch (e) {
    await setBadge(tab.id, '!', `Numbering failed: ${friendlyError(e)}`);
    throw e;
  }
}

/** The tab a message is about: given by the popup, or the tab the message came from (in-page panel). */
async function targetTab(msg, sender) {
  if (msg.tabId !== undefined) return chrome.tabs.get(msg.tabId);
  if (sender.tab) return sender.tab;
  throw new Error('No Google Docs tab found.');
}

/** Run an async handler and answer the message with its result. */
function respond(sendResponse, job) {
  job()
    .then((result) => sendResponse({ ok: true, ...result }))
    .catch((e) => sendResponse({ ok: false, error: friendlyError(e) }));
  return true; // async response
}

function docOf(tab) {
  const docId = docIdFromUrl(tab?.url);
  if (!docId) throw new Error('This tab is not a Google Docs document.');
  return docId;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg?.type) {
    case 'whoami':
      sendResponse({ tabId: sender.tab?.id });
      return false;

    case 'renumber':
      return respond(sendResponse, async () => renumberTab(await targetTab(msg, sender), true, { force: true }));

    case 'removeAll':
      return respond(sendResponse, async () => renumberTab(await targetTab(msg, sender), true, { mode: 'remove' }));

    case 'outline':
      return respond(sendResponse, async () => {
        const docId = docOf(await targetTab(msg, sender));
        const [doc, settings] = await Promise.all([getDocument(docId, true), loadSettings()]);
        return outlineDocument(doc, settings);
      });

    case 'setMarks':
      return respond(sendResponse, async () => {
        const tab = await targetTab(msg, sender);
        const docId = docOf(tab);
        const doc = await getDocument(docId, true);
        if (doc.revisionId !== msg.revisionId) {
          throw new Error('The document changed. Close and reopen the panel, then try again.');
        }
        const requests = planMarks(doc, msg.marks);
        if (requests.length) await exclusive(docId, () => batchUpdate(docId, requests, doc.revisionId, true));
        return renumberTab(tab, true, { force: true });
      });

    case 'setDocAuto':
      return respond(sendResponse, async () => {
        const docId = docOf(await targetTab(msg, sender));
        autoSkip.delete(docId);
        return exclusive(docId, async () => {
          const doc = await getDocument(docId, true);
          const requests = planDocumentAuto(doc, Boolean(msg.enabled));
          if (requests.length) await batchUpdate(docId, requests, doc.revisionId, true);
          const state = documentState(doc);
          return msg.enabled ? { ...state, active: true, autoPaused: false } : { ...state, autoPaused: true };
        });
      });

    case 'activity':
      if (sender.tab?.id !== undefined) scheduleAuto(sender.tab);
      return false;

    default:
      return false;
  }
});

async function scheduleAuto(tab) {
  const settings = await loadSettings();
  const docId = docIdFromUrl(tab.url);
  if (!settings.autoMode || !docId) return;
  if ((autoSkip.get(docId) || 0) > Date.now()) return;
  clearTimeout(autoTimers.get(tab.id));
  autoTimers.set(
    tab.id,
    setTimeout(() => {
      autoTimers.delete(tab.id);
      renumberTab(tab, false, { auto: true }).catch(() => {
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

chrome.runtime.onInstalled.addListener(({ reason, previousVersion }) => {
  if (reason === 'update' && previousVersion && compareVersions(previousVersion, NEWS.version) < 0) {
    chrome.storage.local.set({ news: NEWS.version });
  }
  if (reason !== 'install') return;
  // Store version (sign-in built in): a short welcome page. Developer copy
  // without a client ID: the setup page that walks through Google Cloud.
  const clientId = chrome.runtime.getManifest().oauth2?.client_id || '';
  const page = !clientId || clientId.startsWith('YOUR_CLIENT_ID') ? 'src/setup.html' : 'src/welcome.html';
  chrome.tabs.create({ url: chrome.runtime.getURL(page) });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  clearTimeout(autoTimers.get(tabId));
  autoTimers.delete(tabId);
});
