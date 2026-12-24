/**
 * BD-CMR — Transparent Cardiovascular Simulation & Myocardial Repair Research
 * Main Application Root with TanStack Query Real-Time Synchronization,
 * High-Frequency Telemetry Oscilloscopes, and HIPAA-Compliant Architecture.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useBdcmrTelemetry } from './hooks/useBdcmrTelemetry';
import { useClinicalAlerts } from './hooks/useClinicalAlerts';
import { Header } from './components/Header';
import { Camera } from 'lucide-react';
import { WorkspaceNavigation } from './components/WorkspaceNavigation';
import { PersonaAccessState } from './components/persona/PersonaAccessState';
import { FeatureErrorBoundary } from './components/ui/FeatureErrorBoundary';
import { getPersonaExperience } from './config/personaExperiences';
import { usePersonaSession } from './hooks/usePersonaSession';
import { createResearchImagingCase } from './services/clinicalImagingCaseService';
import { isWorkspaceId, workspaceIds, WorkspaceId } from './types/workspace';
import { ClinicalRole, ClinicalSnapshot, NetworkLatencyProfile, PatientProfile } from './types/bdcmr';
import { EmidecResearchApp } from './components/EmidecResearchApp';
import { telemetryStreamService } from './services/telemetryStreamService';
import { DashboardOverlays } from './features/dashboard/DashboardOverlays';
import { DashboardWorkspace } from './features/dashboard/DashboardWorkspace';
import { useDashboardOverlays } from './features/dashboard/dashboardOverlayState';
import {
  consumeResearchHeartProjection,
  RESEARCH_HEART_PROJECTION_QUERY,
  type ResearchHeartProjectionHandoff,
} from './services/miResearch/researchHeartProjection';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5000,
      refetchOnWindowFocus: false,
    },
  },
});


const WORKSPACE_PREFERENCE_KEY = 'bdcmr_workspace_preference';

const getInitialWorkspace = (): WorkspaceId => {
  if (typeof window !== 'undefined') {
    const requestedWorkspace = new URLSearchParams(window.location.search).get('workspace');
    if (isWorkspaceId(requestedWorkspace)) return requestedWorkspace;
  }
  try {
    const storedWorkspace = localStorage.getItem(WORKSPACE_PREFERENCE_KEY);
    return isWorkspaceId(storedWorkspace) ? storedWorkspace : 'OVERVIEW';
  } catch {
    return 'OVERVIEW';
  }
};

const getInitialResearchHeartProjection = (): ResearchHeartProjectionHandoff => {
  if (typeof window === 'undefined') return { requested: false, projection: null, error: null };
  const params = new URLSearchParams(window.location.search);
  if (params.get(RESEARCH_HEART_PROJECTION_QUERY) !== '1') {
    return { requested: false, projection: null, error: null };
  }

  let handoff: ResearchHeartProjectionHandoff;
  try {
    handoff = consumeResearchHeartProjection(window.location.search, window.sessionStorage);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Browser storage is unavailable.';
    handoff = { requested: true, projection: null, error: `Could not access the one-tab projection: ${message}` };
  }

  params.delete(RESEARCH_HEART_PROJECTION_QUERY);
  const query = params.toString();
  try {
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The URL could not be cleaned after handoff.';
    if (handoff.requested) {
      return {
        ...handoff,
        error: handoff.error ?? `The one-tab projection was consumed, but the handoff URL could not be cleaned: ${message}`,
      };
    }
  }
  return handoff;
};

export function BdcmrDashboard({ researchProfiles, selectedResearchCaseId, onSelectResearchCase, onOpenResearchView, initialWorkspace, embedded = false }: {
  researchProfiles?: readonly PatientProfile[];
  selectedResearchCaseId?: string;
  onSelectResearchCase?: (caseId: string) => void;
  onOpenResearchView?: (view: 'EP' | 'MRI') => void;
  initialWorkspace?: WorkspaceId;
  embedded?: boolean;
}) {
  const {
    telemetryState,
    syncStatus,
    patientList,
    switchPatient,
    updateOperatingMode,
    adjustDosing,
    adjustPacing,
    setNetworkProfile,
    flushOfflineBuffer,
    clearOfflineBuffer,
  } = useBdcmrTelemetry();

  const [currentRole, setCurrentRole] = useState<ClinicalRole>('ATTENDING_CARDIOLOGIST');
  const [isDeIdentified, setIsDeIdentified] = useState<boolean>(true);
  const overlays = useDashboardOverlays();
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceId>(() => initialWorkspace ?? getInitialWorkspace());
  const [snapshots, setSnapshots] = useState<ClinicalSnapshot[]>([]);
  const [snapshotToast, setSnapshotToast] = useState<string | null>(null);
  const snapshotToastTimerRef = useRef<number | null>(null);
  const [researchProjectionHandoff] = useState<ResearchHeartProjectionHandoff>(getInitialResearchHeartProjection);

  useEffect(() => () => {
    if (snapshotToastTimerRef.current !== null) {
      window.clearTimeout(snapshotToastTimerRef.current);
    }
  }, []);

  const { operatingMode, dosing, pacing, vitals, cellular } = telemetryState;
  const researchProfile = researchProfiles?.find((profile) => profile.id === selectedResearchCaseId);
  const currentPatient = researchProfile ?? telemetryState.currentPatient;
  useEffect(() => {
    if (researchProfile) telemetryStreamService.setPatient(researchProfile);
  }, [researchProfile]);
  const isEmergencyRest = operatingMode === 'EMERGENCY_REST_MODE';
  const configuredPersonaExperience = getPersonaExperience(currentRole);
  const {
    state: personaSessionState,
    session: personaSession,
    failure: personaSessionFailure,
    retry: retryPersonaSession,
  } = usePersonaSession(currentRole);
  const personaExperience = embedded
    ? { ...configuredPersonaExperience, availableWorkspaces: workspaceIds.filter((id) => id !== 'EP_MAPPING' && id !== 'RESEARCH') }
    : personaSession
    ? {
        ...configuredPersonaExperience,
        capabilities: personaSession.capabilities,
        availableWorkspaces: personaSession.availableWorkspaces,
        defaultWorkspace: personaSession.defaultWorkspace,
      }
    : configuredPersonaExperience;
  const personaSessionIsActive = embedded || (personaSessionState === 'ACTIVE' && Boolean(personaSession));
  const changeWorkspace = (next: WorkspaceId) => {
    if (embedded && next === 'EP_MAPPING') return onOpenResearchView?.('EP');
    if (embedded && next === 'RESEARCH') return onOpenResearchView?.('MRI');
    setActiveWorkspace(next);
  };
  const imagingCase = useMemo(() => createResearchImagingCase(currentPatient.id), [currentPatient.id]);
  const alertInteractionMode = personaExperience.capabilities.includes('RUN_SANDBOX_SIMULATION')
    ? 'SANDBOX' as const
    : personaExperience.capabilities.includes('REVIEW_ALERTS')
      ? 'ACKNOWLEDGE' as const
      : 'REVIEW' as const;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (!params.has('workspace')) return;
    params.delete('workspace');
    const query = params.toString();
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`,
    );
  }, []);

  useEffect(() => {
    if (!personaExperience.availableWorkspaces.includes(activeWorkspace)) {
      setActiveWorkspace(personaExperience.defaultWorkspace);
    }
  }, [activeWorkspace, personaExperience]);

  useEffect(() => {
    if (personaSessionIsActive) return;
    overlays.closeAll();
  }, [personaSessionIsActive, overlays.closeAll]);

  useEffect(() => {
    if (personaSessionIsActive && researchProjectionHandoff.projection) overlays.open('heart');
  }, [personaSessionIsActive, researchProjectionHandoff, overlays.open]);

  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_PREFERENCE_KEY, activeWorkspace);
    } catch {
      // Storage may be unavailable in privacy-restricted browser contexts.
    }
  }, [activeWorkspace]);

  // Function to capture quick snapshot
  const handleTakeSnapshot = (customLabel?: string) => {
    const now = new Date();
    const displayTime = now.toLocaleTimeString([], { hour12: false });
    const newSnapshot: ClinicalSnapshot = {
      id: `snap_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      timestamp: now.toISOString(),
      displayTime,
      label: customLabel || `Snapshot #${snapshots.length + 1}`,
      patientId: currentPatient.id,
      patientMrn: currentPatient.mrnTokenized,
      cellular: { ...cellular },
      pacing: { ...pacing },
      dosing: { ...dosing },
      vitals: { ...vitals },
      operatingMode,
    };
    setSnapshots((prev) => [...prev, newSnapshot]);
    setSnapshotToast(`Quick-Save: "${newSnapshot.label}" captured at ${displayTime}`);
    if (snapshotToastTimerRef.current !== null) {
      window.clearTimeout(snapshotToastTimerRef.current);
    }
    snapshotToastTimerRef.current = window.setTimeout(() => {
      setSnapshotToast(null);
      snapshotToastTimerRef.current = null;
    }, 3500);
  };

  const handleDeleteSnapshot = (id: string) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
  };

  const handleUpdateSnapshotLabel = (id: string, label: string) => {
    setSnapshots((prev) =>
      prev.map((s) => (s.id === id ? { ...s, label } : s))
    );
  };

  const handleApplySnapshotParameters = (s: ClinicalSnapshot) => {
    adjustDosing({
      dosing: { infusionRateNlMin: s.dosing.infusionRateNlMin },
      role: currentRole,
      reason: `Restored parameters from snapshot: ${s.label}`,
    });
    adjustPacing({
      pacing: {
        subthresholdCurrentMA: s.pacing.subthresholdCurrentMA,
        pulseFrequencyBpm: s.pacing.pulseFrequencyBpm,
      },
      role: currentRole,
      reason: `Restored parameters from snapshot: ${s.label}`,
    });
  };

  // Seed with an initial baseline snapshot once currentPatient is available
  React.useEffect(() => {
    if (snapshots.length === 0 && currentPatient) {
      const now = new Date();
      const displayTime = now.toLocaleTimeString([], { hour12: false });
      setSnapshots([
        {
          id: `snap_init_${Date.now()}`,
          timestamp: now.toISOString(),
          displayTime,
          label: 'Session Baseline',
          patientId: currentPatient.id,
          patientMrn: currentPatient.mrnTokenized,
          cellular: { ...cellular },
          pacing: { ...pacing },
          dosing: { ...dosing },
          vitals: { ...vitals },
          operatingMode,
        },
      ]);
    }
  }, [currentPatient?.id]);

  // Real-time clinical alerts engine
  const {
    rules,
    activeAlerts,
    alertHistory,
    isSilenced,
    silenceCountdown,
    soundEnabled,
    volume,
    toggleMute,
    changeVolume,
    silenceAlarm,
    cancelSilence,
    acknowledgeAlert,
    updateThreshold,
    triggerSimulatedBreach,
    hasCriticalAlert,
  } = useClinicalAlerts(cellular, pacing, dosing, vitals);

  const handleEmergencyStop = () => {
    if (isEmergencyRest) {
      updateOperatingMode({
        mode: 'AUTOMATED_CLOSED_LOOP',
        role: currentRole,
        reason: 'Restored automated closed-loop delivery from emergency rest',
      });
    } else {
      updateOperatingMode({
        mode: 'EMERGENCY_REST_MODE',
        role: currentRole,
        reason: 'Clinician activated emergency myocardial rest mode',
      });
    }
  };


  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      <a href="#workspace-panel" className="sr-only z-[80] rounded-md bg-teal-400 px-4 py-2 text-sm font-semibold text-slate-950 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to active workspace</a>
      {/* Clinical Header */}
      {!embedded && <Header
        onGoHome={() => { overlays.closeAll(); setActiveWorkspace('OVERVIEW'); }}
        epResearchMode={activeWorkspace === 'EP_MAPPING'}
        currentPatient={currentPatient}
        patientList={researchProfiles ?? patientList}
        onSelectPatient={onSelectResearchCase ?? switchPatient}
        syncStatus={syncStatus}
        currentRole={currentRole}
        capabilities={personaSessionIsActive ? personaExperience.capabilities : []}
        onChangeRole={setCurrentRole}
        networkProfile={syncStatus.networkProfile}
        onChangeNetworkProfile={(p: NetworkLatencyProfile) => setNetworkProfile(p)}
        isDeIdentified={isDeIdentified}
        onToggleDeIdentification={() => setIsDeIdentified(!isDeIdentified)}
        onOpenFhirModal={() => overlays.open('fhir')}
        onOpenAuditModal={() => overlays.open('audit')}
        onOpenOfflineModal={() => overlays.open('offline')}
        onEmergencyStop={handleEmergencyStop}
        isEmergencyRest={isEmergencyRest}
        activeAlertsCount={activeAlerts.length}
        hasCriticalAlert={hasCriticalAlert}
        onOpenAlertsDrawer={() => overlays.open('alerts')}
        onOpenHeartVisualizer={() => overlays.open('heart')}
        onOpenPdfModal={() => overlays.open('pdf')}
        onOpenDatasetsModal={() => overlays.open('datasets')}
        onOpenComparisonModal={() => overlays.open('comparison')}
        onOpenPredictionModal={() => overlays.open('prediction')}
        onQuickSaveSnapshot={() => handleTakeSnapshot()}
        snapshotsCount={snapshots.length}
        onOpenSnapshotsModal={() => overlays.open('snapshots')}
        onOpenImagingReadiness={() => overlays.open('imagingReadiness')}
        onOpenMathWorkspace={() => setActiveWorkspace('MATH_DEFENSE')}
        onOpenQsreWorkspace={() => setActiveWorkspace('QSRE_ENGINE')}
        onOpenIntegrationWorkspace={() => setActiveWorkspace('INTEGRATION_HUB')}
      />}

      {embedded && <div className="mx-auto mt-3 w-full max-w-[1600px] rounded-xl border border-amber-400/40 bg-amber-950/25 p-4 text-sm text-amber-100"><strong>Simulation workspace for EMIDEC {selectedResearchCaseId}.</strong> Age, sex, and one recorded EF come from the source case; mask labels inform a schematic starting point. Scar area and stiffness are scenario parameters derived with arbitrary scaling, not clinical measurements. Telemetry, treatment, regeneration, alerts, trends, and generated metrics on these screens are demonstrations, not patient observations or treatment results.</div>}

      {researchProjectionHandoff.requested && researchProjectionHandoff.error && (
        <div role="alert" className="mx-auto mt-3 max-w-5xl rounded-lg border border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          The local research-heart handoff could not be opened: {researchProjectionHandoff.error}
        </div>
      )}

      {personaSessionIsActive && <WorkspaceNavigation activeWorkspace={activeWorkspace} onChange={changeWorkspace} workspaces={personaExperience.availableWorkspaces} />}

      {/* Floating Snapshot Captured Toast Notification */}
      {snapshotToast && (
        <div className="fixed right-4 top-16 z-50 flex items-center gap-2 rounded-lg border border-sky-500/50 bg-sky-950/90 px-4 py-2 text-xs font-semibold text-sky-200 shadow-2xl backdrop-blur-md sm:right-6" role="status" aria-live="polite">
          <Camera className="h-4 w-4 text-sky-400" />
          <span>{snapshotToast}</span>
        </div>
      )}

      {/* Main Operational Cockpit */}
      <main id="workspace-panel" role="tabpanel" aria-labelledby={`workspace-tab-${activeWorkspace}`} tabIndex={-1} className="mx-auto flex-1 w-full max-w-[1600px] scroll-mt-4 space-y-4 px-4 py-4 sm:px-6">
        {personaSessionIsActive ? <DashboardWorkspace activeWorkspace={activeWorkspace} currentRole={currentRole} experience={personaExperience} patient={currentPatient} operatingMode={operatingMode} dosing={dosing} pacing={pacing} vitals={vitals} cellular={cellular} syncStatus={syncStatus} imagingCase={imagingCase} alerts={activeAlerts} snapshots={snapshots} alertControls={{ isSilenced, silenceCountdown, soundEnabled, volume, onToggleMute: toggleMute, onChangeVolume: changeVolume, onSilence: silenceAlarm, onCancelSilence: cancelSilence, onAcknowledge: acknowledgeAlert, onTriggerSimulation: triggerSimulatedBreach }} onChangeWorkspace={changeWorkspace} onOpenOverlay={overlays.open} onUpdateOperatingMode={updateOperatingMode} onAdjustDosing={adjustDosing} onAdjustPacing={adjustPacing} /> : <PersonaAccessState state={personaSessionState} failure={personaSessionFailure} onRetry={retryPersonaSession} />}
      </main>

      {/* Footer */}
      {!embedded && <footer className="border-t border-slate-900 bg-slate-950 px-6 py-3 text-xs text-slate-500">
        <div className="flex flex-wrap items-center justify-between gap-3 max-w-[1600px] mx-auto">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2"><img src="/bdcmr-logo-32.png" alt="" className="h-5 w-5 object-contain" />BD-CMR — Transparent Cardiovascular Simulation &amp; Myocardial Repair Research</span>
            <span aria-hidden="true">·</span>
            <span>Research prototype</span>
            <span aria-hidden="true">·</span>
            <span className="text-teal-400 font-mono">Synthetic client-side state</span>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-3 font-mono text-[11px]">
            <a href="/?workspace=RESEARCH&amp;researchView=library" className="text-teal-300 underline decoration-slate-700 underline-offset-2 hover:text-teal-100">MI research workspace</a>
            <span aria-hidden="true">·</span>
            <span>Not a medical device</span>
            <span aria-hidden="true">·</span>
            <span>No clinical-system connection</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300">No performance or safety guarantee</span>
          </div>
          <p className="w-full text-[11px] text-slate-500">
            Created by <a href="https://ai-aarti.com" className="text-slate-400 underline decoration-slate-700 underline-offset-2 hover:text-slate-200">Aarti S Ravikumar</a> for ACA program
            <span aria-hidden="true"> · </span>
            <a href="https://saugus.pioneercss.org" className="text-slate-400 underline decoration-slate-700 underline-offset-2 hover:text-slate-200">Pioneer Charter School of Science II (PCSS II)</a>
          </p>
        </div>
      </footer>}

      <DashboardOverlays
        overlay={overlays.overlay}
        close={overlays.close}
        rules={rules}
        alertHistory={alertHistory}
        volume={volume}
        soundEnabled={soundEnabled}
        onUpdateThreshold={updateThreshold}
        onChangeVolume={changeVolume}
        onToggleMute={toggleMute}
        onTriggerSimulation={triggerSimulatedBreach}
        alertInteractionMode={alertInteractionMode === 'SANDBOX' ? 'SANDBOX' : 'REVIEW'}
        patient={currentPatient}
        cellular={cellular}
        vitals={vitals}
        dosing={dosing}
        pacing={pacing}
        currentRole={currentRole}
        syncStatus={syncStatus}
        onChangeNetworkProfile={setNetworkProfile}
        onFlushBuffer={flushOfflineBuffer}
        onClearBuffer={clearOfflineBuffer}
        snapshots={snapshots}
        onTakeSnapshot={handleTakeSnapshot}
        onDeleteSnapshot={handleDeleteSnapshot}
        onUpdateSnapshotLabel={handleUpdateSnapshotLabel}
        onApplySnapshot={handleApplySnapshotParameters}
        operatingMode={operatingMode}
        capabilities={personaSessionIsActive ? personaExperience.capabilities : []}
        researchProjection={researchProjectionHandoff.projection}
      />
    </div>
  );
}

export function EmidecSimulationWorkspaces({ researchProfiles, selectedResearchCaseId, onSelectResearchCase, onOpenResearchView, initialWorkspace }: {
  researchProfiles: readonly PatientProfile[];
  selectedResearchCaseId: string;
  onSelectResearchCase: (caseId: string) => void;
  onOpenResearchView: (view: 'EP' | 'MRI') => void;
  initialWorkspace?: WorkspaceId;
}) {
  return <QueryClientProvider client={queryClient}>
    <BdcmrDashboard researchProfiles={researchProfiles} selectedResearchCaseId={selectedResearchCaseId} onSelectResearchCase={onSelectResearchCase} onOpenResearchView={onOpenResearchView} initialWorkspace={initialWorkspace} embedded />
  </QueryClientProvider>;
}

export default function App() {
  return (
    <FeatureErrorBoundary featureName="BD-CMR" variant="app">
      <QueryClientProvider client={queryClient}>
        <EmidecResearchApp />
      </QueryClientProvider>
    </FeatureErrorBoundary>
  );
}
