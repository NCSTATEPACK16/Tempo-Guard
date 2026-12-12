import { describe, expect, it } from 'vitest';
import { QUEST_STAGES } from '../../src/sim/content/stages';
import { emptyInputFrame } from '../../src/sim/input';
import { TUNING } from '../../src/sim/tuning';
import { World } from '../../src/sim/world';

const idle = () => emptyInputFrame();

describe('Armored Beetle', () => {
  it('front armor blocks hits; rear hits land', () => {
    const w = new World(1);
    const b = w.spawnEnemy('beetle', 0, 3);
    b.facing = Math.PI; // facing -z, toward the hero at origin
    const hp = b.hp;
    // Knockback direction +z (hero hitting from the front, pushing away).
    w.damageEnemy(b, 2, 0, 1);
    expect(b.hp).toBe(hp);
    expect(w.stepEvents().some((e) => e.type === 'armor') || w.drainEvents().some((e) => e.type === 'armor')).toBe(true);
    // From behind: knockback toward -z.
    w.damageEnemy(b, 2, 0, -1);
    expect(b.hp).toBe(hp - 2);
  });

  it('armor does not apply while dazed or during Chrono Slow', () => {
    const w = new World(1);
    const b = w.spawnEnemy('beetle', 0, 3);
    b.facing = Math.PI;
    b.aiState = 3;
    const hp0 = b.hp;
    w.damageEnemy(b, 1, 0, 1);
    expect(b.hp).toBe(hp0 - 1);
    const hp1 = b.hp;
    b.aiState = 0;
    w.startSlow();
    w.damageEnemy(b, 1, 0, 1);
    expect(b.hp).toBe(hp1 - 1);
  });

  it('winds up and then charges', () => {
    const w = new World(2);
    w.hero.x = 0;
    w.hero.z = -8;
    const b = w.spawnEnemy('beetle', 0, 0);
    b.aiTimer = 0;
    const states: number[] = [];
    for (let i = 0; i < 120; i++) {
      w.step(idle());
      if (states.at(-1) !== b.aiState) states.push(b.aiState);
    }
    expect(states.slice(0, 2)).toEqual([1, 2]);
  });

  it('is dazed after charging into a wall', () => {
    const w = new World(2);
    w.hero.x = 0;
    w.hero.z = -10;
    const b = w.spawnEnemy('beetle', 8, 0);
    b.aiState = 2;
    b.aiTimer = 2;
    b.dirX = 1;
    b.dirZ = 0;
    for (let i = 0; i < 90 && b.aiState === 2; i++) w.step(idle());
    expect(b.aiState).toBe(3);
  });

  it('a Perfect Parry against a charge stuns it and starts Chrono Slow', () => {
    const w = new World(3);
    w.hero.x = 0;
    w.hero.z = 0;
    w.hero.facing = 0;
    const b = w.spawnEnemy('beetle', 0, 1.25);
    b.aiState = 2;
    b.aiTimer = 1;
    b.dirX = 0;
    b.dirZ = -1;
    const f = emptyInputFrame();
    f.held.parry = true;
    f.pressed.parry = true;
    w.step(f);
    const g = emptyInputFrame();
    g.held.parry = true;
    for (let i = 0; i < 3 && b.aiState === 2; i++) w.step(g);
    expect(b.aiState).toBe(3);
    expect(w.slowActive).toBe(true);
    expect(w.hero.halfHearts).toBe(TUNING.hero.halfHearts);
  });
});

describe('Kronos Wyrm-Knight', () => {
  it('cycles ring → lunge → slam attacks', () => {
    const w = new World(4);
    w.hero.z = -6;
    const boss = w.spawnEnemy('boss', 0, 4);
    let sawRing = false;
    let sawSlam = false;
    let sawLunge = false;
    for (let i = 0; i < 60 * 15; i++) {
      w.hero.invulnTicks = 999;
      w.hero.halfHearts = TUNING.hero.halfHearts;
      w.step(idle());
      if (w.projectiles.length >= TUNING.boss.ringCount) sawRing = true;
      if (w.hazards.length > 0) sawSlam = true;
      if (boss.aiState === 3) sawLunge = true;
    }
    expect([sawRing, sawLunge, sawSlam]).toEqual([true, true, true]);
  });

  it('staggers after enough damage', () => {
    const w = new World(5);
    const boss = w.spawnEnemy('boss', 0, 4);
    for (let i = 0; i < TUNING.boss.staggerEvery; i++) w.damageEnemy(boss, 1, 0, 1);
    expect(boss.aiState).toBe(9);
    expect(w.freezeTicks).toBeGreaterThan(0);
  });
});

describe('Sky Temple quest', () => {
  it('has three stages and the boss closes stage 3', () => {
    expect(QUEST_STAGES).toHaveLength(3);
    const last = QUEST_STAGES[2]!.waves.at(-1)!;
    expect(last.spawns.some((s) => s.kind === 'boss')).toBe(true);
  });
});
