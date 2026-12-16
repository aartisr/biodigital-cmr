import type { MiResearchRegistry } from '../../types/miResearch';

export interface MiResearchMarkdownDocument {
  path: string;
  content: string;
}

export interface MiResearchMarkdownIssue {
  path: string;
  message: string;
}

const RECORD_IDS_MARKER = /^<!-- mi-research-record-ids: ([a-z0-9,-]+) -->$/gm;

export const validateMiResearchMarkdownRecords = (
  documents: readonly MiResearchMarkdownDocument[],
  registry: MiResearchRegistry,
): readonly MiResearchMarkdownIssue[] => {
  const issues: MiResearchMarkdownIssue[] = [];
  const entryById = new Map(registry.entries.map((entry) => [entry.id, entry]));
  const referencedEntryIds = new Set<string>();

  for (const document of documents) {
    const markers = Array.from(document.content.matchAll(RECORD_IDS_MARKER));
    if (markers.length !== 1) {
      issues.push({
        path: document.path,
        message: `Expected exactly one mi-research-record-ids marker; found ${markers.length}.`,
      });
      continue;
    }

    const ids = markers[0][1].split(',');
    if (new Set(ids).size !== ids.length) {
      issues.push({ path: document.path, message: 'Record IDs in the marker must be unique.' });
    }

    for (const id of ids) {
      const entry = entryById.get(id);
      if (!entry) {
        issues.push({ path: document.path, message: `Record ID ${id} is not present in the structured registry.` });
        continue;
      }
      if (entry.status !== 'DRAFT') {
        issues.push({ path: document.path, message: `Draft page references ${id} with status ${entry.status}, not DRAFT.` });
      }
      if (referencedEntryIds.has(id)) {
        issues.push({ path: document.path, message: `Record ID ${id} is already referenced by another draft page.` });
      }
      referencedEntryIds.add(id);
    }
  }

  for (const entry of registry.entries) {
    if (entry.status === 'DRAFT' && !referencedEntryIds.has(entry.id)) {
      issues.push({
        path: 'content/mi-research/drafts',
        message: `Draft record ${entry.id} has no corresponding Markdown page.`,
      });
    }
  }

  return issues;
};
