import { ARENA_HALF_SIZE, PILLARS } from './arena';
import { ENEMIES, HEART_DROP_CHANCE, LOOT_LIFE, LOOT_MAGNET, LOOT_PICKUP, PROJECTILE_LIFE, PROJECTILE_RADIUS } from './content/enemies';
import type { Body, Enemy, EnemyKind, Faction, Hazard, Hero, Loot, LootKind, Projectile, SimEvent } from './entities';
import { makeBody, snapshot } from './entities';
import { emptyActions, type ActionName, type InputFrame } from './input';
import { angleDelta, clamp } from './math';
import { Rng } from './rng';
import { FIXED_DT, TUNING } from './tuning';

export type { Body, Enemy, Hazard, Hero, Loot, Projectile, SimEvent } from './entities';

const BUFFERED: readonly ActionName[] = ['attack', 'dash', 'parry', 'bolt', 'chrono'];

export class World {
  tick = 0;
  /** Global hit-stop: while > 0 nothing advances (PRD §2.2). */
  freezeTicks = 0;
  /** Chrono Slow remaining, in unscaled ticks (0 = inactive). */
  slowTicks = 0;
  chronoGauge = 0;
  perfectParries = 0;
  readonly rng: Rng;
  readonly hero: Hero;
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  loot: Loot[] = [];
  hazards: Hazard[] = [];
  runGems = 0;
  score = 0;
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

  /** Events emitted during the most recent step (does not clear the render queue). */
  stepEvents(): readonly SimEvent[] {
    return this.lastStepEvents;
  }

  private lastStepEvents: SimEvent[] = [];

  emit(e: SimEvent): void {
    this.lastStepEvents.push(e);
    this.events.push(e);
  }

  hitStop(ticks: number): void {
    this.freezeTicks = Math.max(this.freezeTicks, ticks);
  }

  spawnEnemy(kind: EnemyKind, x: number, z: number, hp?: number): Enemy {
    const def = ENEMIES[kind];
    const e: Enemy = {
      ...makeBody(x, z, def.radius, 0),
      id: this.nextId++,
      kind,
      faction: 'enemy',
      hp: hp ?? def.hp,
      maxHp: hp ?? def.hp,
      vx: 0,
      vz: 0,
      timeScale: this.slowTicks > 0 ? TUNING.chrono.enemyTimeScale : 1,
      aiTimer: def.shotCooldown ? this.rng.range(def.shotCooldown[0], def.shotCooldown[1]) : 0,
      aiState: 0,
      hurtTicks: 0,
      animPhase: this.rng.range(0, Math.PI * 2),
      dirX: 0,
      dirZ: 1,
      staggerAccum: 0,
      pattern: 0,
      dead: false,
    };
    if (def.attack === 'charge') e.aiTimer = this.rng.range(1, 2);
    if (def.attack === 'boss') e.aiTimer = 1.5;
    this.enemies.push(e);
    return e;
  }

  spawnProjectile(faction: Faction, x: number, z: number, vx: number, vz: number, damage: number): Projectile {
    const p: Projectile = {
      ...makeBody(x, z, PROJECTILE_RADIUS, Math.atan2(vx, vz)),
      id: this.nextId++,
      faction,
      vx,
      vz,
      damage,
      timeScale: faction === 'enemy' && this.slowTicks > 0 ? TUNING.chrono.enemyTimeScale : 1,
      life: PROJECTILE_LIFE,
      reflected: false,
      dead: false,
    };
    this.projectiles.push(p);
    return p;
  }

  get slowActive(): boolean {
    return this.slowTicks > 0;
  }

  /** Start Chrono Slow. Returns false if already active (cannot re-trigger). */
  startSlow(): boolean {
    if (this.slowTicks > 0) return false;
    this.slowTicks = TUNING.chrono.slowDurationTicks;
    this.applyTimeScales();
    this.emit({ type: 'slowStart' });
    return true;
  }

  private applyTimeScales(): void {
    const s = this.slowTicks > 0 ? TUNING.chrono.enemyTimeScale : 1;
    for (const e of this.enemies) e.timeScale = s;
    for (const p of this.projectiles) p.timeScale = p.faction === 'enemy' ? s : 1;
    for (const z of this.hazards) z.timeScale = s;
  }

  /** Enemies that count toward clearing a wave (excludes props like pots). */
  get hostilesAlive(): number {
    let n = 0;
    for (const e of this.enemies) if (!e.dead && !ENEMIES[e.kind].prop) n++;
    return n;
  }

  spawnLoot(kind: LootKind, x: number, z: number, value: number): Loot {
    const l: Loot = { ...makeBody(x, z, 0.3, 0), id: this.nextId++, kind, value, life: LOOT_LIFE, dead: false };
    this.loot.push(l);
    return l;
  }

  spawnHazard(x: number, z: number, radius: number, damage: number, fuse: number): Hazard {
    const hz: Hazard = {
      id: this.nextId++,
      x,
      z,
      radius,
      damage,
      fuse,
      maxFuse: fuse,
      timeScale: this.slowTicks > 0 ? TUNING.chrono.enemyTimeScale : 1,
      dead: false,
    };
    this.hazards.push(hz);
    return hz;
  }

  /** Shrine cards owned this run (ids from content/cards.ts). */
  readonly cards = new Set<string>();

  has(card: string): boolean {
    return this.cards.has(card);
  }

  get maxHalfHearts(): number {
    return TUNING.hero.halfHearts + (this.has('card.heart_container') ? TUNING.cards.heartContainerHalfHearts : 0);
  }

  addGauge(n: number): void {
    if (this.has('card.chrono_battery')) n *= TUNING.cards.chronoBatteryMult;
    this.chronoGauge = clamp(this.chronoGauge + n, 0, TUNING.chrono.gaugeMax);
  }

  get heroInvulnerable(): boolean {
    const h = this.hero;
    const dashI = h.dashAge >= TUNING.dash.iFrameStart && h.dashAge <= TUNING.dash.iFrameEnd;
    return dashI || h.invulnTicks > 0;
  }

  step(input: InputFrame): void {
    this.lastStepEvents = [];
    for (const a of BUFFERED) if (input.pressed[a]) this.buffer[a] = TUNING.parry.inputBufferTicks + 1;
    this.held = input.held;

    snapshot(this.hero);
    for (const e of this.enemies) snapshot(e);
    for (const p of this.projectiles) snapshot(p);
    for (const l of this.loot) snapshot(l);

    if (this.freezeTicks > 0) {
      this.freezeTicks--;
      return;
    }
    this.applyTimeScales();
    this.stepHero(input);
    this.stepEnemies();
    this.stepProjectiles();
    this.stepHazards();
    this.stepLoot();
    if (this.slowTicks > 0 && --this.slowTicks === 0) {
      this.applyTimeScales();
      this.emit({ type: 'slowEnd' });
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
    this.projectiles = this.projectiles.filter((p) => !p.dead);
    this.loot = this.loot.filter((l) => !l.dead);
    this.hazards = this.hazards.filter((z) => !z.dead);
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
    const recharge = Math.round(TUNING.starBolt.rechargeTicks * (this.has('card.quick_draw') ? TUNING.cards.quickDrawMult : 1));
    if (h.boltCharges < TUNING.starBolt.charges && ++h.boltRecharge >= recharge) {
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

    // Manual Chrono Slow: costs a full gauge.
    if (this.consume('chrono') && this.slowTicks === 0 && this.chronoGauge >= TUNING.chrono.manualCost) {
      this.chronoGauge -= TUNING.chrono.manualCost;
      this.startSlow();
    }

    // Star-Bolt.
    if (h.boltCharges > 0 && h.swingTicks === 0 && this.consume('bolt')) {
      if (len > 0.12) h.facing = Math.atan2(mx, mz);
      h.boltCharges--;
      const fx = Math.sin(h.facing);
      const fz = Math.cos(h.facing);
      const sp = TUNING.starBolt.speed;
      const angles = this.has('card.twin_star_bolt') ? [-TUNING.cards.twinSpread, TUNING.cards.twinSpread] : [0];
      for (const da of angles) {
        const ax = Math.sin(h.facing + da);
        const az = Math.cos(h.facing + da);
        this.spawnProjectile('hero', h.x + fx * 0.7, h.z + fz * 0.7, ax * sp, az * sp, TUNING.starBolt.damage);
      }
      this.emit({ type: 'bolt', x: h.x, z: h.z });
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
    let speed = TUNING.hero.moveSpeed * (this.has('card.swift_boots') ? TUNING.cards.swiftBootsMult : 1);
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
      const bonus = step === c.damage.length - 1 && this.has('card.keen_edge') ? TUNING.cards.keenEdgeBonus : 0;
      this.damageEnemy(e, (c.damage[step] ?? 1) + bonus, nx * kb, nz * kb);
      landed = true;
    }
    if (landed) {
      this.hitStop(TUNING.hitStop.onHit);
      this.addGauge(TUNING.chrono.gainMeleeHit);
    }
  }

  damageEnemy(e: Enemy, amount: number, kx: number, kz: number): void {
    // Armored Beetle: the shell blocks hits from the front unless stunned or time is slowed.
    if (e.kind === 'beetle' && e.aiState !== 3 && this.slowTicks === 0) {
      const k = Math.hypot(kx, kz);
      if (k > 0.001 && (-kx * Math.sin(e.facing) - kz * Math.cos(e.facing)) / k > TUNING.beetle.frontArmorCos) {
        this.emit({ type: 'armor', x: e.x, z: e.z });
        e.vx += kx * 0.3;
        e.vz += kz * 0.3;
        return;
      }
    }
    e.hp -= amount;
    if (e.kind === 'boss' && e.aiState !== 9) {
      e.staggerAccum += amount;
      if (e.staggerAccum >= TUNING.boss.staggerEvery) {
        e.staggerAccum = 0;
        e.aiState = 9;
        e.aiTimer = TUNING.boss.staggerTime;
        this.hitStop(TUNING.hitStop.onBossStagger);
        this.emit({ type: 'bossStagger', x: e.x, z: e.z });
      }
      kx *= 0.15;
      kz *= 0.15;
    }
    e.vx += kx;
    e.vz += kz;
    e.hurtTicks = 10;
    this.emit({ type: 'hit', x: e.x, z: e.z, damage: amount, enemyId: e.id });
    if (e.hp <= 0 && !e.dead) {
      e.dead = true;
      const def = ENEMIES[e.kind];
      this.score += def.score;
      if (def.prop) this.emit({ type: 'potBreak', x: e.x, z: e.z });
      else this.emit({ type: 'enemyDie', x: e.x, z: e.z, kind: e.kind });
      if (def.gems > 0) this.spawnLoot('gem', e.x, e.z, def.gems);
      if (this.rng.chance(HEART_DROP_CHANCE)) this.spawnLoot('heart', e.x + 0.4, e.z, 2);
    }
  }

  /** Damage the hero (half-hearts). Returns true if it landed. */
  damageHero(halfHearts: number, fromX: number, fromZ: number): boolean {
    const h = this.hero;
    if (halfHearts <= 0 || this.heroInvulnerable || h.halfHearts <= 0) return false;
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
    const h = this.hero;
    for (const e of this.enemies) {
      const def = ENEMIES[e.kind];
      const dt = FIXED_DT * e.timeScale;
      if (e.hurtTicks > 0) e.hurtTicks = Math.max(0, e.hurtTicks - e.timeScale);
      if (def.prop) continue;
      e.animPhase += dt * 6;
      const dx = h.x - e.x;
      const dz = h.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      const nx = dx / dist;
      const nz = dz / dist;
      let moveX: number;
      let moveZ: number;
      let speed = def.speed;
      if (def.attack === 'charge') {
        [moveX, moveZ, speed] = this.aiBeetle(e, dt, nx, nz);
      } else if (def.attack === 'boss') {
        [moveX, moveZ, speed] = this.aiBoss(e, dt, nx, nz);
      } else if (def.keepAway !== undefined) {
        e.facing = Math.atan2(nx, nz);
        // Ranged: hold distance and strafe; telegraph, then fire.
        const dir = dist > def.keepAway + 1 ? 1 : dist < def.keepAway - 1.5 ? -0.8 : 0;
        const strafe = Math.sin(e.animPhase * 0.35) * 0.5;
        moveX = nx * dir - nz * strafe;
        moveZ = nz * dir + nx * strafe;
        if (e.aiState === 1) {
          moveX = moveZ = 0; // planted while winding up
        }
        e.aiTimer -= dt;
        if (e.aiState === 0 && e.aiTimer <= 0) {
          e.aiState = 1;
          e.aiTimer = def.windup ?? 0.5;
        } else if (e.aiState === 1 && e.aiTimer <= 0) {
          if (def.attack === 'area') {
            const r = def.areaRadius ?? 1.5;
            this.spawnHazard(h.x, h.z, r, def.shotDamage ?? 2, def.areaFuse ?? 1);
          } else {
            const sp = def.shotSpeed ?? 7;
            this.spawnProjectile('enemy', e.x + nx * 0.6, e.z + nz * 0.6, nx * sp, nz * sp, def.shotDamage ?? 2);
          }
          this.emit({ type: 'shoot', x: e.x, z: e.z });
          e.aiState = 0;
          const cd = def.shotCooldown ?? [2, 3];
          e.aiTimer = this.rng.range(cd[0], cd[1]);
        }
      } else {
        if (e.kind !== 'dummy') e.facing = Math.atan2(nx, nz);
        moveX = nx;
        moveZ = nz;
      }
      if (e.hurtTicks > 0 && def.attack !== 'boss' && e.aiState !== 2) moveX = moveZ = 0; // brief stagger
      e.x += (moveX * speed + e.vx) * dt;
      e.z += (moveZ * speed + e.vz) * dt;
      const decay = Math.pow(0.002, dt);
      e.vx *= decay;
      e.vz *= decay;
      const bx = e.x;
      const bz = e.z;
      collideArena(e, e.radius + 0.15);
      if (e.kind === 'beetle' && e.aiState === 2 && (Math.abs(bx - e.x) > 1e-6 || Math.abs(bz - e.z) > 1e-6)) {
        // Crashed into a wall or pillar: dazed and vulnerable.
        e.aiState = 3;
        e.aiTimer = TUNING.beetle.stun;
        this.emit({ type: 'armor', x: e.x, z: e.z });
      }

      if (e.kind === 'beetle' && e.aiState === 2 && dist < h.radius + e.radius && this.tryParryCharge(e)) continue;
      if (def.contactDamage > 0 && dist < h.radius + e.radius) {
        // Bounce off after touching the hero so enemies never sit inside them.
        if (this.damageHero(def.contactDamage, e.x, e.z) || h.invulnTicks > 0) {
          e.vx -= nx * 6;
          e.vz -= nz * 6;
        }
      }
    }
  }

  /** Armored Beetle: approach, plant and telegraph, charge in a straight line, daze on impact. */
  private aiBeetle(e: Enemy, dt: number, nx: number, nz: number): [number, number, number] {
    const b = TUNING.beetle;
    e.aiTimer -= dt;
    switch (e.aiState) {
      case 0: // approach
        e.facing = Math.atan2(nx, nz);
        if (e.aiTimer <= 0) {
          e.aiState = 1;
          e.aiTimer = b.windup;
        }
        return [nx, nz, ENEMIES.beetle.speed];
      case 1: // windup: lock direction
        e.facing = Math.atan2(nx, nz);
        e.dirX = nx;
        e.dirZ = nz;
        if (e.aiTimer <= 0) {
          e.aiState = 2;
          e.aiTimer = b.chargeTime;
          this.emit({ type: 'charge', x: e.x, z: e.z });
        }
        return [0, 0, 0];
      case 2: // charging
        if (e.aiTimer <= 0) {
          e.aiState = 0;
          e.aiTimer = this.rng.range(b.cooldown[0], b.cooldown[1]);
        }
        return [e.dirX, e.dirZ, b.chargeSpeed];
      default: // 3: dazed
        if (e.aiTimer <= 0) {
          e.aiState = 0;
          e.aiTimer = this.rng.range(b.cooldown[0], b.cooldown[1]);
        }
        return [0, 0, 0];
    }
  }

  /** Perfect Parry against a charging Beetle stuns it and triggers Chrono Slow. */
  private tryParryCharge(e: Enemy): boolean {
    const h = this.hero;
    const front = Math.sin(h.facing) * (e.x - h.x) + Math.cos(h.facing) * (e.z - h.z) > 0;
    const since = this.tick - h.shieldRaisedAt;
    if (!h.shieldUp || !front || since < 0 || since >= TUNING.parry.windowTicks) return false;
    e.aiState = 3;
    e.aiTimer = TUNING.beetle.parryStun;
    e.vx = -e.dirX * 6;
    e.vz = -e.dirZ * 6;
    this.perfectParries++;
    this.emit({ type: 'parry', x: (e.x + h.x) / 2, z: (e.z + h.z) / 2 });
    if (!this.startSlow()) this.addGauge(TUNING.chrono.gainPerfectParry);
    this.hitStop(TUNING.hitStop.onPerfectParry);
    return true;
  }

  /**
   * Kronos Wyrm-Knight, Phase 1: cycles orb ring → lunge → ground slams, telegraphing each.
   * aiState: 0 stalk, 1 ring windup, 2 lunge windup, 3 lunging, 4 slam windup, 9 staggered.
   */
  private aiBoss(e: Enemy, dt: number, nx: number, nz: number): [number, number, number] {
    const b = TUNING.boss;
    const h = this.hero;
    e.aiTimer -= dt;
    if (e.aiState !== 3) e.facing = Math.atan2(nx, nz);
    switch (e.aiState) {
      case 0:
        if (e.aiTimer <= 0) {
          const next = e.pattern % 3;
          e.pattern++;
          e.aiState = next === 0 ? 1 : next === 1 ? 2 : 4;
          e.aiTimer = next === 0 ? b.ringWindup : next === 1 ? b.lungeWindup : b.slamWindup;
        }
        return [nx, nz, ENEMIES.boss.speed];
      case 1:
        if (e.aiTimer <= 0) {
          const offset = this.rng.range(0, Math.PI * 2);
          for (let i = 0; i < b.ringCount; i++) {
            const a = offset + (i / b.ringCount) * Math.PI * 2;
            this.spawnProjectile('enemy', e.x + Math.sin(a), e.z + Math.cos(a), Math.sin(a) * b.ringSpeed, Math.cos(a) * b.ringSpeed, ENEMIES.boss.shotDamage ?? 2);
          }
          this.emit({ type: 'shoot', x: e.x, z: e.z });
          this.bossRest(e);
        }
        return [0, 0, 0];
      case 2:
        e.dirX = nx;
        e.dirZ = nz;
        if (e.aiTimer <= 0) {
          e.vx += nx * b.lungeImpulse;
          e.vz += nz * b.lungeImpulse;
          e.aiState = 3;
          e.aiTimer = 0.5;
          this.emit({ type: 'charge', x: e.x, z: e.z });
        }
        return [0, 0, 0];
      case 3:
        if (e.aiTimer <= 0) this.bossRest(e);
        return [0, 0, 0];
      case 4:
        if (e.aiTimer <= 0) {
          for (let i = 0; i < b.slamCount; i++) {
            const a = (i / b.slamCount) * Math.PI * 2 + this.rng.range(0, 1);
            const r = i === 0 ? 0 : 2.2;
            this.spawnHazard(h.x + Math.sin(a) * r, h.z + Math.cos(a) * r, b.slamRadius, ENEMIES.boss.shotDamage ?? 2, b.slamFuse);
          }
          this.emit({ type: 'shoot', x: e.x, z: e.z });
          this.bossRest(e);
        }
        return [0, 0, 0];
      default: // 9: staggered, open to punishment
        if (e.aiTimer <= 0) this.bossRest(e);
        return [0, 0, 0];
    }
  }

  private bossRest(e: Enemy): void {
    e.aiState = 0;
    e.aiTimer = this.rng.range(TUNING.boss.idle[0], TUNING.boss.idle[1]);
  }

  private stepProjectiles(): void {
    const h = this.hero;
    for (const p of this.projectiles) {
      if (p.dead) continue;
      const dt = FIXED_DT * p.timeScale;
      p.life -= dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      if (p.life <= 0 || Math.abs(p.x) > ARENA_HALF_SIZE || Math.abs(p.z) > ARENA_HALF_SIZE) {
        p.dead = true;
        continue;
      }
      if (PILLARS.some((pil) => Math.hypot(p.x - pil.x, p.z - pil.z) < pil.radius + p.radius)) {
        p.dead = true;
        continue;
      }
      if (p.faction === 'hero') {
        for (const e of this.enemies) {
          if (e.dead || Math.hypot(p.x - e.x, p.z - e.z) >= e.radius + p.radius) continue;
          const sp = Math.hypot(p.vx, p.vz) || 1;
          this.damageEnemy(e, p.damage, (p.vx / sp) * 5, (p.vz / sp) * 5);
          p.dead = true;
          if (!p.reflected && this.has('card.chain_lightning')) this.chain(e);
          break;
        }
      } else if (this.swordCuts(p)) {
        p.dead = true;
        this.emit({ type: 'cut', x: p.x, z: p.z });
      } else if (Math.hypot(p.x - h.x, p.z - h.z) < h.radius + p.radius) {
        this.resolveProjectileContact(p);
      }
    }
  }

  /** True if an active sword swing covers this enemy projectile (destroyed, no damage). */
  private swordCuts(p: Projectile): boolean {
    const h = this.hero;
    if (!TUNING.combo.cutsProjectiles || h.swingTicks <= 0) return false;
    const range = (TUNING.combo.range[h.comboStep] ?? 2) + p.radius;
    const dx = p.x - h.x;
    const dz = p.z - h.z;
    const d = Math.hypot(dx, dz);
    if (d > range) return false;
    if (d < 0.001) return true;
    const arcCos = TUNING.combo.arcCos[h.comboStep] ?? 0.25;
    return (dx * Math.sin(h.facing) + dz * Math.cos(h.facing)) / d >= arcCos;
  }

  private stepHazards(): void {
    const h = this.hero;
    for (const z of this.hazards) {
      z.fuse -= FIXED_DT * z.timeScale;
      if (z.fuse > 0) continue;
      z.dead = true;
      this.emit({ type: 'hazard', x: z.x, z: z.z, radius: z.radius });
      if (Math.hypot(h.x - z.x, h.z - z.z) < z.radius + h.radius * 0.5) this.damageHero(z.damage, z.x, z.z);
    }
  }

  private stepLoot(): void {
    const h = this.hero;
    for (const l of this.loot) {
      l.life -= FIXED_DT;
      if (l.life <= 0) {
        l.dead = true;
        continue;
      }
      const dx = h.x - l.x;
      const dz = h.z - l.z;
      const d = Math.hypot(dx, dz);
      if (d < LOOT_PICKUP) {
        l.dead = true;
        if (l.kind === 'gem') this.runGems += l.value;
        else h.halfHearts = Math.min(this.maxHalfHearts, h.halfHearts + l.value);
        this.emit({ type: 'pickup', x: l.x, z: l.z, kind: l.kind, value: l.value });
      } else if (d < LOOT_MAGNET) {
        const pull = (1 - d / LOOT_MAGNET) * 10 * FIXED_DT;
        l.x += (dx / d) * pull;
        l.z += (dz / d) * pull;
      }
    }
  }

  /** Chain Lightning: arc from `from` to the nearest other live hostile in range. */
  private chain(from: Enemy): void {
    let best: Enemy | null = null;
    let bestD: number = TUNING.cards.chainRange;
    for (const e of this.enemies) {
      if (e === from || e.dead || e.hp <= 0 || ENEMIES[e.kind].prop) continue;
      const d = Math.hypot(e.x - from.x, e.z - from.z);
      if (d < bestD) {
        best = e;
        bestD = d;
      }
    }
    if (!best) return;
    this.emit({ type: 'chain', x: from.x, z: from.z, x2: best.x, z2: best.z });
    this.damageEnemy(best, TUNING.cards.chainDamage, 0, 0);
  }

  /** PRD §0.1 / AC-PARRY-1: Perfect Parry, block, or hit. */
  private resolveProjectileContact(p: Projectile): void {
    const h = this.hero;
    // Shield only covers the front half.
    const front = Math.sin(h.facing) * (p.x - h.x) + Math.cos(h.facing) * (p.z - h.z) > 0;
    if (h.shieldUp && front) {
      const sinceRaise = this.tick - h.shieldRaisedAt;
      if (sinceRaise >= 0 && sinceRaise < TUNING.parry.windowTicks) {
        // Perfect Parry: reflect at 1.5x, switch faction, trigger Slow.
        p.vx *= -TUNING.parry.reflectSpeedMult;
        p.vz *= -TUNING.parry.reflectSpeedMult;
        p.faction = 'hero';
        p.timeScale = 1;
        p.reflected = true;
        p.life = PROJECTILE_LIFE;
        p.damage *= 2;
        this.perfectParries++;
        this.emit({ type: 'parry', x: p.x, z: p.z });
        if (!this.startSlow()) this.addGauge(TUNING.chrono.gainPerfectParry);
        this.hitStop(TUNING.hitStop.onPerfectParry);
        return;
      }
      this.emit({ type: 'block', x: p.x, z: p.z });
      if (this.has('card.mirror_shield')) {
        // Mirror Shield: a plain block also returns the shot (no damage bonus, no Slow).
        p.vx *= -TUNING.cards.mirrorSpeedMult;
        p.vz *= -TUNING.cards.mirrorSpeedMult;
        p.faction = 'hero';
        p.timeScale = 1;
        p.reflected = true;
        p.life = PROJECTILE_LIFE;
      } else {
        p.dead = true;
      }
      this.damageHero(Math.floor(p.damage * TUNING.parry.blockDamageMult), p.x, p.z);
      return;
    }
    if (this.damageHero(p.damage, p.x, p.z)) p.dead = true;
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
