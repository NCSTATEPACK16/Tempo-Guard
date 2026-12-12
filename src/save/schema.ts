/** Save schema (PRD §3.4). Bump SAVE_VERSION and add a migration step for any change. */
export const SAVE_VERSION = 1 as const;

export interface RunState {
  runSeed: number;
  mode: 'quest' | 'endless';
  /** Stage number, or wave for endless. */
  stage: number;
  heroHalfHearts: number;
  chronoGauge: number;
  starBoltCharges: number;
  runGems: number;
  draftedCards: string[];
}

export interface LocalStats {
  sessions: number;
  totalPlaySeconds: number;
  runsStarted: number;
  retriesAfterGameOver: number;
  perfectParries: number;
  bossReached: number;
  bossDefeated: number;
  bestEndlessWave: number;
}

export interface Settings {
  masterVol: number;
  sfxVol: number;
  musicVol: number;
  soundInSilentMode: boolean;
  reducedMotion: boolean;
  colorblindMode: boolean;
  touchOverride: 'auto' | 'on' | 'off';
}

export interface SaveData {
  saveVersion: typeof SAVE_VERSION;
  progress: {
    bestStage: number;
    bestEndlessWave: number;
    highScore: number;
    lifetimeGems: number;
    unlockedSkins: string[];
    unlockedWeapons: string[];
    selectedSkin: string;
    selectedWeapon: string;
    endlessUnlocked: boolean;
    sessionCount: number;
    homeScreenTipDismissed: boolean;
    tutorialDone: boolean;
  };
  currentRun: RunState | null;
  settings: Settings;
  stats: LocalStats;
  /** ISO-8601 */
  updatedAt: string;
}

export function defaultSave(now = new Date()): SaveData {
  return {
    saveVersion: SAVE_VERSION,
    progress: {
      bestStage: 0,
      bestEndlessWave: 0,
      highScore: 0,
      lifetimeGems: 0,
      unlockedSkins: ['default'],
      unlockedWeapons: ['default'],
      selectedSkin: 'default',
      selectedWeapon: 'default',
      endlessUnlocked: false,
      sessionCount: 0,
      homeScreenTipDismissed: false,
      tutorialDone: false,
    },
    currentRun: null,
    settings: {
      masterVol: 0.8,
      sfxVol: 0.8,
      musicVol: 0.6,
      soundInSilentMode: false,
      reducedMotion: false,
      colorblindMode: false,
      touchOverride: 'auto',
    },
    stats: {
      sessions: 0,
      totalPlaySeconds: 0,
      runsStarted: 0,
      retriesAfterGameOver: 0,
      perfectParries: 0,
      bossReached: 0,
      bossDefeated: 0,
      bestEndlessWave: 0,
    },
    updatedAt: now.toISOString(),
  };
}
