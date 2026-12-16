import { AirSpecialistTowerType, ArmyId, CombatTowerType, SupportBuildingType, TechEra } from './types';

export const SPLASH_ART_URL = '/src/assets/images/splash_citadel_siege_1797446515320.jpg';

export interface ArmyDefinition {
  id: ArmyId;
  name: string;
  shortName: string;
  epithet: string;
  description: string;
  passiveName: string;
  passiveSummary: string;
  abilityName: string;
  abilitySummary: string;
  abilityCooldown: number;
  accentHex: string;
  bannerHex: number;
  metalHex: number;
  emissiveHex: number;
  imageUrl: string;
  towers: [CombatTowerType, CombatTowerType, CombatTowerType, CombatTowerType, CombatTowerType];
  // Passive modifiers applied cleanly during simulation
  rangeMult: number;
  damageMult: number;
  fireRateMult: number;
  mineYieldMult: number;
  bonusArmorShred: number;
  bonusKillGold: number;
}

export interface TechEraDefinition {
  era: TechEra;
  roman: 'I' | 'II' | 'III' | 'IV';
  name: string;
  shortName: string;
  unlockWave: number;
  cost: number;
  damageMult: number;
  rangeMult: number;
  fireRateMult: number;
  mineMult: number;
  summary: string;
  accentHex: string;
}

export const ARMY_ORDER: ArmyId[] = ['iron_crown', 'aether_order', 'crimson_horde'];

export const AIR_SPECIALIST_ORDER: AirSpecialistTowerType[] = ['skyhunter', 'flak_battery'];

export const SUPPORT_BUILDING_ORDER: SupportBuildingType[] = ['gold_mine', 'war_beacon'];

export const ARMY_DEFINITIONS: Record<ArmyId, ArmyDefinition> = {
  iron_crown: {
    id: 'iron_crown',
    name: 'Iron Crown Kingdom',
    shortName: 'Iron Crown',
    epithet: 'Royal Siege Engineers',
    description:
      'Disciplined royal garrisons uniting longbowmen, brass artillery mortars, heavy trebuchets, and radiant paladin keeps.',
    passiveName: 'Royal Engineering',
    passiveSummary: '+12% Tower Range · +15% Gold Mine Output',
    abilityName: 'Royal Artillery Barrage',
    abilitySummary: 'Calls down 7 heavy explosive siege shells onto the densest enemy column.',
    abilityCooldown: 40,
    accentHex: '#e2b24e',
    bannerHex: 0x245299,
    metalHex: 0xd4a442,
    emissiveHex: 0xffb84d,
    imageUrl: '/src/assets/images/army_iron_crown_1797446514945.jpg',
    towers: ['archer', 'trebuchet', 'bastion', 'mortar', 'alchemist'],
    rangeMult: 1.12,
    damageMult: 1.0,
    fireRateMult: 1.0,
    mineYieldMult: 1.15,
    bonusArmorShred: 0,
    bonusKillGold: 0,
  },
  aether_order: {
    id: 'aether_order',
    name: 'Order of the Aether',
    shortName: 'Aether Order',
    epithet: 'Arcane & Clockwork Scholars',
    description:
      'High-altitude crystal observatories channeling searing prism beams, chain lightning, chrono stasis fields, and star-lance sentinels.',
    passiveName: 'Arcane Resonance',
    passiveSummary: '+15% Fire Rate · +15% Armor Penetration',
    abilityName: 'Tempest Convergence',
    abilitySummary: 'Chains high-voltage lightning through up to 12 enemies and stuns them for 2.5s.',
    abilityCooldown: 38,
    accentHex: '#59c4ff',
    bannerHex: 0x2a66b8,
    metalHex: 0x99d6ff,
    emissiveHex: 0x52c4ff,
    imageUrl: '/src/assets/images/army_aether_order_1797446515728.jpg',
    towers: ['arcane', 'prism', 'chrono', 'runecaster', 'sentinel'],
    rangeMult: 1.0,
    damageMult: 1.0,
    fireRateMult: 1.15,
    mineYieldMult: 1.0,
    bonusArmorShred: 0.15,
    bonusKillGold: 0,
  },
  crimson_horde: {
    id: 'crimson_horde',
    name: 'Crimson Ironclad Horde',
    shortName: 'Crimson Horde',
    epithet: 'Volcanic Forgemasters',
    description:
      'Brutal basalt fortresses armed with dragonfire flamethrowers, harpoon autocannons, corrosive blight foundries, and obsidian hellcannons.',
    passiveName: 'Blood & Brimstone',
    passiveSummary: '+18% Tower Damage · +1 Bonus Gold per Slain Foe',
    abilityName: 'Brimstone Cataclysm',
    abilitySummary: 'Ignites every enemy across the battlefield with volcanic detonations & intense burn.',
    abilityCooldown: 42,
    accentHex: '#ef5e42',
    bannerHex: 0x9c1e1e,
    metalHex: 0xb85234,
    emissiveHex: 0xff5a22,
    imageUrl: '/src/assets/images/army_crimson_horde_1797446517170.jpg',
    towers: ['flamethrower', 'reaper', 'plague', 'hellcannon', 'warlord'],
    rangeMult: 1.0,
    damageMult: 1.18,
    fireRateMult: 1.0,
    mineYieldMult: 1.0,
    bonusArmorShred: 0,
    bonusKillGold: 1,
  },
};

export const TECH_ERA_ORDER: TechEra[] = [1, 2, 3, 4];

export const TECH_ERAS: Record<TechEra, TechEraDefinition> = {
  1: {
    era: 1,
    roman: 'I',
    name: 'Feudal Age',
    shortName: 'Feudal',
    unlockWave: 1,
    cost: 0,
    damageMult: 1.0,
    rangeMult: 1.0,
    fireRateMult: 1.0,
    mineMult: 1.0,
    summary: 'Timber battlements, forged steel blades & hand-dug mines.',
    accentHex: '#c4a97d',
  },
  2: {
    era: 2,
    roman: 'II',
    name: 'High Castle Age',
    shortName: 'Castle',
    unlockWave: 4,
    cost: 280,
    damageMult: 1.16,
    rangeMult: 1.08,
    fireRateMult: 1.1,
    mineMult: 1.18,
    summary: 'Cut ashlar masonry, reinforced iron plating & heavy arbalests.',
    accentHex: '#82c5f0',
  },
  3: {
    era: 3,
    roman: 'III',
    name: 'Imperial Gunpowder Age',
    shortName: 'Imperial',
    unlockWave: 8,
    cost: 580,
    damageMult: 1.36,
    rangeMult: 1.16,
    fireRateMult: 1.22,
    mineMult: 1.38,
    summary: 'Brass siege cannons, rifle garrisons & steam-driven foundries.',
    accentHex: '#f0b84d',
  },
  4: {
    era: 4,
    roman: 'IV',
    name: 'Ironclad Dreadnought Age',
    shortName: 'Ironclad',
    unlockWave: 12,
    cost: 980,
    damageMult: 1.64,
    rangeMult: 1.26,
    fireRateMult: 1.36,
    mineMult: 1.62,
    summary: 'Armored steel rotary turrets, Tesla coils & automated gilded mints.',
    accentHex: '#ff7d47',
  },
};

const STORAGE_ARMY_KEY = 'bastion_of_iron_army_v1';

export function loadSavedArmyId(): ArmyId {
  try {
    const raw = localStorage.getItem(STORAGE_ARMY_KEY);
    if (raw === 'iron_crown' || raw === 'aether_order' || raw === 'crimson_horde') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'iron_crown';
}

export function saveArmyId(armyId: ArmyId): void {
  try {
    localStorage.setItem(STORAGE_ARMY_KEY, armyId);
  } catch {
    // ignore storage errors
  }
}
