import { describe, expect, it } from 'vitest';
import { QUEST_STAGES } from '../../src/sim/content/stages';
import { emptyInputFrame } from '../../src/sim/input';
import { Run } from '../../src/sim/run';

const idle = emptyInputFrame;

/** Kill every hostile instantly so waves advance. */
function clearHostiles(run: Run): void {
  for (const e of run.world.enemies) if (e.kind !== 'pot') run.world.damageEnemy(e, 999, 0, 0);
}

function playToEnd(run: Run, maxTicks = 20000): void {
  for (let i = 0; i < maxTicks && run.status === 'playing'; i++) {
    run.world.hero.invulnTicks = 999; // keep the hero alive
    clearHostiles(run);
    run.step(idle());
  }
}

describe('Run', () => {
  it('spawns waves in order and finishes stage 1', () => {
    const run = new Run(5);
    const seen: number[] = [];
    for (let i = 0; i < 20000 && run.status === 'playing'; i++) {
      run.world.hero.invulnTicks = 999;
      if (run.waveIndex >= 0 && !seen.includes(run.waveIndex)) seen.push(run.waveIndex);
      clearHostiles(run);
      run.step(idle());
    }
    expect(seen).toEqual(QUEST_STAGES[0]!.waves.map((_, i) => i));
    expect(run.status).toBe(QUEST_STAGES.length > 1 ? 'stageClear' : 'won');
  });

  it('places pots at stage start', () => {
    const run = new Run(5);
    expect(run.world.enemies.filter((e) => e.kind === 'pot')).toHaveLength(QUEST_STAGES[0]!.pots);
    expect(run.world.hostilesAlive).toBe(0);
  });

  it('is lost when the hero runs out of hearts', () => {
    const run = new Run(5);
    run.world.hero.halfHearts = 0;
    run.step(idle());
    expect(run.status).toBe('lost');
  });

  it('collects floor gems when the stage clears', () => {
    const run = new Run(5);
    run.world.spawnLoot('gem', 10, 10, 7);
    playToEnd(run);
    expect(run.world.runGems).toBeGreaterThanOrEqual(7);
  });

  it('same seed → same wave spawn positions', () => {
    const pos = (seed: number) => {
      const run = new Run(seed);
      for (let i = 0; i < 70; i++) run.step(idle());
      return run.world.enemies.map((e) => `${e.kind}@${e.x.toFixed(4)},${e.z.toFixed(4)}`).join(';');
    };
    expect(pos(9)).toBe(pos(9));
    expect(pos(9)).not.toBe(pos(10));
  });

  it('snapshot round-trips hearts, gauge, bolts, gems and cards', () => {
    const run = new Run(11);
    run.world.hero.halfHearts = 7;
    run.world.chronoGauge = 40;
    run.world.hero.boltCharges = 1;
    run.world.runGems = 23;
    run.draftedCards.push('card.mirror_shield');
    const snap = run.snapshot();
    const r2 = Run.fromSnapshot(JSON.parse(JSON.stringify(snap)));
    expect(r2.snapshot()).toEqual(snap);
  });
});

describe('loot', () => {
  it('gems are picked up and hearts heal (capped)', () => {
    const run = new Run(1);
    const w = run.world;
    w.hero.halfHearts = 11;
    w.spawnLoot('gem', w.hero.x, w.hero.z, 3);
    w.spawnLoot('heart', w.hero.x, w.hero.z, 2);
    w.step(idle());
    expect(w.runGems).toBe(3);
    expect(w.hero.halfHearts).toBe(12);
  });

  it('enemies drop gems on death', () => {
    const run = new Run(1);
    const w = run.world;
    const e = w.spawnEnemy('slime', 5, 5);
    w.damageEnemy(e, 99, 0, 0);
    expect(w.loot.some((l) => l.kind === 'gem')).toBe(true);
  });
});

describe('Wisp Mage', () => {
  it('telegraphs an area attack that hurts a hero who stays inside', () => {
    const run = new Run(1);
    const w = run.world;
    w.enemies = [];
    w.hero.x = 0;
    w.hero.z = 0;
    const m = w.spawnEnemy('mage', 0, -7.5);
    m.aiTimer = 0;
    let sawHazard = false;
    for (let i = 0; i < 200; i++) {
      w.hero.x = 0;
      w.hero.z = 0;
      w.step(idle());
      if (w.hazards.length) sawHazard = true;
    }
    expect(sawHazard).toBe(true);
    expect(w.hero.halfHearts).toBeLessThan(12);
  });
});
