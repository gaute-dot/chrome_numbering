// Builds the Chrome Web Store package: dist/docs-heading-numbering-<version>.zip
//
//   node scripts/build-store.mjs [version]
//
// - removes the fixed developer "key" (the store assigns its own ID),
// - puts the store Client ID from store-config.json into oauth2.client_id,
// - optionally sets the version (e.g. from a release tag "v1.4.0"),
// - includes only the files the extension needs.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createZip } from './zip.mjs';

const root = new URL('..', import.meta.url).pathname;
const INCLUDE = ['manifest.json', 'src', 'icons'];
const EXCLUDE = [/\.svg$/, /(^|\/)\./];

export function storeManifest(manifest, config, version) {
  const m = structuredClone(manifest);
  delete m.key;
  if (config.storeClientId) m.oauth2.client_id = config.storeClientId;
  if (version) {
    const v = version.replace(/^v/i, '');
    if (!/^\d+(\.\d+){0,3}$/.test(v)) throw new Error(`Invalid version "${version}". Use e.g. v1.4.0`);
    m.version = v;
  }
  return m;
}

function listFiles(path) {
  if (statSync(path).isFile()) return [path];
  return readdirSync(path).flatMap((n) => listFiles(join(path, n)));
}

export function build(version) {
  const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'));
  const config = JSON.parse(readFileSync(join(root, 'store-config.json'), 'utf8'));
  const m = storeManifest(manifest, config, version);

  const files = INCLUDE.flatMap((p) => listFiles(join(root, p)))
    .map((abs) => relative(root, abs).split('\\').join('/'))
    .filter((rel) => !EXCLUDE.some((re) => re.test(rel)))
    .sort()
    .map((rel) => ({
      name: rel,
      data: rel === 'manifest.json' ? Buffer.from(`${JSON.stringify(m, null, 2)}\n`) : readFileSync(join(root, rel)),
    }));

  mkdirSync(join(root, 'dist'), { recursive: true });
  const out = join(root, 'dist', `docs-heading-numbering-${m.version}.zip`);
  writeFileSync(out, createZip(files));
  return { out, version: m.version, clientIdSet: Boolean(config.storeClientId), files: files.map((f) => f.name) };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = build(process.argv[2]);
  console.log(`Built ${relative(root, r.out)} (version ${r.version}, ${r.files.length} files)`);
  if (!r.clientIdSet) {
    console.log('Note: storeClientId in store-config.json is empty; the package keeps the placeholder Client ID.');
    console.log('That is fine for the very first upload (to get the store ID), not for publishing.');
  }
  if (process.env.GITHUB_OUTPUT) {
    writeFileSync(process.env.GITHUB_OUTPUT, `zip=${r.out}\nversion=${r.version}\n`, { flag: 'a' });
  }
}
