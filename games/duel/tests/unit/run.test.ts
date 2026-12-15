import { describe, expect, it } from 'vitest';
import { emptyInput, runReplay, type InputFrame } from '@arena/core/sim';
import { DuelRun } from '../../src/sim/run';
import { DUEL_DIRECTOR } from '../../src/sim/hours';

const idle = (): InputFrame => emptyInput();

/** Kill every live foe outright (tests drive the run, not the swordplay). */
function wipe(run: DuelRun): void {
  for (const f of run.sim.combat.foes()) run.sim.combat.killFoe(f, false);
}

function stepUntil(run: DuelRun, pred: () => boolean, maxSec = 120, each?: () => void): void {
  for (let i = 0; i < maxSec * 60 && !pred(); i++) {
    run.step(idle());
    each?.();
  }
}

describe('Hours 1–4', () => {
  it('Hour 1 is coglings only; later hours unlock duelists and gunners', () => {
    const run = new DuelRun(1);
    const kinds = (h: number) => new Set(run.director.plan(h).spawns.map((s) => s.kind));
    expect([...kinds(1)]).toEqual(['cogling']);
    expect(kinds(2).has('duelist') || kinds(3).has('duelist')).toBe(true);
    expect(kinds(3).has('gunner')).toBe(true);
  });

  it('Hour 4 is the Pendulum Warden', () => {
    const run = new DuelRun(1);
    expect(run.director.plan(4).boss).toBe('warden');
    expect(DUEL_DIRECTOR.bossEvery).toBe(4);
  });

  it('clearing an hour brings a breather, then the next hour', () => {
    const run = new DuelRun(2);
    run.begin();
    expect(run.hour).toBe(1);
    expect(run.mode).toBe('fight');
    stepUntil(run, () => run.mode !== 'fight', 120, () => wipe(run));
    expect(run.mode).toBe('breather');
    stepUntil(run, () => run.mode === 'fight');
    expect(run.hour).toBe(2);
    expect(run.drainEvents().some((e) => e.type === 'hourClear' && e.hour === 1)).toBe(true);
  });

  it('the clock hands start sweeping from Hour 3', () => {
    const run = new DuelRun(3);
    run.begin(2);
    expect(run.sim.hands.sweepEvery).toBe(0);
    run.begin(3);
    expect(run.sim.hands.sweepEvery).toBeGreaterThan(0);
  });

  it('a hero death loses the run', () => {
    const run = new DuelRun(4);
    run.begin();
    run.sim.hero.hp = 1;
    run.sim.combat.resolveIncoming({ dmg: 50, posture: 0, fromX: 0, fromZ: 0, source: 0, unblockable: true });
    run.step(idle());
    expect(run.mode).toBe('lost');
    expect(run.drainEvents().some((e) => e.type === 'lost')).toBe(true);
  });
});

describe('Pendulum Warden', () => {
  function bossFight(seed = 5) {
    const run = new DuelRun(seed);
    run.begin(4);
    stepUntil(run, () => run.sim.combat.foes().some((f) => f.type === 'warden'), 10);
    const w = run.sim.combat.foes().find((f) => f.type === 'warden')!;
    return { run, w };
  }

  it('enters phase 2 instead of dying on the first lethal blow, and turns faster and nastier', () => {
    const { run, w } = bossFight();
    const windup = w.windupMult;
    run.sim.combat.killFoe(w, true);
    run.step(idle());
    expect(w.dead).toBe(false);
    expect(w.phases).toBe(1);
    expect(run.sim.brain(w.id)?.phase).toBe(2);
    expect(w.windupMult).toBeLessThan(windup);
    expect(run.sim.hands.sweepEvery).toBeGreaterThan(0);
    expect(run.drainEvents().some((e) => e.type === 'bossPhase' && e.phase === 2)).toBe(true);
  });

  it('summons coglings in phase 2', () => {
    const { run, w } = bossFight();
    run.sim.combat.killFoe(w, true);
    stepUntil(run, () => run.sim.combat.foes().some((f) => f.type === 'cogling'), 30);
    expect(run.sim.combat.foes().some((f) => f.type === 'cogling')).toBe(true);
  });

  it('killing it in phase 2 wins the slice-8 campaign', () => {
    const { run, w } = bossFight();
    run.sim.combat.killFoe(w, true);
    run.step(idle());
    run.sim.combat.killFoe(w, true);
    stepUntil(run, () => run.mode !== 'fight', 60, () => wipe(run));
    expect(run.mode).toBe('won');
    expect(run.drainEvents().some((e) => e.type === 'won')).toBe(true);
  });

  it('is super-armored: heavies do not stun it', () => {
    const { run, w } = bossFight();
    run.sim.combat.damageFoe(w, 10, 10, true);
    expect(w.state).not.toBe('stun');
  });
});

describe('Duel run determinism', () => {
  it('a run through Hour 1 with a scripted hero hashes the same at 60 Hz and 120 Hz', () => {
    const script = (t: number) => {
      const f = emptyInput();
      f.moveX = Math.sin(t / 50);
      f.moveZ = Math.cos(t / 70);
      if (t % 14 === 0) f.pressed.strike = f.held.strike = true;
      if (t % 41 === 0) f.pressed.guard = f.held.guard = true;
      return f;
    };
    const make = () => {
      const run = new DuelRun(21);
      run.begin();
      return { world: { hash: () => run.hash() }, step: (f: InputFrame) => run.step(f) };
    };
    const a = runReplay({ make, script, ticks: 900, renderHz: 60 });
    expect(runReplay({ make, script, ticks: 900, renderHz: 120 }).hash).toBe(a.hash);
  });
});
