import type { EpAha17SegmentId, EpAhaSegmentProjectionInput } from './epInputPorts';
import { DEFAULT_EP_GRID } from './epPresets';
import type { EpSubstrateConfig, EpSubstrateRegionInput, EpUvCoord } from './epTypes';

export type EmidecNoReflowMode = 'EXCLUDE_INSULATOR' | 'INCLUDE_INSULATOR';

export interface EmidecEpAdapterOptions {
  readonly cols?: number;
  readonly rows?: number;
  readonly baselineCvCmS?: number;
  readonly baselineErpMs?: number;
  readonly baselineApd90Ms?: number;
  readonly borderCvCmS?: number;
  readonly borderErpMs?: number;
  readonly fiberAnisotropyRatio?: number;
  readonly fiberAngleDeg?: number;
  /** Optional total LV myocardium voxel count (labels 2+3+4) for normalized burden scaling. */
  readonly myocardiumVoxels?: number;
  /** Optional anatomical pacing site override. */
  readonly pacingSite?: EpUvCoord;
}

export interface PairedEmidecSubstrates {
  readonly caseId: string;
  readonly totalInfarctVoxels: number;
  readonly noReflowVoxels: number;
  readonly noReflowRatio: number;
  readonly affectedSegmentIds: readonly EpAha17SegmentId[];
  readonly infarctOnly: EpSubstrateConfig;
  readonly infarctPlusNoReflow: EpSubstrateConfig;
}

const AHA17_SEGMENT_LABELS: Readonly<Record<EpAha17SegmentId, string>> = {
  1: 'Basal anterior',
  2: 'Basal anteroseptal',
  3: 'Basal inferoseptal',
  4: 'Basal inferior',
  5: 'Basal inferolateral',
  6: 'Basal anterolateral',
  7: 'Mid anterior',
  8: 'Mid anteroseptal',
  9: 'Mid inferoseptal',
  10: 'Mid inferior',
  11: 'Mid inferolateral',
  12: 'Mid anterolateral',
  13: 'Apical anterior',
  14: 'Apical septal',
  15: 'Apical inferior',
  16: 'Apical lateral',
  17: 'Apex',
};

/**
 * Maps each AHA-17 left-ventricular segment deterministically onto BD-CMR's
 * wrapped circumferential-longitudinal `(u, v)` manifold.
 * `u` wraps circumferentially (0 = anterior, increasing counter-clockwise via septal -> inferior -> lateral).
 * `v` runs from base (`0.0`) to apex (`1.0`).
 */
export function ahaSegmentToUv(segmentId: EpAha17SegmentId): EpUvCoord {
  if (segmentId === 17) return { u: 0.25, v: 0.89 };
  if (segmentId <= 6) {
    return { u: ((segmentId - 1) / 6) % 1, v: 0.24 };
  }
  if (segmentId <= 12) {
    return { u: ((segmentId - 7) / 6) % 1, v: 0.50 };
  }
  return { u: ((segmentId - 13) / 4) % 1, v: 0.74 };
}

const EMIDEC_LIMITATIONS = [
  'AHA-17 sector projection pools voxel counts into 17 regions and cannot resolve sub-segment narrow surviving channels inside complex scars.',
  'Conduction velocities, refractory periods, and helical fiber angles are literature-inspired synthetic defaults—not patient-specific invasive measurements.',
  'Simulation-only hypothesis-generating research output derived from de-identified EMIDEC mask counts. Not for diagnosis, ablation targeting, or clinical care.',
] as const;

/**
 * Converts a counts-only EMIDEC AHA-17 segment projection into an executable
 * BD-CMR EP substrate configuration.
 *
 * Scientific design note:
 * - Both `EXCLUDE_INSULATOR` (matched control) and `INCLUDE_INSULATOR` (MVO arm)
 *   receive the **exact same affected segment geometry** for label-3 infarct tissue
 *   and the **exact same outer damaged footprint** for label-4 voxels.
 * - The **only** difference is whether label-4 voxels are modeled as slow-conducting
 *   border-zone tissue (`cv = borderCvCmS`) or as a non-conductive insulating anchor
 *   (`SCAR_CORE`, `cv = 0`, `isNoReflow = true`).
 */
export function buildSubstrateFromAha17(params: {
  readonly caseId: string;
  readonly projection: EpAhaSegmentProjectionInput;
  readonly noReflowMode: EmidecNoReflowMode;
  readonly options?: EmidecEpAdapterOptions;
}): EpSubstrateConfig {
  const { caseId, projection, noReflowMode, options } = params;
  const cols = options?.cols ?? DEFAULT_EP_GRID.cols;
  const rows = options?.rows ?? DEFAULT_EP_GRID.rows;
  const baselineCvCmS = options?.baselineCvCmS ?? 68;
  const baselineErpMs = options?.baselineErpMs ?? 225;
  const baselineApd90Ms = options?.baselineApd90Ms ?? 265;
  const borderCvCmS = options?.borderCvCmS ?? 19;
  const borderErpMs = options?.borderErpMs ?? 285;
  const fiberAnisotropyRatio = options?.fiberAnisotropyRatio ?? 1.0;
  const fiberAngleDeg = options?.fiberAngleDeg ?? 28;

  const totalDamagedVoxels = projection.infarctVoxels + projection.noReflowVoxels;
  const refVoxels = Math.max(
    options?.myocardiumVoxels ?? 0,
    totalDamagedVoxels,
    1800,
  );
  // Per-segment reference capacity so small focal scars remain visible without saturating the shell
  const segRefCapacity = Math.max(60, refVoxels / 17);

  const regions: EpSubstrateRegionInput[] = [];
  const affectedSegments: EpAha17SegmentId[] = [];

  for (const seg of projection.segments) {
    const segTotal = seg.infarctVoxels + seg.noReflowVoxels;
    if (segTotal <= 0) continue;
    affectedSegments.push(seg.segmentId);

    const center = ahaSegmentToUv(seg.segmentId);
    const label = AHA17_SEGMENT_LABELS[seg.segmentId];
    const totalBurden = Math.min(1, Math.sqrt(segTotal / segRefCapacity));
    const outerRadiusU = seg.segmentId === 17 ? 0.14 * Math.max(0.45, totalBurden) : 0.055 + 0.048 * totalBurden;
    const outerRadiusV = seg.segmentId === 17 ? 0.10 * Math.max(0.45, totalBurden) : 0.065 + 0.058 * totalBurden;

    // 1. Common damaged border-zone footprint (identical in BOTH arms)
    regions.push({
      label: `${label} border-zone`,
      tissueType: 'BORDER_ZONE',
      center,
      radiusU: outerRadiusU,
      radiusV: outerRadiusV,
      conductionVelocityCmS: borderCvCmS,
      voltageMv: 0.88,
      refractoryPeriodMs: borderErpMs,
    });

    // 2. Common dense label-3 infarct core (identical in BOTH arms)
    if (seg.infarctVoxels >= 20) {
      const infarctFraction = Math.min(1, Math.sqrt(seg.infarctVoxels / segRefCapacity));
      const coreScale = 0.34 + 0.28 * infarctFraction;
      regions.push({
        label: `${label} infarct core`,
        tissueType: 'SCAR_CORE',
        center,
        radiusU: Math.max(0.025, outerRadiusU * coreScale),
        radiusV: Math.max(0.030, outerRadiusV * coreScale),
        voltageMv: 0.24,
      });
    }

    // 3. Paired label-4 (no-reflow / MVO) manipulation:
    //    - EXCLUDE_INSULATOR: identical spatial footprint rendered as conductive slow border zone
    //    - INCLUDE_INSULATOR: identical spatial footprint rendered as non-conductive insulating anchor
    if (seg.noReflowVoxels > 0) {
      const mvoFraction = Math.min(1, Math.sqrt(seg.noReflowVoxels / segRefCapacity));
      const mvoCenter: EpUvCoord = {
        u: (center.u + 0.028) % 1,
        v: Math.min(0.92, Math.max(0.08, center.v + 0.025)),
      };
      const mvoRadiusU = Math.max(0.028, outerRadiusU * (0.36 + 0.38 * mvoFraction));
      const mvoRadiusV = Math.max(0.032, outerRadiusV * (0.36 + 0.38 * mvoFraction));

      if (noReflowMode === 'INCLUDE_INSULATOR') {
        regions.push({
          label: `${label} no-reflow insulating anchor`,
          tissueType: 'SCAR_CORE',
          center: mvoCenter,
          radiusU: mvoRadiusU,
          radiusV: mvoRadiusV,
          voltageMv: 0.14,
          isNoReflow: true,
        });
      } else {
        regions.push({
          label: `${label} no-reflow footprint (matched control)`,
          tissueType: 'BORDER_ZONE',
          center: mvoCenter,
          radiusU: mvoRadiusU,
          radiusV: mvoRadiusV,
          conductionVelocityCmS: borderCvCmS,
          voltageMv: 0.80,
          refractoryPeriodMs: borderErpMs,
        });
      }
    }
  }

  // Choose a consistent basal pacing site away from the largest damaged segment
  let pacingSite: EpUvCoord = options?.pacingSite ?? { u: 0.16, v: 0.16 };
  if (!options?.pacingSite && affectedSegments.length > 0) {
    const worst = [...projection.segments].sort(
      (a, b) => (b.infarctVoxels + b.noReflowVoxels) - (a.infarctVoxels + a.noReflowVoxels),
    )[0];
    if (worst && worst.infarctVoxels + worst.noReflowVoxels > 0) {
      const worstUv = ahaSegmentToUv(worst.segmentId);
      pacingSite = { u: (worstUv.u + 0.5) % 1, v: 0.16 };
    }
  }

  const armTag = noReflowMode === 'INCLUDE_INSULATOR' ? 'mvo-on' : 'matched-ctrl';
  const armTitle = noReflowMode === 'INCLUDE_INSULATOR' ? 'Infarct + No-Reflow Anchor' : 'Infarct-Only Matched Control';

  return {
    schemaVersion: 'bdcmr-ep-substrate/v1',
    id: `emidec-${caseId.toLowerCase()}-${armTag}`,
    title: `EMIDEC ${caseId} · ${armTitle}`,
    description: `Counts-only AHA-17 projection of EMIDEC ${caseId} (${projection.infarctVoxels} infarct voxels, ${projection.noReflowVoxels} no-reflow voxels across ${affectedSegments.length} affected segments).`,
    provenance: 'EMIDEC_MASK',
    sourceId: `emidec:${caseId}`,
    cols,
    rows,
    baselineCvCmS,
    baselineErpMs,
    baselineApd90Ms,
    defaultPacingSite: pacingSite,
    s1CycleLengthMs: 650,
    s2CouplingMs: 270,
    fiberAnisotropyRatio,
    fiberAngleDeg,
    regions,
    notes: [
      `Experimental arm: ${armTitle}. Both paired arms share identical damaged footprint and pacing site.`,
      `Derived from de-identified EMIDEC NIfTI mask counts only (zero image data, coordinates, or PHI retained).`,
    ],
    limitations: EMIDEC_LIMITATIONS,
  };
}

/**
 * Generates a paired control / MVO substrate pair for a single EMIDEC case so
 * researchers can test Hypothesis H1 directly with Common Random Numbers.
 */
export function buildPairedEmidecSubstrates(
  caseId: string,
  projection: EpAhaSegmentProjectionInput,
  options?: EmidecEpAdapterOptions,
): PairedEmidecSubstrates {
  const totalDamaged = projection.infarctVoxels + projection.noReflowVoxels;
  const affectedSegmentIds = projection.segments
    .filter((s) => s.infarctVoxels + s.noReflowVoxels > 0)
    .map((s) => s.segmentId);

  return {
    caseId,
    totalInfarctVoxels: projection.infarctVoxels,
    noReflowVoxels: projection.noReflowVoxels,
    noReflowRatio: totalDamaged > 0 ? projection.noReflowVoxels / totalDamaged : 0,
    affectedSegmentIds,
    infarctOnly: buildSubstrateFromAha17({
      caseId,
      projection,
      noReflowMode: 'EXCLUDE_INSULATOR',
      options,
    }),
    infarctPlusNoReflow: buildSubstrateFromAha17({
      caseId,
      projection,
      noReflowMode: 'INCLUDE_INSULATOR',
      options,
    }),
  };
}

/**
 * Builds a matched control substrate from any existing EP substrate by converting
 * its `SCAR_CORE` regions into slow-conducting `BORDER_ZONE` tissue. Useful inside
 * the interactive UI for testing how insulating cores alter activation even on
 * authored presets or BD-CMR patient profiles.
 */
export function buildInsulatorMatchedControl(substrate: EpSubstrateConfig): EpSubstrateConfig {
  const regions: EpSubstrateRegionInput[] = substrate.regions.map((region) => {
    if (region.tissueType !== 'SCAR_CORE') return region;
    return {
      ...region,
      label: `${region.label} (non-insulating control)`,
      tissueType: 'BORDER_ZONE',
      conductionVelocityCmS: 19,
      voltageMv: 0.80,
      refractoryPeriodMs: substrate.baselineErpMs + 60,
      isNoReflow: false,
    };
  });

  return {
    ...substrate,
    id: `${substrate.id}-no-insulator-ctrl`,
    title: `${substrate.title} (Matched Non-Insulating Control)`,
    regions,
    notes: [
      'Matched structural control: identical region geometry with non-conductive SCAR_CORE replaced by slow-conducting BORDER_ZONE tissue.',
    ],
  };
}
