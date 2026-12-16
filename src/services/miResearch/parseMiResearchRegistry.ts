import type { MiResearchEntryKind, MiResearchRegistry } from '../../types/miResearch';
import { miResearchContentStatuses, miResearchReviewRoles } from '../../types/miResearch';
import {
  validateMiResearchRegistry,
  type MiResearchRegistryIssue,
} from './validateMiResearchRegistry';

export type MiResearchRegistryParseResult =
  | { status: 'VALID'; registry: MiResearchRegistry }
  | { status: 'INVALID'; issues: readonly MiResearchRegistryIssue[] };

const sourceTypes = [
  'PRIMARY_STUDY',
  'SYSTEMATIC_REVIEW',
  'META_ANALYSIS',
  'GUIDELINE',
  'CONSENSUS',
  'METHODS_PAPER',
  'DATASET_DOCUMENTATION',
  'OTHER',
] as const;
const accessStatuses = ['OPEN', 'CONTROLLED', 'PAYWALLED', 'UNKNOWN'] as const;
const entryKinds: readonly MiResearchEntryKind[] = ['CLAIM', 'TERM', 'DATASET', 'METHOD', 'QUESTION'];
const claimTypes = ['FACTUAL', 'SYNTHESIS', 'HYPOTHESIS', 'QUESTION'] as const;
const termRelationships = ['EQUIVALENT', 'NARROWER', 'BROADER', 'RELATED', 'DISPUTED', 'NOT_INTERCHANGEABLE'] as const;
const questionStatuses = [
  'PROPOSED',
  'UNDER_EVIDENCE_REVIEW',
  'ACTIVE_COLLABORATION',
  'ADDRESSED_IN_PART',
  'RETIRED',
] as const;
const reviewDecisions = ['APPROVED', 'CHANGES_REQUESTED', 'REJECTED'] as const;
const conflictDisclosures = ['NONE', 'DISCLOSED', 'PENDING'] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isNonEmptyString = (value: unknown): value is string => isString(value) && value.trim() !== '';
const isNullableString = (value: unknown): value is string | null => value === null || isString(value);
const isNumber = (value: unknown): value is number => typeof value === 'number';
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isStringArray = (value: unknown): value is readonly string[] =>
  Array.isArray(value) && value.every(isString);
const isOneOf = <const T extends readonly string[]>(value: unknown, values: T): value is T[number] =>
  typeof value === 'string' && values.some((candidate) => candidate === value);
const isOneOfArray = <const T extends readonly string[]>(value: unknown, values: T): boolean =>
  Array.isArray(value) && value.every((item) => isOneOf(item, values));

const isSource = (value: unknown): boolean => isRecord(value)
  && isNonEmptyString(value.id)
  && isNonEmptyString(value.title)
  && isNonEmptyString(value.citation)
  && isOneOf(value.sourceType, sourceTypes)
  && isString(value.canonicalUrl)
  && isNullableString(value.persistentIdentifier)
  && isNullableString(value.publicationDate)
  && isOneOf(value.accessStatus, accessStatuses)
  && isString(value.licenseOrTerms)
  && isString(value.verifiedAt);

const isReviewer = (value: unknown): boolean => isRecord(value)
  && isNonEmptyString(value.id)
  && isNullableString(value.displayName)
  && isString(value.qualificationSummary)
  && isOneOfArray(value.roles, miResearchReviewRoles)
  && isBoolean(value.publicCreditConsent)
  && isBoolean(value.active);

const isReview = (value: unknown): boolean => isRecord(value)
  && isNonEmptyString(value.id)
  && isNonEmptyString(value.targetId)
  && isNonEmptyString(value.reviewerId)
  && isOneOf(value.role, miResearchReviewRoles)
  && isOneOf(value.decision, reviewDecisions)
  && isOneOf(value.conflictDisclosure, conflictDisclosures)
  && isString(value.reviewedAt)
  && isString(value.summary);

const isBaseEntry = (value: Record<string, unknown>, hasRevisionIds: boolean): boolean =>
  isNonEmptyString(value.id)
  && isOneOf(value.kind, entryKinds)
  && isOneOf(value.status, miResearchContentStatuses)
  && isNumber(value.version)
  && isNonEmptyString(value.ownerId)
  && isStringArray(value.sourceIds)
  && isStringArray(value.reviewIds)
  && (!hasRevisionIds || isStringArray(value.revisionIds))
  && isStringArray(value.limitations)
  && isString(value.createdAt)
  && isString(value.updatedAt)
  && isNullableString(value.lastReviewedAt)
  && isNullableString(value.nextReviewAt);

const isClaimFields = (value: Record<string, unknown>): boolean =>
  isNonEmptyString(value.topicId)
  && isNonEmptyString(value.statement)
  && isOneOf(value.claimType, claimTypes)
  && isNonEmptyString(value.scope)
  && isString(value.uncertainty);

const isTermFields = (value: Record<string, unknown>): boolean =>
  isNonEmptyString(value.preferredLabel)
  && isString(value.definition)
  && isString(value.sourceAuthority)
  && isString(value.sourceVersion)
  && Array.isArray(value.mappings)
  && value.mappings.every((mapping: unknown) => isRecord(mapping)
    && isNonEmptyString(mapping.targetTermId)
    && isOneOf(mapping.relationship, termRelationships)
    && isString(mapping.rationale)
    && isStringArray(mapping.sourceIds));

const isDatasetFields = (value: Record<string, unknown>): boolean =>
  isString(value.datasetName)
  && isString(value.steward)
  && isString(value.canonicalUrl)
  && isString(value.populationAndSetting)
  && isStringArray(value.modalities)
  && isOneOf(value.accessStatus, accessStatuses)
  && isString(value.accessRequirements)
  && isString(value.licenseOrTerms)
  && isBoolean(value.catalogOnly);

const isMethodFields = (value: Record<string, unknown>): boolean =>
  isString(value.methodName)
  && isString(value.purpose)
  && isString(value.softwareVersion)
  && isString(value.licenseOrTerms)
  && isStringArray(value.requiredInputs)
  && isStringArray(value.outputTypes)
  && isString(value.validationEvidence);

const isQuestionFields = (value: Record<string, unknown>): boolean =>
  isString(value.question)
  && isString(value.rationale)
  && isString(value.evidenceSummary)
  && isOneOf(value.questionStatus, questionStatuses)
  && isStringArray(value.dataAndMethodNeeds)
  && isString(value.representationConsiderations);

const isEntry = (value: unknown, hasRevisionIds: boolean): boolean => {
  if (!isRecord(value) || !isBaseEntry(value, hasRevisionIds)) return false;
  if (value.kind === 'CLAIM') return isClaimFields(value);
  if (value.kind === 'TERM') return isTermFields(value);
  if (value.kind === 'DATASET') return isDatasetFields(value);
  if (value.kind === 'METHOD') return isMethodFields(value);
  if (value.kind === 'QUESTION') return isQuestionFields(value);
  return false;
};

const isRevision = (value: unknown): boolean => isRecord(value)
  && isNonEmptyString(value.id)
  && isNonEmptyString(value.contentId)
  && isNumber(value.version)
  && (value.previousVersion === null || isNumber(value.previousVersion))
  && isString(value.changedAt)
  && isString(value.changeSummary)
  && isStringArray(value.reviewIds)
  && isEntry(value.snapshot, false);

const isRegistry = (value: unknown): value is MiResearchRegistry => isRecord(value)
  && Array.isArray(value.sources) && value.sources.every(isSource)
  && Array.isArray(value.reviewers) && value.reviewers.every(isReviewer)
  && Array.isArray(value.reviews) && value.reviews.every(isReview)
  && Array.isArray(value.revisions) && value.revisions.every(isRevision)
  && Array.isArray(value.entries) && value.entries.every((entry: unknown) => isEntry(entry, true));

const invalidShape = (message: string): MiResearchRegistryParseResult => ({
  status: 'INVALID',
  issues: [{
    code: 'INVALID_REGISTRY_SHAPE',
    path: 'registry',
    message,
  }],
});

export const parseMiResearchRegistry = (input: unknown): MiResearchRegistryParseResult => {
  if (!isRegistry(input)) {
    return invalidShape('Registry does not match the MI research content schema.');
  }
  const validation = validateMiResearchRegistry(input);
  return validation.valid
    ? { status: 'VALID', registry: input }
    : { status: 'INVALID', issues: validation.issues };
};

export const parseMiResearchRegistryJson = (input: string): MiResearchRegistryParseResult => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch (error) {
    const detail = error instanceof Error ? error.message : 'Invalid JSON input.';
    return invalidShape(`Registry JSON could not be parsed: ${detail}`);
  }
  return parseMiResearchRegistry(parsed);
};
