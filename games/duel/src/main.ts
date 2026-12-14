// Clockwork Duel entry: wires the pure DuelSim to the view, HUD, input and audio.
import { CORE_VERSION, FixedLoop, emptyInput, type CombatEvent, type InputFrame, type InputScript } from '@arena/core';
import { InputManager, SFX, SynthAudio, runRafLoop, setupUpdateToast, type TouchButton } from '@arena/core/platform';
import { DuelSim } from './sim/duel';
import { DUEL } from './sim/tuning';
import { DuelView } from './render/view';
import { Hud } from './ui/hud';

const params = new URLSearchParams(location.search);
/** `?test`: the sim only advances through `__duel.step`, and the tab never auto-pauses. */
const TEST = params.has('test');
const SEED = Number(params.get('seed') ?? 1) || 1;
const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
const PHONE = coarse && Math.min(screen.width, screen.height) < 600;
const REDUCED = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
document.body.dataset.tier = PHONE ? 'phone' : coarse ? 'tablet' : 'desktop';

// Prototype layout, tuned for iPhone landscape: Strike under the thumb, Guard left of it, Dash above, Time top-left of the cluster.
const BUTTONS: TouchButton[] = [
  { action: 'strike', label: 'Strike', glyph: '⚔', color: '#ffb347', size: 92, at: [64, 72] },
  { action: 'guard', label: 'Guard', glyph: '⛨', color: '#7fd3ff', size: 78, at: [168, 52] },
  { action: 'dash', label: 'Dash', glyph: '➶', color: '#b8ff8a', size: 66, at: [66, 176] },
  { action: 'time', label: 'Time', glyph: '⧗', color: '#ff9ec4', size: 58, at: [164, 146] },
];

let sim = new DuelSim(SEED);
const view = new DuelView(document.body, { phone: PHONE, reducedMotion: REDUCED });
const hud = new Hud();
const input = new InputManager({ mouseTarget: view.renderer.domElement, buttons: BUTTONS });
const audio = new SynthAudio();
audio.unlockOnFirstGesture();
window.addEventListener('resize', () => view.resize());

const help = document.createElement('div');
help.className = 'cd-help';
help.textContent = 'WASD move · J strike (hold: heavy) · K guard (tap: deflect) · L dash · I time · Esc pause';
document.body.appendChild(help);

// ------------------------------------------------------------------ training Hour (slice 7; the wave director arrives in slice 8)
const hour = 1;
let cleared = 0;
let respawnT = 1;
let deadT = -1;
let paused = false;
let last: InputFrame = emptyInput();
const pending: CombatEvent[] = [];
const stats = { deflects: 0, deathblows: 0, kills: 0, hurt: 0 };

function newRun(): void {
  sim = new DuelSim(SEED + cleared);
  deadT = -1;
  respawnT = 1;
  hud.setHour(hour, 'Training: the Cogling drills');
  hud.banner('HOUR I', 'The Great Clock has stopped');
}

function applyAssists(): void {
  const touch = input.touch.visible;
  sim.combat.assist.deflectWindowBonus = touch ? DUEL.touchDeflectBonus : 0;
  sim.combat.assist.aimCone = touch ? -1 : sim.combat.tuning.aim.cone;
}

/** One fixed tick of the game (sim plus the slice-7 training director). */
function tick(frame: InputFrame): void {
  last = frame;
  if (frame.pressed.pause && !TEST) setPaused(!paused);
  if (paused) return;
  applyAssists();
  sim.step(frame);
  for (const e of sim.drainEvents()) {
    pending.push(e);
    if (e.type === 'deflect') stats.deflects++;
    if (e.type === 'deathblow') stats.deathblows++;
    if (e.type === 'kill') stats.kills++;
    if (e.type === 'heroHurt') stats.hurt++;
  }
  if (sim.hero.state === 'dead') {
    if (deadT < 0) deadT = 0;
    deadT += 1 / 60;
    if (deadT > 2.5 && !TEST) newRun();
    return;
  }
  if (sim.combat.foes().length === 0) {
    respawnT -= 1 / 60;
    if (respawnT <= 0) {
      const n = Math.min(3, 1 + Math.floor(cleared / 2));
      for (let i = 0; i < n; i++) sim.spawn(cleared >= 3 && i === 0 ? 'duelist' : 'cogling');
      if (cleared >= 2) sim.spawn('gunner');
      cleared++;
      respawnT = 2;
    }
  }
}

const loop = new FixedLoop(() => {
  if (!TEST) tick(input.poll());
});

function setPaused(p: boolean): void {
  paused = p;
  document.querySelector('.cd-paused')?.remove();
  if (p) {
    const el = document.createElement('div');
    el.className = 'cd-paused';
    el.textContent = 'PAUSED';
    el.addEventListener('click', () => setPaused(false));
    document.body.appendChild(el);
  }
  window.dispatchEvent(new Event(p ? 'arena:menu' : 'arena:play'));
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !TEST && !paused) setPaused(true);
});

function playAudio(e: CombatEvent): void {
  switch (e.type) {
    case 'swing':
      audio.play(SFX.swing(), e.heavy ? 0.6 : 1 + Math.max(0, e.combo) * 0.12);
      if (e.heavy) audio.play(SFX.heavy());
      break;
    case 'hit':
      audio.play(SFX.hit(), e.heavy ? 0.8 : 1);
      break;
    case 'deflect':
      audio.play(SFX.deflect());
      break;
    case 'block':
    case 'projectileCut':
      audio.play(SFX.block());
      break;
    case 'heroHurt':
      audio.play(SFX.hurt());
      break;
    case 'guardBroken':
    case 'break':
      audio.play(SFX.break());
      break;
    case 'kill':
      audio.play(e.deathblow ? SFX.boom() : SFX.heavy());
      break;
    case 'dash':
      audio.play(SFX.dash());
      break;
    case 'foeWindup':
      audio.play(e.unblockable ? SFX.warn() : [{ wave: 'triangle', freq: 2093, dur: 0.07, vol: 0.05 }]);
      break;
    case 'foeFire':
      audio.play([{ wave: 'square', freq: 520, to: 260, dur: 0.12, vol: 0.08 }]);
      break;
    case 'timeStart':
      audio.play(SFX.slow());
      audio.setMusicRate(0.75);
      hud.banner('TEMPO');
      break;
    case 'timeEnd':
      audio.setMusicRate(1);
      break;
    case 'heroDeath':
      hud.banner('WOUND DOWN', 'The Last Escapement stops… for now');
      break;
  }
}

function render(alpha: number, dt: number): void {
  if (!view.ready) return;
  for (const e of pending) {
    view.onEvent(e, sim);
    playAudio(e);
  }
  pending.length = 0;
  view.render(sim, paused ? 1 : alpha, paused ? 0 : dt, hour);
  hud.update(sim.combat, view.project, view.foeScales());
  hud.setCogs(stats.kills);
  const h = sim.hero;
  const T = sim.combat.tuning;
  input.touch.setMeter('time', h.time.activeTicks > 0 ? h.time.activeTicks / T.time.durationTicks : h.time.meter / T.time.meterMax, h.time.meter >= T.time.meterMax);
  input.touch.setMeter('dash', 1 - h.dashCooldown / T.dash.cooldownTicks, false);
  help.style.display = input.touch.visible ? 'none' : '';
}

void view.load().then(() => {
  newRun();
  runRafLoop(loop, render);
});

if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => setupUpdateToast({ register: registerSW, canShowNow: () => paused || sim.hero.state === 'dead' }));
}

// ------------------------------------------------------------------ debug hook (bots, e2e)
export interface DuelDebug {
  ready: () => boolean;
  coreVersion: string;
  test: boolean;
  ticks: () => number;
  /** Advance the sim `sec` seconds (only with ?test), feeding `script(tick)` or idle input. Returns ticks run. */
  step: (sec: number, script?: InputScript) => number;
  lastInput: () => InputFrame;
  audioState: () => string;
  touchVisible: () => boolean;
  hero: () => { x: number; z: number; hp: number; maxHp: number; state: string; posture: number; meter: number };
  foes: () => { id: number; type: string; x: number; z: number; hp: number; state: string }[];
  stats: () => typeof stats & { cleared: number };
  drawCalls: () => number;
  debugAttack: (unblockable: boolean) => number;
  cueHand: () => void;
}

declare global {
  interface Window {
    __duel?: DuelDebug;
  }
}

window.__duel = {
  ready: () => view.ready,
  coreVersion: CORE_VERSION,
  test: TEST,
  ticks: () => sim.world.tick,
  step: (sec, script) => {
    if (!TEST) return 0;
    const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) tick(script ? script(sim.world.tick) : emptyInput());
    return n;
  },
  lastInput: () => last,
  audioState: () => audio.state,
  touchVisible: () => input.touch.visible,
  hero: () => ({ x: sim.hero.x, z: sim.hero.z, hp: sim.hero.hp, maxHp: sim.hero.maxHp, state: sim.hero.state, posture: sim.hero.posture, meter: sim.hero.time.meter }),
  foes: () => sim.combat.foes().map((f) => ({ id: f.id, type: f.type, x: f.x, z: f.z, hp: f.hp, state: f.state })),
  stats: () => ({ ...stats, cleared }),
  drawCalls: () => view.renderer.info.render.calls,
  debugAttack: (unblockable) => {
    const f = sim.combat.foes()[0];
    if (f) sim.combat.startFoeAttack(f, unblockable ? { id: 'sweep', windup: 0.9, active: 0.15, recover: 0.8, range: 2.6, arc: -1, dmg: 14, posture: 0, unblockable: true } : { id: 'jab', windup: 2, active: 0.1, recover: 0.6, range: 2, arc: 0.3, dmg: 8, posture: 18 });
    return sim.combat.telegraphs().length;
  },
  cueHand: () => sim.hands.cue(),
};
