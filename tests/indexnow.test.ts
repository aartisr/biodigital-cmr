import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const root = new URL('../', import.meta.url).pathname;
const run = (args: string[]) => spawnSync(process.execPath, ['scripts/submit-indexnow.mjs', ...args], { cwd: root, encoding: 'utf8' });

test('IndexNow dry run groups only sitemap URLs without sending requests', () => {
  const result = run(['--dry-run']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /main: 5 URL\(s\)/);
  assert.match(result.stdout, /pages: 1 URL\(s\)/);
  assert.match(result.stdout, /Dry run: no network requests sent/);
});

test('IndexNow rejects a site whose key does not own the sitemap URLs', () => {
  const directory = mkdtempSync(join(tmpdir(), 'bdcmr-indexnow-'));
  try {
    const config = JSON.parse(readFileSync(join(root, 'scripts/indexnow.config.json'), 'utf8'));
    config.sites[0].keyLocation = config.sites[1].keyLocation;
    const configPath = join(directory, 'config.json');
    writeFileSync(configPath, JSON.stringify(config));
    const result = run(['--dry-run', `--config=${configPath}`]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /keyLocation filename does not match the key|outside key scope/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
