import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertSameNiftiGrid,
  buildLabelSurface,
  pairNiftiFiles,
  parseNiftiBuffer,
  readNiftiFile,
  summarizeEmidecMask,
} from '../src/services/miResearch/niftiVolume';

const makeNifti = (
  dimensions: readonly [number, number, number],
  values: readonly number[],
  options: { datatype?: number; voxelSpacing?: readonly [number, number, number]; timePoints?: number } = {},
): ArrayBuffer => {
  const datatype = options.datatype ?? 2;
  const bytesPerVoxel = datatype === 2 ? 1 : datatype === 4 || datatype === 512 ? 2 : 4;
  const buffer = new ArrayBuffer(352 + values.length * bytesPerVoxel);
  const view = new DataView(buffer);
  view.setInt32(0, 348, true);
  view.setInt16(40, options.timePoints ? 4 : 3, true);
  dimensions.forEach((value, index) => view.setInt16(42 + index * 2, value, true));
  if (options.timePoints) view.setInt16(48, options.timePoints, true);
  view.setInt16(70, datatype, true);
  view.setInt16(72, bytesPerVoxel * 8, true);
  const spacing = options.voxelSpacing ?? [1, 1, 1];
  view.setFloat32(76, 1, true);
  spacing.forEach((value, index) => view.setFloat32(80 + index * 4, value, true));
  view.setFloat32(108, 352, true);
  view.setFloat32(112, 1, true);
  view.setFloat32(116, 0, true);
  view.setUint8(123, 2);
  view.setInt16(254, 1, true);
  view.setFloat32(280, spacing[0], true);
  view.setFloat32(300, spacing[1], true);
  view.setFloat32(320, spacing[2], true);
  view.setUint8(344, 'n'.charCodeAt(0));
  view.setUint8(345, '+'.charCodeAt(0));
  view.setUint8(346, '1'.charCodeAt(0));
  values.forEach((value, index) => {
    const offset = 352 + index * bytesPerVoxel;
    if (datatype === 2) view.setUint8(offset, value);
    else if (datatype === 4) view.setInt16(offset, value, true);
    else if (datatype === 512) view.setUint16(offset, value, true);
    else view.setFloat32(offset, value, true);
  });
  return buffer;
};

test('parses a 3D NIfTI-1 image and preserves voxel spacing and data', () => {
  const volume = parseNiftiBuffer(
    makeNifti([2, 2, 2], [0, 1, 2, 3, 4, 5, 6, 7], { voxelSpacing: [1.25, 1.25, 8] }),
    'case.nii',
  );
  assert.deepEqual(volume.dimensions, [2, 2, 2]);
  assert.deepEqual(volume.spacingMm, [1.25, 1.25, 8]);
  assert.deepEqual([...volume.values], [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(volume.spatialUnits, 'millimeters');
  assert.equal(volume.affineSource, 'sform');
  assert.equal(volume.affineCode, 1);
  assert.equal(volume.sourceName, 'case.nii');
});

test('marks pixdim-only orientation as insufficient for anatomical projection', () => {
  const buffer = makeNifti([2, 2, 2], Array(8).fill(2));
  const header = new DataView(buffer);
  header.setInt16(252, 0, true);
  header.setInt16(254, 0, true);
  const volume = parseNiftiBuffer(buffer, 'without-spatial-form.nii');
  assert.equal(volume.affineSource, 'pixdim');
  assert.equal(volume.affineCode, 0);
});

test('reads locally selected gzip-compressed NIfTI files', async () => {
  const source = makeNifti([1, 1, 2], [12, 24]);
  const compressedStream = new Blob([source]).stream().pipeThrough(new CompressionStream('gzip'));
  const compressed = await new Response(compressedStream).blob();
  const file = new File([compressed], 'case.nii.gz');
  const volume = await readNiftiFile(file);
  assert.deepEqual([...volume.values], [12, 24]);
});

test('rejects unsupported dimensions, paired NIfTI files, and truncated voxel data', () => {
  const fourDimensional = makeNifti([2, 2, 2], Array(8).fill(0), { timePoints: 2 });
  assert.throws(() => parseNiftiBuffer(fourDimensional, 'series.nii'), /4D\/time-series/);

  const pairedFile = makeNifti([1, 1, 1], [0]);
  new Uint8Array(pairedFile)[344] = 'n'.charCodeAt(0);
  new Uint8Array(pairedFile)[345] = 'i'.charCodeAt(0);
  new Uint8Array(pairedFile)[346] = '1'.charCodeAt(0);
  assert.throws(() => parseNiftiBuffer(pairedFile, 'paired.hdr'), /single-file NIfTI/);

  const truncated = makeNifti([1, 1, 1], [1]).slice(0, 352);
  assert.throws(() => parseNiftiBuffer(truncated, 'truncated.nii'), /truncated or has an invalid offset/);
});

test('checks image-mask grid agreement and counts EMIDEC label values', () => {
  const image = parseNiftiBuffer(makeNifti([2, 2, 2], Array(8).fill(10)), 'image.nii');
  const mask = parseNiftiBuffer(makeNifti([2, 2, 2], [0, 1, 2, 3, 4, 2, 3, 4]), 'mask.nii');
  assert.doesNotThrow(() => assertSameNiftiGrid(image, mask));
  assert.deepEqual(summarizeEmidecMask(mask), { 0: 1, 1: 1, 2: 2, 3: 2, 4: 2 });

  const mismatched = parseNiftiBuffer(makeNifti([2, 2, 2], Array(8).fill(0), { voxelSpacing: [2, 1, 1] }), 'wrong-grid.nii');
  assert.throws(() => assertSameNiftiGrid(image, mismatched), /spatial transforms do not match/);
  const noInfarct = parseNiftiBuffer(makeNifti([2, 2, 2], Array(8).fill(2)), 'no-infarct.nii');
  assert.deepEqual(summarizeEmidecMask(noInfarct), { 0: 0, 1: 0, 2: 8, 3: 0, 4: 0 });
});

test('builds a spatial 3D surface for an infarct label', () => {
  const mask = parseNiftiBuffer(
    makeNifti([2, 2, 2], [3, 0, 0, 0, 0, 0, 0, 0], { voxelSpacing: [1, 1, 3] }),
    'mask.nii',
  );
  const surface = buildLabelSurface(mask, 3);
  assert.equal(surface.label, 3);
  assert.equal(surface.positions.length, 6 * 6 * 3);
  assert.ok([...surface.positions].some((coordinate) => coordinate !== 0));
});

test('pairs multi-case image and mask files by exact case basename', () => {
  const imageFiles = [
    new File([], 'case_02.nii.gz'),
    new File([], 'case_01.nii'),
    new File([], 'unmatched.nii'),
  ];
  const maskFiles = [
    new File([], 'CASE_01.nii.gz'),
    new File([], 'case_02.nii'),
    new File([], 'mask_only.nii'),
  ];
  const pairing = pairNiftiFiles(imageFiles, maskFiles);
  assert.deepEqual(pairing.pairs.map((pair) => pair.id), ['case_01', 'case_02']);
  assert.deepEqual(pairing.unmatchedImageNames, ['unmatched.nii']);
  assert.deepEqual(pairing.unmatchedMaskNames, ['mask_only.nii']);
  assert.deepEqual(pairing.duplicateNames, []);
});
