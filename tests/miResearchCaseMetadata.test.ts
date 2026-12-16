import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getEmidecPatientDetailSections,
  parseEmidecCaseMetadata,
} from '../src/services/miResearch/emidecCaseMetadata';

const caseText = [
  'Case N014',
  'Gap between slices\uFFFD: 10 mm',
  'Sex\uFFFD: M',
  'Age : 66',
  'Tobacco : 2',
  'Overweight : Y',
  'Arterial hypertension : Y',
  'Diabetes : Y',
  'Familial history of coronary artery disease: N',
  'ECG (ST +) : N',
  'Troponin : 2.7',
  'Killip Max: 1',
  'FEVG : 55',
  'NTProBNP : 78',
].join('\r\n');

test('parses case text and presents every source field without inventing code meanings or units', () => {
  const metadata = parseEmidecCaseMetadata(caseText, 'Case N014.txt');
  assert.ok(metadata);
  assert.equal(metadata.caseId, 'N014');
  assert.equal(metadata.fields.length, 13);

  const sections = getEmidecPatientDetailSections(metadata);
  const details = sections.flatMap((section) => section.fields);
  assert.equal(details.length, 13);
  assert.ok(details.some((field) => field.label === 'Sex' && field.value === 'Male' && field.sourceValue === 'M'));
  assert.ok(details.some((field) => field.label === 'Overweight' && field.value === 'Yes' && field.sourceValue === 'Y'));
  assert.ok(details.some((field) => field.label === 'Tobacco (dataset code)' && field.value === 'Code 2' && field.note?.includes('does not define')));
  assert.ok(details.some((field) => field.label === 'Troponin' && field.value === '2.7' && field.note?.includes('does not state a unit')));
  assert.ok(details.some((field) => field.label === 'Gap between slices' && field.value === '10 mm'));
  assert.equal(sections.length, 4);
});
