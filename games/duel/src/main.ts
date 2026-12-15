// Clockwork Duel entry: wires the pure DuelSim to the view, HUD, input and audio.
import { CORE_VERSION, FixedLoop, emptyInput, type CombatEvent, type InputFrame, type InputScript } from '@arena/core';
import { InputManager, SFX, SynthAudio, runRafLoop, setupUpdateToast, type TouchButton } from '@arena/core/platform';
import { DuelRun } from './sim/run';
import { FOES } from './sim/foes';
import { HOUR_LINES, romanHour } from './sim/hours';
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

// ------------------------------------------------------------------ the run
let run = new DuelRun(SEED);
let runCount = 0;
let paused = false;
let last: InputFrame = emptyInput();
const pending: CombatEvent[] = [];

function startRun(seed = SEED + runCount): void {
  document.querySelector('.cd-card')?.remove();
  run = new DuelRun(seed);
  runCount++;
  pending.length = 0;
  view.resetRun();
  hud.setBoss(0);
  run.begin(1);
  handleRunEvents();
}

function applyAssists(): void {
  const touch = input.touch.visible;
  run.sim.combat.assist.deflectWindowBonus = touch ? DUEL.touchDeflectBonus : 0;
  run.sim.combat.assist.aimCone = touch ? -1 : run.sim.combat.tuning.aim.cone;
}

function statsHtml(): string {
  const s = run.stats;
  const secs = Math.round(s.ticks / 60);
  return `<div class="stats"><div><b>${romanHour(run.hour)}</b>hour</div><div><b>${s.deflects}</b>deflects</div><div><b>${s.deathblows}</b>deathblows</div><div><b>${s.kills}</b>stopped</div><div><b>${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}</b>time</div></div>`;
}

function handleRunEvents(): void {
  for (const e of run.drainEvents()) {
    switch (e.type) {
      case 'hourStart':
        hud.setHour(e.hour, e.boss ? (FOES[e.boss]?.title ?? '') : '');
        hud.banner(`HOUR ${romanHour(e.hour)}`, HOUR_LINES[e.hour] ?? '');
        break;
      case 'hourClear':
        if (run.mode === 'breather') hud.banner('THE HOUR TURNS', 'Wind your spring');
        audio.play(SFX.level());
        break;
      case 'bossSpawn': {
        const def = FOES[e.kind];
        hud.setBoss(e.foe, def?.title ?? e.kind, def?.phases ?? 1);
        if (def?.barks) hud.banner(def.title ?? '', `“${def.barks.spawn}”`);
        break;
      }
      case 'bossPhase': {
        const def = FOES[e.kind];
        hud.banner('PHASE II', def?.barks ? `“${def.barks.phase2}”` : '');
        audio.play(SFX.warn());
        break;
      }
      case 'bossDown': {
        const def = FOES[e.kind];
        if (def?.barks) hud.banner(`${(def.title ?? '').toUpperCase()} STOPPED`, `“${def.barks.death}”`);
        break;
      }
      case 'won':
        window.setTimeout(() => {
          hud.card(`<h1>THE FOURTH HOUR STRIKES</h1><p>The Pendulum Warden is still. Above you, the Twin Hands wait in the eighth hour.</p>${statsHtml()}<p><small>Hours V–XII arrive in a later build.</small></p>`, [
            { label: 'Climb again', act: () => startRun() },
          ]);
          window.dispatchEvent(new Event('arena:menu'));
        }, 1800);
        break;
      case 'lost':
        window.setTimeout(() => {
          hud.card(`<h1>WOUND DOWN</h1><p>The Last Escapement stops in Hour ${romanHour(e.hour)}.</p>${statsHtml()}`, [
            { label: 'Retry', act: () => startRun() },
            { label: 'Same clock', act: () => startRun(run.seed) },
          ]);
          window.dispatchEvent(new Event('arena:menu'));
        }, 1600);
        break;
    }
  }
}

/** One fixed tick of the game. */
function tick(frame: InputFrame): void {
  last = frame;
  if (frame.pressed.pause && !TEST && run.mode !== 'won' && run.mode !== 'lost') setPaused(!paused);
  if (paused) return;
  applyAssists();
  run.step(frame);
  for (const e of run.sim.drainEvents()) pending.push(e);
  handleRunEvents();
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
  }
}

function render(alpha: number, dt: number): void {
  if (!view.ready) return;
  const sim = run.sim;
  for (const e of pending) {
    view.onEvent(e, sim);
    playAudio(e);
  }
  pending.length = 0;
  view.render(sim, paused ? 1 : alpha, paused ? 0 : dt, Math.max(1, run.hour));
  hud.update(sim.combat, view.project, view.foeScales());
  hud.setCogs(run.stats.kills);
  const h = sim.hero;
  const T = sim.combat.tuning;
  input.touch.setMeter('time', h.time.activeTicks > 0 ? h.time.activeTicks / T.time.durationTicks : h.time.meter / T.time.meterMax, h.time.meter >= T.time.meterMax);
  input.touch.setMeter('dash', 1 - h.dashCooldown / T.dash.cooldownTicks, false);
  help.style.display = input.touch.visible ? 'none' : '';
}

void view.load().then(() => {
  startRun(SEED);
  runRafLoop(loop, render);
});

if (import.meta.env.PROD) {
  void import('virtual:pwa-register').then(({ registerSW }) => setupUpdateToast({ register: registerSW, canShowNow: () => paused || run.mode === 'won' || run.mode === 'lost' }));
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
  stats: () => DuelRun['stats'] & { hour: number; mode: string };
  /** Start a fresh run (optionally at an hour, for tests). */
  restart: (seed?: number, hour?: number) => void;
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
  ticks: () => run.sim.world.tick,
  step: (sec, script) => {
    if (!TEST) return 0;
    const n = Math.round(sec * 60);
    for (let i = 0; i < n; i++) tick(script ? script(run.sim.world.tick) : emptyInput());
    return n;
  },
  lastInput: () => last,
  audioState: () => audio.state,
  touchVisible: () => input.touch.visible,
  hero: () => {
    const h = run.sim.hero;
    return { x: h.x, z: h.z, hp: h.hp, maxHp: h.maxHp, state: h.state, posture: h.posture, meter: h.time.meter };
  },
  foes: () => run.sim.combat.foes().map((f) => ({ id: f.id, type: f.type, x: f.x, z: f.z, hp: f.hp, state: f.state })),
  stats: () => ({ ...run.stats, hour: run.hour, mode: run.mode }),
  restart: (seed, hour) => {
    startRun(seed ?? SEED);
    if (hour && hour > 1) {
      run.begin(hour);
      handleRunEvents();
    }
  },
  drawCalls: () => view.renderer.info.render.calls,
  debugAttack: (unblockable) => {
    const f = run.sim.combat.foes()[0];
    if (f) run.sim.combat.startFoeAttack(f, unblockable ? { id: 'sweep', windup: 0.9, active: 0.15, recover: 0.8, range: 2.6, arc: -1, dmg: 14, posture: 0, unblockable: true } : { id: 'jab', windup: 2, active: 0.1, recover: 0.6, range: 2, arc: 0.3, dmg: 8, posture: 18 });
    return run.sim.combat.telegraphs().length;
  },
  cueHand: () => run.sim.hands.cue(),
};
