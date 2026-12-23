import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function verifyEpVendor() {
  const manifest = JSON.parse(readFileSync(resolve(root, 'vendor/manifest.json'), 'utf8'));
  const app = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const lock = JSON.parse(readFileSync(resolve(root, 'package-lock.json'), 'utf8'));
  if (manifest.schemaVersion !== 'ep-vendor/v1' || manifest.packages.length !== 3) {
    throw new Error('EP vendor manifest is missing or incomplete.');
  }
  if (!/^v\d+\.\d+\.\d+$/.test(manifest.releaseTag) ||
      !/^[a-f0-9]{40}$/.test(manifest.sourceCommit)) {
    throw new Error('EP release tag or source commit is invalid.');
  }
  for (const [name, entry] of Object.entries(lock.packages)) {
    if (entry.resolved?.startsWith('https:') &&
        new URL(entry.resolved).origin !== 'https://registry.npmjs.org') {
      throw new Error(`Non-public dependency URL in lockfile: ${name}`);
    }
  }
  for (const entry of manifest.packages) {
    const dependency = `file:${entry.file}`;
    const locked = lock.packages[`node_modules/${entry.name}`];
    if (entry.version !== manifest.releaseTag.slice(1) ||
        app.dependencies[entry.name] !== dependency ||
        locked?.version !== entry.version ||
        locked.resolved !== dependency) {
      throw new Error(`Package dependency does not match the vendor manifest: ${entry.name}`);
    }
    const actual = createHash('sha256').update(readFileSync(resolve(root, entry.file))).digest('hex');
    if (actual !== entry.sha256) throw new Error(`EP vendor hash mismatch: ${entry.name}`);
  }
  return `${manifest.packages.length} EP package tarballs match ${manifest.releaseTag} (${manifest.sourceCommit})`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(verifyEpVendor());
}
