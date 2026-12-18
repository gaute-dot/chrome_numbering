import { test } from 'node:test';
import assert from 'node:assert/strict';
import { friendlyError } from '../src/errors.js';
import { compareVersions, NEWS } from '../src/settings.js';

const err = (message, status) => Object.assign(new Error(message), { status });

test('sign-in errors become plain instructions', () => {
  assert.match(friendlyError(err('The user is not signed in.')), /profile picture/);
  assert.match(friendlyError(err('OAuth2 request failed: access_denied org_internal')), /work account/);
  assert.match(friendlyError(err('The user did not approve access.')), /Allow/);
  assert.match(friendlyError(err('Failed to fetch')), /internet connection/);
});

test('Docs API status codes become plain instructions', () => {
  assert.match(friendlyError(err('The caller does not have permission', 403)), /editor access/);
  assert.match(friendlyError(err('Requested entity was not found.', 404)), /Reload the tab/);
  assert.match(friendlyError(err('Quota exceeded', 429)), /Wait a minute/);
  assert.match(friendlyError(err('Internal error', 503)), /Try again in a moment/);
  assert.match(friendlyError(err('Not signed in. Open the extension popup', 401)), /expired/);
});

test('messages that are already plain pass through', () => {
  assert.equal(friendlyError(new Error('The document kept changing. Try again.')), 'The document kept changing. Try again.');
});

test('version comparison drives the one-time news box', () => {
  assert.ok(compareVersions('1.3.0', '1.4.1') < 0);
  assert.ok(compareVersions('1.4.0', '1.4.1') < 0);
  assert.equal(compareVersions('1.4.1', '1.4.1'), 0);
  assert.ok(compareVersions('1.10.0', '1.4.1') > 0);
  assert.ok(NEWS.items.length > 0);
});
