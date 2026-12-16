import { ArmyId } from './types';

export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'imperial';

export type AchievementIconKind =
  | 'swords'
  | 'tower'
  | 'coins'
  | 'beacon'
  | 'dragon'
  | 'arsenal'
  | 'gear'
  | 'crown'
  | 'shield'
  | 'infinity'
  | 'volcano'
  | 'banners';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  tier: AchievementTier;
  icon: AchievementIconKind;
  points: number;
}

export interface UnlockedAchievementRecord {
  id: string;
  unlockedAt: number;
}

export interface AchievementStoreState {
  unlocked: Record<string, number>; // id -> timestamp
  armiesPlayed: ArmyId[];
}

export const ACHIEVEMENTS_STORAGE_KEY = 'bastion_of_iron_achievements_v1';

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'first_blood',
    title: 'Blooded Garrison',
    description: 'Slay 25 invading enemies in a single siege battle.',
    tier: 'bronze',
    icon: 'swords',
    points: 10,
  },
  {
    id: 'first_tier4',
    title: 'Master Artificer',
    description: 'Upgrade any tower or support building to Tier 4 Mastery.',
    tier: 'bronze',
    icon: 'tower',
    points: 15,
  },
  {
    id: 'royal_mint',
    title: 'Royal Mintmaster',
    description: 'Reach +12 gold per second passive income from Gold Mines.',
    tier: 'silver',
    icon: 'coins',
    points: 20,
  },
  {
    id: 'war_council',
    title: 'Conclave of War',
    description: 'Empower 4 or more combat towers simultaneously with War Beacons.',
    tier: 'silver',
    icon: 'beacon',
    points: 20,
  },
  {
    id: 'ironclad_age',
    title: 'Ironclad Sovereign',
    description: 'Modernize your warhost to Age IV: Ironclad Dreadnought Age.',
    tier: 'silver',
    icon: 'gear',
    points: 25,
  },
  {
    id: 'flawless_dragon',
    title: 'Wyrmslayer Unscathed',
    description: 'Defeat an Ancient Dread Dragon without losing a single Citadel life.',
    tier: 'gold',
    icon: 'dragon',
    points: 40,
  },
  {
    id: 'max_all_five',
    title: 'Grand Arsenal of Five',
    description: 'Max out (Tier 4) all 5 unique combat tower types of your army in one siege.',
    tier: 'gold',
    icon: 'arsenal',
    points: 50,
  },
  {
    id: 'campaign_victor',
    title: 'Savior of the Bastion',
    description: 'Break all 20 siege waves and win a Campaign on any battlefield.',
    tier: 'gold',
    icon: 'crown',
    points: 40,
  },
  {
    id: 'endless_20',
    title: 'Eternal Sentinel',
    description: 'Endure to Wave 25 or beyond in Endless Siege mode.',
    tier: 'gold',
    icon: 'infinity',
    points: 45,
  },
  {
    id: 'flawless_campaign',
    title: 'Untouched Keep',
    description: 'Win a 20-Wave Campaign with full 20/20 Citadel integrity remaining.',
    tier: 'imperial',
    icon: 'shield',
    points: 60,
  },
  {
    id: 'caldera_victor',
    title: 'Lord of the Caldera',
    description: 'Achieve Campaign Victory on the Brutal Ashen Caldera battlefield.',
    tier: 'imperial',
    icon: 'volcano',
    points: 60,
  },
  {
    id: 'three_armies',
    title: 'Commander of Three Hosts',
    description: 'Lead all three rival armies into battle across your chronicles.',
    tier: 'imperial',
    icon: 'banners',
    points: 50,
  },
];

export const ACHIEVEMENT_MAP: Record<string, AchievementDefinition> = Object.fromEntries(
  ACHIEVEMENT_DEFINITIONS.map((a) => [a.id, a])
);

export function loadAchievementStore(): AchievementStoreState {
  try {
    const raw = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
    if (!raw) return { unlocked: {}, armiesPlayed: [] };
    const parsed = JSON.parse(raw) as Partial<AchievementStoreState>;
    const unlocked: Record<string, number> = {};
    if (parsed.unlocked && typeof parsed.unlocked === 'object') {
      for (const [k, v] of Object.entries(parsed.unlocked)) {
        if (ACHIEVEMENT_MAP[k] && typeof v === 'number' && Number.isFinite(v)) {
          unlocked[k] = v;
        }
      }
    }
    const armiesPlayed: ArmyId[] = Array.isArray(parsed.armiesPlayed)
      ? parsed.armiesPlayed.filter(
          (a): a is ArmyId =>
            a === 'iron_crown' || a === 'aether_order' || a === 'crimson_horde'
        )
      : [];
    return { unlocked, armiesPlayed };
  } catch {
    return { unlocked: {}, armiesPlayed: [] };
  }
}

export function saveAchievementStore(state: AchievementStoreState): void {
  try {
    localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / sandbox restrictions
  }
}

export function clearAchievementStore(): void {
  try {
    localStorage.removeItem(ACHIEVEMENTS_STORAGE_KEY);
  } catch {
    // Ignore storage access restrictions
  }
}
