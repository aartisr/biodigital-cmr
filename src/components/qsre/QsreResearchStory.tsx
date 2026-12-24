import type { PatientProfile } from '../../types/bdcmr';

/** The handoff from case evidence to a distinct, uncalibrated research sandbox. */
export function QsreResearchStory({ patient, onReviewAssumptions, onReturnToEp }: {
  readonly patient: PatientProfile;
  readonly onReviewAssumptions: () => void;
  readonly onReturnToEp: () => void;
}) {
  const caseLabel = /^[PN]\d{3}$/.test(patient.id)
    ? `EMIDEC Case ${patient.id}`
    : 'the selected scenario';

  return <section className="rounded-2xl border border-sky-400/30 bg-sky-950/25 p-5 text-slate-100" aria-labelledby="qsre-story-title">
    <p className="text-xs font-bold uppercase tracking-wider text-sky-300">Optional research extension</p>
    <h2 id="qsre-story-title" className="mt-2 text-xl font-semibold">From observed scar to testable mechanism questions</h2>
    <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate-300">{caseLabel} supplies MRI and annotation context. EP mapping explores simulated wave travel. QSRE explores separate, illustrative mechanisms that could motivate experiments: state variability, tissue connectivity, conductivity geometry, and nanoscale barrier sensitivity.</p>
    <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
      <div className="rounded-xl border border-teal-400/25 bg-slate-950/60 p-3"><strong className="block text-teal-200">Source evidence</strong><span className="mt-1 block text-slate-300">MRI, supplied mask, and case record.</span></div>
      <div className="rounded-xl border border-sky-400/25 bg-slate-950/60 p-3"><strong className="block text-sky-200">EP question</strong><span className="mt-1 block text-slate-300">How does a chosen substrate shape modeled propagation?</span></div>
      <div className="rounded-xl border border-violet-400/25 bg-slate-950/60 p-3"><strong className="block text-violet-200">QSRE question</strong><span className="mt-1 block text-slate-300">Which additional assumptions are worth measuring and challenging?</span></div>
    </div>
    <p className="mt-4 text-xs leading-relaxed text-amber-200">The QSRE calculations do not feed the EP solver. Their parameters and telemetry are generated examples, not values measured in {caseLabel}; no regeneration or clinical benefit has been demonstrated here.</p>
    <div className="mt-4 flex flex-wrap gap-2">
      <button type="button" onClick={onReviewAssumptions} className="rounded-lg border border-sky-300/60 px-3 py-2 text-sm font-semibold text-sky-200 hover:bg-sky-300/10">Read equations and validation needs →</button>
      <button type="button" onClick={onReturnToEp} className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200 hover:border-slate-400">Return to EP mapping</button>
    </div>
  </section>;
}
