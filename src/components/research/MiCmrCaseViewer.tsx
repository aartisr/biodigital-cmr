import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Material } from 'three';
import * as THREE from '../../lib/threeRuntime';
import {
  assertSameNiftiGrid,
  buildLabelSurface,
  readNiftiFile,
  summarizeEmidecMask,
  type NiftiVolume,
} from '../../services/miResearch/niftiVolume';
import { projectEmidecMaskToAha17, type AhaSegmentProjection } from '../../services/miResearch/ahaSegmentProjection';
import {
  RESEARCH_HEART_PROJECTION_KEY,
  RESEARCH_HEART_PROJECTION_QUERY,
  toResearchHeartProjection,
} from '../../services/miResearch/researchHeartProjection';
import {
  isEmidecCaseCatalog,
  isEmidecCaseFiles,
  type EmidecCaseCatalogEntry,
  type EmidecCaseFiles,
  type EmidecCaseMetadata,
} from '../../services/miResearch/emidecCaseMetadata';
import { EmidecPatientDetailsCard } from './EmidecPatientDetailsCard';
import { GuidedEvidenceJourney, type GuidedEvidenceStep } from './GuidedEvidenceJourney';

interface LoadedCase {
  readonly id: string;
  readonly image: NiftiVolume;
  readonly mask: NiftiVolume;
  readonly labelCounts: Readonly<Record<number, number>>;
  readonly ahaProjection: AhaSegmentProjection | null;
  readonly ahaProjectionError: string;
  readonly metadata: EmidecCaseMetadata | null;
}

const labelInfo = [
  { value: 1, title: 'LV cavity', color: '#38bdf8', solidColor: [56, 189, 248] as const },
  { value: 2, title: 'Normal myocardium', color: '#fecaca', solidColor: [254, 202, 202] as const },
  { value: 3, title: 'Myocardial infarction', color: '#ef4444', solidColor: [239, 68, 68] as const },
  { value: 4, title: 'No-reflow area', color: '#a78bfa', solidColor: [167, 139, 250] as const },
];

const evidenceJourneySteps: readonly GuidedEvidenceStep[] = [
  { id: 'source', kicker: '01 · Source', label: 'Read the MRI', description: 'Start with the grayscale source image exactly as supplied by the dataset. The viewer preserves the acquisition axes and does not interpolate the image.' },
  { id: 'mask', kicker: '02 · Reference', label: 'Reveal the labels', description: 'Toggle the reference mask overlays to see myocardial infarction and no-reflow labels on the corresponding slice.' },
  { id: 'surface', kicker: '03 · Shape', label: 'Rotate the 3D surface', description: 'The labeled voxels become a rotatable surface so you can inspect the reference geometry without mistaking it for a clinical segmentation review.' },
  { id: 'schematic', kicker: '04 · Translation', label: 'Project cautiously', description: 'Only count-only segment summaries are passed to the procedural app heart. The schematic is an approximation, not the mask geometry.' },
  { id: 'boundary', kicker: '05 · Boundary', label: 'Keep the limit', description: 'The result remains a research artifact: it does not diagnose, classify MI mechanism, or support treatment decisions.' },
];

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'An unexpected error occurred while loading the selected files.';

const isLocalDatasetBuild = import.meta.env?.DEV === true;
const isHostedBuild = import.meta.env?.PROD === true;

const drawSlice = (
  canvas: HTMLCanvasElement,
  volume: NiftiVolume,
  mask: NiftiVolume,
  sliceIndex: number,
  visibility: Readonly<Record<number, boolean>>,
): void => {
  const [width, height] = volume.dimensions;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser could not create a 2D canvas for the MRI slice.');

  const image = context.createImageData(width, height);
  const overlay = new Uint8ClampedArray(width * height * 4);
  const [low, high] = volume.displayRange;
  const range = high - low;
  const voxelOffset = width * height * sliceIndex;
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const raw = volume.values[voxelOffset + pixel];
    const intensity = Number.isFinite(raw)
      ? range === 0 ? 128 : Math.round(Math.max(0, Math.min(1, (raw - low) / range)) * 255)
      : 0;
    const imageOffset = pixel * 4;
    image.data[imageOffset] = intensity;
    image.data[imageOffset + 1] = intensity;
    image.data[imageOffset + 2] = intensity;
    image.data[imageOffset + 3] = 255;

    const label = mask.values[voxelOffset + pixel];
    if ((label === 3 || label === 4) && visibility[label]) {
      const color = labelInfo.find((entry) => entry.value === label)!.solidColor;
      overlay[imageOffset] = color[0];
      overlay[imageOffset + 1] = color[1];
      overlay[imageOffset + 2] = color[2];
      overlay[imageOffset + 3] = 190;
    }
  }
  context.putImageData(image, 0, 0);

  const overlayCanvas = canvas.nextElementSibling;
  if (!(overlayCanvas instanceof HTMLCanvasElement)) {
    throw new Error('The MRI overlay canvas is not available.');
  }
  overlayCanvas.width = width;
  overlayCanvas.height = height;
  const overlayContext = overlayCanvas.getContext('2d');
  if (!overlayContext) throw new Error('This browser could not create the annotation overlay.');
  const overlayImage = new ImageData(overlay, width, height);
  overlayContext.putImageData(overlayImage, 0, 0);
};

const ResearchVolume3D = ({
  mask,
  resetToken,
}: {
  mask: NiftiVolume;
  resetToken: number;
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const groupRef = useRef<THREE.Group | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let renderer: THREE.WebGLRenderer | undefined;
    let animationFrame = 0;
    let resizeObserver: ResizeObserver | undefined;
    const geometries: THREE.BufferGeometry[] = [];
    const materials: Material[] = [];

    try {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#0b1220');
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100000);
      const maxDimension = Math.max(...mask.dimensions.map((dimension, index) => dimension * mask.spacingMm[index]));
      camera.position.set(0, 0, Math.max(40, maxDimension * 2.8));
      const group = new THREE.Group();
      groupRef.current = group;
      scene.add(group);
      scene.add(new THREE.AmbientLight(0xffffff, 1.7));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.6);
      keyLight.position.set(120, 160, 240);
      scene.add(keyLight);

      for (const entry of labelInfo) {
        const surface = buildLabelSurface(mask, entry.value);
        if (surface.positions.length === 0) continue;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(surface.positions, 3));
        geometry.computeVertexNormals();
        geometries.push(geometry);
        const material = new THREE.MeshStandardMaterial({
          color: entry.color,
          roughness: 0.72,
          metalness: 0,
          transparent: entry.value < 3,
          opacity: entry.value === 2 ? 0.32 : entry.value === 1 ? 0.14 : 1,
          side: THREE.DoubleSide,
          depthWrite: entry.value >= 3,
        });
        materials.push(material);
        group.add(new THREE.Mesh(geometry, material));
      }

      if (group.children.length === 0) {
        throw new Error('The mask does not contain any renderable EMIDEC regions.');
      }
      const axes = new THREE.AxesHelper(Math.max(10, maxDimension * 0.55));
      const axisMaterials = Array.isArray(axes.material) ? axes.material : [axes.material];
      axisMaterials.forEach((material) => {
        material.transparent = true;
        material.opacity = 0.35;
      });
      group.add(axes);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.replaceChildren(renderer.domElement);

      const resize = () => {
        if (!renderer || !host) return;
        const nextWidth = Math.max(1, host.clientWidth);
        const nextHeight = Math.max(1, host.clientHeight);
        renderer.setSize(nextWidth, nextHeight);
        camera.aspect = nextWidth / nextHeight;
        camera.updateProjectionMatrix();
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);
      const render = () => {
        renderer?.render(scene, camera);
        animationFrame = window.requestAnimationFrame(render);
      };
      render();
      setError('');
    } catch (renderError) {
      setError(getErrorMessage(renderError));
    }

    return () => {
      window.cancelAnimationFrame(animationFrame);
      resizeObserver?.disconnect();
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
      renderer?.dispose();
      renderer?.domElement.remove();
      groupRef.current = null;
    };
  }, [mask]);

  useEffect(() => {
    if (groupRef.current) {
      groupRef.current.rotation.set(0.18, -0.55, 0);
    }
  }, [resetToken]);

  const dragState = useRef<{ x: number; y: number } | null>(null);
  const rotateByKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const group = groupRef.current;
    if (!group) return;
    const step = 0.12;
    if (event.key === 'ArrowLeft') group.rotation.y -= step;
    else if (event.key === 'ArrowRight') group.rotation.y += step;
    else if (event.key === 'ArrowUp') group.rotation.x -= step;
    else if (event.key === 'ArrowDown') group.rotation.x += step;
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={hostRef}
      className="relative h-[22rem] touch-none overflow-hidden rounded-lg border border-slate-700 bg-slate-950 sm:h-[28rem]"
      role="group"
      aria-label="Three-dimensional surface reconstructed from the loaded EMIDEC label mask. Use arrow keys or drag to rotate."
      tabIndex={0}
      onKeyDown={rotateByKey}
      onPointerDown={(event) => {
        dragState.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const previous = dragState.current;
        const group = groupRef.current;
        if (!previous || !group) return;
        group.rotation.y += (event.clientX - previous.x) * 0.008;
        group.rotation.x += (event.clientY - previous.y) * 0.008;
        dragState.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={() => { dragState.current = null; }}
      onPointerCancel={() => { dragState.current = null; }}
    >
      {error && (
        <p role="status" className="absolute inset-x-3 top-3 z-10 rounded-lg border border-amber-400/40 bg-slate-950/90 p-3 text-sm text-amber-100">
          3D rendering unavailable: {error}
        </p>
      )}
      <p className="pointer-events-none absolute bottom-3 left-3 z-10 rounded bg-slate-950/80 px-2 py-1 text-xs text-slate-300">
        Drag or use arrow keys to rotate
      </p>
    </div>
  );
};

export const MiCmrCaseViewer = ({ onBackToLibrary }: { onBackToLibrary?: () => void }) => {
  const [datasetCases, setDatasetCases] = useState<readonly EmidecCaseCatalogEntry[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState('');
  const [loadedCase, setLoadedCase] = useState<LoadedCase | null>(null);
  const [sliceIndex, setSliceIndex] = useState(0);
  const [visibility, setVisibility] = useState<Record<number, boolean>>({ 3: true, 4: true });
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isScanningDataset, setIsScanningDataset] = useState(true);
  const [datasetWarnings, setDatasetWarnings] = useState<readonly string[]>([]);
  const [resetToken, setResetToken] = useState(0);
  const [activeJourneyStep, setActiveJourneyStep] = useState('source');
  const sliceCanvasRef = useRef<HTMLCanvasElement>(null);
  const journeyRef = useRef<HTMLDivElement>(null);
  const journeyTargetRefs = useRef<Partial<Record<GuidedEvidenceStep['id'], HTMLElement | null>>>({});
  const activeJourneyStepRef = useRef('source');
  const selectedCatalogCase = datasetCases.find((datasetCase) => datasetCase.caseId === selectedCaseId);
  const handleJourneyStepChange = useCallback((step: GuidedEvidenceStep) => {
    const shouldScroll = activeJourneyStepRef.current !== step.id || step.id !== 'source';
    activeJourneyStepRef.current = step.id;
    setActiveJourneyStep(step.id);
    if (shouldScroll) {
      journeyTargetRefs.current[step.id]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const loadedCaseMetadata = loadedCase?.metadata ?? null;

  useEffect(() => {
    if (!loadedCase || !sliceCanvasRef.current) return;
    try {
      drawSlice(sliceCanvasRef.current, loadedCase.image, loadedCase.mask, sliceIndex, visibility);
      setError('');
    } catch (drawError) {
      setError(getErrorMessage(drawError));
    }
  }, [loadedCase, sliceIndex, visibility]);

  useEffect(() => {
    if (!loadedCase) return;
    const frame = window.requestAnimationFrame(() => {
      journeyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [loadedCase?.id]);

  useEffect(() => {
    const controller = new AbortController();
    setIsScanningDataset(true);
    setStatus(isLocalDatasetBuild ? 'Scanning the local EMIDEC cases…' : 'Loading the hosted EMIDEC case catalog…');
    void (async () => {
      try {
        const response = await fetch(isLocalDatasetBuild ? '/__local/emidec/cases' : '/emidec-cases.json', { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`The local dataset scanner returned HTTP ${response.status}.`);
        }
        const result: unknown = await response.json();
        if (!isEmidecCaseCatalog(result)) {
          throw new Error('The local dataset scanner returned an invalid case list.');
        }
        setDatasetCases(result.cases);
        setDatasetWarnings(result.warnings);
        const pairedCount = result.cases.filter((entry) => entry.hasImage && entry.hasMask).length;
        const metadataCount = result.cases.filter((entry) => entry.hasMetadata).length;
        setStatus(isLocalDatasetBuild
          ? `Scanned ${result.cases.length} case(s): ${pairedCount} matched MRI/mask pair(s), ${metadataCount} readable case record(s).`
          : `Loaded ${result.cases.length} EMIDEC case(s) from the hosted catalog. Select one to review its available metadata.`,
        );
        if (result.cases.length === 0) {
          setError('No EMIDEC cases were found in examples/mi-research/emidec-dataset-1.0.1.');
        }
      } catch (scanError) {
        if (controller.signal.aborted) return;
        setDatasetCases([]);
        setDatasetWarnings([]);
        setError(
          `Could not load the EMIDEC case catalog: ${getErrorMessage(scanError)}`,
        );
        setStatus('');
      } finally {
        if (!controller.signal.aborted) setIsScanningDataset(false);
      }
    })();
    return () => controller.abort();
  }, []);

  const loadCase = async (datasetCase: EmidecCaseCatalogEntry | undefined) => {
    if (!datasetCase?.hasImage || !datasetCase.hasMask) {
      setError('This case does not have a matched MRI volume and label mask in the repository.');
      return;
    }
    setIsLoading(true);
    setError('');
    setLoadedCase(null);
    setStatus(`Reading Case ${datasetCase.caseId} from the local repository…`);
    try {
      let detailsValue: unknown;
      if (isLocalDatasetBuild) {
        const detailsResponse = await fetch(`/__local/emidec/cases/${datasetCase.caseId}`);
        if (!detailsResponse.ok) {
          throw new Error(`Could not read Case ${datasetCase.caseId} details (HTTP ${detailsResponse.status}).`);
        }
        detailsValue = await detailsResponse.json();
      } else {
        detailsValue = {
          metadata: datasetCase.metadata ?? null,
          imageName: datasetCase.imageName ?? null,
          maskName: datasetCase.maskName ?? null,
        } satisfies EmidecCaseFiles;
      }
      if (!isEmidecCaseFiles(detailsValue) || !detailsValue.imageName || !detailsValue.maskName) {
        throw new Error(`The repository does not have a complete MRI/mask pair for Case ${datasetCase.caseId}.`);
      }
      const [imageResponse, maskResponse] = await Promise.all([
        fetch(isLocalDatasetBuild ? `/__local/emidec/cases/${datasetCase.caseId}/image` : datasetCase.imageUrl ?? ''),
        fetch(isLocalDatasetBuild ? `/__local/emidec/cases/${datasetCase.caseId}/mask` : datasetCase.maskUrl ?? ''),
      ]);
      if (!imageResponse.ok || !maskResponse.ok) {
        throw new Error(`Could not read the MRI and mask for Case ${datasetCase.caseId}.`);
      }
      const [imageBuffer, maskBuffer] = await Promise.all([
        imageResponse.arrayBuffer(),
        maskResponse.arrayBuffer(),
      ]);
      const [image, mask] = await Promise.all([
        readNiftiFile(new File([imageBuffer], detailsValue.imageName)),
        readNiftiFile(new File([maskBuffer], detailsValue.maskName)),
      ]);
      assertSameNiftiGrid(image, mask);
      const labelCounts = summarizeEmidecMask(mask);
      let ahaProjection: AhaSegmentProjection | null = null;
      let ahaProjectionError = '';
      try {
        ahaProjection = projectEmidecMaskToAha17(mask);
      } catch (projectionError) {
        ahaProjectionError = getErrorMessage(projectionError);
      }
      const nextCase = {
        id: datasetCase.caseId,
        image,
        mask,
        labelCounts,
        ahaProjection,
        ahaProjectionError,
        metadata: detailsValue.metadata,
      };
      setLoadedCase(nextCase);
      setSliceIndex(Math.floor(image.dimensions[2] / 2));
      setActiveJourneyStep('source');
      activeJourneyStepRef.current = 'source';
      setStatus(`Loaded Case ${datasetCase.caseId}. Files were read in this browser and were not uploaded.`);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
      setStatus('');
    } finally {
      setIsLoading(false);
    }
  };

  const projectToAppHeart = () => {
    if (!loadedCase?.ahaProjection) return;
    try {
      const compactProjection = toResearchHeartProjection(loadedCase.ahaProjection, loadedCaseMetadata ?? undefined);
      window.sessionStorage.setItem(RESEARCH_HEART_PROJECTION_KEY, JSON.stringify(compactProjection));
      window.location.assign(`/?${RESEARCH_HEART_PROJECTION_QUERY}=1`);
    } catch (handoffError) {
      setError(`Could not prepare the local schematic handoff: ${getErrorMessage(handoffError)}`);
    }
  };

  const spacingText = loadedCase
    ? `${loadedCase.image.spacingMm.map((value) => value.toFixed(2)).join(' × ')} ${loadedCase.image.spatialUnits === 'unknown' ? 'header units' : 'mm'}`
    : '';

  return (
    <div className="space-y-6 text-slate-100">
      {onBackToLibrary && (
        <button type="button" onClick={onBackToLibrary} className="text-sm font-semibold text-teal-300 underline underline-offset-4 hover:text-teal-200">
          ← Back to the research library
        </button>
      )}
      <section className="max-w-4xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-300">Public-data research and education · 02 Inspect</p>
          <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">CMR infarct case viewer</h3>
          <p className="text-base leading-relaxed text-slate-300">
            Choose an EMIDEC case from the catalog. The viewer then loads its matching MRI and mask in this browser;
            files stay on this device and are never uploaded.
          </p>
          <div className="rounded-xl border border-amber-300/25 bg-amber-300/[0.06] p-4 text-sm leading-relaxed text-amber-100">
            Education and non-commercial research only. This viewer displays dataset annotations; it does not
            diagnose, classify a person&apos;s MI mechanism, validate a segmentation, or support clinical decisions.
            Do not select identifiable, restricted, or hospital patient files.
          </div>
      </section>

      <section aria-labelledby="data-access-heading" className="grid gap-4 rounded-xl border border-white/10 bg-slate-900/55 p-5 md:grid-cols-2">
          <div className="space-y-2">
            <h4 id="data-access-heading" className="font-semibold text-white">Get the data and follow its terms</h4>
            <p className="text-sm leading-relaxed text-slate-300">
              EMIDEC&apos;s annotated training set provides 100 cases (67 pathological and 33 normal). Its dataset
              website requires personal registration and specifies CC BY-NC-SA 4.0 plus additional non-commercial
              scientific-research terms. Verify the current access and reuse terms before use.
            </p>
            <div className="flex flex-wrap gap-4 text-sm">
              <a className="font-medium text-teal-300 underline underline-offset-4" href="https://emidec.com/dataset" target="_blank" rel="noreferrer">EMIDEC data and license terms</a>
              <a className="font-medium text-teal-300 underline underline-offset-4" href="https://emidec.com/segmentation-contest" target="_blank" rel="noreferrer">EMIDEC annotation protocol</a>
            </div>
          </div>
          <div className="space-y-2 text-sm leading-relaxed text-slate-300">
            <h4 className="font-semibold text-white">Expected label values</h4>
            <ul className="list-disc space-y-1 pl-5">
              <li>0 — background</li>
              <li>1 — cavity</li>
              <li>2 — normal myocardium</li>
              <li>3 — myocardial infarction</li>
              <li>4 — no-reflow area</li>
            </ul>
            <p>These are dataset labels, not Universal Definition MI types such as Type 1 or Type 2.</p>
          </div>
        </section>

      <section aria-labelledby="load-cases-heading" className="space-y-5 rounded-xl border border-white/10 bg-slate-900/55 p-5 sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-300">EMIDEC case catalog</p>
          <h4 id="load-cases-heading" className="mt-1 text-xl font-semibold text-white">Choose an EMIDEC case</h4>
          <p id="dataset-folder-help" className="mt-1 text-sm leading-relaxed text-slate-300">
            {isLocalDatasetBuild
              ? <>Scanning <code className="rounded bg-slate-950 px-1.5 py-0.5 text-teal-100">examples/mi-research/emidec-dataset-1.0.1</code>. Select a case to read its matching <code>Images</code> and <code>Contours</code> files.</>
              : <>The hosted site includes the case list, metadata, MRI, and mask volumes. Select a case to begin.</>}
          </p>
        </div>
        <div>
          <label htmlFor="emidec-case" className="mb-1 block text-sm font-medium">Choose a case</label>
          <select
            id="emidec-case"
            value={selectedCaseId}
            onChange={(event) => {
              const nextCaseId = event.currentTarget.value;
              setSelectedCaseId(nextCaseId);
              if (!nextCaseId) {
                setLoadedCase(null);
                setStatus('');
                setError('');
                return;
              }
              void loadCase(datasetCases.find((datasetCase) => datasetCase.caseId === nextCaseId));
            }}
            disabled={datasetCases.length === 0 || isScanningDataset || isLoading}
            className="min-h-12 w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-2 text-base text-slate-100 disabled:bg-slate-800"
          >
            <option value="">
              {isScanningDataset
                ? 'Loading EMIDEC cases…'
                : datasetCases.length === 0
                  ? 'No cases are available'
                  : 'Select a case to load its MRI, mask, and patient details'}
            </option>
            {datasetCases.map((datasetCase) => {
              const hasVolumes = datasetCase.hasImage && datasetCase.hasMask;
              return (
                <option key={datasetCase.caseId} value={datasetCase.caseId} disabled={!hasVolumes}>
                  Case {datasetCase.caseId}
                  {!hasVolumes ? ' — MRI/mask unavailable' : !datasetCase.hasMetadata ? ' — details unavailable' : ''}
                </option>
              );
            })}
          </select>
        </div>
        {status && <p role="status" aria-live="polite" className="text-sm text-teal-200">{status}</p>}
        {error && <p role="alert" className="rounded-lg border border-rose-300/25 bg-rose-300/[0.06] p-3 text-sm text-rose-100">{error}</p>}
        {datasetWarnings.length > 0 && (
          <ul className="space-y-1 rounded-lg border border-amber-300/25 bg-amber-300/[0.06] p-3 text-sm text-amber-100">
            {datasetWarnings.map((warning) => <li key={warning}>{warning}</li>)}
          </ul>
        )}
        {!loadedCase && selectedCatalogCase?.metadata && isHostedBuild && (
          <section aria-labelledby="hosted-case-details-heading" className="rounded-lg border border-teal-300/20 bg-teal-300/[0.04] p-4">
            <h5 id="hosted-case-details-heading" className="font-semibold text-white">Case {selectedCatalogCase.caseId} metadata</h5>
            <p className="mt-1 text-sm leading-relaxed text-slate-300">The hosted viewer includes the matching MRI and annotation volumes. Choose Load case to inspect them in this browser.</p>
            <div className="mt-3"><EmidecPatientDetailsCard metadata={selectedCatalogCase.metadata} emptyMessage="No case text record was available." /></div>
          </section>
        )}
        <p className="text-xs leading-relaxed text-slate-400">
          The selected case is checked for matching dimensions and spatial transforms before display. The viewer does not
          register, interpolate, or resample volumes. All files remain in this browser session and are cleared when the page closes.
        </p>
      </section>

      {loadedCase && (
        <div ref={journeyRef} className="scroll-mt-6">
          <GuidedEvidenceJourney
            key={loadedCase.id}
            steps={evidenceJourneySteps}
            resetKey={loadedCase.id}
            onStepChange={handleJourneyStepChange}
          />
        </div>
      )}

        {loadedCase && (
          <section aria-labelledby="case-view-heading" className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-slate-400">Loaded annotation case</p>
                <h3 className="mt-1 text-2xl font-bold tracking-tight text-white">Case {loadedCase.id}</h3>
              </div>
              <p className="text-sm text-slate-400">Voxel spacing: {spacingText}</p>
            </div>
            <EmidecPatientDetailsCard
              metadata={loadedCaseMetadata}
              emptyMessage={`No case text record was found for ${loadedCase.id} in the repository dataset.`}
            />
            <h2 id="case-view-heading" className="sr-only">Two-dimensional and three-dimensional infarct views</h2>
            <section ref={(element) => { journeyTargetRefs.current.schematic = element; }} aria-labelledby="schematic-projection-heading" className={`scroll-mt-6 rounded-xl border border-amber-300/25 bg-amber-300/[0.06] p-4 transition-shadow ${activeJourneyStep === 'schematic' ? 'ring-2 ring-amber-300/50 shadow-[0_0_35px_rgba(252,211,77,.12)]' : ''}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="max-w-3xl space-y-1">
                  <h4 id="schematic-projection-heading" className="font-semibold text-amber-100">Optional app-heart schematic</h4>
                  <p className="text-sm leading-relaxed text-amber-100">
                    This experimental projection bins mask voxels into approximate AHA-style segments using the
                    NIfTI orientation and slice position. It is not reviewed, registered, or anatomically validated;
                    it does not identify MI type or coronary territory.
                  </p>
                  {loadedCase.ahaProjectionError && (
                    <p role="status" className="text-sm text-amber-100">
                      Segment projection unavailable: {loadedCase.ahaProjectionError}
                    </p>
                  )}
                  {loadedCase.ahaProjection && (
                    <p className="text-xs text-amber-200">
                      The 17 segment-level counts and matched case details are passed through one-tab session storage.
                      The MRI and mask volumes remain on your device and are not transferred or persisted.
                      The app heart displays affected segments as schematic patches; their footprints are not the mask
                      geometry or lesion size.
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={projectToAppHeart}
                  disabled={!loadedCase.ahaProjection}
                  className="min-h-11 rounded-lg bg-amber-300 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                >
                  Show on app heart
                </button>
              </div>
            </section>

            <div className="grid gap-5 xl:grid-cols-2">
              <section ref={(element) => { journeyTargetRefs.current.source = element; journeyTargetRefs.current.mask = element; }} aria-labelledby="slice-view-heading" className={`scroll-mt-6 space-y-4 rounded-xl border border-white/10 bg-slate-900/55 p-4 transition-shadow sm:p-5 ${activeJourneyStep === 'source' || activeJourneyStep === 'mask' ? 'ring-2 ring-cyan-300/40 shadow-[0_0_35px_rgba(34,211,238,.1)]' : ''}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 id="slice-view-heading" className="text-lg font-semibold">2D short-axis slice</h3>
                  <span className="text-sm text-slate-400">Slice {sliceIndex + 1} of {loadedCase.image.dimensions[2]}</span>
                </div>
                <div
                  role="img"
                  aria-label={`MRI image slice ${sliceIndex + 1} of ${loadedCase.image.dimensions[2]} with reference infarct and no-reflow mask overlays`}
                  className="relative mx-auto w-full max-w-[42rem] overflow-hidden rounded-lg bg-black"
                  style={{ aspectRatio: `${loadedCase.image.dimensions[0]} / ${loadedCase.image.dimensions[1]}` }}
                >
                  <canvas ref={sliceCanvasRef} className="absolute inset-0 h-full w-full" style={{ imageRendering: 'pixelated' }} />
                  <canvas aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" style={{ imageRendering: 'pixelated' }} />
                </div>
                <div>
                  <label htmlFor="slice-index" className="mb-1 block text-sm font-medium">Image slice index</label>
                  <input
                    id="slice-index"
                    type="range"
                    min={0}
                    max={loadedCase.image.dimensions[2] - 1}
                    value={sliceIndex}
                    onChange={(event) => setSliceIndex(Number(event.currentTarget.value))}
                    className="w-full accent-teal-800"
                  />
                </div>
                <fieldset className="flex flex-wrap gap-x-5 gap-y-2">
                  <legend className="mb-2 text-sm font-medium">2D overlay visibility</legend>
                  {labelInfo.filter((entry) => entry.value >= 3).map((entry) => (
                    <label key={entry.value} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={visibility[entry.value]}
                        onChange={(event) => setVisibility((current) => ({ ...current, [entry.value]: event.currentTarget.checked }))}
                        className="h-4 w-4 accent-teal-800"
                      />
                      <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: entry.color }} aria-hidden="true" />
                      {entry.title}
                    </label>
                  ))}
                </fieldset>
                <p className="text-xs leading-relaxed text-slate-400">
                  Grayscale is the selected source image slice; colored regions are the corresponding reference-mask
                  voxels. Display uses the NIfTI acquisition axes and does not reorient or interpolate the image.
                </p>
              </section>

              <section ref={(element) => { journeyTargetRefs.current.surface = element; }} aria-labelledby="surface-view-heading" className={`scroll-mt-6 space-y-4 rounded-xl border border-white/10 bg-slate-900/55 p-4 transition-shadow sm:p-5 ${activeJourneyStep === 'surface' ? 'ring-2 ring-violet-300/40 shadow-[0_0_35px_rgba(167,139,250,.1)]' : ''}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 id="surface-view-heading" className="text-lg font-semibold">3D label-derived surface</h3>
                  <button
                    type="button"
                    onClick={() => setResetToken((value) => value + 1)}
                    className="min-h-10 rounded-lg border border-white/15 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-white/[0.06]"
                  >
                    Reset orientation
                  </button>
                </div>
                <ResearchVolume3D mask={loadedCase.mask} resetToken={resetToken} />
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {labelInfo.map((entry) => (
                    <div key={entry.value} className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: entry.color }} aria-hidden="true" />
                      <span>{entry.title}: <strong>{loadedCase.labelCounts[entry.value].toLocaleString()}</strong> voxels</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs leading-relaxed text-slate-400">
                  The surface is reconstructed from labeled voxels using the image header transform. It is not a
                  segmentation review, patient-specific diagnosis, continuous tissue model, or registration to
                  BD-CMR&apos;s procedural heart.
                </p>
              </section>
            </div>
          </section>
        )}
      <p ref={(element) => { journeyTargetRefs.current.boundary = element; }} className="scroll-mt-6 border-t border-white/10 pt-4 text-xs leading-relaxed text-slate-500">
        Data source: EMIDEC. Cite the dataset paper and comply with the dataset&apos;s current license and conditions
        for any use or adaptation. The viewer does not upload user-selected files or make clinical claims.
      </p>
    </div>
  );
};
