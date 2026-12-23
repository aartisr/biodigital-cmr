import * as THREE from './epThreeRuntime';

export const DEFAULT_HEART_SURFACE_PARAMETERS = {
  lveddMm: 52,
  septalThicknessMm: 11.2,
  sphericity: 0.62,
  longitudinalSegments: 56,
  circumferentialSegments: 56,
} as const;

/**
 * Procedural left-ventricular surface manifold used by the standalone EP 3D
 * viewport so `src/components/ep/` has zero imports from the host app.
 */
export function getAnatomicalHeartPoint(
  uNorm: number,
  vNorm: number,
  radialOffset: number = 0,
  scaleFactor: number = 1,
  septalThickness: number = DEFAULT_HEART_SURFACE_PARAMETERS.septalThicknessMm,
  sphericity: number = DEFAULT_HEART_SURFACE_PARAMETERS.sphericity,
): THREE.Vector3 {
  const theta = uNorm * Math.PI * 2;
  const baseRadius = 4.6 * scaleFactor * (1 + sphericity * 0.10);
  const totalHeight = 12.0;
  const basalFullness = 0.78 + 0.34 * Math.sin(Math.min(vNorm, 0.82) / 0.82 * Math.PI * 0.5);
  const apicalTaper = 1 - Math.pow(vNorm, 2.35);
  let effectiveRadius = baseRadius * basalFullness * apicalTaper + radialOffset;

  let shapeFactor = 1.0;
  if (theta > 0.15 && theta < 2.3) {
    shapeFactor += 0.22 * Math.sin((theta - 0.15) / 2.15 * Math.PI);
  }
  const ladDifference = Math.abs(theta - 0.82);
  if (ladDifference < 0.4) {
    shapeFactor -= 0.07 * Math.cos((ladDifference / 0.4) * (Math.PI / 2));
  }
  if (theta > 3.1 && theta < 5.7) {
    shapeFactor += (septalThickness / 11.2 - 1.0) * 0.10 + 0.10;
  }

  effectiveRadius *= shapeFactor;
  const apexProgress = Math.pow(vNorm, 1.7);

  return new THREE.Vector3(
    Math.cos(theta) * effectiveRadius - 0.70 * apexProgress,
    3.0 - vNorm * totalHeight,
    Math.sin(theta) * effectiveRadius + 0.85 * apexProgress,
  );
}
