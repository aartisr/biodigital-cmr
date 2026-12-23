import { Suspense, useMemo } from 'react';
import type { PersonaExtensionContext } from '../../components/persona/PersonaExtensionSlot';
import { PersonaWorkspaceShell } from '../../components/persona/PersonaWorkspaceShell';
import { FeatureErrorBoundary } from '../../components/ui/FeatureErrorBoundary';
import { FeatureLoading } from '../../components/ui/FeatureLoading';
import type { ActiveAlert } from '../../types/alerts';
import type {
  CellularSensorMetrics,
  ClinicalRole,
  ClinicalSnapshot,
  EpigeneticDosingState,
  NanogridPacingState,
  PatientProfile,
  PatientVitals,
  SystemOperatingMode,
} from '../../types/bdcmr';
import type { ClinicalImagingCase } from '../../types/clinicalImaging';
import type { PersonaExperience } from '../../types/persona';
import { workspaceMetadata, type WorkspaceId } from '../../types/workspace';
import type { SyncEngineStatus } from '../../services/offlineSyncEngine';
import type { DashboardOverlayId } from './dashboardOverlayState';
import { workspaceRegistry, type WorkspaceRuntimeContext } from './workspaceRegistry';

export interface DashboardWorkspaceProps {
  activeWorkspace: WorkspaceId;
  currentRole: ClinicalRole;
  experience: PersonaExperience;
  patient: PatientProfile;
  operatingMode: SystemOperatingMode;
  dosing: EpigeneticDosingState;
  pacing: NanogridPacingState;
  vitals: PatientVitals;
  cellular: CellularSensorMetrics;
  syncStatus: SyncEngineStatus;
  imagingCase: ClinicalImagingCase;
  alerts: ActiveAlert[];
  snapshots: ClinicalSnapshot[];
  alertControls: {
    isSilenced: boolean;
    silenceCountdown: number;
    soundEnabled: boolean;
    volume: number;
    onToggleMute: () => void;
    onChangeVolume: (value: number) => void;
    onSilence: () => void;
    onCancelSilence: () => void;
    onAcknowledge: (id: string) => void;
    onTriggerSimulation: (type: 'WALL_STRESS' | 'ARRHYTHMIA_SHIELD' | 'CLEAR') => void;
  };
  onChangeWorkspace: (workspace: WorkspaceId) => void;
  onOpenOverlay: (overlay: DashboardOverlayId) => void;
  onUpdateOperatingMode: (request: { mode: SystemOperatingMode; role: ClinicalRole; reason: string }) => void;
  onAdjustDosing: (request: { dosing: Partial<EpigeneticDosingState>; role: ClinicalRole; reason: string }) => void;
  onAdjustPacing: (request: { pacing: Partial<NanogridPacingState>; role: ClinicalRole; reason: string }) => void;
}

/**
 * Thin plug-and-play workspace compositor.
 * Resolves the active workspace from `workspaceRegistry` and uniformly isolates
 * every module (including Overview) inside an auto-resetting error boundary + Suspense slot.
 */
export const DashboardWorkspace = (props: DashboardWorkspaceProps) => {
  const { activeWorkspace, experience, cellular, onChangeWorkspace, onOpenOverlay } = props;
  const activeModule = workspaceRegistry[activeWorkspace];
  const meta = workspaceMetadata[activeWorkspace];

  const extensionContext = useMemo<PersonaExtensionContext>(
    () => ({
      alerts: props.alerts,
      telemetryTimestamp: props.cellular.timestamp,
      snapshotCount: props.snapshots.length,
      cellular: props.cellular,
      pacing: props.pacing,
      patient: props.patient,
      imagingCase: props.imagingCase,
      syncStatus: props.syncStatus,
      openMonitoring: () => onChangeWorkspace('MONITORING'),
      openEpMapping: () => onChangeWorkspace('EP_MAPPING'),
      openTherapy: () => onChangeWorkspace('THERAPY'),
      openReview: () => onChangeWorkspace('REVIEW'),
      openAlerts: () => onOpenOverlay('alerts'),
      openAudit: () => onOpenOverlay('audit'),
      openSnapshots: () => onOpenOverlay('snapshots'),
      openReport: () => onOpenOverlay('pdf'),
      openDatasets: () => onOpenOverlay('datasets'),
      openComparison: () => onOpenOverlay('comparison'),
      openProjection: () => onOpenOverlay('prediction'),
      openReadiness: () => onOpenOverlay('imagingReadiness'),
      openIntegration: () => onOpenOverlay('fhir'),
      openSyncConsole: () => onOpenOverlay('offline'),
    }),
    [
      props.alerts,
      props.cellular,
      props.snapshots.length,
      props.pacing,
      props.patient,
      props.imagingCase,
      props.syncStatus,
      onChangeWorkspace,
      onOpenOverlay,
    ],
  );

  const canViewRegenerationSimulation = experience.capabilities.includes('VIEW_REGENERATION_SIMULATION');
  const alertMode = experience.capabilities.includes('RUN_SANDBOX_SIMULATION')
    ? 'SANDBOX' as const
    : experience.capabilities.includes('REVIEW_ALERTS')
      ? 'ACKNOWLEDGE' as const
      : 'REVIEW' as const;

  const runtimeContext: WorkspaceRuntimeContext = {
    ...props,
    extensionContext,
    canViewRegenerationSimulation,
    alertMode,
  };

  return (
    <PersonaWorkspaceShell experience={experience}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold text-white">{meta.label}</h1>
          <p className="text-xs text-slate-400">{meta.description}</p>
        </div>
        <span className="font-mono text-xs text-slate-500">
          Simulated state · {new Date(cellular.timestamp).toLocaleTimeString()}
        </span>
      </div>

      <FeatureErrorBoundary featureName={activeModule.boundaryLabel} resetKey={activeWorkspace}>
        <Suspense fallback={<FeatureLoading />}>
          {activeModule.render(runtimeContext)}
        </Suspense>
      </FeatureErrorBoundary>
    </PersonaWorkspaceShell>
  );
};
