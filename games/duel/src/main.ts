// Clockwork Duel entry. M0: a placeholder dusk clock face wired to the core loop, input, audio and PWA toast.
import * as THREE from 'three';
import { CORE_VERSION, FIXED_DT, FixedLoop, emptyInput, type InputFrame } from '@arena/core';
import { InputManager, SFX, SynthAudio, runRafLoop, setupUpdateToast } from '@arena/core/platform';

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

scene.add(new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 0.4, 64), new THREE.MeshStandardMaterial({ color: 0xe8d9b0, roughness: 0.8 })));

const pivot = new THREE.Group();
const hand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 6), new THREE.MeshStandardMaterial({ color: 0xb08a3c, metalness: 0.6, roughness: 0.35 }));
hand.position.set(0, 0.35, -3);
pivot.add(hand);
scene.add(pivot);

const marker = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff8cb4 }));
marker.position.y = 0.6;
scene.add(marker);

function resize(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const input = new InputManager({ mouseTarget: renderer.domElement });
const audio = new SynthAudio();
audio.unlockOnFirstGesture();

let ticks = 0;
let last: InputFrame = emptyInput();
let prevX = 0;
let prevZ = 0;
let mx = 0;
let mz = 0;
const loop = new FixedLoop(() => {
  last = input.poll();
  prevX = mx;
  prevZ = mz;
  mx = Math.max(-7, Math.min(7, mx + last.moveX * 6 * FIXED_DT));
  mz = Math.max(-7, Math.min(7, mz + last.moveZ * 6 * FIXED_DT));
  if (last.pressed.strike) audio.play(SFX.swing());
  if (last.pressed.guard) audio.play(SFX.deflect());
  ticks++;
});
runRafLoop(loop, (alpha) => {
  marker.position.x = prevX + (mx - prevX) * alpha;
  marker.position.z = prevZ + (mz - prevZ) * alpha;
  pivot.rotation.y = -ticks * FIXED_DT * 0.2;
  input.touch.setMeter('time', (ticks % 240) / 240);
  renderer.render(scene, camera);
});

if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => setupUpdateToast({ register: registerSW, canShowNow: () => true }));
}

declare global {
  interface Window {
    __duel?: {
      ready: boolean;
      coreVersion: string;
      ticks: () => number;
      lastInput: () => InputFrame;
      audioState: () => string;
      touchVisible: () => boolean;
    };
  }
}
window.__duel = {
  ready: true,
  coreVersion: CORE_VERSION,
  ticks: () => ticks,
  lastInput: () => last,
  audioState: () => audio.state,
  touchVisible: () => input.touch.visible,
};
