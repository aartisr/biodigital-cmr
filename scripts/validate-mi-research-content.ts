import { readdirSync, readFileSync } from 'node:fs';
import { miResearchDraftRegistry } from '../content/mi-research/drafts/registry';
import { publishedMiResearchRegistry } from '../src/config/miResearch/publishedRegistry';
import { validateMiResearchMarkdownRecords } from '../src/services/miResearch/validateMiResearchMarkdown';
import { validateMiResearchRegistry } from '../src/services/miResearch/validateMiResearchRegistry';
import type { MiResearchRegistry } from '../src/types/miResearch';

const problems: string[] = [];

const validateRegistry = (label: string, registry: MiResearchRegistry): void => {
  const result = validateMiResearchRegistry(registry);
  if (!result.valid) {
    problems.push(...result.issues.map((issue) => `${label}: ${issue.path}: ${issue.message}`));
  }
};

validateRegistry('Draft registry', miResearchDraftRegistry);
validateRegistry('Published registry', publishedMiResearchRegistry);

const draftsDirectory = new URL('../content/mi-research/drafts/', import.meta.url);
const draftDocuments = readdirSync(draftsDirectory)
  .filter((name) => name.endsWith('.md'))
  .sort()
  .map((name) => ({
    path: `content/mi-research/drafts/${name}`,
    content: readFileSync(new URL(name, draftsDirectory), 'utf8'),
  }));
problems.push(...validateMiResearchMarkdownRecords(draftDocuments, miResearchDraftRegistry)
  .map((issue) => `${issue.path}: ${issue.message}`));

for (const entry of miResearchDraftRegistry.entries) {
  if (entry.status !== 'DRAFT') {
    problems.push(`Draft entry ${entry.id} must remain DRAFT until publication approval is complete.`);
  }
}

for (const entry of publishedMiResearchRegistry.entries) {
  if (entry.status !== 'APPROVED') {
    problems.push(`Published registry entry ${entry.id} must have APPROVED status.`);
  }
}

const draftReadme = readFileSync(new URL('../content/mi-research/README.md', import.meta.url), 'utf8');
if (!draftReadme.toLocaleLowerCase().includes('unreviewed')) {
  problems.push('The draft authoring guide must retain its explicit unreviewed-draft boundary.');
}

if (problems.length > 0) {
  console.error('MI research content validation failed:');
  for (const problem of problems) console.error(`- ${problem}`);
  process.exitCode = 1;
} else {
  console.log(`MI research content validation passed (${miResearchDraftRegistry.entries.length} draft entries; ${publishedMiResearchRegistry.entries.length} published entries).`);
}
