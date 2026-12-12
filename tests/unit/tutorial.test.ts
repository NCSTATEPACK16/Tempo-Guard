import { describe, expect, it } from 'vitest';
import { emptyInputFrame, type InputFrame } from '../../src/sim/input';
import { Tutorial } from '../../src/sim/tutorial';

function frame(p: Partial<InputFrame> & { press?: 'attack' | 'dash' | 'parry' }): InputFrame {
  const f = { ...emptyInputFrame(), ...p };
  if (p.press) f.pressed[p.press] = f.held[p.press] = true;
  return f;
}

describe('Tutorial', () => {
  it('advances move → slash → dash → parry → done', () => {
    const t = new Tutorial();
    for (let i = 0; i < 40 && t.step === 'move'; i++) t.stepSim(frame({ moveX: 1 }));
    expect(t.step).toBe('slash');
    // Face the dummy (at 0,-1) from the right side and slash it.
    const w = t.world;
    for (let i = 0; i < 200 && t.step === 'slash'; i++) {
      w.hero.x = 0;
      w.hero.z = 0.2;
      w.hero.facing = Math.PI;
      t.stepSim(frame(i % 20 === 0 ? { press: 'attack' } : {}));
    }
    expect(t.step).toBe('dash');
    t.stepSim(frame({ press: 'dash', moveX: 1 }));
    for (let i = 0; i < 10; i++) t.stepSim(frame({})); // hit-stop from the last slash may delay the dash
    expect(t.step).toBe('parry');
    expect(w.enemies.some((e) => e.kind === 'imp')).toBe(true);
    w.perfectParries = 1;
    t.stepSim(frame({}));
    expect(t.done).toBe(true);
  });

  it('the hero cannot die', () => {
    const t = new Tutorial();
    t.world.hero.halfHearts = 1;
    t.world.damageHero(5, 0, 0);
    t.stepSim(frame({}));
    expect(t.world.hero.halfHearts).toBe(12);
  });
});
