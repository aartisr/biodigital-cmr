import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { EpLabWorkspace } from '../src/components/ep';
import { WorkspaceNavigation } from '../src/components/WorkspaceNavigation';
import { PATIENT_COHORTS } from '../src/config/patientCohorts';
import { personaExperiences } from '../src/config/personaExperiences';
import { workspaceIds } from '../src/types/workspace';

test('EP_MAPPING is registered as a primary workspace for relevant personas', () => {
  assert.ok(workspaceIds.includes('EP_MAPPING'));
  assert.ok(personaExperiences.CARDIAC_ELECTROPHYSIOLOGIST.availableWorkspaces.includes('EP_MAPPING'));
  assert.ok(personaExperiences.ATTENDING_CARDIOLOGIST.availableWorkspaces.includes('EP_MAPPING'));
  assert.ok(personaExperiences.RESEARCH_COORDINATOR.availableWorkspaces.includes('EP_MAPPING'));

  const navHtml = renderToStaticMarkup(<WorkspaceNavigation activeWorkspace="EP_MAPPING" onChange={() => undefined} />);
  assert.match(navHtml, /workspace-tab-EP_MAPPING/);
  assert.match(navHtml, /EP mapping/);
});

test('EpLabWorkspace renders the guided research journey, boundary notice, and plug-and-play controls', () => {
  const html = renderToStaticMarkup(<EpLabWorkspace patient={PATIENT_COHORTS[0]} />);
  assert.match(html, /Simulation-only EP model/);
  assert.match(html, /Why two similar scars produce radically different arrhythmia risk/);
  assert.match(html, /Active patient · PAT-7721-BC/);
  assert.match(html, /Isochronal LAT/);
  assert.match(html, /Automated mechanism detector/);
  assert.match(html, /S1–S2 pacing protocol/);
  assert.match(html, /Bio-Mesh conduction bridge/);
  assert.match(html, /Plug-and-play SDK/);
});
