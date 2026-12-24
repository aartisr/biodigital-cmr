import { EmidecHomeIcon, type HomeIconKind } from './EmidecHomeIcon';
import { EmidecEvidenceIllustration } from './EmidecEvidenceIllustration';

const journeySteps = [
  { number: '01', title: 'Choose', detail: 'Find a research case.', icon: 'case' },
  { number: '02', title: 'Inspect', detail: 'See its MRI and labels.', icon: 'scan' },
  { number: '03', title: 'Translate', detail: 'View a schematic heart.', icon: 'heart' },
  { number: '04', title: 'Explore', detail: 'Try an electrical model.', icon: 'wave' },
  { number: '05', title: 'Interpret', detail: 'Separate evidence from hypothesis.', icon: 'interpret' },
] as const satisfies readonly { number: string; title: string; detail: string; icon: HomeIconKind }[];

export function EmidecHome({ onStartExample, onBrowse }: {
  readonly onStartExample: () => void;
  readonly onBrowse: () => void;
}) {
  return <div className="space-y-10 pb-10 pt-3 sm:space-y-14 sm:pt-7">
    <section className="relative overflow-hidden rounded-[2rem] border border-teal-400/25 bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950/50 px-5 py-9 shadow-2xl shadow-slate-950/40 sm:px-10 sm:py-12 lg:px-14 lg:py-16" aria-labelledby="home-title">
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-40 h-96 w-96 rounded-full bg-teal-400/10 blur-3xl" />
      <div className="relative grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-14">
        <div>
          <p className="inline-flex items-center rounded-full border border-teal-300/30 bg-teal-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-teal-200">Cardiac MRI research prototype</p>
          <h1 id="home-title" className="mt-6 max-w-3xl text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">A real heart MRI. An electrical question.</h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-slate-200">Explore 100 anonymized EMIDEC cases. Start with an actual MRI and its supplied annotations, then see how a schematic heart and electrical simulation use those labels.</p>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">At every step, see what came from the dataset and what the model added.</p>
          <EmidecEvidenceIllustration />
          <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            <button type="button" onClick={onStartExample} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-teal-300 px-6 py-3 text-base font-bold text-slate-950 shadow-lg shadow-teal-950/30 transition-colors hover:bg-teal-200 sm:w-auto">Start a guided example <span aria-hidden="true" className="ml-2">→</span></button>
            <button type="button" onClick={onBrowse} className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-500 px-5 py-3 text-sm font-semibold text-slate-100 transition-colors hover:border-teal-300 hover:text-teal-200 sm:w-auto">Browse all 100 cases</button>
          </div>
          <p className="mt-4 text-sm text-slate-400">The example starts with EMIDEC Case P069, which has infarct and no-reflow annotations.</p>
        </div>

        <figure className="rounded-3xl border border-slate-600/60 bg-slate-950/75 p-4 shadow-2xl shadow-slate-950/50 sm:p-6" aria-labelledby="evidence-path-title">
          <figcaption id="evidence-path-title" className="mb-5 text-sm font-semibold text-slate-200">Follow one case through the evidence</figcaption>
          <ol className="home-evidence-list relative ml-2 space-y-3 border-l border-slate-600 pl-5">
            <li className="home-stage-card relative rounded-2xl border border-teal-400/35 bg-teal-400/10 p-4">
              <span aria-hidden="true" className="absolute -left-[1.72rem] top-5 h-3 w-3 rounded-full border-2 border-slate-950 bg-teal-300" />
              <div className="flex items-start justify-between gap-2"><p className="text-xs font-bold uppercase tracking-wider text-teal-200">Source data</p><span className="rounded-full bg-teal-300/15 px-2 py-0.5 text-[11px] font-semibold text-teal-200">Real</span></div>
              <div className="mt-2 flex items-center gap-3"><span className="home-stage-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-300/15 text-teal-200"><EmidecHomeIcon kind="scan" /></span><h2 className="text-lg font-semibold text-white">MRI + supplied mask</h2></div>
              <p className="mt-1 text-sm text-slate-300">An anonymized exam and expert-reviewed annotations from EMIDEC.</p>
            </li>
            <li className="home-stage-card relative rounded-2xl border border-sky-400/30 bg-sky-400/10 p-4">
              <span aria-hidden="true" className="absolute -left-[1.72rem] top-5 h-3 w-3 rounded-full border-2 border-slate-950 bg-sky-300" />
              <div className="flex items-start justify-between gap-2"><p className="text-xs font-bold uppercase tracking-wider text-sky-200">Translation</p><span className="rounded-full bg-sky-300/15 px-2 py-0.5 text-[11px] font-semibold text-sky-200">Schematic</span></div>
              <div className="mt-2 flex items-center gap-3"><span className="home-stage-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-300/15 text-sky-200"><EmidecHomeIcon kind="heart" /></span><h2 className="text-lg font-semibold text-white">2D + 3D twin heart</h2></div>
              <p className="mt-1 text-sm text-slate-300">Mask counts on generic anatomy, not a reconstruction of that person’s heart.</p>
            </li>
            <li className="home-stage-card relative rounded-2xl border border-violet-400/30 bg-violet-400/10 p-4">
              <span aria-hidden="true" className="absolute -left-[1.72rem] top-5 h-3 w-3 rounded-full border-2 border-slate-950 bg-violet-300" />
              <div className="flex items-start justify-between gap-2"><p className="text-xs font-bold uppercase tracking-wider text-violet-200">Model</p><span className="rounded-full bg-violet-300/15 px-2 py-0.5 text-[11px] font-semibold text-violet-200">Simulated</span></div>
              <div className="mt-2 flex items-center gap-3"><span className="home-stage-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-300/15 text-violet-200"><EmidecHomeIcon kind="wave" /></span><h2 className="text-lg font-semibold text-white">Electrical activity</h2></div>
              <p className="mt-1 text-sm text-slate-300">Pacing and wavefronts to explore a hypothesis, not measured signals.</p>
            </li>
          </ol>
          <p className="mt-5 rounded-xl border border-amber-400/25 bg-amber-400/5 p-3 text-xs leading-relaxed text-amber-100">This diagram explains the workflow. It is not a patient image or clinical result.</p>
        </figure>
      </div>
    </section>

    <section className="mx-auto max-w-[1450px]" aria-labelledby="journey-preview-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-300">The guided path</p><h2 id="journey-preview-heading" className="mt-2 text-2xl font-bold text-white sm:text-3xl">One case. Five steps. A clearer conclusion.</h2></div>
        <p className="max-w-lg text-sm leading-relaxed text-slate-400">Each step unlocks the next. After interpreting the evidence, you can explore optional QSRE models and their mathematical assumptions.</p>
      </div>
      <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{journeySteps.map((step) => <li key={step.number} className="home-journey-step rounded-2xl border border-slate-800 bg-slate-900/60 p-4"><div className="flex items-center justify-between"><span className="text-sm font-bold text-teal-300">{step.number}</span><span className="home-journey-icon flex h-10 w-10 items-center justify-center rounded-xl bg-teal-400/10 text-teal-200"><EmidecHomeIcon kind={step.icon} /></span></div><h3 className="mt-2 text-lg font-semibold text-white">{step.title}</h3><p className="mt-1 text-sm text-slate-300">{step.detail}</p></li>)}</ol>
    </section>

    <section className="mx-auto max-w-[1450px] rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-7" aria-labelledby="honesty-heading">
      <h2 id="honesty-heading" className="text-xl font-semibold text-white">Know what you are seeing</h2>
      <div className="mt-4 grid gap-4 text-sm leading-relaxed text-slate-300 md:grid-cols-3">
        <p><strong className="block text-teal-200">Real research records</strong>The MRI, mask, and case text come from EMIDEC. Some image and mask pairs cannot be combined in this app and are marked record only.</p>
        <p><strong className="block text-sky-200">Visible assumptions</strong>The twin heart uses generic anatomy. The electrical model uses mask-derived inputs and chosen simulation settings.</p>
        <p><strong className="block text-amber-200">Clear limits</strong>No display here measures a patient’s live electrical activity, predicts an outcome, or guides treatment.</p>
      </div>
      <p className="mt-5 border-t border-slate-700 pt-4 text-xs leading-relaxed text-slate-400">For noncommercial scientific research only · Not a medical device · <a className="underline underline-offset-2 hover:text-teal-200" href="https://emidec.com/dataset" target="_blank" rel="noreferrer">EMIDEC dataset, citation, and access terms</a></p>
    </section>
    <nav className="mx-auto max-w-[1450px] rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-7" aria-label="Research guides">
      <h2 className="text-xl font-semibold text-white">Read the evidence behind the journey</h2>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-teal-200">
        <a className="underline underline-offset-2" href="/learn/index.html">Five-step research guide</a>
        <a className="underline underline-offset-2" href="/learn/source-vs-model.html">Source data versus simulation</a>
        <a className="underline underline-offset-2" href="/learn/qsre.html">QSRE: scope and validation</a>
        <a className="underline underline-offset-2" href="/bd-cmr-research-manuscript.pdf">Research manuscript</a>
      </div>
      <p className="mt-4 text-xs text-slate-400">BD-CMR was created by <a className="underline underline-offset-2" href="https://ai-aarti.com">Aarti S Ravikumar</a>. EMIDEC source data retain their own attribution and access terms.</p>
    </nav>
  </div>;
}
