import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { summarizeSyntheticFixture } from '../../../src/services/miResearch/syntheticSummary';

export const generateSyntheticSummary = (input: string): string => {
  const sha256 = createHash('sha256').update(input).digest('hex');
  return `${JSON.stringify(summarizeSyntheticFixture(input, sha256), null, 2)}\n`;
};

const run = (): void => {
  const [option] = process.argv.slice(2);
  if (process.argv.length > 3 || (option !== undefined && option !== '--verify')) {
    throw new Error('Supported option: --verify');
  }

  const fixtureUrl = new URL('./fixture.json', import.meta.url);
  const input = readFileSync(fixtureUrl, 'utf8');
  const output = generateSyntheticSummary(input);

  if (option === '--verify') {
    const expected = readFileSync(new URL('./expected-output.json', import.meta.url), 'utf8');
    if (output !== expected) {
      throw new Error('Generated synthetic report does not match expected-output.json.');
    }
    console.log('Synthetic research artifact reproduces the committed expected output.');
    return;
  }

  process.stdout.write(output);
};

const scriptPath = process.argv[1];
if (scriptPath && pathToFileURL(resolve(scriptPath)).href === import.meta.url) {
  run();
}

export const syntheticFixturePath = fileURLToPath(new URL('./fixture.json', import.meta.url));
export const syntheticExpectedOutputPath = fileURLToPath(new URL('./expected-output.json', import.meta.url));
