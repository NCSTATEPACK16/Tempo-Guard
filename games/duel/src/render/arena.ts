import * as THREE from 'three';
import type { DisposeTracker } from '@arena/core/render';
import { DUEL } from '../sim/tuning';

export const ARENA_R = 11;

/** Canvas texture (render-only helper). */
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d') as CanvasRenderingContext2D);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Extruded, bevelled cog wheel with spoke holes. */
export function cog(r: number, teeth: number, depth: number, hole = 0.35): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const inner = r * 0.84;
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2;
    const a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : inner;
    if (i === 0) s.moveTo(Math.cos(a0 + 0.04) * rr, Math.sin(a0 + 0.04) * rr);
    else s.lineTo(Math.cos(a0 + 0.04) * rr, Math.sin(a0 + 0.04) * rr);
    s.lineTo(Math.cos(a1 - 0.04) * rr, Math.sin(a1 - 0.04) * rr);
  }
  const h = new THREE.Path();
  h.absarc(0, 0, r * hole, 0, Math.PI * 2, true);
  s.holes.push(h);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const p = new THREE.Path();
    p.absarc(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.12, 0, Math.PI * 2, true);
    s.holes.push(p);
  }
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: r * 0.02, bevelThickness: r * 0.02, bevelSegments: 1, curveSegments: 6 });
}

/** Roman numeral drawn with strokes (no font needed): I, V and X only. */
function strokeNumeral(g: CanvasRenderingContext2D, text: string, h: number): void {
  const w = h * 0.42;
  const gap = h * 0.12;
  const width = [...text].reduce((a, ch) => a + (ch === 'I' ? h * 0.12 : w) + gap, -gap);
  let x = -width / 2;
  g.lineCap = 'square';
  for (const ch of text) {
    g.beginPath();
    if (ch === 'I') {
      g.moveTo(x + h * 0.06, -h / 2);
      g.lineTo(x + h * 0.06, h / 2);
      x += h * 0.12 + gap;
    } else if (ch === 'V') {
      g.moveTo(x, -h / 2);
      g.lineTo(x + w / 2, h / 2);
      g.lineTo(x + w, -h / 2);
      x += w + gap;
    } else {
      g.moveTo(x, -h / 2);
      g.lineTo(x + w, h / 2);
      g.moveTo(x + w, -h / 2);
      g.lineTo(x, h / 2);
      x += w + gap;
    }
    g.stroke();
  }
}

export const NUMERALS = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

export interface ArenaView {
  group: THREE.Group;
  minuteHand: THREE.Object3D;
  hourHand: THREE.Object3D;
  /** Minute-hand material (glows red while sweeping). */
  handMat: THREE.MeshToonMaterial;
  gateGlow: THREE.Mesh[];
  update(t: number, dt: number, s: { minuteAngle: number; hour: number; sweeping: boolean; gates: number[] }): void;
}

/** The Great Clock's face at dusk: floor, rim, hands, numeral gates, background gears, pendulum, dust. */
export function buildArena(parent: THREE.Object3D, res: DisposeTracker, ramp: THREE.Texture, phone: boolean): ArenaView {
  const group = new THREE.Group();
  parent.add(res.trackObject(group));

  const sky = canvasTex(4, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#2a1638');
    gr.addColorStop(0.45, '#8a3b4a');
    gr.addColorStop(0.7, '#e88a4a');
    gr.addColorStop(1, '#ffd79a');
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.rotation.x = Math.PI;
  group.add(dome);

  const face = canvasTex(1024, 1024, (g) => {
    const c = 512;
    const gr = g.createRadialGradient(c, c, 80, c, c, 512);
    gr.addColorStop(0, '#efdcb2');
    gr.addColorStop(0.75, '#d9b880');
    gr.addColorStop(1, '#a8743e');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(120, 70, 30, 0.55)';
    for (const [r, w] of [[500, 10], [470, 3], [380, 4], [200, 3], [60, 6]] as const) {
      g.lineWidth = w;
      g.beginPath();
      g.arc(c, c, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      g.lineWidth = big ? 9 : 3;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 470, c + Math.sin(a) * 470);
      g.lineTo(c + Math.cos(a) * (big ? 420 : 445), c + Math.sin(a) * (big ? 420 : 445));
      g.stroke();
    }
    g.strokeStyle = '#5a2f14';
    g.lineWidth = 9;
    NUMERALS.forEach((n, i) => {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      g.save();
      g.translate(c + Math.cos(a) * 340, c + Math.sin(a) * 340);
      g.rotate(a + Math.PI / 2);
      strokeNumeral(g, n, 58);
      g.restore();
    });
    g.strokeStyle = 'rgba(150, 90, 40, 0.35)';
    g.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath();
      g.ellipse(c + Math.cos(a) * 260, c + Math.sin(a) * 260, 50, 18, a, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(110, 60, 20, ${Math.random() * 0.08})`;
      g.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 6, 2 + Math.random() * 6);
    }
  });
  // Canvas y grows downward and the floor is rotated −90° about X, so canvas-up maps to world −z (XII far side).
  const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 0.6, 72), new THREE.MeshToonMaterial({ map: face, gradientMap: ramp }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const brass = new THREE.MeshToonMaterial({ color: 0xd99a3c, gradientMap: ramp });
  const darkBrass = new THREE.MeshToonMaterial({ color: 0x7a4b1e, gradientMap: ramp });
  const steel = new THREE.MeshToonMaterial({ color: 0x5b5f6e, gradientMap: ramp });
  const handMat = new THREE.MeshToonMaterial({ color: 0x4a4e5c, gradientMap: ramp });
  res.track(brass);
  res.track(darkBrass);
  res.track(steel);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R + 0.7, 0.42, 10, 96), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.1;
  group.add(rim);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 1.1, ARENA_R + 2.4, 3.5, 64, 1, true), darkBrass);
  plinth.position.y = -1.75;
  group.add(plinth);

  const handGeo = (len: number, w: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.moveTo(-w * 0.5, -0.6);
    s.lineTo(w * 0.5, -0.6);
    s.lineTo(w * 0.35, len * 0.7);
    s.lineTo(w * 1.1, len * 0.78);
    s.lineTo(0, len);
    s.lineTo(-w * 1.1, len * 0.78);
    s.lineTo(-w * 0.35, len * 0.7);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false });
    // Shape +Y → world +z after this rotation, so rotation.y = angle points the hand like a sim facing.
    g.rotateX(Math.PI / 2);
    return g;
  };
  const hourHand = new THREE.Object3D();
  hourHand.add(new THREE.Mesh(handGeo(5.5, 0.5), steel));
  hourHand.position.y = 0.12;
  group.add(hourHand);
  const minuteHand = new THREE.Object3D();
  minuteHand.add(new THREE.Mesh(handGeo(DUEL.hands.length, 0.36), handMat));
  minuteHand.position.y = 0.2;
  group.add(minuteHand);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.3, 24), brass);
  hub.position.y = 0.25;
  group.add(hub);

  // Numeral gates: a ring that lights up where a foe is about to rise.
  const gateGeo = new THREE.RingGeometry(0.55, 0.85, 28);
  const gateGlow: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const m = new THREE.Mesh(gateGeo, new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(Math.sin(a) * DUEL.gateRadius, 0.04, -Math.cos(a) * DUEL.gateRadius);
    group.add(m);
    gateGlow.push(m);
  }

  const gears: THREE.Mesh[] = [];
  const gearSpec: [number, number, number, number, number, number][] = [
    [7, 18, -12, 2, -22, 0.12],
    [4.4, 12, -2.5, 6, -26, -0.2],
    [9, 22, 13, 0, -24, -0.09],
    [3.2, 10, 6.5, 9, -28, 0.3],
    [5.5, 14, 24, 7, -12, 0.15],
    [6, 16, -24, 6, -8, -0.13],
  ];
  for (const [r, t, x, y, z, sp] of phone ? gearSpec.slice(0, 4) : gearSpec) {
    const m = new THREE.Mesh(cog(r, t, 0.8), Math.abs(sp) > 0.14 ? darkBrass : brass);
    m.position.set(x, y, z);
    m.lookAt(0, y, 0);
    m.userData.speed = sp;
    group.add(m);
    gears.push(m);
  }

  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc46b, toneMapped: false });
  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.4, 3.2, 10);
  const capGeo = new THREE.SphereGeometry(0.42, 12, 8);
  const pillars = new THREE.InstancedMesh(pillarGeo, darkBrass, 8);
  const lamps = new THREE.InstancedMesh(capGeo, lampMat, 8);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * (ARENA_R + 1.4);
    const z = Math.sin(a) * (ARENA_R + 1.4);
    pillars.setMatrixAt(i, m4.makeTranslation(x, 1.4, z));
    lamps.setMatrixAt(i, m4.makeTranslation(x, 3.15, z));
  }
  group.add(pillars, lamps);

  const pendulum = new THREE.Object3D();
  pendulum.position.set(0, 18, -20);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 14, 6), steel);
  rod.position.y = -7;
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.5, 32), brass);
  bob.rotation.x = Math.PI / 2;
  bob.position.y = -14.5;
  pendulum.add(rod, bob);
  group.add(pendulum);

  const motes = new THREE.BufferGeometry();
  const n = phone ? 150 : 300;
  const mp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) mp.set([(Math.random() - 0.5) * 40, Math.random() * 10, (Math.random() - 0.5) * 40], i * 3);
  motes.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const dust = new THREE.Points(motes, new THREE.PointsMaterial({ color: 0xffe2a8, size: 0.08, transparent: true, opacity: 0.7, depthWrite: false }));
  group.add(dust);

  return {
    group,
    minuteHand,
    hourHand,
    handMat,
    gateGlow,
    update(t, dt, s) {
      for (const g of gears) g.rotateZ((g.userData.speed as number) * dt);
      pendulum.rotation.z = Math.sin(t * 1.1) * 0.35;
      dust.rotation.y = t * 0.02;
      minuteHand.rotation.y = s.minuteAngle;
      // Hour hand points at the current hour's numeral (XII = far side, −z).
      hourHand.rotation.y = Math.PI - (s.hour / 12) * Math.PI * 2;
      handMat.emissive.setHex(s.sweeping ? (Math.floor(t * 12) % 2 ? 0x661010 : 0x300808) : 0x000000);
      gateGlow.forEach((g, i) => {
        const on = s.gates.includes(i);
        const mat = g.material as THREE.MeshBasicMaterial;
        mat.opacity = on ? 0.55 + Math.sin(t * 10) * 0.25 : Math.max(0, mat.opacity - dt * 2);
      });
    },
  };
}
