export interface SyntheticObservation {
  id: string;
  group: string;
  value: number;
}

export interface SyntheticFixture {
  artifactId: string;
  observations: readonly SyntheticObservation[];
}

export interface SyntheticSummaryReport {
  artifactId: string;
  reportVersion: 1;
  dataStatus: 'SYNTHETIC';
  input: {
    file: 'fixture.json';
    sha256: string;
  };
  method: string;
  observationCount: number;
  groups: readonly {
    label: string;
    observationCount: number;
    mean: number;
  }[];
  secondMinusFirstMean: number;
  limitations: readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const parseSyntheticFixture = (input: string): SyntheticFixture => {
  const parsed: unknown = JSON.parse(input);
  if (!isRecord(parsed) || typeof parsed.artifactId !== 'string'
    || parsed.artifactId.trim() === '' || parsed.syntheticOnly !== true
    || !Array.isArray(parsed.observations)) {
    throw new Error('Fixture must declare an artifact ID, syntheticOnly=true, and observations.');
  }

  const observations = parsed.observations.map((observation, index): SyntheticObservation => {
    if (!isRecord(observation) || typeof observation.id !== 'string' || observation.id.trim() === ''
      || typeof observation.group !== 'string' || observation.group.trim() === ''
      || typeof observation.value !== 'number' || !Number.isFinite(observation.value)) {
      throw new Error(`Fixture observation ${index} must have a stable ID, group label, and finite numeric value.`);
    }
    return { id: observation.id, group: observation.group, value: observation.value };
  });

  if (observations.length === 0 || new Set(observations.map(({ id }) => id)).size !== observations.length) {
    throw new Error('Fixture must contain observations with unique IDs.');
  }
  if (new Set(observations.map(({ group }) => group)).size !== 2) {
    throw new Error('Fixture must contain exactly two non-empty groups.');
  }

  return { artifactId: parsed.artifactId, observations };
};

export const summarizeSyntheticFixture = (
  input: string,
  sha256: string,
): SyntheticSummaryReport => {
  if (!/^[a-f0-9]{64}$/.test(sha256)) {
    throw new Error('Input hash must be a lowercase SHA-256 hexadecimal digest.');
  }
  const fixture = parseSyntheticFixture(input);
  const groups = Array.from(new Set(fixture.observations.map(({ group }) => group))).sort();
  const summaries = groups.map((group) => {
    const values = fixture.observations.filter((observation) => observation.group === group)
      .map(({ value }) => value);
    const mean = values.reduce((total, value) => total + value, 0) / values.length;
    return { label: group, observationCount: values.length, mean: Number(mean.toFixed(3)) };
  });

  return {
    artifactId: fixture.artifactId,
    reportVersion: 1,
    dataStatus: 'SYNTHETIC',
    input: {
      file: 'fixture.json',
      sha256,
    },
    method: 'Arithmetic mean per group; labels sorted ascending; second mean minus first mean.',
    observationCount: fixture.observations.length,
    groups: summaries,
    secondMinusFirstMean: Number((summaries[1].mean - summaries[0].mean).toFixed(3)),
    limitations: [
      'All values are fabricated generic examples; no patient, MI, physiological, or clinical data are represented.',
      'Descriptive arithmetic only; no inferential or clinical conclusion is supported.',
      'Group order is lexical and has no scientific meaning.',
    ],
  };
};
