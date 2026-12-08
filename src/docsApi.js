// Minimal Google Docs API client using chrome.identity for OAuth.

const API = 'https://docs.googleapis.com/v1/documents';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function getToken(interactive) {
  const clientId = chrome.runtime.getManifest().oauth2?.client_id || '';
  if (!clientId || clientId.startsWith('YOUR_CLIENT_ID')) {
    throw new ApiError(0, 'OAuth client ID missing: set oauth2.client_id in manifest.json (see README).');
  }
  const res = await chrome.identity.getAuthToken({ interactive });
  const token = typeof res === 'string' ? res : res?.token;
  if (!token) throw new ApiError(401, 'Not signed in. Open the extension popup and click "Renumber now".');
  return token;
}

async function call(url, init, interactive, retry = true) {
  const token = await getToken(interactive);
  const resp = await fetch(url, {
    ...init,
    headers: { ...(init?.headers || {}), Authorization: `Bearer ${token}` },
  });
  if (resp.status === 401 && retry) {
    await chrome.identity.removeCachedAuthToken({ token });
    return call(url, init, interactive, false);
  }
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok) throw new ApiError(resp.status, body?.error?.message || `HTTP ${resp.status}`);
  return body;
}

export function getDocument(docId, interactive) {
  return call(`${API}/${encodeURIComponent(docId)}?includeTabsContent=true`, { method: 'GET' }, interactive);
}

export function batchUpdate(docId, requests, revisionId, interactive) {
  return call(
    `${API}/${encodeURIComponent(docId)}:batchUpdate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests,
        ...(revisionId ? { writeControl: { requiredRevisionId: revisionId } } : {}),
      }),
    },
    interactive,
  );
}

export function docIdFromUrl(url) {
  const m = /^https:\/\/docs\.google\.com\/document\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]+)/.exec(url || '');
  return m ? m[1] : null;
}
