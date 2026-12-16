import assert from 'node:assert/strict';
import test from 'node:test';
import { miResearchDraftRegistry } from '../content/mi-research/drafts/registry';
import { parseMiResearchRegistryJson } from '../src/services/miResearch/parseMiResearchRegistry';
import { selectPublicMiResearchContent } from '../src/services/miResearch/selectPublicMiResearchContent';

test('JSON parser accepts a valid registry while the public selector still excludes drafts', () => {
  const parsed = parseMiResearchRegistryJson(JSON.stringify(miResearchDraftRegistry));

  assert.equal(parsed.status, 'VALID');
  const selection = selectPublicMiResearchContent(parsed.status === 'VALID' ? parsed.registry : null);
  assert.equal(selection.status, 'READY');
  if (selection.status === 'READY') {
    assert.deepEqual(selection.entries, []);
    assert.deepEqual(selection.sources, []);
  }
});

test('JSON parser returns explicit errors for malformed JSON and invalid registry shapes', () => {
  const malformedJson = parseMiResearchRegistryJson('{"entries":');
  assert.equal(malformedJson.status, 'INVALID');
  if (malformedJson.status === 'INVALID') {
    assert.ok(malformedJson.issues.some((issue) => issue.code === 'INVALID_REGISTRY_SHAPE'));
  }

  const invalidRegistry = parseMiResearchRegistryJson(JSON.stringify({
    sources: [{}],
    reviewers: [],
    reviews: [],
    revisions: [],
    entries: [],
  }));
  assert.equal(invalidRegistry.status, 'INVALID');
});

test('public selector fails closed instead of throwing on unknown runtime shapes', () => {
  const selection = selectPublicMiResearchContent({
    sources: [{ id: 'not-a-source' }],
    reviewers: [],
    reviews: [],
    revisions: [],
    entries: [],
  });

  assert.equal(selection.status, 'INVALID');
  if (selection.status === 'INVALID') {
    assert.ok(selection.issues.some((issue) => issue.code === 'INVALID_REGISTRY_SHAPE'));
  }
});
