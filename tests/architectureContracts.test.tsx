import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { FeatureErrorBoundary } from '../src/components/ui/FeatureErrorBoundary';
import { workspaceNavigation } from '../src/config/workspaceNavigation';
import { workspaceRegistry } from '../src/features/dashboard/workspaceRegistry';
import { workspaceIds, workspaceMetadata } from '../src/types/workspace';

test('every workspace ID is plugged into registry, metadata, and navigation tier', () => {
  const expected = [...workspaceIds].sort();
  assert.deepEqual(Object.keys(workspaceRegistry).sort(), expected);
  assert.deepEqual(Object.keys(workspaceMetadata).sort(), expected);
  assert.deepEqual(Object.keys(workspaceNavigation).sort(), expected);

  for (const id of workspaceIds) {
    const entry = workspaceRegistry[id];
    assert.equal(entry.id, id);
    assert.ok(entry.boundaryLabel.trim().length > 0, `${id} must define boundaryLabel`);
    assert.equal(typeof entry.render, 'function', `${id} must define render function`);

    const nav = workspaceNavigation[id];
    assert.ok(nav.tier === 'PRIMARY' || nav.tier === 'ADVANCED', `${id} must declare PRIMARY or ADVANCED tier`);
  }
});

test('FeatureErrorBoundary renders children when healthy and supports auto-reset key prop', () => {
  const html = renderToStaticMarkup(
    <FeatureErrorBoundary featureName="Test module" resetKey="OVERVIEW">
      <div>Healthy module</div>
    </FeatureErrorBoundary>,
  );
  assert.match(html, /Healthy module/);

  const resetState = FeatureErrorBoundary.getDerivedStateFromProps(
    { featureName: 'Test module', resetKey: 'EP_MAPPING', children: null },
    { hasError: true, lastResetKey: 'OVERVIEW' },
  );
  assert.deepEqual(resetState, { hasError: false, lastResetKey: 'EP_MAPPING' });

  const unchangedState = FeatureErrorBoundary.getDerivedStateFromProps(
    { featureName: 'Test module', resetKey: 'OVERVIEW', children: null },
    { hasError: true, lastResetKey: 'OVERVIEW' },
  );
  assert.equal(unchangedState, null);
});

test('FeatureErrorBoundary app variant renders shell recovery UI when tripped', () => {
  const boundary = new FeatureErrorBoundary({
    featureName: 'BD-CMR',
    variant: 'app',
    children: <div>App</div>,
  });
  boundary.state = { hasError: true, lastResetKey: undefined };
  const html = renderToStaticMarkup(boundary.render() as React.ReactElement);
  assert.match(html, /BD-CMR encountered an error/);
  assert.match(html, /Retry application/);
});

test('EP implementations come from the vendored package, with only host barrels kept locally', () => {
  const importRegex = /(?:from|import)\s+['"](\.\.\/[^'"]+)['"]/g;
  const listSourceFiles = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) return listSourceFiles(fullPath);
      return /\.(ts|tsx)$/.test(entry.name) ? [fullPath] : [];
    });

  const epCoreDir = path.resolve(process.cwd(), 'src/services/ep');
  assert.deepEqual(fs.readdirSync(epCoreDir), ['index.ts']);
  for (const filePath of listSourceFiles(epCoreDir)) {
    const source = fs.readFileSync(filePath, 'utf8');
    const matches = [...source.matchAll(importRegex)].map((match) => match[1]);
    assert.deepEqual(
      matches,
      [],
      `${path.relative(process.cwd(), filePath)} must have zero parent imports (found: ${matches.join(', ')})`,
    );
  }

  const epUiDir = path.resolve(process.cwd(), 'src/components/ep');
  assert.deepEqual(fs.readdirSync(epUiDir), ['index.ts']);
  for (const filePath of listSourceFiles(epUiDir)) {
    const source = fs.readFileSync(filePath, 'utf8');
    const disallowed = [...source.matchAll(importRegex)]
      .map((match) => match[1])
      .filter((specifier) => specifier !== '../../services/ep' && !specifier.startsWith('../../services/ep/'));
    assert.deepEqual(
      disallowed,
      [],
      `${path.relative(process.cwd(), filePath)} may only import from ../../services/ep (found: ${disallowed.join(', ')})`,
    );
  }
});
