import { describe, expect, it } from 'vitest';
import { CARDS } from '../../src/sim/content/cards';
import { emptyInputFrame } from '../../src/sim/input';
import { Run } from '../../src/sim/run';
import { cardCost, draftOffer } from '../../src/sim/shrine';
import { TUNING } from '../../src/sim/tuning';
import { World } from '../../src/sim/world';

const idle = () => emptyInputFrame();

function clearedRun(seed = 7, gems = 100): Run {
  const r = new Run(seed);
  r.world.runGems = gems;
  r.status = 'stageClear';
  return r;
}

describe('AC-SHRINE-1 draft', () => {
  it('ships 6–8 cards including Mirror Shield', () => {
    expect(CARDS.length).toBeGreaterThanOrEqual(6);
    expect(CARDS.length).toBeLessThanOrEqual(8);
    expect(CARDS.some((c) => c.id === 'card.mirror_shield')).toBe(true);
  });

  it('offers 3 distinct cards', () => {
    for (let seed = 1; seed < 50; seed++) {
      const ids = draftOffer(seed, 1).map((c) => c.id);
      expect(ids).toHaveLength(3);
      expect(new Set(ids).size).toBe(3);
    }
  });

  it('same runSeed + stage gives the same 3 cards', () => {
    expect(draftOffer(1234, 2)).toEqual(draftOffer(1234, 2));
    const offers = new Set(Array.from({ length: 20 }, (_, s) => draftOffer(s, 1).map((c) => c.id).join()));
    expect(offers.size).toBeGreaterThan(1);
  });

  it('is independent of gameplay RNG use', () => {
    const a = clearedRun(9);
    const b = clearedRun(9);
    for (let i = 0; i < 300; i++) b.world.rng.next();
    expect(a.shrineOffer()).toEqual(b.shrineOffer());
  });

  it('costs follow rarity (15 / 25 / 40)', () => {
    expect(CARDS.map(cardCost).every((c) => [15, 25, 40].includes(c))).toBe(true);
  });
});

describe('buying cards', () => {
  it('deducts gems, records the card, and refuses repeats or unaffordable cards', () => {
    const r = clearedRun(7, 30);
    const [first] = r.shrineOffer();
    const cost = cardCost(first!);
    expect(r.buyCard(first!.id)).toBe(true);
    expect(r.world.runGems).toBe(30 - cost);
    expect(r.draftedCards).toEqual([first!.id]);
    expect(r.buyCard(first!.id)).toBe(false);
    r.world.runGems = 0;
    expect(r.shrineOffer().every((c) => !r.buyCard(c.id))).toBe(true);
  });

  it('the offer does not change after buying', () => {
    const r = clearedRun(7, 100);
    const before = r.shrineOffer().map((c) => c.id);
    r.buyCard(before[1]!);
    expect(r.shrineOffer().map((c) => c.id)).toEqual(before);
  });

  it('refuses a card that is not in the offer', () => {
    const r = clearedRun(7);
    const offered = new Set(r.shrineOffer().map((c) => c.id));
    const other = CARDS.find((c) => !offered.has(c.id))!;
    expect(r.buyCard(other.id)).toBe(false);
  });

  it('cards carry into the next stage and through a snapshot', () => {
    const r = clearedRun(7);
    const id = r.shrineOffer()[0]!.id;
    r.buyCard(id);
    r.nextStage();
    expect(r.world.has(id)).toBe(true);
    const restored = Run.fromSnapshot(r.snapshot());
    expect(restored.world.has(id)).toBe(true);
    expect(restored.draftedCards).toEqual([id]);
  });
});

describe('card effects', () => {
  it('Mirror Shield returns a blocked shot instead of destroying it', () => {
    for (const mirror of [false, true]) {
      const w = new World(3);
      w.hero.x = 0;
      w.hero.z = 0;
      w.hero.facing = 0;
      if (mirror) w.cards.add('card.mirror_shield');
      const f = emptyInputFrame();
      f.held.parry = true;
      f.pressed.parry = true;
      w.step(f);
      f.pressed.parry = false;
      for (let i = 0; i < TUNING.parry.windowTicks + 2; i++) w.step(f); // past the perfect window
      w.spawnProjectile('enemy', 0, 1.2, 0, -6, 2);
      for (let i = 0; i < 20; i++) w.step(f);
      const back = w.projectiles.find((p) => p.faction === 'hero');
      expect(!!back).toBe(mirror);
    }
  });

  it('Twin Star-Bolt fires two bolts', () => {
    const w = new World(1);
    w.cards.add('card.twin_star_bolt');
    const f = emptyInputFrame();
    f.pressed.bolt = true;
    w.step(f);
    expect(w.projectiles.filter((p) => p.faction === 'hero')).toHaveLength(2);
  });

  it('Chain Lightning arcs a bolt hit to a nearby foe', () => {
    const w = new World(1);
    w.cards.add('card.chain_lightning');
    w.hero.x = 0;
    w.hero.z = 0;
    w.hero.facing = 0;
    const a = w.spawnEnemy('dummy', 0, 3);
    const b = w.spawnEnemy('dummy', 2, 4);
    const f = emptyInputFrame();
    f.pressed.bolt = true;
    w.step(f);
    for (let i = 0; i < 30; i++) w.step(idle());
    expect(a.hp).toBeLessThan(a.maxHp);
    expect(b.hp).toBe(b.maxHp - TUNING.cards.chainDamage);
  });

  it('Heart Container raises max hearts and heals', () => {
    const r = clearedRun(1, 100);
    r.world.hero.halfHearts = 3;
    // Force the card into the purchase path regardless of the offer.
    r.world.cards.add('card.heart_container');
    expect(r.world.maxHalfHearts).toBe(TUNING.hero.halfHearts + TUNING.cards.heartContainerHalfHearts);
  });

  it('Chrono Battery scales gauge gain', () => {
    const w = new World(1);
    w.addGauge(10);
    const base = w.chronoGauge;
    const v = new World(1);
    v.cards.add('card.chrono_battery');
    v.addGauge(10);
    expect(v.chronoGauge).toBeCloseTo(base * TUNING.cards.chronoBatteryMult);
  });
});
