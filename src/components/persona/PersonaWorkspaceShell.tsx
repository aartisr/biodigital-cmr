import React, { ReactNode } from 'react';
import { BadgeInfo, ShieldCheck } from 'lucide-react';
import { PersonaExperience } from '../../types/persona';

interface PersonaWorkspaceShellProps {
  experience: PersonaExperience;
  children: ReactNode;
}

/** Presentation-level role context. Permission enforcement belongs to the server boundary. */
export const PersonaWorkspaceShell: React.FC<PersonaWorkspaceShellProps> = ({ experience, children }) => (
  <>
    <section className="rounded-xl border border-slate-800 bg-slate-900/45 px-3 py-2.5 sm:flex sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 items-center gap-2.5"><ShieldCheck className="h-4 w-4 shrink-0 text-teal-300" /><p className="min-w-0 truncate text-xs text-slate-300"><span className="font-semibold text-slate-100">{experience.label}</span><span className="mx-2 text-slate-600" aria-hidden="true">/</span>{experience.summary}</p></div>
      <details className="relative mt-2 shrink-0 sm:mt-0"><summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-slate-200"><BadgeInfo className="h-3.5 w-3.5 text-amber-300" /> Safety context</summary><p className="mt-2 max-w-sm rounded-lg border border-amber-500/20 bg-amber-500/[0.06] p-2 text-[11px] leading-relaxed text-amber-100/85 sm:absolute sm:right-0 sm:z-10">{experience.safetyNote}</p></details>
    </section>
    {children}
  </>
);
