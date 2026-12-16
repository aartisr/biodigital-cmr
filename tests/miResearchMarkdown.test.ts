import assert from 'node:assert/strict';
import test from 'node:test';
import { miResearchDraftRegistry } from '../content/mi-research/drafts/registry';
import { validateMiResearchMarkdownRecords } from '../src/services/miResearch/validateMiResearchMarkdown';

test('draft page annotations map every listed record to an existing draft entry', () => {
  const [first, second] = miResearchDraftRegistry.entries;
  assert.ok(first);
  assert.ok(second);
  const registry = { ...miResearchDraftRegistry, entries: [first, second] };
  const issues = validateMiResearchMarkdownRecords([
    { path: 'first.md', content: `<!-- mi-research-record-ids: ${first.id} -->` },
    { path: 'second.md', content: `<!-- mi-research-record-ids: ${second.id} -->` },
  ], registry);

  assert.deepEqual(issues, []);
});

test('draft page annotations reject missing, duplicate, and non-draft record links', () => {
  const [first, second] = miResearchDraftRegistry.entries;
  assert.ok(first);
  assert.ok(second);
  const registry = {
    ...miResearchDraftRegistry,
    entries: [{ ...first, status: 'APPROVED' as const }, second],
  };
  const issues = validateMiResearchMarkdownRecords([
    { path: 'first.md', content: '<!-- mi-research-record-ids: missing-record -->' },
    { path: 'second.md', content: `<!-- mi-research-record-ids: ${second.id},${second.id} -->` },
    { path: 'third.md', content: `<!-- mi-research-record-ids: ${first.id} -->` },
  ], registry);

  assert.ok(issues.some((issue) => issue.message.includes('not present in the structured registry')));
  assert.ok(issues.some((issue) => issue.message.includes('must be unique')));
  assert.ok(issues.some((issue) => issue.message.includes('already referenced by another draft page')));
  assert.ok(issues.some((issue) => issue.message.includes('not DRAFT')));
});

test('every structured draft must have exactly one corresponding Markdown page', () => {
  const [first, second] = miResearchDraftRegistry.entries;
  assert.ok(first);
  assert.ok(second);
  const registry = { ...miResearchDraftRegistry, entries: [first, second] };
  const issues = validateMiResearchMarkdownRecords([
    { path: 'first.md', content: `<!-- mi-research-record-ids: ${first.id} -->` },
  ], registry);

  assert.ok(issues.some((issue) => issue.message.includes(`${second.id} has no corresponding Markdown page`)));
});
