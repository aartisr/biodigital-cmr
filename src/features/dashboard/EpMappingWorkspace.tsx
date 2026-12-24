import { lazy, memo, useEffect, useMemo } from 'react';
import { buildPairedEmidecSubstrates } from '@aartisr/ep-core';
import { EMIDEC_EP_CASES } from '../../config/emidecEpCases';
import { EmidecPatientDetailsCard } from '../../components/research/EmidecPatientDetailsCard';
import { useEmidecCaseCatalog } from '../../hooks/useEmidecCaseCatalog';
import { isCaseReady } from '../../services/miResearch/emidecCaseSearch';

const EpLabWorkspace = lazy(() => Promise.all([import('@aartisr/ep-react'), import('@aartisr/ep-react/styles.css')]).then(([{ EpLabWorkspace }]) => ({ default: EpLabWorkspace })));
const isLocalDatasetBuild = import.meta.env?.DEV === true;

interface EpMappingWorkspaceProps {
  readonly caseId?: string;
  readonly onCaseSelect?: (caseId: string) => void;
}

export const EpMappingWorkspace = memo(function EpMappingWorkspace({ caseId, onCaseSelect }: EpMappingWorkspaceProps) {
  const {
    datasetCases, selectedCaseId, loadedCase, status, error, isLoading, isScanningDataset,
    selectCase,
  } = useEmidecCaseCatalog({ isLocalDatasetBuild });

  const availableCases = useMemo(() => new Set(datasetCases
    .filter((entry) => entry.hasMetadata && isCaseReady(entry))
    .map((entry) => entry.caseId)), [datasetCases]);

  useEffect(() => {
    if (caseId) {
      if (selectedCaseId !== caseId && availableCases.has(caseId)) selectCase(caseId);
      return;
    }
    if (!selectedCaseId) {
      const firstAvailable = EMIDEC_EP_CASES.find((entry) => availableCases.has(entry.id));
      if (firstAvailable) selectCase(firstAvailable.id);
    }
  }, [availableCases, caseId, selectedCaseId, selectCase]);

  const model = useMemo(() => {
    if (!loadedCase || !loadedCase.ahaProjection) return null;
    const myocardiumVoxels = (loadedCase.labelCounts[2] ?? 0)
      + (loadedCase.labelCounts[3] ?? 0)
      + (loadedCase.labelCounts[4] ?? 0);
    try {
      const paired = buildPairedEmidecSubstrates(loadedCase.id, loadedCase.ahaProjection, { myocardiumVoxels });
      return {
        substrate: {
          ...paired.infarctPlusNoReflow,
          title: loadedCase.id.startsWith('N')
            ? `EMIDEC ${loadedCase.id} · No infarct annotation`
            : (loadedCase.labelCounts[4] ?? 0) > 0
              ? `EMIDEC ${loadedCase.id} · Infarct and no-reflow labels`
              : `EMIDEC ${loadedCase.id} · Infarct annotation`,
        },
        myocardiumVoxels,
      };
    } catch (cause) {
      return { error: cause instanceof Error ? cause.message : 'Could not construct the research model.' };
    }
  }, [loadedCase]);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-teal-400/30 bg-teal-950/25 p-4" aria-labelledby="emidec-ep-heading">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">Source data · EMIDEC</p>
        <h2 id="emidec-ep-heading" className="mt-1 text-lg font-semibold text-white">EMIDEC MRI research cases</h2>
        <p className="mt-1 text-sm text-slate-300">
          Choose a case to model electrical travel from its published infarct and no-reflow mask labels.
          The MRI and case record are source data; the 3D heart, pacing, wavefronts, rotor detector, and IEGMs are simulations.
          The case selector here follows the same EMIDEC selection used throughout this research workspace.
          Expert-reviewed source labels can still contain errors and are not a 100% accurate clinical ground truth.
        </p>
        <label htmlFor="emidec-ep-case" className="mt-4 block text-sm font-medium text-slate-100">EMIDEC case</label>
        <select
          id="emidec-ep-case"
          value={selectedCaseId}
          onChange={(event) => {
            selectCase(event.target.value);
            onCaseSelect?.(event.target.value);
          }}
          disabled={isScanningDataset || datasetCases.length === 0}
          className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white focus:border-teal-300 focus:outline-none sm:max-w-xl"
        >
          {!selectedCaseId && <option value="">Select a case</option>}
          {datasetCases.map((entry) => (
            <option key={entry.caseId} value={entry.caseId} disabled={!availableCases.has(entry.caseId)}>
              {entry.caseId} · {entry.caseId.startsWith('N') ? 'Normal group' : 'Infarct group'}{!availableCases.has(entry.caseId) ? ' (record only)' : ''}
            </option>
          ))}
        </select>
        <p className="mt-2 text-xs text-slate-300" role="status">{status || (isScanningDataset ? 'Loading EMIDEC case catalog…' : '')}</p>
        {error && <p className="mt-2 text-sm text-amber-200" role="alert">{error}</p>}
        {loadedCase && (
          <div className="mt-3 text-xs text-slate-300">
            <p>Case {loadedCase.id} · Labeled myocardium {model && 'myocardiumVoxels' in model && typeof model.myocardiumVoxels === 'number' ? model.myocardiumVoxels.toLocaleString() : '—'} voxels · Infarct {loadedCase.labelCounts[3] ?? 0} voxels · No-reflow {loadedCase.labelCounts[4] ?? 0} voxels</p>
            <details className="mt-2"><summary className="cursor-pointer font-medium text-teal-200">View source case record</summary><div className="mt-2"><EmidecPatientDetailsCard metadata={loadedCase.metadata} compact /></div></details>
          </div>
        )}
        <p className="mt-3 text-xs text-slate-400">
          Source: <a className="underline" href="https://emidec.com/dataset" target="_blank" rel="noreferrer">EMIDEC dataset and terms</a> · Lalande et al., Data 2020. Noncommercial scientific research only.
        </p>
      </section>

      {isLoading && <p className="text-sm text-slate-300" role="status">Reading the selected MRI and mask…</p>}
      {loadedCase && !loadedCase.ahaProjection && <p className="rounded-lg border border-amber-500/40 p-3 text-sm text-amber-200" role="alert">The EMIDEC mask could not be projected: {loadedCase.ahaProjectionError}</p>}
      {model && 'error' in model && <p className="rounded-lg border border-amber-500/40 p-3 text-sm text-amber-200" role="alert">{model.error}</p>}
      {loadedCase && model && 'substrate' in model && (
        <EpLabWorkspace
          key={loadedCase.id}
          initialSubstrate={model.substrate}
          noticeSlot={<aside className="rounded-xl border border-sky-400/30 bg-sky-950/25 p-3 text-xs text-sky-100">EMIDEC Case {loadedCase.id} supplies anonymized MRI mask labels. This is a schematic, unvalidated electrical model, not a measured ECG, diagnosis, or treatment result.</aside>}
          theme="night"
        />
      )}
    </div>
  );
});
