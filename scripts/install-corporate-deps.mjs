import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { verifyEpVendor } from './verify-ep-vendor.mjs';

console.log(verifyEpVendor());
const token = process.env.JFROG_NPM_TOKEN;
if (process.env.VERCEL && !token) {
  console.error('Set JFROG_NPM_TOKEN as a Vercel build secret for corporate npm reads.');
  process.exit(1);
}

let tempDirectory;
try {
  const env = { ...process.env };
  if (token) {
    tempDirectory = mkdtempSync(join(tmpdir(), 'bdcmr-npm-'));
    const userConfig = join(tempDirectory, 'user.npmrc');
    writeFileSync(userConfig, `//centraluhg.jfrog.io/artifactory/api/npm/tenant-compass-npm-vir/:_authToken=${token}\n`, { mode: 0o600 });
    env.NPM_CONFIG_USERCONFIG = userConfig;
  }
  const result = spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { stdio: 'inherit', env });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
} finally {
  if (tempDirectory) rmSync(tempDirectory, { recursive: true, force: true });
}
