import { buildTissueGrid, computeIsochronalMap, computeSubstrateMetrics } from './epEngine';
import type { EpSubstrateConfig, EpSubstrateRegionInput, EpUvCoord } from './epTypes';

export interface DistributionSummary {
  readonly count: number;
  readonly mean: number;
  readonly std: number;
  readonly min: number;
  readonly p5: number;
  readonly p25: number;
  readonly median: number;
  readonly p75: number;
  readonly p95: number;
  readonly max: number;
}

export interface SensitivityParameterRanges {
  /** Multiplicative jitter on border-zone conduction velocity (e.g. 0.25 = ±25%). */
  readonly borderCvRelJitter: number;
  /** Additive jitter on border-zone ERP in milliseconds (e.g. 20 = ±20 ms). */
  readonly borderErpJitterMs: number;
  /** Additive jitter on helical fiber anisotropy ratio (e.g. 0.45 = ±0.45). */
  readonly anisotropyJitter: number;
  /** Multiplicative jitter on region radii to model contour boundary uncertainty (e.g. 0.12 = ±12%). */
  readonly regionRadiusRelJitter: number;
  /** Additive jitter on mid-myocardial helical fiber pitch angle in degrees. */
  readonly fiberAngleJitterDeg: number;
}

export const DEFAULT_SENSITIVITY_RANGES: SensitivityParameterRanges = {
  borderCvRelJitter: 0.25,
  borderErpJitterMs: 20,
  anisotropyJitter: 0.45,
  regionRadiusRelJitter: 0.12,
  fiberAngleJitterDeg: 10,
};

export interface EpSensitivityOptions {
  readonly trials?: number;
  readonly seed?: number;
  readonly baselineAnisotropyRatio?: number;
  readonly baselineFiberAngleDeg?: number;
  readonly pacingSite?: EpUvCoord;
  readonly ranges?: Partial<SensitivityParameterRanges>;
}

export interface ParameterSensitivityDriver {
  readonly parameter: 'borderCvScale' | 'borderErpDeltaMs' | 'anisotropyRatio' | 'radiusScale' | 'fiberAngleDeg';
  readonly label: string;
  readonly spearmanRhoTat: number;
  readonly spearmanRhoIsthmus: number;
}

export interface EpMonteCarloResult {
  readonly schemaVersion: 'bdcmr-ep-uq/v1';
  readonly substrateId: string;
  readonly seed: number;
  readonly trials: number;
  readonly ranges: SensitivityParameterRanges;
  readonly totalActivationTimeMs: DistributionSummary;
  readonly meanCvCmS: DistributionSummary;
  readonly erpDispersionMs: DistributionSummary;
  readonly slowZoneCount: DistributionSummary;
  readonly isthmusRiskIndex: DistributionSummary;
  readonly sensitivityDrivers: readonly ParameterSensitivityDriver[];
  readonly note: string;
}

export interface PairedDeltaDistribution {
  readonly pointDelta: number;
  readonly distribution: DistributionSummary;
  readonly fractionPositive: number;
  readonly fractionNegative: number;
  readonly fractionZero: number;
}

export interface EpPairedComparisonResult {
  readonly schemaVersion: 'bdcmr-ep-paired-comparison/v1';
  readonly controlSubstrateId: string;
  readonly interventionSubstrateId: string;
  readonly seed: number;
  readonly trials: number;
  readonly controlBaselineTatMs: number;
  readonly interventionBaselineTatMs: number;
  readonly controlBaselineSlowZones: number;
  readonly interventionBaselineSlowZones: number;
  readonly controlBaselineIsthmus: number;
  readonly interventionBaselineIsthmus: number;
  readonly deltaTatMs: PairedDeltaDistribution;
  readonly deltaSlowZones: PairedDeltaDistribution;
  readonly deltaIsthmusIndex: PairedDeltaDistribution;
  readonly deltaMeanCvCmS: PairedDeltaDistribution;
  readonly deltaErpDispersionMs: PairedDeltaDistribution;
  readonly pairedCohenDTat: number;
  readonly interpretation: string;
}

interface TrialDraw {
  readonly borderCvScale: number;
  readonly borderErpDeltaMs: number;
  readonly anisotropyRatio: number;
  readonly radiusScale: number;
  readonly fiberAngleDeg: number;
}

/** Deterministic, fast 32-bit PRNG (Mulberry32) shared between Node.js CLI & browser. */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function round(val: number, digits: number = 2): number {
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

export function summarizeDistribution(values: readonly number[], digits: number = 2): DistributionSummary {
  if (values.length === 0) {
    return { count: 0, mean: 0, std: 0, min: 0, p5: 0, p25: 0, median: 0, p75: 0, p95: 0, max: 0 };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((acc, v) => acc + v, 0) / n;
  const variance = n > 1
    ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1)
    : 0;
  return {
    count: n,
    mean: round(mean, digits),
    std: round(Math.sqrt(variance), digits),
    min: round(sorted[0], digits),
    p5: round(percentile(sorted, 5), digits),
    p25: round(percentile(sorted, 25), digits),
    median: round(percentile(sorted, 50), digits),
    p75: round(percentile(sorted, 75), digits),
    p95: round(percentile(sorted, 95), digits),
    max: round(sorted[n - 1], digits),
  };
}

function averageRanks(values: readonly number[]): number[] {
  const indexed = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  const ranks = new Array<number>(values.length).fill(0);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].value === indexed[i].value) {
      j += 1;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k += 1) {
      ranks[indexed[k].index] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

export function spearmanRankCorrelation(x: readonly number[], y: readonly number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 3) return 0;
  const rx = averageRanks(x.slice(0, n));
  const ry = averageRanks(y.slice(0, n));
  const meanX = rx.reduce((a, b) => a + b, 0) / n;
  const meanY = ry.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let denX = 0;
  let denY = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = rx[i] - meanX;
    const dy = ry[i] - meanY;
    num += dx * dy;
    denX += dx * dx;
    denY += dy * dy;
  }
  const denom = Math.sqrt(denX * denY);
  if (denom < 1e-12) return 0;
  return round(num / denom, 3);
}

function drawTrials(
  trials: number,
  seed: number,
  baseAnisotropy: number,
  baseFiberAngleDeg: number,
  ranges: SensitivityParameterRanges,
): TrialDraw[] {
  const rng = createSeededRng(seed);
  const draws: TrialDraw[] = [];
  for (let i = 0; i < trials; i += 1) {
    const u1 = rng() * 2 - 1;
    const u2 = rng() * 2 - 1;
    const u3 = rng() * 2 - 1;
    const u4 = rng() * 2 - 1;
    const u5 = rng() * 2 - 1;
    draws.push({
      borderCvScale: Math.max(0.4, 1 + u1 * ranges.borderCvRelJitter),
      borderErpDeltaMs: u2 * ranges.borderErpJitterMs,
      anisotropyRatio: Math.max(1.0, Math.min(4.0, baseAnisotropy + u3 * ranges.anisotropyJitter)),
      radiusScale: Math.max(0.65, Math.min(1.45, 1 + u4 * ranges.regionRadiusRelJitter)),
      fiberAngleDeg: baseFiberAngleDeg + u5 * ranges.fiberAngleJitterDeg,
    });
  }
  return draws;
}

function applyTrialDraw(substrate: EpSubstrateConfig, draw: TrialDraw): EpSubstrateConfig {
  const regions: EpSubstrateRegionInput[] = substrate.regions.map((region) => {
    const radiusU = Math.max(0.015, Math.min(0.45, region.radiusU * draw.radiusScale));
    const radiusV = Math.max(0.015, Math.min(0.45, region.radiusV * draw.radiusScale));
    if (region.tissueType !== 'BORDER_ZONE') {
      return { ...region, radiusU, radiusV };
    }
    const baseCv = region.conductionVelocityCmS ?? 20;
    const baseErp = region.refractoryPeriodMs ?? substrate.baselineErpMs + 55;
    return {
      ...region,
      radiusU,
      radiusV,
      conductionVelocityCmS: Math.max(6, Math.min(substrate.baselineCvCmS * 0.95, baseCv * draw.borderCvScale)),
      refractoryPeriodMs: Math.max(140, Math.min(420, baseErp + draw.borderErpDeltaMs)),
    };
  });

  return {
    ...substrate,
    regions,
    fiberAnisotropyRatio: draw.anisotropyRatio,
    fiberAngleDeg: draw.fiberAngleDeg,
  };
}

/**
 * Runs a deterministic seeded Monte Carlo uncertainty & sensitivity sweep over a
 * single EP substrate configuration.
 */
export function runMonteCarloSensitivity(
  substrate: EpSubstrateConfig,
  options?: EpSensitivityOptions,
): EpMonteCarloResult {
  const trials = Math.max(8, Math.min(500, Math.round(options?.trials ?? 32)));
  const seed = options?.seed ?? 20260417;
  const baseAnisotropy = options?.baselineAnisotropyRatio ?? substrate.fiberAnisotropyRatio ?? 1.8;
  const baseFiberAngleDeg = options?.baselineFiberAngleDeg ?? substrate.fiberAngleDeg ?? 28;
  const pacingSite = options?.pacingSite ?? substrate.defaultPacingSite;
  const ranges: SensitivityParameterRanges = {
    ...DEFAULT_SENSITIVITY_RANGES,
    ...options?.ranges,
  };

  const draws = drawTrials(trials, seed, baseAnisotropy, baseFiberAngleDeg, ranges);
  const tats: number[] = [];
  const meanCvs: number[] = [];
  const erpDisps: number[] = [];
  const slowCounts: number[] = [];
  const isthmusScores: number[] = [];

  for (const draw of draws) {
    const perturbed = applyTrialDraw(substrate, draw);
    const grid = buildTissueGrid(perturbed, [], false, {
      fiberAnisotropyRatio: draw.anisotropyRatio,
      fiberAngleDeg: draw.fiberAngleDeg,
    });
    const iso = computeIsochronalMap(grid, pacingSite);
    const metrics = computeSubstrateMetrics(grid, iso);
    tats.push(metrics.totalActivationTimeMs);
    meanCvs.push(metrics.meanCvCmS);
    erpDisps.push(metrics.erpDispersionMs);
    slowCounts.push(iso.slowZoneCount);
    isthmusScores.push(metrics.isthmusRiskIndex);
  }

  const rawDrivers: ParameterSensitivityDriver[] = [
    {
      parameter: 'borderCvScale',
      label: 'Border-zone CV',
      spearmanRhoTat: spearmanRankCorrelation(draws.map((d) => d.borderCvScale), tats),
      spearmanRhoIsthmus: spearmanRankCorrelation(draws.map((d) => d.borderCvScale), isthmusScores),
    },
    {
      parameter: 'borderErpDeltaMs',
      label: 'Border-zone ERP',
      spearmanRhoTat: spearmanRankCorrelation(draws.map((d) => d.borderErpDeltaMs), tats),
      spearmanRhoIsthmus: spearmanRankCorrelation(draws.map((d) => d.borderErpDeltaMs), isthmusScores),
    },
    {
      parameter: 'anisotropyRatio',
      label: 'Fiber anisotropy ratio',
      spearmanRhoTat: spearmanRankCorrelation(draws.map((d) => d.anisotropyRatio), tats),
      spearmanRhoIsthmus: spearmanRankCorrelation(draws.map((d) => d.anisotropyRatio), isthmusScores),
    },
    {
      parameter: 'radiusScale',
      label: 'Scar/contour boundary jitter',
      spearmanRhoTat: spearmanRankCorrelation(draws.map((d) => d.radiusScale), tats),
      spearmanRhoIsthmus: spearmanRankCorrelation(draws.map((d) => d.radiusScale), isthmusScores),
    },
    {
      parameter: 'fiberAngleDeg',
      label: 'Helical fiber pitch',
      spearmanRhoTat: spearmanRankCorrelation(draws.map((d) => d.fiberAngleDeg), tats),
      spearmanRhoIsthmus: spearmanRankCorrelation(draws.map((d) => d.fiberAngleDeg), isthmusScores),
    },
  ];
  const sensitivityDrivers = [...rawDrivers].sort(
    (a, b) => Math.abs(b.spearmanRhoTat) - Math.abs(a.spearmanRhoTat),
  );

  return {
    schemaVersion: 'bdcmr-ep-uq/v1',
    substrateId: substrate.id,
    seed,
    trials,
    ranges,
    totalActivationTimeMs: summarizeDistribution(tats, 1),
    meanCvCmS: summarizeDistribution(meanCvs, 1),
    erpDispersionMs: summarizeDistribution(erpDisps, 1),
    slowZoneCount: summarizeDistribution(slowCounts, 1),
    isthmusRiskIndex: summarizeDistribution(isthmusScores, 1),
    sensitivityDrivers,
    note: 'Seeded uniform-prior Monte Carlo uncertainty sweep on the 2D-manifold Eikonal model. Ranges represent exploratory modeling assumptions, not empirical patient posteriors.',
  };
}

function summarizePairedDelta(pointDelta: number, deltas: readonly number[], digits: number = 2): PairedDeltaDistribution {
  const n = deltas.length;
  let pos = 0;
  let neg = 0;
  let zero = 0;
  for (const d of deltas) {
    if (d > 1e-6) pos += 1;
    else if (d < -1e-6) neg += 1;
    else zero += 1;
  }
  return {
    pointDelta: round(pointDelta, digits),
    distribution: summarizeDistribution(deltas, digits),
    fractionPositive: n > 0 ? round(pos / n, 3) : 0,
    fractionNegative: n > 0 ? round(neg / n, 3) : 0,
    fractionZero: n > 0 ? round(zero / n, 3) : 0,
  };
}

/**
 * Compares two paired substrates (e.g., matched infarct-only control vs.
 * infarct + no-reflow insulating anchor) using Common Random Numbers so
 * every Monte Carlo trial perturbs both arms identically.
 */
export function comparePairedSubstrates(
  controlSubstrate: EpSubstrateConfig,
  interventionSubstrate: EpSubstrateConfig,
  options?: EpSensitivityOptions,
): EpPairedComparisonResult {
  const trials = Math.max(8, Math.min(500, Math.round(options?.trials ?? 32)));
  const seed = options?.seed ?? 20260417;
  const baseAnisotropy = options?.baselineAnisotropyRatio ?? interventionSubstrate.fiberAnisotropyRatio ?? 1.8;
  const baseFiberAngleDeg = options?.baselineFiberAngleDeg ?? interventionSubstrate.fiberAngleDeg ?? 28;
  const pacingSite = options?.pacingSite ?? controlSubstrate.defaultPacingSite;
  const ranges: SensitivityParameterRanges = {
    ...DEFAULT_SENSITIVITY_RANGES,
    ...options?.ranges,
  };

  // Unperturbed baseline point solve
  const baseCtrlGrid = buildTissueGrid(controlSubstrate, [], false, {
    fiberAnisotropyRatio: baseAnisotropy,
    fiberAngleDeg: baseFiberAngleDeg,
  });
  const baseCtrlIso = computeIsochronalMap(baseCtrlGrid, pacingSite);
  const baseCtrlMetrics = computeSubstrateMetrics(baseCtrlGrid, baseCtrlIso);

  const baseIntGrid = buildTissueGrid(interventionSubstrate, [], false, {
    fiberAnisotropyRatio: baseAnisotropy,
    fiberAngleDeg: baseFiberAngleDeg,
  });
  const baseIntIso = computeIsochronalMap(baseIntGrid, pacingSite);
  const baseIntMetrics = computeSubstrateMetrics(baseIntGrid, baseIntIso);

  const draws = drawTrials(trials, seed, baseAnisotropy, baseFiberAngleDeg, ranges);
  const dTat: number[] = [];
  const dSlow: number[] = [];
  const dIsthmus: number[] = [];
  const dCv: number[] = [];
  const dErp: number[] = [];

  for (const draw of draws) {
    const cSub = applyTrialDraw(controlSubstrate, draw);
    const iSub = applyTrialDraw(interventionSubstrate, draw);
    const cGrid = buildTissueGrid(cSub, [], false, {
      fiberAnisotropyRatio: draw.anisotropyRatio,
      fiberAngleDeg: draw.fiberAngleDeg,
    });
    const iGrid = buildTissueGrid(iSub, [], false, {
      fiberAnisotropyRatio: draw.anisotropyRatio,
      fiberAngleDeg: draw.fiberAngleDeg,
    });
    const cIso = computeIsochronalMap(cGrid, pacingSite);
    const iIso = computeIsochronalMap(iGrid, pacingSite);
    const cM = computeSubstrateMetrics(cGrid, cIso);
    const iM = computeSubstrateMetrics(iGrid, iIso);

    dTat.push(iM.totalActivationTimeMs - cM.totalActivationTimeMs);
    dSlow.push(iIso.slowZoneCount - cIso.slowZoneCount);
    dIsthmus.push(iM.isthmusRiskIndex - cM.isthmusRiskIndex);
    dCv.push(iM.meanCvCmS - cM.meanCvCmS);
    dErp.push(iM.erpDispersionMs - cM.erpDispersionMs);
  }

  const tatSummary = summarizeDistribution(dTat, 1);
  const pairedCohenDTat = tatSummary.std > 1e-6 ? round(tatSummary.mean / tatSummary.std, 2) : 0;

  let interpretation = 'No consistent activation-time separation between the insulating-anchor and matched-control arms under sampled parameter uncertainty.';
  if (tatSummary.p25 > 0 && tatSummary.median >= 5) {
    interpretation = `Adding the insulating anchor increased modeled TAT across the interquartile range (median ΔTAT ${tatSummary.median > 0 ? '+' : ''}${tatSummary.median} ms, IQR ${tatSummary.p25} to ${tatSummary.p75} ms).`;
  } else if (tatSummary.p75 < 0 && tatSummary.median <= -5) {
    interpretation = `Adding the insulating anchor shortened modeled TAT across the interquartile range (median ΔTAT ${tatSummary.median} ms, IQR ${tatSummary.p25} to ${tatSummary.p75} ms).`;
  } else if (Math.abs(tatSummary.median) >= 2) {
    interpretation = `Modest modeled shift (median ΔTAT ${tatSummary.median > 0 ? '+' : ''}${tatSummary.median} ms) with uncertainty band spanning ${tatSummary.p5} to ${tatSummary.p95} ms.`;
  }

  return {
    schemaVersion: 'bdcmr-ep-paired-comparison/v1',
    controlSubstrateId: controlSubstrate.id,
    interventionSubstrateId: interventionSubstrate.id,
    seed,
    trials,
    controlBaselineTatMs: baseCtrlMetrics.totalActivationTimeMs,
    interventionBaselineTatMs: baseIntMetrics.totalActivationTimeMs,
    controlBaselineSlowZones: baseCtrlIso.slowZoneCount,
    interventionBaselineSlowZones: baseIntIso.slowZoneCount,
    controlBaselineIsthmus: baseCtrlMetrics.isthmusRiskIndex,
    interventionBaselineIsthmus: baseIntMetrics.isthmusRiskIndex,
    deltaTatMs: summarizePairedDelta(
      baseIntMetrics.totalActivationTimeMs - baseCtrlMetrics.totalActivationTimeMs,
      dTat,
      1,
    ),
    deltaSlowZones: summarizePairedDelta(baseIntIso.slowZoneCount - baseCtrlIso.slowZoneCount, dSlow, 1),
    deltaIsthmusIndex: summarizePairedDelta(
      baseIntMetrics.isthmusRiskIndex - baseCtrlMetrics.isthmusRiskIndex,
      dIsthmus,
      1,
    ),
    deltaMeanCvCmS: summarizePairedDelta(baseIntMetrics.meanCvCmS - baseCtrlMetrics.meanCvCmS, dCv, 1),
    deltaErpDispersionMs: summarizePairedDelta(
      baseIntMetrics.erpDispersionMs - baseCtrlMetrics.erpDispersionMs,
      dErp,
      1,
    ),
    pairedCohenDTat,
    interpretation,
  };
}
