import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  MiResearchClaim,
  MiResearchRegistry,
  MiResearchReview,
  MiResearchReviewer,
} from '../src/types/miResearch';
import {
  isAllowedMiResearchStatusTransition,
  isMiResearchReviewOverdue,
  validateMiResearchRegistry,
} from '../src/services/miResearch/validateMiResearchRegistry';

const reviewers: readonly MiResearchReviewer[] = [
  {
    id: 'reviewer-editor',
    displayName: null,
    qualificationSummary: 'Editorial contract-test fixture.',
    roles: ['EDITORIAL_OWNER'],
    publicCreditConsent: false,
    active: true,
  },
  {
    id: 'reviewer-domain',
    displayName: null,
    qualificationSummary: 'Domain contract-test fixture.',
    roles: ['CLINICAL_DOMAIN'],
    publicCreditConsent: false,
    active: true,
  },
  {
    id: 'reviewer-methods',
    displayName: null,
    qualificationSummary: 'Methods contract-test fixture.',
    roles: ['RESEARCH_METHODS'],
    publicCreditConsent: false,
    active: true,
  },
];

const reviews: readonly MiResearchReview[] = [
  {
    id: 'review-editor',
    targetId: 'claim-example',
    reviewerId: 'reviewer-editor',
    role: 'EDITORIAL_OWNER',
    decision: 'APPROVED',
    conflictDisclosure: 'NONE',
    reviewedAt: '2026-12-15',
    summary: 'Contract-test review only.',
  },
  {
    id: 'review-domain',
    targetId: 'claim-example',
    reviewerId: 'reviewer-domain',
    role: 'CLINICAL_DOMAIN',
    decision: 'APPROVED',
    conflictDisclosure: 'NONE',
    reviewedAt: '2026-12-15',
    summary: 'Contract-test review only.',
  },
  {
    id: 'review-methods',
    targetId: 'claim-example',
    reviewerId: 'reviewer-methods',
    role: 'RESEARCH_METHODS',
    decision: 'APPROVED',
    conflictDisclosure: 'NONE',
    reviewedAt: '2026-12-15',
    summary: 'Contract-test review only.',
  },
];

const claim: MiResearchClaim = {
  id: 'claim-example',
  kind: 'CLAIM',
  status: 'APPROVED',
  version: 1,
  ownerId: 'reviewer-editor',
  topicId: 'topic-example',
  statement: 'Example statement used only to test the content contract.',
  claimType: 'FACTUAL',
  scope: 'Test fixture only; not a medical claim.',
  uncertainty: 'Not applicable; this is not research content.',
  sourceIds: ['source-example'],
  reviewIds: ['review-editor', 'review-domain', 'review-methods'],
  revisionIds: ['revision-example-v1'],
  limitations: ['Contract-test fixture; no scientific content.'],
  createdAt: '2026-12-15',
  updatedAt: '2026-12-15',
  lastReviewedAt: '2026-12-15',
  nextReviewAt: '2027-12-15',
};

const validRegistry: MiResearchRegistry = {
  sources: [{
    id: 'source-example',
    title: 'Example source for contract test',
    citation: 'Example citation; not a real research reference.',
    sourceType: 'OTHER',
    canonicalUrl: 'https://example.org/reference',
    persistentIdentifier: null,
    publicationDate: null,
    accessStatus: 'UNKNOWN',
    licenseOrTerms: 'Test fixture only.',
    verifiedAt: '2026-12-15',
  }],
  reviewers,
  reviews,
  revisions: [{
    id: 'revision-example-v1',
    contentId: 'claim-example',
    version: 1,
    previousVersion: null,
    changedAt: '2026-12-15',
    changeSummary: 'Initial contract-test fixture.',
    reviewIds: ['review-editor', 'review-domain', 'review-methods'],
    snapshot: (({ revisionIds: _revisionIds, ...snapshot }) => snapshot)(claim),
  }],
  entries: [claim],
};

test('MI research registry accepts a fully sourced and reviewed record', () => {
  assert.deepEqual(validateMiResearchRegistry(validRegistry), { valid: true, issues: [] });
});

test('MI research registry rejects missing sources and required review roles', () => {
  const missingSource: MiResearchRegistry = {
    ...validRegistry,
    entries: [{ ...claim, sourceIds: ['source-missing'] }],
  };
  assert.ok(validateMiResearchRegistry(missingSource).issues.some((issue) => issue.code === 'MISSING_SOURCE'));

  const missingMethodsReview: MiResearchRegistry = {
    ...validRegistry,
    reviews: reviews.filter((review) => review.role !== 'RESEARCH_METHODS'),
    revisions: [{
      ...validRegistry.revisions[0],
      reviewIds: ['review-editor', 'review-domain'],
    }],
    entries: [{
      ...claim,
      reviewIds: ['review-editor', 'review-domain'],
      revisionIds: ['revision-example-v1'],
    }],
  };
  assert.ok(validateMiResearchRegistry(missingMethodsReview).issues.some(
    (issue) => issue.code === 'MISSING_REQUIRED_REVIEW_ROLE',
  ));
});

test('content lifecycle allows reviewed correction and keeps withdrawn records terminal', () => {
  const supersededRegistry: MiResearchRegistry = {
    ...validRegistry,
    entries: [{ ...claim, status: 'SUPERSEDED' }],
  };

  assert.deepEqual(validateMiResearchRegistry(supersededRegistry), { valid: true, issues: [] });
  assert.equal(isAllowedMiResearchStatusTransition('DRAFT', 'IN_REVIEW'), true);
  assert.equal(isAllowedMiResearchStatusTransition('IN_REVIEW', 'APPROVED'), true);
  assert.equal(isAllowedMiResearchStatusTransition('APPROVED', 'IN_REVIEW'), true);
  assert.equal(isAllowedMiResearchStatusTransition('APPROVED', 'SUPERSEDED'), true);
  assert.equal(isAllowedMiResearchStatusTransition('WITHDRAWN', 'DRAFT'), false);

  assert.equal(isMiResearchReviewOverdue(claim, '2027-12-15'), false);
  assert.equal(isMiResearchReviewOverdue(claim, '2027-12-16'), true);
});

test('draft and in-review records remain valid before any approval metadata exists', () => {
  const draft: MiResearchClaim = {
    ...claim,
    status: 'DRAFT',
    reviewIds: [],
    revisionIds: [],
    lastReviewedAt: null,
    nextReviewAt: null,
  };
  const draftRegistry: MiResearchRegistry = {
    ...validRegistry,
    reviews: [],
    revisions: [],
    entries: [draft],
  };

  assert.deepEqual(validateMiResearchRegistry(draftRegistry), { valid: true, issues: [] });
  assert.equal(isAllowedMiResearchStatusTransition(draft.status, 'IN_REVIEW'), true);
  assert.deepEqual(validateMiResearchRegistry({
    ...draftRegistry,
    entries: [{ ...draft, status: 'IN_REVIEW' }],
  }), { valid: true, issues: [] });
});

test('registry preserves a reviewed correction as a sequential immutable revision', () => {
  const correctionReviews: readonly MiResearchReview[] = reviews.map((review) => ({
    ...review,
    id: `${review.id}-v2`,
    reviewedAt: '2027-01-15',
    summary: 'Contract-test correction review only.',
  }));
  const correctedClaim: MiResearchClaim = {
    ...claim,
    version: 2,
    reviewIds: correctionReviews.map((review) => review.id),
    revisionIds: ['revision-example-v1', 'revision-example-v2'],
    updatedAt: '2027-01-15',
    lastReviewedAt: '2027-01-15',
    nextReviewAt: '2028-01-15',
  };
  const { revisionIds: _revisionIds, ...correctedSnapshot } = correctedClaim;
  const correctionInReview: MiResearchClaim = {
    ...correctedClaim,
    status: 'IN_REVIEW',
    reviewIds: [],
    revisionIds: ['revision-example-v1'],
    lastReviewedAt: null,
    nextReviewAt: null,
  };
  const correctionInReviewRegistry: MiResearchRegistry = {
    ...validRegistry,
    entries: [correctionInReview],
  };
  const correctedRegistry: MiResearchRegistry = {
    ...validRegistry,
    reviews: [...reviews, ...correctionReviews],
    revisions: [
      ...validRegistry.revisions,
      {
        id: 'revision-example-v2',
        contentId: 'claim-example',
        version: 2,
        previousVersion: 1,
        changedAt: '2027-01-15',
        changeSummary: 'Corrected contract-test fixture; no scientific content.',
        reviewIds: correctionReviews.map((review) => review.id),
        snapshot: correctedSnapshot,
      },
    ],
    entries: [correctedClaim],
  };

  assert.deepEqual(validateMiResearchRegistry(correctionInReviewRegistry), { valid: true, issues: [] });
  assert.deepEqual(validateMiResearchRegistry(correctedRegistry), { valid: true, issues: [] });
  assert.equal(isAllowedMiResearchStatusTransition(claim.status, 'IN_REVIEW'), true);
});

test('registry rejects incomplete or orphaned revision chains', () => {
  const skippedRevision: MiResearchRegistry = {
    ...validRegistry,
    revisions: [{
      ...validRegistry.revisions[0],
      version: 2,
      previousVersion: 1,
      snapshot: { ...validRegistry.revisions[0].snapshot, version: 2 },
    }],
    entries: [{
      ...claim,
      version: 2,
    }],
  };
  const skippedIssues = validateMiResearchRegistry(skippedRevision).issues;
  assert.ok(skippedIssues.some((issue) => issue.code === 'INVALID_REVISION'));

  const orphanedRevision: MiResearchRegistry = {
    ...validRegistry,
    entries: [{
      ...claim,
      revisionIds: [],
    }],
  };
  assert.ok(validateMiResearchRegistry(orphanedRevision).issues.some(
    (issue) => issue.code === 'MISSING_REVISION',
  ));
});
