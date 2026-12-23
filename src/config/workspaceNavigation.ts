import type { ComponentType } from 'react';
import { Activity, Atom, BookOpen, FileCheck2, HeartPulse, Layers3, Package, SlidersHorizontal, Stethoscope, Zap } from 'lucide-react';
import type { WorkspaceId } from '../types/workspace';

export type WorkspaceNavigationGroup = 'CORE' | 'RESEARCH' | 'SYSTEM';
export type WorkspaceNavigationTier = 'PRIMARY' | 'ADVANCED';

export interface WorkspaceNavigationDefinition {
  readonly icon: ComponentType<{ className?: string }>;
  readonly group: WorkspaceNavigationGroup;
  readonly tier: WorkspaceNavigationTier;
}

/** Presentation metadata is central so new workspaces plug in without editing navigation behavior. */
export const workspaceNavigation: Record<WorkspaceId, WorkspaceNavigationDefinition> = {
  OVERVIEW: { icon: HeartPulse, group: 'CORE', tier: 'PRIMARY' },
  MONITORING: { icon: Activity, group: 'CORE', tier: 'PRIMARY' },
  EP_MAPPING: { icon: Zap, group: 'CORE', tier: 'PRIMARY' },
  MI_SPECTRUM: { icon: Stethoscope, group: 'RESEARCH', tier: 'ADVANCED' },
  QSRE_ENGINE: { icon: Atom, group: 'RESEARCH', tier: 'ADVANCED' },
  MATH_DEFENSE: { icon: BookOpen, group: 'RESEARCH', tier: 'ADVANCED' },
  IMAGING: { icon: Layers3, group: 'CORE', tier: 'PRIMARY' },
  RESEARCH: { icon: BookOpen, group: 'RESEARCH', tier: 'PRIMARY' },
  THERAPY: { icon: SlidersHorizontal, group: 'CORE', tier: 'ADVANCED' },
  REVIEW: { icon: FileCheck2, group: 'CORE', tier: 'PRIMARY' },
  INTEGRATION_HUB: { icon: Package, group: 'SYSTEM', tier: 'ADVANCED' },
};
