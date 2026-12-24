import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QsreResearchStory } from '../src/components/qsre/QsreResearchStory';
import { createEmidecSimulationProfile } from '../src/services/miResearch/emidecSimulationProfile';
import { buildMyocardialSyncytiumGraph } from '../src/services/qsre/combinatorialTopology';

test('a bridge toggle cannot lower the graph re-entry proxy without changing sampled fidelity', () => {
  const withoutBridge = buildMyocardialSyncytiumGraph(false, 0.8).metrics;
  const withBridge = buildMyocardialSyncytiumGraph(true, 0.8).metrics;

  assert.ok(withBridge.activeMeshBridges > withoutBridge.activeMeshBridges);
  if (withBridge.conductionFidelity === withoutBridge.conductionFidelity) {
    assert.equal(withBridge.maxReentryCycleRisk, withoutBridge.maxReentryCycleRisk);
  }
});

test('QSRE handoff keeps the case visible and states the EP and measurement boundaries', () => {
  const patient = createEmidecSimulationProfile('P069', null);
  const html = renderToStaticMarkup(createElement(QsreResearchStory, {
    patient,
    onReviewAssumptions: () => {},
    onReturnToEp: () => {},
  }));
  assert.match(html, /EMIDEC Case P069/);
  assert.match(html, /do not feed the EP solver/);
  assert.match(html, /not values measured in EMIDEC Case P069/);
  assert.match(html, /no regeneration or clinical benefit has been demonstrated/);
});
