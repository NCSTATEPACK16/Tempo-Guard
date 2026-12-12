import { TUNING } from './tuning';

/** PRD §0.1 / AC-GEM-1: 25% of unspent runGems are banked at run end. */
export function bankedGems(runGems: number): number {
  return Math.floor(TUNING.gems.bankRatio * Math.max(0, runGems));
}
