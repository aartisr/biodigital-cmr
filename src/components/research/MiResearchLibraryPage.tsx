import { useMemo, useState } from 'react';
import { selectPublicMiResearchContent } from '../../services/miResearch/selectPublicMiResearchContent';
import { publishedMiResearchRegistry } from '../../config/miResearch/publishedRegistry';
import { isMiResearchReviewOverdue } from '../../services/miResearch/validateMiResearchRegistry';
import { SyntheticReproducibilityDemo } from './SyntheticReproducibilityDemo';
import type { MiResearchEntry, MiResearchRegistry, MiResearchRevision } from '../../types/miResearch';

type MiResearchDisplayRecord = MiResearchEntry | MiResearchRevision['snapshot'];

const kindLabels = {
  CLAIM: 'Evidence note',
  TERM: 'Terminology',
  DATASET: 'Dataset',
  METHOD: 'Method',
  QUESTION: 'Research question',
} as const;

const isMiResearchEntryKind = (value: string): value is MiResearchEntry['kind'] =>
  Object.prototype.hasOwnProperty.call(kindLabels, value);

const getEntryTitle = (entry: MiResearchDisplayRecord): string => {
  switch (entry.kind) {
    case 'CLAIM': return entry.statement;
    case 'TERM': return entry.preferredLabel;
    case 'DATASET': return entry.datasetName;
    case 'METHOD': return entry.methodName;
    case 'QUESTION': return entry.question;
  }
};

const getEntrySourceIds = (entry: MiResearchEntry): string[] => Array.from(new Set([
  ...entry.sourceIds,
  ...(entry.kind === 'TERM' ? entry.mappings.flatMap((mapping) => mapping.sourceIds) : []),
]));

const getRevisionSourceIds = (revision: MiResearchRevision): string[] => Array.from(new Set([
  ...revision.snapshot.sourceIds,
  ...(revision.snapshot.kind === 'TERM'
    ? revision.snapshot.mappings.flatMap((mapping) => mapping.sourceIds)
    : []),
]));

const getSearchText = (entry: MiResearchEntry, sources: MiResearchRegistry['sources']): string => {
  const entryText = (() => {
    switch (entry.kind) {
    case 'CLAIM':
      return [entry.statement, entry.scope, entry.uncertainty, ...entry.limitations].join(' ');
    case 'TERM':
      return [
        entry.preferredLabel, entry.definition, entry.sourceAuthority, entry.sourceVersion,
        ...entry.mappings.flatMap((mapping) => [mapping.relationship, mapping.rationale]),
        ...entry.limitations,
      ].join(' ');
    case 'DATASET':
      return [entry.datasetName, entry.steward, entry.populationAndSetting, ...entry.modalities, entry.accessRequirements, ...entry.limitations].join(' ');
    case 'METHOD':
      return [entry.methodName, entry.purpose, entry.validationEvidence, ...entry.requiredInputs, ...entry.outputTypes, ...entry.limitations].join(' ');
    case 'QUESTION':
      return [entry.question, entry.rationale, entry.evidenceSummary, entry.representationConsiderations, ...entry.limitations].join(' ');
    }
  })();
  const sourceIds = new Set(getEntrySourceIds(entry));
  const sourceText = sources
    .filter((source) => sourceIds.has(source.id))
    .flatMap((source) => [source.title, source.citation, source.persistentIdentifier ?? ''])
    .join(' ');
  return `${entryText} ${sourceText}`;
};

const renderEntryDetails = (entry: MiResearchDisplayRecord, registry: MiResearchRegistry) => {
  switch (entry.kind) {
    case 'CLAIM':
      return <>
        <p>{entry.scope}</p>
        <p><strong>Uncertainty:</strong> {entry.uncertainty}</p>
      </>;
    case 'TERM':
      return <>
        <p>{entry.definition}</p>
        <p><strong>Authority:</strong> {entry.sourceAuthority} · {entry.sourceVersion}</p>
        {entry.mappings.length > 0 && (
          <ul className="list-disc space-y-1 pl-5">
            {entry.mappings.map((mapping) => {
              const target = registry.entries.find((candidate) =>
                candidate.id === mapping.targetTermId && candidate.status === 'APPROVED' && candidate.kind === 'TERM');
              if (!target || target.kind !== 'TERM') return null;
              return <li key={`${entry.id}-${target.id}`}>
                {target.preferredLabel}: {mapping.relationship.replaceAll('_', ' ').toLowerCase()}.
                {' '}{mapping.rationale}
              </li>;
            })}
          </ul>
        )}
      </>;
    case 'DATASET':
      return <>
        <p>{entry.populationAndSetting}</p>
        <p><strong>Steward:</strong> {entry.steward}</p>
        <p><strong>Modalities:</strong> {entry.modalities.join(', ') || 'Not specified'}</p>
        <p><strong>Access:</strong> {entry.accessStatus} — {entry.accessRequirements}</p>
        <p><strong>Terms:</strong> {entry.licenseOrTerms}</p>
        {entry.catalogOnly && <p>This is a catalog entry, not an assessment or endorsement by BD-CMR.</p>}
      </>;
    case 'METHOD':
      return <>
        <p>{entry.purpose}</p>
        <p><strong>Version:</strong> {entry.softwareVersion}</p>
        <p><strong>Inputs:</strong> {entry.requiredInputs.join(', ') || 'Not specified'}</p>
        <p><strong>Outputs:</strong> {entry.outputTypes.join(', ') || 'Not specified'}</p>
        <p><strong>Reported validation:</strong> {entry.validationEvidence}</p>
        <p><strong>Terms:</strong> {entry.licenseOrTerms}</p>
      </>;
    case 'QUESTION':
      return <>
        <p>{entry.rationale}</p>
        <p><strong>Evidence summary:</strong> {entry.evidenceSummary}</p>
        <p><strong>Status:</strong> {entry.questionStatus.replaceAll('_', ' ').toLowerCase()}</p>
        <p><strong>Data and method needs:</strong> {entry.dataAndMethodNeeds.join('; ') || 'Not specified'}</p>
        <p><strong>Representation considerations:</strong> {entry.representationConsiderations}</p>
      </>;
  }
};

export const MiResearchLibraryPage = ({
  registry = publishedMiResearchRegistry,
  onOpenImaging = () => undefined,
}: {
  registry?: MiResearchRegistry;
  onOpenImaging?: () => void;
}) => {
  const selection = useMemo(() => selectPublicMiResearchContent(registry), [registry]);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<'ALL' | MiResearchEntry['kind']>('ALL');

  const filteredEntries = useMemo(() => {
    if (selection.status !== 'READY') return [];
    const normalizedQuery = query.trim().toLowerCase();
    return selection.entries.filter((entry) =>
      (kind === 'ALL' || entry.kind === kind)
      && (!normalizedQuery || getSearchText(entry, selection.sources).toLowerCase().includes(normalizedQuery)));
  }, [kind, query, selection]);

  const sourceById = selection.status === 'READY'
    ? new Map(selection.sources.map((source) => [source.id, source]))
    : new Map();
  const revisionsByEntry = new Map<string, MiResearchRevision[]>();
  const reviewById = new Map(selection.status === 'READY'
    ? selection.reviews.map((review) => [review.id, review])
    : []);
  const reviewerById = new Map(selection.status === 'READY'
    ? selection.reviewers.map((reviewer) => [reviewer.id, reviewer])
    : []);
  if (selection.status === 'READY') {
    selection.revisions.forEach((revision) => {
      const revisions = revisionsByEntry.get(revision.contentId) ?? [];
      revisions.push(revision);
      revisionsByEntry.set(revision.contentId, revisions);
    });
  }
  const asOfDate = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6 text-slate-100">
      <section aria-labelledby="library-title" className="max-w-3xl space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-300">Research and education · 01 Discover</p>
        <h3 id="library-title" className="text-2xl font-bold tracking-tight sm:text-3xl">Myocardial infarction research library</h3>
        <p className="text-base leading-relaxed text-slate-300">
          A source-linked index for terminology, evidence notes, datasets, methods, and research questions.
          Entries appear here only after all required role-specific reviews are recorded.
        </p>
      </section>
      <p className="rounded-xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-sm leading-relaxed text-amber-100">
        This library is for research discovery and education, not diagnosis or treatment. It is not a
        clinical decision-support system. The separate BD-CMR simulation uses synthetic, illustrative data.
      </p>

      <SyntheticReproducibilityDemo />

      <section aria-labelledby="public-cmr-viewer-title" className="flex flex-col gap-4 rounded-xl border border-sky-300/20 bg-sky-300/[0.045] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <h3 id="public-cmr-viewer-title" className="text-lg font-semibold text-white">Explore public cardiac MRI annotations</h3>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
            Inspect EMIDEC image and label files in synchronized 2D slices and a 3D label-derived surface.
            Files stay on this device; the imaging lab is the next step in this research journey.
          </p>
        </div>
        <button type="button" onClick={onOpenImaging} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-teal-300 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-teal-200">
          Open the imaging lab
        </button>
      </section>

      {selection.status === 'INVALID' ? (
        <section aria-labelledby="content-error-title" className="rounded-xl border border-rose-400/25 bg-rose-400/[0.06] p-5 text-rose-100" role="alert">
          <h3 id="content-error-title" className="font-semibold">Research content is temporarily unavailable</h3>
          <p className="mt-2 text-sm text-rose-100/80">The published content registry did not pass its integrity checks. No entries are being displayed.</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
            {selection.issues.map((issue, index) => <li key={`${issue.path}-${index}`}>{issue.path}: {issue.message}</li>)}
          </ul>
        </section>
      ) : selection.entries.length === 0 ? (
        <section className="rounded-xl border border-white/10 bg-slate-900/55 p-6 sm:p-8" aria-labelledby="empty-library-title">
          <h3 id="empty-library-title" className="text-xl font-semibold text-white">No reviewed entries are published yet</h3>
          <p className="mt-2 max-w-2xl leading-relaxed text-slate-300">
            Working drafts are deliberately kept out of this library until their sources, limitations,
            reviewer decisions, and publication metadata have been checked. The public library does not
            load or expose those drafts.
          </p>
        </section>
      ) : (
        <section aria-labelledby="entries-title" className="space-y-5">
          <h3 id="entries-title" className="text-xl font-semibold text-white">Reviewed entries</h3>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem]">
            <div>
              <label htmlFor="research-search" className="mb-1 block text-sm font-medium">Search reviewed entries</label>
              <input id="research-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
                className="min-h-11 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500"
                placeholder="Search terms, topics, limitations..." />
            </div>
            <div>
              <label htmlFor="research-kind" className="mb-1 block text-sm font-medium">Entry type</label>
              <select id="research-kind" value={kind} onChange={(event) => {
                const value = event.target.value;
                setKind(value === 'ALL' || isMiResearchEntryKind(value) ? value : 'ALL');
              }}
                className="min-h-11 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-base text-slate-100">
                <option value="ALL">All types</option>
                {Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
          </div>
          {filteredEntries.length === 0 ? (
            <p className="rounded-lg border border-white/10 bg-slate-900/55 p-5 text-slate-300" role="status">No reviewed entries match those filters.</p>
          ) : (
            <div className="space-y-4">
              {filteredEntries.map((entry) => {
                const overdue = isMiResearchReviewOverdue(entry, asOfDate);
                const revisions = (revisionsByEntry.get(entry.id) ?? [])
                  .slice()
                  .sort((first, second) => first.version - second.version);
                return (
                  <article key={entry.id} className="space-y-4 rounded-xl border border-white/10 bg-slate-900/55 p-5 shadow-sm sm:p-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-teal-300/10 px-3 py-1 text-xs font-semibold text-teal-200">{kindLabels[entry.kind]}</span>
                      <span className="rounded-full bg-white/[0.08] px-3 py-1 text-xs font-semibold text-slate-200">Reviewed</span>
                      {overdue && <span className="rounded-full bg-amber-300/10 px-3 py-1 text-xs font-semibold text-amber-200">Review overdue</span>}
                    </div>
                    <h4 className="text-lg font-semibold leading-snug text-white">{getEntryTitle(entry)}</h4>
                    <div className="space-y-2 text-sm leading-relaxed text-slate-300 [&_a]:text-teal-300 [&_a]:underline [&_a]:underline-offset-2">
                      {renderEntryDetails(entry, registry)}
                    </div>
                    {entry.limitations.length > 0 && (
                      <section aria-label="Limitations" className="rounded-lg border border-white/5 bg-slate-950/40 p-4">
                        <h5 className="font-semibold text-white">Limitations</h5>
                        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
                          {entry.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
                        </ul>
                      </section>
                    )}
                    <p className="text-xs text-slate-400">
                      Version {entry.version} · Last reviewed {entry.lastReviewedAt ?? 'date not recorded'} · Next review {entry.nextReviewAt ?? 'not scheduled'}
                    </p>
                    <section aria-label="Sources">
                      <h5 className="text-sm font-semibold text-white">Sources</h5>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                        {getEntrySourceIds(entry).map((sourceId) => {
                          const source = sourceById.get(sourceId);
                          return source ? <li key={source.id}>
                            <a href={source.canonicalUrl} target="_blank" rel="noopener noreferrer" className="text-teal-300 underline underline-offset-2">
                              {source.citation}
                            </a>
                            <span className="text-slate-400"> — {source.accessStatus}; {source.licenseOrTerms}</span>
                          </li> : null;
                        })}
                      </ul>
                    </section>
                    {revisions.length > 0 && (
                      <section aria-label={`Approved version history for ${getEntryTitle(entry)}`}>
                        <h5 className="text-sm font-semibold text-white">Approved version history</h5>
                        <div className="mt-2 space-y-2">
                          {revisions.map((revision) => {
                            const snapshot = revision.snapshot;
                            const revisionReviews = revision.reviewIds
                              .map((reviewId) => reviewById.get(reviewId))
                              .filter((review) => review !== undefined);
                            return (
                              <details key={revision.id} className="rounded-lg border border-white/10 bg-slate-950/40 p-4">
                                <summary className="cursor-pointer font-medium text-slate-100">
                                  Version {revision.version}{revision.version === entry.version ? ' (current)' : ''}
                                  {' · approved snapshot · '}{revision.changedAt}
                                </summary>
                                <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-300 [&_a]:text-teal-300 [&_a]:underline [&_a]:underline-offset-2">
                                  <p><strong>Change summary:</strong> {revision.changeSummary}</p>
                                  <h6 className="font-semibold text-white">{getEntryTitle(snapshot)}</h6>
                                  {renderEntryDetails(snapshot, registry)}
                                  {snapshot.limitations.length > 0 && (
                                    <div>
                                      <h6 className="font-semibold text-white">Limitations</h6>
                                      <ul className="list-disc pl-5">
                                        {snapshot.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
                                      </ul>
                                    </div>
                                  )}
                                  <div>
                                    <h6 className="font-semibold text-white">Sources for this version</h6>
                                    <ul className="list-disc pl-5">
                                      {getRevisionSourceIds(revision).map((sourceId) => {
                                        const source = sourceById.get(sourceId);
                                        return source ? <li key={source.id}>
                                          <a href={source.canonicalUrl} target="_blank" rel="noopener noreferrer" className="text-teal-300 underline underline-offset-2">
                                            {source.citation}
                                          </a>
                                        </li> : null;
                                      })}
                                    </ul>
                                  </div>
                                  <div>
                                    <h6 className="font-semibold text-white">Reviews</h6>
                                    <ul className="list-disc pl-5">
                                      {revisionReviews.map((review) => {
                                        const reviewer = reviewerById.get(review.reviewerId);
                                        const publicName = reviewer?.publicCreditConsent
                                          ? reviewer.displayName?.trim()
                                          : undefined;
                                        const role = review.role.replaceAll('_', ' ').toLowerCase();
                                        return <li key={review.id}>
                                          {role} review recorded{publicName ? ` by ${publicName}` : ' (reviewer not publicly credited)'}.
                                        </li>;
                                      })}
                                    </ul>
                                  </div>
                                </div>
                              </details>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
      <p className="border-t border-white/10 pt-4 text-xs leading-relaxed text-slate-500">
        BD-CMR · Research-only content index. No reviewed entries are published until the required sources,
        limitations, reviewer decisions, and governance checks are complete.
      </p>
    </div>
  );
};
