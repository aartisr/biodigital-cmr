import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (path) => JSON.parse(readFileSync(resolve(root, path), 'utf8'));

export function verifyEpRelease() {
  const manifest = readJson('docs/ep-release-manifest.json');
  const app = readJson('package.json');
  const lock = readJson('package-lock.json');
  const vercel = readJson('vercel.json');
  const npmrc = readFileSync(resolve(root, '.npmrc'), 'utf8');
  if (!/^replace-registry-host=never$/m.test(npmrc)) {
    throw new Error('npm must preserve GitHub release asset URLs.');
  }
  if (vercel.installCommand !== 'npm ci --replace-registry-host=never') {
    throw new Error('Vercel must install pinned EP packages directly from GitHub.');
  }
  if (manifest.schemaVersion !== 'ep-release-consumer/v1' ||
      !/^v\d+\.\d+\.\d+$/.test(manifest.releaseTag) ||
      !/^[a-f0-9]{40}$/.test(manifest.sourceCommit) ||
      manifest.packages.length !== 3) {
    throw new Error('EP release manifest is missing or invalid.');
  }

  const expectedNames = new Set(['@aartisr/ep-core', '@aartisr/ep-react', '@aartisr/research-theme']);
  for (const entry of manifest.packages) {
    if (!expectedNames.delete(entry.name) || entry.version !== manifest.releaseTag.slice(1) ||
        !entry.url.startsWith(`https://github.com/aartisr/electro-physiology/releases/download/${manifest.releaseTag}/`) ||
        !/^sha512-[A-Za-z0-9+/]+={0,2}$/.test(entry.integrity) ||
        !/^[a-f0-9]{64}$/.test(entry.sha256)) {
      throw new Error(`Invalid EP release entry: ${entry.name}`);
    }
    const locked = lock.packages[`node_modules/${entry.name}`];
    if (app.dependencies[entry.name] !== entry.url ||
        lock.packages[''].dependencies[entry.name] !== entry.url ||
        locked?.version !== entry.version || locked.resolved !== entry.url ||
        locked.integrity !== entry.integrity) {
      throw new Error(`EP dependency or lockfile mismatch: ${entry.name}`);
    }
  }
  if (expectedNames.size) throw new Error('EP release manifest is incomplete.');

  for (const [name, entry] of Object.entries(lock.packages)) {
    if (!entry.resolved?.startsWith('https:')) continue;
    const origin = new URL(entry.resolved).origin;
    if (origin === 'https://registry.npmjs.org') continue;
    if (origin === 'https://github.com' && manifest.packages.some((pkg) =>
        name === `node_modules/${pkg.name}` && entry.resolved === pkg.url)) continue;
    throw new Error(`Unexpected dependency URL in lockfile: ${name}`);
  }
  return `EP packages resolve from GitHub release ${manifest.releaseTag} (${manifest.sourceCommit})`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(verifyEpRelease());
}
