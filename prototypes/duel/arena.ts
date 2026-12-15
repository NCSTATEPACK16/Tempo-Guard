import * as THREE from 'three';
import { canvasTex, toonRamp } from '../shared/fx';

export const ARENA_R = 11;

/** Extruded cog wheel. */
export function cog(r: number, teeth: number, depth: number, hole = 0.35): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const inner = r * 0.84;
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2;
    const a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2;
    const rr = i % 2 === 0 ? r : inner;
    const fn = i === 0 ? 'moveTo' : 'lineTo';
    s[fn](Math.cos(a0 + 0.04) * rr, Math.sin(a0 + 0.04) * rr);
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

export interface Arena {
  group: THREE.Group;
  gears: THREE.Mesh[];
  hourHand: THREE.Object3D;
  minuteHand: THREE.Object3D;
  pendulum: THREE.Object3D;
  ramp: THREE.Texture;
  update(t: number, dt: number): void;
}

export function buildArena(scene: THREE.Scene, phone: boolean): Arena {
  const group = new THREE.Group();
  scene.add(group);
  const ramp = toonRamp([90, 170, 255]);

  // sky: painted dusk gradient dome
  const sky = canvasTex(4, 256, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#2a1638');
    gr.addColorStop(0.45, '#8a3b4a');
    gr.addColorStop(0.7, '#e88a4a');
    gr.addColorStop(1, '#ffd79a');
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 256);
  });
  sky.wrapS = sky.wrapT = THREE.ClampToEdgeWrapping;
  sky.repeat.set(1, 1);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.rotation.x = Math.PI;
  group.add(dome);

  // clock face floor
  const face = canvasTex(1024, 1024, (g) => {
    const c = 512;
    const gr = g.createRadialGradient(c, c, 80, c, c, 512);
    gr.addColorStop(0, '#e9d3a6');
    gr.addColorStop(0.75, '#d6b47c');
    gr.addColorStop(1, '#a8743e');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 1024);
    // engraved rings
    g.strokeStyle = 'rgba(120, 70, 30, 0.55)';
    for (const [r, w] of [[500, 10], [470, 3], [380, 4], [200, 3], [60, 6]] as const) {
      g.lineWidth = w;
      g.beginPath();
      g.arc(c, c, r, 0, Math.PI * 2);
      g.stroke();
    }
    // minute ticks
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const big = i % 5 === 0;
      g.lineWidth = big ? 9 : 3;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 470, c + Math.sin(a) * 470);
      g.lineTo(c + Math.cos(a) * (big ? 420 : 445), c + Math.sin(a) * (big ? 420 : 445));
      g.stroke();
    }
    // roman numerals
    const nums = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    g.fillStyle = '#5a2f14';
    g.font = 'bold 64px Georgia, serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    nums.forEach((n, i) => {
      const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
      g.save();
      g.translate(c + Math.cos(a) * 340, c + Math.sin(a) * 340);
      g.rotate(a + Math.PI / 2);
      g.fillText(n, 0, 0);
      g.restore();
    });
    // filigree
    g.strokeStyle = 'rgba(150, 90, 40, 0.35)';
    g.lineWidth = 2;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath();
      g.ellipse(c + Math.cos(a) * 260, c + Math.sin(a) * 260, 50, 18, a, 0, Math.PI * 2);
      g.stroke();
    }
    // age speckle
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(110, 60, 20, ${Math.random() * 0.08})`;
      g.fillRect(Math.random() * 1024, Math.random() * 1024, 2 + Math.random() * 6, 2 + Math.random() * 6);
    }
  });
  face.wrapS = face.wrapT = THREE.ClampToEdgeWrapping;
  face.repeat.set(1, 1);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 0.6, 72), new THREE.MeshToonMaterial({ map: face, gradientMap: ramp }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const brass = new THREE.MeshToonMaterial({ color: 0xd99a3c, gradientMap: ramp });
  const darkBrass = new THREE.MeshToonMaterial({ color: 0x7a4b1e, gradientMap: ramp });
  const steel = new THREE.MeshToonMaterial({ color: 0x5b5f6e, gradientMap: ramp });

  const rim = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R + 0.7, 0.42, 10, 96), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.1;
  group.add(rim);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 1.1, ARENA_R + 2.4, 3.5, 64, 1, true), darkBrass);
  plinth.position.y = -1.75;
  group.add(plinth);

  // clock hands lying on the face (decor; the minute hand becomes a boss hazard)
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
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    return g;
  };
  const hourHand = new THREE.Object3D();
  const hh = new THREE.Mesh(handGeo(5.5, 0.5), steel);
  hourHand.add(hh);
  hourHand.position.y = 0.02;
  group.add(hourHand);
  const minuteHand = new THREE.Object3D();
  const mh = new THREE.Mesh(handGeo(9.2, 0.32), steel);
  mh.position.y = 0.06;
  minuteHand.add(mh);
  group.add(minuteHand);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 0.3, 24), brass);
  hub.position.y = 0.15;
  group.add(hub);

  // background gears, half-sunk behind the arena
  const gears: THREE.Mesh[] = [];
  const gearSpec: [number, number, number, number, number, number][] = [
    // r, teeth, x, y, z, speed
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

  // brass pillars with glowing lamps around the rim
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc46b, toneMapped: false });
  const pillarGeo = new THREE.CylinderGeometry(0.32, 0.4, 3.2, 10);
  const capGeo = new THREE.SphereGeometry(0.42, 12, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * (ARENA_R + 1.4);
    const z = Math.sin(a) * (ARENA_R + 1.4);
    const p = new THREE.Mesh(pillarGeo, darkBrass);
    p.position.set(x, 1.4, z);
    group.add(p);
    const lamp = new THREE.Mesh(capGeo, lampMat);
    lamp.position.set(x, 3.15, z);
    group.add(lamp);
  }

  // pendulum swinging behind the arena
  const pendulum = new THREE.Object3D();
  pendulum.position.set(0, 18, -20);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 14, 6), steel);
  rod.position.y = -7;
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.5, 32), brass);
  bob.rotation.x = Math.PI / 2;
  bob.position.y = -14.5;
  pendulum.add(rod, bob);
  group.add(pendulum);

  // floating dust motes (cheap points)
  const motes = new THREE.BufferGeometry();
  const mp = new Float32Array(300 * 3);
  for (let i = 0; i < 300; i++) mp.set([(Math.random() - 0.5) * 40, Math.random() * 10, (Math.random() - 0.5) * 40], i * 3);
  motes.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const dust = new THREE.Points(motes, new THREE.PointsMaterial({ color: 0xffe2a8, size: 0.08, transparent: true, opacity: 0.7, depthWrite: false }));
  group.add(dust);

  return {
    group, gears, hourHand, minuteHand, pendulum, ramp,
    update(t: number, dt: number): void {
      for (const g of gears) g.rotateZ((g.userData.speed as number) * dt);
      pendulum.rotation.z = Math.sin(t * 1.1) * 0.35;
      hourHand.rotation.y = -t * 0.01;
      dust.rotation.y = t * 0.02;
    },
  };
}
