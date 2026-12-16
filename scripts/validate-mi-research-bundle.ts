import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { miResearchDraftRegistry } from '../content/mi-research/drafts/registry';

const distPath = fileURLToPath(new URL('../dist/', import.meta.url));
const assetPath = fileURLToPath(new URL('../dist/assets/', import.meta.url));
const bundleFiles = [
  ...readdirSync(distPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(html|js)$/.test(entry.name))
    .map((entry) => fileURLToPath(new URL(`../dist/${entry.name}`, import.meta.url))),
  ...readdirSync(assetPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
    .map((entry) => fileURLToPath(new URL(`../dist/assets/${entry.name}`, import.meta.url))),
];

if (bundleFiles.length === 0) {
  throw new Error('Production bundle validation found no HTML or JavaScript assets in dist.');
}

const bundleText = bundleFiles.map((file) => readFileSync(file, 'utf8')).join('\n');
const draftIdentifiers = [
  ...miResearchDraftRegistry.sources.map((source) => source.id),
  ...miResearchDraftRegistry.entries.map((entry) => entry.id),
];
const leakedIdentifiers = draftIdentifiers.filter((identifier) => bundleText.includes(identifier));

if (leakedIdentifiers.length > 0) {
  console.error('Draft MI research identifiers were found in production assets:');
  for (const identifier of leakedIdentifiers) console.error(`- ${identifier}`);
  process.exitCode = 1;
} else {
  console.log(`Production bundle validation passed (${draftIdentifiers.length} draft source/entry identifiers absent).`);
}
