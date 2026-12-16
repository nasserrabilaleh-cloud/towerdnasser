import type { HeraldryConfig } from './heraldry';

export type ArmyId = 'iron_crown' | 'aether_order' | 'crimson_horde';

export type TechEra = 1 | 2 | 3 | 4;

export type GameMode = 'campaign' | 'endless' | 'multiplayer';

export type DifficultyId = 'recruit' | 'commander' | 'warlord' | 'nightmare';

export type CombatTowerType =
  // Iron Crown Kingdom
  | 'archer'
  | 'trebuchet'
  | 'bastion'
  | 'mortar'
  | 'alchemist'
  // Order of the Aether
  | 'arcane'
  | 'prism'
  | 'chrono'
  | 'runecaster'
  | 'sentinel'
  // Crimson Ironclad Horde
  | 'flamethrower'
  | 'reaper'
  | 'plague'
  | 'hellcannon'
  | 'warlord';

export type AirSpecialistTowerType = 'skyhunter' | 'flak_battery';

export type SupportBuildingType = 'gold_mine' | 'war_beacon';

export type TowerType = CombatTowerType | AirSpecialistTowerType | SupportBuildingType;

export type TrapType = 'tar' | 'caltrops' | 'frost_snare';

export type MapId = 'highland_keep' | 'frostpeak_pass' | 'ashen_caldera';

export type EnemyType =
  | 'peasant'
  | 'raider'
  | 'berserker'
  | 'knight'
  | 'cavalier'
  | 'witch'
  | 'golem'
  | 'ram'
  | 'harpy'
  | 'wyvern'
  | 'dreadship'
  | 'dragon';

export type TargetingMode = 'first' | 'strong' | 'last' | 'close';

export type CameraPreset = 'battle' | 'citadel' | 'overview' | 'gate';

export interface ActiveTowerBuffs {
  rangeBonusPct: number;
  damageBonusPct: number;
  fireRateBonusPct: number;
  armorShredBonus: number;
  critBonus: number;
  goldOnHitBonus: number;
  grantAntiAir: boolean;
  sourceCount: number;
}

export interface ComputedTowerStats {
  damage: number;
  range: number;
  fireRate: number; // shots per second
  projectileSpeed: number;
  splashRadius: number;
  canHitAir: boolean;
  airOnly?: boolean;
  bonusVsBoss?: number; // multiplier >= 1.0 against dragons, sky-galleons, siege engines, golems
  bonusVsArmored?: number; // multiplier >= 1.0 against foes with >= 30% armor
  bonusVsLightAir?: number; // multiplier >= 1.0 against harpies & wyvern flocks
  armorShred: number; // 0..1 fraction of armor ignored/shredded
  slowAmount: number; // 0..0.75 fraction
  slowDuration: number;
  burnDps: number;
  burnDuration: number;
  poisonDps: number;
  poisonDuration: number;
  chainCount: number;
  multiShot: number;
  critChance: number;
  critMult: number;
  stunChance: number;
  stunDuration: number;
  auraBuffRate: number; // legacy speed buff (Knight's Bastion / Warlord)
  goldOnHit: number;
  executeBelowPct: number;
  // Economy (Gold Mine) & Support Building (War Beacon) stats
  goldPerSec: number;
  waveInterestPct: number;
  supportRangePct: number;
  supportDamagePct: number;
  supportFireRatePct: number;
  supportArmorShred: number;
  supportCritBonus: number;
  supportGoldOnHit: number;
  supportGrantAntiAir: boolean;
  isSupportBuilding: boolean;
  isEconomyBuilding: boolean;
}

export interface UpgradeNode {
  tier: 1 | 2 | 3 | 4;
  name: string;
  cost: number;
  summary: string;
  apply: (stats: ComputedTowerStats) => void;
}

export interface TowerDefinition {
  type: TowerType;
  name: string;
  shortName: string;
  role: string;
  cost: number;
  accentColor: string;
  category: 'combat' | 'anti_air' | 'economy' | 'support';
  armyId?: ArmyId;
  eraNames?: [string, string, string, string];
  baseStats: ComputedTowerStats;
  pathAName: string;
  pathBName: string;
  pathA: [UpgradeNode, UpgradeNode, UpgradeNode, UpgradeNode];
  pathB: [UpgradeNode, UpgradeNode, UpgradeNode, UpgradeNode];
}

export interface TrapDefinition {
  type: TrapType;
  name: string;
  cost: number;
  charges: number;
  radius: number;
  slowAmount: number;
  slowDuration: number;
  damage: number;
  fireVulnMult?: number;
  armorShred?: number;
  freezeDuration?: number;
  accentColor: string;
  role: string;
}

export interface EnemyDefinition {
  type: EnemyType;
  name: string;
  maxHp: number;
  speed: number;
  armor: number; // 0..0.7
  reward: number;
  livesCost: number;
  flying: boolean;
  scale: number;
  witchAura?: boolean;
  isBoss?: boolean;
  enrageBelowPct?: number;
}

export interface WaveGroup {
  enemy: EnemyType;
  count: number;
  interval: number;
  delay: number;
}

export interface WaveDefinition {
  waveNumber: number;
  title: string;
  subtitle: string;
  rewardBonus: number;
  groups: WaveGroup[];
}

export interface TowerSnapshot {
  id: string;
  type: TowerType;
  plotId: number;
  tierA: number;
  tierB: number;
  targeting: TargetingMode;
  totalInvested: number;
  kills: number;
  damageDealt: number;
  stats: ComputedTowerStats;
  statureTitle: string;
  activeBuffs: ActiveTowerBuffs;
  techEra: TechEra;
}

export type BuildMode =
  | { kind: 'none' }
  | { kind: 'tower'; type: TowerType }
  | { kind: 'trap'; type: TrapType };

export type BattleLogCategory = 'kill' | 'trap' | 'boss' | 'wave' | 'breach';

export interface BattleLogEntry {
  id: string;
  timeSec: number;
  wave: number;
  category: BattleLogCategory;
  message: string;
  detail?: string;
}

export interface GameHUDState {
  phase: 'splash' | 'title' | 'playing' | 'victory' | 'defeat';
  gameMode: GameMode;
  difficulty: DifficultyId;
  gold: number;
  goldPerSec: number;
  lives: number;
  maxLives: number;
  wave: number;
  totalWaves: number;
  waveActive: boolean;
  enemiesRemaining: number;
  autoStartWave: boolean;
  autoStartCountdown: number | null;
  gameSpeed: 1 | 2 | 3;
  paused: boolean;
  muted: boolean;
  musicEnabled: boolean;
  bestWave: number;
  bestEndlessWave: number;
  totalKills: number;
  buildMode: BuildMode;
  selectedTower: TowerSnapshot | null;
  activeWaveBanner: { wave: number; title: string; subtitle: string } | null;
  activeAchievementToast: {
    id: string;
    title: string;
    description: string;
    tier: 'bronze' | 'silver' | 'gold' | 'imperial';
  } | null;
  unlockedAchievements: Record<string, number>;
  activeTrapsCount: number;
  towersBuiltCount: number;
  cameraPreset: CameraPreset;
  notice: string | null;
  heraldry: HeraldryConfig;
  mapId: MapId;
  armyId: ArmyId;
  techEra: TechEra;
  abilityCooldown: number;
  abilityMaxCooldown: number;
  score: number;
  campaignTimeSec: number;
  lastRunRecord: {
    entryId: string;
    score: number;
    durationSec: number;
    isNewHighScore: boolean;
    isNewBestTime: boolean;
    rank: number;
  } | null;
  battleLog: BattleLogEntry[];
  towerCounts: Partial<Record<TowerType, number>>;
}
