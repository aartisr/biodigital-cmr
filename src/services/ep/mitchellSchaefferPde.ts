/**
 * Continuous 2D monodomain reaction–diffusion PDE solver using the Mitchell–Schaeffer
 * two-current cardiac ionic model (Bull. Math. Biol., 2003):
 *
 *   ∂v/∂t = ∇·(D ∇v) + h · v² · (1 - v) / τ_in  -  v / τ_out  +  J_stim
 *   ∂h/∂t = (1 - h) / τ_open    if v < v_gate
 *         = -h / τ_close        if v ≥ v_gate
 *
 * Includes explicit von Neumann / CFL numerical stability checking and a
 * multi-resolution mesh-convergence verification routine (`dx = 2.0, 1.0, 0.5 mm`).
 * Zero DOM dependencies—runs identically in Node.js CLI benchmarks, unit tests, and browsers.
 */

export interface MitchellSchaefferParams {
  readonly tauInMs: number;
  readonly tauOutMs: number;
  readonly tauOpenMs: number;
  readonly tauCloseMs: number;
  readonly vGate: number;
  readonly diffLongMm2PerMs: number;
  readonly diffTransMm2PerMs: number;
}

export const DEFAULT_MS_PARAMS: MitchellSchaefferParams = {
  tauInMs: 0.30,
  tauOutMs: 6.0,
  tauOpenMs: 120.0,
  tauCloseMs: 150.0,
  vGate: 0.13,
  // Literature-scale monodomain conductivity producing ~60–72 cm/s longitudinal CV
  diffLongMm2PerMs: 0.18,
  diffTransMm2PerMs: 0.045,
};

export interface PdeStabilityCheck {
  readonly dxMm: number;
  readonly dtMs: number;
  readonly maxDiffusivityMm2PerMs: number;
  readonly stabilityNumber: number; // dt * (Dx/dx^2 + Dy/dy^2); must be < 0.5 for explicit 2D FTCS
  readonly maxStableDtMs: number;
  readonly isStable: boolean;
}

export function checkPdeStability(
  dxMm: number,
  dyMm: number,
  dtMs: number,
  diffLongMm2PerMs: number,
  diffTransMm2PerMs: number,
): PdeStabilityCheck {
  const maxD = Math.max(diffLongMm2PerMs, diffTransMm2PerMs);
  const coeff = diffLongMm2PerMs / (dxMm * dxMm) + diffTransMm2PerMs / (dyMm * dyMm);
  const maxStableDtMs = coeff > 0 ? 0.45 / coeff : 1.0;
  const stabilityNumber = dtMs * coeff;
  return {
    dxMm,
    dtMs,
    maxDiffusivityMm2PerMs: maxD,
    stabilityNumber: Number(stabilityNumber.toFixed(4)),
    maxStableDtMs: Number(maxStableDtMs.toFixed(4)),
    isStable: Number.isFinite(stabilityNumber) && stabilityNumber <= 0.48,
  };
}

export interface PdeCableConvergencePoint {
  readonly dxMm: number;
  readonly dtMs: number;
  readonly nodes: number;
  readonly conductionVelocityCmS: number;
  readonly apd90Ms: number;
  readonly stabilityNumber: number;
  readonly isStable: boolean;
}

export interface PdeConvergenceReport {
  readonly schemaVersion: 'bdcmr-ep-pde-convergence/v1';
  readonly model: 'Mitchell-Schaeffer monodomain (1D cable verification)';
  readonly params: MitchellSchaefferParams;
  readonly points: readonly PdeCableConvergencePoint[];
  readonly fineToMediumCvDiffPct: number;
  readonly fineToCoarseCvDiffPct: number;
  readonly converged: boolean;
  readonly note: string;
}

/**
 * Runs a real 1D monodomain Mitchell–Schaeffer cable simulation at spatial
 * resolution `dxMm` and returns measured wavefront CV (cm/s) and APD90 (ms).
 */
export function runMitchellSchaefferCable(
  dxMm: number,
  lengthMm: number = 40,
  params: MitchellSchaefferParams = DEFAULT_MS_PARAMS,
): PdeCableConvergencePoint {
  const nodes = Math.max(12, Math.round(lengthMm / dxMm));
  const diff = params.diffLongMm2PerMs;
  // Choose dt safely inside explicit stability bound (dt * D / dx^2 <= 0.30)
  const dtMs = Math.min(0.08, (0.28 * dxMm * dxMm) / diff);
  const stabilityNumber = (dtMs * diff) / (dxMm * dxMm);

  let v = new Float64Array(nodes);
  let vNext = new Float64Array(nodes);
  let h = new Float64Array(nodes).fill(1.0);
  let hNext = new Float64Array(nodes).fill(1.0);

  const stimEndNode = Math.max(2, Math.round(2.5 / dxMm));
  const probeA = Math.round(0.25 * nodes);
  const probeB = Math.round(0.75 * nodes);
  const distMm = (probeB - probeA) * dxMm;

  let tA = -1;
  let tB = -1;
  let tRepolA = -1;
  const totalMs = 360;
  const steps = Math.ceil(totalMs / dtMs);
  const invDx2 = diff / (dxMm * dxMm);

  for (let s = 0; s < steps; s += 1) {
    const t = s * dtMs;
    const stimActive = t <= 2.0;

    for (let i = 0; i < nodes; i += 1) {
      const vi = v[i];
      const hi = h[i];
      // Zero-flux (Neumann) boundary conditions at cable ends
      const vL = i > 0 ? v[i - 1] : vi;
      const vR = i < nodes - 1 ? v[i + 1] : vi;
      const lap = (vL - 2 * vi + vR) * invDx2;
      const jIn = (hi * vi * vi * (1 - vi)) / params.tauInMs;
      const jOut = -vi / params.tauOutMs;
      const jStim = stimActive && i < stimEndNode ? 0.85 : 0;

      const vn = vi + dtMs * (lap + jIn + jOut + jStim);
      vNext[i] = vn < 0 ? 0 : vn > 1.25 ? 1.25 : vn;

      const dh = vi < params.vGate ? (1 - hi) / params.tauOpenMs : -hi / params.tauCloseMs;
      const hn = hi + dtMs * dh;
      hNext[i] = hn < 0 ? 0 : hn > 1 ? 1 : hn;
    }

    const tmpV = v;
    v = vNext;
    vNext = tmpV;
    const tmpH = h;
    h = hNext;
    hNext = tmpH;

    if (tA < 0 && v[probeA] >= 0.5) tA = t;
    if (tB < 0 && v[probeB] >= 0.5) tB = t;
    if (tA >= 0 && tRepolA < 0 && t > tA + 20 && v[probeA] <= 0.1) tRepolA = t;
    if (tA >= 0 && tB >= 0 && tRepolA >= 0) break;
  }

  // Convert mm/ms -> cm/s (1 mm/ms = 100 cm/s)
  const cvCmS = tA >= 0 && tB > tA ? (distMm / (tB - tA)) * 100 : 0;
  const apd90Ms = tA >= 0 && tRepolA > tA ? tRepolA - tA : 0;

  return {
    dxMm,
    dtMs: Number(dtMs.toFixed(4)),
    nodes,
    conductionVelocityCmS: Number(cvCmS.toFixed(2)),
    apd90Ms: Number(apd90Ms.toFixed(1)),
    stabilityNumber: Number(stabilityNumber.toFixed(4)),
    isStable: stabilityNumber <= 0.45 && cvCmS > 0,
  };
}

/**
 * Verifies numerical convergence of the Mitchell–Schaeffer PDE across
 * coarse (`2.0 mm`), medium (`1.0 mm`), and fine (`0.5 mm`) spatial discretizations.
 */
export function runPdeMeshConvergenceStudy(
  params: MitchellSchaefferParams = DEFAULT_MS_PARAMS,
): PdeConvergenceReport {
  const resolutions = [2.0, 1.0, 0.5];
  const points = resolutions.map((dx) => runMitchellSchaefferCable(dx, 36, params));
  const coarse = points[0];
  const medium = points[1];
  const fine = points[2];

  const fineToMediumCvDiffPct = fine.conductionVelocityCmS > 0
    ? Number((Math.abs(medium.conductionVelocityCmS - fine.conductionVelocityCmS) / fine.conductionVelocityCmS * 100).toFixed(2))
    : 100;
  const fineToCoarseCvDiffPct = fine.conductionVelocityCmS > 0
    ? Number((Math.abs(coarse.conductionVelocityCmS - fine.conductionVelocityCmS) / fine.conductionVelocityCmS * 100).toFixed(2))
    : 100;

  return {
    schemaVersion: 'bdcmr-ep-pde-convergence/v1',
    model: 'Mitchell-Schaeffer monodomain (1D cable verification)',
    params,
    points,
    fineToMediumCvDiffPct,
    fineToCoarseCvDiffPct,
    converged: points.every((p) => p.isStable) && fineToMediumCvDiffPct < fineToCoarseCvDiffPct + 2 && fineToMediumCvDiffPct < 15,
    note: 'Monodomain explicit finite-difference verification run locally in TypeScript. Does not replace 3D tetrahedral openCARP/Chaste benchmarks.',
  };
}

export interface Pde2DSlabResult {
  readonly cols: number;
  readonly rows: number;
  readonly dxMm: number;
  readonly dtMs: number;
  readonly durationMs: number;
  readonly activationTimeMs: Float32Array;
  readonly peakVoltage: Float32Array;
  readonly activatedFraction: number;
  readonly totalActivationTimeMs: number;
  readonly blockDetected: boolean;
  readonly stability: PdeStabilityCheck;
}

/**
 * Runs a 2D anisotropic Mitchell–Schaeffer monodomain solve directly on an
 * arbitrary tissue diffusivity mask (1 = healthy, 0.25 = border zone, 0 = insulating scar/MVO).
 * Enables real source–sink mismatch and curvature block testing on any substrate.
 */
export function runMitchellSchaeffer2DSlab(params: {
  readonly cols: number;
  readonly rows: number;
  readonly dxMm?: number;
  readonly diffusivityScaleMask: Float32Array; // 0 = insulator, 0..1 = relative conductivity
  readonly stimulusIndices: readonly number[];
  readonly durationMs?: number;
  readonly model?: MitchellSchaefferParams;
}): Pde2DSlabResult {
  const { cols, rows, diffusivityScaleMask, stimulusIndices } = params;
  const model = params.model ?? DEFAULT_MS_PARAMS;
  const dxMm = params.dxMm ?? 1.5;
  const durationMs = params.durationMs ?? 180;
  const maxD = Math.max(model.diffLongMm2PerMs, model.diffTransMm2PerMs);
  const dtMs = Math.min(0.12, (0.20 * dxMm * dxMm) / maxD);
  const stability = checkPdeStability(dxMm, dxMm, dtMs, model.diffLongMm2PerMs, model.diffTransMm2PerMs);

  const n = cols * rows;
  let v = new Float32Array(n);
  let vNext = new Float32Array(n);
  let h = new Float32Array(n).fill(1.0);
  let hNext = new Float32Array(n).fill(1.0);
  const activationTimeMs = new Float32Array(n).fill(-1);
  const peakVoltage = new Float32Array(n);
  const stimSet = new Set(stimulusIndices);

  const steps = Math.ceil(durationMs / dtMs);
  const invDx2 = 1 / (dxMm * dxMm);

  for (let s = 0; s < steps; s += 1) {
    const t = s * dtMs;
    const stimOn = t <= 3.0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const i = r * cols + c;
        const sc = diffusivityScaleMask[i];
        if (sc <= 0) {
          vNext[i] = 0;
          hNext[i] = 0;
          continue;
        }
        const vi = v[i];
        const hi = h[i];

        // Harmonic-mean flux weighting enforces zero-flux Neumann boundaries at insulating scar/MVO borders
        const flux = (ni: number, dBase: number) => {
          const sn = diffusivityScaleMask[ni];
          if (sn <= 0) return 0;
          const dEff = dBase * ((2 * sc * sn) / (sc + sn));
          return dEff * (v[ni] - vi);
        };

        const leftIdx = r * cols + ((c - 1 + cols) % cols);
        const rightIdx = r * cols + ((c + 1) % cols);
        const upIdx = r > 0 ? (r - 1) * cols + c : i;
        const downIdx = r < rows - 1 ? (r + 1) * cols + c : i;

        const lap = (
          flux(leftIdx, model.diffLongMm2PerMs) +
          flux(rightIdx, model.diffLongMm2PerMs) +
          flux(upIdx, model.diffTransMm2PerMs) +
          flux(downIdx, model.diffTransMm2PerMs)
        ) * invDx2;

        const jIn = (hi * vi * vi * (1 - vi)) / model.tauInMs;
        const jOut = -vi / model.tauOutMs;
        const jStim = stimOn && stimSet.has(i) ? 0.95 : 0;

        let vn = vi + dtMs * (lap + jIn + jOut + jStim);
        if (vn < 0) vn = 0;
        else if (vn > 1.25) vn = 1.25;
        vNext[i] = vn;

        const dh = vi < model.vGate ? (1 - hi) / model.tauOpenMs : -hi / model.tauCloseMs;
        let hn = hi + dtMs * dh;
        if (hn < 0) hn = 0;
        else if (hn > 1) hn = 1;
        hNext[i] = hn;

        if (vn > peakVoltage[i]) peakVoltage[i] = vn;
        if (activationTimeMs[i] < 0 && vn >= 0.5) activationTimeMs[i] = t;
      }
    }

    const tmpV = v;
    v = vNext;
    vNext = tmpV;
    const tmpH = h;
    h = hNext;
    hNext = tmpH;
  }

  let excitableCount = 0;
  let activatedCount = 0;
  let maxLat = 0;
  for (let i = 0; i < n; i += 1) {
    if (diffusivityScaleMask[i] <= 0) continue;
    excitableCount += 1;
    if (activationTimeMs[i] >= 0) {
      activatedCount += 1;
      if (activationTimeMs[i] > maxLat) maxLat = activationTimeMs[i];
    }
  }
  const activatedFraction = excitableCount > 0 ? activatedCount / excitableCount : 0;

  return {
    cols,
    rows,
    dxMm,
    dtMs: Number(dtMs.toFixed(4)),
    durationMs,
    activationTimeMs,
    peakVoltage,
    activatedFraction: Number(activatedFraction.toFixed(3)),
    totalActivationTimeMs: Number(maxLat.toFixed(1)),
    blockDetected: activatedFraction < 0.92,
    stability,
  };
}
