import { miResearchDraftRegistry } from '../content/mi-research/drafts/registry';
import { publishedMiResearchRegistry } from '../src/config/miResearch/publishedRegistry';
import type { MiResearchSource } from '../src/types/miResearch';

type LinkCheckResult =
  | { kind: 'AVAILABLE'; source: MiResearchSource; status: number; finalUrl: string }
  | { kind: 'BROKEN'; source: MiResearchSource; status: number; finalUrl: string }
  | { kind: 'INDETERMINATE'; source: MiResearchSource; detail: string };

const sources = Array.from(new Map(
  [...miResearchDraftRegistry.sources, ...publishedMiResearchRegistry.sources]
    .map((source) => [source.canonicalUrl, source]),
).values());

const checkSource = async (source: MiResearchSource): Promise<LinkCheckResult> => {
  try {
    let response = await fetch(source.canonicalUrl, {
      method: 'HEAD',
      signal: AbortSignal.timeout(12_000),
      headers: { 'user-agent': 'BD-CMR research source link checker' },
    });

    if (response.status === 405 || response.status === 501) {
      response = await fetch(source.canonicalUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(12_000),
        headers: {
          range: 'bytes=0-0',
          'user-agent': 'BD-CMR research source link checker',
        },
      });
      await response.body?.cancel();
    }

    if (new URL(response.url).protocol !== 'https:') {
      return {
        kind: 'BROKEN',
        source,
        status: response.status,
        finalUrl: response.url,
      };
    }
    if (response.status === 404 || response.status === 410) {
      return {
        kind: 'BROKEN',
        source,
        status: response.status,
        finalUrl: response.url,
      };
    }
    if (response.ok) {
      return {
        kind: 'AVAILABLE',
        source,
        status: response.status,
        finalUrl: response.url,
      };
    }
    return {
      kind: 'INDETERMINATE',
      source,
      detail: `HTTP ${response.status}; host may restrict automated requests.`,
    };
  } catch (error) {
    return {
      kind: 'INDETERMINATE',
      source,
      detail: error instanceof Error ? error.message : 'Unknown network error.',
    };
  }
};

const results = await Promise.all(sources.map(checkSource));
for (const result of results) {
  if (result.kind === 'AVAILABLE') {
    console.log(`AVAILABLE ${result.status} ${result.source.canonicalUrl}`);
  } else if (result.kind === 'BROKEN') {
    console.error(`BROKEN ${result.status} ${result.source.canonicalUrl} -> ${result.finalUrl}`);
  } else {
    console.warn(`INDETERMINATE ${result.source.canonicalUrl}: ${result.detail}`);
  }
}

const brokenCount = results.filter((result) => result.kind === 'BROKEN').length;
const indeterminateCount = results.filter((result) => result.kind === 'INDETERMINATE').length;
console.log(`Checked ${results.length} unique source URLs: ${brokenCount} broken; ${indeterminateCount} indeterminate.`);
if (brokenCount > 0) process.exitCode = 1;
