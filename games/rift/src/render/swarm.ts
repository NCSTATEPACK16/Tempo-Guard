/**
 * Swarm rendering: one InstancedMesh pool per foe type, filled each frame from sim state and
 * interpolated by `alpha`.
 *
 * Every tier draws each type with one solid "neon glass" mesh: a dark core with a bright rim from a
 * view-angle (fresnel) term, so silhouettes read without a second draw. Desktop and tablet add a
 * wireframe overlay per type. Phone keeps exactly one InstancedMesh per foe type.
 */
import * as THREE from 'three';
import { loadGLB } from '@arena/core/render';
import { FOE_KINDS, type FoeGeo, type FoeKind } from '../data/foes';
import type { RenderTier } from '../data/tiers';

/** What the renderer reads from a sim foe. The stub sim and the real swarm sim both satisfy it. */
export interface SwarmFoe {
  kind: number;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  facing: number;
  prevFacing: number;
  spin: number;
  prevSpin: number;
  grow: number;
  prevGrow: number;
  flash: number;
  hero?: boolean;
  dead?: boolean;
}

const glassVert = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
varying vec3 vC;
void main() {
  vec4 local = vec4(position, 1.0);
  vec3 n = normal;
#ifdef USE_INSTANCING
  local = instanceMatrix * local;
  n = mat3(instanceMatrix) * n;
#endif
#ifdef USE_INSTANCING_COLOR
  vC = instanceColor;
#else
  vC = vec3(1.0);
#endif
  vec4 mv = modelViewMatrix * local;
  vN = normalize(normalMatrix * n);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const glassFrag = /* glsl */ `
uniform float uCore;
uniform float uRim;
varying vec3 vN;
varying vec3 vV;
varying vec3 vC;
void main() {
  float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
  float rim = pow(f, 2.2);
  // Faceted shading keeps the low-poly forms legible from the steep camera.
  float facet = 0.55 + 0.45 * abs(normalize(vN).y);
  vec3 col = vC * (uCore * facet + uRim * rim);
  gl_FragColor = vec4(col, 1.0);
}`;

function makeGeo(geo: FoeGeo): THREE.BufferGeometry {
  switch (geo) {
    case 'box':
      return new THREE.BoxGeometry(1, 1, 1);
    case 'tetra':
      return new THREE.TetrahedronGeometry(1);
    case 'octa':
      return new THREE.OctahedronGeometry(1);
    case 'dodeca':
      return new THREE.DodecahedronGeometry(1);
    case 'icosa':
      return new THREE.IcosahedronGeometry(1);
    case 'torus':
      return new THREE.TorusGeometry(0.8, 0.28, 8, 20);
    case 'knot':
      return new THREE.TorusKnotGeometry(0.8, 0.24, 64, 8);
  }
}

interface Pool {
  kind: FoeKind;
  geo: THREE.BufferGeometry;
  core: THREE.InstancedMesh;
  wire: THREE.InstancedMesh | null;
  count: number;
  /** Sim foes dropped this frame because the pool was full. */
  overflow: number;
}

const m4 = new THREE.Matrix4();
const q4 = new THREE.Quaternion();
const e4 = new THREE.Euler();
const p4 = new THREE.Vector3();
const s4 = new THREE.Vector3();
const c4 = new THREE.Color();
const BASE = new THREE.Color();

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
function lerpAngle(a: number, b: number, t: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class SwarmRenderer {
  readonly group = new THREE.Group();
  private readonly pools: Pool[] = [];
  private readonly glass: THREE.ShaderMaterial;
  private readonly wireMat: THREE.MeshBasicMaterial | null;
  private disposed = false;
  private time = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly tier: RenderTier,
  ) {
    this.glass = new THREE.ShaderMaterial({
      uniforms: { uCore: { value: 0.07 }, uRim: { value: 0.95 } },
      vertexShader: glassVert,
      fragmentShader: glassFrag,
    });
    this.wireMat = tier.wireOverlay ? new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }) : null;

    for (const kind of FOE_KINDS) {
      const geo = makeGeo(kind.geo);
      const cap = kind.role === 'elite' ? 16 : tier.foePoolSize;
      const core = new THREE.InstancedMesh(geo, this.glass, cap);
      core.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      core.setColorAt(0, BASE);
      core.instanceColor!.setUsage(THREE.DynamicDrawUsage);
      core.count = 0;
      core.frustumCulled = false;
      core.name = `foe:${kind.id}`;
      this.group.add(core);
      let wire: THREE.InstancedMesh | null = null;
      if (this.wireMat) {
        // The overlay shares the core's matrix and colour buffers: no second upload.
        wire = new THREE.InstancedMesh(geo, this.wireMat, cap);
        wire.instanceMatrix = core.instanceMatrix;
        wire.instanceColor = core.instanceColor;
        wire.count = 0;
        wire.frustumCulled = false;
        wire.name = `foe-wire:${kind.id}`;
        this.group.add(wire);
      }
      this.pools.push({ kind, geo, core, wire, count: 0, overflow: 0 });
    }
    scene.add(this.group);
  }

  /** Load `rift_foes.glb` and swap each pool's geometry to its sculpted Blender LOD0 mesh (0 extra draws). */
  async loadModels(): Promise<void> {
    const src = await loadGLB('./models/rift_foes.glb');
    if (this.disposed) return;
    const byName = new Map<string, THREE.BufferGeometry>();
    src.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.name) byName.set(m.name, m.geometry);
    });
    for (const p of this.pools) {
      const meshGeo = byName.get(`foe_${p.kind.id}`);
      if (!meshGeo) continue;
      const next = meshGeo.clone();
      for (const k of Object.keys(next.attributes)) {
        if (k !== 'position' && k !== 'normal') next.deleteAttribute(k);
      }
      p.geo.dispose();
      p.geo = next;
      p.core.geometry = next;
      if (p.wire) p.wire.geometry = next;
    }
  }

  /** Instances drawn last frame, by foe id. */
  counts(): Record<string, number> {
    return Object.fromEntries(this.pools.map((p) => [p.kind.id, p.count]));
  }

  get total(): number {
    let n = 0;
    for (const p of this.pools) n += p.count;
    return n;
  }

  get overflow(): number {
    let n = 0;
    for (const p of this.pools) n += p.overflow;
    return n;
  }

  /** Draw calls this renderer adds per frame. */
  get drawCalls(): number {
    let n = 0;
    for (const p of this.pools) if (p.count > 0) n += p.wire ? 2 : 1;
    return n;
  }

  /** Fill the pools from `foes`, interpolating prev → current by `alpha`. */
  update(foes: Iterable<SwarmFoe>, alpha: number, dt: number): void {
    this.time += dt;
    for (const p of this.pools) {
      p.count = 0;
      p.overflow = 0;
    }
    for (const f of foes) {
      if (f.hero || f.dead || f.kind < 0) continue;
      const p = this.pools[f.kind];
      if (!p) continue;
      if (p.count >= p.core.instanceMatrix.count) {
        p.overflow++;
        continue;
      }
      const k = p.kind;
      const x = lerp(f.prevX, f.x, alpha);
      const z = lerp(f.prevZ, f.z, alpha);
      const spin = lerp(f.prevSpin, f.spin, alpha);
      const grow = lerp(f.prevGrow, f.grow, alpha);
      const s = grow * (f.flash > 0 ? 1.18 : 1);
      const bob = Math.sin(spin * 2 + f.kind) * 0.08;
      if (k.role === 'charge') {
        // Chargers point along their heading instead of tumbling.
        e4.set(0, lerpAngle(f.prevFacing, f.facing, alpha), 0);
      } else {
        e4.set(spin * 0.7, spin, 0);
      }
      q4.setFromEuler(e4);
      m4.compose(p4.set(x, 0.75 * k.shape[1] * 1.4 + bob, z), q4, s4.set(k.shape[0] * s, k.shape[1] * s, k.shape[2] * s));
      p.core.setMatrixAt(p.count, m4);
      if (f.flash > 0) c4.setRGB(2, 2, 2);
      else c4.setHex(k.color);
      p.core.setColorAt(p.count, c4);
      p.count++;
    }
    for (const p of this.pools) {
      p.core.count = p.count;
      p.core.instanceMatrix.needsUpdate = true;
      if (p.core.instanceColor) p.core.instanceColor.needsUpdate = true;
      if (p.wire) p.wire.count = p.count;
    }
  }

  dispose(): void {
    this.disposed = true;
    this.scene.remove(this.group);
    for (const p of this.pools) {
      p.geo.dispose();
      p.core.dispose();
      // The wire mesh shares the core's buffers, which were freed above.
    }
    this.glass.dispose();
    this.wireMat?.dispose();
  }
}
