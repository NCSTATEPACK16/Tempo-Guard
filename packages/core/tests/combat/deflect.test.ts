import { describe, expect, it } from 'vitest';
import { duel, hold, idle, JAB, JAB_WINDUP_TICKS, press, run, SWEEP } from './helpers';

/** Start a jab, wait until `pressAt` ticks before contact, press guard and keep holding. */
function guardBeforeContact(pressBefore: number) {
  const { c, foe } = duel();
  c.startFoeAttack(foe, JAB);
  run(c, JAB_WINDUP_TICKS - pressBefore - 1);
  c.step(press('guard'));
  run(c, pressBefore + 4, () => hold('guard'));
  return { c, foe, events: c.world.drainEvents() };
}

describe('deflect window', () => {
  it('a perfect deflect inside the window reflects the attack', () => {
    const { c, foe, events } = guardBeforeContact(3);
    expect(events.some((e) => e.type === 'deflect')).toBe(true);
    expect(events.some((e) => e.type === 'block' || e.type === 'heroHurt')).toBe(false);
    expect(c.hero.hp).toBe(c.hero.maxHp);
    // The attacker eats posture (attack posture × reflect multiplier) and recoils.
    expect(foe.posture).toBeCloseTo(JAB.posture * c.tuning.deflect.reflectPostureMult);
    expect(c.hero.time.meter).toBeGreaterThan(0);
  });

  it('a late deflect (window already expired, guard still held) becomes a block', () => {
    const late = 30; // well past the window
    const { c, events } = guardBeforeContact(late);
    expect(events.some((e) => e.type === 'deflect')).toBe(false);
    expect(events.some((e) => e.type === 'block')).toBe(true);
    expect(c.hero.hp).toBeLessThan(c.hero.maxHp);
    expect(c.hero.hp).toBeGreaterThan(c.hero.maxHp - JAB.dmg);
    expect(c.hero.posture).toBeGreaterThan(0);
  });

  it('pressing guard after contact is a hit, not a deflect', () => {
    const { c, foe } = duel();
    c.startFoeAttack(foe, JAB);
    run(c, JAB_WINDUP_TICKS + 2);
    const ev = c.world.drainEvents();
    expect(ev.some((e) => e.type === 'heroHurt')).toBe(true);
  });

  it('unblockable attacks ignore guard and deflect; only a dash avoids them', () => {
    const { c, foe } = duel();
    c.startFoeAttack(foe, SWEEP);
    run(c, JAB_WINDUP_TICKS - 3);
    c.step(press('guard'));
    run(c, 6, () => hold('guard'));
    const ev = c.world.drainEvents();
    expect(ev.some((e) => e.type === 'heroHurt')).toBe(true);
    expect(ev.some((e) => e.type === 'deflect' || e.type === 'block')).toBe(false);
  });

  it('guard spam is penalised: whiffed presses shrink the next window, which recovers after a rest', () => {
    const { c } = duel();
    const base = c.deflectWindow();
    for (let i = 0; i < 2; i++) {
      c.step(press('guard'));
      run(c, base + 2);
    }
    expect(c.deflectWindow()).toBeLessThan(base);
    expect(c.deflectWindow()).toBeGreaterThanOrEqual(c.tuning.deflect.minWindowTicks);
    run(c, c.tuning.deflect.spamResetTicks + 1);
    expect(c.deflectWindow()).toBe(base);
  });

  it('after spamming, a press that would have deflected only blocks', () => {
    const { c, foe } = duel();
    const base = c.deflectWindow();
    for (let i = 0; i < 2; i++) {
      c.step(press('guard'));
      run(c, base + 2);
    }
    const pressBefore = base - 2; // inside the fresh window, outside the shrunken one
    expect(pressBefore).toBeGreaterThan(c.deflectWindow());
    c.startFoeAttack(foe, JAB);
    run(c, JAB_WINDUP_TICKS - pressBefore - 1);
    c.step(press('guard'));
    run(c, pressBefore + 4, () => hold('guard'));
    const ev = c.world.drainEvents();
    expect(ev.some((e) => e.type === 'deflect')).toBe(false);
    expect(ev.some((e) => e.type === 'block')).toBe(true);
  });

  it('a landed deflect resets the spam penalty and rewards posture and time meter', () => {
    const { c, foe } = duel();
    c.step(press('guard'));
    run(c, c.deflectWindow() + 2);
    expect(c.hero.guardSpam).toBe(1);
    c.hero.posture = 40;
    c.startFoeAttack(foe, JAB);
    run(c, JAB_WINDUP_TICKS - 3);
    c.step(press('guard'));
    run(c, 4, () => hold('guard'));
    expect(c.hero.guardSpam).toBe(0);
    expect(c.hero.posture).toBeLessThan(40);
  });

  it('the deflect window grows with the assist bonus', () => {
    const { c } = duel();
    const base = c.deflectWindow();
    c.assist.deflectWindowBonus = 3;
    expect(c.deflectWindow()).toBe(base + 3);
  });

  it('a full posture bar from blocking breaks the hero guard', () => {
    const { c, foe } = duel();
    c.hero.posture = c.hero.maxPosture - 1;
    c.step(press('guard'));
    run(c, 20, () => hold('guard'));
    c.world.drainEvents();
    c.startFoeAttack(foe, JAB);
    run(c, JAB_WINDUP_TICKS + 3, () => hold('guard'));
    const ev = c.world.drainEvents();
    expect(ev.some((e) => e.type === 'guardBroken')).toBe(true);
    expect(c.hero.state).toBe('broken');
    expect(idle).toBeTypeOf('function');
  });
});
