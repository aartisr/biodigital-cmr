import type {
  EpAnalysisArtifact,
  EpComparisonSnapshot,
  EpElectrogramSample,
  EpIsochronalMap,
  EpProbeConfig,
  EpReentryReport,
  EpRotorFinding,
  EpSubstrateConfig,
  EpSubstrateMetrics,
  EpTissueGrid,
  EpTissueType,
  EpUvCoord,
} from './epTypes';

/** Wrapped circumferential distance on u in [0, 1). */
export function wrappedDeltaU(a: number, b: number): number {
  const diff = Math.abs(a - b) % 1;
  return diff > 0.5 ? 1 - diff : diff;
}

export function uvToGridIndex(uv: EpUvCoord, cols: number, rows: number): number {
  const c = ((Math.round(uv.u * cols) % cols) + cols) % cols;
  const r = Math.max(0, Math.min(rows - 1, Math.round(uv.v * (rows - 1))));
  return r * cols + c;
}

export function gridIndexToUv(index: number, cols: number, rows: number): EpUvCoord {
  const r = Math.floor(index / cols);
  const c = index % cols;
  return {
    u: c / cols,
    v: rows > 1 ? r / (rows - 1) : 0,
  };
}

/** Deterministic physical edge length (in cm) between two adjacent manifold cells. */
const CELL_DX_CM = 0.42; // circumferential spacing (~16.8 cm circumference / 40)
const CELL_DY_CM = 0.36; // longitudinal spacing (~9.0 cm base-to-apex / 25)
const CELL_DIAG_CM = Math.hypot(CELL_DX_CM, CELL_DY_CM);

interface NeighborEdge {
  readonly index: number;
  readonly dr: number;
  readonly dc: number;
  readonly distCm: number;
}

export function getNeighbors(index: number, cols: number, rows: number): NeighborEdge[] {
  const r = Math.floor(index / cols);
  const c = index % cols;
  const out: NeighborEdge[] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    const nr = r + dr;
    if (nr < 0 || nr >= rows) continue;
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nc = (c + dc + cols) % cols;
      const distCm = dr === 0 ? CELL_DX_CM : dc === 0 ? CELL_DY_CM : CELL_DIAG_CM;
      out.push({ index: nr * cols + nc, dr, dc, distCm });
    }
  }
  return out;
}

/**
 * Symmetric directional conduction velocity between adjacent cells on the LV manifold.
 * Keeps `anisotropyRatio = 1.0` bit-identical to isotropic harmonic-mean CV.
 * For `r > 1.0`, applies a geometric-mean-preserving helical fiber tensor (`√r` along
 * the fiber direction, `1/√r` transverse) evaluated at the edge midpoint latitude so
 * `cv(u→v) === cv(v→u)`.
 */
export function computeAnisotropicEdgeCv(
  cvU: number,
  cvV: number,
  uIndex: number,
  edge: NeighborEdge,
  cols: number,
  rows: number,
  anisotropyRatio: number,
  fiberAngleDeg: number,
): number {
  const baseCv = (2 * cvU * cvV) / (cvU + cvV);
  const r = Math.max(1, Math.min(4, anisotropyRatio));
  if (r <= 1.001) return baseCv;

  const ru = Math.floor(uIndex / cols);
  const rv = Math.floor(edge.index / cols);
  const vMid = rows > 1 ? ((ru + rv) * 0.5) / (rows - 1) : 0.5;
  // Gentle base-to-apex helical pitch variation (symmetric in edge endpoints)
  const thetaRad = ((fiberAngleDeg + (vMid - 0.5) * 16) * Math.PI) / 180;
  const fx = Math.cos(thetaRad);
  const fy = Math.sin(thetaRad);
  const ex = (edge.dc * CELL_DX_CM) / edge.distCm;
  const ey = (edge.dr * CELL_DY_CM) / edge.distCm;
  const cosAlign = ex * fx + ey * fy;
  const c2 = cosAlign * cosAlign;
  const scale = Math.sqrt(r * c2 + (1 / r) * (1 - c2));
  return baseCv * scale;
}

export interface BuildTissueGridOptions {
  readonly fiberAnisotropyRatio?: number;
  readonly fiberAngleDeg?: number;
}

/**
 * Materializes a generic EpSubstrateConfig into fast typed arrays with optional
 * virtual ablation lesions, Bio-Mesh conduction bridging, and helical fiber anisotropy.
 */
export function buildTissueGrid(
  config: EpSubstrateConfig,
  ablatedIndices: Iterable<number> = [],
  bioMeshActive: boolean = false,
  options?: BuildTissueGridOptions,
): EpTissueGrid {
  const { cols, rows } = config;
  const cellCount = cols * rows;
  const tissue: EpTissueType[] = new Array(cellCount).fill('HEALTHY');
  const cvCmS = new Float32Array(cellCount).fill(config.baselineCvCmS);
  const voltageMv = new Float32Array(cellCount).fill(3.2);
  const erpMs = new Float32Array(cellCount).fill(config.baselineErpMs);
  const apd90Ms = new Float32Array(cellCount).fill(config.baselineApd90Ms);
  const noReflowMask = new Uint8Array(cellCount);
  const fiberAnisotropyRatio = Math.max(
    1,
    Math.min(4, options?.fiberAnisotropyRatio ?? config.fiberAnisotropyRatio ?? 1.0),
  );
  const fiberAngleDeg = options?.fiberAngleDeg ?? config.fiberAngleDeg ?? 28;

  // Subtle deterministic spatial texture so healthy myocardium looks organic, not flat
  for (let i = 0; i < cellCount; i += 1) {
    const uv = gridIndexToUv(i, cols, rows);
    const wave = Math.sin(uv.u * Math.PI * 6) * Math.cos(uv.v * Math.PI * 4);
    voltageMv[i] = 3.15 + wave * 0.35;
    cvCmS[i] = config.baselineCvCmS + wave * 2.5;
  }

  // Paint border zones first, then scar cores/ablated regions so cores take priority
  const priorityOrder: Record<EpTissueType, number> = {
    HEALTHY: 0,
    BORDER_ZONE: 1,
    SCAR_CORE: 2,
    ABLATED: 3,
  };

  const sortedRegions = [...config.regions].sort(
    (a, b) => priorityOrder[a.tissueType] - priorityOrder[b.tissueType],
  );

  for (const region of sortedRegions) {
    for (let i = 0; i < cellCount; i += 1) {
      const uv = gridIndexToUv(i, cols, rows);
      const du = wrappedDeltaU(uv.u, region.center.u) / Math.max(0.005, region.radiusU);
      const dv = (uv.v - region.center.v) / Math.max(0.005, region.radiusV);
      if (du * du + dv * dv <= 1.0) {
        if (priorityOrder[region.tissueType] >= priorityOrder[tissue[i]]) {
          tissue[i] = region.tissueType;
          if (region.tissueType === 'BORDER_ZONE') {
            const baseCv = region.conductionVelocityCmS ?? 20;
            const baseErp = region.refractoryPeriodMs ?? config.baselineErpMs + 55;
            cvCmS[i] = bioMeshActive ? Math.min(config.baselineCvCmS * 0.88, baseCv * 2.15 + 14) : baseCv;
            voltageMv[i] = bioMeshActive
              ? Math.min(2.4, (region.voltageMv ?? 0.9) + 0.65)
              : (region.voltageMv ?? 0.9);
            erpMs[i] = bioMeshActive
              ? config.baselineErpMs + (baseErp - config.baselineErpMs) * 0.25
              : baseErp;
            apd90Ms[i] = erpMs[i] + 35;
          } else if (region.tissueType === 'SCAR_CORE' || region.tissueType === 'ABLATED') {
            cvCmS[i] = 0;
            voltageMv[i] = region.voltageMv ?? 0.2;
            erpMs[i] = 9999;
            apd90Ms[i] = 0;
            if (region.isNoReflow) {
              noReflowMask[i] = 1;
            }
          }
        }
      }
    }
  }

  const ablatedSet = new Set<number>();
  for (const idx of ablatedIndices) {
    if (idx >= 0 && idx < cellCount) {
      ablatedSet.add(idx);
      tissue[idx] = 'ABLATED';
      cvCmS[idx] = 0;
      voltageMv[idx] = 0.14;
      erpMs[idx] = 9999;
      apd90Ms[idx] = 0;
      noReflowMask[idx] = 0;
    }
  }

  return {
    config,
    cols,
    rows,
    cellCount,
    tissue,
    cvCmS,
    voltageMv,
    erpMs,
    apd90Ms,
    noReflowMask,
    ablatedIndices: ablatedSet,
    bioMeshActive,
    fiberAnisotropyRatio,
    fiberAngleDeg,
  };
}

/** Adds a circular virtual ablation lesion around a UV coordinate and returns the updated set. */
export function addAblationLesion(
  current: ReadonlySet<number>,
  center: EpUvCoord,
  cols: number,
  rows: number,
  radiusU: number = 0.045,
  radiusV: number = 0.06,
): Set<number> {
  const next = new Set(current);
  const total = cols * rows;
  for (let i = 0; i < total; i += 1) {
    const uv = gridIndexToUv(i, cols, rows);
    const du = wrappedDeltaU(uv.u, center.u) / radiusU;
    const dv = (uv.v - center.v) / radiusV;
    if (du * du + dv * dv <= 1.0) next.add(i);
  }
  return next;
}

/**
 * Weighted Dijkstra Eikonal solver for Local Activation Time (LAT).
 * Guaranteed deterministic across browser & Node.js tests.
 */
export function computeIsochronalMap(grid: EpTissueGrid, pacingSite: EpUvCoord): EpIsochronalMap {
  const { cols, rows, cellCount, cvCmS, tissue } = grid;
  let pacingIndex = uvToGridIndex(pacingSite, cols, rows);

  // If pacing lands directly inside scar/ablated tissue, snap to the nearest conductive cell
  if (cvCmS[pacingIndex] <= 0) {
    let bestIdx = pacingIndex;
    let bestDist = Number.POSITIVE_INFINITY;
    const targetUv = gridIndexToUv(pacingIndex, cols, rows);
    for (let i = 0; i < cellCount; i += 1) {
      if (cvCmS[i] <= 0) continue;
      const uv = gridIndexToUv(i, cols, rows);
      const d = Math.hypot(wrappedDeltaU(uv.u, targetUv.u), uv.v - targetUv.v);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    pacingIndex = bestIdx;
  }

  const latMs = new Float32Array(cellCount).fill(-1);
  const visited = new Uint8Array(cellCount);
  latMs[pacingIndex] = 0;

  // Binary min-heap encoded as parallel arrays for fast zero-allocation-heavy solve
  const heapIdx: number[] = [pacingIndex];
  const heapVal: number[] = [0];

  const push = (idx: number, val: number) => {
    let p = heapIdx.length;
    heapIdx.push(idx);
    heapVal.push(val);
    while (p > 0) {
      const parent = (p - 1) >> 1;
      if (heapVal[parent] <= val) break;
      heapIdx[p] = heapIdx[parent];
      heapVal[p] = heapVal[parent];
      p = parent;
    }
    heapIdx[p] = idx;
    heapVal[p] = val;
  };

  const pop = (): number => {
    const top = heapIdx[0];
    const lastI = heapIdx.pop()!;
    const lastV = heapVal.pop()!;
    if (heapIdx.length > 0) {
      let p = 0;
      const len = heapIdx.length;
      while (true) {
        const l = p * 2 + 1;
        const r = l + 1;
        let smallest = p;
        let smallestV = lastV;
        if (l < len && heapVal[l] < smallestV) {
          smallest = l;
          smallestV = heapVal[l];
        }
        if (r < len && heapVal[r] < smallestV) {
          smallest = r;
          smallestV = heapVal[r];
        }
        if (smallest === p) break;
        heapIdx[p] = heapIdx[smallest];
        heapVal[p] = heapVal[smallest];
        p = smallest;
      }
      heapIdx[p] = lastI;
      heapVal[p] = lastV;
    }
    return top;
  };

  while (heapIdx.length > 0) {
    const u = pop();
    if (visited[u]) continue;
    visited[u] = 1;
    const tU = latMs[u];
    const cvU = cvCmS[u];
    if (cvU <= 0) continue;

    for (const edge of getNeighbors(u, cols, rows)) {
      const v = edge.index;
      if (visited[v] || cvCmS[v] <= 0) continue;
      // Harmonic mean CV weighted by optional symmetric helical fiber anisotropy
      const cvEdge = computeAnisotropicEdgeCv(
        cvU,
        cvCmS[v],
        u,
        edge,
        cols,
        rows,
        grid.fiberAnisotropyRatio,
        grid.fiberAngleDeg,
      );
      const delayMs = (edge.distCm / cvEdge) * 1000;
      const nextLat = tU + delayMs;
      if (latMs[v] < 0 || nextLat < latMs[v]) {
        latMs[v] = nextLat;
        push(v, nextLat);
      }
    }
  }

  let maxLatMs = 0;
  let latestIndex = pacingIndex;
  let conductiveCount = 0;
  let reachedCount = 0;
  const slowZoneIndices: number[] = [];
  const conductionGradient = new Float32Array(cellCount);

  for (let i = 0; i < cellCount; i += 1) {
    if (tissue[i] === 'SCAR_CORE' || tissue[i] === 'ABLATED') continue;
    conductiveCount += 1;
    if (latMs[i] < 0) continue;
    reachedCount += 1;
    if (latMs[i] > maxLatMs) {
      maxLatMs = latMs[i];
      latestIndex = i;
    }
    let maxDiff = 0;
    for (const edge of getNeighbors(i, cols, rows)) {
      if (latMs[edge.index] >= 0) {
        maxDiff = Math.max(maxDiff, Math.abs(latMs[i] - latMs[edge.index]) / edge.distCm);
      }
    }
    conductionGradient[i] = maxDiff;
    if (cvCmS[i] < 32 || maxDiff > 32) {
      slowZoneIndices.push(i);
    }
  }

  return {
    pacingIndex,
    latMs,
    maxLatMs: Number(maxLatMs.toFixed(1)),
    totalActivationTimeMs: Number(maxLatMs.toFixed(1)),
    activationRatio: conductiveCount > 0 ? reachedCount / conductiveCount : 0,
    blockedCellCount: conductiveCount - reachedCount,
    slowZoneCount: slowZoneIndices.length,
    slowZoneIndices,
    conductionGradient,
    earliestSite: gridIndexToUv(pacingIndex, cols, rows),
    latestSite: gridIndexToUv(latestIndex, cols, rows),
  };
}

/**
 * Computes substrate-level EP metrics and an illustrative critical-isthmus
 * vulnerability index with explicit transparent formula inputs.
 */
export function computeSubstrateMetrics(
  grid: EpTissueGrid,
  isochronal: EpIsochronalMap,
): EpSubstrateMetrics {
  const { cellCount, tissue, cvCmS, erpMs } = grid;
  let healthy = 0;
  let border = 0;
  let scar = 0;
  let ablated = 0;
  let noReflowCount = 0;
  let cvSum = 0;
  let cvCount = 0;
  let minBorderCv = Number.POSITIVE_INFINITY;
  let minErp = Number.POSITIVE_INFINITY;
  let maxErp = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < cellCount; i += 1) {
    const t = tissue[i];
    if (grid.noReflowMask[i]) noReflowCount += 1;
    if (t === 'HEALTHY') healthy += 1;
    else if (t === 'BORDER_ZONE') {
      border += 1;
      if (cvCmS[i] < minBorderCv) minBorderCv = cvCmS[i];
    } else if (t === 'SCAR_CORE') scar += 1;
    else if (t === 'ABLATED') ablated += 1;

    if (cvCmS[i] > 0) {
      cvSum += cvCmS[i];
      cvCount += 1;
      if (erpMs[i] < minErp) minErp = erpMs[i];
      if (erpMs[i] > maxErp) maxErp = erpMs[i];
    }
  }

  const erpDispersionMs = Number.isFinite(minErp) && Number.isFinite(maxErp) ? Math.max(0, maxErp - minErp) : 0;
  const meanCvCmS = cvCount > 0 ? cvSum / cvCount : 0;
  const slowFraction = cellCount > 0 ? isochronal.slowZoneCount / cellCount : 0;
  const borderFraction = cellCount > 0 ? border / cellCount : 0;
  const hasScarBarrier = scar > 0 || ablated > 0;

  // Transparent composite index (0..100, NOT a validated clinical risk score):
  // Rewards heterogeneity (border slowing + ERP dispersion + detour TAT) and drops when Bio-Mesh bridges or lesions block the slow channel.
  const delayTerm = Math.min(1, Math.max(0, (isochronal.totalActivationTimeMs - 170) / 360));
  const dispersionTerm = Math.min(1, erpDispersionMs / 110);
  const slowTerm = Math.min(1, slowFraction / 0.16);
  const rawScore = (delayTerm * 0.34 + dispersionTerm * 0.36 + slowTerm * 0.30) * (borderFraction > 0.01 ? 1 : 0.15) * (hasScarBarrier ? 1.0 : 0.85);
  const isthmusRiskIndex = Math.round(Math.max(0, Math.min(100, rawScore * 100)));

  const vulnStart = Number.isFinite(minErp) ? Math.round(minErp + 5) : 220;
  const vulnEnd = Number.isFinite(maxErp) ? Math.round(Math.max(vulnStart + 10, maxErp + 25)) : 260;

  return {
    healthyFraction: healthy / cellCount,
    borderZoneFraction: border / cellCount,
    scarFraction: scar / cellCount,
    ablatedFraction: ablated / cellCount,
    noReflowFraction: noReflowCount / cellCount,
    fiberAnisotropyRatio: grid.fiberAnisotropyRatio,
    meanCvCmS: Number(meanCvCmS.toFixed(1)),
    minBorderCvCmS: Number((Number.isFinite(minBorderCv) ? minBorderCv : meanCvCmS).toFixed(1)),
    erpDispersionMs: Number(erpDispersionMs.toFixed(0)),
    totalActivationTimeMs: isochronal.totalActivationTimeMs,
    isthmusRiskIndex,
    vulnerableWindowStartMs: vulnStart,
    vulnerableWindowEndMs: vulnEnd,
  };
}

function wrapAngleDiff(diff: number): number {
  let d = diff;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Interactive real-time excitable-media wave simulator projected onto the
 * sculpted ventricular manifold. Tracks membrane voltage, ERP, conduction delays,
 * phase singularities (rotors), spontaneous re-activations, and virtual IEGMs.
 */
export class EpWaveSimulator {
  public grid: EpTissueGrid;
  public simTimeMs: number = 0;
  public membraneMv: Float32Array;
  public prevMembraneMv: Float32Array;
  public excitationNorm: Float32Array; // 0..1 normalized wave glow for 3D shader/vertex colors
  public phaseRad: Float32Array;
  public refractTimerMs: Float32Array;
  public apdTimerMs: Float32Array;
  public activationCount: Int32Array;
  public lastActivationMs: Float32Array;
  public spontaneousReactivations: number = 0;
  public recentCycleLengthsMs: number[] = [];

  private pendingDelayMs: Float32Array;
  private lastStimulusMs: number = -9999;
  private lastS2Ms: number = -9999;
  private s1NextMs: number = 0;
  private pacingIndex: number = 0;

  constructor(grid: EpTissueGrid, pacingSite: EpUvCoord) {
    this.grid = grid;
    const n = grid.cellCount;
    this.membraneMv = new Float32Array(n).fill(-85);
    this.prevMembraneMv = new Float32Array(n).fill(-85);
    this.excitationNorm = new Float32Array(n);
    this.phaseRad = new Float32Array(n);
    this.refractTimerMs = new Float32Array(n);
    this.apdTimerMs = new Float32Array(n);
    this.activationCount = new Int32Array(n);
    this.lastActivationMs = new Float32Array(n).fill(-9999);
    this.pendingDelayMs = new Float32Array(n).fill(-1);
    this.setPacingSite(pacingSite);
  }

  public setPacingSite(site: EpUvCoord): void {
    const idx = uvToGridIndex(site, this.grid.cols, this.grid.rows);
    if (this.grid.cvCmS[idx] > 0) {
      this.pacingIndex = idx;
      return;
    }
    // Snap to nearest conductive node
    let best = idx;
    let bestD = Number.POSITIVE_INFINITY;
    const target = gridIndexToUv(idx, this.grid.cols, this.grid.rows);
    for (let i = 0; i < this.grid.cellCount; i += 1) {
      if (this.grid.cvCmS[i] <= 0) continue;
      const uv = gridIndexToUv(i, this.grid.cols, this.grid.rows);
      const d = Math.hypot(wrappedDeltaU(uv.u, target.u), uv.v - target.v);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    this.pacingIndex = best;
  }

  public updateGrid(nextGrid: EpTissueGrid, pacingSite: EpUvCoord, preserveState: boolean = true): void {
    const sameSize = nextGrid.cellCount === this.grid.cellCount;
    this.grid = nextGrid;
    this.setPacingSite(pacingSite);
    if (!preserveState || !sameSize) {
      this.reset(pacingSite);
      return;
    }
    // Immediately silence newly ablated cells
    for (let i = 0; i < nextGrid.cellCount; i += 1) {
      if (nextGrid.cvCmS[i] <= 0) {
        this.membraneMv[i] = -85;
        this.excitationNorm[i] = 0;
        this.pendingDelayMs[i] = -1;
        this.apdTimerMs[i] = 0;
      }
    }
  }

  public reset(pacingSite: EpUvCoord): void {
    this.simTimeMs = 0;
    this.membraneMv.fill(-85);
    this.prevMembraneMv.fill(-85);
    this.excitationNorm.fill(0);
    this.phaseRad.fill(0);
    this.refractTimerMs.fill(0);
    this.apdTimerMs.fill(0);
    this.activationCount.fill(0);
    this.lastActivationMs.fill(-9999);
    this.pendingDelayMs.fill(-1);
    this.spontaneousReactivations = 0;
    this.recentCycleLengthsMs = [];
    this.lastStimulusMs = -9999;
    this.lastS2Ms = -9999;
    this.s1NextMs = 20;
    this.setPacingSite(pacingSite);
  }

  /** Fires a circular stimulus pulse (S1 or premature S2). */
  public fireStimulus(siteIndex: number, radiusCells: number = 2, isS2: boolean = false): void {
    const { cols, rows, cvCmS, cellCount } = this.grid;
    const center = gridIndexToUv(siteIndex, cols, rows);
    const rU = radiusCells / cols;
    const rV = radiusCells / Math.max(1, rows - 1);
    for (let i = 0; i < cellCount; i += 1) {
      if (cvCmS[i] <= 0) continue;
      const uv = gridIndexToUv(i, cols, rows);
      const du = wrappedDeltaU(uv.u, center.u) / rU;
      const dv = (uv.v - center.v) / rV;
      if (du * du + dv * dv <= 1.25 && this.refractTimerMs[i] <= 0) {
        this.activateCell(i, false);
      }
    }
    this.lastStimulusMs = this.simTimeMs;
    if (isS2) {
      this.lastS2Ms = this.simTimeMs;
      // Push next S1 slightly out so any induced re-entry circuit can breathe visibly
      this.s1NextMs = this.simTimeMs + Math.max(950, this.grid.config.s1CycleLengthMs * 1.6);
    }
  }

  /**
   * Triggers a classic premature S2 extrasystole coupled to the last activation
   * to test unidirectional block & re-entry inducibility.
   */
  public triggerS2Extrasystole(siteUv?: EpUvCoord): void {
    const idx = siteUv ? uvToGridIndex(siteUv, this.grid.cols, this.grid.rows) : this.pacingIndex;
    this.fireStimulus(idx, 2, true);
  }

  private activateCell(index: number, countSpontaneous: boolean): void {
    const { cvCmS, erpMs, apd90Ms, cols, rows } = this.grid;
    if (cvCmS[index] <= 0) return;

    const prevLat = this.lastActivationMs[index];
    if (prevLat > 0) {
      const cl = this.simTimeMs - prevLat;
      if (cl >= 140 && cl <= 520) {
        this.recentCycleLengthsMs.push(cl);
        if (this.recentCycleLengthsMs.length > 48) this.recentCycleLengthsMs.shift();
        if (countSpontaneous && this.simTimeMs - this.lastStimulusMs > 280) {
          this.spontaneousReactivations += 1;
        }
      }
    }

    this.lastActivationMs[index] = this.simTimeMs;
    this.activationCount[index] += 1;
    this.apdTimerMs[index] = apd90Ms[index];
    this.refractTimerMs[index] = erpMs[index];
    this.pendingDelayMs[index] = -1;

    // Schedule neighbors based on edge length / harmonic mean conduction velocity
    const cvU = cvCmS[index];
    for (const edge of getNeighbors(index, cols, rows)) {
      const v = edge.index;
      if (cvCmS[v] <= 0 || this.refractTimerMs[v] > 0) continue;
      const cvEdge = computeAnisotropicEdgeCv(
        cvU,
        cvCmS[v],
        index,
        edge,
        cols,
        rows,
        this.grid.fiberAnisotropyRatio,
        this.grid.fiberAngleDeg,
      );
      const delay = (edge.distCm / cvEdge) * 1000;
      if (this.pendingDelayMs[v] < 0 || delay < this.pendingDelayMs[v]) {
        this.pendingDelayMs[v] = delay;
      }
    }
  }

  /**
   * Advances simulation by `dtMs` (clamped for numerical stability).
   */
  public step(dtMs: number, autoS1: boolean, s1CycleLengthMs: number): void {
    const stepSize = 8; // 8 ms sub-steps keep wave propagation sharp and stable
    let remaining = Math.min(48, Math.max(0, dtMs));
    while (remaining > 0) {
      const h = Math.min(stepSize, remaining);
      remaining -= h;
      this.simTimeMs += h;

      if (autoS1 && this.simTimeMs >= this.s1NextMs) {
        this.fireStimulus(this.pacingIndex, 2, false);
        this.s1NextMs = this.simTimeMs + Math.max(320, s1CycleLengthMs);
      }

      const { cellCount, cvCmS, apd90Ms } = this.grid;
      const toActivate: number[] = [];

      for (let i = 0; i < cellCount; i += 1) {
        this.prevMembraneMv[i] = this.membraneMv[i];
        if (cvCmS[i] <= 0) {
          this.membraneMv[i] = -85;
          this.excitationNorm[i] = 0;
          continue;
        }
        if (this.refractTimerMs[i] > 0) {
          this.refractTimerMs[i] = Math.max(0, this.refractTimerMs[i] - h);
        }
        if (this.pendingDelayMs[i] >= 0) {
          this.pendingDelayMs[i] -= h;
          if (this.pendingDelayMs[i] <= 0) {
            this.pendingDelayMs[i] = -1;
            if (this.refractTimerMs[i] <= 0) toActivate.push(i);
          }
        }
        if (this.apdTimerMs[i] > 0) {
          this.apdTimerMs[i] = Math.max(0, this.apdTimerMs[i] - h);
          const apd = Math.max(80, apd90Ms[i]);
          const prog = 1 - this.apdTimerMs[i] / apd; // 0 = peak upstroke, 1 = recovered
          let norm = 0;
          if (prog < 0.08) {
            norm = prog / 0.08;
          } else {
            // Sharp peak + physiological plateau + smooth phase-3 repolarization
            norm = Math.pow(Math.max(0, 1 - (prog - 0.08) / 0.92), 1.45);
          }
          const isBorder = this.grid.tissue[i] === 'BORDER_ZONE';
          const restMv = isBorder ? -72 : -85;
          const peakMv = isBorder ? 12 : 26;
          this.excitationNorm[i] = norm;
          this.membraneMv[i] = restMv + (peakMv - restMv) * norm;
        } else {
          const isBorder = this.grid.tissue[i] === 'BORDER_ZONE';
          this.membraneMv[i] = isBorder ? -72 : -85;
          this.excitationNorm[i] = 0;
        }
        // Compute instantaneous phase angle in [-pi, pi) for rotor/singularity detection
        const vNorm = (this.membraneMv[i] + 35) / 55;
        const dvNorm = (this.membraneMv[i] - this.prevMembraneMv[i]) / Math.max(1, h) * 0.45;
        this.phaseRad[i] = Math.atan2(dvNorm, vNorm);
      }

      for (let k = 0; k < toActivate.length; k += 1) {
        this.activateCell(toActivate[k], true);
      }
    }
  }

  /** Computes virtual electrograms directly from the live myocardial cell potentials. */
  public sampleElectrograms(probes: readonly EpProbeConfig[]): EpElectrogramSample {
    const { cols, rows, cvCmS, voltageMv } = this.grid;
    const values: Record<string, number> = {};

    for (const probe of probes) {
      if (probe.role === 'ECG') {
        // Pseudo-Lead II dipole difference across base vs apex + active front
        let baseAvg = 0;
        let apexAvg = 0;
        let midSum = 0;
        for (let c = 0; c < cols; c += 1) {
          baseAvg += this.membraneMv[2 * cols + c];
          apexAvg += this.membraneMv[(rows - 3) * cols + c];
          midSum += (this.membraneMv[Math.floor(rows / 2) * cols + c] - this.prevMembraneMv[Math.floor(rows / 2) * cols + c]);
        }
        const dipole = (apexAvg - baseAvg) / (cols * 72);
        const qrsSpike = (midSum / cols) * 0.045;
        values[probe.id] = Number(Math.max(-2.2, Math.min(2.4, dipole * 1.15 + qrsSpike)).toFixed(3));
        continue;
      }

      const centerIdx = uvToGridIndex(probe.position, cols, rows);
      const centerMv = this.membraneMv[centerIdx];
      const dv = this.membraneMv[centerIdx] - this.prevMembraneMv[centerIdx];
      const localV = voltageMv[centerIdx];

      if (probe.role === 'SCAR_CORE' || cvCmS[centerIdx] <= 0) {
        // Far-field low-amplitude blunted deflection inside dense scar
        let farField = 0;
        const nbs = getNeighbors(centerIdx, cols, rows);
        for (const e of nbs) farField += this.excitationNorm[e.index];
        values[probe.id] = Number(((farField / Math.max(1, nbs.length)) * 0.16 * (localV / 0.3)).toFixed(3));
        continue;
      }

      // Bipolar electrogram proxy: local derivative minus neighbor average
      const nbs = getNeighbors(centerIdx, cols, rows);
      let nbSum = 0;
      for (const e of nbs) nbSum += this.membraneMv[e.index];
      const nbAvg = nbSum / Math.max(1, nbs.length);
      let egm = ((centerMv - nbAvg) * 0.045 + dv * 0.04) * (localV / 2.2);

      // Border-zone fractionation: sum micro-delayed spikes from slow adjacent cells
      if (this.grid.tissue[centerIdx] === 'BORDER_ZONE' || probe.role === 'BORDER_ZONE') {
        const delayedSpike = Math.sin(this.simTimeMs * 0.42 + centerIdx) * this.excitationNorm[centerIdx] * 0.34;
        egm = egm * 0.85 + delayedSpike;
      }

      values[probe.id] = Number(Math.max(-2.2, Math.min(2.2, egm)).toFixed(3));
    }

    return {
      timeMs: this.simTimeMs,
      values,
      stimulusActive: this.simTimeMs - this.lastStimulusMs < 40,
      s2Marker: this.simTimeMs - this.lastS2Ms < 40,
    };
  }

  /**
   * Detects phase singularities (rotor cores), critical slow-conduction isthmuses,
   * and probable/sustained re-entry using topological winding number around every
   * 2×2 plaque of conductive myocardium.
   */
  public analyzeState(isochronal: EpIsochronalMap): EpReentryReport {
    const { cols, rows, tissue, cvCmS } = this.grid;
    const rotors: EpRotorFinding[] = [];

    for (let r = 0; r < rows - 1; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const nc = (c + 1) % cols;
        const i0 = r * cols + c;
        const i1 = r * cols + nc;
        const i2 = (r + 1) * cols + nc;
        const i3 = (r + 1) * cols + c;
        // Require at least 3 active conductive corners to ignore pure scar boundary noise
        const activeCorners =
          (cvCmS[i0] > 0 ? 1 : 0) +
          (cvCmS[i1] > 0 ? 1 : 0) +
          (cvCmS[i2] > 0 ? 1 : 0) +
          (cvCmS[i3] > 0 ? 1 : 0);
        if (activeCorners < 3) continue;
        const activeExcitation =
          this.excitationNorm[i0] + this.excitationNorm[i1] + this.excitationNorm[i2] + this.excitationNorm[i3];
        if (activeExcitation < 0.35 || activeExcitation > 3.65) continue;

        const sum =
          wrapAngleDiff(this.phaseRad[i1] - this.phaseRad[i0]) +
          wrapAngleDiff(this.phaseRad[i2] - this.phaseRad[i1]) +
          wrapAngleDiff(this.phaseRad[i3] - this.phaseRad[i2]) +
          wrapAngleDiff(this.phaseRad[i0] - this.phaseRad[i3]);
        const winding = sum / (Math.PI * 2);

        if (Math.abs(winding) >= 0.85 && rotors.length < 6) {
          const uv = gridIndexToUv(i0, cols, rows);
          const nearExisting = rotors.some(
            (existing) => Math.hypot(wrappedDeltaU(existing.position.u, uv.u), existing.position.v - uv.v) < 0.1,
          );
          if (!nearExisting) {
            rotors.push({
              id: `rotor-${r}-${c}`,
              index: i0,
              position: uv,
              windingNumber: Number(winding.toFixed(2)),
              chirality: winding > 0 ? 'CCW' : 'CW',
              tissueContext: tissue[i0],
              stabilityLabel: this.spontaneousReactivations >= 3 ? 'SUSTAINED' : 'TRANSIENT',
            });
          }
        }
      }
    }

    // Locate centroid of critical slow-conduction isthmus if present
    let criticalIsthmusCenter: EpUvCoord | null = null;
    if (isochronal.slowZoneIndices.length >= 6) {
      let sinSum = 0;
      let cosSum = 0;
      let vSum = 0;
      for (const idx of isochronal.slowZoneIndices) {
        const uv = gridIndexToUv(idx, cols, rows);
        sinSum += Math.sin(uv.u * Math.PI * 2);
        cosSum += Math.cos(uv.u * Math.PI * 2);
        vSum += uv.v;
      }
      const meanU = (Math.atan2(sinSum, cosSum) / (Math.PI * 2) + 1) % 1;
      criticalIsthmusCenter = { u: meanU, v: vSum / isochronal.slowZoneIndices.length };
    }

    const avgCl =
      this.recentCycleLengthsMs.length > 0
        ? Math.round(
            this.recentCycleLengthsMs.reduce((a, b) => a + b, 0) /
              this.recentCycleLengthsMs.length,
          )
        : null;

    const fractionationDetected = isochronal.slowZoneCount >= 8 && !this.grid.bioMeshActive;
    const criticalIsthmusDetected = isochronal.slowZoneCount >= 10;

    let detectedMechanism: EpReentryReport['detectedMechanism'] = 'SINUS_PROPAGATION';
    let mechanismLabel = 'Uniform sinus-like propagation';
    let summary = 'Wavefronts traverse the myocardial shell without phase singularities or prolonged slow-zone delay.';
    let confidenceBand: EpReentryReport['confidenceBand'] = 'MODERATE';

    if (this.spontaneousReactivations >= 4 || (rotors.length > 0 && this.spontaneousReactivations >= 2)) {
      detectedMechanism = 'SUSTAINED_REENTRY';
      mechanismLabel = 'Sustained re-entrant activity detected';
      summary = `Observed ${this.spontaneousReactivations} self-sustaining re-activations with ${rotors.length} active phase singularit${rotors.length === 1 ? 'y' : 'ies'}${avgCl ? ` (modeled CL ~${avgCl} ms)` : ''}.`;
      confidenceBand = 'HIGH';
    } else if (rotors.length > 0 || this.spontaneousReactivations >= 1) {
      detectedMechanism = 'PROBABLE_REENTRY';
      mechanismLabel = 'Transient re-entry / phase singularity';
      summary = `Detected ${rotors.length} candidate rotor core(s) and ${this.spontaneousReactivations} non-stimulated re-activation(s) near heterogeneous tissue.`;
      confidenceBand = 'MODERATE';
    } else if (criticalIsthmusDetected) {
      detectedMechanism = 'SLOW_CONDUCTION_ONLY';
      mechanismLabel = 'Slow-conduction substrate (no active loop)';
      summary = `Critical border-zone slowing detected (${isochronal.slowZoneCount} slow cells, TAT ${isochronal.totalActivationTimeMs} ms). Deliver a premature S2 stimulus to probe vulnerability.`;
      confidenceBand = 'MODERATE';
    }

    return {
      detectedMechanism,
      mechanismLabel,
      summary,
      activeRotors: rotors,
      estimatedCycleLengthMs: avgCl,
      spontaneousReactivations: this.spontaneousReactivations,
      criticalIsthmusDetected,
      criticalIsthmusCenter,
      fractionationDetected,
      confidenceBand,
      uncertaintyNote: 'Phase-singularity and isthmus metrics are derived from a coarse 2D-manifold excitable model; treat as hypothesis-generating illustrations, not clinical arrhythmia localization.',
    };
  }
}

export function buildEpAnalysisArtifact(params: {
  grid: EpTissueGrid;
  pacingSite: EpUvCoord;
  s1CycleLengthMs: number;
  s2CouplingMs: number;
  metrics: EpSubstrateMetrics;
  report: EpReentryReport;
  baselineComparison: EpComparisonSnapshot | null;
}): EpAnalysisArtifact {
  return {
    schemaVersion: 'bdcmr-ep-artifact/v1',
    exportedAtIso: new Date().toISOString(),
    disclaimer: 'Simulation-only research artifact generated by BD-CMR. Not validated for diagnosis, ablation planning, or clinical use.',
    substrate: params.grid.config,
    pacingSite: params.pacingSite,
    s1CycleLengthMs: params.s1CycleLengthMs,
    s2CouplingMs: params.s2CouplingMs,
    bioMeshActive: params.grid.bioMeshActive,
    ablationLesionCount: params.grid.ablatedIndices.size,
    metrics: params.metrics,
    report: params.report,
    baselineComparison: params.baselineComparison,
    assumptions: [
      params.grid.fiberAnisotropyRatio > 1.01
        ? `Surface propagation uses symmetric harmonic-mean CV with helical fiber anisotropy (${params.grid.fiberAnisotropyRatio.toFixed(2)}:1 longitudinal/transverse ratio, ${params.grid.fiberAngleDeg.toFixed(0)}° mid-myocardial pitch) on a wrapped ${params.grid.cols}×${params.grid.rows} ventricular manifold.`
        : `Surface propagation uses harmonic-mean isotropic conduction velocity between adjacent cells on a wrapped ${params.grid.cols}×${params.grid.rows} ventricular manifold.`,
      'Local Activation Time (LAT) is computed deterministically via weighted Dijkstra Eikonal search from the active pacing site.',
      'Phase singularities are flagged when the discrete 2×2 winding number |W| ≥ 0.85 around conductive cells.',
      'Bio-Mesh bridging represents an illustrative hypothesis where border-zone conduction velocity increases and ERP dispersion narrows.',
    ],
  };
}

export function epArtifactToCsv(artifact: EpAnalysisArtifact): string {
  const rows = [
    ['Field', 'Value'],
    ['Schema', artifact.schemaVersion],
    ['ExportedAt', artifact.exportedAtIso],
    ['SubstrateId', artifact.substrate.id],
    ['SubstrateTitle', artifact.substrate.title],
    ['Provenance', artifact.substrate.provenance],
    ['FiberAnisotropyRatio', String(artifact.metrics.fiberAnisotropyRatio ?? 1.0)],
    ['NoReflowFraction', String(Number(((artifact.metrics.noReflowFraction ?? 0)).toFixed(4)))],
    ['Mechanism', artifact.report.detectedMechanism],
    ['TotalActivationTimeMs', String(artifact.metrics.totalActivationTimeMs)],
    ['MeanConductionVelocityCmS', String(artifact.metrics.meanCvCmS)],
    ['MinBorderVelocityCmS', String(artifact.metrics.minBorderCvCmS)],
    ['ErpDispersionMs', String(artifact.metrics.erpDispersionMs)],
    ['IsthmusVulnerabilityIndex', String(artifact.metrics.isthmusRiskIndex)],
    ['ActiveRotorCount', String(artifact.report.activeRotors.length)],
    ['SpontaneousReactivations', String(artifact.report.spontaneousReactivations)],
    ['EstimatedCycleLengthMs', artifact.report.estimatedCycleLengthMs === null ? '' : String(artifact.report.estimatedCycleLengthMs)],
    ['BioMeshActive', String(artifact.bioMeshActive)],
    ['AblationLesionCount', String(artifact.ablationLesionCount)],
  ];
  return rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
}
