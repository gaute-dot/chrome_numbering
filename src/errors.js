// Turns errors from Chrome sign-in, the network and the Google Docs API into
// short sentences that say what to do. Used by the panel, badge and setup page.

export function friendlyError(e) {
  const msg = String(e?.message || e || '');
  const status = e?.status;

  if (/client id missing/i.test(msg)) return msg;
  if (/user is not signed in|not signed in to chrome/i.test(msg)) {
    return 'Chrome is not signed in to a Google account. Click the profile picture at the top right of Chrome, sign in with your work account, then try again.';
  }
  if (/org_internal|access_denied|admin_policy|restricted|disallowed/i.test(msg)) {
    return 'This Google account cannot use the extension. Only accounts in the organisation\'s Google Workspace are allowed. Sign in to Chrome with your work account and try again.';
  }
  if (/did not approve|not granted|user.*(cancel|closed|denied)|canceled|cancelled/i.test(msg)) {
    return 'Sign-in was cancelled. Click "Renumber now" again and choose "Allow" in the Google window.';
  }
  if (/bad client id|invalid.*client|unauthorized_client/i.test(msg)) {
    return 'Google does not accept the extension\'s sign-in setup. Please report this problem.';
  }
  if (/failed to fetch|networkerror|network error|net::|offline|connection/i.test(msg) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    return 'No connection to Google. Check the internet connection and try again.';
  }
  if (status === 401 || /not signed in/i.test(msg)) {
    return 'The sign-in has expired. Click "Renumber now" to sign in again.';
  }
  if (status === 403 && /disabled|has not been used|not enabled/i.test(msg)) {
    return 'The Google Docs API is not enabled for this extension\'s sign-in. Please report this problem.';
  }
  if (status === 403) {
    return 'You do not have permission to edit this document. Ask the owner for editor access, or make a copy (File → Make a copy).';
  }
  if (status === 404) {
    return 'Google could not find this document. Reload the tab and try again.';
  }
  if (status === 429) {
    return 'Google is receiving too many requests right now. Wait a minute and try again.';
  }
  if (status >= 500) {
    return 'Google Docs did not respond. Try again in a moment.';
  }
  return msg || 'Something went wrong. Try again.';
}
