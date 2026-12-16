import {
  getEmidecPatientDetailSections,
  type EmidecCaseMetadata,
} from '../../services/miResearch/emidecCaseMetadata';

interface EmidecPatientDetailsCardProps {
  metadata: EmidecCaseMetadata | null;
  emptyMessage?: string;
  compact?: boolean;
}

export const EmidecPatientDetailsCard = ({
  metadata,
  emptyMessage = 'Select the matching EMIDEC case text file to view its source-record details.',
  compact = false,
}: EmidecPatientDetailsCardProps) => (
  <section
    aria-labelledby="emidec-patient-details-heading"
    className={compact
      ? 'space-y-4'
      : 'space-y-4 rounded-2xl border border-white/10 bg-slate-900/65 p-4 shadow-xl sm:p-5'}
  >
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-300">
          EMIDEC · de-identified case record
        </p>
        <h3 id="emidec-patient-details-heading" className="mt-1 text-lg font-semibold text-white">
          Patient Details
        </h3>
        {metadata && <p className="mt-1 text-sm text-slate-300">Case {metadata.caseId}</p>}
      </div>
      {metadata && (
        <span className="rounded-full border border-teal-300/20 bg-teal-300/10 px-2.5 py-1 text-xs font-medium text-teal-100">
          Source text matched
        </span>
      )}
    </div>

    {metadata ? (
      <>
        <div className="grid gap-3 md:grid-cols-2">
          {getEmidecPatientDetailSections(metadata).map((section) => (
            <section key={section.title} className="rounded-xl border border-white/10 bg-slate-950/60 p-3">
              <h4 className="mb-2 text-sm font-semibold text-slate-100">{section.title}</h4>
              <dl className="grid gap-2 sm:grid-cols-2">
                {section.fields.map((field) => (
                  <div key={`${section.title}-${field.label}`} className="min-w-0 rounded-lg bg-white/[0.03] p-2.5">
                    <dt className="text-xs leading-snug text-slate-400">{field.label}</dt>
                    <dd className="mt-1 break-words text-base font-semibold text-white">{field.value}</dd>
                    {field.sourceValue && (
                      <p className="mt-1 text-[11px] text-slate-500">Source value: {field.sourceValue}</p>
                    )}
                    {field.note && <p className="mt-1 text-[11px] leading-relaxed text-amber-200/80">{field.note}</p>}
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
        <p className="text-xs leading-relaxed text-slate-400">
          Values are shown from the selected source text. Unspecified units and code meanings are not inferred.
          This is research metadata, not a current patient chart or clinical interpretation.
        </p>
      </>
    ) : (
      <p role="status" className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-3 text-sm leading-relaxed text-amber-100">
        {emptyMessage}
      </p>
    )}
  </section>
);
