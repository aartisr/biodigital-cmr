import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { scanEmidecDataset } from '../vitePlugins/emidecLocalDatasetPlugin';

const caseText = [
  'Case N014',
  'Sex: M',
  'Age: 66',
].join('\n');

test('scans repository case folders and pairs their metadata, MRI, and contour mask', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bdcmr-emidec-catalog-'));
  try {
    const imageDirectory = join(root, 'Case_N014', 'Images');
    const maskDirectory = join(root, 'Case_N014', 'Contours');
    await mkdir(imageDirectory, { recursive: true });
    await mkdir(maskDirectory, { recursive: true });
    await writeFile(join(root, 'Case N014.txt'), caseText);
    await writeFile(join(imageDirectory, 'Case_N014.nii.gz'), 'MRI fixture');
    await writeFile(join(maskDirectory, 'Case_N014.nii.gz'), 'mask fixture');

    const catalog = await scanEmidecDataset(root);

    assert.equal(catalog.cases.length, 1);
    assert.equal(catalog.cases[0].caseId, 'N014');
    assert.equal(catalog.cases[0].metadata?.fields.length, 2);
    assert.equal(catalog.cases[0].imageName, 'Case_N014.nii.gz');
    assert.equal(catalog.cases[0].maskName, 'Case_N014.nii.gz');
    assert.deepEqual(catalog.warnings, []);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
