import type { EpMaskVolumeInput } from './epInputPorts';
import { DEFAULT_EP_GRID } from './epPresets';
import type { EpSubstrateConfig, EpTissueGrid, EpTissueType, EpUvCoord } from './epTypes';

export interface PolarUnwrapOptions {
  readonly cols?: number;
  readonly rows?: number;
  readonly baselineCvCmS?: number;
  readonly baselineErpMs?: number;
  readonly baselineApd90Ms?: number;
  readonly borderCvCmS?: number;
  readonly borderErpMs?: number;
  readonly fiberAnisotropyRatio?: number;
  readonly fiberAngleDeg?: number;
  /** Minimum fraction of rays in a bin containing infarct/no-reflow to override healthy tissue. */
  readonly labelThresholdFraction?: number;
}

export interface PolarUnwrapResult {
  readonly caseId: string;
  readonly cols: number;
  readonly rows: number;
  readonly sliceCount: number;
  /**
   * Majority/priority EMIDEC tissue label per `(r * cols + c)` cell:
   * - `0` = no myocardium observed in bin (treated as boundary/gap or filled from healthy baseline)
   * - `2` = normal myocardium
   * - `3` = myocardial infarction
   * - `4` = no-reflow / microvascular obstruction (MVO)
   */
  readonly labelMap: Uint8Array;
  /** Fraction of myocardium voxels in each bin classified as infarct (label 3) + no-reflow (label 4). */
  readonly damageFraction: Float32Array;
  /** Fraction of myocardium voxels in each bin classified specifically as no-reflow (label 4). */
  readonly noReflowFractionPerCell: Float32Array;
  /** Total voxel counts across valid slices (zero PHI, counts only). */
  readonly myocardiumVoxels: number;
  readonly infarctVoxels: number;
  readonly noReflowVoxels: number;
  readonly scarCellCount: number;
  readonly borderCellCount: number;
  readonly noReflowCellCount: number;
  /** Recommended pacing site adjacent to the damaged rim (high sensitivity to MVO anchoring). */
  readonly rimPacingSite: EpUvCoord;
  /** Remote basal pacing site opposite the primary damaged centroid. */
  readonly remotePacingSite: EpUvCoord;
  /** Thin surviving conductive channel proxy: count of healthy/border cells bordered on >=2 opposite sides by scar/MVO. */
  readonly narrowChannelCellCount: number;
}

type Vector3 = readonly [number, number, number];

const normalize = (x: number, y: number, z: number): [number, number, number] | null => {
  const len = Math.hypot(x, y, z);
  if (!Number.isFinite(len) || len < 1e-6) return null;
  return [x / len, y / len, z / len];
};

const dot = (a: Vector3, b: Vector3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const resolveSliceBasis = (affine: readonly number[]) => {
  const xAxis = normalize(affine[0], affine[4], affine[8]);
  const yAxis = normalize(affine[1], affine[5], affine[9]);
  if (!xAxis || !yAxis) {
    throw new Error('Polar unwrap requires a non-degenerate in-plane NIfTI affine transform.');
  }
  const normal = normalize(
    xAxis[1] * yAxis[2] - xAxis[2] * yAxis[1],
    xAxis[2] * yAxis[0] - xAxis[0] * yAxis[2],
    xAxis[0] * yAxis[1] - xAxis[1] * yAxis[0],
  );
  if (!normal) {
    throw new Error('Polar unwrap requires a non-degenerate short-axis plane normal.');
  }
  const anterior = normalize(-normal[0] * normal[1], 1 - normal[1] * normal[1], -normal[2] * normal[1]);
  if (!anterior) {
    throw new Error('Polar unwrap could not establish an anterior axis from the slice plane.');
  }
  const rightProj: Vector3 = [1 - normal[0] * normal[0], -normal[1] * normal[0], -normal[2] * normal[0]];
  const projAlongAnt = dot(rightProj, anterior);
  const rightRaw = normalize(
    rightProj[0] - projAlongAnt * anterior[0],
    rightProj[1] - projAlongAnt * anterior[1],
    rightProj[2] - projAlongAnt * anterior[2],
  );
  if (!rightRaw) {
    throw new Error('Polar unwrap could not establish a left-right axis from the slice plane.');
  }
  const right: [number, number, number] = dot(rightRaw, [1, 0, 0]) < 0
    ? [-rightRaw[0], -rightRaw[1], -rightRaw[2]]
    : rightRaw;
  return { anterior, right };
};

/**
 * Directly unwraps a 3D short-axis EMIDEC NIfTI label mask (labels 2=myocardium,
 * 3=infarct, 4=no-reflow) slice-by-slice onto the wrapped `cols × rows` ventricular
 * `(u, v)` manifold without coarse AHA-17 sector averaging.
 *
 * Preserves local circumferential/longitudinal geometry, thin surviving channels,
 * and exact placement of label-4 microvascular obstruction anchors relative to label-3 infarct.
 */
export function unwrapEmidecMaskToPolarGrid(
  caseId: string,
  mask: EpMaskVolumeInput,
  options?: PolarUnwrapOptions,
): PolarUnwrapResult {
  if (mask.affineSource === 'pixdim' || mask.affineCode === 0) {
    throw new Error('Polar unwrap requires an explicit NIfTI sform or qform transform.');
  }
  const cols = options?.cols ?? DEFAULT_EP_GRID.cols;
  const rows = options?.rows ?? DEFAULT_EP_GRID.rows;
  const threshold = options?.labelThresholdFraction ?? 0.12;
  const [width, height, depth] = mask.dimensions;
  const sliceVoxels = width * height;
  const basis = resolveSliceBasis(mask.affine);

  interface SliceInfo {
    readonly z: number;
    readonly centerX: number;
    readonly centerY: number;
    readonly superiorPos: number;
  }

  const slices: SliceInfo[] = [];
  for (let z = 0; z < depth; z += 1) {
    let count = 0;
    let sumX = 0;
    let sumY = 0;
    const offset = z * sliceVoxels;
    for (let px = 0; px < sliceVoxels; px += 1) {
      const label = mask.values[offset + px];
      if (label !== 2 && label !== 3 && label !== 4) continue;
      count += 1;
      sumX += px % width;
      sumY += Math.floor(px / width);
    }
    if (count === 0) continue;
    const centerX = sumX / count;
    const centerY = sumY / count;
    const superiorPos =
      mask.affine[8] * centerX +
      mask.affine[9] * centerY +
      mask.affine[10] * z +
      mask.affine[11];
    slices.push({ z, centerX, centerY, superiorPos });
  }

  if (slices.length < 3) {
    throw new Error('Polar unwrap requires myocardium on at least three short-axis slices.');
  }
  slices.sort((a, b) => b.superiorPos - a.superiorPos);

  const cellCount = cols * rows;
  const binLabel2 = new Int32Array(cellCount);
  const binLabel3 = new Int32Array(cellCount);
  const binLabel4 = new Int32Array(cellCount);

  const [xx, xy, xz] = [mask.affine[0], mask.affine[4], mask.affine[8]];
  const [yx, yy, yz] = [mask.affine[1], mask.affine[5], mask.affine[9]];
  let myocardiumVoxels = 0;
  let infarctVoxels = 0;
  let noReflowVoxels = 0;

  for (let rank = 0; rank < slices.length; rank += 1) {
    const slice = slices[rank];
    const vNorm = slices.length > 1 ? rank / (slices.length - 1) : 0.5;
    // Map each slice linearly onto its nearest longitudinal grid row band
    const rCenter = vNorm * (rows - 1);
    const rLo = Math.max(0, Math.floor(rCenter - (rows - 1) / (2 * Math.max(1, slices.length - 1))));
    const rHi = Math.min(rows - 1, Math.ceil(rCenter + (rows - 1) / (2 * Math.max(1, slices.length - 1))));

    const offset = slice.z * sliceVoxels;
    for (let px = 0; px < sliceVoxels; px += 1) {
      const label = mask.values[offset + px];
      if (label !== 2 && label !== 3 && label !== 4) continue;
      if (label === 2) myocardiumVoxels += 1;
      else if (label === 3) infarctVoxels += 1;
      else noReflowVoxels += 1;

      const x = px % width;
      const y = Math.floor(px / width);
      const dx = x - slice.centerX;
      const dy = y - slice.centerY;
      const disp: Vector3 = [xx * dx + yx * dy, xy * dx + yy * dy, xz * dx + yz * dy];
      const antDist = dot(disp, basis.anterior);
      const rightDist = dot(disp, basis.right);
      const angle = Math.atan2(-rightDist, antDist);
      const uNorm = ((angle / (Math.PI * 2)) % 1 + 1) % 1;
      const c = Math.floor(uNorm * cols) % cols;

      for (let r = rLo; r <= rHi; r += 1) {
        const idx = r * cols + c;
        if (label === 2) binLabel2[idx] += 1;
        else if (label === 3) binLabel3[idx] += 1;
        else binLabel4[idx] += 1;
      }
    }
  }

  const labelMap = new Uint8Array(cellCount);
  const damageFraction = new Float32Array(cellCount);
  const noReflowFractionPerCell = new Float32Array(cellCount);

  let scarCellCount = 0;
  let borderCellCount = 0;
  let noReflowCellCount = 0;
  let dmgSinSum = 0;
  let dmgCosSum = 0;
  let dmgVSum = 0;
  let dmgWeightSum = 0;

  for (let i = 0; i < cellCount; i += 1) {
    const l2 = binLabel2[i];
    const l3 = binLabel3[i];
    const l4 = binLabel4[i];
    const total = l2 + l3 + l4;
    if (total === 0) {
      labelMap[i] = 2; // treat empty apical/interpolated bins as conductive baseline
      continue;
    }
    const fDmg = (l3 + l4) / total;
    const fMvo = l4 / total;
    damageFraction[i] = fDmg;
    noReflowFractionPerCell[i] = fMvo;

    if (fMvo >= threshold * 0.65 && l4 > 0) {
      labelMap[i] = 4;
      noReflowCellCount += 1;
    } else if (fDmg >= 0.45 && l3 > 0) {
      labelMap[i] = 3;
      scarCellCount += 1;
    } else if (fDmg >= threshold) {
      labelMap[i] = 2; // border zone encoded via damageFraction in buildPolarTissueGrid
      borderCellCount += 1;
    } else {
      labelMap[i] = 2;
    }

    if (fDmg > 0) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const u = c / cols;
      const v = rows > 1 ? r / (rows - 1) : 0.5;
      dmgSinSum += Math.sin(u * Math.PI * 2) * fDmg;
      dmgCosSum += Math.cos(u * Math.PI * 2) * fDmg;
      dmgVSum += v * fDmg;
      dmgWeightSum += fDmg;
    }
  }

  // Count narrow surviving channels: conductive cells sandwiched horizontally or vertically by non-conductive cells
  let narrowChannelCellCount = 0;
  for (let r = 1; r < rows - 1; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      if (labelMap[idx] === 3 || labelMap[idx] === 4) continue;
      const isInsulator = (k: number) => labelMap[k] === 3 || labelMap[k] === 4;
      const left = r * cols + ((c - 1 + cols) % cols);
      const right = r * cols + ((c + 1) % cols);
      const up = (r - 1) * cols + c;
      const down = (r + 1) * cols + c;
      if ((isInsulator(left) && isInsulator(right)) || (isInsulator(up) && isInsulator(down))) {
        narrowChannelCellCount += 1;
      }
    }
  }

  // Derive rim-adjacent vs remote basal pacing sites directly from unwrapped damage centroid
  let remotePacingSite: EpUvCoord = { u: 0.16, v: 0.16 };
  let rimPacingSite: EpUvCoord = { u: 0.35, v: 0.45 };
  if (dmgWeightSum > 0) {
    const meanU = (Math.atan2(dmgSinSum, dmgCosSum) / (Math.PI * 2) + 1) % 1;
    const meanV = Math.max(0.15, Math.min(0.85, dmgVSum / dmgWeightSum));
    remotePacingSite = { u: (meanU + 0.5) % 1, v: 0.14 };
    rimPacingSite = { u: (meanU + 0.12) % 1, v: meanV };
  }

  return {
    caseId,
    cols,
    rows,
    sliceCount: slices.length,
    labelMap,
    damageFraction,
    noReflowFractionPerCell,
    myocardiumVoxels,
    infarctVoxels,
    noReflowVoxels,
    scarCellCount,
    borderCellCount,
    noReflowCellCount,
    rimPacingSite,
    remotePacingSite,
    narrowChannelCellCount,
  };
}

/**
 * Materializes a slice-by-slice unwrapped EMIDEC polar map directly into an
 * executable `EpTissueGrid`, preserving sub-AHA-segment contour geometry.
 *
 * Paired experiment design:
 * - `INCLUDE_INSULATOR`: label-4 cells act as non-conductive insulating anchors (`cv = 0`, `noReflowMask = 1`).
 * - `EXCLUDE_INSULATOR`: identical spatial footprint, except label-4 cells remain slow-conducting border-zone tissue.
 */
export function buildPolarTissueGrid(
  unwrap: PolarUnwrapResult,
  mode: 'EXCLUDE_INSULATOR' | 'INCLUDE_INSULATOR',
  options?: PolarUnwrapOptions,
): EpTissueGrid {
  const { cols, rows } = unwrap;
  const cellCount = cols * rows;
  const baselineCv = options?.baselineCvCmS ?? 68;
  const baselineErp = options?.baselineErpMs ?? 225;
  const baselineApd90 = options?.baselineApd90Ms ?? 265;
  const borderCv = options?.borderCvCmS ?? 18;
  const borderErp = options?.borderErpMs ?? 285;
  const fiberAnisotropyRatio = Math.max(1, Math.min(4, options?.fiberAnisotropyRatio ?? 1.0));
  const fiberAngleDeg = options?.fiberAngleDeg ?? 28;
  const threshold = options?.labelThresholdFraction ?? 0.12;

  const tissue: EpTissueType[] = new Array(cellCount).fill('HEALTHY');
  const cvCmS = new Float32Array(cellCount).fill(baselineCv);
  const voltageMv = new Float32Array(cellCount).fill(3.2);
  const erpMs = new Float32Array(cellCount).fill(baselineErp);
  const apd90Ms = new Float32Array(cellCount).fill(baselineApd90);
  const noReflowMask = new Uint8Array(cellCount);

  for (let i = 0; i < cellCount; i += 1) {
    const label = unwrap.labelMap[i];
    const dmg = unwrap.damageFraction[i];
    if (label === 4) {
      if (mode === 'INCLUDE_INSULATOR') {
        tissue[i] = 'SCAR_CORE';
        cvCmS[i] = 0;
        voltageMv[i] = 0.14;
        erpMs[i] = 9999;
        apd90Ms[i] = 0;
        noReflowMask[i] = 1;
      } else {
        tissue[i] = 'BORDER_ZONE';
        cvCmS[i] = borderCv;
        voltageMv[i] = 0.80;
        erpMs[i] = borderErp;
        apd90Ms[i] = borderErp + 35;
      }
    } else if (label === 3) {
      tissue[i] = 'SCAR_CORE';
      cvCmS[i] = 0;
      voltageMv[i] = 0.24;
      erpMs[i] = 9999;
      apd90Ms[i] = 0;
    } else if (dmg >= threshold) {
      // Smooth damage-proportional border-zone slowing
      const severity = Math.min(1, dmg / 0.45);
      tissue[i] = 'BORDER_ZONE';
      cvCmS[i] = Math.max(borderCv * 0.78, baselineCv - severity * (baselineCv - borderCv));
      voltageMv[i] = Math.max(0.72, 2.2 - severity * 1.35);
      erpMs[i] = baselineErp + severity * (borderErp - baselineErp);
      apd90Ms[i] = erpMs[i] + 35;
    }
  }

  const armTag = mode === 'INCLUDE_INSULATOR' ? 'polar-mvo-on' : 'polar-matched-ctrl';
  const config: EpSubstrateConfig = {
    schemaVersion: 'bdcmr-ep-substrate/v1',
    id: `emidec-${unwrap.caseId.toLowerCase()}-${armTag}`,
    title: `EMIDEC ${unwrap.caseId} · Slice-Unwrapped (${mode === 'INCLUDE_INSULATOR' ? 'MVO On' : 'Control'})`,
    description: `Direct slice-by-slice polar unwrap of ${unwrap.sliceCount} short-axis MRI slices (${unwrap.infarctVoxels} infarct, ${unwrap.noReflowVoxels} no-reflow voxels, ${unwrap.narrowChannelCellCount} narrow channel cells).`,
    provenance: 'EMIDEC_MASK',
    sourceId: `emidec-polar:${unwrap.caseId}`,
    cols,
    rows,
    baselineCvCmS: baselineCv,
    baselineErpMs: baselineErp,
    baselineApd90Ms: baselineApd90,
    defaultPacingSite: unwrap.rimPacingSite,
    s1CycleLengthMs: 650,
    s2CouplingMs: 270,
    fiberAnisotropyRatio,
    fiberAngleDeg,
    regions: [],
    notes: [
      'Direct slice-by-slice polar projection preserves sub-AHA-segment contour geometry and surviving narrow channels.',
      'No MRI image intensities or patient identifiers are retained.',
    ],
    limitations: [
      'Short-axis 2D-manifold projection collapses transmural wall thickness (subendocardial vs. subepicardial layers).',
      'Conduction velocities, refractory periods, and helical fiber orientations are literature-inspired synthetic defaults.',
      'Simulation-only hypothesis-generating research output—not for clinical diagnosis or ablation guidance.',
    ],
  };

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
    ablatedIndices: new Set<number>(),
    bioMeshActive: false,
    fiberAnisotropyRatio,
    fiberAngleDeg,
  };
}
