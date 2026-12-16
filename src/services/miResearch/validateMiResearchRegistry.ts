import type {
  MiResearchContentRecord,
  MiResearchContentStatus,
  MiResearchEntry,
  MiResearchEntryKind,
  MiResearchRegistry,
  MiResearchRevision,
  MiResearchReviewRole,
} from '../../types/miResearch';

export type MiResearchRegistryIssueCode =
  | 'INVALID_ID'
  | 'INVALID_REGISTRY_SHAPE'
  | 'DUPLICATE_ID'
  | 'INVALID_DATE'
  | 'INVALID_SOURCE_URL'
  | 'INCOMPLETE_SOURCE'
  | 'INCOMPLETE_REVIEWER'
  | 'MISSING_OWNER'
  | 'MISSING_SOURCE'
  | 'MISSING_REVIEWER'
  | 'INVALID_REVIEW_ROLE'
  | 'REVIEW_TARGET_MISMATCH'
  | 'INCOMPLETE_APPROVAL'
  | 'MISSING_REQUIRED_REVIEW_ROLE'
  | 'MISSING_REVISION'
  | 'INVALID_REVISION'
  | 'INVALID_ENTRY_METADATA'
  | 'MISSING_TERM_MAPPING';

export interface MiResearchRegistryIssue {
  code: MiResearchRegistryIssueCode;
  path: string;
  message: string;
}

export interface MiResearchRegistryValidationResult {
  valid: boolean;
  issues: readonly MiResearchRegistryIssue[];
}

const ID_PATTERN = /^(source|reviewer|review|revision|claim|term|dataset|method|question)-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const requiredReviewRoles: Record<MiResearchEntryKind, readonly MiResearchReviewRole[]> = {
  CLAIM: ['CLINICAL_DOMAIN', 'RESEARCH_METHODS', 'EDITORIAL_OWNER'],
  TERM: ['CLINICAL_DOMAIN', 'RESEARCH_METHODS', 'EDITORIAL_OWNER'],
  DATASET: ['DATA_STEWARDSHIP', 'RESEARCH_METHODS', 'EDITORIAL_OWNER'],
  METHOD: ['CLINICAL_DOMAIN', 'RESEARCH_METHODS', 'EDITORIAL_OWNER'],
  QUESTION: ['CLINICAL_DOMAIN', 'RESEARCH_METHODS', 'EDITORIAL_OWNER'],
};

const missingRequiredReviewRoles = (
  kind: MiResearchEntryKind,
  reviewIds: readonly string[],
  reviewById: ReadonlyMap<string, MiResearchRegistry['reviews'][number]>,
  reviewerById: ReadonlyMap<string, MiResearchRegistry['reviewers'][number]>,
): MiResearchReviewRole[] => {
  const approvedRoles = new Set(reviewIds.flatMap((reviewId) => {
    const review = reviewById.get(reviewId);
    const reviewer = review ? reviewerById.get(review.reviewerId) : undefined;
    return review?.decision === 'APPROVED'
      && review.conflictDisclosure !== 'PENDING'
      && reviewer?.active
      && reviewer.roles.includes(review.role)
      ? [review.role]
      : [];
  }));
  return requiredReviewRoles[kind].filter((role) => !approvedRoles.has(role));
};

export const hasRequiredMiResearchApprovals = (
  kind: MiResearchEntryKind,
  reviewIds: readonly string[],
  registry: Pick<MiResearchRegistry, 'reviews' | 'reviewers'>,
): boolean => missingRequiredReviewRoles(
  kind,
  reviewIds,
  new Map(registry.reviews.map((review) => [review.id, review])),
  new Map(registry.reviewers.map((reviewer) => [reviewer.id, reviewer])),
).length === 0;

const statusTransitions: Record<MiResearchContentStatus, readonly MiResearchContentStatus[]> = {
  DRAFT: ['IN_REVIEW', 'WITHDRAWN'],
  IN_REVIEW: ['DRAFT', 'APPROVED', 'WITHDRAWN'],
  APPROVED: ['IN_REVIEW', 'SUPERSEDED', 'WITHDRAWN'],
  SUPERSEDED: ['WITHDRAWN'],
  WITHDRAWN: [],
};

export const isAllowedMiResearchStatusTransition = (
  from: MiResearchContentStatus,
  to: MiResearchContentStatus,
): boolean => statusTransitions[from].includes(to);

export const isMiResearchReviewOverdue = (
  record: MiResearchContentRecord,
  asOfDate: string,
): boolean => record.status === 'APPROVED'
  && record.nextReviewAt !== null
  && isIsoDate(asOfDate)
  && record.nextReviewAt < asOfDate;

const isIsoDate = (value: string): boolean => {
  if (!ISO_DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const hasValidId = (id: string, expectedPrefix: string): boolean =>
  id.startsWith(`${expectedPrefix}-`) && ID_PATTERN.test(id);

const addDateIssue = (
  issues: MiResearchRegistryIssue[],
  value: string | null,
  path: string,
): void => {
  if (value !== null && !isIsoDate(value)) {
    issues.push({ code: 'INVALID_DATE', path, message: `${path} must be a valid ISO date (YYYY-MM-DD).` });
  }
};

const entryPrefix: Record<MiResearchEntryKind, string> = {
  CLAIM: 'claim',
  TERM: 'term',
  DATASET: 'dataset',
  METHOD: 'method',
  QUESTION: 'question',
};

const requiredSources = (entry: MiResearchEntry): boolean =>
  entry.kind !== 'CLAIM' || entry.claimType === 'FACTUAL' || entry.claimType === 'SYNTHESIS';

export const validateMiResearchRegistry = (
  registry: MiResearchRegistry,
): MiResearchRegistryValidationResult => {
  const issues: MiResearchRegistryIssue[] = [];
  const allIds = new Set<string>();
  const addId = (id: string, prefix: string, path: string) => {
    if (!hasValidId(id, prefix)) {
      issues.push({ code: 'INVALID_ID', path, message: `${path} must use the ${prefix}-<stable-slug> identifier format.` });
    }
    if (allIds.has(id)) {
      issues.push({ code: 'DUPLICATE_ID', path, message: `Duplicate identifier ${id}.` });
    }
    allIds.add(id);
  };

  registry.sources.forEach((source, index) => {
    const path = `sources.${index}`;
    addId(source.id, 'source', `${path}.id`);
    if (!source.title.trim() || !source.citation.trim() || !source.licenseOrTerms.trim()) {
      issues.push({ code: 'INCOMPLETE_SOURCE', path, message: `Source ${source.id} requires title, citation, and access/license terms.` });
    }
    try {
      if (new URL(source.canonicalUrl).protocol !== 'https:') throw new Error('HTTPS required');
    } catch {
      issues.push({ code: 'INVALID_SOURCE_URL', path: `${path}.canonicalUrl`, message: `Source ${source.id} must use a valid HTTPS canonical URL.` });
    }
    addDateIssue(issues, source.publicationDate, `${path}.publicationDate`);
    addDateIssue(issues, source.verifiedAt, `${path}.verifiedAt`);
  });

  const sourceIds = new Set(registry.sources.map((source) => source.id));
  const reviewerById = new Map(registry.reviewers.map((reviewer) => [reviewer.id, reviewer]));

  registry.reviewers.forEach((reviewer, index) => {
    const path = `reviewers.${index}`;
    addId(reviewer.id, 'reviewer', `${path}.id`);
    if (!reviewer.qualificationSummary.trim()
      || reviewer.roles.length === 0
      || (reviewer.publicCreditConsent && !reviewer.displayName?.trim())) {
      issues.push({ code: 'INCOMPLETE_REVIEWER', path, message: `Reviewer ${reviewer.id} requires qualifications and roles; public credit requires a display name.` });
    }
  });

  const reviewById = new Map(registry.reviews.map((review) => [review.id, review]));
  registry.reviews.forEach((review, index) => {
    const path = `reviews.${index}`;
    addId(review.id, 'review', `${path}.id`);
    const reviewer = reviewerById.get(review.reviewerId);
    if (!reviewer) {
      issues.push({ code: 'MISSING_REVIEWER', path: `${path}.reviewerId`, message: `Review ${review.id} references missing reviewer ${review.reviewerId}.` });
    } else if (!reviewer.roles.includes(review.role)) {
      issues.push({ code: 'INVALID_REVIEW_ROLE', path: `${path}.role`, message: `Reviewer ${review.reviewerId} is not registered for role ${review.role}.` });
    }
    if (!registry.entries.some((entry) => entry.id === review.targetId)) {
      issues.push({ code: 'REVIEW_TARGET_MISMATCH', path: `${path}.targetId`, message: `Review ${review.id} references missing entry ${review.targetId}.` });
    }
    if (review.decision === 'APPROVED' && review.conflictDisclosure === 'PENDING') {
      issues.push({ code: 'INCOMPLETE_APPROVAL', path, message: `Review ${review.id} cannot approve while conflict disclosure is pending.` });
    }
    addDateIssue(issues, review.reviewedAt, `${path}.reviewedAt`);
  });

  const entryById = new Map(registry.entries.map((entry) => [entry.id, entry]));
  registry.entries.forEach((entry, index) => {
    const path = `entries.${index}`;
    addId(entry.id, entryPrefix[entry.kind], `${path}.id`);
    if (!Number.isInteger(entry.version) || entry.version < 1
      || !entry.ownerId.trim()
      || !entry.limitations.length
      || (entry.kind === 'CLAIM' && (!entry.statement.trim() || !entry.scope.trim()))
      || (entry.kind === 'TERM' && (!entry.preferredLabel.trim() || !entry.definition.trim() || !entry.sourceAuthority.trim() || !entry.sourceVersion.trim()))
      || (entry.kind === 'DATASET' && (!entry.datasetName.trim() || !entry.steward.trim() || !entry.canonicalUrl.trim() || !entry.accessRequirements.trim() || !entry.licenseOrTerms.trim()))
      || (entry.kind === 'METHOD' && (!entry.methodName.trim() || !entry.purpose.trim() || !entry.softwareVersion.trim() || !entry.licenseOrTerms.trim()))
      || (entry.kind === 'QUESTION' && (!entry.question.trim() || !entry.rationale.trim() || !entry.evidenceSummary.trim()))) {
      issues.push({ code: 'INVALID_ENTRY_METADATA', path, message: `Entry ${entry.id} has incomplete required metadata.` });
    }

    const owner = reviewerById.get(entry.ownerId);
    if (!owner || !owner.roles.includes('EDITORIAL_OWNER')) {
      issues.push({ code: 'MISSING_OWNER', path: `${path}.ownerId`, message: `Entry ${entry.id} requires a registered editorial owner.` });
    }

    if (requiredSources(entry) && entry.sourceIds.length === 0) {
      issues.push({ code: 'MISSING_SOURCE', path: `${path}.sourceIds`, message: `Entry ${entry.id} requires at least one source.` });
    }
    entry.sourceIds.forEach((sourceId) => {
      if (!sourceIds.has(sourceId)) {
        issues.push({ code: 'MISSING_SOURCE', path: `${path}.sourceIds`, message: `Entry ${entry.id} references missing source ${sourceId}.` });
      }
    });

    entry.reviewIds.forEach((reviewId) => {
      const review = reviewById.get(reviewId);
      if (!review || review.targetId !== entry.id) {
        issues.push({ code: 'REVIEW_TARGET_MISMATCH', path: `${path}.reviewIds`, message: `Entry ${entry.id} references missing or unrelated review ${reviewId}.` });
      }
    });

    entry.revisionIds.forEach((revisionId) => {
      const revision = registry.revisions.find((item) => item.id === revisionId);
      if (!revision || revision.contentId !== entry.id) {
        issues.push({ code: 'MISSING_REVISION', path: `${path}.revisionIds`, message: `Entry ${entry.id} references missing or unrelated revision ${revisionId}.` });
      }
    });

    if (entry.status === 'APPROVED') {
      addDateIssue(issues, entry.lastReviewedAt, `${path}.lastReviewedAt`);
      addDateIssue(issues, entry.nextReviewAt, `${path}.nextReviewAt`);
      const missingRoles = missingRequiredReviewRoles(entry.kind, entry.reviewIds, reviewById, reviewerById);
      if (!entry.lastReviewedAt || !entry.nextReviewAt || missingRoles.length > 0) {
        issues.push({
          code: 'MISSING_REQUIRED_REVIEW_ROLE',
          path: `${path}.reviewIds`,
          message: `Approved entry ${entry.id} needs review dates and approved reviews for: ${missingRoles.join(', ') || 'none'}.`,
        });
      }
    }

    if (entry.kind === 'TERM') {
      entry.mappings.forEach((mapping, mappingIndex) => {
        const mappingPath = `${path}.mappings.${mappingIndex}`;
        if (!entryById.has(mapping.targetTermId) || entryById.get(mapping.targetTermId)?.kind !== 'TERM') {
          issues.push({ code: 'MISSING_TERM_MAPPING', path: `${mappingPath}.targetTermId`, message: `Term ${entry.id} maps to missing term ${mapping.targetTermId}.` });
        }
        if (!mapping.rationale.trim() || mapping.sourceIds.length === 0
          || mapping.sourceIds.some((sourceId) => !sourceIds.has(sourceId))) {
          issues.push({ code: 'MISSING_SOURCE', path: mappingPath, message: `Term mapping for ${entry.id} requires a rationale and valid source references.` });
        }
      });
    }

    addDateIssue(issues, entry.createdAt, `${path}.createdAt`);
    addDateIssue(issues, entry.updatedAt, `${path}.updatedAt`);
    addDateIssue(issues, entry.lastReviewedAt, `${path}.lastReviewedAt`);
    addDateIssue(issues, entry.nextReviewAt, `${path}.nextReviewAt`);
  });

  registry.revisions.forEach((revision, index) => {
    const path = `revisions.${index}`;
    addId(revision.id, 'revision', `${path}.id`);
    const content = entryById.get(revision.contentId);
    if (!content || !Number.isInteger(revision.version) || revision.version < 1
      || (revision.previousVersion !== null && revision.version !== revision.previousVersion + 1)
      || (revision.previousVersion === null && revision.version !== 1)
      || !revision.changeSummary.trim()) {
      issues.push({ code: 'INVALID_REVISION', path, message: `Revision ${revision.id} has invalid content, version sequence, or change summary.` });
    }
    if (content && revision.reviewIds.some((reviewId) => {
      const review = reviewById.get(reviewId);
      return !review || review.targetId !== content.id;
    })) {
      issues.push({ code: 'REVIEW_TARGET_MISMATCH', path: `${path}.reviewIds`, message: `Revision ${revision.id} references a review for another entry.` });
    }
    if (revision.snapshot.id !== revision.contentId || revision.snapshot.version !== revision.version) {
      issues.push({ code: 'INVALID_REVISION', path: `${path}.snapshot`, message: `Revision ${revision.id} snapshot must match its content ID and version.` });
    }
    const snapshot = revision.snapshot;
    const snapshotRequiresSource = snapshot.kind !== 'CLAIM'
      || snapshot.claimType === 'FACTUAL'
      || snapshot.claimType === 'SYNTHESIS';
    if (snapshotRequiresSource && snapshot.sourceIds.length === 0) {
      issues.push({ code: 'MISSING_SOURCE', path: `${path}.snapshot.sourceIds`, message: `Revision ${revision.id} requires at least one source.` });
    }
    snapshot.sourceIds.forEach((sourceId) => {
      if (!sourceIds.has(sourceId)) {
        issues.push({ code: 'MISSING_SOURCE', path: `${path}.snapshot.sourceIds`, message: `Revision ${revision.id} references missing source ${sourceId}.` });
      }
    });
    if (!snapshot.limitations.length) {
      issues.push({ code: 'INVALID_ENTRY_METADATA', path: `${path}.snapshot.limitations`, message: `Revision ${revision.id} requires at least one limitation.` });
    }
    if (snapshot.kind === 'TERM') {
      snapshot.mappings.forEach((mapping, mappingIndex) => {
        const mappingPath = `${path}.snapshot.mappings.${mappingIndex}`;
        if (!entryById.has(mapping.targetTermId) || entryById.get(mapping.targetTermId)?.kind !== 'TERM') {
          issues.push({ code: 'MISSING_TERM_MAPPING', path: `${mappingPath}.targetTermId`, message: `Revision ${revision.id} maps to missing term ${mapping.targetTermId}.` });
        }
        if (!mapping.rationale.trim() || mapping.sourceIds.length === 0
          || mapping.sourceIds.some((sourceId) => !sourceIds.has(sourceId))) {
          issues.push({ code: 'MISSING_SOURCE', path: mappingPath, message: `Term mapping in revision ${revision.id} requires a rationale and valid source references.` });
        }
      });
    }
    if (snapshot.status === 'APPROVED') {
      const missingRoles = missingRequiredReviewRoles(snapshot.kind, revision.reviewIds, reviewById, reviewerById);
      if (!snapshot.lastReviewedAt || !snapshot.nextReviewAt || missingRoles.length > 0) {
        issues.push({
          code: 'MISSING_REQUIRED_REVIEW_ROLE',
          path: `${path}.reviewIds`,
          message: `Approved snapshot ${revision.id} needs review dates and approved reviews for: ${missingRoles.join(', ') || 'none'}.`,
        });
      }
    }
    addDateIssue(issues, snapshot.createdAt, `${path}.snapshot.createdAt`);
    addDateIssue(issues, snapshot.updatedAt, `${path}.snapshot.updatedAt`);
    addDateIssue(issues, snapshot.lastReviewedAt, `${path}.snapshot.lastReviewedAt`);
    addDateIssue(issues, snapshot.nextReviewAt, `${path}.snapshot.nextReviewAt`);
    addDateIssue(issues, revision.changedAt, `${path}.changedAt`);
  });

  const revisionsByContent = new Map<string, MiResearchRevision[]>();
  for (const revision of registry.revisions) {
    const revisions = revisionsByContent.get(revision.contentId) ?? [];
    revisions.push(revision);
    revisionsByContent.set(revision.contentId, revisions);
  }
  registry.entries.forEach((entry, index) => {
    const path = `entries.${index}.revisionIds`;
    const revisions = (revisionsByContent.get(entry.id) ?? [])
      .slice()
      .sort((first, second) => first.version - second.version);
    const revisionIds = new Set(entry.revisionIds);
    if (revisionIds.size !== entry.revisionIds.length) {
      issues.push({ code: 'INVALID_REVISION', path, message: `Entry ${entry.id} has duplicate revision references.` });
    }
    revisions.forEach((revision, revisionIndex) => {
      const expectedVersion = revisionIndex + 1;
      const expectedPreviousVersion = revisionIndex === 0 ? null : expectedVersion - 1;
      if (!revisionIds.has(revision.id)) {
        issues.push({ code: 'MISSING_REVISION', path, message: `Entry ${entry.id} does not reference revision ${revision.id}.` });
      }
      if (revision.version !== expectedVersion || revision.previousVersion !== expectedPreviousVersion) {
        issues.push({ code: 'INVALID_REVISION', path, message: `Entry ${entry.id} revisions must form a unique sequence starting at 1 with no gaps.` });
      }
    });
    if (revisions.length > 0 && entry.version < revisions[revisions.length - 1].version) {
      issues.push({ code: 'INVALID_REVISION', path, message: `Entry ${entry.id} version cannot precede its latest revision.` });
    }
    if (entry.status === 'APPROVED') {
      const latestRevision = revisions[revisions.length - 1];
      if (!latestRevision || latestRevision.version !== entry.version || latestRevision.snapshot.status !== 'APPROVED') {
        issues.push({ code: 'INVALID_REVISION', path, message: `Approved entry ${entry.id} must have an approved snapshot for its current version.` });
      }
    }
  });

  return { valid: issues.length === 0, issues };
};
