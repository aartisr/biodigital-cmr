import { lazy, Suspense, type ReactNode } from 'react';
import { FeatureErrorBoundary } from '../../components/ui/FeatureErrorBoundary';
import { FeatureLoading } from '../../components/ui/FeatureLoading';
import type { ActiveAlert, AlertRule } from '../../types/alerts';
import type {
  CellularSensorMetrics,
  ClinicalRole,
  ClinicalSnapshot,
  EpigeneticDosingState,
  NanogridPacingState,
  NetworkLatencyProfile,
  PatientProfile,
  PatientVitals,
  SystemOperatingMode,
} from '../../types/bdcmr';
import type { SyncEngineStatus } from '../../services/offlineSyncEngine';
import type { DashboardOverlayId, DashboardOverlayState } from './dashboardOverlayState';
import type { PersonaCapability } from '../../types/persona';
import type { ResearchHeartProjection } from '../../services/miResearch/researchHeartProjection';

const AlertsDrawer = lazy(() => import('../../components/AlertsDrawer').then(({ AlertsDrawer }) => ({ default: AlertsDrawer })));
const HospitalIntegrationModal = lazy(() => import('../../components/HospitalIntegrationModal').then(({ HospitalIntegrationModal }) => ({ default: HospitalIntegrationModal })));
const AuditLogModal = lazy(() => import('../../components/AuditLogModal').then(({ AuditLogModal }) => ({ default: AuditLogModal })));
const OfflineReplayModal = lazy(() => import('../../components/OfflineReplayModal').then(({ OfflineReplayModal }) => ({ default: OfflineReplayModal })));
const FullScreenHeartVisualizer = lazy(() => import('../../components/FullScreenHeartVisualizer').then(({ FullScreenHeartVisualizer }) => ({ default: FullScreenHeartVisualizer })));
const SignedPdfExportModal = lazy(() => import('../../components/SignedPdfExportModal').then(({ SignedPdfExportModal }) => ({ default: SignedPdfExportModal })));
const PublicDatasetCatalogModal = lazy(() => import('../../components/PublicDatasetCatalogModal').then(({ PublicDatasetCatalogModal }) => ({ default: PublicDatasetCatalogModal })));
const SideBySidePatientComparisonModal = lazy(() => import('../../components/SideBySidePatientComparisonModal').then(({ SideBySidePatientComparisonModal }) => ({ default: SideBySidePatientComparisonModal })));
const RegenerativePredictionModal = lazy(() => import('../../components/RegenerativePredictionModal').then(({ RegenerativePredictionModal }) => ({ default: RegenerativePredictionModal })));
const QuickSaveSnapshotModal = lazy(() => import('../../components/QuickSaveSnapshotModal').then(({ QuickSaveSnapshotModal }) => ({ default: QuickSaveSnapshotModal })));
const ClinicalImagingReadinessModal = lazy(() => import('../../components/ClinicalImagingReadinessModal').then(({ ClinicalImagingReadinessModal }) => ({ default: ClinicalImagingReadinessModal })));

export interface DashboardOverlaysProps {
  overlay: DashboardOverlayState;
  close: (overlay: DashboardOverlayId) => void;
  rules: AlertRule[];
  alertHistory: ActiveAlert[];
  volume: number;
  soundEnabled: boolean;
  onUpdateThreshold: (ruleId: string, threshold: number) => void;
  onChangeVolume: (volume: number) => void;
  onToggleMute: () => void;
  onTriggerSimulation: (type: 'WALL_STRESS' | 'ARRHYTHMIA_SHIELD' | 'CLEAR') => void;
  alertInteractionMode: 'REVIEW' | 'SANDBOX';
  patient: PatientProfile;
  cellular: CellularSensorMetrics;
  vitals: PatientVitals;
  dosing: EpigeneticDosingState;
  pacing: NanogridPacingState;
  currentRole: ClinicalRole;
  syncStatus: SyncEngineStatus;
  onChangeNetworkProfile: (profile: NetworkLatencyProfile) => void;
  onFlushBuffer: () => void;
  onClearBuffer: () => void;
  snapshots: ClinicalSnapshot[];
  onTakeSnapshot: (label?: string) => void;
  onDeleteSnapshot: (id: string) => void;
  onUpdateSnapshotLabel: (id: string, label: string) => void;
  onApplySnapshot: (snapshot: ClinicalSnapshot) => void;
  operatingMode: SystemOperatingMode;
  capabilities: readonly PersonaCapability[];
  researchProjection?: ResearchHeartProjection | null;
}

const OverlaySlot = ({
  id,
  name,
  isOpen,
  children,
}: {
  readonly id: DashboardOverlayId;
  readonly name: string;
  readonly isOpen: boolean;
  readonly children: ReactNode;
}) => {
  if (!isOpen) return null;
  return (
    <FeatureErrorBoundary featureName={name} resetKey={`${id}-${isOpen}`}>
      <Suspense fallback={<FeatureLoading />}>
        {children}
      </Suspense>
    </FeatureErrorBoundary>
  );
};

/** Owns isolated lazy feature overlays so a single modal failure never disrupts the dashboard shell. */
export const DashboardOverlays = ({
  overlay,
  close,
  rules,
  alertHistory,
  volume,
  soundEnabled,
  onUpdateThreshold,
  onChangeVolume,
  onToggleMute,
  onTriggerSimulation,
  alertInteractionMode,
  patient,
  cellular,
  vitals,
  dosing,
  pacing,
  currentRole,
  syncStatus,
  onChangeNetworkProfile,
  onFlushBuffer,
  onClearBuffer,
  snapshots,
  onTakeSnapshot,
  onDeleteSnapshot,
  onUpdateSnapshotLabel,
  onApplySnapshot,
  operatingMode,
  capabilities,
  researchProjection,
}: DashboardOverlaysProps) => (
  <>
    <OverlaySlot id="alerts" name="Alerts drawer" isOpen={overlay.alerts}>
      <AlertsDrawer isOpen onClose={() => close('alerts')} rules={rules} onUpdateThreshold={onUpdateThreshold} alertHistory={alertHistory} volume={volume} onChangeVolume={onChangeVolume} soundEnabled={soundEnabled} onToggleMute={onToggleMute} onTriggerSimulation={onTriggerSimulation} interactionMode={alertInteractionMode} />
    </OverlaySlot>
    <OverlaySlot id="fhir" name="Hospital integration modal" isOpen={overlay.fhir}>
      <HospitalIntegrationModal isOpen onClose={() => close('fhir')} patient={patient} cellular={cellular} vitals={vitals} dosing={dosing} pacing={pacing} />
    </OverlaySlot>
    <OverlaySlot id="imagingReadiness" name="Imaging readiness modal" isOpen={overlay.imagingReadiness}>
      <ClinicalImagingReadinessModal isOpen onClose={() => close('imagingReadiness')} patient={patient} />
    </OverlaySlot>
    <OverlaySlot id="audit" name="Audit log modal" isOpen={overlay.audit}>
      <AuditLogModal isOpen onClose={() => close('audit')} />
    </OverlaySlot>
    <OverlaySlot id="offline" name="Offline replay modal" isOpen={overlay.offline}>
      <OfflineReplayModal isOpen onClose={() => close('offline')} syncStatus={syncStatus} onChangeProfile={onChangeNetworkProfile} onFlushBuffer={onFlushBuffer} onClearBuffer={onClearBuffer} />
    </OverlaySlot>
    <OverlaySlot id="heart" name="Full-screen heart visualizer" isOpen={overlay.heart}>
      <FullScreenHeartVisualizer isOpen onClose={() => close('heart')} patient={patient} vitals={vitals} cellular={cellular} pacing={pacing} researchProjection={researchProjection} />
    </OverlaySlot>
    <OverlaySlot id="pdf" name="PDF report export modal" isOpen={overlay.pdf}>
      <SignedPdfExportModal isOpen onClose={() => close('pdf')} patient={patient} cellular={cellular} vitals={vitals} dosing={dosing} pacing={pacing} currentRole={currentRole} />
    </OverlaySlot>
    <OverlaySlot id="datasets" name="Public dataset catalog" isOpen={overlay.datasets}>
      <PublicDatasetCatalogModal isOpen onClose={() => close('datasets')} />
    </OverlaySlot>
    <OverlaySlot id="comparison" name="Patient comparison modal" isOpen={overlay.comparison}>
      <SideBySidePatientComparisonModal isOpen onClose={() => close('comparison')} activePatient={patient} activeVitals={vitals} activeCellular={cellular} activePacing={pacing} activeDosing={dosing} />
    </OverlaySlot>
    <OverlaySlot id="prediction" name="Regenerative prediction modal" isOpen={overlay.prediction && capabilities.includes('VIEW_REGENERATION_SIMULATION')}>
      <RegenerativePredictionModal isOpen onClose={() => close('prediction')} patient={patient} cellular={cellular} vitals={vitals} dosing={dosing} pacing={pacing} allowWhatIf={capabilities.includes('RUN_REGENERATION_WHAT_IF')} />
    </OverlaySlot>
    <OverlaySlot id="snapshots" name="Snapshots modal" isOpen={overlay.snapshots}>
      <QuickSaveSnapshotModal isOpen onClose={() => close('snapshots')} snapshots={snapshots} onTakeSnapshot={onTakeSnapshot} onDeleteSnapshot={onDeleteSnapshot} onUpdateSnapshotLabel={onUpdateSnapshotLabel} onApplySnapshotParameters={onApplySnapshot} livePatient={patient} liveCellular={cellular} livePacing={pacing} liveDosing={dosing} liveVitals={vitals} liveOperatingMode={operatingMode} />
    </OverlaySlot>
  </>
);
