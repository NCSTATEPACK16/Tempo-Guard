import * as THREE from 'three';
import type { Telegraph } from '../sim/combat/types';

export interface TelegraphStyle {
  /** Normal (blockable) colour. */
  color: number;
  /** Unblockable colour. */
  danger: number;
  /** Ground height. */
  y: number;
  /** Outline/background opacity; the fill is brighter. */
  opacity: number;
}

const DEFAULT_STYLE: TelegraphStyle = { color: 0xffb347, danger: 0xff2a2a, y: 0.03, opacity: 0.18 };

const VERT = `varying vec2 vLocal;
void main() { vLocal = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Shapes live in the XY plane of a unit quad (scaled to range); rotated flat onto the ground.
const FRAG = `uniform vec3 uColor; uniform float uOpacity; uniform float uProgress; uniform int uShape; uniform float uArc; uniform float uWidth;
varying vec2 vLocal;
void main() {
  float r = length(vLocal);
  float inside = 0.0; float along = 0.0;
  if (uShape == 0) { inside = step(r, 1.0); along = r; }
  else if (uShape == 1) { float c = r > 0.0001 ? vLocal.y / r : 1.0; inside = step(r, 1.0) * step(uArc, c); along = r; }
  else { inside = step(abs(vLocal.x), uWidth * 0.5) * step(0.0, vLocal.y) * step(vLocal.y, 1.0); along = vLocal.y; }
  if (inside < 0.5) discard;
  float edge = uShape == 2 ? 0.0 : smoothstep(0.93, 1.0, r);
  float fill = step(along, uProgress);
  float front = smoothstep(uProgress - 0.04, uProgress, along) * fill;
  float a = uOpacity + fill * 0.32 + front * 0.35 + edge * 0.5;
  gl_FragColor = vec4(uColor, a);
}`;

/** Pooled ground decals for sim telegraphs: circle, sector or line, with a fill that tracks progress. */
export class TelegraphView {
  readonly group = new THREE.Group();
  private readonly geo = new THREE.PlaneGeometry(2, 2);
  private readonly pool: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private readonly style: TelegraphStyle;

  constructor(parent: THREE.Object3D, style: Partial<TelegraphStyle> = {}) {
    this.style = { ...DEFAULT_STYLE, ...style };
    this.geo.translate(0, 0, 0);
    parent.add(this.group);
  }

  get active(): number {
    return this.pool.filter((m) => m.visible).length;
  }

  private mesh(i: number): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
    let m = this.pool[i];
    if (!m) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uColor: { value: new THREE.Color() },
          uOpacity: { value: this.style.opacity },
          uProgress: { value: 0 },
          uShape: { value: 0 },
          uArc: { value: 0 },
          uWidth: { value: 0 },
        },
      });
      m = new THREE.Mesh(this.geo, mat);
      m.rotation.order = 'YXZ';
      m.renderOrder = 2;
      this.group.add(m);
      this.pool.push(m);
    }
    return m;
  }

  /** Draw this frame's telegraphs (from `Combat.telegraphs()`); unused meshes hide. */
  update(list: readonly Telegraph[]): void {
    list.forEach((t, i) => {
      const m = this.mesh(i);
      const u = m.material.uniforms;
      m.visible = true;
      m.position.set(t.x, this.style.y + i * 0.001, t.z);
      // Plane XY → ground XZ, local +Y pointing along the foe's facing.
      m.rotation.set(-Math.PI / 2, t.facing + Math.PI, 0);
      const s = t.range;
      m.scale.set(t.shape === 'line' ? s : s, s, 1);
      (u.uColor as { value: THREE.Color }).value.set(t.unblockable ? this.style.danger : this.style.color);
      (u.uProgress as { value: number }).value = t.progress;
      (u.uShape as { value: number }).value = t.shape === 'circle' ? 0 : t.shape === 'sector' ? 1 : 2;
      (u.uArc as { value: number }).value = t.arc;
      (u.uWidth as { value: number }).value = t.shape === 'line' ? t.width / Math.max(0.001, s) : 0;
    });
    for (let i = list.length; i < this.pool.length; i++) (this.pool[i] as THREE.Mesh).visible = false;
  }

  dispose(): void {
    for (const m of this.pool) m.material.dispose();
    this.geo.dispose();
    this.group.removeFromParent();
  }
}
