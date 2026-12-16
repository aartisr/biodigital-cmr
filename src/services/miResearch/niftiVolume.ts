export type NiftiSpatialUnits = 'unknown' | 'meters' | 'millimeters' | 'microns';
export type NiftiAffineSource = 'sform' | 'qform' | 'pixdim';

export interface NiftiVolume {
  readonly sourceName: string;
  readonly dimensions: readonly [number, number, number];
  readonly affine: readonly number[];
  readonly affineSource: NiftiAffineSource;
  readonly affineCode: number;
  readonly spacingMm: readonly [number, number, number];
  readonly spatialUnits: NiftiSpatialUnits;
  readonly values: Float32Array;
  readonly displayRange: readonly [number, number];
}

export interface NiftiFilePair {
  readonly id: string;
  readonly imageFile: File;
  readonly maskFile: File;
}

export interface NiftiFilePairing {
  readonly pairs: readonly NiftiFilePair[];
  readonly unmatchedImageNames: readonly string[];
  readonly unmatchedMaskNames: readonly string[];
  readonly duplicateNames: readonly string[];
}

const MAX_VOXELS = 5_000_000;
const MAX_NIFTI_BYTES = 352 + MAX_VOXELS * 8;
const MAX_SURFACE_FACES = 250_000;

const fail = (message: string): never => {
  throw new Error(message);
};

const readString = (view: DataView, offset: number, length: number): string =>
  Array.from({ length }, (_, index) => String.fromCharCode(view.getUint8(offset + index))).join('');

const unitInfo = (code: number): { name: NiftiSpatialUnits; factor: number } => {
  switch (code & 0x07) {
    case 1: return { name: 'meters', factor: 1000 };
    case 2: return { name: 'millimeters', factor: 1 };
    case 3: return { name: 'microns', factor: 0.001 };
    default: return { name: 'unknown', factor: 1 };
  }
};

const readAffine = (
  view: DataView,
  littleEndian: boolean,
  pixdim: readonly number[],
  unitFactor: number,
): { affine: number[]; source: NiftiAffineSource; code: number } => {
  const sformCode = view.getInt16(254, littleEndian);
  if (sformCode > 0) {
    const affine = [
      view.getFloat32(280, littleEndian), view.getFloat32(284, littleEndian),
      view.getFloat32(288, littleEndian), view.getFloat32(292, littleEndian),
      view.getFloat32(296, littleEndian), view.getFloat32(300, littleEndian),
      view.getFloat32(304, littleEndian), view.getFloat32(308, littleEndian),
      view.getFloat32(312, littleEndian), view.getFloat32(316, littleEndian),
      view.getFloat32(320, littleEndian), view.getFloat32(324, littleEndian),
      0, 0, 0, 1,
    ];
    if (!affine.every(Number.isFinite)) fail('The NIfTI sform transform contains non-finite values.');
    for (const index of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]) affine[index] *= unitFactor;
    return { affine, source: 'sform', code: sformCode };
  }

  const qformCode = view.getInt16(252, littleEndian);
  if (qformCode > 0) {
    let b = view.getFloat32(256, littleEndian);
    let c = view.getFloat32(260, littleEndian);
    let d = view.getFloat32(264, littleEndian);
    if (![b, c, d].every(Number.isFinite)) fail('The NIfTI qform quaternion contains non-finite values.');
    const quaternionLength = b * b + c * c + d * d;
    let a: number;
    if (quaternionLength <= 1) {
      a = Math.sqrt(1 - quaternionLength);
    } else {
      const length = Math.sqrt(quaternionLength);
      b /= length;
      c /= length;
      d /= length;
      a = 0;
    }

    const qfac = pixdim[0] < 0 ? -1 : 1;
    const dx = pixdim[1] * unitFactor;
    const dy = pixdim[2] * unitFactor;
    const dz = pixdim[3] * unitFactor * qfac;
    const r11 = a * a + b * b - c * c - d * d;
    const r12 = 2 * (b * c - a * d);
    const r13 = 2 * (b * d + a * c);
    const r21 = 2 * (b * c + a * d);
    const r22 = a * a + c * c - b * b - d * d;
    const r23 = 2 * (c * d - a * b);
    const r31 = 2 * (b * d - a * c);
    const r32 = 2 * (c * d + a * b);
    const r33 = a * a + d * d - c * c - b * b;
    const affine = [
      r11 * dx, r12 * dy, r13 * dz, view.getFloat32(268, littleEndian) * unitFactor,
      r21 * dx, r22 * dy, r23 * dz, view.getFloat32(272, littleEndian) * unitFactor,
      r31 * dx, r32 * dy, r33 * dz, view.getFloat32(276, littleEndian) * unitFactor,
      0, 0, 0, 1,
    ];
    if (!affine.every(Number.isFinite)) fail('The NIfTI qform transform contains non-finite values.');
    return { affine, source: 'qform', code: qformCode };
  }

  return {
    affine: [
      pixdim[1] * unitFactor, 0, 0, 0,
      0, pixdim[2] * unitFactor, 0, 0,
      0, 0, pixdim[3] * unitFactor, 0,
      0, 0, 0, 1,
    ],
    source: 'pixdim',
    code: 0,
  };
};

const getSpacing = (affine: readonly number[]): [number, number, number] => {
  const spacing: [number, number, number] = [0, 0, 0];
  for (let column = 0; column < 3; column += 1) {
    const x = affine[column];
    const y = affine[4 + column];
    const z = affine[8 + column];
    spacing[column] = Math.hypot(x, y, z);
    if (!Number.isFinite(spacing[column]) || spacing[column] <= 0) {
      fail('The NIfTI voxel spacing must be finite and greater than zero.');
    }
  }
  return spacing;
};

const readValue = (view: DataView, offset: number, datatype: number, littleEndian: boolean): number => {
  switch (datatype) {
    case 2: return view.getUint8(offset);
    case 4: return view.getInt16(offset, littleEndian);
    case 8: return view.getInt32(offset, littleEndian);
    case 16: return view.getFloat32(offset, littleEndian);
    case 64: return view.getFloat64(offset, littleEndian);
    case 256: return view.getInt8(offset);
    case 512: return view.getUint16(offset, littleEndian);
    case 768: return view.getUint32(offset, littleEndian);
    default: return fail(`Unsupported NIfTI datatype code ${datatype}.`);
  }
};

const datatypeBytes = (datatype: number): number => {
  switch (datatype) {
    case 2:
    case 256: return 1;
    case 4:
    case 512: return 2;
    case 8:
    case 16:
    case 768: return 4;
    case 64: return 8;
    default: return fail(`Unsupported NIfTI datatype code ${datatype}.`);
  }
};

const percentileRange = (values: Float32Array): [number, number] => {
  let minimum = Number.POSITIVE_INFINITY;
  let maximum = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum)) {
    fail('The image volume contains no finite voxel values.');
  }
  if (minimum === maximum) return [minimum, maximum];

  const bins = new Uint32Array(4096);
  const range = maximum - minimum;
  for (const value of values) {
    if (!Number.isFinite(value)) continue;
    const bin = Math.min(bins.length - 1, Math.floor(((value - minimum) / range) * bins.length));
    bins[bin] += 1;
  }
  const count = values.length;
  const lowTarget = Math.floor(count * 0.01);
  const highTarget = Math.floor(count * 0.99);
  let cumulative = 0;
  let lowBin = 0;
  let highBin = bins.length - 1;
  let lowFound = false;
  for (let index = 0; index < bins.length; index += 1) {
    cumulative += bins[index];
    if (!lowFound && cumulative > lowTarget) {
      lowBin = index;
      lowFound = true;
    }
    if (cumulative > highTarget) {
      highBin = index;
      break;
    }
  }
  const low = minimum + (lowBin / bins.length) * range;
  const high = minimum + ((highBin + 1) / bins.length) * range;
  return [low, Math.max(low, high)];
};

export const parseNiftiBuffer = (buffer: ArrayBuffer, sourceName: string): NiftiVolume => {
  if (buffer.byteLength < 352) fail(`${sourceName}: file is too small to contain a single-file NIfTI-1 image.`);
  const view = new DataView(buffer);
  const littleEndian = view.getInt32(0, true) === 348;
  if (!littleEndian && view.getInt32(0, false) !== 348) {
    fail(`${sourceName}: expected a NIfTI-1 header (348 bytes). NIfTI-2 is not supported.`);
  }
  if (readString(view, 344, 4) !== 'n+1\u0000') {
    fail(`${sourceName}: expected a single-file NIfTI image (.nii or .nii.gz), not a paired header/data file.`);
  }

  const dimensionCount = view.getInt16(40, littleEndian);
  if (dimensionCount < 3 || dimensionCount > 7) fail(`${sourceName}: expected a 3D NIfTI volume.`);
  const dimensions = [
    view.getInt16(42, littleEndian),
    view.getInt16(44, littleEndian),
    view.getInt16(46, littleEndian),
  ] as const;
  if (dimensions.some((dimension) => dimension <= 0)) fail(`${sourceName}: spatial dimensions must be positive.`);
  for (let dimensionIndex = 4; dimensionIndex <= dimensionCount; dimensionIndex += 1) {
    if (view.getInt16(40 + dimensionIndex * 2, littleEndian) !== 1) {
      fail(`${sourceName}: 4D/time-series volumes are not supported; select a 3D scalar image.`);
    }
  }
  const voxelCount = dimensions[0] * dimensions[1] * dimensions[2];
  if (!Number.isSafeInteger(voxelCount) || voxelCount > MAX_VOXELS) {
    fail(`${sourceName}: volume exceeds the ${MAX_VOXELS.toLocaleString()}-voxel safety limit.`);
  }

  const datatype = view.getInt16(70, littleEndian);
  const bytesPerVoxel = datatypeBytes(datatype);
  if (view.getInt16(72, littleEndian) !== bytesPerVoxel * 8) {
    fail(`${sourceName}: datatype and bit-depth header values do not agree.`);
  }
  const dataOffset = Math.max(352, Math.round(view.getFloat32(108, littleEndian)));
  if (!Number.isFinite(dataOffset) || dataOffset + voxelCount * bytesPerVoxel > buffer.byteLength) {
    fail(`${sourceName}: voxel data is truncated or has an invalid offset.`);
  }

  const slopeValue = view.getFloat32(112, littleEndian);
  const intercept = view.getFloat32(116, littleEndian);
  if (!Number.isFinite(slopeValue) || !Number.isFinite(intercept)) {
    fail(`${sourceName}: intensity scaling values must be finite.`);
  }
  const slope = slopeValue === 0 ? 1 : slopeValue;
  const pixdim = Array.from({ length: 4 }, (_, index) =>
    view.getFloat32(76 + index * 4, littleEndian));
  if (pixdim.slice(1).some((value) => !Number.isFinite(value) || value <= 0)) {
    fail(`${sourceName}: voxel dimensions must be finite and greater than zero.`);
  }
  const units = unitInfo(view.getUint8(123));
  const affineInfo = readAffine(view, littleEndian, pixdim, units.factor);
  const { affine } = affineInfo;
  const spacingMm = getSpacing(affine);
  const values = new Float32Array(voxelCount);
  for (let index = 0; index < voxelCount; index += 1) {
    const value = readValue(view, dataOffset + index * bytesPerVoxel, datatype, littleEndian) * slope + intercept;
    values[index] = value;
  }

  return {
    sourceName,
    dimensions,
    affine,
    affineSource: affineInfo.source,
    affineCode: affineInfo.code,
    spacingMm,
    spatialUnits: units.name,
    values,
    displayRange: percentileRange(values),
  };
};

export const readNiftiFile = async (file: File): Promise<NiftiVolume> => {
  if (file.size > MAX_NIFTI_BYTES) {
    fail(`${file.name}: file exceeds the ${MAX_NIFTI_BYTES.toLocaleString()}-byte safety limit.`);
  }
  const compressed = file.name.toLowerCase().endsWith('.nii.gz');
  let buffer = await file.arrayBuffer();
  if (compressed) {
    if (typeof DecompressionStream === 'undefined') {
      fail('This browser does not support local gzip decompression. Use an uncompressed .nii file.');
    }
    try {
      const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
      const reader = stream.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_NIFTI_BYTES) {
          await reader.cancel();
          fail(`${file.name}: decompressed file exceeds the ${MAX_NIFTI_BYTES.toLocaleString()}-byte safety limit.`);
        }
        chunks.push(value);
      }
      const expanded = new Uint8Array(totalBytes);
      let cursor = 0;
      for (const chunk of chunks) {
        expanded.set(chunk, cursor);
        cursor += chunk.byteLength;
      }
      buffer = expanded.buffer;
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'unknown decompression error';
      fail(`${file.name}: gzip decompression failed (${detail}).`);
    }
  }
  return parseNiftiBuffer(buffer, file.name);
};

export const assertSameNiftiGrid = (image: NiftiVolume, mask: NiftiVolume): void => {
  if (image.dimensions.some((dimension, index) => dimension !== mask.dimensions[index])) {
    fail('Image and mask dimensions do not match. No resampling is performed.');
  }
  if (image.affine.some((value, index) => Math.abs(value - mask.affine[index]) > 0.01)) {
    fail('Image and mask spatial transforms do not match. No registration or resampling is performed.');
  }
};

export const summarizeEmidecMask = (mask: NiftiVolume): Readonly<Record<number, number>> => {
  const counts: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const value of mask.values) {
    if (!Number.isInteger(value) || value < 0 || value > 4) {
      fail(`Mask contains unsupported label ${value}; expected EMIDEC labels 0 through 4.`);
    }
    counts[value] += 1;
  }
  return counts;
};

const fileKey = (name: string): string => {
  const normalized = name.toLowerCase();
  return normalized.endsWith('.nii.gz')
    ? normalized.slice(0, -7)
    : normalized.endsWith('.nii')
      ? normalized.slice(0, -4)
      : normalized;
};

const filesByKey = (files: readonly File[]): { files: Map<string, File>; duplicates: string[] } => {
  const result = new Map<string, File>();
  const duplicates = new Set<string>();
  for (const file of files) {
    const key = fileKey(file.name);
    if (result.has(key)) duplicates.add(file.name);
    else result.set(key, file);
  }
  for (const duplicate of duplicates) result.delete(fileKey(duplicate));
  return { files: result, duplicates: [...duplicates].sort() };
};

export const pairNiftiFiles = (
  imageFiles: readonly File[],
  maskFiles: readonly File[],
): NiftiFilePairing => {
  const images = filesByKey(imageFiles);
  const masks = filesByKey(maskFiles);
  const imageKeys = [...images.files.keys()].sort((first, second) => first.localeCompare(second));
  const pairs = imageKeys.flatMap((id): NiftiFilePair[] => {
    const imageFile = images.files.get(id);
    const maskFile = masks.files.get(id);
    return imageFile && maskFile ? [{ id, imageFile, maskFile }] : [];
  });
  const pairedKeys = new Set(pairs.map((pair) => pair.id));
  return {
    pairs,
    unmatchedImageNames: [...images.files.entries()]
      .filter(([id]) => !pairedKeys.has(id))
      .map(([, file]) => file.name)
      .sort(),
    unmatchedMaskNames: [...masks.files.entries()]
      .filter(([id]) => !pairedKeys.has(id))
      .map(([, file]) => file.name)
      .sort(),
    duplicateNames: [...new Set([...images.duplicates, ...masks.duplicates])].sort(),
  };
};

export interface LabelSurface {
  readonly label: number;
  readonly positions: Float32Array;
}

const faceCorners: readonly (readonly (readonly [number, number, number])[])[] = [
  [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]],
  [[-1, -1, 1], [-1, 1, 1], [1, 1, 1], [1, -1, 1]],
  [[-1, -1, -1], [-1, -1, 1], [1, -1, 1], [1, -1, -1]],
  [[-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]],
  [[-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]],
  [[1, -1, -1], [1, -1, 1], [1, 1, 1], [1, 1, -1]],
];
const faceNeighbors: readonly (readonly [number, number, number])[] = [
  [0, 0, -1], [0, 0, 1], [0, -1, 0], [0, 1, 0], [-1, 0, 0], [1, 0, 0],
];

const transformPoint = (affine: readonly number[], x: number, y: number, z: number) => ({
  x: affine[0] * x + affine[1] * y + affine[2] * z + affine[3],
  y: affine[4] * x + affine[5] * y + affine[6] * z + affine[7],
  z: affine[8] * x + affine[9] * y + affine[10] * z + affine[11],
});

export const buildLabelSurface = (mask: NiftiVolume, label: number): LabelSurface => {
  const [nx, ny, nz] = mask.dimensions;
  const [a, b, c] = mask.dimensions;
  const corners = [0, 1].flatMap((xSide) => [0, 1].flatMap((ySide) => [0, 1].map((zSide) =>
    transformPoint(
      mask.affine,
      (xSide ? a : 0) - 0.5,
      (ySide ? b : 0) - 0.5,
      (zSide ? c : 0) - 0.5,
    ))));
  const center = {
    x: (Math.min(...corners.map((point) => point.x)) + Math.max(...corners.map((point) => point.x))) / 2,
    y: (Math.min(...corners.map((point) => point.y)) + Math.max(...corners.map((point) => point.y))) / 2,
    z: (Math.min(...corners.map((point) => point.z)) + Math.max(...corners.map((point) => point.z))) / 2,
  };
  const positions: number[] = [];
  let faceCount = 0;
  const idx = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  const addFace = (x: number, y: number, z: number, face: number) => {
    const points = faceCorners[face].map(([ox, oy, oz]) =>
      transformPoint(mask.affine, x + ox * 0.5, y + oy * 0.5, z + oz * 0.5));
    for (const pointIndex of [0, 1, 2, 0, 2, 3]) {
      const point = points[pointIndex];
      positions.push(point.x - center.x, point.y - center.y, point.z - center.z);
    }
  };

  for (let z = 0; z < nz; z += 1) {
    for (let y = 0; y < ny; y += 1) {
      for (let x = 0; x < nx; x += 1) {
        if (mask.values[idx(x, y, z)] !== label) continue;
        for (let face = 0; face < faceNeighbors.length; face += 1) {
          const [dx, dy, dz] = faceNeighbors[face];
          const neighborX = x + dx;
          const neighborY = y + dy;
          const neighborZ = z + dz;
          const neighborLabel = neighborX < 0 || neighborY < 0 || neighborZ < 0
            || neighborX >= nx || neighborY >= ny || neighborZ >= nz
            ? 0
            : mask.values[idx(neighborX, neighborY, neighborZ)];
          if (label === 2 && (neighborLabel === 2 || neighborLabel === 3 || neighborLabel === 4)) continue;
          if (label !== 2 && neighborLabel === label) continue;
          faceCount += 1;
          if (faceCount > MAX_SURFACE_FACES) {
            fail(`Label ${label} surface exceeds the ${MAX_SURFACE_FACES.toLocaleString()}-face safety limit.`);
          }
          addFace(x, y, z, face);
        }
      }
    }
  }
  return { label, positions: new Float32Array(positions) };
};

export const transformVoxelPoint = (
  volume: NiftiVolume,
  x: number,
  y: number,
  z: number,
): { x: number; y: number; z: number } => transformPoint(volume.affine, x, y, z);
