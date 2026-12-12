import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ATTRS = ['position', 'normal', 'uv'] as const;

function prepared(mesh: THREE.Mesh): THREE.BufferGeometry {
  const src = mesh.geometry;
  const g = src.index ? src.toNonIndexed() : src.clone();
  for (const name of Object.keys(g.attributes)) if (!(ATTRS as readonly string[]).includes(name)) g.deleteAttribute(name);
  g.morphAttributes = {};
  g.clearGroups();
  mesh.updateMatrix();
  g.applyMatrix4(mesh.matrix);
  return g;
}

/**
 * Draw-call pass (PRD §3.2): under every node, merge sibling leaf meshes that share a material
 * into one mesh. Objects in `keep` (animated parts) are never merged away, though their own
 * children still are. Returns the number of meshes removed.
 */
export function compactModel(root: THREE.Object3D, keep: Iterable<THREE.Object3D | undefined> = []): number {
  const keepSet = new Set<THREE.Object3D>();
  for (const k of keep) if (k) keepSet.add(k);
  let removed = 0;
  const nodes: THREE.Object3D[] = [];
  root.traverse((o) => nodes.push(o));
  const oldGeos = new Set<THREE.BufferGeometry>();
  for (const node of nodes) {
    const buckets = new Map<THREE.Material, THREE.Mesh[]>();
    for (const c of node.children) {
      const m = c as THREE.Mesh;
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || keepSet.has(m) || m.children.length > 0) continue;
      if (Array.isArray(m.material) || !m.visible) continue;
      const list = buckets.get(m.material) ?? [];
      list.push(m);
      buckets.set(m.material, list);
    }
    for (const [material, meshes] of buckets) {
      if (meshes.length < 2) continue;
      const merged = mergeGeometries(meshes.map(prepared));
      if (!merged) continue;
      const out = new THREE.Mesh(merged, material);
      out.castShadow = meshes.some((m) => m.castShadow);
      out.receiveShadow = meshes.some((m) => m.receiveShadow);
      for (const m of meshes) {
        oldGeos.add(m.geometry);
        node.remove(m);
      }
      node.add(out);
      removed += meshes.length - 1;
    }
  }
  // Dispose source geometries no longer referenced anywhere in the tree.
  const live = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry;
    if (g) live.add(g);
  });
  for (const g of oldGeos) if (!live.has(g)) g.dispose();
  return removed;
}
