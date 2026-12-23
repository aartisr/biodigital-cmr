import type { EpPatientInput } from '@aartisr/ep-core';
import type { PatientProfile } from '../../types/bdcmr';

/** Pass only the fields the portable EP model accepts. */
export function toEpPatientInput(patient: PatientProfile): EpPatientInput {
  return {
    id: patient.id,
    mrnTokenized: patient.mrnTokenized,
    admissionDiagnosis: patient.admissionDiagnosis,
    infarctLocation: patient.infarctLocation,
    currentScarAreaCm2: patient.currentScarAreaCm2,
    tissueStiffnessKPa: patient.tissueStiffnessKPa,
    iCMConversionRate: patient.iCMConversionRate,
  };
}
