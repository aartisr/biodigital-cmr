/**
 * External validation harness for Stage 5 (code-to-code verification against
 * openCARP/Chaste and surface-ECG comparison against PTB-XL).
 *
 * IMPORTANT: This module intentionally contains ZERO fabricated reference outputs.
 * Researchers run the external solver or load real PTB-XL feature exports and pass
 * them into these deterministic comparison functions to compute auditable error metrics.
 */

export interface NiedererBenchmarkSpec {
  readonly schemaVersion: 'bdcmr-ep-niederer-spec/v1';
  readonly citation: 'Niederer S.A. et al., Phil. Trans. R. Soc. A (2011) 369:4331-4351';
  readonly domainMm: readonly [number, number, number];
  readonly stimulusCornerMm: readonly [number, number, number];
  readonly fiberAxis: readonly [1, 0, 0];
  readonly evaluationPointsMm: Readonly<Record<string, readonly [number, number, number]>>;
  readonly targetResolutionsMm: readonly number[];
  readonly requiredExternalStatus: 'PENDING_EXTERNAL_OPENCARP_RUN';
}

export const NIEDERER_2011_SPEC: NiedererBenchmarkSpec = {
  schemaVersion: 'bdcmr-ep-niederer-spec/v1',
  citation: 'Niederer S.A. et al., Phil. Trans. R. Soc. A (2011) 369:4331-4351',
  domainMm: [20, 7, 3],
  stimulusCornerMm: [1.5, 1.5, 1.5],
  fiberAxis: [1, 0, 0],
  evaluationPointsMm: {
    P1: [0, 0, 0],
    P2: [0, 7, 0],
    P3: [20, 0, 0],
    P4: [20, 7, 0],
    P5: [0, 0, 3],
    P6: [0, 7, 3],
    P7: [20, 0, 3],
    P8: [20, 7, 3],
    C: [10, 3.5, 1.5],
  },
  targetResolutionsMm: [0.5, 0.2, 0.1],
  requiredExternalStatus: 'PENDING_EXTERNAL_OPENCARP_RUN',
};

export interface SolverComparisonReport {
  readonly schemaVersion: 'bdcmr-ep-solver-comparison/v1';
  readonly referenceSource: string;
  readonly sampleCount: number;
  readonly maeMs: number;
  readonly rmseMs: number;
  readonly maxAbsErrorMs: number;
  readonly meanBiasMs: number; // candidate - reference
  readonly pearsonR: number;
  readonly status: 'WITHIN_5MS_TOLERANCE' | 'EXCEEDS_5MS_TOLERANCE';
}

function round(val: number, digits: number = 3): number {
  const f = 10 ** digits;
  return Math.round(val * f) / f;
}

/**
 * Compares BD-CMR modeled local activation times (ms) against an externally
 * generated reference vector (e.g., from openCARP or Chaste on identical geometry).
 */
export function compareActivationTimesAgainstReference(
  referenceSource: string,
  referenceLatMs: readonly number[],
  candidateLatMs: readonly number[],
): SolverComparisonReport {
  if (referenceLatMs.length !== candidateLatMs.length || referenceLatMs.length === 0) {
    throw new Error('Reference and candidate activation-time arrays must have equal non-zero length.');
  }
  const n = referenceLatMs.length;
  let absSum = 0;
  let sqSum = 0;
  let biasSum = 0;
  let maxAbs = 0;
  let refMean = 0;
  let candMean = 0;

  for (let i = 0; i < n; i += 1) {
    const r = referenceLatMs[i];
    const c = candidateLatMs[i];
    const err = c - r;
    absSum += Math.abs(err);
    sqSum += err * err;
    biasSum += err;
    if (Math.abs(err) > maxAbs) maxAbs = Math.abs(err);
    refMean += r;
    candMean += c;
  }
  refMean /= n;
  candMean /= n;

  let cov = 0;
  let varR = 0;
  let varC = 0;
  for (let i = 0; i < n; i += 1) {
    const dr = referenceLatMs[i] - refMean;
    const dc = candidateLatMs[i] - candMean;
    cov += dr * dc;
    varR += dr * dr;
    varC += dc * dc;
  }
  const denom = Math.sqrt(varR * varC);
  const pearsonR = denom > 1e-12 ? round(cov / denom, 4) : 0;
  const maeMs = round(absSum / n, 3);
  const rmseMs = round(Math.sqrt(sqSum / n), 3);

  return {
    schemaVersion: 'bdcmr-ep-solver-comparison/v1',
    referenceSource,
    sampleCount: n,
    maeMs,
    rmseMs,
    maxAbsErrorMs: round(maxAbs, 3),
    meanBiasMs: round(biasSum / n, 3),
    pearsonR,
    status: maeMs <= 5.0 ? 'WITHIN_5MS_TOLERANCE' : 'EXCEEDS_5MS_TOLERANCE',
  };
}

export interface EcgDistributionComparison {
  readonly schemaVersion: 'bdcmr-ep-ecg-comparison/v1';
  readonly externalDatasetName: string;
  readonly metricName: string;
  readonly modeledMedian: number;
  readonly externalMedian: number;
  readonly relativeGapPct: number;
  readonly notes: string;
}

/**
 * Compares a modeled summary statistic (e.g., pseudo-Lead II QRS width or TAT proxy)
 * against a real externally provided ECG cohort distribution (e.g., PTB-XL).
 */
export function compareModeledMetricToExternalSummary(params: {
  readonly externalDatasetName: string;
  readonly metricName: string;
  readonly modeledMedian: number;
  readonly externalMedian: number;
}): EcgDistributionComparison {
  const { externalDatasetName, metricName, modeledMedian, externalMedian } = params;
  const relativeGapPct = externalMedian !== 0
    ? round((Math.abs(modeledMedian - externalMedian) / Math.abs(externalMedian)) * 100, 2)
    : 0;
  return {
    schemaVersion: 'bdcmr-ep-ecg-comparison/v1',
    externalDatasetName,
    metricName,
    modeledMedian: round(modeledMedian, 2),
    externalMedian: round(externalMedian, 2),
    relativeGapPct,
    notes: 'Requires documented lead geometry and matched cohort inclusion criteria before interpreting alignment as validation.',
  };
}
