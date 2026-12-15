import React from 'react';
import { workspaceNavigation } from '../config/workspaceNavigation';
import { WorkspaceId, workspaceIds, workspaceMetadata } from '../types/workspace';

export const WorkspaceNavigation: React.FC<{ activeWorkspace: WorkspaceId; onChange: (workspace: WorkspaceId) => void; workspaces?: readonly WorkspaceId[] }> = ({ activeWorkspace, onChange, workspaces = workspaceIds }) => {
  const orderedWorkspaces = workspaceIds.filter((workspace) => workspaces.includes(workspace));
  const moveFocus = (workspace: WorkspaceId) => {
    onChange(workspace);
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
      <div className="mx-auto flex max-w-[1600px] gap-1 overflow-x-auto py-2" role="tablist" aria-orientation="horizontal">
        {orderedWorkspaces.map((workspace) => {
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
    </nav>
  );
};
