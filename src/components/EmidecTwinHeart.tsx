import { useMemo, useState } from 'react';
import type { CellularSensorMetrics, EpigeneticDosingState, NanogridPacingState, PatientProfile, PatientVitals } from '../types/bdcmr';
import type { LoadedEmidecCase } from '../services/miResearch/emidecCaseLoader';
import { getSchematicAhaSurfacePosition, toResearchHeartProjection } from '../services/miResearch/researchHeartProjection';
import { Real3DHeartCanvas } from './Real3DHeartCanvas';

// The renderer predates the EMIDEC views and requires simulation inputs. These
// fixed placeholders drive its generic animation; none is a case measurement.
const illustrationVitals: PatientVitals = {
  heartRateBpm: 72, systolicBp: 0, diastolicBp: 0, meanArterialPressure: 0,
  spO2Percent: 0, cardiacOutputLMin: 0, cardiacIndexLMinM2: 0,
  serumPotassiumMmolL: 0, cardiacTroponinNgMl: 0, temperatureCelsius: 0,
};
const illustrationCellular: CellularSensorMetrics = {
  timestamp: 0, singleCellImpedanceMagnitude: 0, singleCellImpedancePhaseDeg: 0,
  youngsModulusKPa: 0, wallStressKPa: 0, wallStrainPercent: 0,
  iCMConversionEstimate: 0, actionPotentialDuration90Ms: 0,
  calciumTransientAmplitude: 0, microECGNativeMv: 0, microECGShieldedMv: 0,
};
const illustrationDosing: EpigeneticDosingState = {
  formulation: 'GMT', infusionRateNlMin: 0, targetInfusionRateNlMin: 0,
  totalDeliveredUl: 0, deliveryVector: 'Fibroblast-Targeted LNP (mRNA)',
  lastDoseAdjustmentTimestamp: '', adjustmentReason: '', safetyCapNlMin: 0, pidOutputEffort: 0,
};
const illustrationPacing: NanogridPacingState = {
  activePacingEnabled: false, meshMaterial: 'PEDOT:PSS / Graphene-Elastomer',
  subthresholdCurrentMA: 0, pulseFrequencyBpm: 72, pulseWidthMs: 0,
  conductionVelocityMs: 0, impedanceOhms: 0, reentrySuppressionRate: 0,
  activeElectrodeChannels: 0, syncWithSinoatrialNode: false,
};

export function EmidecTwinHeart({ sourceCase }: { readonly sourceCase: LoadedEmidecCase }) {
  const [dimension, setDimension] = useState<'2D' | '3D'>('3D');
  const projection = useMemo(() => sourceCase.ahaProjection
    ? toResearchHeartProjection(sourceCase.ahaProjection, sourceCase.metadata ?? undefined)
    : null, [sourceCase]);
  const illustrationPatient = useMemo<PatientProfile>(() => ({
    id: sourceCase.id, mrnTokenized: sourceCase.id, patientFullNameMasked: `EMIDEC ${sourceCase.id}`,
    unmaskedName: '', age: 0, gender: 'Other', admissionDiagnosis: '', postInfarcDay: 0,
    infarctLocation: 'Source mask projection', baselineLVEF: 0, currentLVEF: 0,
    baselineScarAreaCm2: 0, currentScarAreaCm2: 0, iCMConversionRate: 0,
    tissueStiffnessKPa: 0, arrhythmiaShieldStatus: 'OPTIMAL_SHIELD',
  }), [sourceCase.id]);

  return (
    <section className="space-y-4 rounded-xl border border-slate-700 bg-slate-900/50 p-4" aria-labelledby="twin-heart-title">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">EMIDEC mask-derived schematic</p>
        <h2 id="twin-heart-title" className="mt-1 text-xl font-semibold">Twin heart · Case {sourceCase.id}</h2>
        <p className="mt-2 max-w-4xl text-sm text-slate-300">The heart shape and beat are generic illustrations. Colored segment markers summarize infarct and no-reflow voxels from this case’s source mask. They do not reproduce the MRI geometry or measure this patient’s heart function. Drag to rotate and hover over a marker to inspect its source counts.</p>
      </div>
      <div className="flex gap-2" role="group" aria-label="Twin heart view">
        {(['2D', '3D'] as const).map((mode) => <button key={mode} type="button" onClick={() => setDimension(mode)} aria-pressed={dimension === mode} className={`rounded-lg px-4 py-2 text-sm font-semibold ${dimension === mode ? 'bg-teal-400 text-slate-950' : 'bg-slate-800 text-slate-200'}`}>{mode} heart</button>)}
      </div>
      {projection && dimension === '2D' && (
        <div className="rounded-xl border border-slate-700 bg-slate-950 p-5">
          <h3 className="text-base font-semibold">AHA 17 segment map</h3>
          <p className="mt-1 text-xs text-slate-400">Schematic assignment of source mask voxel counts; position and area are not registered to the MRI.</p>
          <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <svg viewBox="0 0 400 480" className="mx-auto h-auto max-h-[480px] w-full max-w-[400px]" role="img" aria-label={`Schematic 2D heart with EMIDEC ${sourceCase.id} infarct and no-reflow segment markers`}>
              <defs><linearGradient id="twin-heart-fill" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#0e7490"/><stop offset="1" stopColor="#1e293b"/></linearGradient></defs>
              <path d="M160 90 C125 45 65 85 70 155 C72 230 130 340 200 420 C270 340 328 230 330 155 C335 85 275 45 240 90 C220 110 180 110 160 90Z" fill="url(#twin-heart-fill)" stroke="#67e8f9" strokeWidth="3" />
              <path d="M155 98 C145 55 145 35 165 25 M245 98 C255 55 255 35 235 25" fill="none" stroke="#155e75" strokeWidth="20" strokeLinecap="round" />
              {projection.segments.map((segment) => {
                const { uNorm, vNorm } = getSchematicAhaSurfacePosition(segment.segmentId);
                const angle = uNorm * Math.PI * 2;
                const y = 110 + vNorm * 300;
                const width = 114 * (1 - (y - 110) / 430);
                const x = 200 + Math.sin(angle) * width;
                const fill = segment.noReflowVoxels > 0 ? '#a78bfa' : segment.infarctVoxels > 0 ? '#fb7185' : '#94a3b8';
                return <g key={segment.segmentId}><circle cx={x} cy={y} r="13" fill={fill} stroke="#020617" strokeWidth="2" /><text x={x} y={y + 4} textAnchor="middle" fill="#020617" fontSize="10" fontWeight="bold">{segment.segmentId}</text></g>;
              })}
            </svg>
            <div className="grid grid-cols-2 content-start gap-2 sm:grid-cols-3">
              {projection.segments.map((segment) => <div key={segment.segmentId} className={`rounded-lg border p-2 text-xs ${segment.noReflowVoxels > 0 ? 'border-violet-400/60 bg-violet-500/15' : segment.infarctVoxels > 0 ? 'border-rose-400/60 bg-rose-500/15' : 'border-slate-700 bg-slate-800/60'}`}><p className="font-semibold">Segment {segment.segmentId}</p><p className="mt-1 text-slate-300">Infarct {segment.infarctVoxels.toLocaleString()}</p><p className="text-slate-300">No-reflow {segment.noReflowVoxels.toLocaleString()}</p></div>)}
            </div>
          </div>
        </div>
      )}
      {projection && dimension === '3D' ? (
        <div className="overflow-hidden rounded-xl border border-slate-700 bg-slate-950">
          <Real3DHeartCanvas
            key={sourceCase.id}
            patient={illustrationPatient}
            vitals={illustrationVitals}
            cellular={illustrationCellular}
            dosing={illustrationDosing}
            pacing={illustrationPacing}
            researchProjection={projection}
            presentationMode
            allowCrossSection={false}
            height="clamp(280px, 58vh, 600px)"
          />
        </div>
      ) : !projection && <p role="alert" className="text-amber-200">The source mask could not be projected onto the schematic heart: {sourceCase.ahaProjectionError}</p>}
      <div className="flex flex-wrap gap-4 text-xs text-slate-300">
        <span><span className="mr-1 text-rose-400">●</span>Infarct label: {sourceCase.labelCounts[3] ?? 0} voxels</span>
        <span><span className="mr-1 text-violet-400">●</span>No-reflow label: {sourceCase.labelCounts[4] ?? 0} voxels</span>
        <span>Source: EMIDEC MRI annotation · Anatomical shape and motion: illustrative model</span>
      </div>
    </section>
  );
}
