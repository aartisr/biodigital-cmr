import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { MiResearchLibraryPage } from '../src/components/research/MiResearchLibraryPage';
import { publishedMiResearchRegistry } from '../src/config/miResearch/publishedRegistry';
import { miResearchDraftRegistry } from '../content/mi-research/drafts/registry';
import { selectPublicMiResearchContent } from '../src/services/miResearch/selectPublicMiResearchContent';
import type { MiResearchRegistry } from '../src/types/miResearch';

test('public library excludes the unreviewed draft registry', () => {
  const selection = selectPublicMiResearchContent(miResearchDraftRegistry);

  assert.equal(selection.status, 'READY');
  if (selection.status !== 'READY') return;
  assert.deepEqual(selection.entries, []);
  assert.deepEqual(selection.sources, []);
});

test('public library exposes an honest empty state without loading draft content', () => {
  const html = renderToStaticMarkup(<MiResearchLibraryPage registry={publishedMiResearchRegistry} />);

  assert.match(html, /No reviewed entries are published yet/);
  assert.match(html, /Working drafts are deliberately kept out/);
  assert.match(html, /not a clinical decision-support system/i);
  assert.doesNotMatch(html, /Primary myocardial infarction \(Fifth UDMI draft\)/);
});

test('invalid approved content is reported and not rendered', () => {
  const term = miResearchDraftRegistry.entries.find((entry) => entry.kind === 'TERM');
  assert.ok(term);
  const invalidRegistry = {
    ...miResearchDraftRegistry,
    entries: [{
      ...term,
      status: 'APPROVED' as const,
      lastReviewedAt: '2026-12-15',
      nextReviewAt: '2027-12-15',
    }],
  };
  const selection = selectPublicMiResearchContent(invalidRegistry);

  assert.equal(selection.status, 'INVALID');
  if (selection.status !== 'INVALID') return;
  assert.ok(selection.issues.some((issue) => issue.code === 'MISSING_REQUIRED_REVIEW_ROLE'));
});

test('approved entries render with source provenance and overdue review state', () => {
  const term = miResearchDraftRegistry.entries.find((entry) => entry.kind === 'TERM');
  assert.ok(term);
  const reviewerRoles = {
    'reviewer-test-clinical': ['CLINICAL_DOMAIN'],
    'reviewer-test-methods': ['RESEARCH_METHODS'],
    'reviewer-test-editorial': ['EDITORIAL_OWNER'],
  } as const;
  const reviewers = Object.entries(reviewerRoles).map(([id, roles]) => ({
    id,
    displayName: id === 'reviewer-test-clinical' ? 'Publicly Credited Reviewer' : 'Uncredited Reviewer',
    qualificationSummary: 'Test fixture reviewer; not a real reviewer.',
    roles,
    publicCreditConsent: id === 'reviewer-test-clinical',
    active: true,
  }));
  const reviewIds = Object.keys(reviewerRoles).map((id) => id.replace('reviewer-', 'review-'));
  const approvedEntry = {
    ...term,
    status: 'APPROVED' as const,
    ownerId: 'reviewer-test-editorial',
    reviewIds,
    revisionIds: ['revision-test-term-v1'],
    lastReviewedAt: '2000-01-01',
    nextReviewAt: '2001-01-01',
  };
  const { revisionIds: _revisionIds, ...approvedSnapshot } = approvedEntry;
  const approvedRegistry: MiResearchRegistry = {
    sources: miResearchDraftRegistry.sources.filter((source) => term.sourceIds.includes(source.id)),
    reviewers,
    reviews: Object.entries(reviewerRoles).map(([reviewerId, roles], index) => ({
      id: reviewIds[index],
      targetId: term.id,
      reviewerId,
      role: roles[0],
      decision: 'APPROVED',
      conflictDisclosure: 'NONE',
      reviewedAt: '2000-01-01',
      summary: 'Test-only approval record.',
    })),
    revisions: [{
      id: 'revision-test-term-v1',
      contentId: term.id,
      version: 1,
      previousVersion: null,
      changedAt: '2000-01-01',
      changeSummary: 'Initial reviewed test version.',
      reviewIds,
      snapshot: approvedSnapshot,
    }],
    entries: [approvedEntry],
  };
  const selection = selectPublicMiResearchContent(approvedRegistry);

  assert.equal(selection.status, 'READY');
  if (selection.status !== 'READY') return;
  assert.equal(selection.entries.length, 1);
  assert.equal(selection.revisions.length, 1);
  assert.equal(selection.sources.length, 2);

  const html = renderToStaticMarkup(<MiResearchLibraryPage registry={approvedRegistry} />);
  assert.match(html, /Fifth Universal Definition of Myocardial Infarction \(2026\)/);
  assert.match(html, /Review overdue/);
  assert.match(html, /globalheartjournal\.com/);
  assert.match(html, /BD-CMR links and cites only/);
  assert.match(html, /Approved version history/);
  assert.match(html, /Publicly Credited Reviewer/);
  assert.doesNotMatch(html, /Uncredited Reviewer/);
});

test('public version history excludes draft snapshots and fails closed on unreviewed approvals', () => {
  const term = miResearchDraftRegistry.entries.find((entry) => entry.kind === 'TERM');
  assert.ok(term);
  const reviewerRoles = {
    'reviewer-test-clinical': ['CLINICAL_DOMAIN'],
    'reviewer-test-methods': ['RESEARCH_METHODS'],
    'reviewer-test-editorial': ['EDITORIAL_OWNER'],
  } as const;
  const reviewers = Object.entries(reviewerRoles).map(([id, roles]) => ({
    id,
    displayName: null,
    qualificationSummary: 'Test fixture reviewer; not a real reviewer.',
    roles,
    publicCreditConsent: false,
    active: true,
  }));
  const reviewIds = Object.keys(reviewerRoles).map((id) => id.replace('reviewer-', 'review-'));
  const approvedEntry = {
    ...term,
    status: 'APPROVED' as const,
    version: 3,
    ownerId: 'reviewer-test-editorial',
    reviewIds,
    revisionIds: ['revision-test-v1', 'revision-test-v2', 'revision-test-v3'],
    lastReviewedAt: '2000-01-01',
    nextReviewAt: '2001-01-01',
  };
  const makeRevision = (
    version: number,
    status: 'APPROVED' | 'DRAFT',
    revisionReviewIds: string[],
  ) => {
    const snapshotRecord = {
      ...approvedEntry,
      version,
      status,
      reviewIds: revisionReviewIds,
      lastReviewedAt: status === 'APPROVED' ? '2000-01-01' : null,
      nextReviewAt: status === 'APPROVED' ? '2001-01-01' : null,
    };
    const { revisionIds: _revisionIds, ...snapshot } = snapshotRecord;
    return {
      id: `revision-test-v${version}`,
      contentId: term.id,
      version,
      previousVersion: version === 1 ? null : version - 1,
      changedAt: '2000-01-01',
      changeSummary: `Version ${version} test snapshot.`,
      reviewIds: revisionReviewIds,
      snapshot,
    };
  };
  const registry: MiResearchRegistry = {
    sources: miResearchDraftRegistry.sources.filter((source) => term.sourceIds.includes(source.id)),
    reviewers,
    reviews: Object.entries(reviewerRoles).map(([reviewerId, roles], index) => ({
      id: reviewIds[index],
      targetId: term.id,
      reviewerId,
      role: roles[0],
      decision: 'APPROVED',
      conflictDisclosure: 'NONE',
      reviewedAt: '2000-01-01',
      summary: 'Test-only approval record.',
    })),
    revisions: [
      makeRevision(1, 'APPROVED', reviewIds),
      makeRevision(2, 'DRAFT', []),
      makeRevision(3, 'APPROVED', reviewIds),
    ],
    entries: [approvedEntry],
  };

  const selection = selectPublicMiResearchContent(registry);
  assert.equal(selection.status, 'READY');
  if (selection.status !== 'READY') return;
  assert.deepEqual(selection.revisions.map((revision) => revision.id), ['revision-test-v1', 'revision-test-v3']);

  const unreviewedLatestRevisionRegistry = {
    ...registry,
    revisions: registry.revisions.map((revision) =>
      revision.version === 3 ? { ...revision, reviewIds: [] } : revision),
  };
  const invalidSelection = selectPublicMiResearchContent(unreviewedLatestRevisionRegistry);
  assert.equal(invalidSelection.status, 'INVALID');
  if (invalidSelection.status === 'INVALID') {
    assert.ok(invalidSelection.issues.some((issue) => issue.code === 'MISSING_REQUIRED_REVIEW_ROLE'));
  }
});
