export interface EmidecCaseTextField {
  readonly label: string;
  readonly value: string;
}

export interface EmidecCaseMetadata {
  readonly caseId: string;
  readonly fields: readonly EmidecCaseTextField[];
}

export interface EmidecPatientDetail {
  readonly label: string;
  readonly value: string;
  readonly sourceValue?: string;
  readonly note?: string;
}

export interface EmidecPatientDetailSection {
  readonly title: string;
  readonly fields: readonly EmidecPatientDetail[];
}

export interface EmidecCaseCatalogEntry {
  readonly caseId: string;
  readonly hasMetadata: boolean;
  readonly hasImage: boolean;
  readonly hasMask: boolean;
  readonly metadata?: EmidecCaseMetadata | null;
  readonly imageName?: string | null;
  readonly maskName?: string | null;
  readonly imageUrl?: string | null;
  readonly maskUrl?: string | null;
  /** Precomputed from source files; counts are voxels, not clinical measurements. */
  readonly maskSummary?: {
    readonly myocardiumVoxels: number;
    readonly infarctVoxels: number;
    readonly noReflowVoxels: number;
    readonly imageMaskAligned: boolean;
    readonly issue?: string;
  } | null;
}

export interface EmidecCaseCatalog {
  readonly cases: readonly EmidecCaseCatalogEntry[];
  readonly warnings: readonly string[];
}

export interface EmidecCaseFiles {
  readonly metadata: EmidecCaseMetadata | null;
  readonly imageName: string | null;
  readonly maskName: string | null;
}

const normalizeFieldKey = (value: string): string =>
  value.toLowerCase().replace(/[\uFFFD\uFEFF]/g, '').replace(/[^a-z0-9]/g, '');

export const extractEmidecCaseId = (value: string): string | null => {
  const match = value.toUpperCase().match(/(?:^|[^A-Z0-9])([NP]\d{3})(?![A-Z0-9])/);
  return match?.[1] ?? null;
};

const cleanSourceText = (value: string): string =>
  value.replace(/[\uFFFD\uFEFF]/g, '').trim().replace(/\s+/g, ' ');

export const parseEmidecCaseMetadata = (
  text: string,
  sourceName = '',
): EmidecCaseMetadata | null => {
  const lines = text.split(/\r?\n/);
  const heading = lines.find((line) => line.trim().length > 0) ?? '';
  const caseId = extractEmidecCaseId(heading) ?? extractEmidecCaseId(sourceName);
  if (!caseId) return null;

  const fields = lines.flatMap((line): EmidecCaseTextField[] => {
    const separator = line.indexOf(':');
    if (separator <= 0) return [];
    const label = cleanSourceText(line.slice(0, separator));
    if (!label) return [];
    return [{ label, value: cleanSourceText(line.slice(separator + 1)) }];
  });

  if (
    fields.length === 0
    || fields.length > 30
    || fields.some((field) => field.label.length > 120 || field.value.length > 500)
  ) return null;
  return { caseId, fields };
};

export const isEmidecCaseMetadata = (value: unknown): value is EmidecCaseMetadata => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<EmidecCaseMetadata>;
  if (typeof candidate.caseId !== 'string' || !/^([NP]\d{3})$/.test(candidate.caseId)) return false;
  if (!Array.isArray(candidate.fields) || candidate.fields.length === 0 || candidate.fields.length > 30) return false;
  return candidate.fields.every((field) => {
    if (!field || typeof field !== 'object') return false;
    const entry = field as Partial<EmidecCaseTextField>;
    return typeof entry.label === 'string'
      && entry.label.length > 0
      && entry.label.length <= 120
      && typeof entry.value === 'string'
      && entry.value.length <= 500;
  });
};

export const isEmidecCaseCatalog = (value: unknown): value is EmidecCaseCatalog => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<EmidecCaseCatalog>;
  return Array.isArray(candidate.cases)
    && candidate.cases.every((entry) => Boolean(
      entry
      && typeof entry.caseId === 'string'
      && /^([NP]\d{3})$/.test(entry.caseId)
      && typeof entry.hasMetadata === 'boolean'
      && typeof entry.hasImage === 'boolean'
      && typeof entry.hasMask === 'boolean'
      && (entry.maskSummary == null || (
        typeof entry.maskSummary === 'object'
        && Number.isInteger(entry.maskSummary.myocardiumVoxels)
        && Number.isInteger(entry.maskSummary.infarctVoxels)
        && Number.isInteger(entry.maskSummary.noReflowVoxels)
        && typeof entry.maskSummary.imageMaskAligned === 'boolean'
        && (entry.maskSummary.issue === undefined || typeof entry.maskSummary.issue === 'string')
      ))
    ))
    && Array.isArray(candidate.warnings)
    && candidate.warnings.every((warning) => typeof warning === 'string');
};

export const isEmidecCaseFiles = (value: unknown): value is EmidecCaseFiles => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<EmidecCaseFiles>;
  const isNiftiName = (name: unknown): name is string =>
    typeof name === 'string' && /^[A-Za-z0-9._-]+\.nii(?:\.gz)?$/i.test(name);
  return (candidate.metadata === null || isEmidecCaseMetadata(candidate.metadata))
    && (candidate.imageName === null || isNiftiName(candidate.imageName))
    && (candidate.maskName === null || isNiftiName(candidate.maskName));
};

const fieldGroups = [
  { title: 'About the participant', keys: ['age', 'sex'] },
  {
    title: 'Recorded health factors',
    keys: [
      'tobacco',
      'overweight',
      'arterialhypertension',
      'diabetes',
      'familialhistoryofcoronaryarterydisease',
    ],
  },
  { title: 'Presentation', keys: ['ecgst', 'killipmax'] },
  { title: 'Imaging and biomarkers', keys: ['gapbetweenslices', 'fevg', 'troponin', 'ntprobnp'] },
] as const;

const detailPresentation = (
  field: EmidecCaseTextField,
): { key: string; detail: EmidecPatientDetail } => {
  const key = normalizeFieldKey(field.label);
  const rawValue = field.value || 'Not reported';
  const yesNoValue = rawValue.toUpperCase() === 'Y'
    ? 'Yes'
    : rawValue.toUpperCase() === 'N'
      ? 'No'
      : rawValue;
  const translatedBinaryValue = yesNoValue !== rawValue;

  switch (key) {
    case 'age':
      return {
        key,
        detail: {
          label: 'Age',
          value: /^\d+$/.test(rawValue) ? `${rawValue} years` : rawValue,
        },
      };
    case 'sex':
      return {
        key,
        detail: {
          label: 'Sex',
          value: rawValue.toUpperCase() === 'M'
            ? 'Male'
            : rawValue.toUpperCase() === 'F'
              ? 'Female'
              : rawValue,
          sourceValue: rawValue.toUpperCase() === 'M' || rawValue.toUpperCase() === 'F' ? rawValue : undefined,
        },
      };
    case 'tobacco':
      return {
        key,
        detail: {
          label: 'Tobacco (dataset code)',
          value: rawValue === 'Not reported' ? rawValue : `Code ${rawValue}`,
          sourceValue: rawValue === 'Not reported' ? undefined : rawValue,
          note: 'The case text does not define the code values, so no category is inferred.',
        },
      };
    case 'overweight':
    case 'arterialhypertension':
    case 'diabetes':
    case 'familialhistoryofcoronaryarterydisease':
    case 'ecgst':
      return {
        key,
        detail: {
          label: key === 'overweight'
            ? 'Overweight'
            : key === 'arterialhypertension'
              ? 'Arterial hypertension'
              : key === 'diabetes'
                ? 'Diabetes'
                : key === 'familialhistoryofcoronaryarterydisease'
                  ? 'Family history of coronary artery disease'
                  : 'ECG (ST +)',
          value: yesNoValue,
          sourceValue: translatedBinaryValue ? rawValue : undefined,
        },
      };
    case 'killipmax':
      return { key, detail: { label: 'Maximum Killip class', value: rawValue } };
    case 'gapbetweenslices':
      return { key, detail: { label: 'Gap between slices', value: rawValue } };
    case 'fevg':
      return {
        key,
        detail: {
          label: 'LVEF (FEVG in the source)',
          value: rawValue,
          note: 'The case text does not state a unit.',
        },
      };
    case 'troponin':
    case 'ntprobnp':
      return {
        key,
        detail: {
          label: key === 'troponin' ? 'Troponin' : 'NT-proBNP',
          value: rawValue,
          note: 'The case text does not state a unit.',
        },
      };
    default:
      return { key, detail: { label: field.label, value: rawValue } };
  }
};

export const getEmidecPatientDetailSections = (
  metadata: EmidecCaseMetadata,
): readonly EmidecPatientDetailSection[] => {
  const presented = metadata.fields.map(detailPresentation);
  const groupedKeys = new Set<string>(fieldGroups.flatMap((group) => group.keys));
  const sections = fieldGroups.flatMap((group) => {
    const fields = group.keys.flatMap((key) =>
      presented.filter((entry) => entry.key === key).map((entry) => entry.detail),
    );
    return fields.length > 0 ? [{ title: group.title, fields }] : [];
  });
  const additionalFields = presented
    .filter((entry) => !groupedKeys.has(entry.key))
    .map((entry) => entry.detail);

  return additionalFields.length > 0
    ? [...sections, { title: 'Other source details', fields: additionalFields }]
    : sections;
};
