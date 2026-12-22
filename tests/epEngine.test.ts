import assert from 'node:assert/strict';
import test from 'node:test';
import { PATIENT_COHORTS } from '../src/config/patientCohorts';
import {
  DEFAULT_EP_PROBES,
  EP_SUBSTRATE_PRESETS,
  EpWaveSimulator,
  addAblationLesion,
  buildEpAnalysisArtifact,
  buildSubstrateFromPatientProfile,
  buildTissueGrid,
  computeIsochronalMap,
  computeSubstrateMetrics,
  epArtifactToCsv,
  parseCustomEpSubstrateJson,
} from '../src/services/ep';

test('normal healthy substrate has smooth activation and no slow-zone isthmus', () => {
  const normal = EP_SUBSTRATE_PRESETS.find((p) => p.id === 'normal-sinus')!;
  const grid = buildTissueGrid(normal);
  const iso = computeIsochronalMap(grid, normal.defaultPacingSite);
  const metrics = computeSubstrateMetrics(grid, iso);

  assert.equal(iso.activationRatio, 1);
  assert.equal(iso.blockedCellCount, 0);
  assert.equal(iso.slowZoneCount, 0);
  assert.ok(metrics.totalActivationTimeMs > 80 && metrics.totalActivationTimeMs < 320);
  assert.equal(metrics.isthmusRiskIndex, 0);
});

test('border-zone VT substrate slows conduction and elevates vulnerability vs. Bio-Mesh bridging', () => {
  const preset = EP_SUBSTRATE_PRESETS.find((p) => p.id === 'border-zone-vt')!;
  const nativeGrid = buildTissueGrid(preset, [], false);
  const nativeIso = computeIsochronalMap(nativeGrid, preset.defaultPacingSite);
  const nativeMetrics = computeSubstrateMetrics(nativeGrid, nativeIso);

  const bridgedGrid = buildTissueGrid(preset, [], true);
  const bridgedIso = computeIsochronalMap(bridgedGrid, preset.defaultPacingSite);
  const bridgedMetrics = computeSubstrateMetrics(bridgedGrid, bridgedIso);

  assert.ok(nativeIso.slowZoneCount > 10, 'native border zone should create slow cells');
  assert.ok(bridgedMetrics.meanCvCmS > nativeMetrics.meanCvCmS, 'Bio-Mesh should raise mean CV');
  assert.ok(bridgedMetrics.erpDispersionMs < nativeMetrics.erpDispersionMs, 'Bio-Mesh should narrow ERP dispersion');
  assert.ok(bridgedMetrics.isthmusRiskIndex < nativeMetrics.isthmusRiskIndex, 'Bio-Mesh should reduce illustrative isthmus risk index');
});

test('ablation lesion silences targeted myocardial cells and updates non-conductive fraction', () => {
  const preset = EP_SUBSTRATE_PRESETS[0];
  const lesions = addAblationLesion(new Set(), { u: 0.49, v: 0.55 }, preset.cols, preset.rows, 0.06, 0.08);
  assert.ok(lesions.size > 0);

  const grid = buildTissueGrid(preset, lesions, false);
  const iso = computeIsochronalMap(grid, preset.defaultPacingSite);
  const metrics = computeSubstrateMetrics(grid, iso);

  assert.ok(metrics.ablatedFraction > 0);
  for (const idx of lesions) {
    assert.equal(grid.tissue[idx], 'ABLATED');
    assert.equal(grid.cvCmS[idx], 0);
  }
});

test('patient cohort adapter translates BD-CMR patient profiles into valid EP substrates', () => {
  for (const patient of PATIENT_COHORTS) {
    const config = buildSubstrateFromPatientProfile(patient);
    assert.equal(config.schemaVersion, 'bdcmr-ep-substrate/v1');
    assert.equal(config.provenance, 'PATIENT_PHENOTYPE');
    assert.equal(config.sourceId, patient.id);
    assert.ok(config.regions.length >= 2);

    const grid = buildTissueGrid(config);
    const iso = computeIsochronalMap(grid, config.defaultPacingSite);
    assert.ok(iso.totalActivationTimeMs > 0);
    assert.ok(iso.activationRatio > 0.7);
  }
});

test('wave simulator propagates membrane depolarization, produces virtual IEGMs, and exports artifacts', () => {
  const preset = EP_SUBSTRATE_PRESETS[0];
  const grid = buildTissueGrid(preset);
  const iso = computeIsochronalMap(grid, preset.defaultPacingSite);
  const metrics = computeSubstrateMetrics(grid, iso);
  const sim = new EpWaveSimulator(grid, preset.defaultPacingSite);

  for (let i = 0; i < 18; i += 1) {
    sim.step(32, true, preset.s1CycleLengthMs);
  }
  const sample = sim.sampleElectrograms(DEFAULT_EP_PROBES);
  assert.equal(typeof sample.values.lead_ii, 'number');
  assert.equal(typeof sample.values.egm_border, 'number');
  assert.ok(sim.activationCount.some((count) => count > 0));

  const report = sim.analyzeState(iso);
  const artifact = buildEpAnalysisArtifact({
    grid,
    pacingSite: preset.defaultPacingSite,
    s1CycleLengthMs: preset.s1CycleLengthMs,
    s2CouplingMs: preset.s2CouplingMs,
    metrics,
    report,
    baselineComparison: null,
  });
  const csv = epArtifactToCsv(artifact);
  assert.equal(artifact.schemaVersion, 'bdcmr-ep-artifact/v1');
  assert.match(csv, /IsthmusVulnerabilityIndex/);
  assert.match(csv, /border-zone-vt/);
});

test('custom JSON substrate parser validates schemas and rejects malformed payloads', () => {
  const invalid = parseCustomEpSubstrateJson('{ not json');
  assert.equal(invalid.ok, false);

  const missingRegions = parseCustomEpSubstrateJson(JSON.stringify({ title: 'Test' }));
  assert.equal(missingRegions.ok, false);

  const valid = parseCustomEpSubstrateJson(JSON.stringify({
    title: 'External CMR Substrate',
    baselineCvCmS: 64,
    regions: [
      { label: 'Core', tissueType: 'SCAR_CORE', center: { u: 0.5, v: 0.5 }, radiusU: 0.08, radiusV: 0.1 },
    ],
  }));
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.config.provenance, 'CUSTOM_JSON');
    assert.equal(valid.config.regions.length, 1);
  }
});
