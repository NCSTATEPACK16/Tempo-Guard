import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { interpolate, syncObject } from '../../src/render/interp';
import { DisposeTracker, disposeObject } from '../../src/render/dispose';
import { addOutlines, outlineMaterial, toonRamp } from '../../src/render/toon';
import { bakeRig, disposeBake, nudge, rot } from '../../src/render/rig';
import { Particles } from '../../src/render/particles';
import { Trail } from '../../src/render/trail';
import { Shake } from '../../src/render/shake';
import { TelegraphView } from '../../src/render/telegraphs';
import type { Telegraph } from '../../src/sim/combat/types';

/** Collects dispose events so tests can count freed resources. */
function watch(...rs: THREE.EventDispatcher<{ dispose: object }>[]): () => number {
  let n = 0;
  for (const r of rs) r.addEventListener('dispose', () => n++);
  return () => n;
}

describe('interpolation', () => {
  it('blends prev → current by alpha, including the short way round for facing', () => {
    const e = { x: 2, z: 4, prevX: 0, prevZ: 0, facing: -Math.PI + 0.1, prevFacing: Math.PI - 0.1 };
    const r = interpolate(e, 0.5);
    expect(r.x).toBe(1);
    expect(r.z).toBe(2);
    expect(Math.abs(Math.abs(r.facing) - Math.PI)).toBeLessThan(1e-9);
    const o = new THREE.Object3D();
    syncObject(o, e, 0.25);
    expect(o.position.x).toBeCloseTo(0.5);
    expect(o.position.z).toBeCloseTo(1);
  });
});

describe('dispose tracking', () => {
  it('disposeObject frees every geometry, material and texture in a tree and detaches it', () => {
    const scene = new THREE.Scene();
    const tex = new THREE.Texture();
    const g1 = new THREE.BoxGeometry();
    const g2 = new THREE.SphereGeometry();
    const m1 = new THREE.MeshStandardMaterial({ map: tex });
    const m2 = new THREE.MeshBasicMaterial();
    const root = new THREE.Group();
    const a = new THREE.Mesh(g1, m1);
    a.add(new THREE.Mesh(g2, [m2]));
    root.add(a);
    scene.add(root);
    const count = watch(tex, g1, g2, m1, m2);
    disposeObject(root);
    expect(count()).toBe(5);
    expect(root.parent).toBeNull();
  });

  it('DisposeTracker frees tracked resources and trees once', () => {
    const t = new DisposeTracker();
    const g = t.track(new THREE.PlaneGeometry());
    const m = t.track(new THREE.MeshBasicMaterial({ map: new THREE.Texture() }));
    const tree = t.trackObject(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
    const count = watch(g, m, tree.geometry, tree.material as THREE.Material, m.map as THREE.Texture);
    expect(t.size).toBe(3);
    t.disposeAll();
    expect(count()).toBe(5);
    expect(t.size).toBe(0);
  });
});

describe('toon helpers', () => {
  it('toonRamp builds an N-band nearest-filtered gradient', () => {
    const r = toonRamp([60, 150, 255]);
    expect(r.image.width).toBe(3);
    expect(r.magFilter).toBe(THREE.NearestFilter);
  });

  it('outlineMaterial is a back-face hull; addOutlines adds one twin per mesh', () => {
    const om = outlineMaterial(0x111111, 0.03);
    expect(om.side).toBe(THREE.BackSide);
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
    root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
    expect(addOutlines(root, om)).toHaveLength(2);
    let outlines = 0;
    root.traverse((o) => {
      if (o.userData.isOutline) outlines++;
    });
    expect(outlines).toBe(2);
  });
});

/** A two-joint "Blender" model: torso with two parts and a glow, arm with one part. */
function fakeModel(): THREE.Group {
  const src = new THREE.Group();
  const torso = new THREE.Object3D();
  torso.name = 'torso';
  torso.position.set(0, 1, 0);
  const arm = new THREE.Object3D();
  arm.name = 'arm';
  arm.position.set(0.5, 0.3, 0);
  torso.add(arm);
  src.add(torso);
  const brass = new THREE.MeshStandardMaterial({ color: 0xd89a3a });
  brass.name = 'M_Brass';
  const glow = new THREE.MeshStandardMaterial({ color: 0xffb347 });
  glow.name = 'M_Glow';
  torso.add(new THREE.Mesh(new THREE.BoxGeometry(), brass));
  torso.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 4), brass));
  torso.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), glow));
  arm.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.2), brass));
  return src;
}

describe('rig baking', () => {
  it('merges each joint’s meshes into one body (+ one glow) mesh and keeps the joint tree', () => {
    const src = fakeModel();
    const body = new THREE.MeshToonMaterial({ vertexColors: true });
    const glow = new THREE.MeshBasicMaterial();
    const rig = bakeRig(src, 'hero', { body, glow, outline: outlineMaterial(), tint: { M_Brass: 0xff0000 } });
    expect(Object.keys(rig.j).sort()).toEqual(['arm', 'torso']);
    expect(rig.body).toHaveLength(2);
    expect(rig.glow).toHaveLength(1);
    expect(rig.outline).toHaveLength(2);
    expect(rig.j.arm?.parent).toBe(rig.j.torso);
    const color = rig.body[0]!.geometry.getAttribute('color');
    expect(color.getX(0)).toBeCloseTo(1);
    expect(color.getY(0)).toBeCloseTo(0);
  });

  it('shares baked geometry across rigs from one source, and poses relative to rest', () => {
    const src = fakeModel();
    const opts = { body: new THREE.MeshBasicMaterial(), glow: new THREE.MeshBasicMaterial() };
    const a = bakeRig(src, 'k', opts);
    const b = bakeRig(src, 'k', opts);
    expect(a.body[0]!.geometry).toBe(b.body[0]!.geometry);
    rot(a, 'arm', 0.5, 0, 0);
    expect(a.j.arm!.rotation.x).toBeCloseTo(a.rest.arm!.x + 0.5);
    expect(b.j.arm!.rotation.x).toBeCloseTo(b.rest.arm!.x);
    nudge(a, 'arm', 0, 0.2, 0);
    expect(a.j.arm!.position.y).toBeCloseTo(0.5);
    const count = watch(a.body[0]!.geometry, a.body[1]!.geometry, a.glow[0]!.geometry);
    disposeBake(src);
    expect(count()).toBe(3);
  });
});

describe('particles, trail, shake', () => {
  it('Particles burst within the cap, age out, and dispose', () => {
    const scene = new THREE.Scene();
    const p = new Particles(scene, 50);
    p.burst({ at: { x: 0, y: 1, z: 0 }, n: 80, color: 0xffcc66, life: 0.2 });
    expect(p.alive).toBe(50);
    p.update(1 / 60);
    expect(p.mesh.count).toBe(50);
    for (let i = 0; i < 30; i++) p.update(1 / 60);
    expect(p.alive).toBe(0);
    expect(p.mesh.count).toBe(0);
    p.density = 0.5;
    p.burst({ at: { x: 0, y: 1, z: 0 }, n: 10, color: 0xffffff });
    expect(p.alive).toBe(5);
    const count = watch(p.mesh.geometry, p.mesh.material as THREE.Material);
    p.dispose();
    expect(count()).toBe(2);
    expect(scene.children).toHaveLength(0);
  });

  it('Trail shows with two or more points and fades out', () => {
    const scene = new THREE.Scene();
    const t = new Trail(scene, 0xffffff, 8, 0.1);
    t.push(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 2, 0));
    t.push(new THREE.Vector3(1, 1, 0), new THREE.Vector3(1, 2, 0));
    t.update(0.01);
    expect(t.mesh.visible).toBe(true);
    t.update(0.2);
    expect(t.points).toBe(0);
    expect(t.mesh.visible).toBe(false);
    t.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('Shake decays and respects intensity', () => {
    const cam = new THREE.PerspectiveCamera();
    const s = new Shake();
    s.intensity = 0;
    s.add(1);
    s.apply(cam, 1 / 60);
    expect(cam.position.length()).toBe(0);
    for (let i = 0; i < 120; i++) s.apply(cam, 1 / 60);
    expect(s.amount).toBeLessThan(0.001);
  });
});

describe('TelegraphView', () => {
  const tg = (over: Partial<Telegraph>): Telegraph => ({
    foe: 1,
    attack: 'jab',
    shape: 'sector',
    x: 1,
    z: 2,
    facing: 0,
    range: 2,
    arc: 0.3,
    width: 0,
    progress: 0.5,
    unblockable: false,
    ...over,
  });

  it('pools one decal per telegraph, hides extras, colours unblockables, and disposes', () => {
    const scene = new THREE.Scene();
    const v = new TelegraphView(scene, { color: 0x00ff00, danger: 0xff0000 });
    v.update([tg({}), tg({ shape: 'circle', unblockable: true }), tg({ shape: 'line', width: 1 })]);
    expect(v.active).toBe(3);
    v.update([tg({ progress: 0.9 })]);
    expect(v.active).toBe(1);
    const first = v.group.children[0] as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    expect(first.material.uniforms.uProgress!.value).toBeCloseTo(0.9);
    expect(first.position.x).toBe(1);
    const second = v.group.children[1] as THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    expect((second.material.uniforms.uColor!.value as THREE.Color).getHex()).toBe(0xff0000);
    const count = watch(first.material, second.material, first.geometry);
    v.dispose();
    expect(count()).toBe(3); // two materials and the shared plane geometry
  });

  it('points a facing-0 decal toward +z', () => {
    const scene = new THREE.Scene();
    const v = new TelegraphView(scene);
    v.update([tg({ x: 0, z: 0, facing: 0 })]);
    const m = v.group.children[0] as THREE.Mesh;
    m.updateMatrixWorld(true);
    const fwd = new THREE.Vector3(0, 1, 0).applyMatrix4(m.matrixWorld).sub(new THREE.Vector3().setFromMatrixPosition(m.matrixWorld)).normalize();
    expect(fwd.z).toBeCloseTo(1, 3);
    expect(Math.abs(fwd.x)).toBeLessThan(1e-3);
  });
});
