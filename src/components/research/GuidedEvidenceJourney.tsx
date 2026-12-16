import { Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

export interface GuidedEvidenceStep {
  readonly id: string;
  readonly label: string;
  readonly kicker: string;
  readonly description: string;
}

interface GuidedEvidenceJourneyProps {
  readonly steps: readonly GuidedEvidenceStep[];
  readonly resetKey?: string | number;
  readonly onStepChange?: (step: GuidedEvidenceStep) => void;
}

/**
 * Generic, data-agnostic walkthrough control for evidence-driven workflows.
 * Consumers provide only the steps; playback, keyboard behavior, and progress
 * presentation stay reusable across research viewers.
 */
export const GuidedEvidenceJourney = ({ steps, resetKey, onStepChange }: GuidedEvidenceJourneyProps) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const activeStep = steps[activeIndex] ?? steps[0];
  const progress = useMemo(() => steps.length > 1 ? (activeIndex / (steps.length - 1)) * 100 : 100, [activeIndex, steps.length]);

  useEffect(() => {
    setActiveIndex(0);
    setIsPlaying(false);
  }, [resetKey]);

  useEffect(() => {
    if (!isPlaying || steps.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((current) => {
        if (current >= steps.length - 1) {
          setIsPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, 2600);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

  useEffect(() => {
    if (activeStep) onStepChange?.(activeStep);
  }, [activeStep, onStepChange]);

  if (!steps.length) return null;

  const selectStep = (index: number) => {
    setActiveIndex(index);
    setIsPlaying(false);
  };

  const moveStep = (direction: -1 | 1) => {
    const nextIndex = (activeIndex + direction + steps.length) % steps.length;
    selectStep(nextIndex);
  };

  return (
    <section aria-labelledby="evidence-journey-title" className="overflow-hidden rounded-2xl border border-cyan-300/25 bg-[radial-gradient(circle_at_90%_0%,rgba(34,211,238,.12),transparent_34%),rgba(15,23,42,.7)] p-4 shadow-[0_0_50px_rgba(34,211,238,.06)] sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
            <span className="rounded-full border border-cyan-300/25 bg-cyan-300/10 px-2.5 py-1">Guided view</span>
            <span className="text-slate-500">Evidence → model → boundary</span>
          </div>
          <h3 id="evidence-journey-title" className="mt-3 text-xl font-semibold text-white">See how one case becomes a careful model</h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-300">Follow the evidence in order. Every step keeps the source, transformation, and limitation visible.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => { setActiveIndex(0); setIsPlaying(false); }} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm font-semibold text-slate-200 hover:bg-white/[0.06]" aria-label="Restart evidence journey">
            <RotateCcw className="h-4 w-4" /> Restart
          </button>
          <button type="button" onClick={() => { if (activeIndex >= steps.length - 1) setActiveIndex(0); setIsPlaying((current) => !current); }} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-cyan-300 px-3 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-200">
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
            {isPlaying ? 'Pause journey' : 'Play journey'}
          </button>
        </div>
      </div>

      <div className="relative mt-5" aria-label="Evidence journey steps">
        <div className="absolute left-4 right-4 top-4 h-px bg-white/10" aria-hidden="true"><span className="block h-full bg-cyan-300 transition-all duration-500" style={{ width: `${progress}%` }} /></div>
        <ol className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(150px,1fr))]">
          {steps.map((step, index) => {
            const active = index === activeIndex;
            const complete = index < activeIndex;
            return (
              <li key={step.id}>
                <button
                  type="button"
                  aria-current={active ? 'step' : undefined}
                  onClick={() => selectStep(index)}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowRight') { event.preventDefault(); moveStep(1); }
                    if (event.key === 'ArrowLeft') { event.preventDefault(); moveStep(-1); }
                  }}
                  className={`group flex min-h-20 w-full flex-col items-start gap-2 rounded-xl border p-3 text-left transition ${active ? 'border-cyan-300/50 bg-cyan-300/10' : 'border-white/10 bg-slate-950/35 hover:border-cyan-300/25 hover:bg-white/[0.04]'}`}
                >
                  <span className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold ${active || complete ? 'border-cyan-300 bg-cyan-300 text-slate-950' : 'border-white/20 bg-slate-900 text-slate-400'}`}>{index + 1}</span>
                  <span className="min-w-0"><span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{step.kicker}</span><span className={`mt-1 block text-xs font-semibold ${active ? 'text-cyan-100' : 'text-slate-300'}`}>{step.label}</span></span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/45 p-4" role="status" aria-live="polite">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-300">Now viewing · {activeStep.kicker}</p>
        <p className="mt-1 text-base font-semibold text-white">{activeStep.label}</p>
        <p className="mt-1 max-w-4xl text-sm leading-relaxed text-slate-300">{activeStep.description}</p>
      </div>
    </section>
  );
};
