/**
 * Compares externally generated openCARP / Chaste activation times (ms) against
 * BD-CMR's local solver output using the canonical Stage 5a validation harness.
 *
 * Expects two JSON files (or one combined JSON) containing activation times at
 * Niederer et al. (2011) evaluation points P1..P8 and C:
 *   {
 *     "referenceSource": "openCARP v16.0 (dx=0.2mm)",
 *     "openCarpVersion": "16.0",
 *     "dxMm": 0.2,
 *     "referenceLatMs": { "P1": ..., ..., "P8": ..., "C": ... },
 *     "candidateLatMs": { "P1": ..., ..., "P8": ..., "C": ... }
 *   }
 *
 * Usage:
 *   npm run validate:ep-opencarp -- docs/validation/opencarp-benchmark/opencarp_lat_p1_p8.json
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import {
  NIEDERER_2011_SPEC,
  compareActivationTimesAgainstReference,
} from '../src/services/ep/externalValidationHarness';

const ORDERED_POINTS = Object.keys(NIEDERER_2011_SPEC.evaluationPointsMm);

function main() {
  const inputArg = process.argv[2] ?? 'docs/validation/opencarp-benchmark/opencarp_lat_p1_p8.json';
  const inputPath = resolve(inputArg);
  if (!existsSync(inputPath)) {
    console.error(`External openCARP activation-time file not found: ${inputPath}`);
    console.error('Run docs/validation/opencarp-benchmark/run_niederer_opencarp.sh on a Docker-enabled host first.');
    process.exit(1);
  }

  const payload = JSON.parse(readFileSync(inputPath, 'utf8')) as {
    referenceSource?: string;
    openCarpVersion?: string;
    dxMm?: number;
    referenceLatMs?: Record<string, number>;
    candidateLatMs?: Record<string, number>;
  };

  if (!payload.referenceLatMs || !payload.candidateLatMs) {
    throw new Error('Input JSON must contain both "referenceLatMs" and "candidateLatMs" maps keyed by P1..P8 and C.');
  }

  const refVec: number[] = [];
  const candVec: number[] = [];
  for (const pt of ORDERED_POINTS) {
    const r = payload.referenceLatMs[pt];
    const c = payload.candidateLatMs[pt];
    if (typeof r !== 'number' || !Number.isFinite(r) || typeof c !== 'number' || !Number.isFinite(c)) {
      throw new Error(`Missing or non-finite activation time for evaluation point ${pt}.`);
    }
    refVec.push(r);
    candVec.push(c);
  }

  const report = compareActivationTimesAgainstReference(
    payload.referenceSource ?? `openCARP ${payload.openCarpVersion ?? 'unknown'}`,
    refVec,
    candVec,
  );

  const outPath = join(dirname(inputPath), 'comparison_report.json');
  const enriched = {
    ...report,
    benchmarkSpec: NIEDERER_2011_SPEC.schemaVersion,
    openCarpVersion: payload.openCarpVersion ?? 'unrecorded',
    dxMm: payload.dxMm ?? null,
    evaluationPoints: ORDERED_POINTS,
    referenceLatMs: payload.referenceLatMs,
    candidateLatMs: payload.candidateLatMs,
    generatedAt: new Date().toISOString(),
  };
  writeFileSync(outPath, `${JSON.stringify(enriched, null, 2)}\n`, 'utf8');
  console.log(`Wrote Stage 5a solver comparison report to ${outPath}`);
  console.log(JSON.stringify(report, null, 2));
}

main();
