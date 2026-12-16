import assert from 'node:assert/strict';
import test from 'node:test';
import { projectEmidecMaskToAha17 } from '../src/services/miResearch/ahaSegmentProjection';
import {
  consumeResearchHeartProjection,
  getSchematicAhaSurfacePosition,
  parseResearchHeartProjection,
  RESEARCH_HEART_PROJECTION_KEY,
  toResearchHeartProjection,
} from '../src/services/miResearch/researchHeartProjection';
import type { NiftiVolume } from '../src/services/miResearch/niftiVolume';

const makeMask = (): NiftiVolume => {
  const [width, height, depth] = [7, 7, 6] as const;
  const values = new Float32Array(width * height * depth);
  for (let z = 0; z < depth; z += 1) {
    const offset = z * width * height;
    values[offset + 3 + width * 5] = 2;
    values[offset + 5 + width * 3] = 2;
    values[offset + 3 + width] = 2;
    values[offset + 1 + width * 3] = 2;
  }
  values[5 * width * height + 3 + width * 5] = 3;
  values[3 * width * height + 3 + width * 5] = 3;
  values[1 * width * height + 3 + width * 5] = 3;
  values[3 + width * 5] = 4;
  return {
    sourceName: 'mask.nii',
    dimensions: [width, height, depth],
    affine: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    affineSource: 'sform',
    affineCode: 1,
    spacingMm: [1, 1, 1],
    spatialUnits: 'millimeters',
    values,
    displayRange: [0, 4],
  };
};

test('projects mask label counts to approximate basal, mid, apical, and apex segments', () => {
  const projection = projectEmidecMaskToAha17(makeMask());
  assert.equal(projection.infarctVoxels, 3);
  assert.equal(projection.noReflowVoxels, 1);
  assert.equal(projection.segments.length, 17);
  assert.equal(projection.segments[0].infarctVoxels, 1);
  assert.equal(projection.segments[6].infarctVoxels, 1);
  assert.equal(projection.segments[12].infarctVoxels, 1);
  assert.equal(projection.segments[16].noReflowVoxels, 1);
  assert.equal(projection.segments.reduce((sum, segment) => sum + segment.infarctVoxels, 0), 3);
});

test('rejects projection without explicit orientation or enough myocardium slices', () => {
  const mask = makeMask();
  assert.throws(
    () => projectEmidecMaskToAha17({ ...mask, affineSource: 'pixdim', affineCode: 0 }),
    /explicit NIfTI sform or qform/,
  );
  assert.throws(
    () => projectEmidecMaskToAha17({
      ...mask,
      dimensions: [7, 7, 2],
      values: mask.values.slice(0, 7 * 7 * 2),
    }),
    /at least three slices/,
  );
});

test('handoff accepts only complete count-only segment summaries', () => {
  const projection = toResearchHeartProjection(projectEmidecMaskToAha17(makeMask()));
  assert.equal(parseResearchHeartProjection(JSON.parse(JSON.stringify(projection)))?.infarctVoxels, 3);
  const parsedWithExtraData = parseResearchHeartProjection({ ...projection, filename: 'must-not-cross.nii' });
  assert.ok(parsedWithExtraData);
  assert.equal('filename' in parsedWithExtraData, false);
  assert.equal(parseResearchHeartProjection({ ...projection, infarctVoxels: 4 }), null);
  assert.equal(parseResearchHeartProjection({
    ...projection,
    segments: projection.segments.map((segment, index) => index === 1
      ? { ...segment, segmentId: projection.segments[0].segmentId }
      : segment),
  }), null);

  let storedValue: string | null = JSON.stringify(projection);
  const handoff = consumeResearchHeartProjection('?researchProjection=1', {
    getItem: (key) => key === RESEARCH_HEART_PROJECTION_KEY ? storedValue : null,
    removeItem: (key) => { if (key === RESEARCH_HEART_PROJECTION_KEY) storedValue = null; },
  });
  assert.equal(handoff.requested, true);
  assert.equal(handoff.projection?.noReflowVoxels, 1);
  assert.equal(storedValue, null);
  assert.equal(consumeResearchHeartProjection('', { getItem: () => null, removeItem: () => {} }).requested, false);
});

test('handoff carries validated details for the selected local EMIDEC case', () => {
  const projection = projectEmidecMaskToAha17(makeMask());
  const patientDetails = {
    caseId: 'N014',
    fields: [
      { label: 'Age', value: '66' },
      { label: 'Tobacco', value: '2' },
    ],
  };
  const handoff = toResearchHeartProjection(projection, patientDetails);
  const parsed = parseResearchHeartProjection(JSON.parse(JSON.stringify(handoff)));

  assert.equal(parsed?.patientDetails?.caseId, 'N014');
  assert.equal(parsed?.patientDetails?.fields.length, 2);
  const parsedWithExtraCaseData = parseResearchHeartProjection({
    ...handoff,
    patientDetails: { ...patientDetails, sourceFile: 'must-not-cross.txt' },
  });
  assert.ok(parsedWithExtraCaseData?.patientDetails);
  assert.equal('sourceFile' in parsedWithExtraCaseData.patientDetails, false);
  assert.equal(parseResearchHeartProjection({
    ...handoff,
    patientDetails: { caseId: 'N014', fields: [{ label: '', value: '66' }] },
  }), null);
});

test('schematic surface positions cover basal, mid, apical, and apical-cap levels', () => {
  assert.equal(getSchematicAhaSurfacePosition(1).uNorm, 0.25);
  assert.equal(getSchematicAhaSurfacePosition(4).uNorm, 0.75);
  assert.equal(getSchematicAhaSurfacePosition(1).vNorm, 0.24);
  assert.equal(getSchematicAhaSurfacePosition(7).vNorm, 0.48);
  assert.equal(getSchematicAhaSurfacePosition(13).vNorm, 0.70);
  assert.deepEqual(getSchematicAhaSurfacePosition(17), { uNorm: 0.25, vNorm: 0.88 });
});
