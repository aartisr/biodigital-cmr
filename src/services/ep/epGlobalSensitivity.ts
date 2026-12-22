import { buildTissueGrid, computeIsochronalMap, computeSubstrateMetrics } from './epEngine';
import { createSeededRng, DEFAULT_SENSITIVITY_RANGES, summarizeDistribution, type DistributionSummary, type SensitivityParameterRanges } from './epSensitivity';
import type { EpSubstrateConfig, EpSubstrateRegionInput, EpUvCoord } from './epTypes';

export interface SobolParameterIndex {
  readonly parameter: 'borderCvScale' | 'borderErpDeltaMs' | 'anisotropyRatio' | 'radiusScale';
  readonly label: string;
  readonly firstOrderSi: number;
  readonly totalOrderSTi: number;
}

export interface SobolGlobalSensitivityResult {
  readonly schemaVersion: 'bdcmr-ep-sobol-lhs/v1';
  readonly substrateId: string;
  readonly seed: number;
  readonly baseSamplesN: number;
  readonly totalModelEvaluations: number;
  readonly outputMetric: 'totalActivationTimeMs' | 'isthmusRiskIndex';
  readonly outputDistribution: DistributionSummary;
  readonly totalVariance: number;
  readonly indices: readonly SobolParameterIndex[];
  readonly note: string;
}

const SOBOL_PARAMS = [
  { key: 'borderCvScale', label: 'Border-zone CV (±25%)' },
  { key: 'borderErpDeltaMs', label: 'Border-zone ERP (±20 ms)' },
  { key: 'anisotropyRatio', label: 'Fiber anisotropy ratio' },
  { key: 'radiusScale', label: 'Contour radius jitter (±12%)' },
] as const;

/**
 * Generates a stratified Latin Hypercube sample matrix (`n × dims`) in `[0, 1]^d`.
 * Guarantees every marginal dimension is sampled uniformly across `n` equal strata.
 */
export function generateLatinHypercube(n: number, dims: number, seed: number): number[][] {
  const rng = createSeededRng(seed);
  const matrix: number[][] = Array.from({ length: n }, () => new Array<number>(dims).fill(0));
  for (let d = 0; d < dims; d += 1) {
    const perm = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = perm[i];
      perm[i] = perm[j];
      perm[j] = tmp;
    }
    for (let i = 0; i < n; i += 1) {
      matrix[i][d] = (perm[i] + rng()) / n;
    }
  }
  return matrix;
}

function evalModelFromUnitPoint(
  substrate: EpSubstrateConfig,
  u: readonly number[],
  baseAnisotropy: number,
  pacingSite: EpUvCoord,
  ranges: SensitivityParameterRanges,
  outputMetric: 'totalActivationTimeMs' | 'isthmusRiskIndex',
): number {
  const borderCvScale = Math.max(0.4, 1 + (u[0] * 2 - 1) * ranges.borderCvRelJitter);
  const borderErpDeltaMs = (u[1] * 2 - 1) * ranges.borderErpJitterMs;
  const anisotropyRatio = Math.max(1.0, Math.min(4.0, baseAnisotropy + (u[2] * 2 - 1) * ranges.anisotropyJitter));
  const radiusScale = Math.max(0.65, Math.min(1.45, 1 + (u[3] * 2 - 1) * ranges.regionRadiusRelJitter));

  const regions: EpSubstrateRegionInput[] = substrate.regions.map((region) => {
    const radiusU = Math.max(0.015, Math.min(0.45, region.radiusU * radiusScale));
    const radiusV = Math.max(0.015, Math.min(0.45, region.radiusV * radiusScale));
    if (region.tissueType !== 'BORDER_ZONE') return { ...region, radiusU, radiusV };
    const baseCv = region.conductionVelocityCmS ?? 20;
    const baseErp = region.refractoryPeriodMs ?? substrate.baselineErpMs + 55;
    return {
      ...region,
      radiusU,
      radiusV,
      conductionVelocityCmS: Math.max(6, Math.min(substrate.baselineCvCmS * 0.95, baseCv * borderCvScale)),
      refractoryPeriodMs: Math.max(140, Math.min(420, baseErp + borderErpDeltaMs)),
    };
  });

  const grid = buildTissueGrid({ ...substrate, regions, fiberAnisotropyRatio: anisotropyRatio }, [], false, {
    fiberAnisotropyRatio: anisotropyRatio,
  });
  const iso = computeIsochronalMap(grid, pacingSite);
  const metrics = computeSubstrateMetrics(grid, iso);
  return outputMetric === 'isthmusRiskIndex' ? metrics.isthmusRiskIndex : metrics.totalActivationTimeMs;
}

/**
 * Computes Saltelli / Jansen variance-based Sobol first-order (`S_i`) and
 * total-order (`S_Ti`) global sensitivity indices using stratified Latin Hypercube
 * matrices `A` and `B`. Total evaluations = `N * (k + 2)`.
 */
export function runSobolGlobalSensitivity(
  substrate: EpSubstrateConfig,
  options?: {
    readonly baseSamplesN?: number;
    readonly seed?: number;
    readonly baselineAnisotropyRatio?: number;
    readonly pacingSite?: EpUvCoord;
    readonly outputMetric?: 'totalActivationTimeMs' | 'isthmusRiskIndex';
    readonly ranges?: Partial<SensitivityParameterRanges>;
  },
): SobolGlobalSensitivityResult {
  const n = Math.max(8, Math.min(128, Math.round(options?.baseSamplesN ?? 24)));
  const seed = options?.seed ?? 20260417;
  const baseAnisotropy = options?.baselineAnisotropyRatio ?? substrate.fiberAnisotropyRatio ?? 2.0;
  const pacingSite = options?.pacingSite ?? substrate.defaultPacingSite;
  const outputMetric = options?.outputMetric ?? 'totalActivationTimeMs';
  const ranges: SensitivityParameterRanges = { ...DEFAULT_SENSITIVITY_RANGES, ...options?.ranges };
  const dims = SOBOL_PARAMS.length;

  const matA = generateLatinHypercube(n, dims, seed);
  const matB = generateLatinHypercube(n, dims, seed + 7919);

  const yA = new Float64Array(n);
  const yB = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    yA[i] = evalModelFromUnitPoint(substrate, matA[i], baseAnisotropy, pacingSite, ranges, outputMetric);
    yB[i] = evalModelFromUnitPoint(substrate, matB[i], baseAnisotropy, pacingSite, ranges, outputMetric);
  }

  const combined = [...yA, ...yB];
  const mean = combined.reduce((a, b) => a + b, 0) / combined.length;
  const totalVariance = combined.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, combined.length - 1);

  const indices: SobolParameterIndex[] = [];
  for (let d = 0; d < dims; d += 1) {
    let sumFirst = 0;
    let sumTotal = 0;
    for (let i = 0; i < n; i += 1) {
      const ab = matA[i].slice();
      ab[d] = matB[i][d];
      const yAB = evalModelFromUnitPoint(substrate, ab, baseAnisotropy, pacingSite, ranges, outputMetric);
      // Centered Saltelli (2010) first-order estimator: (1/N) * Σ (yB - mean) * (yAB - yA)
      sumFirst += (yB[i] - mean) * (yAB - yA[i]);
      // Jansen (1999) total-order estimator: (1/(2N)) * Σ (yA - yAB)^2
      sumTotal += (yA[i] - yAB) ** 2;
    }

    const firstOrderSi = totalVariance > 1e-9
      ? Math.max(0, Math.min(1, Number((sumFirst / n / totalVariance).toFixed(3))))
      : 0;
    const totalOrderSTi = totalVariance > 1e-9
      ? Math.max(0, Math.min(1, Number((sumTotal / (2 * n) / totalVariance).toFixed(3))))
      : 0;

    indices.push({
      parameter: SOBOL_PARAMS[d].key,
      label: SOBOL_PARAMS[d].label,
      firstOrderSi,
      totalOrderSTi,
    });
  }

  indices.sort((a, b) => b.totalOrderSTi - a.totalOrderSTi);

  return {
    schemaVersion: 'bdcmr-ep-sobol-lhs/v1',
    substrateId: substrate.id,
    seed,
    baseSamplesN: n,
    totalModelEvaluations: n * (dims + 2),
    outputMetric,
    outputDistribution: summarizeDistribution(combined, 1),
    totalVariance: Number(totalVariance.toFixed(2)),
    indices,
    note: 'Stratified Latin Hypercube + Saltelli/Jansen Sobol indices (clipped to [0, 1] for finite-sample readability). Quantifies global variance share under stated synthetic priors.',
  };
}
