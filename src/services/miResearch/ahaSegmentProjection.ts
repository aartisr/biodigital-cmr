import type { NiftiVolume } from './niftiVolume';

export type Aha17SegmentId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 | 17;

export interface AhaSegmentVoxelCount {
  readonly segmentId: Aha17SegmentId;
  readonly infarctVoxels: number;
  readonly noReflowVoxels: number;
}

export interface AhaSegmentProjection {
  readonly schemaVersion: 1;
  readonly regionScheme: 'AHA_17_LV';
  readonly infarctVoxels: number;
  readonly noReflowVoxels: number;
  readonly segments: readonly AhaSegmentVoxelCount[];
}

interface SliceGeometry {
  readonly z: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly superiorPosition: number;
  readonly rankFromBase: number;
}

type Vector3 = readonly [number, number, number];

const fail = (message: string): never => {
  throw new Error(message);
};

const normalize = (x: number, y: number, z: number): [number, number, number] | null => {
  const length = Math.hypot(x, y, z);
  if (!Number.isFinite(length) || length < 1e-6) return null;
  return [x / length, y / length, z / length];
};

const requireVector = (
  vector: [number, number, number] | null,
  message: string,
): [number, number, number] => {
  if (vector === null) throw new Error(message);
  return vector;
};

const dot = (left: Vector3, right: Vector3): number =>
  left[0] * right[0] + left[1] * right[1] + left[2] * right[2];

const resolveSliceBasis = (affine: readonly number[]) => {
  const xAxis = requireVector(
    normalize(affine[0], affine[4], affine[8]),
    'The NIfTI transform cannot define an in-plane orientation for schematic segment mapping.',
  );
  const yAxis = requireVector(
    normalize(affine[1], affine[5], affine[9]),
    'The NIfTI transform cannot define an in-plane orientation for schematic segment mapping.',
  );

  const normal = requireVector(
    normalize(
      xAxis[1] * yAxis[2] - xAxis[2] * yAxis[1],
      xAxis[2] * yAxis[0] - xAxis[0] * yAxis[2],
      xAxis[0] * yAxis[1] - xAxis[1] * yAxis[0],
    ),
    'The NIfTI transform has a degenerate short-axis plane.',
  );

  const anterior = requireVector(
    normalize(
      -normal[0] * normal[1],
      1 - normal[1] * normal[1],
      -normal[2] * normal[1],
    ),
    'The NIfTI slice plane does not provide a usable anterior direction.',
  );

  const rightProjection = [
    1 - normal[0] * normal[0],
    -normal[1] * normal[0],
    -normal[2] * normal[0],
  ] as const;
  const rightProjectionAlongAnterior = dot(rightProjection, anterior);
  const right = requireVector(
    normalize(
      rightProjection[0] - rightProjectionAlongAnterior * anterior[0],
      rightProjection[1] - rightProjectionAlongAnterior * anterior[1],
      rightProjection[2] - rightProjectionAlongAnterior * anterior[2],
    ),
    'The NIfTI slice plane does not provide a usable left-right direction.',
  );
  if (dot(right, [1, 0, 0]) < 0) {
    return { anterior, right: right.map((value) => -value) as [number, number, number] };
  }
  return { anterior, right };
};

const getSegmentId = (slice: SliceGeometry, sliceCount: number, angle: number): Aha17SegmentId => {
  if (slice.rankFromBase === sliceCount - 1) return 17;

  const relativeLevel = slice.rankFromBase / Math.max(1, sliceCount - 1);
  const ringBase = relativeLevel < 1 / 3 ? 1 : relativeLevel < 2 / 3 ? 7 : 13;
  const sectorCount = ringBase === 13 ? 4 : 6;
  const sectorWidth = (Math.PI * 2) / sectorCount;
  const normalizedAngle = ((angle + sectorWidth / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  const sectorIndex = Math.floor(normalizedAngle / sectorWidth);
  return (ringBase + sectorIndex) as Aha17SegmentId;
};

/**
 * Produces a coarse, non-clinical AHA-style segment summary from EMIDEC labels.
 * The result contains counts only; no image, mask, coordinates, or filename.
 */
export const projectEmidecMaskToAha17 = (mask: NiftiVolume): AhaSegmentProjection => {
  if (mask.affineSource === 'pixdim' || mask.affineCode === 0) {
    fail('Schematic segment projection needs an explicit NIfTI sform or qform; voxel spacing alone does not establish anatomy.');
  }
  const [width, height, depth] = mask.dimensions;
  const basis = resolveSliceBasis(mask.affine);
  const sliceVoxels = width * height;
  const slices: SliceGeometry[] = [];

  for (let z = 0; z < depth; z += 1) {
    let count = 0;
    let sumX = 0;
    let sumY = 0;
    const offset = z * sliceVoxels;
    for (let pixel = 0; pixel < sliceVoxels; pixel += 1) {
      const label = mask.values[offset + pixel];
      if (label !== 2 && label !== 3 && label !== 4) continue;
      count += 1;
      sumX += pixel % width;
      sumY += Math.floor(pixel / width);
    }
    if (count === 0) continue;
    const centerX = sumX / count;
    const centerY = sumY / count;
    const superiorPosition = mask.affine[8] * centerX
      + mask.affine[9] * centerY
      + mask.affine[10] * z
      + mask.affine[11];
    slices.push({ z, centerX, centerY, superiorPosition, rankFromBase: -1 });
  }

  if (slices.length < 3) {
    fail('Schematic segment projection needs myocardium on at least three slices to estimate basal, mid, and apical levels.');
  }

  slices.sort((left, right) => right.superiorPosition - left.superiorPosition);
  const rankByZ = new Map<number, SliceGeometry>();
  slices.forEach((slice, rankFromBase) => {
    rankByZ.set(slice.z, { ...slice, rankFromBase });
  });

  const counts = Array.from({ length: 17 }, (_, index) => ({
    segmentId: (index + 1) as Aha17SegmentId,
    infarctVoxels: 0,
    noReflowVoxels: 0,
  }));
  const [xAxisX, xAxisY, xAxisZ] = [mask.affine[0], mask.affine[4], mask.affine[8]];
  const [yAxisX, yAxisY, yAxisZ] = [mask.affine[1], mask.affine[5], mask.affine[9]];
  let infarctVoxels = 0;
  let noReflowVoxels = 0;

  for (const slice of slices) {
    const offset = slice.z * sliceVoxels;
    for (let pixel = 0; pixel < sliceVoxels; pixel += 1) {
      const label = mask.values[offset + pixel];
      if (label !== 3 && label !== 4) continue;
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      const dx = x - slice.centerX;
      const dy = y - slice.centerY;
      const displacement = [
        xAxisX * dx + yAxisX * dy,
        xAxisY * dx + yAxisY * dy,
        xAxisZ * dx + yAxisZ * dy,
      ] as const;
      const anteriorDistance = dot(displacement, basis.anterior);
      const rightDistance = dot(displacement, basis.right);
      const angle = Math.atan2(-rightDistance, anteriorDistance);
      const segmentId = getSegmentId(rankByZ.get(slice.z)!, slices.length, angle);
      const segment = counts[segmentId - 1];
      if (label === 3) {
        segment.infarctVoxels += 1;
        infarctVoxels += 1;
      } else {
        segment.noReflowVoxels += 1;
        noReflowVoxels += 1;
      }
    }
  }

  return {
    schemaVersion: 1,
    regionScheme: 'AHA_17_LV',
    infarctVoxels,
    noReflowVoxels,
    segments: counts,
  };
};
