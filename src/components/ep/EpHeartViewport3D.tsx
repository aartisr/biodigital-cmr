import { useEffect, useRef, useState, type KeyboardEvent, type MutableRefObject } from 'react';
import { RotateCcw } from 'lucide-react';
import type { Material } from 'three';
import { getAnatomicalHeartPoint, DEFAULT_HEART_SURFACE_PARAMETERS } from './heartManifold';
import * as THREE from './epThreeRuntime';
import type {
  EpIsochronalMap,
  EpMapLayer,
  EpProbeConfig,
  EpRotorFinding,
  EpTissueGrid,
  EpUvCoord,
  EpWaveSimulator,
} from '../../services/ep';

export type EpClickTool = 'PACE' | 'ABLATE' | 'INSPECT';

interface EpHeartViewport3DProps {
  readonly grid: EpTissueGrid;
  readonly isochronal: EpIsochronalMap;
  readonly simulatorRef: MutableRefObject<EpWaveSimulator>;
  readonly activeLayer: EpMapLayer;
  readonly clickTool: EpClickTool;
  readonly pacingSite: EpUvCoord;
  readonly probes: readonly EpProbeConfig[];
  readonly rotors: readonly EpRotorFinding[];
  readonly showProbes: boolean;
  readonly resetToken: number;
  readonly onSurfacePick: (uv: EpUvCoord) => void;
}

const _color = new THREE.Color();

function lerpRgb(
  out: Float32Array,
  offset: number,
  r0: number,
  g0: number,
  b0: number,
  r1: number,
  g1: number,
  b1: number,
  t: number,
): void {
  const clamped = Math.max(0, Math.min(1, t));
  out[offset] = r0 + (r1 - r0) * clamped;
  out[offset + 1] = g0 + (g1 - g0) * clamped;
  out[offset + 2] = b0 + (b1 - b0) * clamped;
}

function writeIsochronalColor(out: Float32Array, offset: number, t: number): void {
  // Classic CARTO-style EP LAT palette: red (earliest) -> yellow -> green -> cyan -> indigo (latest)
  const c = Math.max(0, Math.min(1, t));
  if (c < 0.25) lerpRgb(out, offset, 0.94, 0.24, 0.24, 0.98, 0.80, 0.08, c / 0.25);
  else if (c < 0.5) lerpRgb(out, offset, 0.98, 0.80, 0.08, 0.13, 0.77, 0.37, (c - 0.25) / 0.25);
  else if (c < 0.75) lerpRgb(out, offset, 0.13, 0.77, 0.37, 0.02, 0.71, 0.83, (c - 0.5) / 0.25);
  else lerpRgb(out, offset, 0.02, 0.71, 0.83, 0.39, 0.40, 0.95, (c - 0.75) / 0.25);
}

function writeVoltageColor(out: Float32Array, offset: number, voltageMv: number): void {
  // Clinical electroanatomical voltage map: <0.5 mV scar (red), 0.5-1.5 mV border (yellow-green), >1.5 mV healthy (violet)
  if (voltageMv < 0.45) {
    lerpRgb(out, offset, 0.55, 0.08, 0.12, 0.86, 0.18, 0.20, voltageMv / 0.45);
  } else if (voltageMv < 1.5) {
    const t = (voltageMv - 0.45) / 1.05;
    if (t < 0.5) lerpRgb(out, offset, 0.95, 0.45, 0.10, 0.96, 0.82, 0.12, t / 0.5);
    else lerpRgb(out, offset, 0.96, 0.82, 0.12, 0.18, 0.76, 0.48, (t - 0.5) / 0.5);
  } else {
    lerpRgb(out, offset, 0.40, 0.25, 0.85, 0.56, 0.36, 0.96, Math.min(1, (voltageMv - 1.5) / 2.0));
  }
}

function buildEpHeartGeometry(cols: number, rows: number): THREE.BufferGeometry {
  const uSegments = cols;
  const vSegments = rows - 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= vSegments; r += 1) {
    const vNorm = r / vSegments;
    for (let c = 0; c <= uSegments; c += 1) {
      const uNorm = c / uSegments;
      const p = getAnatomicalHeartPoint(
        uNorm,
        vNorm,
        0,
        1.02,
        DEFAULT_HEART_SURFACE_PARAMETERS.septalThicknessMm,
        DEFAULT_HEART_SURFACE_PARAMETERS.sphericity,
      );
      positions.push(p.x, p.y, p.z);
      uvs.push(uNorm, vNorm);
      colors.push(0.18, 0.20, 0.28);
    }
  }

  for (let r = 0; r < vSegments; r += 1) {
    for (let c = 0; c < uSegments; c += 1) {
      const tl = r * (uSegments + 1) + c;
      const bl = (r + 1) * (uSegments + 1) + c;
      const br = (r + 1) * (uSegments + 1) + c + 1;
      const tr = r * (uSegments + 1) + c + 1;
      indices.push(tl, bl, tr, bl, br, tr);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function pointOnSurface(uv: EpUvCoord, offset: number = 0.24): THREE.Vector3 {
  return getAnatomicalHeartPoint(
    uv.u,
    uv.v,
    offset,
    1.02,
    DEFAULT_HEART_SURFACE_PARAMETERS.septalThicknessMm,
    DEFAULT_HEART_SURFACE_PARAMETERS.sphericity,
  );
}

/**
 * Interactive 3D cardiac electrophysiology surface viewer built on BD-CMR's
 * sculpted ventricular manifold and narrow tree-shaken Three.js runtime.
 */
export const EpHeartViewport3D = ({
  grid,
  isochronal,
  simulatorRef,
  activeLayer,
  clickTool,
  pacingSite,
  probes,
  rotors,
  showProbes,
  resetToken,
  onSurfacePick,
}: EpHeartViewport3DProps) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState('');

  // Store latest reactive props in refs so the WebGL loop never tears down on UI changes
  const gridRef = useRef(grid);
  const isoRef = useRef(isochronal);
  const layerRef = useRef(activeLayer);
  const toolRef = useRef(clickTool);
  const pacingRef = useRef(pacingSite);
  const probesRef = useRef(probes);
  const rotorsRef = useRef(rotors);
  const showProbesRef = useRef(showProbes);
  const onPickRef = useRef(onSurfacePick);
  const rotationRef = useRef({ x: 0.16, y: -0.62, zoom: 28.5 });

  gridRef.current = grid;
  isoRef.current = isochronal;
  layerRef.current = activeLayer;
  toolRef.current = clickTool;
  pacingRef.current = pacingSite;
  probesRef.current = probes;
  rotorsRef.current = rotors;
  showProbesRef.current = showProbes;
  onPickRef.current = onSurfacePick;

  useEffect(() => {
    rotationRef.current = { x: 0.16, y: -0.62, zoom: 28.5 };
  }, [resetToken]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let renderer: THREE.WebGLRenderer | undefined;
    let rafId = 0;
    let resizeObserver: ResizeObserver | undefined;
    let meshGeo: THREE.BufferGeometry | undefined;
    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: Material[] = [];

    try {
      const isSoftwareGl = (() => {
        try {
          const probeCanvas = document.createElement('canvas');
          const gl = probeCanvas.getContext('webgl2');
          if (!gl) return true;
          const ext = gl.getExtension('WEBGL_debug_renderer_info');
          const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
          const gpu = String(gl.getParameter(param));
          gl.getExtension('WEBGL_lose_context')?.loseContext();
          return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
        } catch {
          return true;
        }
      })();

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#060c18');

      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 200);
      camera.position.set(0, 0, rotationRef.current.zoom);
      camera.lookAt(0, 0, 0);

      const heartGroup = new THREE.Group();
      scene.add(heartGroup);
      const heartPivotOffset = new THREE.Group();
      heartGroup.add(heartPivotOffset);

      // Studio lighting rig
      scene.add(new THREE.AmbientLight(0xdbeafe, 0.85));
      const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
      keyLight.position.set(14, 18, 20);
      scene.add(keyLight);
      const rimLight = new THREE.DirectionalLight(0x2dd4bf, 0.75);
      rimLight.position.set(-16, 4, -14);
      scene.add(rimLight);
      const bottomFill = new THREE.DirectionalLight(0x38bdf8, 0.45);
      bottomFill.position.set(4, -16, 8);
      scene.add(bottomFill);

      // Main sculpted myocardial surface
      const initialGrid = gridRef.current;
      let builtCols = initialGrid.cols;
      let builtRows = initialGrid.rows;
      meshGeo = buildEpHeartGeometry(builtCols, builtRows);
      const heartMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.42,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      disposableMats.push(heartMat);
      const heartMesh = new THREE.Mesh(meshGeo, heartMat);
      heartPivotOffset.add(heartMesh);

      // Subtle anatomical basal silhouette (aortic arch + atrial crown) for unmistakable cardiac read
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.3, 2.7, 0.2),
        new THREE.Vector3(-0.1, 4.9, 0.4),
        new THREE.Vector3(1.5, 5.4, 0.1),
        new THREE.Vector3(2.4, 3.8, -0.4),
      ]);
      const archGeo = new THREE.TubeGeometry(archCurve, 24, 0.62, 14, false);
      const vesselMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.55,
        metalness: 0.15,
        transparent: true,
        opacity: 0.55,
      });
      disposableGeos.push(archGeo);
      disposableMats.push(vesselMat);
      heartPivotOffset.add(new THREE.Mesh(archGeo, vesselMat));

      // Subtle basal cap ring so the LV base reads finished from elevated camera angles
      const capPoints: THREE.Vector3[] = [];
      for (let c = 0; c <= 48; c += 1) {
        capPoints.push(getAnatomicalHeartPoint(c / 48, 0, 0.02, 1.02));
      }
      const capGeo = new THREE.BufferGeometry().setFromPoints(capPoints);
      const capMat = new THREE.LineBasicMaterial({ color: 0x475569, transparent: true, opacity: 0.6 });
      disposableGeos.push(capGeo);
      disposableMats.push(capMat);
      heartPivotOffset.add(new THREE.Line(capGeo, capMat));

      // LAD-like subtle coronary reference trace for spatial orientation
      const ladPoints: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i += 1) {
        const v = i / 24;
        ladPoints.push(getAnatomicalHeartPoint(0.13 + Math.sin(v * Math.PI) * 0.015, v * 0.9, 0.09, 1.02));
      }
      const ladCurve = new THREE.CatmullRomCurve3(ladPoints);
      const ladGeo = new THREE.TubeGeometry(ladCurve, 24, 0.065, 8, false);
      const ladMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.55 });
      disposableGeos.push(ladGeo);
      disposableMats.push(ladMat);
      heartPivotOffset.add(new THREE.Mesh(ladGeo, ladMat));

      // Center the sculpted heart & arch around the rotation origin so orbiting never swings off-screen
      const heartBounds = new THREE.Box3().setFromObject(heartPivotOffset);
      if (!heartBounds.isEmpty()) {
        const heartCenter = new THREE.Vector3();
        heartBounds.getCenter(heartCenter);
        heartPivotOffset.position.copy(heartCenter).negate();
      }

      // Pacing site beacon
      const paceGeo = new THREE.SphereGeometry(0.30, 16, 16);
      const paceMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
      const paceRingGeo = new THREE.RingGeometry(0.42, 0.58, 24);
      const paceRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
      disposableGeos.push(paceGeo, paceRingGeo);
      disposableMats.push(paceMat, paceRingMat);
      const paceMarker = new THREE.Mesh(paceGeo, paceMat);
      const paceRing = new THREE.Mesh(paceRingGeo, paceRingMat);
      heartPivotOffset.add(paceMarker);
      heartPivotOffset.add(paceRing);

      // Virtual catheter probe markers (pool of 6)
      const probeGeo = new THREE.SphereGeometry(0.20, 12, 12);
      disposableGeos.push(probeGeo);
      const probeMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i += 1) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        disposableMats.push(mat);
        const m = new THREE.Mesh(probeGeo, mat);
        m.visible = false;
        heartPivotOffset.add(m);
        probeMeshes.push(m);
      }

      // Rotor / Phase-Singularity core markers (pool of 6)
      const rotorGeo = new THREE.RingGeometry(0.42, 0.66, 28);
      disposableGeos.push(rotorGeo);
      const rotorMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i += 1) {
        const mat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, transparent: true, opacity: 0.95 });
        disposableMats.push(mat);
        const m = new THREE.Mesh(rotorGeo, mat);
        m.visible = false;
        heartPivotOffset.add(m);
        rotorMeshes.push(m);
      }

      renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl, alpha: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      host.replaceChildren(renderer.domElement);

      const resize = () => {
        if (!renderer) return;
        const w = Math.max(1, host.clientWidth);
        const h = Math.max(1, host.clientHeight);
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(host);

      // Orbit drag + click raycasting
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      let dragging = false;
      let movedPx = 0;
      let lastX = 0;
      let lastY = 0;

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        movedPx = 0;
        lastX = e.clientX;
        lastY = e.clientY;
        renderer?.domElement.setPointerCapture(e.pointerId);
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        movedPx += Math.hypot(dx, dy);
        lastX = e.clientX;
        lastY = e.clientY;
        rotationRef.current.y += dx * 0.008;
        rotationRef.current.x = Math.max(-0.95, Math.min(1.05, rotationRef.current.x + dy * 0.008));
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        try {
          renderer?.domElement.releasePointerCapture(e.pointerId);
        } catch {
          // ignore if capture was already lost
        }
        // Treat crisp click (< 6 px drag) as interactive surface pick
        if (movedPx < 6 && toolRef.current !== 'INSPECT' && renderer) {
          const rect = renderer.domElement.getBoundingClientRect();
          pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
          pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
          raycaster.setFromCamera(pointerNdc, camera);
          const hits = raycaster.intersectObject(heartMesh, false);
          if (hits.length > 0 && hits[0].uv) {
            onPickRef.current({ u: hits[0].uv.x % 1, v: Math.max(0, Math.min(1, hits[0].uv.y)) });
          }
        }
      };

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        rotationRef.current.zoom = Math.max(18, Math.min(44, rotationRef.current.zoom + e.deltaY * 0.015));
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

      const paintColors = (nowSec: number) => {
        const g = gridRef.current;
        const iso = isoRef.current;
        const sim = simulatorRef.current;
        const layer = layerRef.current;

        if (g.cols !== builtCols || g.rows !== builtRows) {
          builtCols = g.cols;
          builtRows = g.rows;
          meshGeo?.dispose();
          meshGeo = buildEpHeartGeometry(builtCols, builtRows);
          heartMesh.geometry = meshGeo;
        }
        if (!meshGeo) return;
        const colorAttr = meshGeo.getAttribute('color') as THREE.BufferAttribute;
        const arr = colorAttr.array as Float32Array;
        const uSegs = g.cols;
        const vSegs = g.rows - 1;
        const maxLat = Math.max(1, iso.maxLatMs);

        for (let r = 0; r <= vSegs; r += 1) {
          for (let c = 0; c <= uSegs; c += 1) {
            const cWrapped = c % uSegs;
            const cellIdx = r * uSegs + cWrapped;
            const vOff = (r * (uSegs + 1) + c) * 3;
            const tissue = g.tissue[cellIdx];

            if (layer === 'WAVEFRONT') {
              if (tissue === 'ABLATED') {
                arr[vOff] = 0.08;
                arr[vOff + 1] = 0.05;
                arr[vOff + 2] = 0.09;
              } else if (tissue === 'SCAR_CORE') {
                arr[vOff] = 0.14;
                arr[vOff + 1] = 0.15;
                arr[vOff + 2] = 0.21;
              } else {
                const ex = sim.excitationNorm[cellIdx];
                const isBorder = tissue === 'BORDER_ZONE';
                const baseR = isBorder ? 0.30 : 0.17;
                const baseG = isBorder ? 0.18 : 0.09;
                const baseB = isBorder ? 0.16 : 0.14;
                if (ex > 0.72) {
                  lerpRgb(arr, vOff, 0.0, 0.85, 0.96, 0.86, 1.0, 1.0, (ex - 0.72) / 0.28);
                } else if (ex > 0.18) {
                  lerpRgb(
                    arr,
                    vOff,
                    isBorder ? 0.96 : 0.06,
                    isBorder ? 0.56 : 0.48,
                    isBorder ? 0.12 : 0.78,
                    0.0,
                    0.85,
                    0.96,
                    (ex - 0.18) / 0.54,
                  );
                } else {
                  lerpRgb(
                    arr,
                    vOff,
                    baseR,
                    baseG,
                    baseB,
                    isBorder ? 0.65 : 0.10,
                    isBorder ? 0.36 : 0.28,
                    isBorder ? 0.12 : 0.48,
                    ex / 0.18,
                  );
                }
              }
            } else if (layer === 'ISOCHRONAL') {
              if (tissue === 'ABLATED') {
                arr[vOff] = 0.06;
                arr[vOff + 1] = 0.04;
                arr[vOff + 2] = 0.08;
              } else if (tissue === 'SCAR_CORE' || iso.latMs[cellIdx] < 0) {
                arr[vOff] = 0.11;
                arr[vOff + 1] = 0.14;
                arr[vOff + 2] = 0.20;
              } else {
                const t = iso.latMs[cellIdx] / maxLat;
                // Subtle isochronal contour banding every 10% of TAT
                const band = Math.floor(t * 10) / 10;
                writeIsochronalColor(arr, vOff, band * 0.8 + t * 0.2);
                const frac = (t * 10) % 1;
                if (frac < 0.08) {
                  arr[vOff] *= 0.62;
                  arr[vOff + 1] *= 0.62;
                  arr[vOff + 2] *= 0.62;
                }
              }
            } else if (layer === 'VOLTAGE') {
              if (tissue === 'ABLATED') {
                arr[vOff] = 0.06;
                arr[vOff + 1] = 0.05;
                arr[vOff + 2] = 0.09;
              } else {
                writeVoltageColor(arr, vOff, g.voltageMv[cellIdx]);
              }
            } else {
              // VELOCITY / BLOCK layer
              if (tissue === 'SCAR_CORE' || tissue === 'ABLATED') {
                arr[vOff] = 0.09;
                arr[vOff + 1] = 0.10;
                arr[vOff + 2] = 0.16;
              } else {
                const cv = g.cvCmS[cellIdx];
                if (cv < 26) {
                  lerpRgb(arr, vOff, 0.96, 0.25, 0.37, 0.98, 0.58, 0.08, Math.max(0, (cv - 12) / 14));
                } else if (cv < 48) {
                  lerpRgb(arr, vOff, 0.98, 0.58, 0.08, 0.22, 0.74, 0.97, (cv - 26) / 22);
                } else {
                  lerpRgb(arr, vOff, 0.22, 0.74, 0.97, 0.08, 0.72, 0.65, Math.min(1, (cv - 48) / 24));
                }
              }
            }
          }
        }
        colorAttr.needsUpdate = true;

        // Update pacing site beacon
        const pacePos = pointOnSurface(pacingRef.current, 0.34);
        paceMarker.position.copy(pacePos);
        paceRing.position.copy(pacePos);
        paceRing.lookAt(camera.position);
        const pScale = 1 + Math.sin(nowSec * 5.0) * 0.18;
        paceRing.scale.set(pScale, pScale, 1);

        // Update catheter probe markers
        const activeProbes = showProbesRef.current
          ? probesRef.current.filter((p) => p.role !== 'ECG')
          : [];
        for (let i = 0; i < probeMeshes.length; i += 1) {
          const m = probeMeshes[i];
          if (i < activeProbes.length) {
            const p = activeProbes[i];
            m.visible = true;
            m.position.copy(pointOnSurface(p.position, 0.28));
            _color.set(p.color);
            (m.material as THREE.MeshBasicMaterial).color.copy(_color);
          } else {
            m.visible = false;
          }
        }

        // Update rotor core / phase-singularity markers
        const activeRotors = rotorsRef.current;
        for (let i = 0; i < rotorMeshes.length; i += 1) {
          const m = rotorMeshes[i];
          if (i < activeRotors.length) {
            const r = activeRotors[i];
            m.visible = true;
            m.position.copy(pointOnSurface(r.position, 0.42));
            m.lookAt(camera.position);
            const rScale = 1.0 + Math.sin(nowSec * 7 + i) * 0.25;
            m.scale.set(rScale, rScale, 1);
            (m.material as THREE.MeshBasicMaterial).color.set(r.chirality === 'CW' ? '#f43f5e' : '#f59e0b');
          } else {
            m.visible = false;
          }
        }
      };

      const renderFrame = (timeMs: number) => {
        const nowSec = timeMs * 0.001;
        heartGroup.rotation.x = THREE.MathUtils.damp(heartGroup.rotation.x, rotationRef.current.x, 8, 0.016);
        heartGroup.rotation.y = THREE.MathUtils.damp(heartGroup.rotation.y, rotationRef.current.y, 8, 0.016);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, rotationRef.current.zoom, 8, 0.016);
        paintColors(nowSec);
        renderer?.render(scene, camera);
        rafId = requestAnimationFrame(renderFrame);
      };

      rafId = requestAnimationFrame(renderFrame);

      return () => {
        cancelAnimationFrame(rafId);
        resizeObserver?.disconnect();
        if (renderer) {
          renderer.domElement.removeEventListener('pointerdown', onPointerDown);
          renderer.domElement.removeEventListener('pointermove', onPointerMove);
          renderer.domElement.removeEventListener('pointerup', onPointerUp);
          renderer.domElement.removeEventListener('wheel', onWheel);
          renderer.dispose();
        }
        meshGeo?.dispose();
        disposableGeos.forEach((g) => g.dispose());
        disposableMats.forEach((m) => m.dispose());
      };
    } catch (error) {
      setWebglError(error instanceof Error ? error.message : 'WebGL renderer unavailable in this browser.');
      return undefined;
    }
  }, [simulatorRef]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') rotationRef.current.y -= 0.2;
    else if (event.key === 'ArrowRight') rotationRef.current.y += 0.2;
    else if (event.key === 'ArrowUp') rotationRef.current.x = Math.max(-0.95, rotationRef.current.x - 0.16);
    else if (event.key === 'ArrowDown') rotationRef.current.x = Math.min(1.05, rotationRef.current.x + 0.16);
    else if (event.key.toLowerCase() === 'r') rotationRef.current = { x: 0.16, y: -0.62, zoom: 28.5 };
    else return;
    event.preventDefault();
  };

  const legend =
    activeLayer === 'WAVEFRONT'
      ? { label: 'Membrane activation', gradient: 'from-slate-800 via-sky-500 to-cyan-100', left: 'Resting (-85 mV)', right: 'Depolarized (+26 mV)' }
      : activeLayer === 'ISOCHRONAL'
        ? { label: 'Local activation time (LAT)', gradient: 'from-red-500 via-emerald-500 to-indigo-500', left: '0 ms (earliest)', right: `${Math.round(isochronal.totalActivationTimeMs)} ms (latest)` }
        : activeLayer === 'VOLTAGE'
          ? { label: 'Voltage proxy', gradient: 'from-red-700 via-amber-400 to-violet-500', left: '<0.5 mV scar', right: '>1.5 mV healthy' }
          : { label: 'Conduction velocity', gradient: 'from-rose-500 via-amber-400 to-teal-400', left: 'Slow (<26 cm/s)', right: 'Fast (68 cm/s)' };

  return (
    <div className="relative flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#060c18]">
      {webglError ? (
        <div className="flex h-[380px] flex-col items-center justify-center gap-2 p-6 text-center text-xs text-slate-300">
          <p className="font-semibold text-amber-200">3D WebGL view unavailable</p>
          <p className="max-w-md text-slate-400">{webglError}. All Eikonal LAT metrics, re-entry detections, and virtual IEGM traces continue to run below.</p>
        </div>
      ) : (
        <div
          ref={hostRef}
          role="application"
          tabIndex={0}
          onKeyDown={handleKeyDown}
          aria-label="Interactive 3D cardiac electrophysiology surface map. Drag to rotate, scroll to zoom, use arrow keys to orbit, or click the heart to pace or ablate."
          className="h-[360px] w-full cursor-grab select-none focus-visible:outline-teal-300 active:cursor-grabbing sm:h-[430px]"
        />
      )}

      {/* Minimal non-occluding top bar */}
      <div className="pointer-events-none absolute left-3 right-3 top-3 flex items-start justify-between gap-2">
        <div className="rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 py-1.5 text-[11px] text-slate-200">
          <span className="font-semibold text-white">{clickTool === 'PACE' ? 'Click heart: Move pacing site' : clickTool === 'ABLATE' ? 'Click heart: Place ablation lesion' : 'Drag to rotate · Scroll to zoom'}</span>
          <span className="mx-1.5 text-slate-600">·</span>
          <span className="font-mono text-teal-300">{rotors.length} rotor{rotors.length === 1 ? '' : 's'}</span>
        </div>
        <button
          type="button"
          onClick={() => { rotationRef.current = { x: 0.16, y: -0.62, zoom: 28.5 }; }}
          aria-label="Reset 3D camera"
          className="pointer-events-auto flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/90 px-2.5 text-[11px] font-medium text-slate-200 hover:border-slate-500 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset view
        </button>
      </div>

      {/* Bottom color legend strip (solid surface, zero backdrop-blur over WebGL) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/90 bg-slate-950 px-3.5 py-2 text-[11px]">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className="shrink-0 font-medium text-slate-300">{legend.label}</span>
          <div className={`h-2 w-36 max-w-full rounded-full bg-gradient-to-r ${legend.gradient}`} aria-hidden="true" />
          <span className="hidden font-mono text-slate-400 sm:inline">{legend.left}</span>
          <span className="hidden text-slate-600 sm:inline">→</span>
          <span className="hidden font-mono text-slate-200 sm:inline">{legend.right}</span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
          <span>White dot: Pacing</span>
          <span>Ring: Rotor core</span>
          <span>Dark: Scar / lesion</span>
        </div>
      </div>
    </div>
  );
};
