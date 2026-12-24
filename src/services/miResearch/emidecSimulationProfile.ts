import type { PatientProfile } from '../../types/bdcmr';
import type { EmidecCaseMetadata } from './emidecCaseMetadata';
import type { LoadedEmidecCase } from './emidecCaseLoader';

const field = (metadata: EmidecCaseMetadata | null | undefined, name: string): string | undefined =>
  metadata?.fields.find((item) => item.label.toLowerCase().replace(/[^a-z0-9]/g, '') === name)?.value;

/** Bridges a real EMIDEC identifier to the legacy *simulation* interface. */
export function createEmidecSimulationProfile(
  caseId: string,
  metadata: EmidecCaseMetadata | null | undefined,
  loadedCase?: LoadedEmidecCase | null,
): PatientProfile {
  const age = Number(field(metadata, 'age'));
  const sex = field(metadata, 'sex')?.toUpperCase();
  const ef = Number(field(metadata, 'fevg'));
  const normal = caseId.startsWith('N');
  const total = loadedCase
    ? (loadedCase.labelCounts[2] ?? 0) + (loadedCase.labelCounts[3] ?? 0) + (loadedCase.labelCounts[4] ?? 0)
    : 0;
  const infarctFraction = total > 0 ? ((loadedCase?.labelCounts[3] ?? 0) + (loadedCase?.labelCounts[4] ?? 0)) / total : normal ? 0 : 0.15;
  const scenarioScar = Math.round(infarctFraction * 300) / 10;
  return {
    id: caseId,
    mrnTokenized: `EMIDEC ${caseId}`,
    patientFullNameMasked: `EMIDEC ${caseId}`,
    unmaskedName: `EMIDEC ${caseId}`,
    age: Number.isFinite(age) && age > 0 ? age : 0,
    gender: sex === 'M' || sex === 'F' ? sex : 'Other',
    admissionDiagnosis: normal ? 'No infarct annotation in source mask' : 'Infarct annotation in source mask',
    postInfarcDay: 0,
    infarctLocation: 'Schematic projection only',
    baselineLVEF: Number.isFinite(ef) && ef > 0 ? ef : 0,
    currentLVEF: Number.isFinite(ef) && ef > 0 ? ef : 0,
    baselineScarAreaCm2: scenarioScar,
    currentScarAreaCm2: scenarioScar,
    iCMConversionRate: 0,
    tissueStiffnessKPa: 14 + infarctFraction * 12,
    arrhythmiaShieldStatus: 'OPTIMAL_SHIELD',
  };
}
