import {
  assertSameNiftiGrid,
  readNiftiFile,
  summarizeEmidecMask,
  type NiftiVolume,
} from './niftiVolume';
import { projectEmidecMaskToAha17, type AhaSegmentProjection } from './ahaSegmentProjection';
import {
  isEmidecCaseFiles,
  type EmidecCaseCatalogEntry,
  type EmidecCaseFiles,
  type EmidecCaseMetadata,
} from './emidecCaseMetadata';

export interface LoadedEmidecCase {
  readonly id: string;
  readonly image: NiftiVolume;
  readonly mask: NiftiVolume;
  readonly labelCounts: Readonly<Record<number, number>>;
  readonly ahaProjection: AhaSegmentProjection | null;
  readonly ahaProjectionError: string;
  readonly metadata: EmidecCaseMetadata | null;
}

export interface EmidecCaseLoaderOptions {
  readonly isLocalDatasetBuild: boolean;
  readonly fetchImpl?: typeof fetch;
}

const getCaseDetails = async (
  datasetCase: EmidecCaseCatalogEntry,
  options: EmidecCaseLoaderOptions,
): Promise<EmidecCaseFiles> => {
  const fetchImpl = options.fetchImpl ?? fetch;
  if (!options.isLocalDatasetBuild) {
    return {
      metadata: datasetCase.metadata ?? null,
      imageName: datasetCase.imageName ?? null,
      maskName: datasetCase.maskName ?? null,
    };
  }

  const response = await fetchImpl(`/__local/emidec/cases/${datasetCase.caseId}`);
  if (!response.ok) {
    throw new Error(`Could not read Case ${datasetCase.caseId} details (HTTP ${response.status}).`);
  }
  const details: unknown = await response.json();
  if (!isEmidecCaseFiles(details)) {
    throw new Error(`The repository returned invalid details for Case ${datasetCase.caseId}.`);
  }
  return details;
};

export const loadEmidecCase = async (
  datasetCase: EmidecCaseCatalogEntry,
  options: EmidecCaseLoaderOptions,
): Promise<LoadedEmidecCase> => {
  if (!datasetCase.hasImage || !datasetCase.hasMask) {
    throw new Error('This case does not have a matched MRI volume and label mask in the repository.');
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const details = await getCaseDetails(datasetCase, options);
  if (!details.imageName || !details.maskName) {
    throw new Error(`The repository does not have a complete MRI/mask pair for Case ${datasetCase.caseId}.`);
  }

  const imageUrl = options.isLocalDatasetBuild
    ? `/__local/emidec/cases/${datasetCase.caseId}/image`
    : datasetCase.imageUrl ?? '';
  const maskUrl = options.isLocalDatasetBuild
    ? `/__local/emidec/cases/${datasetCase.caseId}/mask`
    : datasetCase.maskUrl ?? '';
  const [imageResponse, maskResponse] = await Promise.all([fetchImpl(imageUrl), fetchImpl(maskUrl)]);
  if (!imageResponse.ok || !maskResponse.ok) {
    throw new Error(`Could not read the MRI and mask for Case ${datasetCase.caseId}.`);
  }

  const [imageBuffer, maskBuffer] = await Promise.all([
    imageResponse.arrayBuffer(),
    maskResponse.arrayBuffer(),
  ]);
  const [image, mask] = await Promise.all([
    readNiftiFile(new File([imageBuffer], details.imageName)),
    readNiftiFile(new File([maskBuffer], details.maskName)),
  ]);
  assertSameNiftiGrid(image, mask);

  let ahaProjection: AhaSegmentProjection | null = null;
  let ahaProjectionError = '';
  try {
    ahaProjection = projectEmidecMaskToAha17(mask);
  } catch (projectionError) {
    ahaProjectionError = projectionError instanceof Error
      ? projectionError.message
      : 'The schematic projection could not be calculated.';
  }

  return {
    id: datasetCase.caseId,
    image,
    mask,
    labelCounts: summarizeEmidecMask(mask),
    ahaProjection,
    ahaProjectionError,
    metadata: details.metadata,
  };
};

// Keep a small browser-session cache so moving among views does not download and
// decode the same source volume repeatedly. Failed loads are never retained.
const recentLoads = new Map<string, Promise<LoadedEmidecCase>>();
export const loadEmidecCaseCached = (
  datasetCase: EmidecCaseCatalogEntry,
  options: EmidecCaseLoaderOptions,
): Promise<LoadedEmidecCase> => {
  if (options.fetchImpl) return loadEmidecCase(datasetCase, options);
  const key = `${options.isLocalDatasetBuild ? 'local' : 'hosted'}:${datasetCase.caseId}`;
  const existing = recentLoads.get(key);
  if (existing) {
    recentLoads.delete(key);
    recentLoads.set(key, existing);
    return existing;
  }
  const pending = loadEmidecCase(datasetCase, options).catch((error: unknown) => {
    recentLoads.delete(key);
    throw error;
  });
  recentLoads.set(key, pending);
  if (recentLoads.size > 3) recentLoads.delete(recentLoads.keys().next().value!);
  return pending;
};
