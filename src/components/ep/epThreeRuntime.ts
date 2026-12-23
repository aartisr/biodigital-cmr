/**
 * Deliberately narrow Three.js surface for the standalone EP 3D viewport.
 *
 * Importing from `three/src/*` keeps the bundle tree-shaken and eliminates any
 * dependency on the host application's runtime wrapper when extracted into a
 * sister package.
 */
export {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three/src/Three.Core.js';

export { WebGLRenderer } from 'three/src/renderers/WebGLRenderer.js';
