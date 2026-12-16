import type { Aha17SegmentId, AhaSegmentProjection } from './ahaSegmentProjection';
import {
  isEmidecCaseMetadata,
  type EmidecCaseMetadata,
} from './emidecCaseMetadata';

export interface ResearchHeartProjection {
  readonly schemaVersion: 1;
  readonly source: 'EMIDEC';
  readonly regionScheme: 'AHA_17_LV';
  readonly infarctVoxels: number;
  readonly noReflowVoxels: number;
  readonly patientDetails?: EmidecCaseMetadata;
  readonly segments: readonly {
    readonly segmentId: Aha17SegmentId;
    readonly infarctVoxels: number;
    readonly noReflowVoxels: number;
  }[];
}

export const RESEARCH_HEART_PROJECTION_KEY = 'bdcmr:research-heart-projection:v1';
export const RESEARCH_HEART_PROJECTION_QUERY = 'researchProjection';

export type ResearchHeartProjectionHandoff =
  | { readonly requested: false; readonly projection: null; readonly error: null }
  | { readonly requested: true; readonly projection: ResearchHeartProjection | null; readonly error: string | null };

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 5_000_000;

export const toResearchHeartProjection = (
  projection: AhaSegmentProjection,
  patientDetails?: EmidecCaseMetadata,
): ResearchHeartProjection => ({
  ...projection,
  source: 'EMIDEC',
  ...(patientDetails ? { patientDetails } : {}),
});

export const parseResearchHeartProjection = (value: unknown): ResearchHeartProjection | null => {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<ResearchHeartProjection>;
  if (candidate.schemaVersion !== 1 || candidate.source !== 'EMIDEC' || candidate.regionScheme !== 'AHA_17_LV') return null;
  if (!isCount(candidate.infarctVoxels) || !isCount(candidate.noReflowVoxels)) return null;
  if (candidate.patientDetails !== undefined && !isEmidecCaseMetadata(candidate.patientDetails)) return null;
  if (!Array.isArray(candidate.segments) || candidate.segments.length !== 17) return null;

  const seen = new Set<number>();
  let infarctVoxels = 0;
  let noReflowVoxels = 0;
  for (const segment of candidate.segments) {
    if (!segment || !Number.isInteger(segment.segmentId) || segment.segmentId < 1 || segment.segmentId > 17) return null;
    if (seen.has(segment.segmentId) || !isCount(segment.infarctVoxels) || !isCount(segment.noReflowVoxels)) return null;
    seen.add(segment.segmentId);
    infarctVoxels += segment.infarctVoxels;
    noReflowVoxels += segment.noReflowVoxels;
  }
  if (seen.size !== 17 || infarctVoxels !== candidate.infarctVoxels || noReflowVoxels !== candidate.noReflowVoxels) return null;
  const patientDetails = candidate.patientDetails
    ? {
      caseId: candidate.patientDetails.caseId,
      fields: candidate.patientDetails.fields.map((field) => ({
        label: field.label,
        value: field.value,
      })),
    }
    : undefined;
  return {
    schemaVersion: 1,
    source: 'EMIDEC',
    regionScheme: 'AHA_17_LV',
    infarctVoxels: candidate.infarctVoxels,
    noReflowVoxels: candidate.noReflowVoxels,
    ...(patientDetails ? { patientDetails } : {}),
    segments: candidate.segments.map((segment) => ({
      segmentId: segment.segmentId,
      infarctVoxels: segment.infarctVoxels,
      noReflowVoxels: segment.noReflowVoxels,
    })),
  };
};

export const consumeResearchHeartProjection = (
  search: string,
  storage: Pick<Storage, 'getItem' | 'removeItem'>,
): ResearchHeartProjectionHandoff => {
  if (new URLSearchParams(search).get(RESEARCH_HEART_PROJECTION_QUERY) !== '1') {
    return { requested: false, projection: null, error: null };
  }
  try {
    const serialized = storage.getItem(RESEARCH_HEART_PROJECTION_KEY);
    storage.removeItem(RESEARCH_HEART_PROJECTION_KEY);
    if (!serialized) {
      return { requested: true, projection: null, error: 'The one-tab projection data was missing or had already been consumed.' };
    }
    const projection = parseResearchHeartProjection(JSON.parse(serialized) as unknown);
    if (!projection) {
      return { requested: true, projection: null, error: 'The one-tab projection summary did not pass its integrity checks.' };
    }
    return { requested: true, projection, error: null };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Browser storage or projection parsing failed.';
    return { requested: true, projection: null, error: `Could not read the one-tab projection: ${message}` };
  }
};

export const getSchematicAhaSurfacePosition = (segmentId: Aha17SegmentId): { uNorm: number; vNorm: number } => {
  if (segmentId === 17) return { uNorm: 0.25, vNorm: 0.88 };
  const level = Math.floor((segmentId - 1) / 6);
  const segmentAtLevel = segmentId <= 12
    ? (segmentId - 1) % 6
    : segmentId - 13;
  const sectorCount = level === 2 ? 4 : 6;
  const vNorm = level === 0 ? 0.24 : level === 1 ? 0.48 : 0.70;
  return {
    uNorm: (0.25 - segmentAtLevel / sectorCount + 1) % 1,
    vNorm,
  };
};
