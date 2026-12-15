import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Turn a Blender-authored joint tree into a cheap animated rig:
 * every joint's direct mesh children are merged into one vertex-coloured
 * body mesh plus one glow mesh (materials named M_Glow / M_Ember), so a
 * character costs ~2 draws per joint regardless of how many parts it has.
 */
export interface BakedRig {
  root: THREE.Group;
  j: Record<string, THREE.Object3D>;
  rest: Record<string, THREE.Euler>;
  restPos: Record<string, THREE.Vector3>;
  body: THREE.Mesh[];
  glow: THREE.Mesh[];
}

export interface BakeOpts {
  body: THREE.Material;
  glow: THREE.Material;
  /** Per-material colour override (linear). */
  tint?: Record<string, number>;
  /** Extra mesh per body part drawn with this material (e.g. inverted-hull outline). */
  outline?: THREE.Material;
  /** Mesh names to drop entirely. */
  skip?: (meshName: string) => boolean;
  glowNames?: string[];
  shadows?: boolean;
}

interface Baked {
  joints: Map<string, { name: string; parent: string | null; pos: THREE.Vector3; quat: THREE.Quaternion; scale: THREE.Vector3 }>;
  body: Map<string, THREE.BufferGeometry>;
  glow: Map<string, THREE.BufferGeometry>;
}

const bakeCache = new WeakMap<THREE.Object3D, Map<string, Baked>>();

function prep(mesh: THREE.Mesh, color: THREE.Color): THREE.BufferGeometry {
  let g = mesh.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.index) g = g.toNonIndexed();
  g.applyMatrix4(mesh.matrix);
  const n = g.attributes.position?.count ?? 0;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([color.r, color.g, color.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (!g.index) {
    const idx: number[] = [];
    for (let i = 0; i < n; i++) idx.push(i);
    g.setIndex(idx);
  }
  return g;
}

function bake(src: THREE.Object3D, key: string, opts: BakeOpts): Baked {
  let per = bakeCache.get(src);
  if (!per) bakeCache.set(src, (per = new Map()));
  const hit = per.get(key);
  if (hit) return hit;
  const glowSet = new Set(opts.glowNames ?? ['M_Glow', 'M_Ember']);
  const joints: Baked['joints'] = new Map();
  const bodyParts = new Map<string, THREE.BufferGeometry[]>();
  const glowParts = new Map<string, THREE.BufferGeometry[]>();
  src.updateMatrixWorld(true);
  src.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      const parent = m.parent?.name ?? '';
      if (opts.skip?.(m.name)) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      const col = new THREE.Color(opts.tint?.[mat.name] ?? mat.color.getHex());
      if (opts.tint?.[mat.name] !== undefined) col.set(opts.tint[mat.name] as number);
      const isGlow = glowSet.has(mat.name);
      const bucket = isGlow ? glowParts : bodyParts;
      const list = bucket.get(parent) ?? [];
      list.push(prep(m, isGlow ? new THREE.Color(1, 1, 1).lerp(col, 0.6) : col));
      bucket.set(parent, list);
    } else if (o !== src && o.name) {
      joints.set(o.name, {
        name: o.name,
        parent: o.parent && o.parent !== src ? o.parent.name : null,
        pos: o.position.clone(),
        quat: o.quaternion.clone(),
        scale: o.scale.clone(),
      });
    }
  });
  const merge = (m: Map<string, THREE.BufferGeometry[]>): Map<string, THREE.BufferGeometry> => {
    const out = new Map<string, THREE.BufferGeometry>();
    for (const [k, list] of m) {
      const g = mergeGeometries(list, false);
      if (g) {
        g.computeBoundingSphere();
        out.set(k, g);
      }
    }
    return out;
  };
  const b = { joints, body: merge(bodyParts), glow: merge(glowParts) };
  per.set(key, b);
  return b;
}

export function bakeRig(src: THREE.Object3D, key: string, opts: BakeOpts): BakedRig {
  const b = bake(src, key, opts);
  const root = new THREE.Group();
  const j: Record<string, THREE.Object3D> = {};
  const rest: Record<string, THREE.Euler> = {};
  const restPos: Record<string, THREE.Vector3> = {};
  for (const d of b.joints.values()) {
    const o = new THREE.Object3D();
    o.name = d.name;
    o.position.copy(d.pos);
    o.quaternion.copy(d.quat);
    o.scale.copy(d.scale);
    j[d.name] = o;
    rest[d.name] = o.rotation.clone();
    restPos[d.name] = o.position.clone();
  }
  for (const d of b.joints.values()) {
    const o = j[d.name] as THREE.Object3D;
    (d.parent ? (j[d.parent] as THREE.Object3D) : root).add(o);
  }
  const body: THREE.Mesh[] = [];
  const glow: THREE.Mesh[] = [];
  for (const [name, g] of b.body) {
    const m = new THREE.Mesh(g, opts.body);
    m.castShadow = opts.shadows ?? true;
    (j[name] ?? root).add(m);
    body.push(m);
    if (opts.outline) {
      const o = new THREE.Mesh(g, opts.outline);
      (j[name] ?? root).add(o);
    }
  }
  for (const [name, g] of b.glow) {
    const m = new THREE.Mesh(g, opts.glow);
    (j[name] ?? root).add(m);
    glow.push(m);
  }
  return { root, j, rest, restPos, body, glow };
}

/** Rotate a joint relative to its authored rest pose. */
export function rot(r: BakedRig, name: string, x = 0, y = 0, z = 0): void {
  const o = r.j[name];
  const e = r.rest[name];
  if (o && e) o.rotation.set(e.x + x, e.y + y, e.z + z);
}

/** Inverted-hull outline material: pushes back faces out along normals. */
export function outlineMaterial(color = 0x1a0f08, width = 0.022): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${width.toFixed(4)};`);
  };
  return m;
}
