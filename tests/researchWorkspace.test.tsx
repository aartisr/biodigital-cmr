import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { GuidedEvidenceJourney } from '../src/components/research/GuidedEvidenceJourney';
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
  assert.match(html, /EMIDEC case catalog/);
});

test('guided evidence journey is reusable with any ordered step set', () => {
  const html = renderToStaticMarkup(
    <GuidedEvidenceJourney
      steps={[
        { id: 'one', kicker: '01 · Source', label: 'Start with source', description: 'Read the source first.' },
        { id: 'two', kicker: '02 · Boundary', label: 'Keep the limit', description: 'Keep the limit visible.' },
      ]}
    />,
  );

  assert.match(html, /Start with source/);
  assert.match(html, /Keep the limit/);
  assert.match(html, /aria-current="step"/);
  assert.match(html, /Play journey/);
});
