import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import type { ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';
import {
  parseEmidecCaseMetadata,
  type EmidecCaseCatalog,
  type EmidecCaseMetadata,
} from '../src/services/miResearch/emidecCaseMetadata';
import { assertSameNiftiGrid, readNiftiFile, summarizeEmidecMask } from '../src/services/miResearch/niftiVolume';

const API_PREFIX = '/__local/emidec';
const MAX_CASE_RECORD_BYTES = 64 * 1024;
const MAX_NIFTI_FILE_BYTES = 50 * 1024 * 1024;

export interface ScannedEmidecCase {
  readonly caseId: string;
  readonly metadata: EmidecCaseMetadata | null;
  readonly imagePath: string | null;
  readonly imageName: string | null;
  readonly maskPath: string | null;
  readonly maskName: string | null;
}

export interface ScannedEmidecDataset {
  readonly cases: readonly ScannedEmidecCase[];
  readonly warnings: readonly string[];
}

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'Unknown filesystem error.';

const isMissingPath = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 'ENOENT';

const caseIdFromName = (name: string): string | null =>
  name.match(/^Case[ _]([NP]\d{3})(?:\.txt)?$/i)?.[1]?.toUpperCase() ?? null;

const findNiftiFiles = async (directory: string, caseId: string): Promise<readonly string[]> => {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (isMissingPath(error)) return [];
    throw error;
  }

  const expectedStem = `case_${caseId}`.toLowerCase();
  return entries
    .filter((entry) => entry.isFile() && /\.nii(?:\.gz)?$/i.test(entry.name))
    .filter((entry) => entry.name.replace(/\.nii(?:\.gz)?$/i, '').toLowerCase() === expectedStem)
    .map((entry) => join(directory, entry.name));
};

export const scanEmidecDataset = async (datasetRoot: string): Promise<ScannedEmidecDataset> => {
  const root = resolve(datasetRoot);
  const rootEntries = await readdir(root, { withFileTypes: true });
  const warnings: string[] = [];
  const caseFolders = new Map<string, string>();
  const metadataByCase = new Map<string, EmidecCaseMetadata[]>();
  const textFiles = rootEntries.filter((entry) => entry.isFile() && /^Case [NP]\d{3}\.txt$/i.test(entry.name));

  for (const entry of rootEntries) {
    if (!entry.isDirectory()) continue;
    const caseId = caseIdFromName(entry.name);
    if (caseId) caseFolders.set(caseId, entry.name);
  }

  for (const entry of textFiles) {
    const caseId = caseIdFromName(entry.name);
    if (!caseId) continue;

    try {
      const filePath = join(root, entry.name);
      const fileStats = await stat(filePath);
      if (fileStats.size > MAX_CASE_RECORD_BYTES) {
        warnings.push(`${entry.name} exceeds the 64 KB case-record limit and was skipped.`);
        continue;
      }

      const metadata = parseEmidecCaseMetadata(await readFile(filePath, 'utf8'), entry.name);
      if (!metadata) {
        warnings.push(`${entry.name} did not contain a readable case record.`);
        continue;
      }
      if (metadata.caseId !== caseId) {
        warnings.push(`${entry.name} names Case ${metadata.caseId} in its contents; its conflicting record was skipped.`);
        continue;
      }
      const records = metadataByCase.get(caseId) ?? [];
      records.push(metadata);
      metadataByCase.set(caseId, records);
    } catch (error) {
      warnings.push(`Could not read ${entry.name}: ${getErrorMessage(error)}`);
    }
  }

  if (textFiles.length === 0) warnings.push('No Case *.txt records were found in the repository dataset directory.');

  const caseIds = new Set([...caseFolders.keys(), ...metadataByCase.keys()]);
  const cases: ScannedEmidecCase[] = [];
  for (const caseId of [...caseIds].sort((first, second) => first.localeCompare(second, undefined, { numeric: true }))) {
    const folderName = caseFolders.get(caseId);
    const caseFolder = folderName ? join(root, folderName) : '';
    const [imageFiles, maskFiles] = caseFolder
      ? await Promise.all([
        findNiftiFiles(join(caseFolder, 'Images'), caseId),
        findNiftiFiles(join(caseFolder, 'Contours'), caseId),
      ])
      : [[], []];
    const metadataRecords = metadataByCase.get(caseId) ?? [];
    const metadata = metadataRecords.length === 1 ? metadataRecords[0] : null;

    if (metadataRecords.length > 1) {
      warnings.push(`Duplicate text records were found for Case ${caseId}; its patient details are withheld.`);
    }
    if (imageFiles.length > 1 || maskFiles.length > 1) {
      warnings.push(`Case ${caseId} has duplicate matching MRI or mask files; its volumes are withheld.`);
    }
    if (imageFiles.length === 0 || maskFiles.length === 0) {
      warnings.push(`Case ${caseId} is missing a matching MRI or mask file.`);
    }
    if (!metadata) {
      warnings.push(`Case ${caseId} has no unique readable text record.`);
    }

    const imagePath = imageFiles.length === 1 && maskFiles.length === 1 ? imageFiles[0] : null;
    const maskPath = imageFiles.length === 1 && maskFiles.length === 1 ? maskFiles[0] : null;
    cases.push({
      caseId,
      metadata,
      imagePath,
      imageName: imagePath ? basename(imagePath) : null,
      maskPath,
      maskName: maskPath ? basename(maskPath) : null,
    });
  }

  return { cases, warnings };
};

const sendJson = (response: ServerResponse, statusCode: number, body: unknown): void => {
  response.statusCode = statusCode;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.end(JSON.stringify(body));
};

const isLoopbackAddress = (address: string | undefined): boolean =>
  address === '127.0.0.1'
  || address === '::1'
  || address?.startsWith('::ffff:127.') === true;

const mapFourAtATime = async <T, U>(items: readonly T[], map: (item: T) => Promise<U>): Promise<U[]> => {
  const results = new Array<U>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await map(items[index]);
    }
  }));
  return results;
};

export const buildEmidecCaseCatalog = async (dataset: ScannedEmidecDataset): Promise<EmidecCaseCatalog> => ({
  cases: await mapFourAtATime(dataset.cases, async (entry) => ({
    caseId: entry.caseId,
    hasMetadata: entry.metadata !== null,
    hasImage: entry.imagePath !== null,
    hasMask: entry.maskPath !== null,
    metadata: entry.metadata,
    imageName: entry.imageName,
    maskName: entry.maskName,
    imageUrl: entry.imageName ? `/emidec/cases/${entry.caseId}/image/${entry.imageName}` : null,
    maskUrl: entry.maskName ? `/emidec/cases/${entry.caseId}/mask/${entry.maskName}` : null,
    maskSummary: await (async () => {
      if (!entry.imagePath || !entry.maskPath || !entry.imageName || !entry.maskName) return null;
      try {
        const [imageBytes, maskBytes] = await Promise.all([readFile(entry.imagePath), readFile(entry.maskPath)]);
        const [image, mask] = await Promise.all([
          readNiftiFile(new File([imageBytes], entry.imageName)),
          readNiftiFile(new File([maskBytes], entry.maskName)),
        ]);
        const counts = summarizeEmidecMask(mask);
        let issue: string | undefined;
        try { assertSameNiftiGrid(image, mask); } catch (error) { issue = getErrorMessage(error); }
        return {
          myocardiumVoxels: (counts[2] ?? 0) + (counts[3] ?? 0) + (counts[4] ?? 0),
          infarctVoxels: counts[3] ?? 0,
          noReflowVoxels: counts[4] ?? 0,
          imageMaskAligned: !issue,
          ...(issue ? { issue } : {}),
        };
      } catch (error) {
        return { myocardiumVoxels: 0, infarctVoxels: 0, noReflowVoxels: 0, imageMaskAligned: false, issue: getErrorMessage(error) };
      }
    })(),
  })),
  warnings: dataset.warnings,
});

const hostedCatalog = async (datasetRoot: string): Promise<EmidecCaseCatalog> => {
  try {
    return buildEmidecCaseCatalog(await scanEmidecDataset(datasetRoot));
  } catch (error) {
    return {
      cases: [],
      warnings: [`The hosted EMIDEC catalog could not be generated: ${getErrorMessage(error)}`],
    };
  }
};

const createMiddleware = (datasetRoot: string): Connect.NextHandleFunction => {
  let catalogPromise: Promise<EmidecCaseCatalog> | null = null;
  const getCatalog = () => catalogPromise ??= hostedCatalog(datasetRoot);
  return (request, response, next) => {
  const requestUrl = new URL(request.url ?? '/', 'http://localhost');
  if (!requestUrl.pathname.startsWith(API_PREFIX)) {
    next();
    return;
  }

  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'Only GET requests are supported.' });
    return;
  }
  if (!isLoopbackAddress(request.socket.remoteAddress)) {
    sendJson(response, 403, { error: 'The local EMIDEC dataset is available only to this device.' });
    return;
  }
  const origin = request.headers.origin;
  const originHost = origin && URL.canParse(origin) ? new URL(origin).host.toLowerCase() : null;
  if (origin && originHost !== request.headers.host?.toLowerCase()) {
    sendJson(response, 403, { error: 'Cross-origin access to local EMIDEC files is not allowed.' });
    return;
  }

  void (async () => {
    if (requestUrl.pathname === `${API_PREFIX}/cases`) {
      sendJson(response, 200, await getCatalog());
      return;
    }

    const route = requestUrl.pathname.match(/^\/__local\/emidec\/cases\/([NP]\d{3})(?:\/(image|mask))?$/);
    if (!route) {
      sendJson(response, 404, { error: 'Local EMIDEC route not found.' });
      return;
    }

    const [, caseId, volumeType] = route;
    const dataset = await scanEmidecDataset(datasetRoot);
    const selectedCase = dataset.cases.find((entry) => entry.caseId === caseId);
    if (!selectedCase) {
      sendJson(response, 404, { error: `Case ${caseId} was not found in the local dataset.` });
      return;
    }

    if (!volumeType) {
      sendJson(response, 200, {
        metadata: selectedCase.metadata,
        imageName: selectedCase.imageName,
        maskName: selectedCase.maskName,
      });
      return;
    }

    const filePath = volumeType === 'image' ? selectedCase.imagePath : selectedCase.maskPath;
    const fileName = volumeType === 'image' ? selectedCase.imageName : selectedCase.maskName;
    if (!filePath || !fileName) {
      sendJson(response, 404, { error: `Case ${caseId} has no matching ${volumeType} file.` });
      return;
    }

    const fileStats = await stat(filePath);
    if (fileStats.size > MAX_NIFTI_FILE_BYTES) {
      sendJson(response, 413, { error: `${fileName} exceeds the local volume size limit.` });
      return;
    }
    const data = await readFile(filePath);
    response.statusCode = 200;
    response.setHeader('Content-Type', fileName.toLowerCase().endsWith('.gz') ? 'application/gzip' : 'application/octet-stream');
    response.setHeader('Content-Length', data.byteLength);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.end(data);
  })().catch((error: unknown) => {
    console.error('Local EMIDEC request failed:', error);
    if (!response.headersSent) {
      sendJson(response, isMissingPath(error) ? 503 : 500, {
        error: isMissingPath(error)
          ? 'The repository EMIDEC dataset directory is unavailable.'
          : `Could not read the local EMIDEC dataset: ${getErrorMessage(error)}`,
      });
    } else {
      response.destroy(error instanceof Error ? error : undefined);
    }
  });
  };
};

export const emidecLocalDatasetPlugin = (datasetRoot: string): Plugin => ({
  name: 'local-emidec-dataset',
  async generateBundle() {
    const dataset = await scanEmidecDataset(datasetRoot);
    const catalog = await buildEmidecCaseCatalog(dataset);
    this.emitFile({
      type: 'asset',
      fileName: 'emidec-cases.json',
      source: JSON.stringify(catalog),
    });
    for (const entry of dataset.cases) {
      if (entry.imagePath && entry.imageName) {
        this.emitFile({
          type: 'asset',
          fileName: `emidec/cases/${entry.caseId}/image/${entry.imageName}`,
          source: await readFile(entry.imagePath),
        });
      }
      if (entry.maskPath && entry.maskName) {
        this.emitFile({
          type: 'asset',
          fileName: `emidec/cases/${entry.caseId}/mask/${entry.maskName}`,
          source: await readFile(entry.maskPath),
        });
      }
    }
  },
  configureServer(server) {
    server.middlewares.use(createMiddleware(datasetRoot));
  },
  configurePreviewServer(server) {
    server.middlewares.use(createMiddleware(datasetRoot));
  },
});
