/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * BD-CMR — Transparent Cardiovascular Simulation & Myocardial Repair Research
 * Plug-and-Play Public API Barrel Export
 */

export * from './types/bdcmr';
export type { ECGDataPoint, ElectrophysiologyTelemetry } from './types/bdcmr';
export * from './services/qsre/quantumTunnelingEngine';
export * from './services/qsre/stochasticFokkerPlanck';
export * from './services/qsre/tensorDeformationField';
export * from './services/qsre/combinatorialTopology';
export * from './services/qsre/qsreKernel';
export * from './services/telemetry/electrophysiologySim';
export * from './services/ep';
export { EpLabWorkspace, EpHeartViewport3D, EpSignalStrip } from './components/ep';
export { LiveECGMonitor } from './components/dashboard/LiveECGMonitor';
export { TissueSimulationViewport } from './components/dashboard/TissueSimulationViewport';
export { ElectrophysiologyPanel } from './components/dashboard/ElectrophysiologyPanel';
export { BioelectronicsControlPanel } from './components/dashboard/BioelectronicsControlPanel';
export { QSREResponseVisualizer } from './components/qsre/QSREResponseVisualizer';
export { QuantumMetabolicCorrelationChart } from './components/qsre/QuantumMetabolicCorrelationChart';
export { StochasticEntropyVisualizer } from './components/qsre/StochasticEntropyVisualizer';
export { HighResolutionECGWaveformCanvas } from './components/qsre/HighResolutionECGWaveformCanvas';
export { PredictiveCellularRecoveryModel } from './components/qsre/PredictiveCellularRecoveryModel';
export { MultiPeriodTrendComparison } from './components/dashboard/MultiPeriodTrendComparison';
export { RigorousMathDefense } from './components/math-defense/RigorousMathDefense';
export { MathFormula } from './components/common/MathFormula';
