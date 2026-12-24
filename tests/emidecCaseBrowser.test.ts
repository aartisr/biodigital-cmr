import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEmidecCaseCatalog, scanEmidecDataset } from '../vitePlugins/emidecLocalDatasetPlugin';
import { filterEmidecCases, isCaseReady, type EmidecCaseFilters } from '../src/services/miResearch/emidecCaseSearch';
import { isEmidecCaseCatalog } from '../src/services/miResearch/emidecCaseMetadata';
import { EMIDEC_EP_CASES } from '../src/config/emidecEpCases';

test('the fast catalog indexes all 100 source cases and marks incompatible pairs before selection', async () => {
  const scanned = await scanEmidecDataset('examples/mi-research/emidec-dataset-1.0.1');
  const catalog = await buildEmidecCaseCatalog(scanned);
  assert.ok(isEmidecCaseCatalog(catalog));
  assert.equal(catalog.cases.length, 100);
  assert.ok(JSON.stringify(catalog).length < 120_000, 'The browsable catalog should stay compact');
  assert.equal(catalog.cases.filter((entry) => entry.caseId.startsWith('N')).length, 33);
  assert.equal(catalog.cases.filter((entry) => entry.caseId.startsWith('P')).length, 67);
  assert.equal(catalog.cases.filter(isCaseReady).length, 86);
  assert.equal(catalog.cases.find((entry) => entry.caseId === 'P022')?.maskSummary?.imageMaskAligned, false);
  assert.ok((catalog.cases.find((entry) => entry.caseId === 'P069')?.maskSummary?.noReflowVoxels ?? 0) > 0);

  const filters: EmidecCaseFilters = { query: '', group: 'all', noReflow: 'all', availability: 'all', sort: 'id' };
  const featured = new Set<string>(EMIDEC_EP_CASES.map((entry) => entry.id));
  assert.equal(filterEmidecCases(catalog.cases, { ...filters, group: 'featured' }, featured).length, 10);
  assert.equal(filterEmidecCases(catalog.cases, { ...filters, group: 'normal' }, featured).length, 33);
  assert.equal(filterEmidecCases(catalog.cases, { ...filters, availability: 'record-only' }, featured).length, 14);
  assert.deepEqual(filterEmidecCases(catalog.cases, { ...filters, query: 'p069' }, featured).map((entry) => entry.caseId), ['P069']);
  assert.ok(filterEmidecCases(catalog.cases, { ...filters, query: 'no-reflow' }, featured).length > 0);
  assert.ok(filterEmidecCases(catalog.cases, { ...filters, query: 'female' }, featured).length > 0);
  assert.ok(filterEmidecCases(catalog.cases, { ...filters, query: 'male' }, featured).every((entry) => entry.metadata?.fields.some((field) => field.label.toLowerCase().includes('sex') && field.value === 'M')));
  assert.ok(filterEmidecCases(catalog.cases, { ...filters, noReflow: 'present' }, featured).every((entry) => (entry.maskSummary?.noReflowVoxels ?? 0) > 0));
});
