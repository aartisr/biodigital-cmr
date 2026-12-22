import type { PatientProfile } from '../../types/bdcmr';
import type { EpProbeConfig, EpSubstrateConfig, EpSubstrateRegionInput } from './epTypes';

export const DEFAULT_EP_GRID = {
  cols: 40,
  rows: 26,
} as const;

export const DEFAULT_EP_PROBES: readonly EpProbeConfig[] = [
  {
    id: 'lead_ii',
    label: 'Surface Lead II (modeled dipole)',
    shortLabel: 'Lead II',
    role: 'ECG',
    color: '#38bdf8',
    position: { u: 0.25, v: 0.5 },
  },
  {
    id: 'egm_healthy',
    label: 'Basal Healthy Myocardium',
    shortLabel: 'Base-H',
    role: 'HEALTHY',
    color: '#34d399',
    position: { u: 0.14, v: 0.22 },
  },
  {
    id: 'egm_border',
    label: 'Border-Zone Isthmus Probe',
    shortLabel: 'BZ-Isth',
    role: 'BORDER_ZONE',
    color: '#fbbf24',
    position: { u: 0.52, v: 0.54 },
  },
  {
    id: 'egm_scar',
    label: 'Dense Scar Core Probe',
    shortLabel: 'Scar',
    role: 'SCAR_CORE',
    color: '#fb7185',
    position: { u: 0.44, v: 0.62 },
  },
  {
    id: 'egm_distal',
    label: 'Apical Distal Probe',
    shortLabel: 'Apex-D',
    role: 'DISTAL',
    color: '#2dd4bf',
    position: { u: 0.72, v: 0.80 },
  },
];

const COMMON_LIMITATIONS = [
  '2D-manifold cellular excitable model projected onto a procedural left-ventricular shell, not a patient-specific 3D bi-domain finite-element solve.',
  'Conduction velocities, refractory periods, and voltages are illustrative synthetic defaults—not derived from invasive electroanatomical mapping.',
  'Research and educational simulation only. Do not use for arrhythmia diagnosis, ablation planning, or clinical decision making.',
] as const;

export const EP_SUBSTRATE_PRESETS: readonly EpSubstrateConfig[] = [
  {
    schemaVersion: 'bdcmr-ep-substrate/v1',
    id: 'border-zone-vt',
    title: 'Border-Zone Re-entry Channel',
    description: 'Two dense scar barriers flank a narrow slow-conducting border-zone isthmus, illustrating the classic post-MI substrate for figure-of-eight ventricular re-entry.',
    provenance: 'AUTHORED_PRESET',
    sourceId: 'bdcmr-ep-preset-border-zone-vt-v1',
    cols: DEFAULT_EP_GRID.cols,
    rows: DEFAULT_EP_GRID.rows,
    baselineCvCmS: 68,
    baselineErpMs: 225,
    baselineApd90Ms: 265,
    defaultPacingSite: { u: 0.16, v: 0.24 },
    s1CycleLengthMs: 650,
    s2CouplingMs: 270,
    regions: [
      {
        label: 'Upper scar island',
        tissueType: 'SCAR_CORE',
        center: { u: 0.44, v: 0.40 },
        radiusU: 0.085,
        radiusV: 0.105,
        voltageMv: 0.22,
      },
      {
        label: 'Lower scar island',
        tissueType: 'SCAR_CORE',
        center: { u: 0.48, v: 0.70 },
        radiusU: 0.095,
        radiusV: 0.105,
        voltageMv: 0.20,
      },
      {
        label: 'Central border-zone isthmus',
        tissueType: 'BORDER_ZONE',
        center: { u: 0.49, v: 0.55 },
        radiusU: 0.14,
        radiusV: 0.16,
        conductionVelocityCmS: 17,
        voltageMv: 0.85,
        refractoryPeriodMs: 285,
      },
      {
        label: 'Lateral peri-scar rim',
        tissueType: 'BORDER_ZONE',
        center: { u: 0.60, v: 0.54 },
        radiusU: 0.075,
        radiusV: 0.15,
        conductionVelocityCmS: 23,
        voltageMv: 1.05,
        refractoryPeriodMs: 255,
      },
    ],
    notes: [
      'Deliver a premature S2 stimulus near 260–310 ms to probe unidirectional block at the border-zone entrance.',
      'Compare targeted isthmus ablation vs. Bio-Mesh conduction bridging to observe two distinct mechanistic strategies.',
    ],
    limitations: COMMON_LIMITATIONS,
  },
  {
    schemaVersion: 'bdcmr-ep-substrate/v1',
    id: 'normal-sinus',
    title: 'Healthy Uniform Myocardium',
    description: 'Homogeneous healthy tissue baseline with uniform conduction velocity (68 cm/s) and smooth base-to-apex isochronal activation.',
    provenance: 'AUTHORED_PRESET',
    sourceId: 'bdcmr-ep-preset-normal-sinus-v1',
    cols: DEFAULT_EP_GRID.cols,
    rows: DEFAULT_EP_GRID.rows,
    baselineCvCmS: 68,
    baselineErpMs: 225,
    baselineApd90Ms: 265,
    defaultPacingSite: { u: 0.18, v: 0.14 },
    s1CycleLengthMs: 750,
    s2CouplingMs: 320,
    regions: [],
    notes: [
      'Use this baseline to contrast uniform isochronal spacing against crowded, slowed wavefronts in scarred substrates.',
    ],
    limitations: COMMON_LIMITATIONS,
  },
  {
    schemaVersion: 'bdcmr-ep-substrate/v1',
    id: 'inferior-scar-block',
    title: 'Transmural Scar with Line of Block',
    description: 'Broad dense scar with asymmetric border-zone delay forcing wavefront curvature and late activation behind the barrier.',
    provenance: 'AUTHORED_PRESET',
    sourceId: 'bdcmr-ep-preset-inferior-scar-v1',
    cols: DEFAULT_EP_GRID.cols,
    rows: DEFAULT_EP_GRID.rows,
    baselineCvCmS: 66,
    baselineErpMs: 230,
    baselineApd90Ms: 270,
    defaultPacingSite: { u: 0.15, v: 0.25 },
    s1CycleLengthMs: 680,
    s2CouplingMs: 280,
    regions: [
      {
        label: 'Dense inferolateral scar',
        tissueType: 'SCAR_CORE',
        center: { u: 0.56, v: 0.52 },
        radiusU: 0.125,
        radiusV: 0.19,
        voltageMv: 0.18,
      },
      {
        label: 'Peri-scar delayed margin',
        tissueType: 'BORDER_ZONE',
        center: { u: 0.56, v: 0.52 },
        radiusU: 0.18,
        radiusV: 0.27,
        conductionVelocityCmS: 20,
        voltageMv: 0.92,
        refractoryPeriodMs: 295,
      },
    ],
    notes: [
      'Wavefronts must detour around the scar, dramatically elevating Total Activation Time (TAT) and late border-zone potentials.',
    ],
    limitations: COMMON_LIMITATIONS,
  },
  {
    schemaVersion: 'bdcmr-ep-substrate/v1',
    id: 'functional-rotor',
    title: 'Heterogeneous Refractory Dispersion',
    description: 'Mildly slowed, patchy border-zone region with steep refractory dispersion—illustrating how functional re-entry can emerge even without dense scar.',
    provenance: 'AUTHORED_PRESET',
    sourceId: 'bdcmr-ep-preset-functional-rotor-v1',
    cols: DEFAULT_EP_GRID.cols,
    rows: DEFAULT_EP_GRID.rows,
    baselineCvCmS: 62,
    baselineErpMs: 205,
    baselineApd90Ms: 240,
    defaultPacingSite: { u: 0.20, v: 0.30 },
    s1CycleLengthMs: 560,
    s2CouplingMs: 245,
    regions: [
      {
        label: 'Short-ERP patch',
        tissueType: 'BORDER_ZONE',
        center: { u: 0.42, v: 0.46 },
        radiusU: 0.11,
        radiusV: 0.14,
        conductionVelocityCmS: 24,
        voltageMv: 1.15,
        refractoryPeriodMs: 175,
      },
      {
        label: 'Long-ERP barrier patch',
        tissueType: 'BORDER_ZONE',
        center: { u: 0.58, v: 0.52 },
        radiusU: 0.11,
        radiusV: 0.16,
        conductionVelocityCmS: 19,
        voltageMv: 0.98,
        refractoryPeriodMs: 305,
      },
    ],
    notes: [
      'Notice high ERP dispersion even when scar core fraction is 0%—demonstrating why scar area alone under-predicts rhythm risk.',
    ],
    limitations: COMMON_LIMITATIONS,
  },
];

/**
 * Generic adapter: translates any BD-CMR PatientProfile (with infarctLocation,
 * scar area, tissue stiffness, and recovery progress) into an executable EP
 * substrate configuration.
 */
export function buildSubstrateFromPatientProfile(patient: PatientProfile): EpSubstrateConfig {
  const scarFraction = Math.max(0.04, Math.min(0.45, patient.currentScarAreaCm2 / 85));
  const severity = Math.max(0.15, Math.min(1, patient.tissueStiffnessKPa / 38));
  const borderCv = Math.round(Math.max(14, 34 - severity * 18));
  const borderErp = Math.round(235 + severity * 75);
  const loc = patient.infarctLocation.toLowerCase();

  let center: { u: number; v: number } = { u: 0.48, v: 0.58 };
  let pacing: { u: number; v: number } = { u: 0.14, v: 0.22 };
  if (loc.includes('antero') || loc.includes('apical')) {
    center = { u: 0.34, v: 0.64 };
    pacing = { u: 0.72, v: 0.20 };
  } else if (loc.includes('infero') || loc.includes('lateral')) {
    center = { u: 0.62, v: 0.56 };
    pacing = { u: 0.18, v: 0.22 };
  } else if (loc.includes('posterior')) {
    center = { u: 0.78, v: 0.52 };
    pacing = { u: 0.28, v: 0.20 };
  }

  const coreR = Math.max(0.055, Math.min(0.125, Math.sqrt(scarFraction) * 0.19));
  const borderR = coreR * 1.65;

  const regions: EpSubstrateRegionInput[] = [
    {
      label: `${patient.infarctLocation} scar core (upper lobe)`,
      tissueType: 'SCAR_CORE',
      center: { u: (center.u - 0.04 + 1) % 1, v: Math.max(0.22, center.v - 0.12) },
      radiusU: coreR * 0.85,
      radiusV: coreR * 0.92,
      voltageMv: Number(Math.max(0.16, 0.36 - severity * 0.18).toFixed(2)),
    },
    {
      label: `${patient.infarctLocation} scar core (lower lobe)`,
      tissueType: 'SCAR_CORE',
      center: { u: (center.u + 0.03) % 1, v: Math.min(0.84, center.v + 0.14) },
      radiusU: coreR * 0.90,
      radiusV: coreR * 0.88,
      voltageMv: Number(Math.max(0.16, 0.34 - severity * 0.16).toFixed(2)),
    },
    {
      label: `${patient.infarctLocation} border-zone isthmus`,
      tissueType: 'BORDER_ZONE',
      center,
      radiusU: borderR,
      radiusV: borderR * 1.25,
      conductionVelocityCmS: borderCv,
      voltageMv: Number(Math.max(0.62, 1.18 - severity * 0.38).toFixed(2)),
      refractoryPeriodMs: borderErp,
    },
  ];

  return {
    schemaVersion: 'bdcmr-ep-substrate/v1',
    id: `patient-${patient.id.toLowerCase()}`,
    title: `${patient.mrnTokenized} · ${patient.infarctLocation}`,
    description: `Synthetic EP substrate projected from BD-CMR cohort profile (${patient.admissionDiagnosis}). Modeled scar area ${patient.currentScarAreaCm2.toFixed(1)} cm², stiffness ${patient.tissueStiffnessKPa.toFixed(1)} kPa, repair conversion ${patient.iCMConversionRate.toFixed(1)}%.`,
    provenance: 'PATIENT_PHENOTYPE',
    sourceId: patient.id,
    cols: DEFAULT_EP_GRID.cols,
    rows: DEFAULT_EP_GRID.rows,
    baselineCvCmS: Math.round(62 + (patient.iCMConversionRate / 100) * 10),
    baselineErpMs: 225,
    baselineApd90Ms: 265,
    defaultPacingSite: pacing,
    s1CycleLengthMs: 650,
    s2CouplingMs: 270,
    regions,
    notes: [
      `Derived transparently from ${patient.mrnTokenized} cohort parameters—toggle Bio-Mesh Bridging to compare repaired vs. native border-zone conduction.`,
      'No invasive electroanatomical data is attached; this demonstrates a mechanistic link from scar phenotype to re-entry vulnerability.',
    ],
    limitations: COMMON_LIMITATIONS,
  };
}

/**
 * Validates any externally imported JSON substrate config so third-party
 * researchers can plug in custom scar/border-zone geometry safely.
 */
export function parseCustomEpSubstrateJson(rawJson: string): { ok: true; config: EpSubstrateConfig } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    return { ok: false, error: `Invalid JSON: ${err instanceof Error ? err.message : 'parse error'}` };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Root payload must be a JSON object.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (typeof obj.title !== 'string' || obj.title.trim().length === 0) {
    return { ok: false, error: 'Missing required string field: "title".' };
  }
  if (!Array.isArray(obj.regions)) {
    return { ok: false, error: 'Missing required array field: "regions".' };
  }
  const cols = typeof obj.cols === 'number' && obj.cols >= 16 && obj.cols <= 64 ? Math.round(obj.cols) : DEFAULT_EP_GRID.cols;
  const rows = typeof obj.rows === 'number' && obj.rows >= 12 && obj.rows <= 48 ? Math.round(obj.rows) : DEFAULT_EP_GRID.rows;
  const regions: EpSubstrateRegionInput[] = [];
  for (let i = 0; i < obj.regions.length; i += 1) {
    const r = obj.regions[i] as Record<string, unknown> | null;
    if (!r || typeof r !== 'object') return { ok: false, error: `Region #${i + 1} must be an object.` };
    const t = r.tissueType;
    if (t !== 'BORDER_ZONE' && t !== 'SCAR_CORE' && t !== 'ABLATED') {
      return { ok: false, error: `Region #${i + 1} has invalid tissueType (expected BORDER_ZONE, SCAR_CORE, or ABLATED).` };
    }
    const c = r.center as Record<string, unknown> | undefined;
    if (!c || typeof c.u !== 'number' || typeof c.v !== 'number') {
      return { ok: false, error: `Region #${i + 1} requires numeric center { u, v }.` };
    }
    regions.push({
      label: typeof r.label === 'string' && r.label.trim() ? r.label.trim() : `Custom region ${i + 1}`,
      tissueType: t,
      center: { u: Math.max(0, Math.min(1, c.u)), v: Math.max(0, Math.min(1, c.v)) },
      radiusU: typeof r.radiusU === 'number' ? Math.max(0.02, Math.min(0.4, r.radiusU)) : 0.08,
      radiusV: typeof r.radiusV === 'number' ? Math.max(0.02, Math.min(0.4, r.radiusV)) : 0.1,
      conductionVelocityCmS: typeof r.conductionVelocityCmS === 'number' ? Math.max(5, Math.min(120, r.conductionVelocityCmS)) : undefined,
      voltageMv: typeof r.voltageMv === 'number' ? Math.max(0.05, Math.min(5, r.voltageMv)) : undefined,
      refractoryPeriodMs: typeof r.refractoryPeriodMs === 'number' ? Math.max(120, Math.min(450, r.refractoryPeriodMs)) : undefined,
    });
  }
  const paceRaw = obj.defaultPacingSite as Record<string, unknown> | undefined;
  return {
    ok: true,
    config: {
      schemaVersion: 'bdcmr-ep-substrate/v1',
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `custom-${Date.now()}`,
      title: obj.title.trim(),
      description: typeof obj.description === 'string' ? obj.description : 'Custom user-supplied EP substrate configuration.',
      provenance: 'CUSTOM_JSON',
      sourceId: typeof obj.sourceId === 'string' ? obj.sourceId : 'user-import',
      cols,
      rows,
      baselineCvCmS: typeof obj.baselineCvCmS === 'number' ? Math.max(25, Math.min(120, obj.baselineCvCmS)) : 66,
      baselineErpMs: typeof obj.baselineErpMs === 'number' ? Math.max(140, Math.min(380, obj.baselineErpMs)) : 225,
      baselineApd90Ms: typeof obj.baselineApd90Ms === 'number' ? Math.max(150, Math.min(420, obj.baselineApd90Ms)) : 265,
      defaultPacingSite: paceRaw && typeof paceRaw.u === 'number' && typeof paceRaw.v === 'number'
        ? { u: Math.max(0, Math.min(1, paceRaw.u)), v: Math.max(0, Math.min(1, paceRaw.v)) }
        : { u: 0.16, v: 0.24 },
      s1CycleLengthMs: typeof obj.s1CycleLengthMs === 'number' ? Math.max(300, Math.min(1200, obj.s1CycleLengthMs)) : 650,
      s2CouplingMs: typeof obj.s2CouplingMs === 'number' ? Math.max(180, Math.min(550, obj.s2CouplingMs)) : 270,
      regions,
      notes: Array.isArray(obj.notes) ? obj.notes.filter((n): n is string => typeof n === 'string') : ['Loaded from external JSON substrate specification.'],
      limitations: COMMON_LIMITATIONS,
    },
  };
}
