import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  Check,
  Code2,
  Copy,
  Crosshair,
  Download,
  Flame,
  GitCompare,
  Layers,
  MousePointer2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_EP_PROBES,
  EP_SUBSTRATE_PRESETS,
  EpWaveSimulator,
  addAblationLesion,
  buildEpAnalysisArtifact,
  buildInsulatorMatchedControl,
  buildSubstrateFromPatientProfile,
  buildTissueGrid,
  comparePairedSubstrates,
  computeIsochronalMap,
  computeSubstrateMetrics,
  epArtifactToCsv,
  parseCustomEpSubstrateJson,
  runMonteCarloSensitivity,
  runPdeMeshConvergenceStudy,
  runSobolGlobalSensitivity,
  type EpComparisonSnapshot,
  type EpElectrogramSample,
  type EpMapLayer,
  type EpMonteCarloResult,
  type EpPairedComparisonResult,
  type EpPatientInput,
  type EpReentryReport,
  type EpSubstrateConfig,
  type EpUvCoord,
  type PdeConvergenceReport,
  type SobolGlobalSensitivityResult,
} from '../../services/ep';
import { EpHeartViewport3D, type EpClickTool } from './EpHeartViewport3D';
import { EpSignalStrip } from './EpSignalStrip';

export interface EpLabWorkspaceProps {
  /** Optional host patient profile (structurally compatible with BD-CMR PatientProfile). */
  readonly patient?: EpPatientInput;
  /** Optional initial substrate config (makes this module 100% plug-and-play). */
  readonly initialSubstrate?: EpSubstrateConfig;
  /** Optional initial bio-mesh pacing state from parent host. */
  readonly initialBioMeshActive?: boolean;
  /** Optional host-provided boundary notice banner slot. */
  readonly noticeSlot?: ReactNode;
  /** Compact embedding mode hides outer research-story chrome for external hosts. */
  readonly compact?: boolean;
}

const LAYER_OPTIONS: readonly { id: EpMapLayer; label: string; hint: string }[] = [
  { id: 'WAVEFRONT', label: 'Wavefront', hint: 'Live membrane excitation' },
  { id: 'ISOCHRONAL', label: 'Isochronal LAT', hint: 'Local activation time contours' },
  { id: 'VOLTAGE', label: 'Voltage', hint: 'Scar (<0.5 mV) vs healthy (>1.5 mV)' },
  { id: 'VELOCITY', label: 'Velocity', hint: 'Slow border-zone corridors' },
];

const JOURNEY_STEPS = [
  { num: '01', label: 'Substrate', detail: 'Load scar & border-zone geometry' },
  { num: '02', label: 'Trigger', detail: 'Deliver S1/S2 or pick pacing site' },
  { num: '03', label: 'Detect', detail: 'Inspect rotors & slow zones' },
  { num: '04', label: 'Test hypothesis', detail: 'Compare lesion vs. Bio-Mesh' },
] as const;

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const EMBED_SNIPPET = `import {
  EpLabWorkspace,
  EP_SUBSTRATE_PRESETS,
  buildTissueGrid,
  computeIsochronalMap,
  EpWaveSimulator,
} from 'biodigital-cmr';

// Option A: Drop-in interactive 3D EP lab for any React app
export function ResearchPortal({ customSubstrate }) {
  return <EpLabWorkspace initialSubstrate={customSubstrate ?? EP_SUBSTRATE_PRESETS[0]} />;
}

// Option B: Headless kernel in Node.js or a WebWorker
const grid = buildTissueGrid(EP_SUBSTRATE_PRESETS[0]);
const iso = computeIsochronalMap(grid, grid.config.defaultPacingSite);
console.log('Total activation time (ms):', iso.totalActivationTimeMs);`;

/**
 * Self-contained, plug-and-play Cardiac Electrophysiology (EP) research
 * workspace. Couples BD-CMR's scar phenotype to 3D activation wavefronts,
 * Eikonal isochronal maps, automated phase-singularity re-entry detection,
 * live virtual IEGMs, and before/after intervention hypothesis testing.
 */
export const EpLabWorkspace = ({
  patient,
  initialSubstrate,
  initialBioMeshActive = false,
  noticeSlot,
  compact = false,
}: EpLabWorkspaceProps) => {
  const patientSubstrate = useMemo(
    () => (patient ? buildSubstrateFromPatientProfile(patient) : null),
    [patient],
  );

  const [sourceKey, setSourceKey] = useState<string>(
    initialSubstrate ? 'custom' : patientSubstrate ? 'patient' : EP_SUBSTRATE_PRESETS[0].id,
  );
  const [customSubstrate, setCustomSubstrate] = useState<EpSubstrateConfig | null>(initialSubstrate ?? null);

  const activeSubstrate = useMemo<EpSubstrateConfig>(() => {
    if (sourceKey === 'custom' && customSubstrate) return customSubstrate;
    if (sourceKey === 'patient' && patientSubstrate) return patientSubstrate;
    return EP_SUBSTRATE_PRESETS.find((p) => p.id === sourceKey) ?? EP_SUBSTRATE_PRESETS[0];
  }, [customSubstrate, patientSubstrate, sourceKey]);

  const [activeLayer, setActiveLayer] = useState<EpMapLayer>('WAVEFRONT');
  const [clickTool, setClickTool] = useState<EpClickTool>('PACE');
  const [isPlaying, setIsPlaying] = useState(true);
  const [autoS1, setAutoS1] = useState(true);
  const [showProbes, setShowProbes] = useState(true);
  const [sweepSpeedMmS, setSweepSpeedMmS] = useState<25 | 50 | 100>(25);
  const [s1CycleLengthMs, setS1CycleLengthMs] = useState(activeSubstrate.s1CycleLengthMs);
  const [s2CouplingMs, setS2CouplingMs] = useState(activeSubstrate.s2CouplingMs);
  const [pacingSite, setPacingSite] = useState<EpUvCoord>(activeSubstrate.defaultPacingSite);
  const [ablatedIndices, setAblatedIndices] = useState<Set<number>>(() => new Set());
  const [bioMeshActive, setBioMeshActive] = useState(initialBioMeshActive);
  const [fiberAnisotropyRatio, setFiberAnisotropyRatio] = useState<number>(activeSubstrate.fiberAnisotropyRatio ?? 1.0);
  const [resetToken, setResetToken] = useState(0);
  const [journeyStep, setJourneyStep] = useState(0);
  const [baseline, setBaseline] = useState<EpComparisonSnapshot | null>(null);
  const [drawerTab, setDrawerTab] = useState<'METHODS' | 'RESEARCH' | 'PLUG_AND_PLAY' | null>(null);
  const [uqResult, setUqResult] = useState<EpMonteCarloResult | null>(null);
  const [pairedResult, setPairedResult] = useState<EpPairedComparisonResult | null>(null);
  const [sobolResult, setSobolResult] = useState<SobolGlobalSensitivityResult | null>(null);
  const [pdeReport, setPdeReport] = useState<PdeConvergenceReport | null>(null);
  const [jsonDraft, setJsonDraft] = useState(() => JSON.stringify(EP_SUBSTRATE_PRESETS[0], null, 2));
  const [jsonError, setJsonError] = useState('');
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  // Reset pacing/lesions cleanly when switching substrate source
  const lastSubstrateIdRef = useRef(activeSubstrate.id);
  useEffect(() => {
    if (lastSubstrateIdRef.current !== activeSubstrate.id) {
      lastSubstrateIdRef.current = activeSubstrate.id;
      setPacingSite(activeSubstrate.defaultPacingSite);
      setS1CycleLengthMs(activeSubstrate.s1CycleLengthMs);
      setS2CouplingMs(activeSubstrate.s2CouplingMs);
      setFiberAnisotropyRatio(activeSubstrate.fiberAnisotropyRatio ?? 1.0);
      setAblatedIndices(new Set());
      setBaseline(null);
      setUqResult(null);
      setPairedResult(null);
      setSobolResult(null);
      setStatusMessage('');
    }
  }, [activeSubstrate]);

  const grid = useMemo(
    () => buildTissueGrid(activeSubstrate, ablatedIndices, bioMeshActive, { fiberAnisotropyRatio }),
    [activeSubstrate, ablatedIndices, bioMeshActive, fiberAnisotropyRatio],
  );

  const isochronal = useMemo(
    () => computeIsochronalMap(grid, pacingSite),
    [grid, pacingSite],
  );

  const metrics = useMemo(
    () => computeSubstrateMetrics(grid, isochronal),
    [grid, isochronal],
  );

  const simulatorRef = useRef<EpWaveSimulator | null>(null);
  if (!simulatorRef.current) {
    simulatorRef.current = new EpWaveSimulator(grid, pacingSite);
  }
  const simRef = simulatorRef as { current: EpWaveSimulator };

  const egmBufferRef = useRef<EpElectrogramSample[]>([]);
  const [report, setReport] = useState<EpReentryReport>(() => simRef.current.analyzeState(isochronal));
  const isPlayingRef = useRef(isPlaying);
  const autoS1Ref = useRef(autoS1);
  const s1Ref = useRef(s1CycleLengthMs);
  const isoRef = useRef(isochronal);
  const pendingS2Ref = useRef<number | null>(null);

  isPlayingRef.current = isPlaying;
  autoS1Ref.current = autoS1;
  s1Ref.current = s1CycleLengthMs;
  isoRef.current = isochronal;

  // Keep simulator grid synced without losing running wave momentum when placing lesions or toggling Bio-Mesh
  const lastConfigIdRef = useRef(activeSubstrate.id);
  useEffect(() => {
    const changedSubstrate = lastConfigIdRef.current !== activeSubstrate.id;
    lastConfigIdRef.current = activeSubstrate.id;
    simRef.current.updateGrid(grid, pacingSite, !changedSubstrate);
    if (changedSubstrate) {
      egmBufferRef.current = [];
    }
    setReport(simRef.current.analyzeState(isochronal));
  }, [activeSubstrate.id, grid, isochronal, pacingSite, simRef]);

  // Continuous fixed-rate physics loop + throttled React analysis updates
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastAnalysisTs = 0;

    const tick = (now: number) => {
      const dt = Math.min(48, Math.max(0, now - lastTs));
      lastTs = now;

      if (isPlayingRef.current) {
        if (pendingS2Ref.current !== null && simRef.current.simTimeMs >= pendingS2Ref.current) {
          pendingS2Ref.current = null;
          simRef.current.triggerS2Extrasystole();
        }
        simRef.current.step(dt * 0.95, autoS1Ref.current, s1Ref.current);
        const sample = simRef.current.sampleElectrograms(DEFAULT_EP_PROBES);
        const buf = egmBufferRef.current;
        buf.push(sample);
        if (buf.length > 360) buf.splice(0, buf.length - 360);
      }

      if (now - lastAnalysisTs > 220) {
        lastAnalysisTs = now;
        setReport(simRef.current.analyzeState(isoRef.current));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [simRef]);

  const handleSurfacePick = useCallback((uv: EpUvCoord) => {
    if (clickTool === 'PACE') {
      setPacingSite(uv);
      setJourneyStep(1);
      setStatusMessage(`Moved pacing site to (u=${uv.u.toFixed(2)}, v=${uv.v.toFixed(2)}) — Eikonal LAT map recomputed.`);
    } else if (clickTool === 'ABLATE') {
      setAblatedIndices((prev) => addAblationLesion(prev, uv, grid.cols, grid.rows));
      setJourneyStep(3);
      setStatusMessage(`Placed research ablation lesion at (u=${uv.u.toFixed(2)}, v=${uv.v.toFixed(2)}).`);
    }
  }, [clickTool, grid.cols, grid.rows]);

  const handleDeliverS2 = () => {
    setIsPlaying(true);
    simRef.current.triggerS2Extrasystole(pacingSite);
    setJourneyStep(2);
    setStatusMessage(`Delivered premature S2 stimulus (target coupling ${s2CouplingMs} ms) to probe vulnerable window (${metrics.vulnerableWindowStartMs}–${metrics.vulnerableWindowEndMs} ms).`);
  };

  const handleScheduleCoupledS2 = () => {
    setIsPlaying(true);
    simRef.current.reset(pacingSite);
    egmBufferRef.current = [];
    // Fire S1 immediately, then schedule S2 at the exact coupling interval
    simRef.current.fireStimulus(
      Math.round(pacingSite.v * (grid.rows - 1)) * grid.cols + (Math.round(pacingSite.u * grid.cols) % grid.cols),
      2,
      false,
    );
    pendingS2Ref.current = simRef.current.simTimeMs + s2CouplingMs;
    setJourneyStep(1);
    setStatusMessage(`Running S1–S2 protocol: S2 scheduled at +${s2CouplingMs} ms.`);
  };

  const handleCaptureBaseline = () => {
    setBaseline({
      id: `ep-base-${Date.now()}`,
      label: bioMeshActive ? 'Bio-Mesh active' : ablatedIndices.size > 0 ? `${ablatedIndices.size} ablated cells` : 'Unmodified substrate',
      capturedAtMs: Date.now(),
      bioMeshActive,
      ablationCount: ablatedIndices.size,
      mechanismLabel: report.mechanismLabel,
      totalActivationTimeMs: metrics.totalActivationTimeMs,
      meanCvCmS: metrics.meanCvCmS,
      erpDispersionMs: metrics.erpDispersionMs,
      isthmusRiskIndex: metrics.isthmusRiskIndex,
      rotorCount: report.activeRotors.length,
      estimatedCycleLengthMs: report.estimatedCycleLengthMs,
    });
    setJourneyStep(3);
    setStatusMessage('Baseline snapshot locked. Toggle Bio-Mesh or place an ablation lesion to compare deltas.');
  };

  const handleResetSim = () => {
    pendingS2Ref.current = null;
    simRef.current.reset(pacingSite);
    egmBufferRef.current = [];
    setReport(simRef.current.analyzeState(isochronal));
    setStatusMessage('Simulation wave reset.');
  };

  const handleApplyCustomJson = () => {
    const parsed = parseCustomEpSubstrateJson(jsonDraft);
    if (!parsed.ok) {
      setJsonError(parsed.error);
      return;
    }
    setJsonError('');
    setCustomSubstrate(parsed.config);
    setSourceKey('custom');
    setStatusMessage(`Loaded custom substrate "${parsed.config.title}".`);
  };

  const handleExportJson = () => {
    const artifact = buildEpAnalysisArtifact({
      grid,
      pacingSite,
      s1CycleLengthMs,
      s2CouplingMs,
      metrics,
      report,
      baselineComparison: baseline,
    });
    downloadTextFile(`bdcmr-ep-${activeSubstrate.id}-${Date.now()}.json`, JSON.stringify(artifact, null, 2), 'application/json');
    setStatusMessage('Exported reproducible EP JSON artifact.');
  };

  const handleExportCsv = () => {
    const artifact = buildEpAnalysisArtifact({
      grid,
      pacingSite,
      s1CycleLengthMs,
      s2CouplingMs,
      metrics,
      report,
      baselineComparison: baseline,
    });
    downloadTextFile(`bdcmr-ep-${activeSubstrate.id}-${Date.now()}.csv`, epArtifactToCsv(artifact), 'text/csv');
    setStatusMessage('Exported EP summary CSV.');
  };

  const handleCopySnippet = () => {
    navigator.clipboard?.writeText(EMBED_SNIPPET).catch(() => undefined);
    setCopiedSnippet(true);
    setTimeout(() => setCopiedSnippet(false), 1800);
  };

  const handleRunSensitivitySuite = () => {
    const uq = runMonteCarloSensitivity(activeSubstrate, {
      trials: 32,
      seed: 20260417,
      baselineAnisotropyRatio: fiberAnisotropyRatio,
      pacingSite,
    });
    const matchedControl = buildInsulatorMatchedControl(activeSubstrate);
    const paired = comparePairedSubstrates(matchedControl, activeSubstrate, {
      trials: 32,
      seed: 20260417,
      baselineAnisotropyRatio: fiberAnisotropyRatio,
      pacingSite,
    });
    const sobol = runSobolGlobalSensitivity(activeSubstrate, {
      baseSamplesN: 20,
      seed: 20260417,
      baselineAnisotropyRatio: fiberAnisotropyRatio,
      pacingSite,
    });
    const pde = pdeReport ?? runPdeMeshConvergenceStudy();
    setUqResult(uq);
    setPairedResult(paired);
    setSobolResult(sobol);
    setPdeReport(pde);
    setDrawerTab('RESEARCH');
    setStatusMessage('Ran Monte Carlo UQ, paired insulating-core test, Sobol/LHS decomposition, and Mitchell–Schaeffer PDE convergence check.');
  };

  const mechanismTone =
    report.detectedMechanism === 'SUSTAINED_REENTRY'
      ? 'border-rose-500/45 bg-rose-950/30 text-rose-200'
      : report.detectedMechanism === 'PROBABLE_REENTRY'
        ? 'border-amber-500/45 bg-amber-950/25 text-amber-100'
        : report.detectedMechanism === 'SLOW_CONDUCTION_ONLY'
          ? 'border-sky-500/35 bg-sky-950/25 text-sky-100'
          : 'border-emerald-500/35 bg-emerald-950/20 text-emerald-100';

  const tatDelta = baseline ? Number((metrics.totalActivationTimeMs - baseline.totalActivationTimeMs).toFixed(1)) : null;
  const riskDelta = baseline ? metrics.isthmusRiskIndex - baseline.isthmusRiskIndex : null;
  const cvDelta = baseline ? Number((metrics.meanCvCmS - baseline.meanCvCmS).toFixed(1)) : null;
  const erpDelta = baseline ? metrics.erpDispersionMs - baseline.erpDispersionMs : null;

  return (
    <div className="flex flex-col gap-4">
      {!compact && (noticeSlot ?? (
        <aside
          aria-label="Synthetic activation, re-entry, and virtual IEGM workbench"
          className="rounded-xl border border-sky-400/25 bg-sky-500/[0.07] p-3 text-sky-100"
        >
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-sky-200">
                Simulation-only EP model · Synthetic activation, re-entry, and virtual IEGM workbench
              </p>
              <p className="mt-1 text-xs leading-relaxed text-sky-100/85">
                Wavefront propagation, Eikonal isochronal maps, phase-singularity rotor detection, and ablation/Bio-Mesh comparisons run on a coarse procedural 2D manifold projected onto a schematic ventricle. Not validated for arrhythmia diagnosis or ablation planning.
              </p>
            </div>
          </div>
        </aside>
      ))}

      {/* Guided 4-step prize-winning research story bar */}
      {!compact && (
        <section aria-label="Electrophysiology research journey" className="rounded-2xl border border-teal-400/20 bg-[linear-gradient(135deg,#081523_0%,#060f1b_65%,#0d1829_100%)] p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-300">Mechanistic bridge · Scar to arrhythmia</p>
              <h2 className="mt-1 text-base font-semibold text-white sm:text-lg">Why two similar scars produce radically different arrhythmia risk</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Follow the 4-step workflow below to translate scar geometry into live 3D electrical activation, probe the vulnerable window with S1–S2 pacing, detect phase-singularity re-entry, and test causal hypotheses.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportJson}
                className="flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-semibold text-slate-200 hover:border-teal-400/50 hover:text-white"
              >
                <Download className="h-3.5 w-3.5 text-teal-300" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => setDrawerTab(drawerTab === 'PLUG_AND_PLAY' ? null : 'PLUG_AND_PLAY')}
                className="flex min-h-9 items-center gap-1.5 rounded-lg border border-teal-400/35 bg-teal-500/10 px-3 text-xs font-semibold text-teal-200 hover:bg-teal-500/20"
              >
                <Code2 className="h-3.5 w-3.5" />
                Plug-and-play SDK
              </button>
            </div>
          </div>
          <ol className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {JOURNEY_STEPS.map((step, idx) => (
              <li key={step.num}>
                <button
                  type="button"
                  onClick={() => setJourneyStep(idx)}
                  className={`flex w-full flex-col rounded-xl border px-3 py-2 text-left transition ${
                    journeyStep === idx
                      ? 'border-teal-400/60 bg-teal-500/12 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className="font-mono text-[10px] font-semibold text-teal-300">{step.num} · {step.label}</span>
                  <span className="mt-0.5 text-[11px]">{step.detail}</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Substrate selector strip (generic presets + active BD-CMR patient + custom JSON) */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Substrate</span>
          {patientSubstrate && (
            <button
              type="button"
              onClick={() => { setSourceKey('patient'); setJourneyStep(0); }}
              className={`min-h-9 rounded-lg border px-3 text-xs font-semibold transition ${
                sourceKey === 'patient'
                  ? 'border-teal-400 bg-teal-500 text-slate-950'
                  : 'border-slate-700 bg-slate-950 text-teal-200 hover:border-teal-500/50'
              }`}
            >
              Active patient · {patient?.mrnTokenized}
            </button>
          )}
          {EP_SUBSTRATE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => { setSourceKey(preset.id); setJourneyStep(0); }}
              className={`min-h-9 rounded-lg border px-3 text-xs font-medium transition ${
                sourceKey === preset.id
                  ? 'border-teal-400 bg-teal-500 text-slate-950 font-semibold'
                  : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              {preset.title}
            </button>
          ))}
          {customSubstrate && (
            <button
              type="button"
              onClick={() => setSourceKey('custom')}
              className={`min-h-9 rounded-lg border px-3 text-xs font-semibold transition ${
                sourceKey === 'custom'
                  ? 'border-sky-400 bg-sky-500 text-slate-950'
                  : 'border-sky-500/40 bg-sky-950/30 text-sky-200'
              }`}
            >
              Custom · {customSubstrate.title}
            </button>
          )}
        </div>
        <div className="text-[11px] font-mono text-slate-400">
          {activeSubstrate.provenance.replace(/_/g, ' ')} · {grid.cols}×{grid.rows} manifold
        </div>
      </section>

      {/* Main split: 3D Map + Live Virtual IEGM (left) | Analysis & Sandbox (right) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="flex flex-col gap-4 xl:col-span-8">
          {/* Layer & interaction toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 p-2">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="3D map layer">
              <Layers className="mx-1.5 h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              {LAYER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.hint}
                  onClick={() => setActiveLayer(opt.id)}
                  className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold transition ${
                    activeLayer === opt.id
                      ? 'bg-teal-500 text-slate-950'
                      : 'text-slate-400 hover:bg-slate-900 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="3D click action">
              <button
                type="button"
                onClick={() => setClickTool('INSPECT')}
                className={`flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ${clickTool === 'INSPECT' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <MousePointer2 className="h-3.5 w-3.5" />
                Orbit
              </button>
              <button
                type="button"
                onClick={() => setClickTool('PACE')}
                className={`flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ${clickTool === 'PACE' ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/40' : 'text-slate-400 hover:text-white'}`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                Move pacing
              </button>
              <button
                type="button"
                onClick={() => setClickTool('ABLATE')}
                className={`flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium ${clickTool === 'ABLATE' ? 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/40' : 'text-slate-400 hover:text-white'}`}
              >
                <Flame className="h-3.5 w-3.5" />
                Place lesion
              </button>
            </div>
          </div>

          <EpHeartViewport3D
            grid={grid}
            isochronal={isochronal}
            simulatorRef={simRef}
            activeLayer={activeLayer}
            clickTool={clickTool}
            pacingSite={pacingSite}
            probes={DEFAULT_EP_PROBES}
            rotors={report.activeRotors}
            showProbes={showProbes}
            resetToken={resetToken}
            onSurfacePick={handleSurfacePick}
          />

          <EpSignalStrip
            probes={DEFAULT_EP_PROBES}
            bufferRef={egmBufferRef}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            sweepSpeedMmS={sweepSpeedMmS}
            onChangeSweepSpeed={setSweepSpeedMmS}
            fractionationDetected={report.fractionationDetected}
          />
        </div>

        {/* Right analytical & intervention column */}
        <aside className="flex flex-col gap-4 xl:col-span-4">
          {/* 1. Automated Re-entry & Substrate Detection */}
          <section className={`rounded-2xl border p-4 ${mechanismTone}`} aria-live="polite">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] opacity-80">Automated mechanism detector</p>
                <h3 className="mt-1 text-sm font-semibold text-white">{report.mechanismLabel}</h3>
              </div>
              <span className="shrink-0 font-mono text-[10px] font-semibold opacity-90">{report.confidenceBand} conf.</span>
            </div>
            <p className="mt-2 text-xs leading-relaxed opacity-90">{report.summary}</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-white/10 bg-slate-950/60 p-2.5">
                <p className="text-[10px] text-slate-400">Active rotors</p>
                <p className="mt-0.5 font-mono text-base font-semibold text-white tabular-nums">{report.activeRotors.length}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-950/60 p-2.5">
                <p className="text-[10px] text-slate-400">Spontaneous beats</p>
                <p className="mt-0.5 font-mono text-base font-semibold text-white tabular-nums">{report.spontaneousReactivations}</p>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-950/60 p-2.5">
                <p className="text-[10px] text-slate-400">Estimated CL</p>
                <p className="mt-0.5 font-mono text-base font-semibold text-white tabular-nums">
                  {report.estimatedCycleLengthMs ? `${report.estimatedCycleLengthMs} ms` : '—'}
                </p>
              </div>
              <div className="rounded-lg border border-white/10 bg-slate-950/60 p-2.5">
                <p className="text-[10px] text-slate-400">Border fractionation</p>
                <p className="mt-0.5 text-xs font-semibold text-white">{report.fractionationDetected ? 'Present' : 'Not flagged'}</p>
              </div>
            </div>
            {report.activeRotors.length > 0 && (
              <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-2.5 font-mono text-[11px]">
                {report.activeRotors.slice(0, 3).map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 text-slate-100">
                    <span>Core ({r.position.u.toFixed(2)}, {r.position.v.toFixed(2)}) · {r.chirality}</span>
                    <span>W={r.windingNumber} · {r.stabilityLabel}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 2. Substrate Quantitative Metrics */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-white">Substrate &amp; Eikonal metrics</h3>
              <span className="font-mono text-[10px] text-slate-400">VW {metrics.vulnerableWindowStartMs}–{metrics.vulnerableWindowEndMs} ms</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                <p className="text-[10px] text-slate-400">Total activation (TAT)</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-sky-300 tabular-nums">{metrics.totalActivationTimeMs} ms</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                <p className="text-[10px] text-slate-400">Mean / min border CV</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-teal-300 tabular-nums">{metrics.meanCvCmS} / {metrics.minBorderCvCmS}</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                <p className="text-[10px] text-slate-400">ERP dispersion</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-amber-300 tabular-nums">{metrics.erpDispersionMs} ms</p>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                <p className="text-[10px] text-slate-400">Isthmus index (proxy)</p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-rose-300 tabular-nums">{metrics.isthmusRiskIndex} / 100</p>
              </div>
            </div>
            <div className="mt-3 border-t border-slate-800 pt-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Helical fiber anisotropy</span>
                <span className="font-mono text-teal-200 tabular-nums">
                  {fiberAnisotropyRatio <= 1.01 ? '1.0× isotropic' : `${fiberAnisotropyRatio.toFixed(1)}× LV fiber`}
                </span>
              </div>
              <input
                type="range"
                min={1.0}
                max={3.0}
                step={0.1}
                value={fiberAnisotropyRatio}
                onChange={(e) => setFiberAnisotropyRatio(Number(e.target.value))}
                aria-label="Helical fiber anisotropy ratio"
                className="mt-1 w-full accent-teal-400"
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
              Scar core {(metrics.scarFraction * 100).toFixed(1)}% · Border zone {(metrics.borderZoneFraction * 100).toFixed(1)}% · Ablated {(metrics.ablatedFraction * 100).toFixed(1)}% · Slow cells {isochronal.slowZoneCount}
            </p>
          </section>

          {/* 3. Programmable S1/S2 Pacing */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Zap className="h-3.5 w-3.5 text-amber-300" />
                S1–S2 pacing protocol
              </h3>
              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
                <input type="checkbox" checked={autoS1} onChange={(e) => setAutoS1(e.target.checked)} className="accent-teal-400" />
                Auto S1
              </label>
            </div>

            <div className="mt-3 space-y-2.5 text-xs">
              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">S1 drive cycle length</span>
                  <span className="font-mono text-slate-200 tabular-nums">{s1CycleLengthMs} ms ({Math.round(60000 / s1CycleLengthMs)} bpm)</span>
                </div>
                <input type="range" min={360} max={1000} step={20} value={s1CycleLengthMs} onChange={(e) => setS1CycleLengthMs(Number(e.target.value))} className="mt-1 w-full accent-teal-400" />
              </div>

              <div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">S2 premature coupling</span>
                  <span className="font-mono text-amber-200 tabular-nums">{s2CouplingMs} ms</span>
                </div>
                <input type="range" min={180} max={460} step={10} value={s2CouplingMs} onChange={(e) => setS2CouplingMs(Number(e.target.value))} className="mt-1 w-full accent-amber-400" />
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleScheduleCoupledS2}
                  className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                >
                  <Activity className="h-3.5 w-3.5" />
                  Run S1–S2
                </button>
                <button
                  type="button"
                  onClick={handleDeliverS2}
                  className="flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/20"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Fire S2 now
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={handleResetSim}
                  className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset wave
                </button>
                <button
                  type="button"
                  onClick={() => setShowProbes((v) => !v)}
                  className="flex min-h-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-[11px] font-medium text-slate-300 hover:bg-slate-800"
                  title="Toggle catheter probe markers on 3D heart"
                >
                  {showProbes ? 'Hide probes' : 'Show probes'}
                </button>
              </div>
            </div>
          </section>

          {/* 4. Causal Intervention & Hypothesis Sandbox */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <GitCompare className="h-3.5 w-3.5 text-teal-300" />
                Intervention hypothesis sandbox
              </h3>
              <button
                type="button"
                onClick={handleCaptureBaseline}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-teal-400/50"
              >
                {baseline ? 'Re-lock baseline' : 'Lock baseline'}
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => { setBioMeshActive((v) => !v); setJourneyStep(3); setStatusMessage(!bioMeshActive ? 'Bio-Mesh bridging ON: border-zone CV raised and ERP dispersion narrowed.' : 'Bio-Mesh bridging OFF: returned to native substrate.'); }}
                className={`flex min-h-10 items-center justify-between rounded-lg border px-3 text-xs font-semibold transition ${
                  bioMeshActive
                    ? 'border-teal-400 bg-teal-500/20 text-teal-100'
                    : 'border-slate-700 bg-slate-950 text-slate-200 hover:border-teal-500/50'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-teal-300" />
                  Bio-Mesh conduction bridge
                </span>
                <span className="font-mono text-[10px]">{bioMeshActive ? 'ACTIVE' : 'OFF'}</span>
              </button>

              {ablatedIndices.size > 0 && (
                <button
                  type="button"
                  onClick={() => { setAblatedIndices(new Set()); setStatusMessage('Cleared all virtual ablation lesions.'); }}
                  className="min-h-9 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3 text-xs font-medium text-rose-200 hover:bg-rose-950/40"
                >
                  Clear {ablatedIndices.size} ablated cell{ablatedIndices.size === 1 ? '' : 's'}
                </button>
              )}
            </div>

            {baseline && (
              <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950 p-3 text-[11px]">
                <p className="font-semibold text-slate-300">Before ({baseline.label}) → Now</p>
                <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono tabular-nums">
                  <dt className="text-slate-500">TAT</dt>
                  <dd className="text-right text-slate-200">
                    {baseline.totalActivationTimeMs} → {metrics.totalActivationTimeMs} ms
                    {tatDelta !== null && tatDelta !== 0 && (
                      <span className={tatDelta < 0 ? ' ml-1 text-emerald-300' : ' ml-1 text-amber-300'}>
                        ({tatDelta > 0 ? `+${tatDelta}` : tatDelta})
                      </span>
                    )}
                  </dd>
                  <dt className="text-slate-500">Mean CV</dt>
                  <dd className="text-right text-slate-200">
                    {baseline.meanCvCmS} → {metrics.meanCvCmS}
                    {cvDelta !== null && cvDelta !== 0 && (
                      <span className={cvDelta > 0 ? ' ml-1 text-emerald-300' : ' ml-1 text-amber-300'}>
                        ({cvDelta > 0 ? `+${cvDelta}` : cvDelta})
                      </span>
                    )}
                  </dd>
                  <dt className="text-slate-500">ERP disp.</dt>
                  <dd className="text-right text-slate-200">
                    {baseline.erpDispersionMs} → {metrics.erpDispersionMs} ms
                    {erpDelta !== null && erpDelta !== 0 && (
                      <span className={erpDelta < 0 ? ' ml-1 text-emerald-300' : ' ml-1 text-amber-300'}>
                        ({erpDelta > 0 ? `+${erpDelta}` : erpDelta})
                      </span>
                    )}
                  </dd>
                  <dt className="text-slate-500">Isthmus idx</dt>
                  <dd className="text-right text-slate-200">
                    {baseline.isthmusRiskIndex} → {metrics.isthmusRiskIndex}
                    {riskDelta !== null && riskDelta !== 0 && (
                      <span className={riskDelta < 0 ? ' ml-1 text-emerald-300' : ' ml-1 text-rose-300'}>
                        ({riskDelta > 0 ? `+${riskDelta}` : riskDelta})
                      </span>
                    )}
                  </dd>
                </dl>
              </div>
            )}

            {statusMessage && (
              <p role="status" className="mt-2.5 text-[11px] leading-relaxed text-teal-200/90">
                {statusMessage}
              </p>
            )}
          </section>
        </aside>
      </div>

      {/* Collapsible Transparency / Assumptions & Plug-and-Play Developer Drawer */}
      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="EP methodology and developer tools">
            <button
              type="button"
              role="tab"
              aria-selected={drawerTab === 'METHODS'}
              onClick={() => setDrawerTab(drawerTab === 'METHODS' ? null : 'METHODS')}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${drawerTab === 'METHODS' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Assumptions &amp; uncertainty
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={drawerTab === 'RESEARCH'}
              onClick={() => setDrawerTab(drawerTab === 'RESEARCH' ? null : 'RESEARCH')}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${drawerTab === 'RESEARCH' ? 'bg-teal-500/20 text-teal-100 ring-1 ring-teal-400/40' : 'text-slate-400 hover:text-white'}`}
            >
              Research &amp; sensitivity
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={drawerTab === 'PLUG_AND_PLAY'}
              onClick={() => setDrawerTab(drawerTab === 'PLUG_AND_PLAY' ? null : 'PLUG_AND_PLAY')}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition ${drawerTab === 'PLUG_AND_PLAY' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'}`}
            >
              Plug-and-play &amp; custom JSON
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleExportCsv} className="flex min-h-8 items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 text-[11px] font-medium text-slate-300 hover:text-white">
              <Download className="h-3 w-3" />
              CSV summary
            </button>
            <button type="button" onClick={() => setResetToken((t) => t + 1)} className="flex min-h-8 items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 text-[11px] font-medium text-slate-300 hover:text-white">
              Reset camera
            </button>
          </div>
        </div>

        {drawerTab === 'METHODS' && (
          <div className="grid gap-4 p-4 md:grid-cols-2">
            <div className="space-y-2 text-xs text-slate-300">
              <h4 className="font-semibold text-white">Model equations &amp; reproducibility</h4>
              <p className="rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-teal-200">
                cv_edge = 2·cv_i·cv_j / (cv_i + cv_j){'\n'}
                delay_ms = (d_cm / cv_edge) × 1000{'\n'}
                W = (1 / 2π) · Σ wrap(θ_(k+1) − θ_k)  [rotor if |W| ≥ 0.85]
              </p>
              <p className="leading-relaxed text-slate-400">{report.uncertaintyNote}</p>
            </div>
            <div className="space-y-2 text-xs text-slate-300">
              <h4 className="flex items-center gap-1.5 font-semibold text-amber-200">
                <ShieldAlert className="h-4 w-4 text-amber-300" />
                Scope &amp; limitations
              </h4>
              <ul className="list-disc space-y-1 pl-4 text-slate-400">
                {activeSubstrate.limitations.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {drawerTab === 'RESEARCH' && (
          <div className="grid gap-4 p-4 lg:grid-cols-2">
            <div className="space-y-3 text-xs text-slate-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-semibold text-white">Monte Carlo sensitivity &amp; uncertainty bands</h4>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Deterministic seeded sweep (`seed=20260417`, 32 trials) across border-zone CV (±25%), ERP (±20 ms), anisotropy, contour jitter (±12%), and fiber pitch.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRunSensitivitySuite}
                  className="min-h-8 rounded-lg bg-teal-500 px-3 text-xs font-semibold text-slate-950 hover:bg-teal-400"
                >
                  {uqResult ? 'Re-run sweep' : 'Run sensitivity sweep'}
                </button>
              </div>

              {uqResult ? (
                <>
                  <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                      <dt className="text-[10px] text-slate-400">TAT median (IQR)</dt>
                      <dd className="mt-0.5 text-sky-200">{uqResult.totalActivationTimeMs.median} ms ({uqResult.totalActivationTimeMs.p25}–{uqResult.totalActivationTimeMs.p75})</dd>
                      <dd className="text-[10px] text-slate-500">90% band: {uqResult.totalActivationTimeMs.p5}–{uqResult.totalActivationTimeMs.p95}</dd>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                      <dt className="text-[10px] text-slate-400">Slow-zone cells (IQR)</dt>
                      <dd className="mt-0.5 text-amber-200">{uqResult.slowZoneCount.median} ({uqResult.slowZoneCount.p25}–{uqResult.slowZoneCount.p75})</dd>
                      <dd className="text-[10px] text-slate-500">90% band: {uqResult.slowZoneCount.p5}–{uqResult.slowZoneCount.p95}</dd>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                      <dt className="text-[10px] text-slate-400">ERP dispersion (IQR)</dt>
                      <dd className="mt-0.5 text-teal-200">{uqResult.erpDispersionMs.median} ms ({uqResult.erpDispersionMs.p25}–{uqResult.erpDispersionMs.p75})</dd>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
                      <dt className="text-[10px] text-slate-400">Isthmus proxy (IQR)</dt>
                      <dd className="mt-0.5 text-rose-200">{uqResult.isthmusRiskIndex.median} ({uqResult.isthmusRiskIndex.p25}–{uqResult.isthmusRiskIndex.p75})</dd>
                    </div>
                  </dl>
                  <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Ranked TAT sensitivity drivers (Spearman ρ)</p>
                    <ul className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
                      {uqResult.sensitivityDrivers.map((d) => (
                        <li key={d.parameter} className="flex items-center justify-between gap-2">
                          <span className="text-slate-300">{d.label}</span>
                          <span className={Math.abs(d.spearmanRhoTat) >= 0.4 ? 'text-teal-300' : 'text-slate-400'}>
                            ρ = {d.spearmanRhoTat > 0 ? `+${d.spearmanRhoTat}` : d.spearmanRhoTat}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-700 bg-slate-950/60 p-4 text-[11px] text-slate-400">
                  Run the sweep to inspect uncertainty intervals and discover which parameter dominates Total Activation Time variability on this substrate.
                </p>
              )}
            </div>

            <div className="space-y-3 text-xs text-slate-300">
              <div>
                <h4 className="font-semibold text-white">Paired insulating-core hypothesis test (CRN)</h4>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Compares the active substrate against a footprint-matched control where non-conductive <span className="font-mono text-slate-200">SCAR_CORE</span> regions are replaced by slow-conducting <span className="font-mono text-slate-200">BORDER_ZONE</span> tissue under identical random draws.
                </p>
              </div>
              {pairedResult ? (
                <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <p className="text-[11px] leading-relaxed text-teal-100">{pairedResult.interpretation}</p>
                  <dl className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div>
                      <dt className="text-[10px] text-slate-400">ΔTAT median</dt>
                      <dd className="text-sky-200">
                        {pairedResult.deltaTatMs.distribution.median > 0 ? '+' : ''}
                        {pairedResult.deltaTatMs.distribution.median} ms
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-slate-400">ΔSlow zones</dt>
                      <dd className="text-amber-200">
                        {pairedResult.deltaSlowZones.distribution.median > 0 ? '+' : ''}
                        {pairedResult.deltaSlowZones.distribution.median}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[10px] text-slate-400">Paired d</dt>
                      <dd className="text-teal-200">{pairedResult.pairedCohenDTat}</dd>
                    </div>
                  </dl>
                  <p className="text-[10px] text-slate-500">
                    Cohort CLI command: <span className="font-mono text-slate-300">npm run benchmark:ep-emidec</span> (runs all 100 EMIDEC 1.0.1 masks).
                  </p>
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-slate-700 bg-slate-950/60 p-4 text-[11px] text-slate-400">
                  Not executed yet. Click &ldquo;Run sensitivity sweep&rdquo; to evaluate whether non-conductive anchors alter activation beyond total damaged area.
                </p>
              )}
              <p className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-950/20 p-2.5 text-[11px] text-amber-100/90">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>Simulation-only sensitivity output. External <span className="font-mono">openCARP</span>/<span className="font-mono">Chaste</span> and <span className="font-mono">PTB-XL</span> runs remain pending in <span className="font-mono">docs/validation/opencarp-benchmark/</span>.</span>
              </p>

              {sobolResult && (
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Sobol / LHS variance decomposition ({sobolResult.totalModelEvaluations} evals)
                  </p>
                  <ul className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
                    {sobolResult.indices.map((idx) => (
                      <li key={idx.parameter} className="flex items-center justify-between gap-2">
                        <span className="text-slate-300">{idx.label}</span>
                        <span className="text-teal-300">Sᵢ={idx.firstOrderSi} · Sₜᵢ={idx.totalOrderSTi}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {pdeReport && (
                <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Mitchell–Schaeffer PDE mesh convergence
                    </p>
                    <span className="font-mono text-[10px] text-emerald-300">
                      {pdeReport.converged ? 'CONVERGED' : 'CHECK'} · ΔCV {pdeReport.fineToMediumCvDiffPct}%
                    </span>
                  </div>
                  <ul className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums text-slate-300">
                    {pdeReport.points.map((pt) => (
                      <li key={pt.dxMm} className="flex items-center justify-between gap-2">
                        <span>dx={pt.dxMm.toFixed(1)} mm</span>
                        <span>CV {pt.conductionVelocityCmS} cm/s · APD90 {pt.apd90Ms} ms</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {drawerTab === 'PLUG_AND_PLAY' && (
          <div className="grid gap-4 p-4 lg:grid-cols-2">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Upload className="h-3.5 w-3.5 text-teal-300" />
                  Import custom JSON substrate (`bdcmr-ep-substrate/v1`)
                </h4>
                <button
                  type="button"
                  onClick={handleApplyCustomJson}
                  className="rounded-md bg-teal-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-teal-400"
                >
                  Load substrate
                </button>
              </div>
              <textarea
                value={jsonDraft}
                onChange={(e) => setJsonDraft(e.target.value)}
                rows={10}
                spellCheck={false}
                aria-label="Custom EP substrate JSON"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-[11px] text-slate-200 focus:border-teal-400 focus:outline-none"
              />
              {jsonError && <p role="alert" className="text-xs text-rose-300">{jsonError}</p>}
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <Code2 className="h-3.5 w-3.5 text-sky-300" />
                  Embed in any React or Node.js project
                </h4>
                <button
                  type="button"
                  onClick={handleCopySnippet}
                  className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-teal-400/50"
                >
                  {copiedSnippet ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
                  {copiedSnippet ? 'Copied' : 'Copy snippet'}
                </button>
              </div>
              <pre className="flex-1 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-sky-200">
                <code>{EMBED_SNIPPET}</code>
              </pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
