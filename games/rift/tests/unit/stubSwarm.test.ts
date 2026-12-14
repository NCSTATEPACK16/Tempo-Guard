import { describe, expect, it } from 'vitest';
import { emptyInput, runReplay } from '@arena/core/sim';
import { StubSwarm } from '../../src/sim/stubSwarm';
import { FOE_KINDS } from '../../src/data/foes';

const make = () => {
  const s = new StubSwarm({ seed: 99, target: 300 });
  return { world: { hash: () => s.hash() }, step: () => s.step(), s };
};

describe('stub swarm', () => {
  it('replays 600 ticks identically at 60 and 120 Hz', () => {
    const script = () => emptyInput();
    const r60 = runReplay({ make, script, ticks: 600, renderHz: 60 });
    const r120 = runReplay({ make, script, ticks: 600, renderHz: 120 });
    expect(r60.ticks).toBe(600);
    expect(r120.hash).toBe(r60.hash);
  });

  it('fills to its target and never exceeds it', () => {
    const s = new StubSwarm({ seed: 3, target: 400 });
    let max = 0;
    for (let i = 0; i < 600; i++) {
      s.step();
      max = Math.max(max, s.foeCount);
    }
    expect(max).toBe(400);
    expect(s.foeCount).toBeGreaterThan(380);
  });

  it('churns foes so pool slots are freed and reused', () => {
    const s = new StubSwarm({ seed: 5, target: 200, churn: 0.2 });
    for (let i = 0; i < 120; i++) s.step();
    const before = new Set(s.world.entities.map((e) => e.id));
    for (let i = 0; i < 600; i++) s.step();
    const after = s.world.entities.map((e) => e.id);
    expect(after.filter((id) => !before.has(id)).length).toBeGreaterThan(20);
  });

  it('spawns every foe kind in the mix', () => {
    const s = new StubSwarm({ seed: 11, target: 400 });
    for (let i = 0; i < 300; i++) s.step();
    const kinds = new Set(s.world.entities.filter((e) => !e.hero).map((e) => e.kind));
    expect(kinds.size).toBe(FOE_KINDS.length);
  });
});
