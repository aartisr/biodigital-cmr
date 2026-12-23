import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function verifyEpVendor() {
  const manifest = JSON.parse(readFileSync(resolve(root, 'vendor/manifest.json'), 'utf8'));
  const app = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  if (manifest.schemaVersion !== 'ep-vendor/v1' || manifest.packages.length !== 3) {
    throw new Error('EP vendor manifest is missing or incomplete.');
  }
  for (const entry of manifest.packages) {
    if (app.dependencies[entry.name] !== `file:${entry.file}`) {
      throw new Error(`Package dependency does not match the vendor manifest: ${entry.name}`);
    }
    const actual = createHash('sha256').update(readFileSync(resolve(root, entry.file))).digest('hex');
    if (actual !== entry.sha256) throw new Error(`EP vendor hash mismatch: ${entry.name}`);
  }
  return `${manifest.packages.length} EP package tarballs match ${manifest.sourceCommit}`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(verifyEpVendor());
}
