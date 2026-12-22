import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { workspaceNavigation } from '../config/workspaceNavigation';
import { WorkspaceId, workspaceIds, workspaceMetadata } from '../types/workspace';

export const WorkspaceNavigation: React.FC<{ activeWorkspace: WorkspaceId; onChange: (workspace: WorkspaceId) => void; workspaces?: readonly WorkspaceId[] }> = ({ activeWorkspace, onChange, workspaces = workspaceIds }) => {
  const orderedWorkspaces = workspaceIds.filter((workspace) => workspaces.includes(workspace));
  const primaryWorkspaceIds: readonly WorkspaceId[] = ['OVERVIEW', 'MONITORING', 'EP_MAPPING', 'IMAGING', 'RESEARCH', 'REVIEW'];
  const primaryWorkspaces = primaryWorkspaceIds.filter((workspace) => orderedWorkspaces.includes(workspace));
  const advancedWorkspaces = orderedWorkspaces.filter((workspace) => !primaryWorkspaces.includes(workspace));
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const moveFocus = (workspace: WorkspaceId) => {
    onChange(workspace);
    setIsMoreOpen(false);
    requestAnimationFrame(() => document.getElementById(`workspace-tab-${workspace}`)?.focus());
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, workspace: WorkspaceId) => {
    const currentIndex = orderedWorkspaces.indexOf(workspace);
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % orderedWorkspaces.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + orderedWorkspaces.length) % orderedWorkspaces.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = orderedWorkspaces.length - 1;
    if (nextIndex === currentIndex) return;
    event.preventDefault();
    moveFocus(orderedWorkspaces[nextIndex]);
  };

  return (
    <nav aria-label="Workspace navigation" className="border-b border-slate-800 bg-slate-950/95 px-2 sm:px-6">
      <div className="mx-auto flex max-w-[1600px] items-center gap-1 py-2" role="tablist" aria-orientation="horizontal">
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="flex min-w-max gap-1">
            {primaryWorkspaces.map((workspace) => {
          const Icon = workspaceNavigation[workspace].icon;
          const active = workspace === activeWorkspace;
          const label = workspaceMetadata[workspace].label;
          return (
            <button
              key={workspace}
              id={`workspace-tab-${workspace}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="workspace-panel"
              aria-label={label}
              title={label}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(workspace)}
              onKeyDown={(event) => handleKeyDown(event, workspace)}
              className={`flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${active ? 'bg-teal-500 text-slate-950 shadow-sm' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          );
            })}
          </div>
        </div>
        {advancedWorkspaces.length > 0 && (
          <div className="relative z-50 shrink-0">
            <button
              type="button"
              aria-expanded={isMoreOpen}
              aria-controls="advanced-workspaces"
              onClick={() => setIsMoreOpen((open) => !open)}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition ${advancedWorkspaces.includes(activeWorkspace) ? 'bg-teal-500/15 text-teal-200' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'}`}
            >
              More workspaces
              <ChevronDown className={`h-3.5 w-3.5 transition ${isMoreOpen ? 'rotate-180' : ''}`} />
            </button>
            {isMoreOpen && (
              <div id="advanced-workspaces" className="absolute left-0 top-full z-40 mt-2 grid w-64 gap-1 rounded-xl border border-slate-700 bg-slate-950 p-2 shadow-2xl" role="menu" aria-label="More workspaces">
                <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Advanced and system tools</p>
                {advancedWorkspaces.map((workspace) => {
                  const Icon = workspaceNavigation[workspace].icon;
                  const active = workspace === activeWorkspace;
                  return (
                    <button
                      key={workspace}
                      id={`workspace-tab-${workspace}`}
                      type="button"
                      role="menuitem"
                      aria-current={active ? 'page' : undefined}
                      onClick={() => moveFocus(workspace)}
                      className={`flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${active ? 'bg-teal-500/15 text-teal-200' : 'text-slate-300 hover:bg-slate-900 hover:text-white'}`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{workspaceMetadata[workspace].label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
};
