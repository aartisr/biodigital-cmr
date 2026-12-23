/**
 * Zero-dependency host port interfaces for `@bdcmr/ep-core`.
 *
 * Host applications (BD-CMR, standalone TanStack apps, Node CLI scripts, etc.)
 * only need to pass structurally compatible objects—no shared domain package
 * imports are required inside `src/services/ep/`.
 */

export interface EpPatientInput {
  readonly id: string;
  readonly mrnTokenized: string;
  readonly admissionDiagnosis: string;
  readonly infarctLocation: string;
  readonly currentScarAreaCm2: number;
  readonly tissueStiffnessKPa: number;
  readonly iCMConversionRate: number;
}

export type EpAha17SegmentId =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17;

export interface EpAhaSegmentCountInput {
  readonly segmentId: EpAha17SegmentId;
  readonly infarctVoxels: number;
  readonly noReflowVoxels: number;
}

export interface EpAhaSegmentProjectionInput {
  readonly infarctVoxels: number;
  readonly noReflowVoxels: number;
  readonly segments: readonly EpAhaSegmentCountInput[];
}

export interface EpMaskVolumeInput {
  readonly dimensions: readonly [number, number, number];
  readonly affine: readonly number[];
  readonly affineSource: 'sform' | 'qform' | 'pixdim' | (string & {});
  readonly affineCode: number;
  readonly values: ArrayLike<number>;
}
