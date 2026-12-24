import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Material } from 'three';
import * as THREE from '../../lib/threeRuntime';
import { buildLabelSurface, type NiftiVolume } from '../../services/miResearch/niftiVolume';

export interface ResearchVolumeLabel {
  readonly value: number;
  readonly color: string;
  readonly opacity: number;
}

interface ResearchVolume3DProps {
  readonly mask: NiftiVolume;
  readonly labels: readonly ResearchVolumeLabel[];
  readonly resetToken: number;
}

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : 'The 3D surface could not be rendered.';

/**
 * Data-agnostic WebGL surface viewer. Domain-specific label names and colors
 * stay with the feature that owns the volume; this component owns only the
 * renderer lifecycle and accessible rotation controls.
 */
export const ResearchVolume3D = ({ mask, labels, resetToken }: ResearchVolume3DProps) => {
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

      for (const label of labels) {
        const surface = buildLabelSurface(mask, label.value);
        if (surface.positions.length === 0) continue;
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(surface.positions, 3));
        geometry.computeVertexNormals();
        geometries.push(geometry);
        const material = new THREE.MeshStandardMaterial({
          color: label.color,
          roughness: 0.72,
          metalness: 0,
          transparent: label.opacity < 1,
          opacity: label.opacity,
          side: THREE.DoubleSide,
          depthWrite: label.opacity >= 1,
        });
        materials.push(material);
        group.add(new THREE.Mesh(geometry, material));
      }

      if (group.children.length === 0) throw new Error('The mask does not contain any renderable regions.');
      const surfaceBox = new THREE.Box3().setFromObject(group);
      const surfaceCenter = new THREE.Vector3();
      const surfaceSize = new THREE.Vector3(10, 10, 10);
      if (!surfaceBox.isEmpty()) {
        surfaceBox.getCenter(surfaceCenter);
        surfaceBox.getSize(surfaceSize);
        group.children.forEach((child) => {
          child.position.sub(surfaceCenter);
        });
      }
      const maxSurfaceDim = Math.max(1, surfaceSize.x, surfaceSize.y, surfaceSize.z, maxDimension * 0.2);
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const halfTanFov = Math.tan(fovRad / 2);
      const distV = (surfaceSize.y * 1.45) / (2 * halfTanFov);
      const distH = (surfaceSize.x * 1.45) / (2 * halfTanFov * Math.max(0.4, camera.aspect));
      const fitDistance = Math.max(20, distV, distH) + surfaceSize.z * 0.55;
      camera.position.set(0, 0, fitDistance);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      const axes = new THREE.AxesHelper(Math.max(8, maxSurfaceDim * 0.6));
      const axisMaterials = Array.isArray(axes.material) ? axes.material : [axes.material];
      axisMaterials.forEach((material) => {
        material.transparent = true;
        material.opacity = 0.35;
      });
      group.add(axes);
      group.rotation.set(0.18, -0.55, 0);

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      host.replaceChildren(renderer.domElement);

      const resize = () => {
        if (!renderer) return;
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
  }, [labels, mask]);

  useEffect(() => {
    groupRef.current?.rotation.set(0.18, -0.55, 0);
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
      className="relative h-[min(22rem,55vh)] min-h-64 touch-pan-y overflow-hidden rounded-lg border border-slate-700 bg-slate-950 sm:h-[28rem]"
      role="group"
      aria-label="Three-dimensional surface reconstructed from the loaded label mask. Use arrow keys or drag to rotate."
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
      {error && <p role="status" className="absolute inset-x-3 top-3 z-10 rounded-lg border border-amber-400/40 bg-slate-950/90 p-3 text-sm text-amber-100">3D rendering unavailable: {error}</p>}
      <p className="pointer-events-none absolute bottom-3 left-3 z-10 rounded bg-slate-950/80 px-2 py-1 text-xs text-slate-300">Drag to rotate; swipe sideways on touch</p>
    </div>
  );
};
