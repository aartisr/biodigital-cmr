/**
 * Generic, UI-agnostic contracts for the BD-CMR Electrophysiology (EP) engine.
 * Designed so any substrate source (BD-CMR patient phenotype, EMIDEC AHA-17
 * summary, or external JSON import) can plug directly into the same solver,
 * detector, virtual IEGM synthesizer, and 3D visualizer.
 */

export type EpTissueType = 'HEALTHY' | 'BORDER_ZONE' | 'SCAR_CORE' | 'ABLATED';

export type EpMapLayer = 'WAVEFRONT' | 'ISOCHRONAL' | 'VOLTAGE' | 'VELOCITY';

export type EpPresetId =
  | 'NORMAL_SINUS'
  | 'BORDER_ZONE_VT'
  | 'FIGURE_OF_EIGHT_REENTRY'
  | 'INFERIOR_SCAR_BLOCK'
  | 'ATRIAL_ROTOR';

export type EpProvenanceState = 'AUTHORED_PRESET' | 'PATIENT_PHENOTYPE' | 'EMIDEC_MASK' | 'CUSTOM_JSON';

export type EpInterventionMode = 'NONE' | 'ABLATION_LESION' | 'BIOMESH_BRIDGE';

export interface EpUvCoord {
  readonly u: number; // 0..1 circumferential
  readonly v: number; // 0..1 longitudinal (base -> apex)
}

export interface EpProbeConfig {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly role: 'ECG' | 'HEALTHY' | 'BORDER_ZONE' | 'SCAR_CORE' | 'DISTAL';
  readonly color: string;
  readonly position: EpUvCoord;
}

export interface EpSubstrateRegionInput {
  readonly label: string;
  readonly tissueType: Exclude<EpTissueType, 'HEALTHY'>;
  readonly center: EpUvCoord;
  readonly radiusU: number;
  readonly radiusV: number;
  readonly conductionVelocityCmS?: number;
  readonly voltageMv?: number;
  readonly refractoryPeriodMs?: number;
  readonly isNoReflow?: boolean;
}

export interface EpSubstrateConfig {
  readonly schemaVersion: 'bdcmr-ep-substrate/v1';
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly provenance: EpProvenanceState;
  readonly sourceId: string;
  readonly cols: number;
  readonly rows: number;
  readonly baselineCvCmS: number;
  readonly baselineErpMs: number;
  readonly baselineApd90Ms: number;
  readonly defaultPacingSite: EpUvCoord;
  readonly s1CycleLengthMs: number;
  readonly s2CouplingMs: number;
  readonly regions: readonly EpSubstrateRegionInput[];
  readonly fiberAnisotropyRatio?: number; // 1.0 = isotropic; 2.0–3.0 = helical LV fiber ratio
  readonly fiberAngleDeg?: number; // mid-myocardial helical pitch in degrees
  readonly notes: readonly string[];
  readonly limitations: readonly string[];
}

export interface EpTissueGrid {
  readonly config: EpSubstrateConfig;
  readonly cols: number;
  readonly rows: number;
  readonly cellCount: number;
  readonly tissue: EpTissueType[];
  readonly cvCmS: Float32Array;
  readonly voltageMv: Float32Array;
  readonly erpMs: Float32Array;
  readonly apd90Ms: Float32Array;
  readonly noReflowMask: Uint8Array;
  readonly ablatedIndices: Set<number>;
  readonly bioMeshActive: boolean;
  readonly fiberAnisotropyRatio: number;
  readonly fiberAngleDeg: number;
}

export interface EpIsochronalMap {
  readonly pacingIndex: number;
  readonly latMs: Float32Array; // -1 if blocked / unreachable
  readonly maxLatMs: number;
  readonly totalActivationTimeMs: number;
  readonly activationRatio: number; // 0..1 reachable non-scar fraction
  readonly blockedCellCount: number;
  readonly slowZoneCount: number;
  readonly slowZoneIndices: readonly number[];
  readonly conductionGradient: Float32Array; // local ms delay proxy
  readonly earliestSite: EpUvCoord;
  readonly latestSite: EpUvCoord;
}

export interface EpRotorFinding {
  readonly id: string;
  readonly index: number;
  readonly position: EpUvCoord;
  readonly windingNumber: number;
  readonly chirality: 'CW' | 'CCW';
  readonly tissueContext: EpTissueType;
  readonly stabilityLabel: 'TRANSIENT' | 'SUSTAINED';
}

export interface EpSubstrateMetrics {
  readonly healthyFraction: number;
  readonly borderZoneFraction: number;
  readonly scarFraction: number;
  readonly ablatedFraction: number;
  readonly noReflowFraction?: number;
  readonly fiberAnisotropyRatio?: number;
  readonly meanCvCmS: number;
  readonly minBorderCvCmS: number;
  readonly erpDispersionMs: number;
  readonly totalActivationTimeMs: number;
  readonly isthmusRiskIndex: number; // 0..100 illustrative index
  readonly vulnerableWindowStartMs: number;
  readonly vulnerableWindowEndMs: number;
}

export interface EpReentryReport {
  readonly detectedMechanism:
    | 'SINUS_PROPAGATION'
    | 'SLOW_CONDUCTION_ONLY'
    | 'FOCAL_OR_TRIGGERED'
    | 'PROBABLE_REENTRY'
    | 'SUSTAINED_REENTRY';
  readonly mechanismLabel: string;
  readonly summary: string;
  readonly activeRotors: readonly EpRotorFinding[];
  readonly estimatedCycleLengthMs: number | null;
  readonly spontaneousReactivations: number;
  readonly criticalIsthmusDetected: boolean;
  readonly criticalIsthmusCenter: EpUvCoord | null;
  readonly fractionationDetected: boolean;
  readonly confidenceBand: 'LOW' | 'MODERATE' | 'HIGH';
  readonly uncertaintyNote: string;
}

export interface EpElectrogramSample {
  readonly timeMs: number;
  readonly values: Record<string, number>; // probeId -> mV
  readonly stimulusActive: boolean;
  readonly s2Marker: boolean;
}

export interface EpComparisonSnapshot {
  readonly id: string;
  readonly label: string;
  readonly capturedAtMs: number;
  readonly bioMeshActive: boolean;
  readonly ablationCount: number;
  readonly mechanismLabel: string;
  readonly totalActivationTimeMs: number;
  readonly meanCvCmS: number;
  readonly erpDispersionMs: number;
  readonly isthmusRiskIndex: number;
  readonly rotorCount: number;
  readonly estimatedCycleLengthMs: number | null;
}

export interface EpAnalysisArtifact {
  readonly schemaVersion: 'bdcmr-ep-artifact/v1';
  readonly exportedAtIso: string;
  readonly disclaimer: string;
  readonly substrate: EpSubstrateConfig;
  readonly pacingSite: EpUvCoord;
  readonly s1CycleLengthMs: number;
  readonly s2CouplingMs: number;
  readonly bioMeshActive: boolean;
  readonly ablationLesionCount: number;
  readonly metrics: EpSubstrateMetrics;
  readonly report: EpReentryReport;
  readonly baselineComparison: EpComparisonSnapshot | null;
  readonly assumptions: readonly string[];
}
