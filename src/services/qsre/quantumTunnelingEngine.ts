/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Illustrative one-dimensional barrier calculation.
 * Inputs are scenario values, not measured myocardial or material properties.
 */

import { QuantumTunnelingParams, QuantumTunnelingState } from '../../types/bdcmr';

// Physical constants in SI units.
export const HBAR = 1.054571817e-34; // Reduced Planck constant (J*s)
export const ELECTRON_MASS = 9.1093837e-31; // kg
export const EV_TO_JOULE = 1.602176634e-19; // J/eV

export const DEFAULT_QUANTUM_PARAMS: QuantumTunnelingParams = {
  barrierDistanceNm: 1.8,
  barrierPotentialEv: 2.8,
  carrierEnergyEv: 1.2,
  effectiveMassRatio: 0.85,
};

/**
 * Computes a WKB-style transmission proxy for a rectangular barrier.
 * It is not a calibrated electron-transfer, current, or biological prediction.
 */
export function calculateQuantumTunneling(
  params: QuantumTunnelingParams,
): QuantumTunnelingState {
  const {
    barrierDistanceNm,
    barrierPotentialEv,
    carrierEnergyEv,
    effectiveMassRatio,
  } = params;

  // Potential difference (V_0 - E)
  const deltaE_eV = Math.max(0.01, barrierPotentialEv - carrierEnergyEv);
  const deltaE_J = deltaE_eV * EV_TO_JOULE;

  // Effective mass
  const mStar = effectiveMassRatio * ELECTRON_MASS;

  // Barrier width in meters
  const d_m = barrierDistanceNm * 1e-9;

  // Attenuation coefficient kappa = sqrt(2 * m* * (V_0 - E)) / hbar
  const kappa = Math.sqrt(2 * mStar * deltaE_J) / HBAR; // in m^-1

  // Decay length in nm = 1 / kappa * 1e9
  const decayLengthNm = (1 / kappa) * 1e9;

  // Exponential tunneling decay factor: exp(-2 * kappa * d)
  const tunnelingExponent = -2 * kappa * d_m;
  const barrierTransmissionFactor = Math.exp(Math.max(-80, tunnelingExponent));

  const barrierTransmissionProxy = Math.min(
    1,
    barrierTransmissionFactor
      * (4 * carrierEnergyEv * deltaE_eV)
      / Math.pow(carrierEnergyEv + deltaE_eV, 2),
  );

  return {
    barrierTransmissionProxy,
    wavefunctionDecayLengthNm: decayLengthNm,
  };
}

export interface WavefunctionProfilePoint {
  xNm: number; // Position from -2 nm to + (barrierDistance + 2) nm
  psiIncident: number;
  psiReflected: number;
  psiTransmitted: number;
  psiMagnitudeSquared: number;
  potentialBarrierEv: number;
  region: 'left_region' | 'barrier_region' | 'right_region';
}

/**
 * Produces a schematic wavefunction profile for the idealized barrier.
 */
export function generateWavefunctionProfile(
  dNm: number,
  V0_eV: number,
  E_eV: number,
  numPoints: number = 100,
  effectiveMassRatio: number = 0.85,
): WavefunctionProfilePoint[] {
  const points: WavefunctionProfilePoint[] = [];
  const deltaE_eV = Math.max(0.01, V0_eV - E_eV);
  const mStar = effectiveMassRatio * ELECTRON_MASS;
  const kappaNm = (Math.sqrt(2 * mStar * deltaE_eV * EV_TO_JOULE) / HBAR) * 1e-9;
  const kLeftNm = (Math.sqrt(2 * mStar * E_eV * EV_TO_JOULE) / HBAR) * 1e-9;

  const xMin = -2.0;
  const xMax = dNm + 2.0;
  const step = (xMax - xMin) / (numPoints - 1);

  // Amplitudes
  const A = 1.0;
  const transmissionCoeff = Math.exp(-kappaNm * dNm);
  const reflectionCoeff = Math.max(0, 1.0 - transmissionCoeff);

  for (let i = 0; i < numPoints; i++) {
    const x = xMin + i * step;
    let psiInc = 0;
    let psiRef = 0;
    let psiTrans = 0;
    let psiSq = 0;
    let pot = 0;
    let region: 'left_region' | 'barrier_region' | 'right_region';

    if (x < 0) {
      region = 'left_region';
      pot = 0;
      psiInc = A * Math.cos(kLeftNm * x);
      psiRef = reflectionCoeff * Math.cos(-kLeftNm * x);
      psiSq = Math.pow(psiInc + psiRef, 2);
    } else if (x <= dNm) {
      region = 'barrier_region';
      pot = V0_eV;
      const decay = A * Math.exp(-kappaNm * x);
      psiSq = decay * decay;
    } else {
      region = 'right_region';
      pot = 0;
      const xRel = x - dNm;
      psiTrans = transmissionCoeff * Math.cos(kLeftNm * xRel);
      psiSq = psiTrans * psiTrans;
    }

    points.push({
      xNm: Number(x.toFixed(3)),
      psiIncident: psiInc,
      psiReflected: psiRef,
      psiTransmitted: psiTrans,
      psiMagnitudeSquared: Math.min(1.5, psiSq),
      potentialBarrierEv: pot,
      region,
    });
  }

  return points;
}
