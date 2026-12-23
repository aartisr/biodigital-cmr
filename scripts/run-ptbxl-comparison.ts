/**
 * Reproducible Stage 5b External ECG Cohort Comparison — PhysioNet PTB-XL 1.0.3 + PTB-XL+ 1.0.1
 *
 * Reads the official de-identified PhysioNet CSV files from PTBXL_DIR (default: /tmp/ptbxl):
 *   - ptbxl_database.csv
 *   - scp_statements.csv
 *   - 12sl_features.csv  (GE Marquette 12SL automated ECG features)
 *   - unig_features.csv  (University of Glasgow automated ECG features)
 *
 * Compares real clinical QRS duration & fragmentation proxy distributions
 * (NORM vs. MI, AMI, IMI, MI without CD, MI with CD) against BD-CMR's real
 * EMIDEC benchmark summary (`docs/artifacts/ep-emidec-benchmark-summary.json`).
 *
 * Zero PHI is exported; only aggregate statistics, SHA-256 input checksums,
 * and `compareModeledMetricToExternalSummary` outputs are written to:
 *   docs/artifacts/ep-ptbxl-comparison-summary.json
 *
 * Usage:
 *   PTBXL_DIR=/path/to/ptbxl npm run benchmark:ep-ptbxl
 */

import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import readline from 'node:readline';
import {
  compareModeledMetricToExternalSummary,
  type EcgDistributionComparison,
} from '../src/services/ep/externalValidationHarness';

const PTBXL_DIR = resolve(process.env.PTBXL_DIR ?? '/tmp/ptbxl');
const EMIDEC_SUMMARY_PATH = resolve('docs/artifacts/ep-emidec-benchmark-summary.json');
const OUTPUT_PATH = resolve('docs/artifacts/ep-ptbxl-comparison-summary.json');

const REQUIRED_FILES = [
  'ptbxl_database.csv',
  'scp_statements.csv',
  '12sl_features.csv',
  'unig_features.csv',
] as const;

interface DistributionStats {
  readonly count: number;
  readonly mean: number;
  readonly std: number;
  readonly min: number;
  readonly p5: number;
  readonly p25: number;
  readonly median: number;
  readonly p75: number;
  readonly p95: number;
  readonly max: number;
}

interface CohortSummary {
  readonly totalRecords: number;
  readonly qrs12slGlobalMs: DistributionStats | null;
  readonly qrsUnigGlobalMs: DistributionStats | null;
  readonly qrsUnigLeadIIMs: DistributionStats | null;
  readonly heartRateBpm: DistributionStats | null;
  readonly qtGlobalMs: DistributionStats | null;
  readonly qtcBazettMs: DistributionStats | null;
  readonly qrsGte110Pct: number;
  readonly qrsGte120Pct: number;
  readonly leadIIFragmentationProxyPct: number;
  readonly multiLeadFragmentationProxyPct: number;
}

function round(val: number, digits: number = 2): number {
  const f = 10 ** digits;
  return Math.round(val * f) / f;
}

function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function summarize(values: number[]): DistributionStats | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  let sum = 0;
  for (const v of sorted) sum += v;
  const mean = sum / n;
  let varSum = 0;
  for (const v of sorted) varSum += (v - mean) ** 2;
  const std = Math.sqrt(varSum / n);
  return {
    count: n,
    mean: round(mean, 2),
    std: round(std, 2),
    min: round(sorted[0], 2),
    p5: round(quantile(sorted, 0.05), 2),
    p25: round(quantile(sorted, 0.25), 2),
    median: round(quantile(sorted, 0.5), 2),
    p75: round(quantile(sorted, 0.75), 2),
    p95: round(quantile(sorted, 0.95), 2),
    max: round(sorted[n - 1], 2),
  };
}

/**
 * RFC-4180 CSV single-line parser handling double-quoted fields and escaped quotes.
 */
function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out;
}

function sha256File(filePath: string): string {
  const hash = createHash('sha256');
  hash.update(readFileSync(filePath));
  return hash.digest('hex');
}

function parseScpCodes(raw: string): Array<[string, number]> {
  const pairs: Array<[string, number]> = [];
  const regex = /'([^']+)'\s*:\s*(-?\d+(?:\.\d+)?)/g;
  let match: RegExpExecArray | null = regex.exec(raw);
  while (match !== null) {
    pairs.push([match[1], Number(match[2])]);
    match = regex.exec(raw);
  }
  return pairs;
}

function parseFinite(raw: string | undefined): number | null {
  if (raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function pearsonR(xs: readonly number[], ys: readonly number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < n; i += 1) {
    mx += xs[i];
    my += ys[i];
  }
  mx /= n;
  my /= n;
  let cov = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    cov += dx * dy;
    vx += dx * dx;
    vy += dy * dy;
  }
  const denom = Math.sqrt(vx * vy);
  return denom > 1e-12 ? round(cov / denom, 4) : 0;
}

function mae(xs: readonly number[], ys: readonly number[]): number {
  if (xs.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < xs.length; i += 1) sum += Math.abs(xs[i] - ys[i]);
  return round(sum / xs.length, 2);
}

async function readCsvStream(
  filePath: string,
  onRow: (headers: string[], indexByName: Map<string, number>, row: string[]) => void,
): Promise<void> {
  const rl = readline.createInterface({
    input: createReadStream(filePath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  let headers: string[] | null = null;
  let indexByName = new Map<string, number>();
  for await (const rawLine of rl) {
    const line = rawLine.replace(/^\uFEFF/, '');
    if (!line.trim()) continue;
    const cols = parseCsvLine(line);
    if (!headers) {
      headers = cols;
      indexByName = new Map(headers.map((h, i) => [h.trim(), i]));
      continue;
    }
    onRow(headers, indexByName, cols);
  }
}

interface ScpMeta {
  readonly diagnosticClass: string;
  readonly diagnosticSubclass: string;
}

interface RecordMeta {
  readonly isPacemaker: boolean;
  readonly cohorts: Set<string>;
}

interface SlFeatures {
  qrsGlobalMs: number | null;
  qtGlobalMs: number | null;
  qtcBazettMs: number | null;
  hrVentrBpm: number | null;
  leadIIFragProxy: boolean;
  multiLeadFragProxy: boolean;
}

interface UnigFeatures {
  qrsGlobalMs: number | null;
  qrsLeadIIMs: number | null;
}

async function main() {
  for (const name of REQUIRED_FILES) {
    const full = join(PTBXL_DIR, name);
    if (!existsSync(full)) {
      console.error(`Missing required PTB-XL file: ${full}`);
      console.error('Download PTB-XL 1.0.3 (ptbxl_database.csv, scp_statements.csv) and PTB-XL+ 1.0.1 (12sl_features.csv, unig_features.csv) from PhysioNet.');
      process.exit(1);
    }
  }
  if (!existsSync(EMIDEC_SUMMARY_PATH)) {
    console.error(`Missing EMIDEC benchmark summary: ${EMIDEC_SUMMARY_PATH}`);
    console.error('Run `npm run benchmark:ep-emidec` first.');
    process.exit(1);
  }

  console.log(`Reading PTB-XL files from ${PTBXL_DIR}...`);
  const inputChecksums = {
    'ptbxl_database.csv': sha256File(join(PTBXL_DIR, 'ptbxl_database.csv')),
    'scp_statements.csv': sha256File(join(PTBXL_DIR, 'scp_statements.csv')),
    '12sl_features.csv': sha256File(join(PTBXL_DIR, '12sl_features.csv')),
    'unig_features.csv': sha256File(join(PTBXL_DIR, 'unig_features.csv')),
  };

  // 1. Load SCP statement ontology
  const scpMap = new Map<string, ScpMeta>();
  await readCsvStream(join(PTBXL_DIR, 'scp_statements.csv'), (_h, idx, row) => {
    const code = (row[0] ?? '').trim();
    const diagnostic = (row[idx.get('diagnostic') ?? -1] ?? '').trim();
    if (!code || diagnostic !== '1.0') return;
    scpMap.set(code, {
      diagnosticClass: (row[idx.get('diagnostic_class') ?? -1] ?? '').trim(),
      diagnosticSubclass: (row[idx.get('diagnostic_subclass') ?? -1] ?? '').trim(),
    });
  });

  // 2. Load record-level cohorts from ptbxl_database.csv
  const records = new Map<number, RecordMeta>();
  let totalDatabaseRows = 0;
  let excludedPacemakerCount = 0;

  await readCsvStream(join(PTBXL_DIR, 'ptbxl_database.csv'), (_h, idx, row) => {
    const ecgId = Number(row[idx.get('ecg_id') ?? -1]);
    if (!Number.isFinite(ecgId)) return;
    totalDatabaseRows += 1;
    const pacemakerRaw = (row[idx.get('pacemaker') ?? -1] ?? '').trim();
    const scpRaw = row[idx.get('scp_codes') ?? -1] ?? '';
    const parsedCodes = parseScpCodes(scpRaw);
    const hasPaceCode = parsedCodes.some(([code]) => code === 'PACE');
    const isPacemaker = pacemakerRaw.length > 0 || hasPaceCode;
    if (isPacemaker) excludedPacemakerCount += 1;

    const classes = new Set<string>();
    const subclasses = new Set<string>();
    for (const [code, likelihood] of parsedCodes) {
      if (likelihood < 50) continue;
      const meta = scpMap.get(code);
      if (!meta) continue;
      if (meta.diagnosticClass) classes.add(meta.diagnosticClass);
      if (meta.diagnosticSubclass) subclasses.add(meta.diagnosticSubclass);
    }

    const cohorts = new Set<string>();
    if (!isPacemaker) {
      if (classes.has('NORM') && !classes.has('MI') && !classes.has('CD')) {
        cohorts.add('NORM');
      }
      if (classes.has('MI')) {
        cohorts.add('MI_ALL');
        if (classes.has('CD')) cohorts.add('MI_WITH_CD');
        else cohorts.add('MI_NO_CD');
        if (subclasses.has('AMI')) cohorts.add('AMI');
        if (subclasses.has('IMI')) cohorts.add('IMI');
        if (subclasses.has('AMI') && !classes.has('CD')) cohorts.add('AMI_NO_CD');
        if (subclasses.has('IMI') && !classes.has('CD')) cohorts.add('IMI_NO_CD');
      }
    }
    records.set(ecgId, { isPacemaker, cohorts });
  });

  // 3. Stream 12SL automated ECG features (filter to physiologically plausible ranges)
  const LEADS = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'] as const;
  const slById = new Map<number, SlFeatures>();
  await readCsvStream(join(PTBXL_DIR, '12sl_features.csv'), (_h, idx, row) => {
    const ecgId = Number(row[idx.get('ecg_id') ?? -1]);
    const rec = records.get(ecgId);
    if (!rec || rec.isPacemaker) return;

    const qrsRaw = parseFinite(row[idx.get('QRS_Dur_Global') ?? -1]);
    const qtRaw = parseFinite(row[idx.get('QT_Int_Global') ?? -1]);
    const qtcRaw = parseFinite(row[idx.get('QT_IntBazett_Global') ?? -1]);
    const hrRaw = parseFinite(row[idx.get('HR_Ventr_Global') ?? -1]);

    // Operational QRS fragmentation proxy: presence of secondary R' or S' deflection
    const rpII = parseFinite(row[idx.get('Rp_Amp_II') ?? -1]);
    const spII = parseFinite(row[idx.get('Sp_Amp_II') ?? -1]);
    const leadIIFragProxy = (rpII !== null && Math.abs(rpII) > 0) || (spII !== null && Math.abs(spII) > 0);
    let fragLeads = 0;
    for (const lead of LEADS) {
      const rp = parseFinite(row[idx.get(`Rp_Amp_${lead}`) ?? -1]);
      const sp = parseFinite(row[idx.get(`Sp_Amp_${lead}`) ?? -1]);
      if ((rp !== null && Math.abs(rp) > 0) || (sp !== null && Math.abs(sp) > 0)) fragLeads += 1;
    }

    slById.set(ecgId, {
      qrsGlobalMs: qrsRaw !== null && qrsRaw >= 40 && qrsRaw <= 260 ? qrsRaw : null,
      qtGlobalMs: qtRaw !== null && qtRaw >= 200 && qtRaw <= 800 ? qtRaw : null,
      qtcBazettMs: qtcRaw !== null && qtcRaw >= 250 && qtcRaw <= 800 ? qtcRaw : null,
      hrVentrBpm: hrRaw !== null && hrRaw >= 25 && hrRaw <= 250 ? hrRaw : null,
      leadIIFragProxy,
      multiLeadFragProxy: fragLeads >= 2,
    });
  });

  // 4. Stream UniG automated ECG features for independent cross-algorithm verification
  const unigById = new Map<number, UnigFeatures>();
  await readCsvStream(join(PTBXL_DIR, 'unig_features.csv'), (_h, idx, row) => {
    const ecgId = Number(row[idx.get('ecg_id') ?? -1]);
    const rec = records.get(ecgId);
    if (!rec || rec.isPacemaker) return;
    const qrsG = parseFinite(row[idx.get('QRS_Dur_Global') ?? -1]);
    const qrsII = parseFinite(row[idx.get('QRS_Dur_II') ?? -1]);
    unigById.set(ecgId, {
      qrsGlobalMs: qrsG !== null && qrsG >= 40 && qrsG <= 260 ? qrsG : null,
      qrsLeadIIMs: qrsII !== null && qrsII >= 30 && qrsII <= 260 ? qrsII : null,
    });
  });

  // 5. Aggregate cohorts & cross-algorithm agreement
  const COHORT_NAMES = ['NORM', 'MI_ALL', 'MI_NO_CD', 'MI_WITH_CD', 'AMI', 'IMI', 'AMI_NO_CD', 'IMI_NO_CD'] as const;
  const cohortsOut: Record<string, CohortSummary> = {};
  const pairedSl: number[] = [];
  const pairedUnig: number[] = [];

  for (const [ecgId, sl] of slById.entries()) {
    const ug = unigById.get(ecgId);
    if (sl.qrsGlobalMs !== null && ug && ug.qrsGlobalMs !== null) {
      pairedSl.push(sl.qrsGlobalMs);
      pairedUnig.push(ug.qrsGlobalMs);
    }
  }

  for (const cohortName of COHORT_NAMES) {
    const qrs12sl: number[] = [];
    const qrsUnig: number[] = [];
    const qrsUnigII: number[] = [];
    const hrs: number[] = [];
    const qts: number[] = [];
    const qtcs: number[] = [];
    let total = 0;
    let qrsGte110 = 0;
    let qrsGte120 = 0;
    let fragII = 0;
    let fragMulti = 0;
    let fragDenom = 0;

    for (const [ecgId, rec] of records.entries()) {
      if (!rec.cohorts.has(cohortName)) continue;
      total += 1;
      const sl = slById.get(ecgId);
      if (sl) {
        fragDenom += 1;
        if (sl.qrsGlobalMs !== null) {
          qrs12sl.push(sl.qrsGlobalMs);
          if (sl.qrsGlobalMs >= 110) qrsGte110 += 1;
          if (sl.qrsGlobalMs >= 120) qrsGte120 += 1;
        }
        if (sl.hrVentrBpm !== null) hrs.push(sl.hrVentrBpm);
        if (sl.qtGlobalMs !== null) qts.push(sl.qtGlobalMs);
        if (sl.qtcBazettMs !== null) qtcs.push(sl.qtcBazettMs);
        if (sl.leadIIFragProxy) fragII += 1;
        if (sl.multiLeadFragProxy) fragMulti += 1;
      }
      const ug = unigById.get(ecgId);
      if (ug) {
        if (ug.qrsGlobalMs !== null) qrsUnig.push(ug.qrsGlobalMs);
        if (ug.qrsLeadIIMs !== null) qrsUnigII.push(ug.qrsLeadIIMs);
      }
    }

    cohortsOut[cohortName] = {
      totalRecords: total,
      qrs12slGlobalMs: summarize(qrs12sl),
      qrsUnigGlobalMs: summarize(qrsUnig),
      qrsUnigLeadIIMs: summarize(qrsUnigII),
      heartRateBpm: summarize(hrs),
      qtGlobalMs: summarize(qts),
      qtcBazettMs: summarize(qtcs),
      qrsGte110Pct: qrs12sl.length > 0 ? round((qrsGte110 / qrs12sl.length) * 100, 2) : 0,
      qrsGte120Pct: qrs12sl.length > 0 ? round((qrsGte120 / qrs12sl.length) * 100, 2) : 0,
      leadIIFragmentationProxyPct: fragDenom > 0 ? round((fragII / fragDenom) * 100, 2) : 0,
      multiLeadFragmentationProxyPct: fragDenom > 0 ? round((fragMulti / fragDenom) * 100, 2) : 0,
    };
  }

  // 6. Compare against real BD-CMR EMIDEC benchmark summary
  const emidecSummary = JSON.parse(readFileSync(EMIDEC_SUMMARY_PATH, 'utf8'));
  const bdNormalTatMs = Number(emidecSummary.stage1aAha17.normalTatMs.median);
  const bdPathNoMvoTatMs = Number(emidecSummary.stage1aAha17.pathNoMvoTatMs.median);
  const bdPathDeltaMs = round(bdPathNoMvoTatMs - bdNormalTatMs, 2);
  const bdPathDeltaPct = round((bdPathDeltaMs / bdNormalTatMs) * 100, 2);
  const bdPdeApd90Ms = Number(
    emidecSummary.stage2bMitchellSchaefferPde.convergence.points.at(-1).apd90Ms,
  );

  const norm12sl = cohortsOut.NORM.qrs12slGlobalMs?.median ?? 0;
  const normUnig = cohortsOut.NORM.qrsUnigGlobalMs?.median ?? 0;
  const miNoCd12sl = cohortsOut.MI_NO_CD.qrs12slGlobalMs?.median ?? 0;
  const miAll12sl = cohortsOut.MI_ALL.qrs12slGlobalMs?.median ?? 0;
  const normQtc = cohortsOut.NORM.qtcBazettMs?.median ?? 0;
  const normQt = cohortsOut.NORM.qtGlobalMs?.median ?? 0;

  const miNoCdDeltaMs = round(miNoCd12sl - norm12sl, 2);
  const miNoCdDeltaPct = norm12sl > 0 ? round((miNoCdDeltaMs / norm12sl) * 100, 2) : 0;

  const comparisons: EcgDistributionComparison[] = [
    compareModeledMetricToExternalSummary({
      externalDatasetName: 'PhysioNet PTB-XL 1.0.3 / PTB-XL+ 1.0.1 (12SL)',
      metricName: 'NORM total activation time vs. global QRS duration (ms)',
      modeledMedian: bdNormalTatMs,
      externalMedian: norm12sl,
    }),
    compareModeledMetricToExternalSummary({
      externalDatasetName: 'PhysioNet PTB-XL 1.0.3 / PTB-XL+ 1.0.1 (UniG)',
      metricName: 'NORM total activation time vs. global QRS duration (ms)',
      modeledMedian: bdNormalTatMs,
      externalMedian: normUnig,
    }),
    compareModeledMetricToExternalSummary({
      externalDatasetName: 'PhysioNet PTB-XL 1.0.3 / PTB-XL+ 1.0.1 (12SL)',
      metricName: 'MI (no CD) median QRS duration vs. BD-CMR pathological no-MVO TAT (ms)',
      modeledMedian: bdPathNoMvoTatMs,
      externalMedian: miNoCd12sl,
    }),
    compareModeledMetricToExternalSummary({
      externalDatasetName: 'PhysioNet PTB-XL 1.0.3 / PTB-XL+ 1.0.1 (12SL)',
      metricName: 'Relative MI (no CD) vs. NORM prolongation (%)',
      modeledMedian: bdPathDeltaPct,
      externalMedian: miNoCdDeltaPct,
    }),
    compareModeledMetricToExternalSummary({
      externalDatasetName: 'PhysioNet PTB-XL 1.0.3 / PTB-XL+ 1.0.1 (12SL)',
      metricName: 'Mitchell-Schaeffer 1D APD90 vs. NORM uncorrected QT interval (ms)',
      modeledMedian: bdPdeApd90Ms,
      externalMedian: normQt,
    }),
  ];

  const report = {
    schemaVersion: 'bdcmr-ep-ptbxl-comparison/v1',
    disclaimer:
      'Population-level distribution comparison only. PTB-XL records are independent of EMIDEC patients; modeled BD-CMR TAT omits a His-Purkinje rapid conduction network and therefore systematically overestimates absolute QRS width while testing relative MI prolongation.',
    sources: {
      ptbxlDatabase: 'https://physionet.org/files/ptb-xl/1.0.3/ptbxl_database.csv',
      scpStatements: 'https://physionet.org/files/ptb-xl/1.0.3/scp_statements.csv',
      features12sl: 'https://physionet.org/files/ptb-xl-plus/1.0.1/features/12sl_features.csv',
      featuresUnig: 'https://physionet.org/files/ptb-xl-plus/1.0.1/features/unig_features.csv',
      citations: [
        'Wagner P. et al., PTB-XL, a large publicly available electrocardiography dataset, Scientific Data (2020) 7:154',
        'Strodthoff N. et al., PTB-XL+, a comprehensive electrocardiographic feature dataset, Scientific Data (2023) 10:279',
      ],
      inputSha256: inputChecksums,
      emidecBenchmarkSchema: emidecSummary.schemaVersion,
    },
    recordCounts: {
      totalDatabaseRows,
      excludedPacemakerRecords: excludedPacemakerCount,
      paired12slAndUnigQrsRecords: pairedSl.length,
    },
    crossAlgorithmAgreement: {
      metric: 'QRS_Dur_Global (12SL vs. UniG, ms)',
      pairedCount: pairedSl.length,
      maeMs: mae(pairedSl, pairedUnig),
      pearsonR: pearsonR(pairedSl, pairedUnig),
    },
    cohortSelectionCriteria: {
      scpLikelihoodThreshold: 50,
      pacemakerExcluded: true,
      fragmentationProxyDefinition:
        'Operational automated proxy: presence of secondary R\' or S\' deflections (Rp_Amp_* or Sp_Amp_* != 0) in 12SL features; not a manual cardiologist fQRS adjudication.',
    },
    cohorts: cohortsOut,
    relativeProlongation: {
      bdcmrPathNoMvoVsNormalMs: bdPathDeltaMs,
      bdcmrPathNoMvoVsNormalPct: bdPathDeltaPct,
      ptbxlMiNoCdVsNorm12slMs: miNoCdDeltaMs,
      ptbxlMiNoCdVsNorm12slPct: miNoCdDeltaPct,
      ptbxlMiAllVsNorm12slMs: round(miAll12sl - norm12sl, 2),
      ptbxlMiAllVsNorm12slPct: norm12sl > 0 ? round(((miAll12sl - norm12sl) / norm12sl) * 100, 2) : 0,
      ptbxlNormQtcBazettMedianMs: normQtc,
    },
    harnessComparisons: comparisons,
    interpretationNotes: [
      'Absolute baseline gap (~70+ ms) reflects single-site epicardial/surface Eikonal pacing in BD-CMR versus rapid bilateral His-Purkinje activation in human 12-lead ECGs.',
      'Excluding concomitant conduction disturbances (CD: LBBB/RBBB/fascicular blocks) isolates infarct-related QRS widening from macro-branch block.',
      'Mitchell-Schaeffer 1D APD90 (285.4 ms) is a cellular repolarization duration, whereas surface QT reflects ventricular activation plus dispersion of repolarization.',
    ],
  };

  writeFileSync(OUTPUT_PATH, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`Wrote real PTB-XL comparison summary to ${OUTPUT_PATH}`);
  console.log(
    JSON.stringify(
      {
        normN: cohortsOut.NORM.totalRecords,
        miNoCdN: cohortsOut.MI_NO_CD.totalRecords,
        miWithCdN: cohortsOut.MI_WITH_CD.totalRecords,
        normQrs12slMedianMs: norm12sl,
        normQrsUnigMedianMs: normUnig,
        miNoCdQrs12slMedianMs: miNoCd12sl,
        miWithCdQrs12slMedianMs: cohortsOut.MI_WITH_CD.qrs12slGlobalMs?.median,
        relativeDeltaPct: { bdcmr: bdPathDeltaPct, ptbxlMiNoCd: miNoCdDeltaPct },
        crossAlgoAgreement: report.crossAlgorithmAgreement,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
