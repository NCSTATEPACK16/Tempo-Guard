/**
 * The playable run: input (or a bot) → RiftRun on a fixed loop → render with interpolation.
 * Owns everything it creates and frees it in `dispose()`.
 */
import { FIXED_DT, FixedLoop, emptyInput, type Foe, type InputFrame } from '@arena/core/sim';
import { InputManager, type TouchButton } from '@arena/core/platform';
import { Particles, Shake, TelegraphView } from '@arena/core/render';
import { FOE_INDEX, FOE_KINDS } from '../data/foes';
import { SECTORS } from '../data/sectors';
import { OrbRenderer, PickupRenderer } from '../render/bits';
import type { RiftEnvironment } from '../render/environment';
import { HeroModel } from '../render/hero';
import { placeCamera, type Stage } from '../render/stage';
import { SwarmRenderer, type SwarmFoe } from '../render/swarm';
import { kiteBot } from '../sim/bots';
import { RiftRun } from '../sim/run';
import { xpNeed } from '../sim/tuning';
import { Hud } from './hud';

export const RIFT_BUTTONS: TouchButton[] = [
  { action: 'strike', label: 'Strike', glyph: '⟋', color: '#5ff3ff' },
  { action: 'guard', label: 'Deflect', glyph: '◇', color: '#ff4fe0' },
  { action: 'dash', label: 'Dash', glyph: '»', color: '#9d7bff' },
  { action: 'time', label: 'Overdrive', glyph: '⟁', color: '#ffe45f' },
];

export type BotName = 'kite' | 'idle';

export interface PlayOptions {
  seed: number;
  bot?: BotName | null;
  reducedMotion: boolean;
}

/** An elite seen through the swarm renderer's eyes. */
interface EliteView extends SwarmFoe {
  id: number;
}

export class PlayView {
  readonly run: RiftRun;
  readonly loop: FixedLoop;
  readonly dmgLog: string[] = [];
  private readonly input: InputManager | null;
  private readonly bot: BotName | null;
  private readonly hero: HeroModel;
  private readonly swarmView: SwarmRenderer;
  private readonly orbs: OrbRenderer;
  private readonly gems: PickupRenderer;
  private readonly telegraphs: TelegraphView;
  private readonly fx: Particles;
  private readonly shake = new Shake();
  private readonly hud = new Hud();
  private readonly elites = new Map<number, EliteView>();
  private readonly flashes = new Map<number, number>();
  private pulse = 0;
  private time = 0;
  private overEl: HTMLDivElement | null = null;

  constructor(
    private readonly stage: Stage,
    private readonly env: RiftEnvironment,
    opts: PlayOptions,
  ) {
    this.run = new RiftRun({ seed: opts.seed });
    this.bot = opts.bot ?? null;
    this.input = this.bot ? null : new InputManager({ mouseTarget: stage.renderer.domElement, buttons: RIFT_BUTTONS });
    const scene = stage.scene;
    this.hero = new HeroModel(scene);
    this.swarmView = new SwarmRenderer(scene, stage.tier);
    this.orbs = new OrbRenderer(scene);
    this.gems = new PickupRenderer(scene);
    this.telegraphs = new TelegraphView(scene, { color: 0xff4fe0, danger: 0xff2040, opacity: 0.35 });
    this.fx = new Particles(scene, stage.tier.particles);
    if (opts.reducedMotion) {
      this.fx.density = 0.5;
      this.shake.intensity = 0;
    }
    this.loop = new FixedLoop(() => this.tick());
  }

  private nextInput(): InputFrame {
    if (this.bot === 'kite') return kiteBot(this.run);
    if (this.bot === 'idle') return emptyInput();
    return this.input ? this.input.poll() : emptyInput();
  }

  private tick(): void {
    if (this.run.dead) return;
    this.run.step(this.nextInput());
    for (const e of this.run.combat.world.stepEvents) {
      if (e.type === 'heroHurt') this.dmgLog.push(`${this.run.time.toFixed(1)}:${e.dmg}`);
    }
  }

  /** Advance the sim synchronously (bots and tests). */
  step(seconds: number): void {
    const n = Math.round(seconds / FIXED_DT);
    for (let i = 0; i < n && !this.run.dead; i++) this.tick();
  }

  frame(alpha: number, dt: number): void {
    this.time += dt;
    const r = this.run;
    const h = r.hero;
    this.consumeEvents();

    const hx = h.prevX + (h.x - h.prevX) * alpha;
    const hz = h.prevZ + (h.z - h.prevZ) * alpha;
    const cam = this.stage.camera;
    placeCamera(cam, 'play', hx, hz, this.stage.size.w / this.stage.size.h, this.stage.tier.id === 'phone');
    this.shake.apply(cam, dt);

    if (this.pulse > 0) {
      this.pulse += dt * 30;
      if (this.pulse > 40) this.pulse = 0;
    }
    this.env.setPulse(this.pulse);
    this.env.setOverdrive(r.combat.timeActive);
    this.env.update(dt, hx, hz, cam);
    this.hero.update(hx, hz, h.facing, dt);
    this.swarmView.update(this.foesForRender(), alpha, dt);
    this.orbs.update(r.combat.projectiles(), alpha, this.time);
    this.gems.update(r.pickups.list, alpha, this.time);
    this.telegraphs.update(r.combat.telegraphs());
    this.fx.update(dt);

    const meter = h.time.activeTicks > 0 ? h.time.activeTicks / r.combat.tuning.time.durationTicks : h.time.meter / r.combat.tuning.time.meterMax;
    this.input?.touch.setMeter('time', meter, h.time.meter >= r.combat.tuning.time.meterMax);
    this.hud.update({
      hp: h.hp,
      maxHp: h.maxHp,
      xp: r.xp,
      xpNeed: xpNeed(r.level),
      level: r.level,
      time: r.time,
      kills: r.kills,
      sector: SECTORS[Math.min(r.dir.sector, SECTORS.length - 1)]!.name.split('·')[1]!.trim(),
      foes: r.swarm.count,
    });
    if (r.dead && !this.overEl) this.showOver();
  }

  private *foesForRender(): Iterable<SwarmFoe> {
    yield* this.run.swarm.list;
    const seen = new Set<number>();
    const kind = FOE_INDEX.elite!;
    const spin = FOE_KINDS[kind]!.spin;
    for (const f of this.run.combat.foes() as Foe[]) {
      if (f.dead) continue;
      seen.add(f.id);
      let v = this.elites.get(f.id);
      if (!v) {
        v = { id: f.id, kind, x: f.x, z: f.z, prevX: f.x, prevZ: f.z, facing: 0, prevFacing: 0, spin: 0, prevSpin: 0, grow: 0, prevGrow: 0, flash: 0 };
        this.elites.set(f.id, v);
      }
      v.prevX = f.prevX;
      v.prevZ = f.prevZ;
      v.x = f.x;
      v.z = f.z;
      v.prevSpin = v.spin;
      v.spin += spin * FIXED_DT * (f.state === 'broken' ? 0.2 : 1);
      v.prevGrow = v.grow;
      v.grow = Math.min(1.4, v.grow + 0.05);
      v.flash = (this.flashes.get(f.id) ?? 0) > this.time ? 1 : f.state === 'windup' && Math.floor(this.time * 12) % 2 === 0 ? 1 : 0;
      yield v;
    }
    for (const id of this.elites.keys()) if (!seen.has(id)) this.elites.delete(id);
  }

  private consumeEvents(): void {
    for (const e of this.run.combat.world.drainEvents()) {
      if (e.type === 'hit') this.flashes.set(e.foe, this.time + 0.08);
      else if (e.type === 'heroHurt') this.shake.add(0.35);
      else if (e.type === 'kill') this.fx.burst({ at: { x: e.x, y: 0.8, z: e.z }, n: 50, color: 0xffd84a, speed: 6, up: 3, life: 0.6, size: 0.18, grav: 4 });
      else if (e.type === 'deflect') this.fx.burst({ at: { x: e.x, y: 0.9, z: e.z }, n: 18, color: 0xff4fe0, speed: 7, life: 0.35, size: 0.12 });
    }
    for (const e of this.run.drainEvents()) {
      if (e.type === 'fodderKill') {
        const k = FOE_KINDS[FOE_INDEX[e.kind] ?? 0]!;
        this.fx.burst({ at: { x: e.x, y: 0.6, z: e.z }, n: this.stage.tier.id === 'phone' ? 5 : 8, color: k.color, speed: 5, up: 2, life: 0.45, size: 0.14, grav: 4 });
      } else if (e.type === 'shockwave' || e.type === 'overdriveBurst') {
        this.pulse = 0.01;
        this.shake.add(e.type === 'overdriveBurst' ? 0.6 : 0.25);
      }
    }
  }

  private showOver(): void {
    const el = document.createElement('div');
    el.dataset.over = '';
    el.style.cssText = "font-family: ui-rounded, system-ui, sans-serif; position:fixed; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:10px; background:#05010fcc; color:#e9fbff;";
    const r = this.run;
    const mm = Math.floor(r.time / 60);
    const ss = String(Math.floor(r.time % 60)).padStart(2, '0');
    el.innerHTML = `<h2 style="margin:0;font-size:34px;text-shadow:0 0 16px #ff3f8a">Signal lost</h2><p style="margin:0;opacity:.85">${mm}:${ss} · level ${r.level} · ${r.kills} kills</p>`;
    const again = document.createElement('button');
    again.textContent = 'Run it back';
    again.style.cssText = 'margin-top:8px; padding:12px 22px; font:inherit; font-size:17px; border-radius:10px; border:1px solid #5ff3ff; background:#0b0620; color:#e9fbff;';
    again.addEventListener('click', () => location.reload());
    el.appendChild(again);
    document.body.appendChild(el);
    this.overEl = el;
  }

  state() {
    const r = this.run;
    return {
      time: r.time,
      level: r.level,
      hp: r.hero.hp,
      kills: r.kills,
      foes: r.swarm.count,
      elites: r.combat.foes().length,
      sector: r.dir.sector,
      sectorTime: r.dir.sectorTime,
      dead: r.dead,
      pendingLevels: r.pendingLevels,
      pendingChests: r.pendingChests,
      overdrive: r.combat.timeActive,
    };
  }

  dispose(): void {
    this.input?.dispose();
    this.hero.dispose();
    this.swarmView.dispose();
    this.orbs.dispose();
    this.gems.dispose();
    this.telegraphs.dispose();
    this.fx.dispose();
    this.hud.dispose();
    this.overEl?.remove();
  }
}
