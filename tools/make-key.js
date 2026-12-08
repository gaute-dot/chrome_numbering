// Generates a fixed extension key so the extension ID stays the same on every
// computer and folder (the OAuth client ID is tied to the extension ID).
// Usage: npm run make-key   -> writes key.pem (keep private, git-ignored)
//                              and prints the "key" value + extension ID.
import { generateKeyPairSync, createHash } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';

if (existsSync('key.pem')) {
  console.error('key.pem already exists; delete it first to make a new key.');
  process.exit(1);
}
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const der = publicKey.export({ type: 'spki', format: 'der' });
writeFileSync('key.pem', privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });

const id = [...createHash('sha256').update(der).digest('hex').slice(0, 32)]
  .map((c) => String.fromCharCode('a'.charCodeAt(0) + parseInt(c, 16)))
  .join('');

console.log('Add this line to manifest.json (top level):\n');
console.log(`  "key": "${der.toString('base64')}",\n`);
console.log(`Extension ID: ${id}`);
