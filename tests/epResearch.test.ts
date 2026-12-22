import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EP_SUBSTRATE_PRESETS,
  NIEDERER_2011_SPEC,
  buildInsulatorMatchedControl,
  buildPairedEmidecSubstrates,
  buildPolarTissueGrid,
  buildTissueGrid,
  checkPdeStability,
  compareActivationTimesAgainstReference,
  compareModeledMetricToExternalSummary,
  comparePairedSubstrates,
  computeAnisotropicEdgeCv,
  computeIsochronalMap,
  computeSubstrateMetrics,
  generateLatinHypercube,
  getNeighbors,
  runMitchellSchaeffer2DSlab,
  runMonteCarloSensitivity,
  runPdeMeshConvergenceStudy,
  runSobolGlobalSensitivity,
  spearmanRankCorrelation,
  unwrapEmidecMaskToPolarGrid,
} from '../src/services/ep';
import type { AhaSegmentProjection } from '../src/services/miResearch/ahaSegmentProjection';
import type { NiftiVolume } from '../src/services/miResearch/niftiVolume';

function makeSampleAhaProjection(): AhaSegmentProjection {
  return {
    schemaVersion: 1,
    regionScheme: 'AHA_17_LV',
    infarctVoxels: 940,
    noReflowVoxels: 260,
    segments: Array.from({ length: 17 }, (_, i) => {
      const id = (i + 1) as AhaSegmentProjection['segments'][number]['segmentId'];
      if (id === 7) return { segmentId: id, infarctVoxels: 420, noReflowVoxels: 160 };
      if (id === 8) return { segmentId: id, infarctVoxels: 310, noReflowVoxels: 100 };
      if (id === 13) return { segmentId: id, infarctVoxels: 210, noReflowVoxels: 0 };
      return { segmentId: id, infarctVoxels: 0, noReflowVoxels: 0 };
    }),
  };
}

test('helical fiber anisotropy is symmetric, alters activation time, and stays isotropic at r=1.0', () => {
  const normal = EP_SUBSTRATE_PRESETS.find((p) => p.id === 'normal-sinus')!;
  const isoGrid = buildTissueGrid(normal, [], false, { fiberAnisotropyRatio: 1.0 });
  const anisoGrid = buildTissueGrid(normal, [], false, { fiberAnisotropyRatio: 2.8, fiberAngleDeg: 18 });

  const isoMap = computeIsochronalMap(isoGrid, normal.defaultPacingSite);
  const anisoMap = computeIsochronalMap(anisoGrid, normal.defaultPacingSite);

  assert.equal(isoGrid.fiberAnisotropyRatio, 1.0);
  assert.equal(anisoGrid.fiberAnisotropyRatio, 2.8);
  assert.notEqual(isoMap.totalActivationTimeMs, anisoMap.totalActivationTimeMs);

  // Verify undirected symmetry cv(u -> v) === cv(v -> u)
  const uIdx = 10 * normal.cols + 12;
  const edgeForward = getNeighbors(uIdx, normal.cols, normal.rows).find((e) => e.dc === 1 && e.dr === 1)!;
  const edgeReverse = getNeighbors(edgeForward.index, normal.cols, normal.rows).find((e) => e.index === uIdx)!;
  const cvForward = computeAnisotropicEdgeCv(64, 58, uIdx, edgeForward, normal.cols, normal.rows, 2.5, 28);
  const cvReverse = computeAnisotropicEdgeCv(58, 64, edgeForward.index, edgeReverse, normal.cols, normal.rows, 2.5, 28);
  assert.ok(Math.abs(cvForward - cvReverse) < 1e-9, `expected symmetric CV, got ${cvForward} vs ${cvReverse}`);

  // Verify longitudinal / transverse ratio equals requested ratio r along fiber angle = 0
  const horizEdge = getNeighbors(uIdx, normal.cols, normal.rows).find((e) => e.dr === 0 && e.dc === 1)!;
  const vertEdge = getNeighbors(uIdx, normal.cols, normal.rows).find((e) => e.dr === 1 && e.dc === 0)!;
  const midV = (Math.floor(uIdx / normal.cols) / (normal.rows - 1) - 0.5) * 16;
  const cvLong = computeAnisotropicEdgeCv(60, 60, uIdx, horizEdge, normal.cols, normal.rows, 3.0, -midV);
  const cvTrans = computeAnisotropicEdgeCv(60, 60, uIdx, vertEdge, normal.cols, normal.rows, 3.0, -midV);
  assert.ok(Math.abs(cvLong / cvTrans - 3.0) < 0.08, `expected ~3.0x ratio, got ${cvLong / cvTrans}`);
});

test('EMIDEC AHA-17 adapter creates paired matched-control vs. no-reflow insulating substrates', () => {
  const projection = makeSampleAhaProjection();
  const paired = buildPairedEmidecSubstrates('P001', projection, { myocardiumVoxels: 6200 });

  assert.equal(paired.caseId, 'P001');
  assert.equal(paired.totalInfarctVoxels, 940);
  assert.equal(paired.noReflowVoxels, 260);
  assert.deepEqual(paired.affectedSegmentIds, [7, 8, 13]);
  assert.equal(paired.infarctOnly.provenance, 'EMIDEC_MASK');
  assert.equal(paired.infarctPlusNoReflow.provenance, 'EMIDEC_MASK');
  assert.equal(paired.infarctOnly.regions.length, paired.infarctPlusNoReflow.regions.length);

  const ctrlGrid = buildTissueGrid(paired.infarctOnly);
  const mvoGrid = buildTissueGrid(paired.infarctPlusNoReflow);
  const ctrlMetrics = computeSubstrateMetrics(ctrlGrid, computeIsochronalMap(ctrlGrid, paired.infarctOnly.defaultPacingSite));
  const mvoMetrics = computeSubstrateMetrics(mvoGrid, computeIsochronalMap(mvoGrid, paired.infarctPlusNoReflow.defaultPacingSite));

  assert.equal(ctrlMetrics.noReflowFraction, 0);
  assert.ok((mvoMetrics.noReflowFraction ?? 0) > 0, 'MVO arm should tag no-reflow insulating anchor cells');
  assert.ok(mvoMetrics.scarFraction >= ctrlMetrics.scarFraction, 'MVO arm should have at least as much non-conductive scar core');
});

test('Monte Carlo sensitivity sweep is deterministic and produces ordered quantiles and valid Spearman correlations', () => {
  const preset = EP_SUBSTRATE_PRESETS.find((p) => p.id === 'border-zone-vt')!;
  const runA = runMonteCarloSensitivity(preset, { trials: 18, seed: 4242, baselineAnisotropyRatio: 2.0 });
  const runB = runMonteCarloSensitivity(preset, { trials: 18, seed: 4242, baselineAnisotropyRatio: 2.0 });

  assert.deepEqual(runA, runB);
  const tat = runA.totalActivationTimeMs;
  assert.ok(tat.min <= tat.p5 && tat.p5 <= tat.p25 && tat.p25 <= tat.median && tat.median <= tat.p75 && tat.p75 <= tat.p95 && tat.p95 <= tat.max);
  assert.equal(runA.sensitivityDrivers.length, 5);
  for (const driver of runA.sensitivityDrivers) {
    assert.ok(driver.spearmanRhoTat >= -1 && driver.spearmanRhoTat <= 1);
    assert.ok(driver.spearmanRhoIsthmus >= -1 && driver.spearmanRhoIsthmus <= 1);
  }

  assert.equal(spearmanRankCorrelation([1, 2, 3, 4, 5], [10, 20, 30, 40, 50]), 1);
  assert.equal(spearmanRankCorrelation([1, 2, 3, 4, 5], [50, 40, 30, 20, 10]), -1);
});

test('Common Random Numbers paired comparison isolates insulating core impact deterministically', () => {
  const preset = EP_SUBSTRATE_PRESETS.find((p) => p.id === 'border-zone-vt')!;
  const matchedCtrl = buildInsulatorMatchedControl(preset);
  const cmp = comparePairedSubstrates(matchedCtrl, preset, { trials: 16, seed: 99, baselineAnisotropyRatio: 1.8 });

  assert.equal(cmp.schemaVersion, 'bdcmr-ep-paired-comparison/v1');
  assert.equal(cmp.trials, 16);
  assert.ok(
    Math.abs(cmp.deltaTatMs.fractionPositive + cmp.deltaTatMs.fractionNegative + cmp.deltaTatMs.fractionZero - 1) < 0.01,
  );
  assert.ok(cmp.interventionBaselineTatMs !== cmp.controlBaselineTatMs || cmp.deltaSlowZones.pointDelta !== 0 || cmp.deltaIsthmusIndex.pointDelta !== 0);
});

test('Stage 1b polar unwrap preserves slice-level label-4 no-reflow anchors vs matched control', () => {
  const width = 24;
  const height = 24;
  const depth = 5;
  const values = new Float32Array(width * height * depth);
  const cx = 12;
  const cy = 12;
  for (let z = 0; z < depth; z += 1) {
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const r = Math.hypot(x - cx, y - cy);
        if (r < 5 || r > 9) continue;
        const idx = z * width * height + y * width + x;
        if (x >= 13 && y >= 10 && y <= 14) {
          values[idx] = z === 2 && y === 12 ? 4 : 3; // embedded no-reflow core inside infarct
        } else {
          values[idx] = 2;
        }
      }
    }
  }
  const volume: NiftiVolume = {
    sourceName: 'synthetic-polar.nii.gz',
    dimensions: [width, height, depth],
    affine: [1.5, 0, 0, 0, 0, 1.5, 0, 0, 0, 0, 8, 0, 0, 0, 0, 1],
    affineSource: 'sform',
    affineCode: 1,
    spacingMm: [1.5, 1.5, 8],
    spatialUnits: 'millimeters',
    values,
    displayRange: [0, 4],
  };

  const unwrap = unwrapEmidecMaskToPolarGrid('SYN01', volume);
  assert.equal(unwrap.sliceCount, 5);
  assert.ok(unwrap.infarctVoxels > 0);
  assert.ok(unwrap.noReflowVoxels > 0);
  assert.ok(unwrap.noReflowCellCount > 0);

  const ctrlGrid = buildPolarTissueGrid(unwrap, 'EXCLUDE_INSULATOR');
  const mvoGrid = buildPolarTissueGrid(unwrap, 'INCLUDE_INSULATOR');
  assert.equal(ctrlGrid.noReflowMask.reduce((a, b) => a + b, 0), 0);
  assert.ok(mvoGrid.noReflowMask.reduce((a, b) => a + b, 0) > 0);
});

test('Stage 2b Mitchell-Schaeffer monodomain PDE checks CFL stability, converges across meshes, and propagates in 2D', () => {
  const stable = checkPdeStability(1.0, 1.0, 0.1, 0.18, 0.045);
  const unstable = checkPdeStability(0.5, 0.5, 2.0, 0.18, 0.045);
  assert.equal(stable.isStable, true);
  assert.equal(unstable.isStable, false);

  const conv = runPdeMeshConvergenceStudy();
  assert.equal(conv.points.length, 3);
  assert.equal(conv.converged, true);
  assert.ok(conv.points[2].conductionVelocityCmS > 25 && conv.points[2].apd90Ms > 180);

  const cols = 16;
  const rows = 12;
  const mask = new Float32Array(cols * rows).fill(1.0);
  mask[5 * cols + 7] = 0;
  mask[6 * cols + 7] = 0;
  const slab = runMitchellSchaeffer2DSlab({
    cols,
    rows,
    dxMm: 1.5,
    diffusivityScaleMask: mask,
    stimulusIndices: [5 * cols + 2, 6 * cols + 2],
    durationMs: 120,
  });
  assert.equal(slab.stability.isStable, true);
  assert.ok(slab.activatedFraction > 0.7);
  assert.ok(slab.totalActivationTimeMs > 10);
});

test('Stage 3b Latin Hypercube is stratified and Sobol global sensitivity is deterministic', () => {
  const lhs = generateLatinHypercube(10, 4, 1234);
  assert.equal(lhs.length, 10);
  for (let d = 0; d < 4; d += 1) {
    const strata = new Set(lhs.map((row) => Math.floor(row[d] * 10)));
    assert.equal(strata.size, 10, `dimension ${d} should cover all 10 equal strata`);
  }

  const preset = EP_SUBSTRATE_PRESETS[0];
  const sA = runSobolGlobalSensitivity(preset, { baseSamplesN: 10, seed: 77 });
  const sB = runSobolGlobalSensitivity(preset, { baseSamplesN: 10, seed: 77 });
  assert.deepEqual(sA, sB);
  assert.equal(sA.totalModelEvaluations, 60);
  for (const idx of sA.indices) {
    assert.ok(idx.firstOrderSi >= 0 && idx.firstOrderSi <= 1);
    assert.ok(idx.totalOrderSTi >= 0 && idx.totalOrderSTi <= 1);
  }
});

test('Stage 5 external validation harness computes exact error metrics without fabricated references', () => {
  assert.equal(NIEDERER_2011_SPEC.requiredExternalStatus, 'PENDING_EXTERNAL_OPENCARP_RUN');
  const cmp = compareActivationTimesAgainstReference('unit-ref', [10, 20, 30, 40], [11, 22, 30, 39]);
  assert.equal(cmp.sampleCount, 4);
  assert.equal(cmp.maeMs, 1);
  assert.equal(cmp.status, 'WITHIN_5MS_TOLERANCE');
  assert.ok(cmp.pearsonR > 0.99);

  const ecgCmp = compareModeledMetricToExternalSummary({
    externalDatasetName: 'PTB-XL (user-supplied)',
    metricName: 'QRS duration (ms)',
    modeledMedian: 98,
    externalMedian: 92,
  });
  assert.ok(ecgCmp.relativeGapPct > 6 && ecgCmp.relativeGapPct < 7);
});

