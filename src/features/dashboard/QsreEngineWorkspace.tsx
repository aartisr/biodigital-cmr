import { useMemo } from 'react';
import { QSREResponseVisualizer } from '../../components/qsre/QSREResponseVisualizer';
import { QuantumMetabolicCorrelationChart } from '../../components/qsre/QuantumMetabolicCorrelationChart';
import { StochasticEntropyVisualizer } from '../../components/qsre/StochasticEntropyVisualizer';
import { HighResolutionECGWaveformCanvas } from '../../components/qsre/HighResolutionECGWaveformCanvas';
import { PredictiveCellularRecoveryModel } from '../../components/qsre/PredictiveCellularRecoveryModel';
import { TissueSimulationViewport } from '../../components/dashboard/TissueSimulationViewport';
import { ModelCouplingSummary } from '../../components/dashboard/ModelCouplingSummary';
import { QsreResearchStory } from '../../components/qsre/QsreResearchStory';
import { SimulationBoundaryNotice } from '../../components/ui/SimulationBoundaryNotice';
import type {
  CellularSensorMetrics,
  EpigeneticDosingState,
  NanogridPacingState,
  PatientProfile,
  PatientVitals,
} from '../../types/bdcmr';
import type { WorkspaceId } from '../../types/workspace';
import { DEFAULT_QUANTUM_PARAMS, calculateQuantumTunneling } from '../../services/qsre/quantumTunnelingEngine';
import { buildIllustrativeFokkerPlanckGrid } from '../../services/qsre/stochasticFokkerPlanck';
import { buildMyocardialSyncytiumGraph } from '../../services/qsre/combinatorialTopology';

export interface QsreEngineWorkspaceProps {
  readonly patient: PatientProfile;
  readonly cellular: CellularSensorMetrics;
  readonly pacing: NanogridPacingState;
  readonly dosing: EpigeneticDosingState;
  readonly vitals: PatientVitals;
  readonly onChangeWorkspace: (workspace: WorkspaceId) => void;
}

/**
 * Self-contained plug-and-play QSRE Engine workspace module.
 * Memoizes expensive illustrative physics calculations so live telemetry ticks
 * do not recompute invariant grids and topology metrics unnecessarily.
 */
export const QsreEngineWorkspace = ({
  patient,
  cellular,
  pacing,
  dosing,
  vitals,
  onChangeWorkspace,
}: QsreEngineWorkspaceProps) => {
  const quantumState = useMemo(
    () => calculateQuantumTunneling(DEFAULT_QUANTUM_PARAMS),
    [],
  );
  const fokkerPlanckGrid = useMemo(
    () => buildIllustrativeFokkerPlanckGrid(pacing.subthresholdCurrentMA, patient.currentLVEF),
    [pacing.subthresholdCurrentMA, patient.currentLVEF],
  );
  const topologyMetrics = useMemo(
    () => buildMyocardialSyncytiumGraph(pacing.activePacingEnabled, 0.8).metrics,
    [pacing.activePacingEnabled],
  );
  const stochasticState = useMemo(
    () => ({
      voltageMv: cellular.microECGNativeMv,
      calciumMicroMolar: cellular.calciumTransientAmplitude,
      sodiumMilliMolar: 14.5,
      intracellularPh: 6.95,
    }),
    [cellular.microECGNativeMv, cellular.calciumTransientAmplitude],
  );

  return (
    <div className="flex flex-col gap-6">
      <QsreResearchStory patient={patient} onReviewAssumptions={() => onChangeWorkspace('MATH_DEFENSE')} onReturnToEp={() => onChangeWorkspace('EP_MAPPING')} />
      <SimulationBoundaryNotice kind="MATHEMATICAL_MODEL" />
      <QSREResponseVisualizer
        quantumParams={DEFAULT_QUANTUM_PARAMS}
        quantumState={quantumState}
        fokkerPlanckGrid={fokkerPlanckGrid}
        stochasticState={stochasticState}
        topologyMetrics={topologyMetrics}
        onUpdateQuantumParams={() => {}}
        isBioMeshActive={pacing.activePacingEnabled}
        cellularTimestamp={cellular.timestamp}
        subthresholdCurrentMa={pacing.subthresholdCurrentMA}
        infarctConversionPercent={patient.iCMConversionRate}
        patient={patient}
        cellular={cellular}
        pacing={pacing}
        dosing={dosing}
        vitals={vitals}
      />

      <PredictiveCellularRecoveryModel
        patient={patient}
        cellular={cellular}
        pacing={pacing}
        dosing={dosing}
        vitals={vitals}
        onOpenTherapy={() => onChangeWorkspace('THERAPY')}
      />

      <HighResolutionECGWaveformCanvas
        currentTimestamp={cellular.timestamp}
        subthresholdCurrentMa={pacing.subthresholdCurrentMA}
        pacingActive={pacing.activePacingEnabled}
        infarctConversionPercent={patient.iCMConversionRate}
        conductionVelocityMs={pacing.conductionVelocityMs}
        patientToken={patient.mrnTokenized}
        infarctLocation={patient.infarctLocation}
      />

      <QuantumMetabolicCorrelationChart
        currentTimestamp={cellular.timestamp}
        subthresholdCurrentMa={pacing.subthresholdCurrentMA}
        pacingActive={pacing.activePacingEnabled}
        infarctConversionPercent={patient.iCMConversionRate}
      />

      <StochasticEntropyVisualizer
        currentTimestamp={cellular.timestamp}
        voltageMv={cellular.microECGNativeMv}
        calciumMicroMolar={cellular.calciumTransientAmplitude}
        subthresholdCurrentMa={pacing.subthresholdCurrentMA}
        pacingActive={pacing.activePacingEnabled}
        infarctConversionPercent={patient.iCMConversionRate}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <TissueSimulationViewport
          simulationTimeMs={cellular.timestamp}
          rescueProgressPercent={patient.iCMConversionRate}
          isBioMeshActive={pacing.activePacingEnabled}
        />
        <ModelCouplingSummary
          patient={patient}
          pacing={pacing}
          onReviewAssumptions={() => onChangeWorkspace('MATH_DEFENSE')}
        />
      </div>
    </div>
  );
};
