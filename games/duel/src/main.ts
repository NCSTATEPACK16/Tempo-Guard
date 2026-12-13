// Clockwork Duel entry. Slice 1: a placeholder dusk scene proving the three.js + @arena/core wiring.
import * as THREE from 'three';
import { CORE_VERSION, FIXED_DT } from '@arena/core';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a1638);
scene.fog = new THREE.Fog(0x2a1638, 12, 40);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.set(0, 9, 11);
camera.lookAt(0, 0, 0);

scene.add(new THREE.HemisphereLight(0xffd9a0, 0x3a2050, 1.2));
const key = new THREE.DirectionalLight(0xffc27a, 2);
key.position.set(5, 10, 4);
scene.add(key);

const faceGeo = new THREE.CylinderGeometry(8, 8, 0.4, 64);
const faceMat = new THREE.MeshStandardMaterial({ color: 0xe8d9b0, roughness: 0.8 });
scene.add(new THREE.Mesh(faceGeo, faceMat));

const handGeo = new THREE.BoxGeometry(0.3, 0.2, 6);
const handMat = new THREE.MeshStandardMaterial({ color: 0xb08a3c, metalness: 0.6, roughness: 0.35 });
const hand = new THREE.Mesh(handGeo, handMat);
hand.position.y = 0.35;
const pivot = new THREE.Group();
pivot.add(hand);
hand.position.z = -3;
scene.add(pivot);

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

let ticks = 0;
let acc = 0;
let last = performance.now();
renderer.setAnimationLoop((now: number) => {
  acc += Math.min(0.25, (now - last) / 1000);
  last = now;
  while (acc >= FIXED_DT) {
    ticks++;
    acc -= FIXED_DT;
  }
  pivot.rotation.y = -ticks * FIXED_DT * 0.2;
  renderer.render(scene, camera);
});

declare global {
  interface Window {
    __duel?: { ready: boolean; coreVersion: string; ticks: () => number };
  }
}
window.__duel = { ready: true, coreVersion: CORE_VERSION, ticks: () => ticks };
