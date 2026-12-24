import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  isEmidecCaseCatalog,
  type EmidecCaseCatalogEntry,
} from '../services/miResearch/emidecCaseMetadata';
import { loadEmidecCaseCached, type LoadedEmidecCase } from '../services/miResearch/emidecCaseLoader';

interface UseEmidecCaseCatalogOptions {
  readonly isLocalDatasetBuild: boolean;
}

export interface EmidecCaseCatalogState {
  readonly datasetCases: readonly EmidecCaseCatalogEntry[];
  readonly selectedCaseId: string;
  readonly selectedCatalogCase: EmidecCaseCatalogEntry | undefined;
  readonly loadedCase: LoadedEmidecCase | null;
  readonly status: string;
  readonly error: string;
  readonly isLoading: boolean;
  readonly isScanningDataset: boolean;
  readonly datasetWarnings: readonly string[];
  readonly selectCase: (caseId: string) => void;
  readonly clearCase: () => void;
}

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'An unexpected error occurred while loading the selected files.';

export const useEmidecCaseCatalog = ({ isLocalDatasetBuild }: UseEmidecCaseCatalogOptions): EmidecCaseCatalogState => {
  const [datasetCases, setDatasetCases] = useState<readonly EmidecCaseCatalogEntry[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [loadedCase, setLoadedCase] = useState<LoadedEmidecCase | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isScanningDataset, setIsScanningDataset] = useState(true);
  const [datasetWarnings, setDatasetWarnings] = useState<readonly string[]>([]);
  const loadRequestRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    setIsScanningDataset(true);
    setStatus(isLocalDatasetBuild ? 'Scanning the local EMIDEC cases…' : 'Loading the hosted EMIDEC case catalog…');
    void (async () => {
      try {
        const response = await fetch(isLocalDatasetBuild ? '/__local/emidec/cases' : '/emidec-cases.json', { signal: controller.signal });
        if (!response.ok) throw new Error(`The EMIDEC case catalog returned HTTP ${response.status}.`);
        const result: unknown = await response.json();
        if (!isEmidecCaseCatalog(result)) throw new Error('The EMIDEC case catalog returned an invalid case list.');
        setDatasetCases(result.cases);
        setDatasetWarnings(result.warnings);
        const pairedCount = result.cases.filter((entry) => entry.hasImage && entry.hasMask).length;
        const metadataCount = result.cases.filter((entry) => entry.hasMetadata).length;
        setStatus(isLocalDatasetBuild
          ? `Scanned ${result.cases.length} case(s): ${pairedCount} matched MRI/mask pair(s), ${metadataCount} readable case record(s).`
          : `Loaded ${result.cases.length} EMIDEC case(s) from the hosted catalog. Select one to review its available metadata.`,
        );
        if (result.cases.length === 0) setError('No EMIDEC cases were found in the repository dataset.');
      } catch (scanError) {
        if (controller.signal.aborted) return;
        setDatasetCases([]);
        setDatasetWarnings([]);
        setError(`Could not load the EMIDEC case catalog: ${getErrorMessage(scanError)}`);
        setStatus('');
      } finally {
        if (!controller.signal.aborted) setIsScanningDataset(false);
      }
    })();
    return () => controller.abort();
  }, [isLocalDatasetBuild]);

  const selectedCatalogCase = useMemo(
    () => datasetCases.find((datasetCase) => datasetCase.caseId === selectedCaseId),
    [datasetCases, selectedCaseId],
  );

  const selectCase = useCallback((caseId: string) => {
    const requestId = loadRequestRef.current + 1;
    loadRequestRef.current = requestId;
    setSelectedCaseId(caseId);
    if (!caseId) {
      setLoadedCase(null);
      setIsLoading(false);
      setStatus('');
      setError('');
      return;
    }
    const datasetCase = datasetCases.find((entry) => entry.caseId === caseId);
    if (!datasetCase) return;
    if (datasetCase.maskSummary && !datasetCase.maskSummary.imageMaskAligned) {
      setLoadedCase(null);
      setIsLoading(false);
      setError('');
      setStatus(`Case ${caseId} source record is available. MRI/model views are unavailable: ${datasetCase.maskSummary.issue ?? 'the source volumes did not pass validation.'}`);
      return;
    }
    setIsLoading(true);
    setError('');
    setLoadedCase(null);
    setStatus(`Reading Case ${datasetCase.caseId} in this browser…`);
    void loadEmidecCaseCached(datasetCase, { isLocalDatasetBuild })
      .then((nextCase) => {
        if (loadRequestRef.current !== requestId) return;
        setLoadedCase(nextCase);
        setStatus(`Loaded Case ${datasetCase.caseId}. Files were read in this browser and were not uploaded.`);
      })
      .catch((loadError) => {
        if (loadRequestRef.current !== requestId) return;
        setError(getErrorMessage(loadError));
        setStatus('');
      })
      .finally(() => {
        if (loadRequestRef.current === requestId) setIsLoading(false);
      });
  }, [datasetCases, isLocalDatasetBuild]);

  const clearCase = useCallback(() => selectCase(''), [selectCase]);

  return {
    datasetCases,
    selectedCaseId,
    selectedCatalogCase,
    loadedCase,
    status,
    error,
    isLoading,
    isScanningDataset,
    datasetWarnings,
    selectCase,
    clearCase,
  };
};
