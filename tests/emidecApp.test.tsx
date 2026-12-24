import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { EmidecResearchApp } from '../src/components/EmidecResearchApp';
import { EmidecJourney } from '../src/components/EmidecJourney';
import { EmidecCaseBrowser } from '../src/components/EmidecCaseBrowser';

test('the homepage explains source data and models before presenting technical controls', () => {
  const html = renderToStaticMarkup(<EmidecResearchApp />);
  assert.match(html, /A real heart MRI. An electrical question/);
  assert.match(html, /From a source MRI to a simulated electrical question/);
  assert.match(html, /Workflow illustration · no patient image or measured signal/);
  assert.match(html, /Start a guided example/);
  assert.match(html, /Browse all 100 cases/);
  assert.match(html, /Source data/);
  assert.match(html, /Schematic/);
  assert.match(html, /Simulated/);
  assert.match(html, /It is not a patient image or clinical result/);
  assert.match(html, /One case. Five steps. A clearer conclusion/);
  assert.match(html, /No display here measures a patient’s live electrical activity/);
  assert.doesNotMatch(html, /case-search|case-group|active-emidec-case|Research views/);
});

test('the case view exposes a sequential journey and the case browser', () => {
  const html = renderToStaticMarkup(<EmidecResearchApp initialView="CASE" />);
  assert.match(html, /Research case/);
  assert.match(html, /Guided case exploration · Step 1 of 5/);
  assert.match(html, /Choose a case/);
  assert.match(html, /Inspect the MRI/);
  assert.match(html, /See the twin heart/);
  assert.match(html, /Explore electrical activity/);
  assert.match(html, /Interpret the evidence/);
  assert.match(html, /Next: inspect the MRI/);
  assert.match(html, /Optional tools and navigation/);
  assert.match(html, /Browse all 100 EMIDEC cases/);
  assert.match(html, /Search ID, age, sex, EF, or label/);
  assert.match(html, /Twin heart, EP, and other workspace outputs are simulations/);
  assert.doesNotMatch(html, /PAT-7721|Select synthetic patient cohort/);
});

test('the journey prevents visual steps until a compatible case is loaded', () => {
  const empty = renderToStaticMarkup(<EmidecJourney view="CASE" canVisualize={false} furthestStep={0} onNavigate={() => {}} />);
  assert.match(empty, /Choose an MRI-ready case to continue/);
  assert.equal((empty.match(/disabled=""/g) ?? []).length, 4);
  const ready = renderToStaticMarkup(<EmidecJourney view="MRI" canVisualize furthestStep={1} onNavigate={() => {}} />);
  assert.match(ready, /Step 2 of 5/);
  assert.match(ready, /aria-current="step"/);
  assert.equal((ready.match(/disabled=""/g) ?? []).length, 3);
  const complete = renderToStaticMarkup(<EmidecJourney view="INTERPRET" canVisualize furthestStep={4} onNavigate={() => {}} />);
  assert.doesNotMatch(complete, /disabled=""/);
});

test('the case browser starts collapsed for an already selected example', () => {
  const html = renderToStaticMarkup(<EmidecCaseBrowser cases={[]} selectedCaseId="P069" onSelect={() => {}} activeView="CASE" loading={false} />);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(html, /case-search/);
});
