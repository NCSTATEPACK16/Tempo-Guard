import { ARENA_HALF_SIZE, PILLARS } from './arena';
import type { Body, Enemy, EnemyKind, Hero, Projectile, SimEvent } from './entities';
import { makeBody, snapshot } from './entities';
import { emptyActions, type ActionName, type InputFrame } from './input';
import { angleDelta, clamp } from './math';
import { Rng } from './rng';
import { FIXED_DT, TUNING } from './tuning';

export type { Body, Enemy, Hero, Projectile, SimEvent } from './entities';

const BUFFERED: readonly ActionName[] = ['attack', 'dash', 'parry', 'bolt', 'chrono'];

export class World {
  tick = 0;
  /** Global hit-stop: while > 0 nothing advances (PRD §2.2). */
  freezeTicks = 0;
  readonly rng: Rng;
  readonly hero: Hero;
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  private nextId = 1;
  private events: SimEvent[] = [];
  /** Remaining buffer ticks per action press (PRD §0.1 input buffer). */
  private buffer: Record<ActionName, number> = { attack: 0, dash: 0, parry: 0, bolt: 0, chrono: 0, pause: 0 };
  private held = emptyActions();

  constructor(seed = 1) {
    this.rng = new Rng(seed);
    this.hero = {
      ...makeBody(0, 4, TUNING.hero.radius),
      vx: 0,
      vz: 0,
      halfHearts: TUNING.hero.halfHearts,
      walkPhase: 0,
      moving: false,
      swingTicks: 0,
      attackRecover: 0,
      comboWindow: 0,
      comboStep: 2,
      dashAge: -1,
      dashCooldown: 0,
      dashDirX: 0,
      dashDirZ: 1,
      invulnTicks: 0,
      shieldUp: false,
      shieldRaisedAt: -1000,
      boltCharges: TUNING.starBolt.charges,
      boltRecharge: 0,
    };
  }

  /** Events since the last drain (render/audio consume these). */
  drainEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  emit(e: SimEvent): void {
    this.events.push(e);
  }

  hitStop(ticks: number): void {
    this.freezeTicks = Math.max(this.freezeTicks, ticks);
  }

  spawnEnemy(kind: EnemyKind, x: number, z: number, hp: number, radius = 0.5): Enemy {
    const e: Enemy = {
      ...makeBody(x, z, radius, 0),
      id: this.nextId++,
      kind,
      faction: 'enemy',
      hp,
      maxHp: hp,
      vx: 0,
      vz: 0,
      timeScale: 1,
      aiTimer: 0,
      aiState: 0,
      hurtTicks: 0,
      animPhase: 0,
      dead: false,
    };
    this.enemies.push(e);
    return e;
  }

  get heroInvulnerable(): boolean {
    const h = this.hero;
    const dashI = h.dashAge >= TUNING.dash.iFrameStart && h.dashAge <= TUNING.dash.iFrameEnd;
    return dashI || h.invulnTicks > 0;
  }

  step(input: InputFrame): void {
    for (const a of BUFFERED) if (input.pressed[a]) this.buffer[a] = TUNING.parry.inputBufferTicks + 1;
    this.held = input.held;

    snapshot(this.hero);
    for (const e of this.enemies) snapshot(e);
    for (const p of this.projectiles) snapshot(p);

    if (this.freezeTicks > 0) {
      this.freezeTicks--;
      return;
    }
    this.stepHero(input);
    this.stepEnemies();
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    for (const a of BUFFERED) if (this.buffer[a] > 0) this.buffer[a]--;
    this.tick++;
  }

  private consume(a: ActionName): boolean {
    if (this.buffer[a] > 0) {
      this.buffer[a] = 0;
      return true;
    }
    return false;
  }

  private stepHero(input: InputFrame): void {
    const h = this.hero;
    const dt = FIXED_DT; // hero timeScale is always 1.0
    if (h.invulnTicks > 0) h.invulnTicks--;
    if (h.dashCooldown > 0) h.dashCooldown--;
    if (h.attackRecover > 0) h.attackRecover--;
    if (h.comboWindow > 0) h.comboWindow--;
    if (h.swingTicks > 0) h.swingTicks--;
    if (h.boltCharges < TUNING.starBolt.charges && ++h.boltRecharge >= TUNING.starBolt.rechargeTicks) {
      h.boltCharges++;
      h.boltRecharge = 0;
    }

    let mx = input.moveX;
    let mz = input.moveY;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }

    // Dash (highest priority; cancels swings and shield).
    if (h.dashAge < 0 && h.dashCooldown === 0 && this.consume('dash')) {
      h.dashAge = 0;
      h.swingTicks = 0;
      h.shieldUp = false;
      if (len > 0.1) {
        const n = Math.hypot(mx, mz);
        h.dashDirX = mx / n;
        h.dashDirZ = mz / n;
        h.facing = Math.atan2(h.dashDirX, h.dashDirZ);
      } else {
        h.dashDirX = Math.sin(h.facing);
        h.dashDirZ = Math.cos(h.facing);
      }
      this.emit({ type: 'dash', x: h.x, z: h.z });
    }

    if (h.dashAge >= 0) {
      h.x += h.dashDirX * TUNING.dash.speed * dt;
      h.z += h.dashDirZ * TUNING.dash.speed * dt;
      h.dashAge++;
      if (h.dashAge >= TUNING.dash.durationTicks) {
        h.dashAge = -1;
        h.dashCooldown = TUNING.dash.cooldownTicks;
      }
      h.moving = false;
      collideArena(h, TUNING.hero.arenaMargin);
      return;
    }

    // Shield: raised while held; the raise tick opens the Perfect Parry window.
    const wantShield = this.held.parry || this.buffer.parry > 0;
    if (wantShield && !h.shieldUp && h.swingTicks === 0) {
      h.shieldUp = true;
      h.shieldRaisedAt = this.tick;
      this.buffer.parry = 0;
    } else if (!this.held.parry && h.shieldUp) {
      h.shieldUp = false;
    }

    // Sword combo.
    if (!h.shieldUp && h.attackRecover === 0 && this.consume('attack')) {
      h.comboStep = h.comboWindow > 0 ? (h.comboStep + 1) % 3 : 0;
      h.swingTicks = TUNING.combo.swingTicks;
      h.attackRecover = TUNING.combo.recoverTicks;
      h.comboWindow = TUNING.combo.chainWindowTicks;
      if (len > 0.12) h.facing = Math.atan2(mx, mz);
      if (h.comboStep === 2) {
        h.x += Math.sin(h.facing) * TUNING.combo.finisherLunge;
        h.z += Math.cos(h.facing) * TUNING.combo.finisherLunge;
      }
      this.emit({ type: 'swing', step: h.comboStep, x: h.x, z: h.z, facing: h.facing });
      this.swordHitbox(h.comboStep);
    }

    // Movement.
    let speed = TUNING.hero.moveSpeed;
    if (h.swingTicks > 0) speed *= TUNING.hero.attackMoveMult;
    else if (h.shieldUp) speed *= TUNING.hero.shieldMoveMult;
    h.x += (mx * speed + h.vx) * dt;
    h.z += (mz * speed + h.vz) * dt;
    h.moving = len > 0.12;
    if (h.moving) {
      if (h.swingTicks === 0) {
        const target = Math.atan2(mx, mz);
        h.facing += angleDelta(h.facing, target) * Math.min(1, dt * TUNING.hero.turnRate);
      }
      h.walkPhase += dt * 13;
    } else {
      h.walkPhase = 0;
    }
    const decay = Math.pow(0.001, dt);
    h.vx *= decay;
    h.vz *= decay;
    collideArena(h, TUNING.hero.arenaMargin);
  }

  private swordHitbox(step: number): void {
    const h = this.hero;
    const c = TUNING.combo;
    const range = c.range[step] ?? 2;
    const arcCos = c.arcCos[step] ?? 0.25;
    const fx = Math.sin(h.facing);
    const fz = Math.cos(h.facing);
    let landed = false;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const dx = e.x - h.x;
      const dz = e.z - h.z;
      const d = Math.hypot(dx, dz);
      if (d > range + e.radius) continue;
      if (d > 0.001 && (dx * fx + dz * fz) / d < arcCos) continue;
      const kb = c.knockback[step] ?? 4;
      const nx = d > 0.001 ? dx / d : fx;
      const nz = d > 0.001 ? dz / d : fz;
      this.damageEnemy(e, c.damage[step] ?? 1, nx * kb, nz * kb);
      landed = true;
    }
    if (landed) this.hitStop(TUNING.hitStop.onHit);
  }

  damageEnemy(e: Enemy, amount: number, kx: number, kz: number): void {
    e.hp -= amount;
    e.vx += kx;
    e.vz += kz;
    e.hurtTicks = 10;
    this.emit({ type: 'hit', x: e.x, z: e.z, damage: amount, enemyId: e.id });
    if (e.hp <= 0 && !e.dead) {
      e.dead = true;
      this.emit({ type: 'enemyDie', x: e.x, z: e.z, kind: e.kind });
    }
  }

  /** Damage the hero (half-hearts). Returns true if it landed. */
  damageHero(halfHearts: number, fromX: number, fromZ: number): boolean {
    const h = this.hero;
    if (this.heroInvulnerable || h.halfHearts <= 0) return false;
    h.halfHearts = Math.max(0, h.halfHearts - halfHearts);
    h.invulnTicks = TUNING.hurt.invulnTicks;
    const dx = h.x - fromX;
    const dz = h.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    h.vx += (dx / d) * TUNING.hurt.knockback;
    h.vz += (dz / d) * TUNING.hurt.knockback;
    this.emit({ type: 'heroHurt', x: h.x, z: h.z, halfHearts: h.halfHearts });
    return true;
  }

  private stepEnemies(): void {
    for (const e of this.enemies) {
      const dt = FIXED_DT * e.timeScale;
      if (e.hurtTicks > 0) e.hurtTicks = Math.max(0, e.hurtTicks - e.timeScale);
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      const decay = Math.pow(0.001, dt);
      e.vx *= decay;
      e.vz *= decay;
      collideArena(e, 0.6);
    }
  }
}

/** Keeps a body inside the arena walls and out of pillars. */
export function collideArena(b: Body, margin: number): void {
  const lim = ARENA_HALF_SIZE - margin;
  b.x = clamp(b.x, -lim, lim);
  b.z = clamp(b.z, -lim, lim);
  for (const p of PILLARS) {
    const dx = b.x - p.x;
    const dz = b.z - p.z;
    const min = p.radius + b.radius;
    const d2 = dx * dx + dz * dz;
    if (d2 < min * min) {
      const d = Math.sqrt(d2) || 0.0001;
      b.x = p.x + (dx / d) * min;
      b.z = p.z + (dz / d) * min;
    }
  }
}
