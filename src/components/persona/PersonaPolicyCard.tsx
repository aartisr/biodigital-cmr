/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Persona Policy Card
 * Provides domain-specific clinical/engineering insights, active policy constraints,
 * and safety thresholds tailored to the chosen professional persona.
 */

import React from 'react';
import { Stethoscope, Cpu, Atom, ShieldAlert } from 'lucide-react';
import { PersonaType } from '../../types/bdcmr';

interface PersonaPolicyCardProps {
  activePersona: PersonaType;
}

export const PersonaPolicyCard: React.FC<PersonaPolicyCardProps> = ({ activePersona }) => {
  const getPersonaDetails = () => {
    switch (activePersona) {
      case 'cardiologist':
        return {
          icon: <Stethoscope className="w-5 h-5 text-rose-600 shrink-0" />,
          title: 'Clinical Cardiologist Perspective',
          directive: 'Reviewing cardiac measurements and their provenance',
          kpis: ['Confirm source and timing', 'Review measurement uncertainty', 'Do not infer care decisions'],
          guideline: 'Prompts for exploring the synthetic interface only; not clinical thresholds or treatment guidance.',
          badgeColor: 'border-rose-200 bg-rose-50 text-rose-800',
        };
      case 'bioelectronics_engineer':
        return {
          icon: <Cpu className="w-5 h-5 text-sky-600 shrink-0" />,
          title: 'Nanotechnology & Bioelectronics Perspective',
          directive: 'Reviewing device and material assumptions',
          kpis: ['Identify measured material properties', 'Document test conditions', 'Check applicable standards'],
          guideline: 'No device, material, electrochemical, or thermal safety limits are established by this prototype.',
          badgeColor: 'border-sky-200 bg-sky-50 text-sky-800',
        };
      case 'quantum_biophysicist':
        return {
          icon: <Atom className="w-5 h-5 text-teal-600 shrink-0" />,
          title: 'Quantum Biophysicist Perspective',
          directive: 'Reviewing an illustrative electron-transfer hypothesis',
          kpis: ['Specify model assumptions', 'Use measured parameters', 'Require independent validation'],
          guideline: 'The displayed barrier calculation is not evidence of electron transfer in myocardial tissue or of a biological effect.',
          badgeColor: 'border-teal-200 bg-teal-50 text-teal-800',
        };
      case 'regulatory_auditor':
        return {
          icon: <ShieldAlert className="w-5 h-5 text-emerald-600 shrink-0" />,
          title: 'Regulatory & Ethics Auditor Perspective',
          directive: 'Reviewing regulatory and evidence boundaries',
          kpis: ['Identify intended use', 'Verify applicable requirements', 'Do not infer compliance'],
          guideline: 'No regulatory classification, safety limit, standards conformity, or hardware control is implemented or validated.',
          badgeColor: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        };
    }
  };

  const p = getPersonaDetails();

  return (
    <div className={`p-3.5 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs ${p.badgeColor}`}>
      <div className="flex items-start gap-3">
        {p.icon}
        <div>
          <div className="font-semibold text-slate-900 tracking-tight text-sm">
            {p.title}
          </div>
          <div className="text-slate-600 mt-0.5 font-medium">
            {p.directive}
          </div>
          <div className="text-slate-500 mt-1">
            {p.guideline}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap shrink-0">
        <span className="text-[11px] font-mono text-slate-500 uppercase tracking-wider">
          Illustrative review prompts:
        </span>
        {p.kpis.map((kpi, idx) => (
          <span
            key={idx}
            className="px-2 py-0.5 bg-white/90 border border-slate-200 rounded font-mono text-[11px] text-slate-800 shadow-xs"
          >
            {kpi}
          </span>
        ))}
      </div>
    </div>
  );
};
