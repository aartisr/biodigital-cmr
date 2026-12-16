export const miResearchContentStatuses = [
  'DRAFT',
  'IN_REVIEW',
  'APPROVED',
  'SUPERSEDED',
  'WITHDRAWN',
] as const;

export type MiResearchContentStatus = (typeof miResearchContentStatuses)[number];

export const miResearchReviewRoles = [
  'EDITORIAL_OWNER',
  'CLINICAL_DOMAIN',
  'RESEARCH_METHODS',
  'DATA_STEWARDSHIP',
  'ACCESSIBILITY',
  'COMMUNITY',
] as const;

export type MiResearchReviewRole = (typeof miResearchReviewRoles)[number];

export type MiResearchSourceType =
  | 'PRIMARY_STUDY'
  | 'SYSTEMATIC_REVIEW'
  | 'META_ANALYSIS'
  | 'GUIDELINE'
  | 'CONSENSUS'
  | 'METHODS_PAPER'
  | 'DATASET_DOCUMENTATION'
  | 'OTHER';

export type MiResearchAccessStatus = 'OPEN' | 'CONTROLLED' | 'PAYWALLED' | 'UNKNOWN';

export interface MiResearchSource {
  id: string;
  title: string;
  citation: string;
  sourceType: MiResearchSourceType;
  canonicalUrl: string;
  persistentIdentifier: string | null;
  publicationDate: string | null;
  accessStatus: MiResearchAccessStatus;
  licenseOrTerms: string;
  verifiedAt: string;
}

export interface MiResearchReviewer {
  id: string;
  displayName: string | null;
  qualificationSummary: string;
  roles: readonly MiResearchReviewRole[];
  publicCreditConsent: boolean;
  active: boolean;
}

export type MiResearchReviewDecision = 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED';
export type MiResearchConflictDisclosure = 'NONE' | 'DISCLOSED' | 'PENDING';

export interface MiResearchReview {
  id: string;
  targetId: string;
  reviewerId: string;
  role: MiResearchReviewRole;
  decision: MiResearchReviewDecision;
  conflictDisclosure: MiResearchConflictDisclosure;
  reviewedAt: string;
  summary: string;
}

export interface MiResearchRevision {
  id: string;
  contentId: string;
  version: number;
  previousVersion: number | null;
  changedAt: string;
  changeSummary: string;
  reviewIds: readonly string[];
  snapshot: MiResearchRevisionSnapshot;
}

export type MiResearchEntryKind = 'CLAIM' | 'TERM' | 'DATASET' | 'METHOD' | 'QUESTION';

export interface MiResearchContentRecord {
  id: string;
  kind: MiResearchEntryKind;
  status: MiResearchContentStatus;
  version: number;
  ownerId: string;
  sourceIds: readonly string[];
  reviewIds: readonly string[];
  revisionIds: readonly string[];
  limitations: readonly string[];
  createdAt: string;
  updatedAt: string;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
}

export type MiResearchClaimType = 'FACTUAL' | 'SYNTHESIS' | 'HYPOTHESIS' | 'QUESTION';

export interface MiResearchClaim extends MiResearchContentRecord {
  kind: 'CLAIM';
  topicId: string;
  statement: string;
  claimType: MiResearchClaimType;
  scope: string;
  uncertainty: string;
}

export type MiResearchTermRelationship =
  | 'EQUIVALENT'
  | 'NARROWER'
  | 'BROADER'
  | 'RELATED'
  | 'DISPUTED'
  | 'NOT_INTERCHANGEABLE';

export interface MiResearchTermMapping {
  targetTermId: string;
  relationship: MiResearchTermRelationship;
  rationale: string;
  sourceIds: readonly string[];
}

export interface MiResearchTerm extends MiResearchContentRecord {
  kind: 'TERM';
  preferredLabel: string;
  definition: string;
  sourceAuthority: string;
  sourceVersion: string;
  mappings: readonly MiResearchTermMapping[];
}

export interface MiResearchDataset extends MiResearchContentRecord {
  kind: 'DATASET';
  datasetName: string;
  steward: string;
  canonicalUrl: string;
  populationAndSetting: string;
  modalities: readonly string[];
  accessStatus: MiResearchAccessStatus;
  accessRequirements: string;
  licenseOrTerms: string;
  catalogOnly: boolean;
}

export interface MiResearchMethod extends MiResearchContentRecord {
  kind: 'METHOD';
  methodName: string;
  purpose: string;
  softwareVersion: string;
  licenseOrTerms: string;
  requiredInputs: readonly string[];
  outputTypes: readonly string[];
  validationEvidence: string;
}

export type MiResearchQuestionStatus =
  | 'PROPOSED'
  | 'UNDER_EVIDENCE_REVIEW'
  | 'ACTIVE_COLLABORATION'
  | 'ADDRESSED_IN_PART'
  | 'RETIRED';

export interface MiResearchQuestion extends MiResearchContentRecord {
  kind: 'QUESTION';
  question: string;
  rationale: string;
  evidenceSummary: string;
  questionStatus: MiResearchQuestionStatus;
  dataAndMethodNeeds: readonly string[];
  representationConsiderations: string;
}

export type MiResearchEntry =
  | MiResearchClaim
  | MiResearchTerm
  | MiResearchDataset
  | MiResearchMethod
  | MiResearchQuestion;

export type MiResearchRevisionSnapshot<T extends MiResearchEntry = MiResearchEntry> =
  T extends MiResearchEntry ? Omit<T, 'revisionIds'> : never;

export interface MiResearchRegistry {
  sources: readonly MiResearchSource[];
  reviewers: readonly MiResearchReviewer[];
  reviews: readonly MiResearchReview[];
  revisions: readonly MiResearchRevision[];
  entries: readonly MiResearchEntry[];
}
