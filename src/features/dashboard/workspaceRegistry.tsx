import { lazy, type ReactNode } from 'react';
import { AlertBanner } from '../../components/AlertBanner';
import { ClinicalProtocolReference } from '../../components/ClinicalProtocolReference';
import { ImagingWorkspace } from '../../components/ImagingWorkspace';
import { MonitoringWorkspace } from '../../components/MonitoringWorkspace';
import { OverviewWorkspace } from '../../components/OverviewWorkspace';
import { ReviewWorkspace } from '../../components/ReviewWorkspace';
import { TherapyWorkspace } from '../../components/TherapyWorkspace';
import { PersonaExtensionSlot, type PersonaExtensionContext } from '../../components/persona/PersonaExtensionSlot';
import { SimulationBoundaryNotice } from '../../components/ui/SimulationBoundaryNotice';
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
import type { WorkspaceId } from '../../types/workspace';
import type { SyncEngineStatus } from '../../services/offlineSyncEngine';
import type { DashboardOverlayId } from './dashboardOverlayState';
import { AssessmentWorkspaceHost } from '../assessment/AssessmentWorkspaceHost';
import { toEpPatientInput } from './epPatientAdapter';

// Lazy plug-and-play feature modules (loaded on demand only when the workspace opens)
const VitalsMonitor = lazy(() => import('../../components/VitalsMonitor').then(({ VitalsMonitor }) => ({ default: VitalsMonitor })));
const CellularMetricsGrid = lazy(() => import('../../components/CellularMetricsGrid').then(({ CellularMetricsGrid }) => ({ default: CellularMetricsGrid })));
const MicroECGCanvas = lazy(() => Promise.all([import('@aartisr/ep-react'), import('@aartisr/ep-react/styles.css')]).then(([{ MicroECGCanvas }]) => ({ default: MicroECGCanvas })));
const DigitalTwinRemodeling = lazy(() => import('../../components/DigitalTwinRemodeling').then(({ DigitalTwinRemodeling }) => ({ default: DigitalTwinRemodeling })));
const ClosedLoopController = lazy(() => import('../../components/ClosedLoopController').then(({ ClosedLoopController }) => ({ default: ClosedLoopController })));
const PatientTrendAnalysis = lazy(() => import('../../components/PatientTrendAnalysis').then(({ PatientTrendAnalysis }) => ({ default: PatientTrendAnalysis })));
const MultiPeriodTrendComparison = lazy(() => import('../../components/dashboard/MultiPeriodTrendComparison').then(({ MultiPeriodTrendComparison }) => ({ default: MultiPeriodTrendComparison })));
const PredictiveCellularRecoveryModel = lazy(() => import('../../components/qsre/PredictiveCellularRecoveryModel').then(({ PredictiveCellularRecoveryModel }) => ({ default: PredictiveCellularRecoveryModel })));
const RigorousMathDefense = lazy(() => import('../../components/math-defense/RigorousMathDefense').then(({ RigorousMathDefense }) => ({ default: RigorousMathDefense })));
const ResearchWorkspace = lazy(() => import('../../components/research/ResearchWorkspace').then(({ ResearchWorkspace }) => ({ default: ResearchWorkspace })));
const EpLabWorkspace = lazy(() => Promise.all([import('@aartisr/ep-react'), import('@aartisr/ep-react/styles.css')]).then(([{ EpLabWorkspace }]) => ({ default: EpLabWorkspace })));
const QsreEngineWorkspace = lazy(() => import('./QsreEngineWorkspace').then(({ QsreEngineWorkspace }) => ({ default: QsreEngineWorkspace })));
const IntegrationHubWorkspace = lazy(() => import('./IntegrationHubWorkspace').then(({ IntegrationHubWorkspace }) => ({ default: IntegrationHubWorkspace })));

export interface WorkspaceRuntimeContext {
  readonly activeWorkspace: WorkspaceId;
  readonly currentRole: ClinicalRole;
  readonly experience: PersonaExperience;
  readonly extensionContext: PersonaExtensionContext;
  readonly patient: PatientProfile;
  readonly operatingMode: SystemOperatingMode;
  readonly dosing: EpigeneticDosingState;
  readonly pacing: NanogridPacingState;
  readonly vitals: PatientVitals;
  readonly cellular: CellularSensorMetrics;
  readonly syncStatus: SyncEngineStatus;
  readonly imagingCase: ClinicalImagingCase;
  readonly alerts: ActiveAlert[];
  readonly snapshots: ClinicalSnapshot[];
  readonly canViewRegenerationSimulation: boolean;
  readonly alertMode: 'SANDBOX' | 'ACKNOWLEDGE' | 'REVIEW';
  readonly alertControls: {
    readonly isSilenced: boolean;
    readonly silenceCountdown: number;
    readonly soundEnabled: boolean;
    readonly volume: number;
    readonly onToggleMute: () => void;
    readonly onChangeVolume: (value: number) => void;
    readonly onSilence: () => void;
    readonly onCancelSilence: () => void;
    readonly onAcknowledge: (id: string) => void;
    readonly onTriggerSimulation: (type: 'WALL_STRESS' | 'ARRHYTHMIA_SHIELD' | 'CLEAR') => void;
  };
  readonly onChangeWorkspace: (workspace: WorkspaceId) => void;
  readonly onOpenOverlay: (overlay: DashboardOverlayId) => void;
  readonly onUpdateOperatingMode: (request: { mode: SystemOperatingMode; role: ClinicalRole; reason: string }) => void;
  readonly onAdjustDosing: (request: { dosing: Partial<EpigeneticDosingState>; role: ClinicalRole; reason: string }) => void;
  readonly onAdjustPacing: (request: { pacing: Partial<NanogridPacingState>; role: ClinicalRole; reason: string }) => void;
}

export interface WorkspaceModuleDefinition {
  readonly id: WorkspaceId;
  readonly boundaryLabel: string;
  readonly render: (ctx: WorkspaceRuntimeContext) => ReactNode;
}

/**
 * Single-source-of-truth plug-and-play workspace registry.
 * Every major capability plugs into BD-CMR through one typed definition and is
 * automatically isolated inside its own error boundary and lazy Suspense slot.
 */
export const workspaceRegistry: Record<WorkspaceId, WorkspaceModuleDefinition> = {
  OVERVIEW: {
    id: 'OVERVIEW',
    boundaryLabel: 'Overview workspace',
    render: (ctx) => (
      <>
        <PersonaExtensionSlot experience={ctx.experience} workspace="OVERVIEW" context={ctx.extensionContext} />
        <OverviewWorkspace
          patient={ctx.patient}
          vitals={ctx.vitals}
          cellular={ctx.cellular}
          dosing={ctx.dosing}
          pacing={ctx.pacing}
          alerts={ctx.alerts}
          onOpenMonitoring={() => ctx.onChangeWorkspace('MONITORING')}
          onReviewAlerts={() => ctx.onOpenOverlay('alerts')}
          onOpenWorkspace={ctx.onChangeWorkspace}
        />
      </>
    ),
  },
  MONITORING: {
    id: 'MONITORING',
    boundaryLabel: 'Monitoring workspace',
    render: (ctx) => (
      <>
        <AlertBanner
          activeAlerts={ctx.alerts}
          isSilenced={ctx.alertControls.isSilenced}
          silenceCountdown={ctx.alertControls.silenceCountdown}
          soundEnabled={ctx.alertControls.soundEnabled}
          volume={ctx.alertControls.volume}
          onToggleMute={ctx.alertControls.onToggleMute}
          onChangeVolume={ctx.alertControls.onChangeVolume}
          onSilence={ctx.alertControls.onSilence}
          onCancelSilence={ctx.alertControls.onCancelSilence}
          onAcknowledge={ctx.alertControls.onAcknowledge}
          onOpenAlertsDrawer={() => ctx.onOpenOverlay('alerts')}
          onTriggerSimulation={ctx.alertControls.onTriggerSimulation}
          interactionMode={ctx.alertMode}
        />
        <MonitoringWorkspace
          timestamp={ctx.cellular.timestamp}
          alerts={ctx.alerts}
          onReviewAlerts={() => ctx.onOpenOverlay('alerts')}
        >
          <PersonaExtensionSlot experience={ctx.experience} workspace="MONITORING" context={ctx.extensionContext} />
          <VitalsMonitor vitals={ctx.vitals} patient={ctx.patient} />
          <CellularMetricsGrid cellular={ctx.cellular} patient={ctx.patient} />
          <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="xl:col-span-12">
              <MicroECGCanvas cellular={ctx.cellular} pacing={ctx.pacing} />
            </div>
          </div>
        </MonitoringWorkspace>
      </>
    ),
  },
  EP_MAPPING: {
    id: 'EP_MAPPING',
    boundaryLabel: 'Electrophysiology mapping workspace',
    render: (ctx) => (
      <EpLabWorkspace
        patient={toEpPatientInput(ctx.patient)}
        initialBioMeshActive={ctx.pacing.activePacingEnabled}
        noticeSlot={<SimulationBoundaryNotice kind="EP_MAPPING" />}
        theme="night"
      />
    ),
  },
  MI_SPECTRUM: {
    id: 'MI_SPECTRUM',
    boundaryLabel: 'MI spectrum workspace',
    render: (ctx) => (
      <AssessmentWorkspaceHost workspace={ctx.activeWorkspace} capabilities={ctx.experience.capabilities} />
    ),
  },
  IMAGING: {
    id: 'IMAGING',
    boundaryLabel: 'Imaging workspace',
    render: (ctx) => (
      <ImagingWorkspace
        onOpenReadiness={() => ctx.onOpenOverlay('imagingReadiness')}
        onOpenFullscreen={() => ctx.onOpenOverlay('heart')}
      >
        <PersonaExtensionSlot experience={ctx.experience} workspace="IMAGING" context={ctx.extensionContext} />
        <DigitalTwinRemodeling
          patient={ctx.patient}
          cellular={ctx.cellular}
          dosing={ctx.dosing}
          pacing={ctx.pacing}
          vitals={ctx.vitals}
          onOpenHeartVisualizer={() => ctx.onOpenOverlay('heart')}
        />
      </ImagingWorkspace>
    ),
  },
  RESEARCH: {
    id: 'RESEARCH',
    boundaryLabel: 'Research workspace',
    render: () => <ResearchWorkspace />,
  },
  REVIEW: {
    id: 'REVIEW',
    boundaryLabel: 'Review workspace',
    render: (ctx) => (
      <ReviewWorkspace
        snapshotsCount={ctx.snapshots.length}
        onOpenSnapshots={() => ctx.onOpenOverlay('snapshots')}
        onOpenAudit={() => ctx.onOpenOverlay('audit')}
        onOpenReport={() => ctx.onOpenOverlay('pdf')}
        onOpenPrediction={ctx.canViewRegenerationSimulation ? () => ctx.onOpenOverlay('prediction') : undefined}
      >
        <PersonaExtensionSlot experience={ctx.experience} workspace="REVIEW" context={ctx.extensionContext} />
        <MultiPeriodTrendComparison
          patient={ctx.patient}
          vitals={ctx.vitals}
          cellular={ctx.cellular}
          onOpenPrediction={ctx.canViewRegenerationSimulation ? () => ctx.onOpenOverlay('prediction') : undefined}
        />
        <PatientTrendAnalysis
          patient={ctx.patient}
          vitals={ctx.vitals}
          cellular={ctx.cellular}
          onOpenPrediction={ctx.canViewRegenerationSimulation ? () => ctx.onOpenOverlay('prediction') : undefined}
        />
        <ClinicalProtocolReference />
      </ReviewWorkspace>
    ),
  },
  THERAPY: {
    id: 'THERAPY',
    boundaryLabel: 'Therapy workspace',
    render: (ctx) => (
      <TherapyWorkspace
        operatingMode={ctx.operatingMode}
        dosing={ctx.dosing}
        onOpenMonitoring={() => ctx.onChangeWorkspace('MONITORING')}
      >
        <ClosedLoopController
          operatingMode={ctx.operatingMode}
          onUpdateOperatingMode={ctx.onUpdateOperatingMode}
          dosing={ctx.dosing}
          onAdjustDosing={ctx.onAdjustDosing}
          pacing={ctx.pacing}
          onAdjustPacing={ctx.onAdjustPacing}
          currentRole={ctx.currentRole}
          interactionMode={ctx.experience.capabilities.includes('PROPOSE_PACING_CHANGE') ? 'sandbox' : 'read'}
        />
        <PredictiveCellularRecoveryModel
          patient={ctx.patient}
          cellular={ctx.cellular}
          pacing={ctx.pacing}
          dosing={ctx.dosing}
          vitals={ctx.vitals}
        />
        <ClinicalProtocolReference />
      </TherapyWorkspace>
    ),
  },
  QSRE_ENGINE: {
    id: 'QSRE_ENGINE',
    boundaryLabel: 'QSRE Engine workspace',
    render: (ctx) => (
      <QsreEngineWorkspace
        patient={ctx.patient}
        cellular={ctx.cellular}
        pacing={ctx.pacing}
        dosing={ctx.dosing}
        vitals={ctx.vitals}
        onChangeWorkspace={ctx.onChangeWorkspace}
      />
    ),
  },
  MATH_DEFENSE: {
    id: 'MATH_DEFENSE',
    boundaryLabel: 'Math Defense workspace',
    render: () => (
      <>
        <SimulationBoundaryNotice kind="MATHEMATICAL_MODEL" />
        <RigorousMathDefense />
      </>
    ),
  },
  INTEGRATION_HUB: {
    id: 'INTEGRATION_HUB',
    boundaryLabel: 'Integration Hub workspace',
    render: () => <IntegrationHubWorkspace />,
  },
};
