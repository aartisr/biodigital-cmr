import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

test('EP detector ignores brief rotor samples and accepts persistent changes', () => {
  const source = readFileSync('node_modules/@aartisr/ep-react/dist/index.js', 'utf8');
  const start = source.indexOf('let observedReport = ');
  const end = source.indexOf(';\n\taa.current', start);
  assert.ok(start > 0 && end > start, 'Installed EP package must include the stability patch');

  const sinus = { detectedMechanism: 'SINUS_PROPAGATION', summary: 'Uniform sinus-like propagation' };
  const rotor = { detectedMechanism: 'PROBABLE_REENTRY', summary: 'Transient rotor' };
  let now = 0;
  const published: Array<{ detectedMechanism: string; summary: string; mechanismLabel?: string }> = [];
  const publish = runInNewContext(
    `${source.slice(start, end)}; publishDetector`,
    {
      detector: { current: { report: sinus, candidate: null, samples: 0, lastPublished: 0 } },
      ia: (report: typeof sinus) => published.push(report),
      performance: { now: () => now },
    },
  ) as (report: typeof sinus, force?: boolean) => void;

  for (const report of [rotor, rotor, sinus, rotor, sinus, rotor, rotor, sinus]) {
    now += 220;
    publish(report);
  }
  assert.ok(!published.includes(rotor), 'Short rotor detections must not replace the stable mechanism');

  for (let i = 0; i < 4; i += 1) {
    now += 220;
    publish(rotor);
  }
  assert.equal(published.at(-1)?.mechanismLabel, 'Transient phase singularity observed');

  for (let i = 0; i < 8; i += 1) {
    now += 220;
    publish(sinus);
  }
  assert.equal(published.at(-1)?.detectedMechanism, 'PROBABLE_REENTRY', 'The observed finding should not flip back during the same run');
  assert.match(published.at(-1)?.summary ?? '', /during this run/);

  now += 220;
  publish(sinus, true);
  assert.equal(published.at(-1), sinus, 'An explicit simulation reset should clear the observed finding');

  now += 220;
  publish(rotor, true);
  assert.equal(published.at(-1)?.mechanismLabel, 'Monitoring wave propagation', 'A reset must not flash an unconfirmed transient label');
});
