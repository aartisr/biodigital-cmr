import { useState, type KeyboardEvent } from 'react';
import { ArrowRight, BookOpen, Layers3 } from 'lucide-react';
import { MiCmrCaseViewer } from './MiCmrCaseViewer';
import { MiResearchLibraryPage } from './MiResearchLibraryPage';

type ResearchSection = 'LIBRARY' | 'IMAGING';

const researchSections: ResearchSection[] = ['LIBRARY', 'IMAGING'];

const getInitialResearchSection = (): ResearchSection => {
  if (typeof window === 'undefined') return 'LIBRARY';
  return new URLSearchParams(window.location.search).get('researchView') === 'imaging'
    ? 'IMAGING'
    : 'LIBRARY';
};

export const ResearchWorkspace = () => {
  const [activeSection, setActiveSection] = useState<ResearchSection>(getInitialResearchSection);

  const selectSection = (section: ResearchSection) => {
    setActiveSection(section);
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    params.set('researchView', section.toLowerCase());
    const query = params.toString();
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`,
    );
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, section: ResearchSection) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const currentIndex = researchSections.indexOf(section);
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? researchSections.length - 1
        : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + researchSections.length) % researchSections.length;
    const nextSection = researchSections[nextIndex];
    selectSection(nextSection);
    document.getElementById(`research-tab-${nextSection}`)?.focus();
  };

  const libraryActive = activeSection === 'LIBRARY';

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-[1.5rem] border border-cyan-300/15 bg-[radial-gradient(circle_at_85%_15%,rgba(34,211,238,.12),transparent_32%),linear-gradient(135deg,#0b1723_0%,#091321_58%,#10152a_100%)] p-5 sm:p-7">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">
          Evidence <ArrowRight className="mx-1 inline h-3 w-3" /> data <ArrowRight className="mx-1 inline h-3 w-3" /> model
        </p>
        <h2 className="mt-3 max-w-3xl text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          Follow the evidence. Inspect the data. Keep the limits in view.
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-300">
          Start at the source-linked library; inspect public EMIDEC annotations locally; then, if you choose, send only
          approximate segment counts to the app&apos;s schematic heart. Each step keeps its provenance and scientific
          boundaries visible.
        </p>
        <ol className="mt-5 grid gap-2 text-xs text-slate-300 sm:grid-cols-3">
          <li className="rounded-lg border border-white/10 bg-white/[0.035] p-3">
            <BookOpen className="mb-2 h-4 w-4 text-cyan-300" />
            <span className="font-semibold text-white">01 · Discover</span>
            <span className="mt-1 block text-slate-400">Reviewed content only; drafts stay private.</span>
          </li>
          <li className="rounded-lg border border-white/10 bg-white/[0.035] p-3">
            <Layers3 className="mb-2 h-4 w-4 text-violet-300" />
            <span className="font-semibold text-white">02 · Inspect</span>
            <span className="mt-1 block text-slate-400">Browse cases found in the repository dataset.</span>
          </li>
          <li className="rounded-lg border border-white/10 bg-white/[0.035] p-3">
            <ArrowRight className="mb-2 h-4 w-4 text-amber-300" />
            <span className="font-semibold text-white">03 · Project cautiously</span>
            <span className="mt-1 block text-slate-400">Optional, unregistered schematic projection.</span>
          </li>
        </ol>
      </section>

      <div className="border-b border-white/10" role="tablist" aria-label="Research journey">
        {researchSections.map((section) => {
          const selected = section === activeSection;
          const label = section === 'LIBRARY' ? 'Research library' : 'Imaging lab';
          const step = section === 'LIBRARY' ? '01' : '02';
          return (
            <button
              key={section}
              id={`research-tab-${section}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`research-panel-${section}`}
              aria-label={`${step}. ${label}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => selectSection(section)}
              onKeyDown={(event) => handleTabKeyDown(event, section)}
              className={`mr-2 min-h-11 rounded-t-lg border-b-2 px-4 py-2 text-sm font-semibold transition ${
                selected
                  ? 'border-teal-300 bg-teal-300/[0.08] text-teal-200'
                  : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
              }`}
            >
              <span className="mr-2 font-mono text-[10px] opacity-70">{step}</span>
              {label}
            </button>
          );
        })}
      </div>

      <section
        id="research-panel-LIBRARY"
        role="tabpanel"
        aria-labelledby="research-tab-LIBRARY"
        tabIndex={0}
        hidden={!libraryActive}
      >
        <MiResearchLibraryPage onOpenImaging={() => selectSection('IMAGING')} />
      </section>
      <section
        id="research-panel-IMAGING"
        role="tabpanel"
        aria-labelledby="research-tab-IMAGING"
        tabIndex={0}
        hidden={libraryActive}
      >
        <MiCmrCaseViewer onBackToLibrary={() => selectSection('LIBRARY')} />
      </section>
    </div>
  );
};
