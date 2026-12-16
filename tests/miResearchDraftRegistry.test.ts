import assert from 'node:assert/strict';
import test from 'node:test';
import { miResearchDraftRegistry } from '../content/mi-research/drafts/registry';
import { validateMiResearchRegistry } from '../src/services/miResearch/validateMiResearchRegistry';

test('MI research working drafts have provenance and remain unpublished', () => {
  assert.deepEqual(validateMiResearchRegistry(miResearchDraftRegistry), { valid: true, issues: [] });
  assert.ok(miResearchDraftRegistry.entries.length > 0);
  assert.ok(miResearchDraftRegistry.entries.every((entry) => entry.status === 'DRAFT'));
  assert.ok(miResearchDraftRegistry.entries.every((entry) => entry.reviewIds.length === 0));
  assert.equal(miResearchDraftRegistry.reviews.length, 0);
});
