import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { compactModel } from '../../src/render/compact';

describe('compactModel', () => {
  it('merges same-material leaf meshes but keeps animated parts', () => {
    const root = new THREE.Group();
    const a = new THREE.MeshStandardMaterial();
    const b = new THREE.MeshStandardMaterial();
    const arm = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), a), new THREE.Mesh(new THREE.SphereGeometry(), a), new THREE.Mesh(new THREE.OctahedronGeometry(), a));
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), b), arm);
    const kept = new THREE.Mesh(new THREE.BoxGeometry(), a);
    root.add(kept);
    arm.add(new THREE.Mesh(new THREE.BoxGeometry(), b), new THREE.Mesh(new THREE.BoxGeometry(), b));
    const removed = compactModel(root, [arm, kept]);
    expect(removed).toBe(3);
    expect(root.children).toContain(arm);
    expect(root.children).toContain(kept);
    expect(arm.children).toHaveLength(1);
    expect(root.children.filter((c) => (c as THREE.Mesh).material === a)).toHaveLength(2);
  });
});
