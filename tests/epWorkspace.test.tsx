import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { EpLabWorkspace } from '../src/components/ep';
import { MicroECGCanvas } from '@aartisr/ep-react';
import { toEpPatientInput } from '../src/features/dashboard/epPatientAdapter';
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

test('the package workspace keeps the BD-CMR patient adapter and detailed controls', () => {
  const patient = toEpPatientInput(PATIENT_COHORTS[0]);
  assert.deepEqual(Object.keys(patient).sort(), [
    'admissionDiagnosis', 'currentScarAreaCm2', 'iCMConversionRate', 'id',
    'infarctLocation', 'mrnTokenized', 'tissueStiffnessKPa',
  ]);
  const html = renderToStaticMarkup(<EpLabWorkspace patient={patient} theme="night" />);
  for (const expected of [
    'A model experiment, not a patient result',
    'How might a tissue pattern change an electrical wave?',
    'Active patient · PAT-7721-BC',
    'Isochronal LAT',
    'Automated mechanism detector',
    'S1–S2 pacing protocol',
    'Bio-Mesh conduction bridge',
    'Plug-and-play &amp; custom JSON',
  ]) assert.ok(html.includes(expected), `Missing package workspace content: ${expected}`);
});

test('the package Micro-ECG canvas accepts BD-CMR monitoring inputs', () => {
  const html = renderToStaticMarkup(<MicroECGCanvas
    cellular={{ microECGNativeMv: 0.2, microECGShieldedMv: 0.1 }}
    pacing={{ conductionVelocityMs: 0.7, impedanceOhms: 420, pulseWidthMs: 1.2, reentrySuppressionRate: 0, subthresholdCurrentMA: 0.8 }}
  />);
  assert.ok(html.includes('Micro-ECG Oscilloscope'));
});
