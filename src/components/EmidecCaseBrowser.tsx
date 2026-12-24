import { useEffect, useMemo, useState } from 'react';
import { EMIDEC_EP_CASES } from '../config/emidecEpCases';
import type { EmidecCaseCatalogEntry } from '../services/miResearch/emidecCaseMetadata';
import {
  filterEmidecCases, getInfarctFraction, getSourceField, isCaseReady,
  type CaseAvailability, type CaseGroup, type CaseSort, type NoReflowFilter,
} from '../services/miResearch/emidecCaseSearch';

const featuredIds = new Set<string>(EMIDEC_EP_CASES.map((entry) => entry.id));

export function EmidecCaseBrowser({ cases, selectedCaseId, onSelect, activeView, loading }: {
  readonly cases: readonly EmidecCaseCatalogEntry[];
  readonly selectedCaseId: string;
  readonly onSelect: (caseId: string) => void;
  readonly activeView: string;
  readonly loading: boolean;
}) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<CaseGroup>('all');
  const [noReflow, setNoReflow] = useState<NoReflowFilter>('all');
  const [availability, setAvailability] = useState<CaseAvailability>('all');
  const [sort, setSort] = useState<CaseSort>('id');
  const [open, setOpen] = useState(() => activeView === 'CASE' && !selectedCaseId);
  const extraFilterCount = Number(noReflow !== 'all') + Number(availability !== 'all') + Number(sort !== 'id');
  useEffect(() => setOpen(activeView === 'CASE' && !selectedCaseId), [activeView, selectedCaseId]);
  const matches = useMemo(() => filterEmidecCases(cases, { query, group, noReflow, availability, sort }, featuredIds), [cases, query, group, noReflow, availability, sort]);
  const readyCount = useMemo(() => cases.filter(isCaseReady).length, [cases]);

  return <section className="rounded-xl border border-slate-700 bg-slate-900/55 p-4" aria-labelledby="emidec-browser-heading">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 id="emidec-browser-heading" className="text-lg font-semibold">Browse all 100 EMIDEC cases</h2><p className="mt-1 text-xs text-slate-400">{loading ? 'Loading the compact case index…' : `Search the source catalog instantly. MRI and masks load only when you choose a case. ${readyCount} have matching MRI/mask spatial grids.`}</p></div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-teal-200">{open ? 'Hide browser' : 'Browse cases'}</button>
    </div>
    {open && <>
      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div><label htmlFor="case-search" className="block text-xs font-semibold text-slate-300">Search ID, age, sex, EF, or label</label><input id="case-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try P069, female, or no reflow" className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white" /></div>
        <div><label htmlFor="case-group" className="block text-xs font-semibold text-slate-300">Group</label><select id="case-group" value={group} onChange={(event) => setGroup(event.target.value as CaseGroup)} className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm"><option value="all">All cases</option><option value="featured">Ten examples</option><option value="normal">Normal group (N)</option><option value="infarct">Infarct group (P)</option></select></div>
      </div>
      <details className="mt-3 rounded-lg border border-slate-700 bg-slate-950/35 px-3 py-2"><summary className="cursor-pointer text-sm font-medium text-teal-200">More filters{extraFilterCount ? ` · ${extraFilterCount} active` : ''}</summary><div className="mt-3 grid gap-3 border-t border-slate-700 pt-3 sm:grid-cols-3">
        <div><label htmlFor="case-no-reflow" className="block text-xs font-semibold text-slate-300">No-reflow label</label><select id="case-no-reflow" value={noReflow} onChange={(event) => setNoReflow(event.target.value as NoReflowFilter)} className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm"><option value="all">Any</option><option value="present">Present</option><option value="absent">Absent</option></select></div>
        <div><label htmlFor="case-availability" className="block text-xs font-semibold text-slate-300">Visualization</label><select id="case-availability" value={availability} onChange={(event) => setAvailability(event.target.value as CaseAvailability)} className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm"><option value="all">All</option><option value="ready">MRI/mask aligned</option><option value="record-only">Record only</option></select></div>
        <div><label htmlFor="case-sort" className="block text-xs font-semibold text-slate-300">Sort by</label><select id="case-sort" value={sort} onChange={(event) => setSort(event.target.value as CaseSort)} className="mt-1 w-full rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm"><option value="id">Case ID</option><option value="burden">Infarct mask fraction</option><option value="age">Age</option></select></div>
      </div></details>
      <p role="status" className="mt-3 text-xs text-slate-300">{loading ? 'Loading cases…' : `${matches.length} of ${cases.length} cases match`}</p>
      <div className="mt-3 max-h-[360px] overflow-y-auto rounded-lg border border-slate-700 p-2" aria-label="EMIDEC case results">
        {matches.length === 0 ? <p className="p-3 text-sm text-slate-300">No cases match. Try clearing a filter or searching a case ID.</p> : <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{matches.map((entry) => {
          const ready = isCaseReady(entry);
          const summary = entry.maskSummary;
          const sex = getSourceField(entry, 'sex');
          const age = getSourceField(entry, 'age');
          const ef = getSourceField(entry, 'fevg');
          return <button key={entry.caseId} type="button" onClick={() => { onSelect(entry.caseId); setOpen(false); }} aria-pressed={entry.caseId === selectedCaseId} className={`rounded-lg border p-3 text-left text-sm transition-colors ${entry.caseId === selectedCaseId ? 'border-teal-300 bg-teal-400/15' : 'border-slate-700 bg-slate-950/70 hover:border-slate-500'}`}>
            <span className="flex items-center justify-between gap-2"><strong className="text-base text-white">{entry.caseId}</strong><span className={`text-[11px] ${ready ? 'text-teal-300' : 'text-amber-300'}`}>{ready ? 'MRI ready' : 'Record only'}</span></span>
            <span className="mt-1 block text-xs text-slate-300">{entry.caseId.startsWith('N') ? 'Normal group' : 'Infarct group'} · {age ? `Age ${age}` : 'Age unknown'} · {sex === 'F' ? 'Female' : sex === 'M' ? 'Male' : 'Sex unknown'}{ef ? ` · FEVG ${ef}` : ''}</span>
            <span className="mt-2 block text-xs text-slate-400">{summary ? `Infarct/no-reflow labels ${(getInfarctFraction(entry) * 100).toFixed(1)}% of labeled myocardium · No-reflow ${summary.noReflowVoxels.toLocaleString()} voxels` : 'Mask summary unavailable'}</span>
          </button>;
        })}</div>}
      </div>
      <p className="mt-2 text-xs text-slate-400">Fractions come from annotation voxel counts, not clinical scar measurements. “Record only” means the MRI/mask pair failed alignment or could not be read; its source text remains available.</p>
    </>}
  </section>;
}
