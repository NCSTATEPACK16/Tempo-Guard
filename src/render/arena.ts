import * as THREE from 'three';

import { ARENA_HALF_SIZE, PILLARS } from '../sim/arena';

export { ARENA_HALF_SIZE };

export interface Torch {
  flame: THREE.Mesh;
  light: THREE.PointLight;
  phase: number;
}

export interface Arena {
  group: THREE.Group;
  torches: Torch[];
  runeRing: THREE.Mesh;
  innerRune: THREE.Mesh;
  stars: THREE.Points;
}

/**
 * Builds the SNES-inspired Sky Temple Courtyard arena:
 * checkered stone floor, glowing chrono rune center, perimeter walls,
 * 4 tactical pillars (with collision cylinders), and flickering torches.
 */
export function buildArena(scene: THREE.Scene): Arena {
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const arenaSize = ARENA_HALF_SIZE * 2;

  // Checkerboard procedural canvas texture for crisp SNES stone tiles
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  const tiles = 8;
  const step = canvas.width / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const dark = (x + y) % 2 === 0;
      ctx.fillStyle = dark ? '#242942' : '#2d3352';
      ctx.fillRect(x * step, y * step, step, step);
      ctx.strokeStyle = '#181c30';
      ctx.lineWidth = 3;
      ctx.strokeRect(x * step, y * step, step, step);
    }
  }

  const floorTex = new THREE.CanvasTexture(canvas);
  floorTex.colorSpace = THREE.SRGBColorSpace;
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(4, 4);

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(arenaSize, 1.0, arenaSize),
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.85,
      metalness: 0.08,
    })
  );
  floor.position.y = -0.5;
  floor.receiveShadow = true;
  worldGroup.add(floor);

  // Glowing Chrono Rune Circle in center
  const runeRing = new THREE.Mesh(
    new THREE.RingGeometry(3.2, 3.55, 48),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
    })
  );
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.02;
  worldGroup.add(runeRing);

  const innerRune = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.65, 6),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
    })
  );
  innerRune.rotation.x = -Math.PI / 2;
  innerRune.position.y = 0.025;
  worldGroup.add(innerRune);

  // Perimeter Stone Border + Corner Battlements
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1e2238, roughness: 0.8, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.25 });

  const wallThickness = 1.2;
  const wallHeight = 1.4;
  const borderSpecs: [number, number, number, number][] = [
    [0, -ARENA_HALF_SIZE - wallThickness / 2, arenaSize + wallThickness * 2, wallThickness],
    [0, ARENA_HALF_SIZE + wallThickness / 2, arenaSize + wallThickness * 2, wallThickness],
    [-ARENA_HALF_SIZE - wallThickness / 2, 0, wallThickness, arenaSize],
    [ARENA_HALF_SIZE + wallThickness / 2, 0, wallThickness, arenaSize],
  ];

  for (const [x, z, w, d] of borderSpecs) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallHeight, d), wallMat);
    wall.position.set(x, wallHeight / 2 - 0.1, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    worldGroup.add(wall);
  }

  // 4 Tactical Pillars
  const torches: Torch[] = [];

  for (const { x: px, z: pz } of PILLARS) {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0, pz);

    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 1.7), trimMat);
    base.position.y = 0.225;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 2.5, 8), wallMat);
    col.position.y = 1.5;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.35, 1.5), trimMat);
    cap.position.y = 2.85;

    // Brazier Flame on top
    const flame = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshBasicMaterial({ color: 0xfb923c })
    );
    flame.position.y = 3.35;

    const torchLight = new THREE.PointLight(0xf97316, 4.5, 11, 1.6);
    torchLight.position.y = 3.6;

    pGroup.add(base, col, cap, flame, torchLight);
    pGroup.traverse((c) => {
      if ((c as THREE.Mesh).isMesh && c !== flame) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });
    worldGroup.add(pGroup);

    torches.push({ flame, light: torchLight, phase: Math.random() * Math.PI * 2 });
  }

  // Floating Starfield / Void Backdrop
  const starCount = 320;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 90;
    starPos[i * 3 + 1] = (Math.random() - 0.7) * 35 - 3;
    starPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.22, transparent: true, opacity: 0.75 })
  );
  worldGroup.add(stars);

  return {
    group: worldGroup,
    torches,
    runeRing,
    innerRune,
    stars,
  };
}
