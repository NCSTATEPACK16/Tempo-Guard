import * as THREE from 'three';

/** A toon gradient map with one band per step (0–255 luminance), for MeshToonMaterial.gradientMap. */
export function toonRamp(steps: readonly number[]): THREE.DataTexture {
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => data.set([v, v, v, 255], i * 4));
  const t = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

/** Inverted-hull ink outline: back faces pushed out along normals by `width` (world units). */
export function outlineMaterial(color = 0x1a0f08, width = 0.022): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.userData.outlineWidth = width;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${width.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => `outline-${width.toFixed(4)}`;
  return m;
}

/** A toon material using `ramp`; `vertexColors` for baked rigs. */
export function toonMaterial(opts: { color?: number; ramp: THREE.Texture; vertexColors?: boolean; emissive?: number }): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: opts.color ?? 0xffffff,
    gradientMap: opts.ramp,
    vertexColors: opts.vertexColors ?? false,
    emissive: opts.emissive ?? 0x000000,
  });
}

/** Add an outline twin to every mesh under `root` (shares geometry; one extra draw per mesh). */
export function addOutlines(root: THREE.Object3D, mat: THREE.Material): THREE.Mesh[] {
  const added: THREE.Mesh[] = [];
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !(o as THREE.Mesh).userData.isOutline) meshes.push(o as THREE.Mesh);
  });
  for (const m of meshes) {
    const o = new THREE.Mesh(m.geometry, mat);
    o.userData.isOutline = true;
    m.add(o);
    added.push(o);
  }
  return added;
}
