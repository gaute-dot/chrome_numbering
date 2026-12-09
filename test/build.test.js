import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inflateRawSync } from 'node:zlib';
import { storeManifest } from '../scripts/build-store.mjs';
import { createZip } from '../scripts/zip.mjs';

const manifest = { key: 'abc', version: '1.0.0', oauth2: { client_id: 'YOUR_CLIENT_ID.apps.googleusercontent.com', scopes: [] } };

test('store manifest drops the key and sets client id and version', () => {
  const m = storeManifest(manifest, { storeClientId: 'store.apps.googleusercontent.com' }, 'v1.4.0');
  assert.equal(m.key, undefined);
  assert.equal(m.oauth2.client_id, 'store.apps.googleusercontent.com');
  assert.equal(m.version, '1.4.0');
  assert.equal(manifest.key, 'abc'); // original untouched
});

test('store manifest rejects invalid versions', () => {
  assert.throws(() => storeManifest(manifest, {}, 'v1.4-beta'), /Invalid version/);
});

test('zip writer produces readable entries', () => {
  const data = Buffer.from('hello hello hello hello');
  const zip = createZip([{ name: 'a/b.txt', data }]);
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  const nameLen = zip.readUInt16LE(26);
  const size = zip.readUInt32LE(18);
  const body = zip.subarray(30 + nameLen, 30 + nameLen + size);
  assert.equal(zip.subarray(30, 30 + nameLen).toString(), 'a/b.txt');
  assert.deepEqual(inflateRawSync(body), data);
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
});
