import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ResearchWorkspace } from '../src/components/research/ResearchWorkspace';

test('research workspace joins the library and imaging lab without unmounting local case state', () => {
  const html = renderToStaticMarkup(<ResearchWorkspace />);

  assert.match(html, /Follow the evidence\. Inspect the data\. Keep the limits in view\./);
  assert.match(html, /aria-label="Research journey"/);
  assert.match(html, /Research library/);
  assert.match(html, /Imaging lab/);
  assert.match(html, /id="research-panel-LIBRARY" role="tabpanel"/);
  assert.match(html, /id="research-panel-IMAGING" role="tabpanel"[^>]*hidden=""/);
  assert.match(html, /Open the imaging lab/);
  assert.match(html, /Choose an EMIDEC case/);
  assert.match(html, /Choose a case/);
  assert.match(html, /emidec-dataset-1\.0\.1/);
});
