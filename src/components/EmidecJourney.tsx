export type JourneyView = 'CASE' | 'MRI' | 'HEART' | 'EP' | 'INTERPRET';

const steps: readonly { view: JourneyView; label: string; question: string }[] = [
  { view: 'CASE', label: 'Choose a case', question: 'Which source record will we study?' },
  { view: 'MRI', label: 'Inspect the MRI', question: 'What does the image and its annotation actually show?' },
  { view: 'HEART', label: 'See the twin heart', question: 'How do the labels appear on a schematic heart?' },
  { view: 'EP', label: 'Explore electrical activity', question: 'What happens in the electrical model?' },
  { view: 'INTERPRET', label: 'Interpret the evidence', question: 'Which observations are source data, and which are simulations?' },
];

export function EmidecJourney({ view, canVisualize, furthestStep, onNavigate }: {
  readonly view: JourneyView;
  readonly canVisualize: boolean;
  readonly furthestStep: number;
  readonly onNavigate: (view: JourneyView) => void;
}) {
  const current = steps.findIndex((step) => step.view === view);
  return <section className="rounded-xl border border-slate-700 bg-slate-900/70 p-4" aria-labelledby="journey-heading">
    <p className="text-xs font-bold uppercase tracking-wider text-teal-300">Guided case exploration · Step {current + 1} of {steps.length}</p>
    <h2 id="journey-heading" className="mt-1 text-xl font-semibold">{steps[current].question}</h2>
    <nav aria-label="Guided case steps" className="mt-4">
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{steps.map((step, index) => <li key={step.view}>
        <button type="button" onClick={() => onNavigate(step.view)} disabled={index > furthestStep || (index > 0 && !canVisualize)} aria-current={index === current ? 'step' : undefined} className={`flex min-h-12 w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium disabled:cursor-not-allowed disabled:opacity-40 ${index === current ? 'border-teal-300 bg-teal-400/15 text-white' : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500'}`}>
          <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs ${index === current ? 'bg-teal-300 text-slate-950' : 'bg-slate-700 text-white'}`}>{index + 1}</span>{step.label}
        </button>
      </li>)}</ol>
    </nav>
    <p className="mt-3 text-sm text-slate-400">{canVisualize ? 'Use Next to unlock each step. You can revisit earlier steps at any time.' : 'Choose an MRI-ready case to continue through the visual steps.'}</p>
  </section>;
}
