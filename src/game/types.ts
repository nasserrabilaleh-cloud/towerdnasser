export type TowerType = 'archer' | 'trebuchet' | 'arcane' | 'bastion' | 'alchemist';
export type TrapType = 'tar' | 'caltrops' | 'frost_snare';
export type TargetingMode = 'first' | 'strong' | 'last' | 'close';
export type EnemyType =
  | 'footman'
  | 'raider'
  | 'knight'
  | 'witch'
  | 'ram'
  | 'cavalier'
  | 'wyvern'
  | 'dragon';

export type CameraPreset = 'battle' | 'citadel' | 'overview' | 'gate';

export interface UpgradeNode {
  tier: 1 | 2 | 3 | 4;
  path: 'A' | 'B';
  name: string;
  cost: number;
  summary: string;
  /** Applied stat deltas & ability unlocks */
  effects: {
    damageAdd?: number;
    damageMult?: number;
    rangeAdd?: number;
    fireRateMult?: number; // >1 means faster attacks
    splashRadiusAdd?: number;
    chainCountAdd?: number;
    pierceAdd?: number;
    multiShotAdd?: number;
    slowAmount?: number; // 0..0.75
    slowDuration?: number;
    burnDps?: number;
    burnDuration?: number;
    poisonDps?: number;
    poisonDuration?: number;
    armorShred?: number; // fraction of armor stripped
    critChance?: number;
    critMult?: number;
    canHitAir?: boolean;
    auraBuffRate?: number; // nearby tower fire rate buff
    goldOnHit?: number;
    executeBelowPct?: number;
    stunChance?: number;
    stunDuration?: number;
  };
}

export interface TowerDefinition {
  type: TowerType;
  name: string;
  role: string;
  cost: number;
  accentColor: string;
  baseStats: {
    damage: number;
    range: number;
    fireRate: number; // shots per second
    splashRadius: number;
    chainCount: number;
    multiShot: number;
    canHitAir: boolean;
    projectileSpeed: number;
    slowAmount: number;
    slowDuration: number;
    burnDps: number;
    burnDuration: number;
    poisonDps: number;
    poisonDuration: number;
    armorShred: number;
    critChance: number;
    critMult: number;
    auraBuffRate: number;
    goldOnHit: number;
    executeBelowPct: number;
    stunChance: number;
    stunDuration: number;
  };
  pathAName: string;
  pathBName: string;
  pathA: [UpgradeNode, UpgradeNode, UpgradeNode, UpgradeNode];
  pathB: [UpgradeNode, UpgradeNode, UpgradeNode, UpgradeNode];
}

export interface ComputedTowerStats {
  damage: number;
  range: number;
  fireRate: number;
  splashRadius: number;
  chainCount: number;
  multiShot: number;
  canHitAir: boolean;
  projectileSpeed: number;
  slowAmount: number;
  slowDuration: number;
  burnDps: number;
  burnDuration: number;
  poisonDps: number;
  poisonDuration: number;
  armorShred: number;
  critChance: number;
  critMult: number;
  auraBuffRate: number;
  goldOnHit: number;
  executeBelowPct: number;
  stunChance: number;
  stunDuration: number;
}

export interface TrapDefinition {
  type: TrapType;
  name: string;
  role: string;
  cost: number;
  radius: number;
  charges: number;
  damage: number;
  slowAmount: number;
  slowDuration: number;
  freezeDuration?: number;
  fireVulnMult?: number; // e.g. 1.35 for tar pit
  armorShred?: number;
  accentColor: string;
}

export interface EnemyDefinition {
  type: EnemyType;
  name: string;
  maxHp: number;
  speed: number; // world units per second
  armor: number; // flat damage reduction % (0..0.6)
  reward: number;
  livesCost: number;
  flying: boolean;
  scale: number;
  boss?: boolean;
  witchAura?: boolean;
}

export interface WaveSpawnGroup {
  enemy: EnemyType;
  count: number;
  interval: number; // seconds between spawns
  delay: number; // seconds from wave start
}

export interface WaveDefinition {
  waveNumber: number;
  title: string;
  subtitle: string;
  rewardBonus: number;
  groups: WaveSpawnGroup[];
}

export interface TowerSnapshot {
  id: string;
  type: TowerType;
  plotId: number;
  tierA: number; // 0..4
  tierB: number; // 0..4
  targeting: TargetingMode;
  totalInvested: number;
  kills: number;
  damageDealt: number;
  stats: ComputedTowerStats;
  statureTitle: string;
}

export interface GameHUDState {
  phase: 'title' | 'playing' | 'victory' | 'defeat';
  gold: number;
  lives: number;
  maxLives: number;
  wave: number; // 0 before wave 1 starts, 1..15
  totalWaves: number;
  waveActive: boolean;
  enemiesRemaining: number;
  autoStartWave: boolean;
  autoStartCountdown: number | null;
  gameSpeed: 1 | 2 | 3;
  paused: boolean;
  muted: boolean;
  bestWave: number;
  totalKills: number;
  buildMode:
    | { kind: 'none' }
    | { kind: 'tower'; type: TowerType }
    | { kind: 'trap'; type: TrapType };
  selectedTower: TowerSnapshot | null;
  activeWaveBanner: { wave: number; title: string; subtitle: string } | null;
  activeTrapsCount: number;
  towersBuiltCount: number;
  cameraPreset: CameraPreset;
  notice: string | null;
}

export interface BuildPlotDef {
  id: number;
  x: number;
  z: number;
  elevation: number;
}
