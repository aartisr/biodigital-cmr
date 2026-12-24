import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { FileCode2, FileText, Printer } from 'lucide-react';
import { EMIDEC_EP_CASES } from '../config/emidecEpCases';
import { useEmidecCaseCatalog } from '../hooks/useEmidecCaseCatalog';
import { EmidecPatientDetailsCard } from './research/EmidecPatientDetailsCard';
import { createEmidecSimulationProfile } from '../services/miResearch/emidecSimulationProfile';
import { isCaseReady } from '../services/miResearch/emidecCaseSearch';
import { isWorkspaceId, type WorkspaceId } from '../types/workspace';
import { EmidecCaseBrowser } from './EmidecCaseBrowser';
import { EmidecHome } from './EmidecHome';
import { EmidecJourney, type JourneyView } from './EmidecJourney';

const EmidecTwinHeart = lazy(() => import('./EmidecTwinHeart').then(({ EmidecTwinHeart }) => ({ default: EmidecTwinHeart })));
const EpMappingWorkspace = lazy(() => import('../features/dashboard/EpMappingWorkspace').then(({ EpMappingWorkspace }) => ({ default: EpMappingWorkspace })));
const MiCmrCaseViewer = lazy(() => import('./research/MiCmrCaseViewer').then(({ MiCmrCaseViewer }) => ({ default: MiCmrCaseViewer })));
const EmidecSimulationWorkspaces = lazy(() => import('../App').then(({ EmidecSimulationWorkspaces }) => ({ default: EmidecSimulationWorkspaces })));
type View = 'HOME' | JourneyView | 'SIM';
type AdvancedWorkspace = Extract<WorkspaceId, 'QSRE_ENGINE' | 'MATH_DEFENSE'>;
const journeyOrder: readonly JourneyView[] = ['CASE', 'MRI', 'HEART', 'EP', 'INTERPRET'];
const isLocalDatasetBuild = import.meta.env?.DEV === true;
const getInitialSimulationWorkspace = (): WorkspaceId => {
  if (typeof window === 'undefined') return 'OVERVIEW';
  const requested = new URLSearchParams(window.location.search).get('workspace');
  return isWorkspaceId(requested) ? requested : 'OVERVIEW';
};
const getInitialView = (): View => {
  if (typeof window === 'undefined') return 'HOME';
  const params = new URLSearchParams(window.location.search);
  if (params.get('workspace') === 'EP_MAPPING') return 'EP';
  if (params.get('workspace') === 'IMAGING') return 'HEART';
  if (params.get('researchView') === 'imaging') return 'MRI';
  if (params.get('workspace') === 'RESEARCH') return 'CASE';
  if (params.get('workspace') === 'OVERVIEW') return 'HOME';
  if (params.has('workspace')) return 'SIM';
  return 'HOME';
};

export function EmidecResearchApp({ initialView }: { readonly initialView?: View } = {}) {
  const [view, setView] = useState<View>(initialView ?? getInitialView);
  const [furthestStep, setFurthestStep] = useState(() => {
    const start = initialView ?? getInitialView();
    return start === 'HOME' || start === 'SIM' ? 0 : journeyOrder.indexOf(start);
  });
  const [exampleRequested, setExampleRequested] = useState(false);
  const [simulationWorkspace, setSimulationWorkspace] = useState<WorkspaceId>(getInitialSimulationWorkspace);
  const { datasetCases, selectedCaseId, selectedCatalogCase, loadedCase, isScanningDataset, isLoading, status, error, selectCase, clearCase } = useEmidecCaseCatalog({ isLocalDatasetBuild });
  const availableCases = useMemo(() => new Set(datasetCases
    .filter((entry) => entry.hasMetadata)
    .map((entry) => entry.caseId)), [datasetCases]);
  const researchProfiles = useMemo(() => view === 'SIM' ? datasetCases.map((entry) => {
    return createEmidecSimulationProfile(entry.caseId, entry.metadata, loadedCase?.id === entry.caseId ? loadedCase : null);
  }) : [], [datasetCases, loadedCase, view]);

  useEffect(() => {
    if (view !== 'HOME' && view !== 'CASE' && !selectedCaseId) {
      if (availableCases.has('P069')) selectCase('P069');
      else if (datasetCases.length) selectCase(datasetCases[0].caseId);
    }
  }, [availableCases, datasetCases, selectedCaseId, selectCase, view]);

  useEffect(() => {
    if (!exampleRequested || isScanningDataset) return;
    const example = datasetCases.find((entry) => entry.caseId === 'P069' && isCaseReady(entry))
      ?? datasetCases.find(isCaseReady);
    if (example) selectCase(example.caseId);
    setExampleRequested(false);
  }, [datasetCases, exampleRequested, isScanningDataset, selectCase]);

  const showCase = (id: string) => {
    if (availableCases.has(id)) {
      selectCase(id);
      setFurthestStep(0);
      setView('CASE');
    }
  };
  const advanceTo = (next: JourneyView) => {
    setFurthestStep((reached) => Math.max(reached, journeyOrder.indexOf(next)));
    setView(next);
  };
  const openAdvancedWorkspace = (workspace: AdvancedWorkspace) => {
    setSimulationWorkspace(workspace);
    setView('SIM');
  };
  const myocardium = loadedCase
    ? (loadedCase.labelCounts[2] ?? 0) + (loadedCase.labelCounts[3] ?? 0) + (loadedCase.labelCounts[4] ?? 0)
    : selectedCatalogCase?.maskSummary?.myocardiumVoxels ?? 0;
  const ready = selectedCatalogCase ? isCaseReady(selectedCatalogCase) : false;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <a href="#research-content" className="sr-only focus:not-sr-only">Skip to main content</a>
      <header className="border-b border-slate-800 bg-slate-950 px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <button type="button" onClick={() => setView('HOME')} aria-label="BD-CMR home" className="flex items-center gap-3 text-left">
            <img src="/bdcmr-logo-64.png" alt="" className="h-10 w-10 object-contain" />
            <span><span className="block text-lg font-semibold">BD-CMR</span><span className="block text-xs text-teal-300">Cardiac MRI research prototype</span></span>
          </button>
          {view !== 'HOME' && <div className="w-full sm:w-auto sm:min-w-80">
            <label htmlFor="active-emidec-case" className="block text-xs font-semibold uppercase tracking-wide text-slate-400">Research case</label>
            <select id="active-emidec-case" value={selectedCaseId} onChange={(event) => showCase(event.target.value)} disabled={isScanningDataset || datasetCases.length === 0} className="mt-1 w-full rounded-lg border border-teal-400/50 bg-slate-900 px-3 py-2.5 text-sm text-white focus:outline-teal-300">
              {!selectedCaseId && <option value="">Select an EMIDEC case</option>}
              {datasetCases.map((entry) => <option key={entry.caseId} value={entry.caseId} disabled={!entry.hasMetadata}>Case {entry.caseId} · {entry.caseId.startsWith('N') ? 'Normal group' : 'Infarct group'}{!isCaseReady(entry) ? ' · Record only' : ''}</option>)}
            </select>
          </div>}
          <nav aria-label="Download research paper" className="ml-auto flex items-center gap-1.5">
            <a href="/bd-cmr-research-manuscript.pdf" download="bd-cmr-research-manuscript.pdf" title="Download research paper as PDF" aria-label="Download research paper as PDF" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-slate-200 hover:border-teal-300 hover:text-teal-200"><FileText aria-hidden="true" className="h-3.5 w-3.5" />PDF</a>
            <a href="/bd-cmr-research-manuscript.ps" download="bd-cmr-research-manuscript.ps" title="Download research paper as PostScript" aria-label="Download research paper as PostScript" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-slate-200 hover:border-teal-300 hover:text-teal-200"><Printer aria-hidden="true" className="h-3.5 w-3.5" />PS</a>
            <a href="/bd-cmr-research-manuscript.md" download="bd-cmr-research-manuscript.md" title="Download research paper as Markdown" aria-label="Download research paper as Markdown" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs font-semibold text-slate-200 hover:border-teal-300 hover:text-teal-200"><FileCode2 aria-hidden="true" className="h-3.5 w-3.5" />MD</a>
          </nav>
        </div>
      </header>
      <main id="research-content" className="mx-auto max-w-[1600px] space-y-5 px-4 py-6 sm:px-6">
        {view === 'HOME' && <EmidecHome onStartExample={() => { clearCase(); setFurthestStep(0); setExampleRequested(true); setView('CASE'); }} onBrowse={() => { clearCase(); setFurthestStep(0); setExampleRequested(false); setView('CASE'); }} />}
        {view !== 'HOME' && view !== 'SIM' && <EmidecJourney view={view} canVisualize={ready && Boolean(loadedCase)} furthestStep={furthestStep} onNavigate={setView} />}
        {view === 'SIM' && <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-4"><p className="text-xs font-bold uppercase tracking-wider text-teal-300">Optional research tools</p><h1 className="mt-1 text-xl font-semibold">{simulationWorkspace === 'QSRE_ENGINE' ? 'QSRE model explorer' : simulationWorkspace === 'MATH_DEFENSE' ? 'Advanced math and assumptions' : 'Additional simulations'}</h1><p className="mt-1 text-sm text-slate-300">Case {selectedCaseId || 'selection'} supplies source context. These workspaces use generated telemetry, treatment, and trends; their equations are illustrative and are not fitted to EMIDEC measurements.</p><button type="button" onClick={() => setView(furthestStep >= 4 ? 'INTERPRET' : 'CASE')} className="mt-3 rounded-lg border border-slate-600 px-3 py-2 text-sm text-teal-200">← Return to the guided case</button></section>}
        {view !== 'HOME' && <p className="text-xs text-slate-400">{selectedCaseId ? `Case ${selectedCaseId} · ` : ''}Source: MRI, mask, and case record. Twin heart, EP, and other workspace outputs are simulations.</p>}
        {view !== 'HOME' && error && <p role="alert" className="rounded-lg border border-amber-400/40 p-3 text-sm text-amber-200">{error}</p>}
        {view !== 'HOME' && (isScanningDataset || isLoading || (selectedCaseId && !ready)) && status && <p role="status" className="text-sm text-teal-200">{status}</p>}
        {view !== 'HOME' && view !== 'SIM' && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-400/25 bg-teal-950/20 p-4" aria-label="Guided journey actions">
          <button type="button" onClick={() => setView(view === 'CASE' ? 'HOME' : view === 'MRI' ? 'CASE' : view === 'HEART' ? 'MRI' : view === 'EP' ? 'HEART' : 'EP')} className="rounded-lg border border-slate-600 px-4 py-2 text-sm text-slate-200">← Previous step</button>
          {view !== 'INTERPRET' ? <button type="button" disabled={!ready || !loadedCase} onClick={() => advanceTo(view === 'CASE' ? 'MRI' : view === 'MRI' ? 'HEART' : view === 'HEART' ? 'EP' : 'INTERPRET')} className="rounded-lg bg-teal-300 px-5 py-3 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">{view === 'CASE' ? 'Next: inspect the MRI' : view === 'MRI' ? 'Next: see the twin heart' : view === 'HEART' ? 'Next: explore electrical activity' : 'Next: interpret the evidence'} →</button> : <button type="button" onClick={() => { setFurthestStep(0); setView('CASE'); }} className="rounded-lg bg-teal-300 px-5 py-3 text-sm font-bold text-slate-950">Explore another case →</button>}
        </div>}
        {view === 'CASE' && exampleRequested && <p role="status" className="rounded-lg border border-slate-700 p-4 text-sm text-slate-200">Opening the guided example…</p>}
        {view !== 'HOME' && !exampleRequested && <EmidecCaseBrowser cases={datasetCases} selectedCaseId={selectedCaseId} onSelect={showCase} activeView={view} loading={isScanningDataset} />}
        {view === 'CASE' && selectedCatalogCase && (
          <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
            <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-4">
              <h2 className="text-lg font-semibold">MRI mask labels</h2>
              <p className="mt-1 text-xs text-slate-400">Voxel counts in the supplied mask; they are not clinical scar measurements.</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-slate-400">Labeled myocardium</dt><dd className="mt-1 font-mono text-lg">{myocardium.toLocaleString()}</dd></div>
                <div><dt className="text-slate-400">Infarct label</dt><dd className="mt-1 font-mono text-lg">{(loadedCase?.labelCounts[3] ?? selectedCatalogCase.maskSummary?.infarctVoxels ?? 0).toLocaleString()}</dd></div>
                <div><dt className="text-slate-400">No-reflow label</dt><dd className="mt-1 font-mono text-lg">{(loadedCase?.labelCounts[4] ?? selectedCatalogCase.maskSummary?.noReflowVoxels ?? 0).toLocaleString()}</dd></div>
                <div><dt className="text-slate-400">Source alignment</dt><dd className={`mt-1 ${ready ? 'text-teal-300' : 'text-amber-300'}`}>{ready ? 'MRI and mask verified' : 'Record only · alignment review'}</dd></div>
              </dl>
              <p className="mt-4 text-sm text-slate-300">Start with the actual image and annotations. The models come later in the journey.</p>
            </section>
            <EmidecPatientDetailsCard metadata={loadedCase?.metadata ?? selectedCatalogCase.metadata ?? null} />
          </div>
        )}
        {view !== 'CASE' && selectedCatalogCase && !ready && <p role="alert" className="rounded-lg border border-amber-400/40 p-4 text-sm text-amber-200">Case {selectedCaseId} has a source record, but its MRI and mask cannot be used together: {selectedCatalogCase.maskSummary?.issue ?? 'the source pair is incomplete.'} Choose an MRI-ready case in the browser above for the visualizations.</p>}
        {view === 'HEART' && loadedCase && <Suspense fallback={<p role="status">Loading the twin heart…</p>}><EmidecTwinHeart sourceCase={loadedCase} /></Suspense>}
        {view === 'EP' && ready && <Suspense fallback={<p role="status">Loading EP mapping…</p>}><EpMappingWorkspace key={selectedCaseId} caseId={selectedCaseId} onCaseSelect={showCase} /></Suspense>}
        {view === 'MRI' && ready && <Suspense fallback={<p role="status">Loading source MRI viewer…</p>}><MiCmrCaseViewer key={selectedCaseId} caseId={selectedCaseId} onCaseSelect={showCase} showSchematicHandoff={false} /></Suspense>}
        {view === 'SIM' && selectedCaseId && loadedCase && <Suspense fallback={<p role="status">Loading the simulation workspaces…</p>}><EmidecSimulationWorkspaces researchProfiles={researchProfiles} selectedResearchCaseId={selectedCaseId} onSelectResearchCase={showCase} onOpenResearchView={setView} initialWorkspace={simulationWorkspace} /></Suspense>}
        {view === 'INTERPRET' && selectedCatalogCase && <section className="rounded-xl border border-slate-700 bg-slate-900/60 p-5" aria-labelledby="evidence-summary-title">
          <h2 id="evidence-summary-title" className="text-xl font-semibold">What Case {selectedCaseId} can tell us</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <div className="rounded-lg border border-teal-400/30 p-4"><h3 className="font-semibold text-teal-200">Observed source</h3><p className="mt-2 text-sm text-slate-300">An anonymized MRI, expert-reviewed mask, and case text. The mask labels include {selectedCatalogCase.maskSummary?.infarctVoxels.toLocaleString() ?? 'unknown'} infarct voxels and {selectedCatalogCase.maskSummary?.noReflowVoxels.toLocaleString() ?? 'unknown'} no-reflow voxels.</p></div>
            <div className="rounded-lg border border-sky-400/30 p-4"><h3 className="font-semibold text-sky-200">Model exploration</h3><p className="mt-2 text-sm text-slate-300">The twin heart projects mask counts onto generic anatomy. EP mapping uses a mask-derived substrate to simulate wave travel, pacing, and virtual signals.</p></div>
            <div className="rounded-lg border border-amber-400/30 p-4"><h3 className="font-semibold text-amber-200">Open questions</h3><p className="mt-2 text-sm text-slate-300">Neither model establishes this person’s measured electrical activity, arrhythmia risk, treatment response, or clinical outcome. Test sensitivity and compare cases before making a research claim.</p></div>
          </div>
        </section>}
        {view === 'INTERPRET' && loadedCase && <section className="rounded-xl border border-sky-400/25 bg-sky-950/15 p-5" aria-labelledby="advanced-models-title">
          <p className="text-xs font-bold uppercase tracking-wider text-sky-300">Optional next question</p>
          <h2 id="advanced-models-title" className="mt-1 text-xl font-semibold">Which assumptions would a deeper model need?</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">Carry Case {selectedCaseId} into the research sandbox. Its MRI labels provide context; the following tools are exploratory mathematical scenarios, not patient-specific predictions.</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4"><h3 className="font-semibold text-white">QSRE model explorer</h3><p className="mt-1 text-sm text-slate-300">Explore generated stochastic, topology, tensor, and other model views. Their telemetry and material parameters are synthetic.</p><button type="button" onClick={() => openAdvancedWorkspace('QSRE_ENGINE')} className="mt-4 rounded-lg border border-sky-300/60 px-4 py-2 text-sm font-semibold text-sky-200 hover:bg-sky-300/10">Explore QSRE →</button></div>
            <div className="rounded-xl border border-slate-700 bg-slate-900/70 p-4"><h3 className="font-semibold text-white">Advanced math and assumptions</h3><p className="mt-1 text-sm text-slate-300">Read the equations, sensitivity examples, implementation limits, and evidence needed to test the hypotheses.</p><button type="button" onClick={() => openAdvancedWorkspace('MATH_DEFENSE')} className="mt-4 rounded-lg border border-sky-300/60 px-4 py-2 text-sm font-semibold text-sky-200 hover:bg-sky-300/10">Examine the math →</button></div>
          </div>
        </section>}
        {view !== 'HOME' && <details className="rounded-lg border border-slate-800 px-4 py-3"><summary className="cursor-pointer text-sm text-slate-300">Optional tools and navigation</summary><div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => setView('HOME')} className="rounded-lg border border-slate-700 px-3 py-2 text-sm">Overview</button><button type="button" onClick={() => { setSimulationWorkspace('OVERVIEW'); setView('SIM'); }} disabled={!loadedCase} className="rounded-lg border border-slate-700 px-3 py-2 text-sm disabled:opacity-40">Open other simulation workspaces</button></div><p className="mt-2 text-xs text-slate-400">The main five-step path remains available above.</p></details>}
      </main>
    </div>
  );
}
