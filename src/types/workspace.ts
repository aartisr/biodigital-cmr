export const workspaceIds = [
  'OVERVIEW',
  'MONITORING',
  'EP_MAPPING',
  'IMAGING',
  'RESEARCH',
  'REVIEW',
  'MI_SPECTRUM',
  'THERAPY',
  'QSRE_ENGINE',
  'MATH_DEFENSE',
  'INTEGRATION_HUB',
] as const;
export type WorkspaceId = typeof workspaceIds[number];

export const isWorkspaceId = (value: string | null): value is WorkspaceId =>
  value !== null && workspaceIds.includes(value as WorkspaceId);

export const workspaceMetadata: Record<WorkspaceId, { label: string; description: string }> = {
  OVERVIEW: { label: 'Start here', description: 'What this prototype is and where to begin' },
  MONITORING: { label: 'Observe', description: 'Watch modeled signals and simulated alerts' },
  EP_MAPPING: { label: 'EP mapping', description: 'Explore 3D activation, isochronal maps, re-entry detection, and virtual IEGMs' },
  IMAGING: { label: 'See the heart', description: 'Explore schematic anatomy and provenance' },
  RESEARCH: { label: 'Research', description: 'Explore reviewed evidence and local public imaging' },
  REVIEW: { label: 'Review', description: 'Compare trends and prepare research artifacts' },
  MI_SPECTRUM: { label: 'Compare scenarios', description: 'Explore authored myocardial-infarction patterns' },
  THERAPY: { label: 'Sandbox controls', description: 'Inspect protocol context and what-if controls' },
  QSRE_ENGINE: { label: 'Advanced models', description: 'Explore illustrative mathematical visualizations' },
  MATH_DEFENSE: { label: 'Assumptions', description: 'Read equations, limits, and validation criteria' },
  INTEGRATION_HUB: { label: 'Connections', description: 'Review simulated adapters and developer export' },
};
