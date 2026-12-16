import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  generateSyntheticSummary,
  syntheticExpectedOutputPath,
  syntheticFixturePath,
} from '../examples/mi-research/synthetic-demo/generate';

test('synthetic MI research demo reproduces its committed, explicitly non-clinical output', () => {
  const input = readFileSync(syntheticFixturePath, 'utf8');
  const expected = readFileSync(syntheticExpectedOutputPath, 'utf8');

  assert.equal(generateSyntheticSummary(input), expected);
  assert.match(expected, /"dataStatus": "SYNTHETIC"/);
  assert.match(expected, /no patient, MI, physiological, or clinical data/);
});

test('synthetic demo rejects unmarked, malformed, and duplicate observations', () => {
  const fixture = readFileSync(syntheticFixturePath, 'utf8');
  assert.throws(() => generateSyntheticSummary(fixture.replace('"syntheticOnly": true', '"syntheticOnly": false')), /syntheticOnly=true/);
  assert.throws(() => generateSyntheticSummary(fixture.replace('"value": 2', '"value": "unknown"')), /finite numeric value/);
  assert.throws(() => generateSyntheticSummary(fixture.replace('"id": "obs-a-2"', '"id": "obs-a-1"')), /unique IDs/);
});
