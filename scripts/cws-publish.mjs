// Uploads a package to the Chrome Web Store and submits it for review,
// using the Chrome Web Store API (V2) with a Google Cloud service account.
//
//   node scripts/cws-publish.mjs <zip>    upload + submit for review
//   node scripts/cws-publish.mjs --check  only test login and IDs
//
// Needs: env CWS_SERVICE_ACCOUNT_KEY (the service account's JSON key) and
// extensionId + publisherId in store-config.json.
// When something is not configured yet, it prints a notice and exits 0, so a
// release still gets its ZIP attached.
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const API = 'https://chromewebstore.googleapis.com';
const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';
const root = new URL('..', import.meta.url).pathname;

const notice = (msg) => console.log(process.env.GITHUB_ACTIONS ? `::warning::${msg}` : `Note: ${msg}`);
const fail = (msg) => {
  console.log(process.env.GITHUB_ACTIONS ? `::error::${msg}` : `Error: ${msg}`);
  process.exit(1);
};

const b64url = (buf) => Buffer.from(buf).toString('base64url');

async function accessToken(key) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(
    JSON.stringify({ iss: key.client_email, scope: SCOPE, aud: key.token_uri || 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }),
  );
  const signature = createSign('RSA-SHA256').update(`${header}.${claims}`).sign(key.private_key);
  const resp = await fetch(key.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${b64url(signature)}`,
    }),
  });
  const body = await resp.json().catch(() => ({}));
  if (!resp.ok || !body.access_token) {
    fail(`Google login with the service account failed (${resp.status}): ${body.error_description || body.error || 'unknown'}. Check the CWS_SERVICE_ACCOUNT_KEY secret (PUBLISHING.md step 9).`);
  }
  return body.access_token;
}

async function call(token, method, url, body, contentType) {
  const resp = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(contentType ? { 'Content-Type': contentType } : {}) },
    body,
  });
  const text = await resp.text();
  let json = {};
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { ok: resp.ok, status: resp.status, json };
}

function explain(status) {
  if (status === 401 || status === 403) {
    return ' The service account is probably not linked in the Developer Dashboard (PUBLISHING.md step 10), or the Chrome Web Store API is not enabled (step 8).';
  }
  if (status === 404) return ' Check extensionId and publisherId in store-config.json (PUBLISHING.md step 7).';
  return '';
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check');
  const zip = args.find((a) => !a.startsWith('--'));
  const config = JSON.parse(readFileSync(`${root}store-config.json`, 'utf8'));

  const missing = [];
  if (!process.env.CWS_SERVICE_ACCOUNT_KEY) missing.push('secret CWS_SERVICE_ACCOUNT_KEY');
  if (!config.extensionId) missing.push('extensionId in store-config.json');
  if (!config.publisherId) missing.push('publisherId in store-config.json');
  if (!config.storeClientId) missing.push('storeClientId in store-config.json');
  if (missing.length) {
    notice(`Chrome Web Store upload skipped: not set up yet (${missing.join(', ')}). See PUBLISHING.md.`);
    return;
  }

  let key;
  try {
    key = JSON.parse(process.env.CWS_SERVICE_ACCOUNT_KEY);
  } catch {
    fail('The CWS_SERVICE_ACCOUNT_KEY secret is not valid JSON. Paste the whole content of the downloaded key file.');
  }
  const token = await accessToken(key);
  const item = `${API}/v2/publishers/${config.publisherId}/items/${config.extensionId}`;

  const status = await call(token, 'GET', `${item}:fetchStatus`);
  if (!status.ok) fail(`Could not read the store item (${status.status}): ${JSON.stringify(status.json)}.${explain(status.status)}`);
  console.log('Connected. Current store status:', JSON.stringify(status.json));
  if (checkOnly) return;

  if (!zip) fail('No ZIP file given.');
  console.log(`Uploading ${zip} …`);
  const up = await call(
    token,
    'POST',
    `${API}/upload/v2/publishers/${config.publisherId}/items/${config.extensionId}:upload`,
    readFileSync(zip),
    'application/zip',
  );
  if (!up.ok) fail(`Upload failed (${up.status}): ${JSON.stringify(up.json)}.${explain(up.status)}`);
  console.log('Upload response:', JSON.stringify(up.json));

  // Large uploads are processed asynchronously: wait until done.
  let state = JSON.stringify(up.json);
  for (let i = 0; /IN_PROGRESS/.test(state) && i < 60; i++) {
    await sleep(5000);
    const s = await call(token, 'GET', `${item}:fetchStatus`);
    state = JSON.stringify(s.json);
    console.log('Waiting for upload processing:', state);
  }
  if (/FAILED/.test(state)) fail(`The store rejected the package: ${state}`);

  const pub = await call(token, 'POST', `${item}:publish`, '{}', 'application/json');
  if (!pub.ok) fail(`Submitting for review failed (${pub.status}): ${JSON.stringify(pub.json)}.${explain(pub.status)}`);
  console.log('Submitted for review:', JSON.stringify(pub.json));
  console.log('Google reviews the new version (usually a few days). After approval Chrome updates it by itself.');
}

main().catch((e) => fail(e.message));
