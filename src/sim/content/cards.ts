export type CardRarity = 'common' | 'rare' | 'epic';

export type CardId =
  | 'card.twin_star_bolt'
  | 'card.chain_lightning'
  | 'card.mirror_shield'
  | 'card.heart_container'
  | 'card.swift_boots'
  | 'card.keen_edge'
  | 'card.chrono_battery'
  | 'card.quick_draw';

export interface CardDef {
  id: CardId;
  name: string;
  rarity: CardRarity;
  text: string;
}

/** Gem Shrine cards (PRD §0: 6–8 cards for MVP). Magnitudes live in TUNING.cards. */
export const CARDS: readonly CardDef[] = [
  { id: 'card.twin_star_bolt', name: 'Twin Star-Bolt', rarity: 'rare', text: 'Star-Bolt fires two shots.' },
  { id: 'card.chain_lightning', name: 'Chain Lightning', rarity: 'epic', text: 'Star-Bolt hits arc to a nearby foe.' },
  { id: 'card.mirror_shield', name: 'Mirror Shield', rarity: 'rare', text: 'Blocked shots bounce back at foes.' },
  { id: 'card.heart_container', name: 'Heart Container', rarity: 'common', text: '+1 heart and a full heal.' },
  { id: 'card.swift_boots', name: 'Swift Boots', rarity: 'common', text: 'Move faster.' },
  { id: 'card.keen_edge', name: 'Keen Edge', rarity: 'rare', text: 'Combo finisher hits harder.' },
  { id: 'card.chrono_battery', name: 'Chrono Battery', rarity: 'common', text: 'Chrono gauge fills faster.' },
  { id: 'card.quick_draw', name: 'Quick Draw', rarity: 'common', text: 'Star-Bolt recharges faster.' },
];

export function cardById(id: string): CardDef | undefined {
  return CARDS.find((c) => c.id === id);
}
