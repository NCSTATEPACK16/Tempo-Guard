import { describe, expect, it } from 'vitest';
import { emptyInputFrame, type InputFrame } from '../../src/sim/input';
import { TUNING } from '../../src/sim/tuning';
import { World } from '../../src/sim/world';

const idle = (): InputFrame => emptyInputFrame();
function shield(pressed: boolean): InputFrame {
  const f = emptyInputFrame();
  f.held.parry = true;
  f.pressed.parry = pressed;
  return f;
}

/**
 * Hero at origin facing +z. A projectile approaches from +z at a speed such that it touches
 * the hero after exactly `contactIn` ticks.
 */
function setup(contactIn: number): { w: World; speed: number } {
  const w = new World(3);
  w.hero.x = 0;
  w.hero.z = 0;
  w.hero.facing = 0;
  const speed = 6; // units/s
  const contact = w.hero.radius + 0.26;
  const startZ = contact + (speed / 60) * contactIn - 1e-6;
  w.spawnProjectile('enemy', 0, startZ, 0, -speed, 2);
  return { w, speed };
}

/** Runs until the projectile resolves; shield pressed `early` ticks before the contact tick. */
function runWithShield(contactIn: number, early: number): World {
  const { w } = setup(contactIn);
  const pressAt = contactIn - early;
  for (let t = 1; t <= contactIn + 2; t++) {
    if (t < pressAt) w.step(idle());
    else w.step(shield(t === pressAt));
  }
  return w;
}

describe('AC-PARRY-1 Perfect Parry', () => {
  for (const early of [0, 4, 8]) {
    it(`pressed ${early} ticks before contact → reflect 1.5×, Slow 180, gauge unchanged`, () => {
      const w = runWithShield(30, early);
      expect(w.perfectParries).toBe(1);
      const p = w.projectiles[0]!;
      expect(p.faction).toBe('hero');
      expect(p.vz).toBeCloseTo(6 * TUNING.parry.reflectSpeedMult, 5);
      expect(w.slowActive).toBe(true);
      expect(w.chronoGauge).toBe(0);
    });
  }

  it('Slow lasts exactly 180 unscaled ticks after the parry', () => {
    const { w } = setup(10);
    let slowStartTick = -1;
    let unscaledTicks = 0;
    for (let t = 1; t < 400; t++) {
      w.step(t >= 8 ? shield(t === 8) : idle());
      if (slowStartTick < 0 && w.slowActive) slowStartTick = t;
      if (slowStartTick >= 0) unscaledTicks++;
      if (slowStartTick >= 0 && !w.slowActive) break;
    }
    // Slow ticks + hit-stop ticks (Slow does not count down during hit-stop)
    expect(unscaledTicks).toBe(TUNING.chrono.slowDurationTicks + TUNING.hitStop.onPerfectParry);
  });

  it('pressed 9+ ticks early → normal block, no Slow', () => {
    const w = runWithShield(30, 9);
    expect(w.perfectParries).toBe(0);
    expect(w.slowActive).toBe(false);
    expect(w.hero.halfHearts).toBe(TUNING.hero.halfHearts - 1); // 50% of 2
  });

  it('no shield → full damage, no Slow', () => {
    const { w } = setup(10);
    for (let t = 0; t < 14; t++) w.step(idle());
    expect(w.hero.halfHearts).toBe(TUNING.hero.halfHearts - 2);
    expect(w.slowActive).toBe(false);
  });

  it('pressed after contact → damage, no Slow', () => {
    const { w } = setup(10);
    for (let t = 1; t <= 11; t++) w.step(idle());
    w.step(shield(true));
    expect(w.hero.halfHearts).toBe(TUNING.hero.halfHearts - 2);
    expect(w.slowActive).toBe(false);
  });

  it('parry during an active Slow grants +35 gauge instead of re-triggering', () => {
    const w = runWithShield(20, 2);
    expect(w.slowActive).toBe(true);
    const before = w.slowTicks;
    w.hero.shieldUp = false;
    w.spawnProjectile('enemy', 0, w.hero.radius + 0.26 + 0.05, 0, -6, 2);
    // Run out the hit-stop, then raise the shield right before contact.
    while (w.freezeTicks > 0) w.step(idle());
    w.step(shield(true));
    for (let i = 0; i < 5; i++) w.step(shield(false));
    expect(w.perfectParries).toBe(2);
    expect(w.chronoGauge).toBe(TUNING.chrono.gainPerfectParry);
    expect(w.slowTicks).toBeLessThanOrEqual(before);
  });
});

describe('AC-SLOW-1 time dilation', () => {
  it('enemies move at 0.25× during Slow; hero at full speed; resets after 180 ticks', () => {
    const w = new World(1);
    const e = w.spawnEnemy('slime', 10, -10);
    w.hero.x = -10;
    w.hero.z = 10;
    // measure normal speed
    let x0 = e.x;
    let z0 = e.z;
    w.step(idle());
    const normal = Math.hypot(e.x - x0, e.z - z0);
    w.startSlow();
    x0 = e.x;
    z0 = e.z;
    w.step(idle());
    const slowed = Math.hypot(e.x - x0, e.z - z0);
    expect(slowed).toBeCloseTo(normal * TUNING.chrono.enemyTimeScale, 6);
    const hx = w.hero.x;
    w.step({ ...emptyInputFrame(), moveX: 1 });
    expect(w.hero.x - hx).toBeCloseTo(TUNING.hero.moveSpeed / 60, 6);
    for (let i = 0; i < TUNING.chrono.slowDurationTicks; i++) w.step(idle());
    expect(w.slowActive).toBe(false);
    expect(e.timeScale).toBe(1);
  });

  it('enemy projectiles slow down; hero projectiles do not', () => {
    const w = new World(1);
    w.hero.x = 10;
    w.hero.z = 10;
    const ep = w.spawnProjectile('enemy', -5, -5, 6, 0, 2);
    const hp = w.spawnProjectile('hero', -5, 5, 6, 0, 2);
    w.startSlow();
    const ex = ep.x;
    const hx = hp.x;
    w.step(idle());
    expect(ep.x - ex).toBeCloseTo((6 / 60) * 0.25, 6);
    expect(hp.x - hx).toBeCloseTo(6 / 60, 6);
  });
});

describe('AC-SLOW-2 hit-stop during Slow', () => {
  it('freezes everything and Slow does not count down', () => {
    const w = new World(1);
    const e = w.spawnEnemy('slime', 5, -5);
    w.startSlow();
    w.step(idle());
    const remaining = w.slowTicks;
    w.hitStop(6);
    const ex = e.x;
    const hx = w.hero.x;
    for (let i = 0; i < 6; i++) w.step({ ...emptyInputFrame(), moveX: 1 });
    expect(w.slowTicks).toBe(remaining);
    expect(e.x).toBe(ex);
    expect(w.hero.x).toBe(hx);
    w.step(idle());
    expect(w.slowTicks).toBe(remaining - 1);
  });
});

describe('manual Chrono Slow', () => {
  it('needs a full gauge and spends it', () => {
    const w = new World(1);
    const f = emptyInputFrame();
    f.pressed.chrono = true;
    w.step(f);
    expect(w.slowActive).toBe(false);
    w.chronoGauge = 100;
    w.step(f);
    expect(w.slowActive).toBe(true);
    expect(w.chronoGauge).toBe(0);
  });
});

describe('sword cuts projectiles (owner request)', () => {
  function swing(): InputFrame {
    const f = emptyInputFrame();
    f.pressed.attack = f.held.attack = true;
    return f;
  }

  it('a swing destroys an incoming shot in front, with no damage and no Slow', () => {
    const w = new World(3);
    w.hero.x = 0;
    w.hero.z = 0;
    w.hero.facing = 0;
    w.spawnProjectile('enemy', 0, 3, 0, -6, 2);
    w.step(swing());
    for (let i = 0; i < 40; i++) w.step(idle());
    expect(w.projectiles).toHaveLength(0);
    expect(w.hero.halfHearts).toBe(TUNING.hero.halfHearts);
    expect(w.slowActive).toBe(false);
    expect(w.perfectParries).toBe(0);
  });

  it('a shot from behind still hits during a swing', () => {
    const w = new World(3);
    w.hero.x = 0;
    w.hero.z = 0;
    w.hero.facing = 0;
    w.spawnProjectile('enemy', 0, -1.2, 0, 6, 2);
    w.step(swing());
    for (let i = 0; i < 10; i++) w.step(idle());
    expect(w.hero.halfHearts).toBe(TUNING.hero.halfHearts - 2);
  });

  it('a shot arriving after the swing ends still hits', () => {
    const w = new World(3);
    w.hero.x = 0;
    w.hero.z = 0;
    w.hero.facing = 0;
    w.spawnProjectile('enemy', 0, 6, 0, -6, 2);
    w.step(swing());
    for (let i = 0; i < 80; i++) w.step(idle());
    expect(w.hero.halfHearts).toBe(TUNING.hero.halfHearts - 2);
  });
});
