import { DifficultyId } from './types';

export const DIFFICULTY_STORAGE_KEY = 'bastion_of_iron_difficulty_v1';

export interface DifficultyDefinition {
  id: DifficultyId;
  name: string;
  subtitle: string;
  description: string;
  startGold: number;
  startLives: number;
  enemyHpMult: number;
  enemySpeedMult: number;
  bountyMult: number;
  scoreMult: number;
  accentHex: string;
}

export const DIFFICULTY_ORDER: DifficultyId[] = [
  'recruit',
  'commander',
  'warlord',
  'nightmare',
];

export const DIFFICULTY_DEFINITIONS: Record<DifficultyId, DifficultyDefinition> = {
  recruit: {
    id: 'recruit',
    name: 'Recruit',
    subtitle: 'Forgiving Garrison',
    description: 'Generous treasury, reinforced citadel walls, and lighter siege columns.',
    startGold: 265,
    startLives: 25,
    enemyHpMult: 0.78,
    enemySpeedMult: 0.92,
    bountyMult: 1.04,
    scoreMult: 0.85,
    accentHex: '#63d492',
  },
  commander: {
    id: 'commander',
    name: 'Commander',
    subtitle: 'Standard Campaign',
    description: 'Balanced medieval warfare tuned for tactical maze planning and era upgrades.',
    startGold: 210,
    startLives: 20,
    enemyHpMult: 1.0,
    enemySpeedMult: 1.0,
    bountyMult: 0.9,
    scoreMult: 1.0,
    accentHex: '#e8c170',
  },
  warlord: {
    id: 'warlord',
    name: 'Warlord',
    subtitle: 'Relentless Siege',
    description: 'Hardened enemy legions march faster with heavier armor and tighter gold.',
    startGold: 185,
    startLives: 15,
    enemyHpMult: 1.28,
    enemySpeedMult: 1.08,
    bountyMult: 0.82,
    scoreMult: 1.35,
    accentHex: '#f08a3c',
  },
  nightmare: {
    id: 'nightmare',
    name: 'Nightmare',
    subtitle: 'Ironclad Reckoning',
    description: 'Brutal veteran armies, unforgiving breaches, and maximum score multiplier.',
    startGold: 170,
    startLives: 10,
    enemyHpMult: 1.56,
    enemySpeedMult: 1.15,
    bountyMult: 0.74,
    scoreMult: 1.75,
    accentHex: '#ef5350',
  },
};

export function loadSavedDifficulty(): DifficultyId {
  try {
    const raw = localStorage.getItem(DIFFICULTY_STORAGE_KEY);
    if (raw && raw in DIFFICULTY_DEFINITIONS) {
      return raw as DifficultyId;
    }
  } catch {
    // Ignore storage restriction
  }
  return 'commander';
}

export function saveDifficulty(difficulty: DifficultyId): void {
  try {
    localStorage.setItem(DIFFICULTY_STORAGE_KEY, difficulty);
  } catch {
    // Ignore storage restriction
  }
}
