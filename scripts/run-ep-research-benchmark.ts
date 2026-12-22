/**
 * Comprehensive, reproducible EP research benchmark runner over the bundled
 * EMIDEC 1.0.1 dataset (`examples/mi-research/emidec-dataset-1.0.1`).
 *
 * Executes:
 *  - Stage 1a: AHA-17 pooled matched-control vs. no-reflow paired analysis
 *  - Stage 1b: Direct slice-by-slice polar unwrapping with multi-site pacing (remote vs. infarct rim)
 *  - Stage 2a: Helical fiber anisotropy sweep (1.0x, 2.0x, 3.0x)
 *  - Stage 2b: Continuous Mitchell–Schaeffer monodomain PDE mesh-convergence check (2.0, 1.0, 0.5 mm)
 *  - Stage 3b: Latin Hypercube / Saltelli-Jansen Sobol global variance decomposition (`S_i`, `S_Ti`)
 *
 * Counts-only / de-identified output: writes zero MRI pixels, coordinates, or PHI.
 *
 * Usage:
 *   npm run benchmark:ep-emidec
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  EP_SUBSTRATE_PRESETS,
  buildPairedEmidecSubstrates,
  buildPolarTissueGrid,
  buildTissueGrid,
  comparePairedSubstrates,
  computeIsochronalMap,
  computeSubstrateMetrics,
  runMitchellSchaeffer2DSlab,
  runPdeMeshConvergenceStudy,
  runSobolGlobalSensitivity,
  summarizeDistribution,
  unwrapEmidecMaskToPolarGrid,
} from '../src/services/ep';
import { projectEmidecMaskToAha17 } from '../src/services/miResearch/ahaSegmentProjection';
import { readNiftiFile, summarizeEmidecMask } from '../src/services/miResearch/niftiVolume';

const DATASET_ROOT = path.resolve(process.cwd(), 'examples/mi-research/emidec-dataset-1.0.1');
const OUT_DIR = path.resolve(process.cwd(), 'docs/artifacts');
const OUT_JSON = path.join(OUT_DIR, 'ep-emidec-benchmark-summary.json');
const OUT_CSV = path.join(OUT_DIR, 'ep-emidec-benchmark-cases.csv');

const SEED = 20260417;
const PAIRED_TRIALS = 24;
const BASELINE_ANISOTROPY = 2.0;

interface CaseBenchmarkRow {
  readonly caseId: string;
  readonly cohort: 'NORMAL' | 'PATHOLOGICAL';
  readonly myocardiumVoxels: number;
  readonly infarctVoxels: number;
  readonly noReflowVoxels: number;
  readonly noReflowRatio: number;
  readonly affectedSegmentCount: number;
  readonly tatIsoMs: number;
  readonly tatAniso2xMs: number;
  readonly tatAniso3xMs: number;
  readonly ctrlTatMs: number;
  readonly mvoTatMs: number;
  readonly deltaTatMs: number;
  readonly deltaTatMedianMcMs: number;
  readonly ctrlSlowZones: number;
  readonly mvoSlowZones: number;
  readonly deltaSlowZones: number;
  readonly ctrlIsthmus: number;
  readonly mvoIsthmus: number;
  readonly deltaIsthmus: number;
  readonly pairedCohenDTat: number;
  // Stage 1b direct slice-by-slice polar unwrap metrics
  readonly polarNarrowChannels: number;
  readonly polarNoReflowCells: number;
  readonly polarRemoteCtrlTatMs: number;
  readonly polarRemoteMvoTatMs: number;
  readonly polarRemoteDeltaTatMs: number;
  readonly polarRimCtrlTatMs: number;
  readonly polarRimMvoTatMs: number;
  readonly polarRimDeltaTatMs: number;
  readonly polarRimDeltaSlowZones: number;
  readonly polarRimDeltaIsthmus: number;
  readonly polarRemoteCommonHealthyDeltaTatMs: number;
  readonly polarRimCommonHealthyDeltaTatMs: number;
}

function maxLatOverCommonHealthy(
  ctrlTissue: readonly string[],
  mvoTissue: readonly string[],
  ctrlLat: Float32Array,
  mvoLat: Float32Array,
): { ctrlMaxMs: number; mvoMaxMs: number; deltaMs: number } {
  let ctrlMax = 0;
  let mvoMax = 0;
  for (let i = 0; i < ctrlLat.length; i += 1) {
    if (ctrlTissue[i] !== 'HEALTHY' || mvoTissue[i] !== 'HEALTHY') continue;
    if (ctrlLat[i] >= 0 && ctrlLat[i] > ctrlMax) ctrlMax = ctrlLat[i];
    if (mvoLat[i] >= 0 && mvoLat[i] > mvoMax) mvoMax = mvoLat[i];
  }
  return {
    ctrlMaxMs: Number(ctrlMax.toFixed(1)),
    mvoMaxMs: Number(mvoMax.toFixed(1)),
    deltaMs: Number((mvoMax - ctrlMax).toFixed(1)),
  };
}

function findNearestHealthyCell(
  tissue: readonly string[],
  targetUv: { u: number; v: number },
  cols: number,
  rows: number,
): number {
  let bestIdx = 0;
  let bestD = Number.POSITIVE_INFINITY;
  for (let i = 0; i < tissue.length; i += 1) {
    if (tissue[i] !== 'HEALTHY') continue;
    const r = Math.floor(i / cols);
    const c = i % cols;
    const u = c / cols;
    const v = rows > 1 ? r / (rows - 1) : 0;
    const rawDu = Math.abs(u - targetUv.u) % 1;
    const du = rawDu > 0.5 ? 1 - rawDu : rawDu;
    const d = Math.hypot(du, v - targetUv.v);
    if (d < bestD) {
      bestD = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

async function run(): Promise<void> {
  const entries = await fs.readdir(DATASET_ROOT, { withFileTypes: true });
  const caseDirs = entries
    .filter((entry) => entry.isDirectory() && /^Case_[NP]\d{3}$/.test(entry.name))
    .map((entry) => entry.name)
    .sort();

  const rows: CaseBenchmarkRow[] = [];
  const skipped: { caseId: string; reason: string }[] = [];
  let pdeSample2D: {
    caseId: string;
    ctrlActivatedFraction: number;
    mvoActivatedFraction: number;
    ctrlTatMs: number;
    mvoTatMs: number;
    deltaTatMs: number;
    mvoBlockDetected: boolean;
  } | null = null;

  for (const dirName of caseDirs) {
    const caseId = dirName.replace(/^Case_/, '');
    const cohort: 'NORMAL' | 'PATHOLOGICAL' = caseId.startsWith('P') ? 'PATHOLOGICAL' : 'NORMAL';
    const contoursDir = path.join(DATASET_ROOT, dirName, 'Contours');

    let maskFileName: string | undefined;
    try {
      const files = await fs.readdir(contoursDir);
      maskFileName = files.find((f) => /\.nii(?:\.gz)?$/i.test(f));
    } catch {
      skipped.push({ caseId, reason: 'Missing Contours directory.' });
      continue;
    }
    if (!maskFileName) {
      skipped.push({ caseId, reason: 'No NIfTI contour mask found.' });
      continue;
    }

    try {
      const bytes = await fs.readFile(path.join(contoursDir, maskFileName));
      const mask = await readNiftiFile(new File([bytes], maskFileName));
      const counts = summarizeEmidecMask(mask);
      const myocardiumVoxels = (counts[2] ?? 0) + (counts[3] ?? 0) + (counts[4] ?? 0);
      const projection = projectEmidecMaskToAha17(mask);

      // --- Stage 1a: AHA-17 paired baseline ---
      const paired = buildPairedEmidecSubstrates(caseId, projection, {
        myocardiumVoxels,
        fiberAnisotropyRatio: BASELINE_ANISOTROPY,
      });
      const pacingSite = paired.infarctPlusNoReflow.defaultPacingSite;
      const mvoGridIso = buildTissueGrid(paired.infarctPlusNoReflow, [], false, { fiberAnisotropyRatio: 1.0 });
      const mvoGrid2x = buildTissueGrid(paired.infarctPlusNoReflow, [], false, { fiberAnisotropyRatio: 2.0 });
      const mvoGrid3x = buildTissueGrid(paired.infarctPlusNoReflow, [], false, { fiberAnisotropyRatio: 3.0 });
      const isoIso = computeIsochronalMap(mvoGridIso, pacingSite);
      const iso2x = computeIsochronalMap(mvoGrid2x, pacingSite);
      const iso3x = computeIsochronalMap(mvoGrid3x, pacingSite);
      const ctrlGrid2x = buildTissueGrid(paired.infarctOnly, [], false, { fiberAnisotropyRatio: 2.0 });
      const ctrlIso2x = computeIsochronalMap(ctrlGrid2x, pacingSite);
      const ctrlMetrics = computeSubstrateMetrics(ctrlGrid2x, ctrlIso2x);
      const mvoMetrics = computeSubstrateMetrics(mvoGrid2x, iso2x);

      let deltaTatMedianMcMs = 0;
      let pairedCohenDTat = 0;
      if (projection.noReflowVoxels > 0) {
        const cmp = comparePairedSubstrates(paired.infarctOnly, paired.infarctPlusNoReflow, {
          trials: PAIRED_TRIALS,
          seed: SEED,
          baselineAnisotropyRatio: BASELINE_ANISOTROPY,
          pacingSite,
        });
        deltaTatMedianMcMs = cmp.deltaTatMs.distribution.median;
        pairedCohenDTat = cmp.pairedCohenDTat;
      }

      // --- Stage 1b: Direct slice-by-slice polar unwrap + multi-site pacing ---
      const unwrap = unwrapEmidecMaskToPolarGrid(caseId, mask, { fiberAnisotropyRatio: BASELINE_ANISOTROPY });
      const pCtrlGrid = buildPolarTissueGrid(unwrap, 'EXCLUDE_INSULATOR', { fiberAnisotropyRatio: BASELINE_ANISOTROPY });
      const pMvoGrid = buildPolarTissueGrid(unwrap, 'INCLUDE_INSULATOR', { fiberAnisotropyRatio: BASELINE_ANISOTROPY });

      const pRemoteCtrlIso = computeIsochronalMap(pCtrlGrid, unwrap.remotePacingSite);
      const pRemoteMvoIso = computeIsochronalMap(pMvoGrid, unwrap.remotePacingSite);
      const pRimCtrlIso = computeIsochronalMap(pCtrlGrid, unwrap.rimPacingSite);
      const pRimMvoIso = computeIsochronalMap(pMvoGrid, unwrap.rimPacingSite);
      const pRimCtrlM = computeSubstrateMetrics(pCtrlGrid, pRimCtrlIso);
      const pRimMvoM = computeSubstrateMetrics(pMvoGrid, pRimMvoIso);
      const commonRemote = maxLatOverCommonHealthy(
        pCtrlGrid.tissue,
        pMvoGrid.tissue,
        pRemoteCtrlIso.latMs,
        pRemoteMvoIso.latMs,
      );
      const commonRim = maxLatOverCommonHealthy(
        pCtrlGrid.tissue,
        pMvoGrid.tissue,
        pRimCtrlIso.latMs,
        pRimMvoIso.latMs,
      );

      // Run one representative 2D monodomain PDE paired comparison on the first high-MVO case
      // Stimulating a 2x2 healthy patch guarantees identical capture in both arms.
      if (!pdeSample2D && projection.noReflowVoxels >= 350) {
        const toMask = (grid: typeof pCtrlGrid) => {
          const out = new Float32Array(grid.cellCount);
          for (let i = 0; i < grid.cellCount; i += 1) {
            out[i] = grid.tissue[i] === 'SCAR_CORE' ? 0 : grid.tissue[i] === 'BORDER_ZONE' ? 0.25 : 1.0;
          }
          return out;
        };
        const centerIdx = findNearestHealthyCell(pMvoGrid.tissue, unwrap.rimPacingSite, unwrap.cols, unwrap.rows);
        const cr = Math.floor(centerIdx / unwrap.cols);
        const cc = centerIdx % unwrap.cols;
        const stimIdx: number[] = [];
        for (let dr = -1; dr <= 1; dr += 1) {
          for (let dc = -1; dc <= 1; dc += 1) {
            const nr = Math.max(0, Math.min(unwrap.rows - 1, cr + dr));
            const nc = (cc + dc + unwrap.cols) % unwrap.cols;
            const k = nr * unwrap.cols + nc;
            if (pMvoGrid.tissue[k] === 'HEALTHY') stimIdx.push(k);
          }
        }
        const ctrlPde = runMitchellSchaeffer2DSlab({
          cols: unwrap.cols,
          rows: unwrap.rows,
          diffusivityScaleMask: toMask(pCtrlGrid),
          stimulusIndices: stimIdx,
          durationMs: 220,
        });
        const mvoPde = runMitchellSchaeffer2DSlab({
          cols: unwrap.cols,
          rows: unwrap.rows,
          diffusivityScaleMask: toMask(pMvoGrid),
          stimulusIndices: stimIdx,
          durationMs: 220,
        });
        pdeSample2D = {
          caseId,
          ctrlActivatedFraction: ctrlPde.activatedFraction,
          mvoActivatedFraction: mvoPde.activatedFraction,
          ctrlTatMs: ctrlPde.totalActivationTimeMs,
          mvoTatMs: mvoPde.totalActivationTimeMs,
          deltaTatMs: Number((mvoPde.totalActivationTimeMs - ctrlPde.totalActivationTimeMs).toFixed(1)),
          mvoBlockDetected: mvoPde.blockDetected,
        };
      }

      rows.push({
        caseId,
        cohort,
        myocardiumVoxels,
        infarctVoxels: projection.infarctVoxels,
        noReflowVoxels: projection.noReflowVoxels,
        noReflowRatio: Number(paired.noReflowRatio.toFixed(4)),
        affectedSegmentCount: paired.affectedSegmentIds.length,
        tatIsoMs: isoIso.totalActivationTimeMs,
        tatAniso2xMs: iso2x.totalActivationTimeMs,
        tatAniso3xMs: iso3x.totalActivationTimeMs,
        ctrlTatMs: ctrlMetrics.totalActivationTimeMs,
        mvoTatMs: mvoMetrics.totalActivationTimeMs,
        deltaTatMs: Number((mvoMetrics.totalActivationTimeMs - ctrlMetrics.totalActivationTimeMs).toFixed(1)),
        deltaTatMedianMcMs,
        ctrlSlowZones: ctrlIso2x.slowZoneCount,
        mvoSlowZones: iso2x.slowZoneCount,
        deltaSlowZones: iso2x.slowZoneCount - ctrlIso2x.slowZoneCount,
        ctrlIsthmus: ctrlMetrics.isthmusRiskIndex,
        mvoIsthmus: mvoMetrics.isthmusRiskIndex,
        deltaIsthmus: mvoMetrics.isthmusRiskIndex - ctrlMetrics.isthmusRiskIndex,
        pairedCohenDTat,
        polarNarrowChannels: unwrap.narrowChannelCellCount,
        polarNoReflowCells: unwrap.noReflowCellCount,
        polarRemoteCtrlTatMs: pRemoteCtrlIso.totalActivationTimeMs,
        polarRemoteMvoTatMs: pRemoteMvoIso.totalActivationTimeMs,
        polarRemoteDeltaTatMs: Number((pRemoteMvoIso.totalActivationTimeMs - pRemoteCtrlIso.totalActivationTimeMs).toFixed(1)),
        polarRimCtrlTatMs: pRimCtrlIso.totalActivationTimeMs,
        polarRimMvoTatMs: pRimMvoIso.totalActivationTimeMs,
        polarRimDeltaTatMs: Number((pRimMvoIso.totalActivationTimeMs - pRimCtrlIso.totalActivationTimeMs).toFixed(1)),
        polarRimDeltaSlowZones: pRimMvoIso.slowZoneCount - pRimCtrlIso.slowZoneCount,
        polarRimDeltaIsthmus: pRimMvoM.isthmusRiskIndex - pRimCtrlM.isthmusRiskIndex,
        polarRemoteCommonHealthyDeltaTatMs: commonRemote.deltaMs,
        polarRimCommonHealthyDeltaTatMs: commonRim.deltaMs,
      });
    } catch (error) {
      skipped.push({
        caseId,
        reason: error instanceof Error ? error.message : 'Unknown mask parsing error.',
      });
    }
  }

  // --- Stage 2b: Continuous Mitchell–Schaeffer PDE mesh-convergence verification ---
  const pdeConvergence = runPdeMeshConvergenceStudy();

  // --- Stage 3b: Latin Hypercube / Sobol global variance decomposition ---
  const sobolReference = runSobolGlobalSensitivity(EP_SUBSTRATE_PRESETS[0], {
    baseSamplesN: 28,
    seed: SEED,
    baselineAnisotropyRatio: BASELINE_ANISOTROPY,
    outputMetric: 'totalActivationTimeMs',
  });

  const normalRows = rows.filter((r) => r.cohort === 'NORMAL');
  const pathRows = rows.filter((r) => r.cohort === 'PATHOLOGICAL');
  const mvoRows = pathRows.filter((r) => r.noReflowVoxels > 0);
  const infarctNoMvoRows = pathRows.filter((r) => r.noReflowVoxels === 0);

  const summary = {
    schemaVersion: 'bdcmr-ep-emidec-benchmark/v2',
    disclaimer: 'Simulation-only hypothesis-testing benchmark derived from EMIDEC 1.0.1 mask counts/geometry. Not validated against external openCARP/Chaste runs, PTB-XL ECGs, or clinical outcomes.',
    reproduction: {
      command: 'npm run benchmark:ep-emidec',
      seed: SEED,
      pairedMonteCarloTrials: PAIRED_TRIALS,
      baselineAnisotropyRatio: BASELINE_ANISOTROPY,
    },
    datasetCounts: {
      totalDirectories: caseDirs.length,
      processed: rows.length,
      skipped: skipped.length,
      normal: normalRows.length,
      pathological: pathRows.length,
      pathologicalWithNoReflow: mvoRows.length,
      pathologicalWithoutNoReflow: infarctNoMvoRows.length,
    },
    skippedCases: skipped,
    stage1aAha17: {
      normalTatMs: summarizeDistribution(normalRows.map((r) => r.tatAniso2xMs), 1),
      pathNoMvoTatMs: summarizeDistribution(infarctNoMvoRows.map((r) => r.tatAniso2xMs), 1),
      mvoPairedDeltaTatMs: summarizeDistribution(mvoRows.map((r) => r.deltaTatMs), 1),
      mvoPairedDeltaSlowZones: summarizeDistribution(mvoRows.map((r) => r.deltaSlowZones), 1),
      mvoPairedDeltaIsthmus: summarizeDistribution(mvoRows.map((r) => r.deltaIsthmus), 1),
      positiveDeltaTatCases: mvoRows.filter((r) => r.deltaTatMs > 0).length,
    },
    stage1bPolarUnwrap: {
      narrowChannelCellsPathological: summarizeDistribution(pathRows.map((r) => r.polarNarrowChannels), 1),
      mvoRemoteDeltaTatMs: summarizeDistribution(mvoRows.map((r) => r.polarRemoteDeltaTatMs), 1),
      mvoRimDeltaTatMs: summarizeDistribution(mvoRows.map((r) => r.polarRimDeltaTatMs), 1),
      mvoRimDeltaSlowZones: summarizeDistribution(mvoRows.map((r) => r.polarRimDeltaSlowZones), 1),
      mvoRimDeltaIsthmus: summarizeDistribution(mvoRows.map((r) => r.polarRimDeltaIsthmus), 1),
      mvoRimPositiveDeltaTatCases: mvoRows.filter((r) => r.polarRimDeltaTatMs > 0).length,
      mvoRimNegativeDeltaTatCases: mvoRows.filter((r) => r.polarRimDeltaTatMs < 0).length,
      mvoRimZeroDeltaTatCases: mvoRows.filter((r) => r.polarRimDeltaTatMs === 0).length,
      commonHealthyRemoteDeltaTatMs: summarizeDistribution(mvoRows.map((r) => r.polarRemoteCommonHealthyDeltaTatMs), 1),
      commonHealthyRimDeltaTatMs: summarizeDistribution(mvoRows.map((r) => r.polarRimCommonHealthyDeltaTatMs), 1),
      commonHealthyRimPositiveCases: mvoRows.filter((r) => r.polarRimCommonHealthyDeltaTatMs > 0).length,
      commonHealthyRimNegativeCases: mvoRows.filter((r) => r.polarRimCommonHealthyDeltaTatMs < 0).length,
      commonHealthyRimZeroCases: mvoRows.filter((r) => r.polarRimCommonHealthyDeltaTatMs === 0).length,
    },
    anisotropySweepPathological: {
      tatIso1xMs: summarizeDistribution(pathRows.map((r) => r.tatIsoMs), 1),
      tatAniso2xMs: summarizeDistribution(pathRows.map((r) => r.tatAniso2xMs), 1),
      tatAniso3xMs: summarizeDistribution(pathRows.map((r) => r.tatAniso3xMs), 1),
    },
    stage2bMitchellSchaefferPde: {
      convergence: pdeConvergence,
      representative2DCase: pdeSample2D,
    },
    stage3bSobolGlobalSensitivity: sobolReference,
  };

  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.writeFile(OUT_JSON, `${JSON.stringify(summary, null, 2)}\n`, 'utf8');

  const csvHeader: (keyof CaseBenchmarkRow)[] = [
    'caseId', 'cohort', 'myocardiumVoxels', 'infarctVoxels', 'noReflowVoxels', 'noReflowRatio',
    'affectedSegmentCount', 'tatIsoMs', 'tatAniso2xMs', 'tatAniso3xMs',
    'ctrlTatMs', 'mvoTatMs', 'deltaTatMs', 'deltaTatMedianMcMs',
    'ctrlSlowZones', 'mvoSlowZones', 'deltaSlowZones', 'ctrlIsthmus', 'mvoIsthmus', 'deltaIsthmus',
    'pairedCohenDTat', 'polarNarrowChannels', 'polarNoReflowCells',
    'polarRemoteCtrlTatMs', 'polarRemoteMvoTatMs', 'polarRemoteDeltaTatMs',
    'polarRimCtrlTatMs', 'polarRimMvoTatMs', 'polarRimDeltaTatMs',
    'polarRimDeltaSlowZones', 'polarRimDeltaIsthmus',
    'polarRemoteCommonHealthyDeltaTatMs', 'polarRimCommonHealthyDeltaTatMs',
  ];
  const csvLines = [
    csvHeader.join(','),
    ...rows.map((r) => csvHeader.map((key) => String(r[key])).join(',')),
  ];
  await fs.writeFile(OUT_CSV, `${csvLines.join('\n')}\n`, 'utf8');

  console.log(`EMIDEC EP benchmark v2 complete: ${rows.length}/${caseDirs.length} cases processed (${mvoRows.length} with no-reflow).`);
  console.log(`Stage 1a AHA-17 ΔTAT median: ${summary.stage1aAha17.mvoPairedDeltaTatMs.median} ms`);
  console.log(`Stage 1b Polar Common-Healthy Rim ΔTAT median: ${summary.stage1bPolarUnwrap.commonHealthyRimDeltaTatMs.median} ms (positive=${summary.stage1bPolarUnwrap.commonHealthyRimPositiveCases}, max=${summary.stage1bPolarUnwrap.commonHealthyRimDeltaTatMs.max} ms)`);
  console.log(`Stage 1b Polar Common-Healthy Remote ΔTAT median: ${summary.stage1bPolarUnwrap.commonHealthyRemoteDeltaTatMs.median} ms (max=${summary.stage1bPolarUnwrap.commonHealthyRemoteDeltaTatMs.max} ms)`);
  console.log(`Stage 1b Narrow channels median (pathological): ${summary.stage1bPolarUnwrap.narrowChannelCellsPathological.median} cells`);
  console.log(`Stage 2b PDE converged=${pdeConvergence.converged} (fine-vs-medium CV diff ${pdeConvergence.fineToMediumCvDiffPct}%)`);
  if (pdeSample2D) {
    console.log(`Stage 2b 2D PDE (${pdeSample2D.caseId}): ctrlAct=${pdeSample2D.ctrlActivatedFraction}, mvoAct=${pdeSample2D.mvoActivatedFraction}, ΔTAT=${pdeSample2D.deltaTatMs} ms, MVO block=${pdeSample2D.mvoBlockDetected}`);
  }
  console.log(`Stage 3b Top Sobol driver: ${sobolReference.indices[0].label} (Si=${sobolReference.indices[0].firstOrderSi}, STi=${sobolReference.indices[0].totalOrderSTi})`);
}

run().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
