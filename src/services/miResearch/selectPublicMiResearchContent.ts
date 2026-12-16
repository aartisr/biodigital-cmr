import type {
  MiResearchEntry,
  MiResearchRegistry,
  MiResearchRevision,
  MiResearchReviewer,
  MiResearchReview,
  MiResearchSource,
} from '../../types/miResearch';
import { parseMiResearchRegistry } from './parseMiResearchRegistry';
import {
  hasRequiredMiResearchApprovals,
  type MiResearchRegistryIssue,
} from './validateMiResearchRegistry';

export type PublicMiResearchSelection =
  | {
    status: 'READY';
    entries: readonly MiResearchEntry[];
    revisions: readonly MiResearchRevision[];
    reviews: readonly MiResearchReview[];
    reviewers: readonly MiResearchReviewer[];
    sources: readonly MiResearchSource[];
  }
  | {
    status: 'INVALID';
    issues: readonly MiResearchRegistryIssue[];
  };

export const selectPublicMiResearchContent = (
  input: unknown,
): PublicMiResearchSelection => {
  const parsed = parseMiResearchRegistry(input);
  if (parsed.status !== 'VALID') return { status: 'INVALID', issues: parsed.issues };
  const registry: MiResearchRegistry = parsed.registry;

  const entries = registry.entries.filter((entry) => entry.status === 'APPROVED');
  const approvedEntryIds = new Set(entries.map((entry) => entry.id));
  const revisions = registry.revisions.filter((revision) =>
    approvedEntryIds.has(revision.contentId)
    && revision.snapshot.status === 'APPROVED'
    && hasRequiredMiResearchApprovals(revision.snapshot.kind, revision.reviewIds, registry));
  const sourceIds = new Set([
    ...entries.flatMap((entry) => [
      ...entry.sourceIds,
      ...(entry.kind === 'TERM' ? entry.mappings.flatMap((mapping) => mapping.sourceIds) : []),
    ]),
    ...revisions.flatMap(({ snapshot }) => [
      ...snapshot.sourceIds,
      ...(snapshot.kind === 'TERM' ? snapshot.mappings.flatMap((mapping) => mapping.sourceIds) : []),
    ]),
  ]);
  const revisionReviewIds = new Set(revisions.flatMap((revision) => revision.reviewIds));
  const reviews = registry.reviews.filter((review) =>
    revisionReviewIds.has(review.id) && review.decision === 'APPROVED' && review.conflictDisclosure !== 'PENDING');
  const reviewerIds = new Set(reviews.map((review) => review.reviewerId));

  return {
    status: 'READY',
    entries,
    revisions,
    reviews,
    reviewers: registry.reviewers.filter((reviewer) => reviewerIds.has(reviewer.id)),
    sources: registry.sources.filter((source) => sourceIds.has(source.id)),
  };
};
