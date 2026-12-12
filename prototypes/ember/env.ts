import * as THREE from 'three';
import { canvasTex } from '../shared/fx';
import { bakeRig, type BakedRig } from '../shared/rig';

export const RW = 9; // half width (x)
export const RD = 6.5; // half depth (z)

/** Warm rim light injected into standard materials for a painted look. */
export function painterly(m: THREE.MeshStandardMaterial, rim = 0xffa060, strength = 0.55): THREE.MeshStandardMaterial {
  m.customProgramCacheKey = () => `painterly-${rim}-${strength}`;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
       vec3 vd = normalize(vViewPosition);
       float rimF = pow(1.0 - abs(dot(normalize(normal), vd)), 2.6);
       gl_FragColor.rgb += vec3(${((rim >> 16) & 255) / 255}, ${((rim >> 8) & 255) / 255}, ${(rim & 255) / 255}) * rimF * ${strength.toFixed(2)};
       // posterize a little for a painted feel
       gl_FragColor.rgb = floor(gl_FragColor.rgb * 9.0 + 0.5) / 9.0 * 0.35 + gl_FragColor.rgb * 0.65;`,
    );
  };
  return m;
}

function floorTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 768, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 768);
    gr.addColorStop(0, '#6d5a63');
    gr.addColorStop(1, '#8a6a58');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 768);
    // flagstones
    const rows = 9;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * -40;
      const y = (r / rows) * 768;
      const h = 768 / rows;
      while (x < 1024) {
        const w = 90 + Math.random() * 70;
        const l = 40 + Math.random() * 18;
        g.fillStyle = `hsl(${18 + Math.random() * 20}, ${14 + Math.random() * 10}%, ${l}%)`;
        g.beginPath();
        g.roundRect(x + 3, y + 3, w - 6, h - 6, 10);
        g.fill();
        // painterly strokes
        for (let k = 0; k < 6; k++) {
          g.fillStyle = `hsla(${10 + Math.random() * 40}, 30%, ${l + (Math.random() - 0.5) * 16}%, 0.25)`;
          g.beginPath();
          g.ellipse(x + Math.random() * w, y + Math.random() * h, 10 + Math.random() * 24, 4 + Math.random() * 6, Math.random() * 3, 0, Math.PI * 2);
          g.fill();
        }
        x += w;
      }
    }
    // moss & cracks
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `hsla(${85 + Math.random() * 30}, 35%, ${28 + Math.random() * 12}%, ${0.25 + Math.random() * 0.3})`;
      g.beginPath();
      g.ellipse(Math.random() * 1024, Math.random() * 768, 20 + Math.random() * 60, 10 + Math.random() * 30, Math.random() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(30, 15, 20, 0.35)';
    g.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      let x = Math.random() * 1024;
      let y = Math.random() * 768;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (Math.random() - 0.5) * 50;
        y += (Math.random() - 0.5) * 50;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // central glowing sigil
    g.strokeStyle = 'rgba(255, 150, 70, 0.35)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(512, 384, 150, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.beginPath();
      g.moveTo(512 + Math.cos(a) * 110, 384 + Math.sin(a) * 110);
      g.lineTo(512 + Math.cos(a + 0.4) * 150, 384 + Math.sin(a + 0.4) * 150);
      g.stroke();
    }
  });
}

export interface Room {
  group: THREE.Group;
  lights: THREE.PointLight[];
  flames: THREE.Vector3[];
  doors: { x: number; z: number; mesh: THREE.Group; glow: THREE.Mesh; label: HTMLDivElement | null }[];
  colliders: { x: number; z: number; r: number }[];
  dispose(): void;
}

const GRASS_N = 1600;
let grassMat: THREE.ShaderMaterial | null = null;
export function grassUniforms(): { uTime: { value: number } } | null {
  return grassMat ? (grassMat.uniforms as { uTime: { value: number } }) : null;
}

function grass(phone: boolean): THREE.InstancedMesh {
  const blade = new THREE.PlaneGeometry(0.09, 0.5, 1, 3);
  blade.translate(0, 0.25, 0);
  const pos = blade.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) * (1 - y * 1.6));
  }
  grassMat ??= new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    side: THREE.DoubleSide,
    vertexShader: `uniform float uTime; varying float vY; varying vec3 vC;
      void main(){ vY = position.y; vC = instanceColor; vec4 w = instanceMatrix * vec4(position,1.);
        vec4 ww = modelMatrix * w; float sway = sin(uTime*1.6 + ww.x*0.6 + ww.z*0.4) * 0.12 * vY * vY * 4.0;
        ww.x += sway; ww.z += sway * 0.4; gl_Position = projectionMatrix * viewMatrix * ww; }`,
    fragmentShader: `varying float vY; varying vec3 vC; void main(){ vec3 c = mix(vC * 0.45, vC * 1.25 + vec3(0.12, 0.06, 0.0), vY * 2.0); gl_FragColor = vec4(c, 1.0); }`,
  });
  const n = phone ? GRASS_N / 2 : GRASS_N;
  const m = new THREE.InstancedMesh(blade, grassMat, n);
  const mx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  let i = 0;
  while (i < n) {
    // tufts hug the walls and corners
    const edge = Math.random();
    let x: number;
    let z: number;
    if (edge < 0.5) {
      x = (Math.random() * 2 - 1) * RW;
      z = (Math.random() < 0.5 ? -1 : 1) * (RD - Math.random() * 1.6);
    } else {
      x = (Math.random() < 0.5 ? -1 : 1) * (RW - Math.random() * 1.8);
      z = (Math.random() * 2 - 1) * RD;
    }
    for (let k = 0; k < 6 && i < n; k++, i++) {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI);
      const s = 0.6 + Math.random() * 0.9;
      mx.compose(new THREE.Vector3(x + (Math.random() - 0.5) * 0.6, 0, z + (Math.random() - 0.5) * 0.6), q, new THREE.Vector3(s, s, s));
      m.setMatrixAt(i, mx);
      m.setColorAt(i, c.setHSL(0.18 + Math.random() * 0.08, 0.45, 0.32 + Math.random() * 0.12));
    }
  }
  m.frustumCulled = false;
  return m;
}

export interface Base {
  group: THREE.Group;
}

/** Static platform, cliff and grass: built once, shared by every room. */
export function buildBase(scene: THREE.Scene, phone: boolean): Base {
  const group = new THREE.Group();
  scene.add(group);
  const floorMat = painterly(new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.95 }), 0x000000, 0);
  const side = painterly(new THREE.MeshStandardMaterial({ color: 0x5a4048, roughness: 1 }));
  const top = new THREE.Mesh(new THREE.BoxGeometry(RW * 2 + 1.2, 0.6, RD * 2 + 1.2), [side, side, floorMat, floorMat, side, side]);
  top.position.y = -0.3;
  top.receiveShadow = true;
  group.add(top);
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(RW * 1.05, RW * 0.4, 7, 7, 1), painterly(new THREE.MeshStandardMaterial({ color: 0x3a2a34, roughness: 1, flatShading: true })));
  cliff.scale.z = RD / RW;
  cliff.position.y = -4;
  group.add(cliff);
  group.add(grass(phone));
  return { group };
}

const holders = new Map<string, THREE.Group>();
function holderFor(props: THREE.Object3D, name: string): THREE.Group | null {
  let h = holders.get(name);
  if (!h) {
    const src = props.getObjectByName(name);
    if (!src) return null;
    h = new THREE.Group();
    h.add(src.clone(true));
    holders.set(name, h);
  }
  return h;
}

export function buildRoom(scene: THREE.Scene, props: THREE.Object3D, mats: { body: THREE.Material; glow: THREE.Material }, phone: boolean, seed: number, doorCount: number): Room {
  const group = new THREE.Group();
  scene.add(group);
  const disposables: { dispose(): void }[] = [];
  // props around the border, never in the fighting space
  const rng = mulberry(seed);
  const colliders: Room['colliders'] = [];
  const lights: THREE.PointLight[] = [];
  const flames: THREE.Vector3[] = [];
  const place = (name: string, x: number, z: number, rot = 0, s = 1, solid = 0.6): void => {
    const holder = holderFor(props, name);
    if (!holder) return;
    const r = bakeRig(holder, `prop-${name}`, { body: mats.body, glow: mats.glow, shadows: true }) as BakedRig;
    r.root.position.set(x, 0, z);
    r.root.rotation.y = rot;
    r.root.scale.setScalar(s);
    group.add(r.root);
    if (solid) colliders.push({ x, z, r: solid * s });
    if (name === 'Prop_Brazier' || name === 'Prop_Lantern') {
      flames.push(new THREE.Vector3(x, name === 'Prop_Brazier' ? 1.45 * s : 1.8 * s, z));
    }
  };
  // corners: pillars & statues
  const corners: [number, number][] = [[-RW + 0.6, -RD + 0.6], [RW - 0.6, -RD + 0.6], [-RW + 0.6, RD - 0.6], [RW - 0.6, RD - 0.6]];
  corners.forEach(([x, z], i) => place(rng() < 0.5 ? 'Prop_Pillar' : i < 2 ? 'Prop_Statue' : 'Prop_Broken', x, z, rng() * 6, 1, 0.7));
  // braziers at mid sides (light sources)
  const braziers: [number, number][] = [[-RW + 0.7, 0], [RW - 0.7, 0]];
  for (const [x, z] of braziers) place('Prop_Brazier', x, z, 0, 1, 0.5);
  // scattered rocks / broken pillars / lanterns along the edges
  for (let i = 0; i < 7; i++) {
    const side = Math.floor(rng() * 4);
    const t = rng() * 2 - 1;
    const x = side < 2 ? t * (RW - 2) : (side === 2 ? -1 : 1) * (RW - 0.5);
    const z = side < 2 ? (side === 0 ? -1 : 1) * (RD - 0.5) : t * (RD - 2);
    if (side === 0 && Math.abs(x) < 4.5) continue; // keep door lane free
    const pick = rng();
    place(pick < 0.4 ? 'Prop_Rock' : pick < 0.7 ? 'Prop_Lantern' : 'Prop_Broken', x, z, rng() * 6, 0.7 + rng() * 0.4, pick < 0.7 ? 0.5 : 0.6);
  }
  // mid-arena obstacles for cover (1-2)
  const mids = 1 + Math.floor(rng() * 2);
  for (let i = 0; i < mids; i++) {
    const x = (rng() < 0.5 ? -1 : 1) * (2.5 + rng() * 3);
    const z = (rng() - 0.5) * 5;
    place(rng() < 0.5 ? 'Prop_Broken' : 'Prop_Pillar', x, z, rng() * 6, 0.85, 0.55);
  }
  // point lights: 2 on phone, 3 otherwise
  for (const f of flames.slice(0, phone ? 2 : 3)) {
    const l = new THREE.PointLight(0xff8a3a, 14, 9, 1.6);
    l.position.copy(f).add(new THREE.Vector3(0, 0.3, 0));
    group.add(l);
    lights.push(l);
  }

  // doors (arches) on the north edge, shown after the room is cleared
  const doors: Room['doors'] = [];
  const xs = doorCount === 1 ? [0] : [-3.2, 3.2];
  for (const x of xs) {
    const holder = holderFor(props, 'Prop_Arch') as THREE.Group;
    const r = bakeRig(holder, 'prop-arch', { body: mats.body, glow: mats.glow });
    r.root.position.set(x, 0, -RD - 0.2);
    r.root.scale.setScalar(0.9);
    group.add(r.root);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.6), glowMat);
    glow.position.set(x, 1.3, -RD - 0.2);
    group.add(glow);
    disposables.push(glowMat, glow.geometry);
    doors.push({ x, z: -RD, mesh: r.root, glow, label: null });
  }

  return {
    group, lights, flames, doors, colliders,
    dispose(): void {
      scene.remove(group);
      for (const d of disposables) d.dispose();
      for (const d of doors) d.label?.remove();
    },
  };
}

export function mulberry(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Dusk sky dome with a low sun and painted cloud bands. */
export function sky(scene: THREE.Scene): THREE.Mesh {
  const tex = canvasTex(512, 512, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#1b1838');
    gr.addColorStop(0.35, '#4a2a55');
    gr.addColorStop(0.55, '#c0566a');
    gr.addColorStop(0.68, '#f39a5a');
    gr.addColorStop(0.8, '#ffd08a');
    gr.addColorStop(1, '#2a1830');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(${200 + Math.random() * 55}, ${110 + Math.random() * 60}, ${110 + Math.random() * 40}, ${0.12 + Math.random() * 0.15})`;
      g.beginPath();
      g.ellipse(Math.random() * 512, 200 + Math.random() * 180, 60 + Math.random() * 120, 6 + Math.random() * 10, 0, 0, Math.PI * 2);
      g.fill();
    }
    const sg = g.createRadialGradient(256, 360, 4, 256, 360, 70);
    sg.addColorStop(0, 'rgba(255, 240, 200, 1)');
    sg.addColorStop(0.4, 'rgba(255, 190, 120, 0.7)');
    sg.addColorStop(1, 'rgba(255, 150, 90, 0)');
    g.fillStyle = sg;
    g.fillRect(150, 260, 220, 200);
  });
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1, 1);
  const m = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.rotation.y = Math.PI;
  scene.add(m);
  // painted sea of cloud far below the shrine
  const cloudTex = canvasTex(512, 512, (g) => {
    g.fillStyle = '#d88a8a';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 20 + Math.random() * 60;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const warm = Math.random() < 0.5;
      gr.addColorStop(0, warm ? 'rgba(255, 196, 150, 0.55)' : 'rgba(150, 110, 170, 0.45)');
      gr.addColorStop(1, 'rgba(255, 180, 150, 0)');
      g.fillStyle = gr;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, 6);
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ map: cloudTex, fog: true }));
  clouds.rotation.x = -Math.PI / 2;
  clouds.position.y = -14;
  scene.add(clouds);
  // floating islands far below/behind
  const isl = new THREE.MeshStandardMaterial({ color: 0x3a2a3a, flatShading: true, roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const r = 1.5 + Math.random() * 3;
    const isle = new THREE.Mesh(new THREE.ConeGeometry(r, r * 2.4, 6), isl);
    isle.rotation.x = Math.PI;
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
    isle.position.set(Math.cos(a) * (28 + Math.random() * 20), -6 - Math.random() * 10, Math.sin(a) * (28 + Math.random() * 16));
    scene.add(isle);
  }
  return m;
}
