import assert from 'node:assert/strict';
import test from 'node:test';
import { createEmidecSimulationProfile } from '../src/services/miResearch/emidecSimulationProfile';

test('legacy simulation profile uses the EMIDEC case identity and recorded demographics', () => {
  const profile = createEmidecSimulationProfile('P069', {
    caseId: 'P069',
    fields: [
      { label: 'Age', value: '45' },
      { label: 'Sex', value: 'F' },
      { label: 'FEVG', value: '55' },
    ],
  });
  assert.equal(profile.id, 'P069');
  assert.equal(profile.mrnTokenized, 'EMIDEC P069');
  assert.equal(profile.age, 45);
  assert.equal(profile.gender, 'F');
  assert.equal(profile.currentLVEF, 55);
  assert.equal(profile.baselineLVEF, 55);
  assert.equal(profile.postInfarcDay, 0);
});
