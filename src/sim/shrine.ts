import { CARDS, type CardDef } from './content/cards';
import { Rng } from './rng';
import { TUNING } from './tuning';

/** Offset so Shrine draft streams never coincide with stage spawn streams. */
const SHRINE_STREAM = 1000;

export function cardCost(c: CardDef): number {
  return TUNING.shrine.costs[c.rarity];
}

/**
 * AC-SHRINE-1: 3 distinct cards drawn through the seeded RNG. Depends only on
 * (runSeed, stage), so a reload offers the same cards; already-owned cards are skipped.
 */
export function draftOffer(runSeed: number, stage: number, owned: readonly string[] = []): CardDef[] {
  const rng = Rng.derive(runSeed, SHRINE_STREAM + stage);
  const order = rng.shuffle(CARDS);
  return order.filter((c) => !owned.includes(c.id)).slice(0, TUNING.shrine.offerCount);
}
