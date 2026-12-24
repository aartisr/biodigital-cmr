import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildPairedEmidecSubstrates, buildTissueGrid, computeIsochronalMap } from '@aartisr/ep-core';
import { EMIDEC_EP_CASES } from '../src/config/emidecEpCases';
import { EpMappingWorkspace } from '../src/features/dashboard/EpMappingWorkspace';
import { projectEmidecMaskToAha17 } from '../src/services/miResearch/ahaSegmentProjection';
import { assertSameNiftiGrid, readNiftiFile, summarizeEmidecMask } from '../src/services/miResearch/niftiVolume';
import { scanEmidecDataset } from '../vitePlugins/emidecLocalDatasetPlugin';

test('EP Mapping presents an EMIDEC selector and distinguishes source data from simulation', () => {
  const html = renderToStaticMarkup(createElement(EpMappingWorkspace));
  assert.match(html, /EMIDEC MRI research cases/);
  assert.match(html, /3D heart, pacing, wavefronts, rotor detector, and IEGMs are simulations/);
  assert.doesNotMatch(html, /PAT-7721/);
});

test('the ten curated EMIDEC EP cases have source records and executable mask-derived models', async () => {
  assert.equal(EMIDEC_EP_CASES.length, 10);
  assert.equal(EMIDEC_EP_CASES[0].id, 'P069', 'Default should demonstrate both infarct and no-reflow');
  assert.equal(new Set(EMIDEC_EP_CASES.map((entry) => entry.id)).size, 10);
  const dataset = await scanEmidecDataset('examples/mi-research/emidec-dataset-1.0.1');
  let normalCount = 0;
  let noReflowCount = 0;
  let infarctWithoutNoReflowCount = 0;
  for (const selected of EMIDEC_EP_CASES) {
    const entry = dataset.cases.find((candidate) => candidate.caseId === selected.id);
    assert.ok(entry?.metadata && entry.maskPath && entry.imagePath && entry.maskName && entry.imageName, `${selected.id} needs case text, image and mask`);
    const imageBytes = readFileSync(entry.imagePath);
    const bytes = readFileSync(entry.maskPath);
    const image = await readNiftiFile(new File([imageBytes], entry.imageName));
    const mask = await readNiftiFile(new File([bytes], entry.maskName));
    assertSameNiftiGrid(image, mask);
    const counts = summarizeEmidecMask(mask);
    const projection = projectEmidecMaskToAha17(mask);
    const myocardiumVoxels = (counts[2] ?? 0) + (counts[3] ?? 0) + (counts[4] ?? 0);
    const paired = buildPairedEmidecSubstrates(selected.id, projection, { myocardiumVoxels });
    assert.equal(paired.infarctPlusNoReflow.provenance, 'EMIDEC_MASK');
    const grid = buildTissueGrid(paired.infarctPlusNoReflow);
    assert.ok(computeIsochronalMap(grid, paired.infarctPlusNoReflow.defaultPacingSite).totalActivationTimeMs > 0);
    if ((counts[3] ?? 0) === 0 && (counts[4] ?? 0) === 0) normalCount++;
    if ((counts[4] ?? 0) > 0) noReflowCount++;
    if ((counts[3] ?? 0) > 0 && (counts[4] ?? 0) === 0) infarctWithoutNoReflowCount++;
  }
  assert.equal(normalCount, 2);
  assert.ok(noReflowCount >= 4);
  assert.ok(infarctWithoutNoReflowCount >= 2);
});
