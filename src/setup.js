import { getToken } from './docsApi.js';
import { friendlyError } from './errors.js';

const $ = (id) => document.getElementById(id);
const clientId = chrome.runtime.getManifest().oauth2?.client_id || '';
const clientSet = clientId && !clientId.startsWith('YOUR_CLIENT_ID');

// Store version: the sign-in is built in, so only the test is shown.
// Developer copy (no client ID yet): the full Google Cloud setup helper.
if (clientSet) {
  document.title = 'Heading Numbering – Sign-in test';
  $('title').textContent = 'Heading Numbering – Sign-in test';
  $('storeIntro').hidden = false;
  $('devIntro').hidden = true;
  for (const el of document.querySelectorAll('.dev')) el.hidden = true;
  $('testTitle').textContent = 'Test';
}

$('extId').textContent = chrome.runtime.id;
$('copyId').addEventListener('click', async () => {
  await navigator.clipboard.writeText(chrome.runtime.id);
  $('copied').textContent = 'Copied';
});

$('clientState').innerHTML = clientSet
  ? `✔ Client ID set: <code>${clientId.replace(/[<>&]/g, '')}</code>`
  : '✘ Not set yet. Do guide part C: paste the Client ID into <code>manifest.json</code>, ' +
    'then click the reload arrow on the extension at <code>chrome://extensions</code> and reopen this page.';

function addCheck(text, state) {
  const div = document.createElement('div');
  div.className = `check ${state}`;
  div.textContent = text;
  $('results').append(div);
  return div;
}

/** Turn Chrome identity errors into the guide step that fixes them. */
function explainAuthError(msg) {
  if (/not signed in/i.test(msg)) {
    return 'Chrome itself is not signed in. Click the profile picture at the top right of Chrome, sign in with the work account and turn on sync, then test again.';
  }
  if (/bad client id|invalid.*client|client.*invalid|unauthorized_client/i.test(msg)) {
    return 'Google does not accept the Client ID. Check guide step B5: application type must be "Chrome extension" and Item ID must equal the Extension ID above. Then check part C (Client ID copied exactly).';
  }
  if (/org_internal|access_denied|admin_policy/i.test(msg)) {
    return 'The Google account is blocked from this app. The account Chrome is signed in with must belong to the same Workspace domain as the Cloud project (guide step B3, "Internal").';
  }
  if (/not granted|revoked|did not approve|user.*cancel/i.test(msg)) {
    return 'The permission window was closed or "Allow" was not clicked. Test again and click Allow.';
  }
  return 'See "Troubleshooting" in SETUP.md.';
}

$('test').addEventListener('click', async () => {
  $('results').innerHTML = '';
  if (!clientSet) {
    addCheck('Client ID missing in manifest.json (guide part C).', 'bad');
    return;
  }

  const signIn = addCheck('Signing in…', 'wait');
  let token;
  try {
    token = await getToken(true);
    signIn.className = 'check ok';
    signIn.textContent = 'Sign-in works.';
  } catch (e) {
    signIn.className = 'check bad';
    signIn.textContent = `Sign-in failed: ${friendlyError(e)}`;
    if (!clientSet || /report this problem/.test(friendlyError(e))) addCheck(explainAuthError(e.message), 'bad');
    return;
  }

  // A request for a document that does not exist tells whether the Docs API is
  // enabled: 404 = API reachable, 403 "disabled"/"has not been used" = not enabled.
  const api = addCheck('Checking Google Docs API…', 'wait');
  const resp = await fetch('https://docs.googleapis.com/v1/documents/setup-check-nonexistent', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await resp.json().catch(() => ({}));
  const msg = body?.error?.message || '';
  if (resp.status === 404 || resp.status === 400 || resp.ok) {
    api.className = 'check ok';
    api.textContent = 'Google Docs API is enabled.';
    addCheck('All set. Open a Google Doc, click "Numbering ▾" by the Docs menus and choose "Renumber now".', 'ok');
  } else if (resp.status === 403 && /disabled|has not been used|not enabled/i.test(msg)) {
    api.className = 'check bad';
    api.textContent = 'Google Docs API is not enabled for the Cloud project. Do guide step B2, wait one minute, then test again.';
  } else if (resp.status === 403 && /scope/i.test(msg)) {
    api.className = 'check bad';
    api.textContent = 'Permission to edit Google Docs is missing. Check guide step B4, then test again.';
  } else {
    api.className = 'check bad';
    api.textContent = `Unexpected answer from Google (${resp.status}): ${msg}`;
  }
});
