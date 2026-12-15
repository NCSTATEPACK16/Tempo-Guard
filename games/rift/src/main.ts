/**
 * Neon Rift entry.
 *
 * Views (`?view=`):
 * - `attract` (default): the title vista, cycling the three sector looks behind the logo.
 * - `env` (dev): the environment viewer. Keys 1/2/3 switch sector, V toggles the camera, O toggles
 *   Overdrive, M toggles reduced motion, P fires a pulse.
 * - `swarm` (dev): the stub swarm at `?foes=N` (default 400; `?foes` works in every view) with the perf overlay.
 * Dev views need `?dev` in production builds. `?tier=phone|tablet|desktop` forces a render tier;
 * `?test` stops the loop from pausing on hidden pages.
 */
import { CORE_VERSION, FIXED_DT, FixedLoop } from '@arena/core';
import { SECTORS } from './data/sectors';
import { RiftEnvironment } from './render/environment';
import { HeroModel } from './render/hero';
import { PerfMeter } from './render/perf';
import { PostFx } from './render/post';
import { createStage, detectTier, placeCamera, type CameraMode } from './render/stage';
import { SwarmRenderer } from './render/swarm';
import { StubSwarm } from './sim/stubSwarm';
import { mountDevPanel, mountPerfOverlay, mountTitle } from './dev/overlay';

type View = 'attract' | 'env' | 'swarm';

const params = new URLSearchParams(location.search);
const devAllowed = import.meta.env.DEV || params.has('dev');
const requested = params.get('view');
const view: View = devAllowed && (requested === 'env' || requested === 'swarm') ? requested : 'attract';
const TEST = params.has('test');
const reducedMotion = params.has('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;

const tier = detectTier(location.search);
const stage = createStage(tier);
const { renderer, scene, camera } = stage;
renderer.info.autoReset = false;

const post = new PostFx(renderer, scene, camera, tier);
stage.onResize((w, h) => post.setSize(w, h, renderer.getPixelRatio()));

const env = new RiftEnvironment(scene, tier);
env.reducedMotion = reducedMotion;
const hero = new HeroModel(scene);
const swarmView = new SwarmRenderer(scene, tier);

const foeParam = params.get('foes');
const foeTarget = foeParam !== null ? Math.max(0, Number(foeParam) || 0) : view === 'swarm' ? 400 : view === 'env' ? 40 : 28;
const sim = new StubSwarm({ seed: 7, target: foeTarget, heroLoop: view === 'attract' ? 0 : 6 });

let camMode: CameraMode = view === 'attract' ? 'vista' : 'play';
let sector = 0;
let overdrive = false;
let pulse = 0;
let attractClock = 0;

const loop = new FixedLoop(() => sim.step());
const perf = new PerfMeter();
let paused = false;
let last = -1;

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !TEST) paused = true;
  else if (!document.hidden) paused = false;
  last = -1;
});

function setSector(i: number, seconds = 2.5): void {
  sector = Math.max(0, Math.min(SECTORS.length - 1, i));
  env.setSector(sector, seconds);
  title?.setSector(SECTORS[sector]!.name);
}

function frame(now: number): void {
  const t0 = performance.now();
  const dt = last < 0 ? FIXED_DT : Math.min(0.25, (now - last) / 1000);
  last = now;
  renderer.info.reset();
  let alpha = 1;
  if (!paused) alpha = loop.advance(dt).alpha;

  if (view === 'attract') {
    attractClock += dt;
    if (attractClock > 9) {
      attractClock = 0;
      setSector((sector + 1) % SECTORS.length);
    }
  }
  if (pulse > 0) {
    pulse += dt * 30;
    if (pulse > 40) pulse = 0;
  }
  env.setPulse(pulse);

  const h = sim.hero;
  const hx = h.prevX + (h.x - h.prevX) * alpha;
  const hz = h.prevZ + (h.z - h.prevZ) * alpha;
  placeCamera(camera, camMode, hx, hz, stage.size.w / stage.size.h, tier.id === 'phone');
  env.update(dt, hx, hz, camera);
  hero.update(hx, hz, h.facing, dt);
  swarmView.update(sim.world.entities, alpha, dt);
  post.bloom.strength = env.state.look.bloom;
  post.render(dt);
  perf.frame(now, performance.now() - t0);
  perfOverlay?.update(perf.sample(), swarmView.total, renderer.info.render.calls);
}

const title = view === 'attract' ? mountTitle(SECTORS[0]!.name) : null;
const perfOverlay = view === 'swarm' || params.has('perf') ? mountPerfOverlay() : null;
if (view === 'env') {
  mountDevPanel({
    sectors: SECTORS.map((s) => s.name),
    onSector: (i) => setSector(i),
    onCamera: () => (camMode = camMode === 'play' ? 'vista' : 'play'),
    onOverdrive: () => env.setOverdrive((overdrive = !overdrive)),
    onMotion: () => (env.reducedMotion = !env.reducedMotion),
    onPulse: () => (pulse = 0.01),
  });
}

renderer.setAnimationLoop(frame);

declare global {
  interface Window {
    __rift?: {
      ready: boolean;
      view: View;
      tier: string;
      coreVersion: string;
      ticks: () => number;
      /** Advance the sim synchronously by `sec` seconds of fixed ticks. */
      step: (sec: number) => void;
      perf: () => ReturnType<PerfMeter['sample']>;
      resetPerf: () => void;
      setSector: (i: number, seconds?: number) => void;
      env: () => RiftEnvironment['state'];
      swarm: () => { simFoes: number; drawn: number; overflow: number; drawCalls: number; counts: Record<string, number> };
      gpu: () => { geometries: number; textures: number; programs: number; calls: number; triangles: number };
      bloomSize: () => { w: number; h: number };
    };
  }
}

window.__rift = {
  ready: false,
  view,
  tier: tier.id,
  coreVersion: CORE_VERSION,
  ticks: () => sim.world.tick,
  step: (sec) => {
    const n = Math.round(sec / FIXED_DT);
    for (let i = 0; i < n; i++) sim.step();
  },
  perf: () => perf.sample(),
  resetPerf: () => perf.reset(),
  setSector,
  env: () => env.state,
  swarm: () => ({ simFoes: sim.foeCount, drawn: swarmView.total, overflow: swarmView.overflow, drawCalls: swarmView.drawCalls, counts: swarmView.counts() }),
  gpu: () => ({
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    programs: renderer.info.programs?.length ?? 0,
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
  }),
  bloomSize: () => ({ ...post.bloomSize }),
};

void Promise.allSettled([hero.loadModel(), swarmView.loadModels()]).then(() => {
  if (window.__rift) window.__rift.ready = true;
});
