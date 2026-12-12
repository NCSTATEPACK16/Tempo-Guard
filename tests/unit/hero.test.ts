import { describe, expect, it } from 'vitest';
import { emptyInputFrame, type ActionName, type InputFrame } from '../../src/sim/input';
import { TUNING } from '../../src/sim/tuning';
import { World } from '../../src/sim/world';

function press(a: ActionName, extra: Partial<InputFrame> = {}): InputFrame {
  const f = { ...emptyInputFrame(), ...extra };
  f.pressed[a] = true;
  f.held[a] = true;
  return f;
}
const idle = (): InputFrame => emptyInputFrame();
function run(w: World, n: number, f: () => InputFrame = idle): void {
  for (let i = 0; i < n; i++) w.step(f());
}

describe('3-hit combo', () => {
  it('chains steps 0 → 1 → 2 within the window, then resets', () => {
    const w = new World();
    const steps: number[] = [];
    for (let i = 0; i < 4; i++) {
      w.step(press('attack'));
      steps.push(w.hero.comboStep);
      run(w, TUNING.combo.recoverTicks);
    }
    expect(steps).toEqual([0, 1, 2, 0]);
    run(w, TUNING.combo.chainWindowTicks + 1);
    w.step(press('attack'));
    expect(w.hero.comboStep).toBe(0);
  });

  it('damages an enemy in front and triggers hit-stop', () => {
    const w = new World();
    w.hero.facing = 0;
    const e = w.spawnEnemy('dummy', w.hero.x, w.hero.z + 1.2, 10);
    w.step(press('attack'));
    expect(e.hp).toBe(10 - TUNING.combo.damage[0]!);
    expect(w.freezeTicks).toBe(TUNING.hitStop.onHit);
  });

  it('misses an enemy behind', () => {
    const w = new World();
    w.hero.facing = 0;
    const e = w.spawnEnemy('dummy', w.hero.x, w.hero.z - 1.2, 10);
    w.step(press('attack'));
    expect(e.hp).toBe(10);
  });

  it('buffers an attack pressed during recovery for up to 4 ticks', () => {
    const w = new World();
    w.step(press('attack'));
    run(w, TUNING.combo.recoverTicks - 3);
    w.step(press('attack')); // too early, buffered
    run(w, 3);
    expect(w.hero.comboStep).toBe(1);
  });
});

describe('dash', () => {
  it('lasts 12 ticks, moves dash speed, then cools down 30 ticks', () => {
    const w = new World();
    const z0 = w.hero.z;
    w.step(press('dash', { moveY: -1 }));
    run(w, TUNING.dash.durationTicks - 1);
    expect(w.hero.dashAge).toBe(-1);
    expect(z0 - w.hero.z).toBeCloseTo((TUNING.dash.speed * TUNING.dash.durationTicks) / 60, 3);
    w.step(press('dash'));
    expect(w.hero.dashAge).toBe(-1);
    run(w, TUNING.dash.cooldownTicks);
    w.step(press('dash'));
    expect(w.hero.dashAge).toBeGreaterThanOrEqual(0);
  });

  it('is invulnerable on dash ticks 2..9 only', () => {
    const w = new World();
    w.step(press('dash', { moveX: 1 }));
    const inv: boolean[] = [w.heroInvulnerable];
    for (let i = 1; i < TUNING.dash.durationTicks; i++) {
      w.step(idle());
      inv.push(w.heroInvulnerable);
    }
    // inv[k] = state after the dash has aged k+1 ticks
    const ages = inv.map((v, k) => (v ? k + 1 : -1)).filter((a) => a > 0);
    expect(ages[0]).toBe(TUNING.dash.iFrameStart);
    expect(ages[ages.length - 1]).toBe(TUNING.dash.iFrameEnd);
  });
});

describe('hit-stop', () => {
  it('freezes the hero and the tick counter', () => {
    const w = new World();
    w.hitStop(5);
    const x = w.hero.x;
    const t = w.tick;
    run(w, 5, () => ({ ...emptyInputFrame(), moveX: 1 }));
    expect(w.hero.x).toBe(x);
    expect(w.tick).toBe(t);
    w.step({ ...emptyInputFrame(), moveX: 1 });
    expect(w.hero.x).toBeGreaterThan(x);
  });
});

describe('damage', () => {
  it('removes half-hearts and grants invulnerability', () => {
    const w = new World();
    expect(w.damageHero(2, 0, 0)).toBe(true);
    expect(w.hero.halfHearts).toBe(TUNING.hero.halfHearts - 2);
    expect(w.damageHero(2, 0, 0)).toBe(false);
  });
});
