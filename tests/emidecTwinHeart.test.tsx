import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { EmidecTwinHeart } from '../src/components/EmidecTwinHeart';
import type { LoadedEmidecCase } from '../src/services/miResearch/emidecCaseLoader';
import type { Aha17SegmentId } from '../src/services/miResearch/ahaSegmentProjection';

test('the selected EMIDEC case has both 2D and 3D twin heart controls', () => {
  const sourceCase = {
    id: 'P069',
    labelCounts: { 2: 100, 3: 20, 4: 5 },
    ahaProjectionError: '',
    metadata: null,
    ahaProjection: {
      schemaVersion: 1,
      regionScheme: 'AHA_17_LV',
      infarctVoxels: 20,
      noReflowVoxels: 5,
      segments: Array.from({ length: 17 }, (_, index) => ({
        segmentId: (index + 1) as Aha17SegmentId,
        infarctVoxels: index === 0 ? 20 : 0,
        noReflowVoxels: index === 0 ? 5 : 0,
      })),
    },
  } as unknown as LoadedEmidecCase;
  const html = renderToStaticMarkup(<EmidecTwinHeart sourceCase={sourceCase} />);
  assert.match(html, /2D heart/);
  assert.match(html, /3D heart/);
  assert.match(html, /Twin heart · Case P069/);
  assert.match(html, /do not reproduce the MRI geometry/);
});
