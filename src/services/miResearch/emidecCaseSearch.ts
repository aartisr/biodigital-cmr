import type { EmidecCaseCatalogEntry } from './emidecCaseMetadata';

export type CaseGroup = 'all' | 'featured' | 'normal' | 'infarct';
export type NoReflowFilter = 'all' | 'present' | 'absent';
export type CaseAvailability = 'all' | 'ready' | 'record-only';
export type CaseSort = 'id' | 'burden' | 'age';

export interface EmidecCaseFilters {
  readonly query: string;
  readonly group: CaseGroup;
  readonly noReflow: NoReflowFilter;
  readonly availability: CaseAvailability;
  readonly sort: CaseSort;
}

export const getSourceField = (entry: EmidecCaseCatalogEntry, key: string): string =>
  entry.metadata?.fields.find((field) => field.label.toLowerCase().replace(/[^a-z0-9]/g, '') === key)?.value ?? '';

export const getInfarctFraction = (entry: EmidecCaseCatalogEntry): number => {
  const summary = entry.maskSummary;
  return summary && summary.myocardiumVoxels > 0
    ? (summary.infarctVoxels + summary.noReflowVoxels) / summary.myocardiumVoxels
    : 0;
};

export const isCaseReady = (entry: EmidecCaseCatalogEntry): boolean =>
  entry.hasImage && entry.hasMask && entry.maskSummary?.imageMaskAligned === true;

export function filterEmidecCases(
  cases: readonly EmidecCaseCatalogEntry[],
  filters: EmidecCaseFilters,
  featuredIds: ReadonlySet<string>,
): EmidecCaseCatalogEntry[] {
  const tokens = filters.query.toLowerCase().replace(/[-_]/g, ' ').trim().split(/\s+/).filter(Boolean);
  const filtered = cases.filter((entry) => {
    const summary = entry.maskSummary;
    const hasInfarct = (summary?.infarctVoxels ?? 0) + (summary?.noReflowVoxels ?? 0) > 0;
    if (filters.group === 'featured' && !featuredIds.has(entry.caseId)) return false;
    if (filters.group === 'normal' && !entry.caseId.startsWith('N')) return false;
    if (filters.group === 'infarct' && !entry.caseId.startsWith('P')) return false;
    if (filters.noReflow === 'present' && !summary?.noReflowVoxels) return false;
    if (filters.noReflow === 'absent' && (!summary || summary.noReflowVoxels > 0)) return false;
    if (filters.availability === 'ready' && !isCaseReady(entry)) return false;
    if (filters.availability === 'record-only' && isCaseReady(entry)) return false;
    if (!tokens.length) return true;
    const sex = getSourceField(entry, 'sex').toLowerCase();
    const text = [
      entry.caseId, entry.caseId.startsWith('N') ? 'normal' : 'pathological infarct',
      hasInfarct ? 'infarct scar' : 'no infarct annotation',
      summary?.noReflowVoxels ? 'no reflow' : '',
      isCaseReady(entry) ? 'ready aligned' : 'record only alignment review',
      'age', getSourceField(entry, 'age'), 'fevg ef ejection fraction', getSourceField(entry, 'fevg'),
      sex, sex === 'f' ? 'female' : sex === 'm' ? 'male' : '',
    ].join(' ').toLowerCase();
    return tokens.every((token) => {
      if (token === 'female' || token === 'f') return sex === 'f';
      if (token === 'male' || token === 'm') return sex === 'm';
      return text.includes(token);
    });
  });
  return filtered.sort((a, b) => {
    if (filters.sort === 'burden') return getInfarctFraction(b) - getInfarctFraction(a) || a.caseId.localeCompare(b.caseId);
    if (filters.sort === 'age') return (Number(getSourceField(a, 'age')) || 999) - (Number(getSourceField(b, 'age')) || 999) || a.caseId.localeCompare(b.caseId);
    return a.caseId.localeCompare(b.caseId);
  });
}
