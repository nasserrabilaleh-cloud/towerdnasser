import { ARMY_DEFINITIONS, TECH_ERAS } from './armies';
import {
  ActiveTowerBuffs,
  ArmyId,
  ComputedTowerStats,
  EnemyDefinition,
  EnemyType,
  TechEra,
  TowerDefinition,
  TowerType,
  TrapDefinition,
  TrapType,
  WaveDefinition,
} from './types';

export const STARTING_GOLD = 340;
export const STARTING_LIVES = 20;
export const TOTAL_WAVES = 20;

export const EMPTY_BUFFS: ActiveTowerBuffs = {
  rangeBonusPct: 0,
  damageBonusPct: 0,
  fireRateBonusPct: 0,
  armorShredBonus: 0,
  critBonus: 0,
  goldOnHitBonus: 0,
  grantAntiAir: false,
  sourceCount: 0,
};

function makeBaseStats(partial: Partial<ComputedTowerStats>): ComputedTowerStats {
  return {
    damage: 0,
    range: 9,
    fireRate: 1,
    projectileSpeed: 24,
    splashRadius: 0,
    canHitAir: false,
    airOnly: false,
    bonusVsBoss: 1,
    bonusVsArmored: 1,
    bonusVsLightAir: 1,
    armorShred: 0,
    slowAmount: 0,
    slowDuration: 0,
    burnDps: 0,
    burnDuration: 0,
    poisonDps: 0,
    poisonDuration: 0,
    chainCount: 0,
    multiShot: 1,
    critChance: 0,
    critMult: 1.8,
    stunChance: 0,
    stunDuration: 0,
    auraBuffRate: 0,
    goldOnHit: 0,
    executeBelowPct: 0,
    goldPerSec: 0,
    waveInterestPct: 0,
    supportRangePct: 0,
    supportDamagePct: 0,
    supportFireRatePct: 0,
    supportArmorShred: 0,
    supportCritBonus: 0,
    supportGoldOnHit: 0,
    supportGrantAntiAir: false,
    isSupportBuilding: false,
    isEconomyBuilding: false,
    ...partial,
  };
}

export const TOWER_DEFINITIONS: Record<TowerType, TowerDefinition> = {
  // =========================================================================
  // IRON CROWN KINGDOM — 5 UNIQUE TOWERS
  // =========================================================================
  archer: {
    type: 'archer',
    name: 'Longbow Watchtower',
    shortName: 'Watchtower',
    role: 'Long-range precision marksmen & anti-air garrison',
    cost: 75,
    accentColor: '#d4a24c',
    category: 'combat',
    armyId: 'iron_crown',
    eraNames: ['Longbow Watchtower', 'Arbalest Bastion', 'Royal Rifle Garrison', 'Rotary Gatling Turret'],
    baseStats: makeBaseStats({
      damage: 18,
      range: 11.8,
      fireRate: 1.45,
      projectileSpeed: 32,
      canHitAir: true,
      critChance: 0.08,
      critMult: 1.9,
    }),
    pathAName: 'Heavy Ballista',
    pathBName: 'Volley & Fire',
    pathA: [
      { tier: 1, name: 'Bodkin Broadheads', cost: 60, summary: '+11 dmg, ignores 25% armor', apply: (s) => { s.damage += 11; s.armorShred = Math.max(s.armorShred, 0.25); } },
      { tier: 2, name: 'Eagle Spire', cost: 110, summary: '+3.2 range, +14 dmg, 20% crit', apply: (s) => { s.range += 3.2; s.damage += 14; s.critChance += 0.12; } },
      { tier: 3, name: 'Steel Ballista', cost: 205, summary: '+38 dmg, 55% armor pierce, 2.3× crit', apply: (s) => { s.damage += 38; s.armorShred = Math.max(s.armorShred, 0.55); s.critChance += 0.14; s.critMult = 2.3; } },
      { tier: 4, name: 'Dragonslayer Citadel', cost: 340, summary: '+75 dmg, 85% pierce, executes <16% HP', apply: (s) => { s.damage += 75; s.range += 2.6; s.armorShred = 0.85; s.executeBelowPct = 0.16; } },
    ],
    pathB: [
      { tier: 1, name: 'Quickdraw Quivers', cost: 55, summary: '+38% attack speed', apply: (s) => { s.fireRate *= 1.38; } },
      { tier: 2, name: 'Flaming Pitch', cost: 105, summary: 'Ignites foes for 16 burn DPS (3.5s)', apply: (s) => { s.burnDps += 16; s.burnDuration = 3.5; s.damage += 6; } },
      { tier: 3, name: 'Twin Marksmen', cost: 195, summary: 'Fires at 2 targets, +25% speed', apply: (s) => { s.multiShot = Math.max(s.multiShot, 2); s.fireRate *= 1.25; s.burnDps += 10; } },
      { tier: 4, name: 'Arrowstorm Keep', cost: 325, summary: '4 simultaneous flaming bolts + rapid fire', apply: (s) => { s.multiShot = 4; s.fireRate *= 1.35; s.damage += 16; s.burnDps += 22; } },
    ],
  },

  trebuchet: {
    type: 'trebuchet',
    name: 'Siege Trebuchet',
    shortName: 'Trebuchet',
    role: 'Heavy artillery splash & earthshaking bombardment',
    cost: 120,
    accentColor: '#e07a38',
    category: 'combat',
    armyId: 'iron_crown',
    eraNames: ['Siege Trebuchet', 'Counterweight Mangonel', 'Brass Siege Cannon', 'Dreadnought Howitzer'],
    baseStats: makeBaseStats({
      damage: 46,
      range: 13.4,
      fireRate: 0.44,
      projectileSpeed: 16,
      splashRadius: 3.1,
      armorShred: 0.2,
    }),
    pathAName: 'Colossus Engine',
    pathBName: 'Wildfire Barrage',
    pathA: [
      { tier: 1, name: 'Iron-Bound Stones', cost: 75, summary: '+28 dmg, +0.6 blast radius', apply: (s) => { s.damage += 28; s.splashRadius += 0.6; } },
      { tier: 2, name: 'Lead Counterweight', cost: 130, summary: '+44 dmg, +2.4 range, 45% pierce', apply: (s) => { s.damage += 44; s.range += 2.4; s.armorShred = Math.max(s.armorShred, 0.45); } },
      { tier: 3, name: 'Seismic Tremor', cost: 240, summary: '+70 dmg, 38% chance to stun (1.2s)', apply: (s) => { s.damage += 70; s.splashRadius += 1.0; s.stunChance = 0.38; s.stunDuration = 1.2; } },
      { tier: 4, name: 'Godbreaker Siege', cost: 380, summary: 'Massive +145 dmg, huge crater & stun', apply: (s) => { s.damage += 145; s.splashRadius += 1.6; s.armorShred = 0.75; s.stunChance = 0.62; s.stunDuration = 1.6; } },
    ],
    pathB: [
      { tier: 1, name: 'Grease Winch', cost: 70, summary: '+30% reload speed', apply: (s) => { s.fireRate *= 1.3; } },
      { tier: 2, name: 'Greek Fire Pots', cost: 125, summary: '26 burn DPS & +0.7 splash', apply: (s) => { s.burnDps += 26; s.burnDuration = 4.0; s.splashRadius += 0.7; } },
      { tier: 3, name: 'Twin Slings', cost: 225, summary: 'Launches 2 shells, +22% reload speed', apply: (s) => { s.multiShot = Math.max(s.multiShot, 2); s.fireRate *= 1.22; s.burnDps += 18; } },
      { tier: 4, name: 'Infernal Battery', cost: 360, summary: '3 scorching shells + Anti-Air flak burst', apply: (s) => { s.multiShot = 3; s.canHitAir = true; s.damage += 42; s.burnDps += 42; s.splashRadius += 1.1; } },
    ],
  },

  bastion: {
    type: 'bastion',
    name: "Knight's Bastion",
    shortName: 'Bastion',
    role: 'Radiant smite & inspiring war-banner speed aura',
    cost: 105,
    accentColor: '#e8b954',
    category: 'combat',
    armyId: 'iron_crown',
    eraNames: ["Knight's Bastion", 'Paladin Keep', 'Imperial Command Fort', 'Solar Aegis Citadel'],
    baseStats: makeBaseStats({
      damage: 30,
      range: 9.2,
      fireRate: 0.92,
      projectileSpeed: 28,
      splashRadius: 2.3,
      canHitAir: true,
      armorShred: 0.25,
      auraBuffRate: 0.14,
    }),
    pathAName: 'Solar Paladin',
    pathBName: 'Warlord Marshal',
    pathA: [
      { tier: 1, name: 'Consecrated Blades', cost: 65, summary: '+18 dmg, +0.5 smite radius', apply: (s) => { s.damage += 18; s.splashRadius += 0.5; } },
      { tier: 2, name: 'Radiant Judgement', cost: 120, summary: '+24 dmg, 22 burn DPS, 50% pierce', apply: (s) => { s.damage += 24; s.burnDps += 22; s.burnDuration = 3.2; s.armorShred = 0.5; } },
      { tier: 3, name: 'Sunburst Beacon', cost: 220, summary: '+45 dmg, 30% stun, +2.0 range', apply: (s) => { s.damage += 45; s.range += 2.0; s.stunChance = 0.3; s.stunDuration = 1.0; } },
      { tier: 4, name: 'Cathedral of Light', cost: 365, summary: 'Twin sky-pillars, +90 dmg, 75% pierce', apply: (s) => { s.multiShot = 2; s.damage += 90; s.splashRadius += 1.2; s.armorShred = 0.75; s.burnDps += 36; } },
    ],
    pathB: [
      { tier: 1, name: 'Rally Horns', cost: 65, summary: 'Nearby towers gain +22% speed aura', apply: (s) => { s.auraBuffRate = 0.22; s.range += 1.0; } },
      { tier: 2, name: 'Royal Bounty', cost: 115, summary: '+3 gold per smite & +20% fire rate', apply: (s) => { s.goldOnHit += 3; s.fireRate *= 1.2; } },
      { tier: 3, name: 'Banner of Fury', cost: 215, summary: '+32% ally speed aura, +32 dmg', apply: (s) => { s.auraBuffRate = 0.32; s.damage += 32; s.range += 1.8; s.goldOnHit += 2; } },
      { tier: 4, name: 'Grand Marshal', cost: 350, summary: '+45% ally speed aura, +55 dmg & +8g/hit', apply: (s) => { s.auraBuffRate = 0.45; s.damage += 55; s.fireRate *= 1.28; s.goldOnHit += 8; } },
    ],
  },

  mortar: {
    type: 'mortar',
    name: 'Royal Mortar',
    shortName: 'Mortar',
    role: 'Armor-shattering canister mortar & anti-air flak',
    cost: 115,
    accentColor: '#c9884a',
    category: 'combat',
    armyId: 'iron_crown',
    eraNames: ['Iron Pot-de-Fer', 'Royal Siege Mortar', 'Brass Flak Battery', 'Rail-Shell Artillery'],
    baseStats: makeBaseStats({
      damage: 38,
      range: 12.6,
      fireRate: 0.65,
      projectileSpeed: 20,
      splashRadius: 2.7,
      canHitAir: true,
      armorShred: 0.4,
    }),
    pathAName: 'Bunker Buster',
    pathBName: 'Shrapnel Flak',
    pathA: [
      { tier: 1, name: 'Blackpowder Charge', cost: 70, summary: '+22 dmg, 55% armor shred', apply: (s) => { s.damage += 22; s.armorShred = 0.55; } },
      { tier: 2, name: 'Concussion Shells', cost: 130, summary: '+34 dmg, 28% stun (1.1s)', apply: (s) => { s.damage += 34; s.stunChance = 0.28; s.stunDuration = 1.1; } },
      { tier: 3, name: 'Siege Howitzer', cost: 235, summary: '+62 dmg, +2.8 range, 75% pierce', apply: (s) => { s.damage += 62; s.range += 2.8; s.armorShred = 0.75; s.splashRadius += 0.9; } },
      { tier: 4, name: 'Ironclad Leviathan', cost: 375, summary: '+130 dmg, 95% pierce, heavy stun', apply: (s) => { s.damage += 130; s.armorShred = 0.95; s.stunChance = 0.55; s.stunDuration = 1.5; s.splashRadius += 1.3; } },
    ],
    pathB: [
      { tier: 1, name: 'Rapid Breech', cost: 65, summary: '+32% reload speed', apply: (s) => { s.fireRate *= 1.32; } },
      { tier: 2, name: 'Airburst Canister', cost: 125, summary: 'Fires 2 flak shells, +0.6 splash', apply: (s) => { s.multiShot = 2; s.splashRadius += 0.6; s.damage += 12; } },
      { tier: 3, name: 'Phosphorus Rounds', cost: 220, summary: '+30 burn DPS & +25% fire rate', apply: (s) => { s.burnDps += 30; s.burnDuration = 3.8; s.fireRate *= 1.25; } },
      { tier: 4, name: 'Sky-Shatter Salvo', cost: 355, summary: '3 rapid phosphorus flak shells + crit', apply: (s) => { s.multiShot = 3; s.fireRate *= 1.3; s.damage += 36; s.critChance += 0.22; } },
    ],
  },

  alchemist: {
    type: 'alchemist',
    name: 'Glacial Alchemist',
    shortName: 'Alchemist',
    role: 'Cryo slowing flasks & brittle armor shatter',
    cost: 95,
    accentColor: '#54d0c4',
    category: 'combat',
    armyId: 'iron_crown',
    eraNames: ['Frost Apothecary', 'Glacial Alchemist', 'Cryo-Condenser Tower', 'Absolute Zero Vault'],
    baseStats: makeBaseStats({
      damage: 16,
      range: 10.0,
      fireRate: 0.98,
      projectileSpeed: 23,
      splashRadius: 2.5,
      canHitAir: true,
      slowAmount: 0.34,
      slowDuration: 2.8,
      armorShred: 0.18,
    }),
    pathAName: 'Deep Freeze',
    pathBName: 'Acidic Brew',
    pathA: [
      { tier: 1, name: 'Rime Vials', cost: 60, summary: '46% slow for 3.6s, +0.6 splash', apply: (s) => { s.slowAmount = 0.46; s.slowDuration = 3.6; s.splashRadius += 0.6; } },
      { tier: 2, name: 'Brittle Frost', cost: 115, summary: '55% armor shred & +18 dmg', apply: (s) => { s.armorShred = 0.55; s.damage += 18; s.slowAmount = 0.54; } },
      { tier: 3, name: 'Blizzard Spire', cost: 215, summary: '64% slow, 32% deep freeze (1.3s)', apply: (s) => { s.slowAmount = 0.64; s.slowDuration = 4.4; s.stunChance = 0.32; s.stunDuration = 1.3; s.damage += 26; } },
      { tier: 4, name: 'Absolute Zero', cost: 350, summary: '74% slow, 55% freeze, +56 dmg', apply: (s) => { s.slowAmount = 0.74; s.stunChance = 0.55; s.stunDuration = 1.7; s.damage += 56; s.splashRadius += 1.4; } },
    ],
    pathB: [
      { tier: 1, name: 'Corrosive Tonic', cost: 60, summary: '20 poison DPS (4s) & +20% speed', apply: (s) => { s.poisonDps += 20; s.poisonDuration = 4.0; s.fireRate *= 1.2; } },
      { tier: 2, name: 'Alchemical Mist', cost: 115, summary: '+1.0 splash, 34 poison DPS, 45% shred', apply: (s) => { s.splashRadius += 1.0; s.poisonDps += 16; s.armorShred = Math.max(s.armorShred, 0.45); } },
      { tier: 3, name: 'Twin Flasks', cost: 215, summary: 'Hurls 2 flasks, 60 poison DPS', apply: (s) => { s.multiShot = 2; s.poisonDps += 26; s.poisonDuration = 5.0; s.damage += 18; } },
      { tier: 4, name: 'Elixir of Ruin', cost: 350, summary: '95 poison DPS, executes <20% HP', apply: (s) => { s.poisonDps += 42; s.damage += 44; s.executeBelowPct = 0.2; s.splashRadius += 1.2; } },
    ],
  },

  // =========================================================================
  // ORDER OF THE AETHER — 5 UNIQUE TOWERS
  // =========================================================================
  arcane: {
    type: 'arcane',
    name: 'Arcane Spire',
    shortName: 'Arcane Spire',
    role: 'Chain lightning that arcs across armored formations',
    cost: 105,
    accentColor: '#5db7ff',
    category: 'combat',
    armyId: 'aether_order',
    eraNames: ['Runic Obelisk', 'Arcane Spire', 'Voltaic Coil Tower', 'Tesla Arc Citadel'],
    baseStats: makeBaseStats({
      damage: 25,
      range: 10.6,
      fireRate: 1.05,
      projectileSpeed: 40,
      canHitAir: true,
      armorShred: 0.45,
      chainCount: 2,
    }),
    pathAName: 'Storm Conduit',
    pathBName: 'Astral Overload',
    pathA: [
      { tier: 1, name: 'Forked Current', cost: 65, summary: '+2 chain jumps & +10 dmg', apply: (s) => { s.chainCount += 2; s.damage += 10; } },
      { tier: 2, name: 'Tempest Crystal', cost: 120, summary: '+28% fire rate, 22% shock stun', apply: (s) => { s.fireRate *= 1.28; s.stunChance = 0.22; s.stunDuration = 0.7; } },
      { tier: 3, name: 'Stormcaller Spire', cost: 225, summary: 'Chains to 7 foes, +28 dmg, +2.0 range', apply: (s) => { s.chainCount += 3; s.damage += 28; s.range += 2.0; s.stunChance = 0.34; } },
      { tier: 4, name: 'Lord of Thunder', cost: 365, summary: 'Chains to 10 foes, +62 dmg, heavy stun', apply: (s) => { s.chainCount += 4; s.damage += 62; s.fireRate *= 1.24; s.stunChance = 0.48; s.stunDuration = 1.1; } },
    ],
    pathB: [
      { tier: 1, name: 'Void Ignition', cost: 70, summary: 'Ignores 70% armor, +14 dmg', apply: (s) => { s.armorShred = 0.7; s.damage += 14; } },
      { tier: 2, name: 'Arcane Blast', cost: 125, summary: '2.4m plasma detonation on primary hit', apply: (s) => { s.splashRadius = 2.4; s.damage += 18; } },
      { tier: 3, name: 'Astral Rift', cost: 230, summary: '+52 dmg, 90% pierce, 25% crit', apply: (s) => { s.damage += 52; s.armorShred = 0.9; s.critChance += 0.25; s.critMult = 2.2; } },
      { tier: 4, name: 'Cataclysm Nexus', cost: 380, summary: 'Twin plasma arcs, 100% pierce, +95 dmg', apply: (s) => { s.multiShot = 2; s.damage += 95; s.splashRadius += 1.4; s.armorShred = 1.0; } },
    ],
  },

  prism: {
    type: 'prism',
    name: 'Solar Prism',
    shortName: 'Solar Prism',
    role: 'Continuous searing starfire laser beam vs bosses & dragons',
    cost: 125,
    accentColor: '#7be8ff',
    category: 'combat',
    armyId: 'aether_order',
    eraNames: ['Sun-Glass Obelisk', 'Solar Prism', 'Helios Lens Array', 'Hyper-Beam Singularity'],
    baseStats: makeBaseStats({
      damage: 22,
      range: 11.4,
      fireRate: 2.5,
      projectileSpeed: 60,
      canHitAir: true,
      armorShred: 0.65,
      burnDps: 14,
      burnDuration: 2.5,
    }),
    pathAName: 'Focused Beam',
    pathBName: 'Refraction Split',
    pathA: [
      { tier: 1, name: 'Polished Quartz', cost: 75, summary: '+12 beam dmg, +2.0 range', apply: (s) => { s.damage += 12; s.range += 2.0; } },
      { tier: 2, name: 'Armor Melt', cost: 135, summary: '90% armor melt, +26 burn DPS', apply: (s) => { s.armorShred = 0.9; s.burnDps += 26; s.damage += 16; } },
      { tier: 3, name: 'Dragon Lance', cost: 245, summary: '+32 beam dmg, 30% crit (2.3×)', apply: (s) => { s.damage += 32; s.critChance += 0.3; s.critMult = 2.3; } },
      { tier: 4, name: 'Starfire Core', cost: 390, summary: '+62 beam dmg, 100% pierce, executes <18%', apply: (s) => { s.damage += 62; s.armorShred = 1.0; s.burnDps += 50; s.executeBelowPct = 0.18; } },
    ],
    pathB: [
      { tier: 1, name: 'Twin Facets', cost: 75, summary: 'Splits laser onto 2 enemies', apply: (s) => { s.multiShot = 2; } },
      { tier: 2, name: 'Overclocked Mirror', cost: 130, summary: '+30% pulse rate & +10 dmg', apply: (s) => { s.fireRate *= 1.3; s.damage += 10; } },
      { tier: 3, name: 'Tri-Prism Array', cost: 235, summary: 'Fires 3 simultaneous starfire beams', apply: (s) => { s.multiShot = 3; s.damage += 18; s.range += 1.6; } },
      { tier: 4, name: 'Astral Constellation', cost: 375, summary: '5 simultaneous beams + radiant splash', apply: (s) => { s.multiShot = 5; s.damage += 28; s.splashRadius = 2.0; } },
    ],
  },

  chrono: {
    type: 'chrono',
    name: 'Chrono Astrolabe',
    shortName: 'Astrolabe',
    role: 'Time-dilation pulse tower that halts & slows enemy advances',
    cost: 95,
    accentColor: '#9e8cff',
    category: 'combat',
    armyId: 'aether_order',
    eraNames: ['Sundial Spire', 'Chrono Astrolabe', 'Brass Orrery Vault', 'Singularity Chronometer'],
    baseStats: makeBaseStats({
      damage: 14,
      range: 9.8,
      fireRate: 0.9,
      projectileSpeed: 32,
      splashRadius: 3.4,
      canHitAir: true,
      slowAmount: 0.42,
      slowDuration: 3.2,
      armorShred: 0.25,
    }),
    pathAName: 'Temporal Stasis',
    pathBName: 'Haste Paradox',
    pathA: [
      { tier: 1, name: 'Heavy Seconds', cost: 65, summary: '52% slow (4s) & +0.8 radius', apply: (s) => { s.slowAmount = 0.52; s.slowDuration = 4.0; s.splashRadius += 0.8; } },
      { tier: 2, name: 'Time Freeze', cost: 120, summary: '32% time-lock stun (1.2s), +16 dmg', apply: (s) => { s.stunChance = 0.32; s.stunDuration = 1.2; s.damage += 16; } },
      { tier: 3, name: 'Event Horizon', cost: 220, summary: '68% slow, 48% stun, +30 dmg', apply: (s) => { s.slowAmount = 0.68; s.stunChance = 0.48; s.stunDuration = 1.5; s.damage += 30; s.splashRadius += 1.2; } },
      { tier: 4, name: 'Eternity Engine', cost: 360, summary: '75% slow, 65% time-lock, +60 dmg', apply: (s) => { s.slowAmount = 0.75; s.stunChance = 0.65; s.stunDuration = 1.9; s.damage += 60; s.armorShred = 0.75; } },
    ],
    pathB: [
      { tier: 1, name: 'Accelerated Gears', cost: 60, summary: '+35% pulse speed & +14% ally aura', apply: (s) => { s.fireRate *= 1.35; s.auraBuffRate = 0.14; } },
      { tier: 2, name: 'Chrono Echo', cost: 115, summary: 'Strikes 2 targets & +22% ally aura', apply: (s) => { s.multiShot = 2; s.auraBuffRate = 0.22; s.damage += 12; } },
      { tier: 3, name: 'Rift Siphon', cost: 215, summary: '+4g per pulse, +30% ally aura, +24 dmg', apply: (s) => { s.goldOnHit += 4; s.auraBuffRate = 0.3; s.damage += 24; s.range += 2.0; } },
      { tier: 4, name: 'Grand Orrery', cost: 345, summary: '3 echoes, +44% ally aura, +50 dmg', apply: (s) => { s.multiShot = 3; s.auraBuffRate = 0.44; s.damage += 50; s.goldOnHit += 5; } },
    ],
  },

  runecaster: {
    type: 'runecaster',
    name: 'Runic Bombard',
    shortName: 'Runecaster',
    role: 'Explosive arcane star-shells with massive magical AoE',
    cost: 115,
    accentColor: '#c06eff',
    category: 'combat',
    armyId: 'aether_order',
    eraNames: ['Runic Altar', 'Runic Bombard', 'Aether Mortar', 'Void-Core Artillery'],
    baseStats: makeBaseStats({
      damage: 42,
      range: 12.8,
      fireRate: 0.52,
      projectileSpeed: 19,
      splashRadius: 3.0,
      canHitAir: true,
      armorShred: 0.5,
    }),
    pathAName: 'Void Detonation',
    pathBName: 'Comet Shower',
    pathA: [
      { tier: 1, name: 'Empowered Glyphs', cost: 70, summary: '+26 dmg, +0.6 blast radius', apply: (s) => { s.damage += 26; s.splashRadius += 0.6; } },
      { tier: 2, name: 'Shatter Sigil', cost: 130, summary: '+42 dmg, 75% pierce, +2.0 range', apply: (s) => { s.damage += 42; s.armorShred = 0.75; s.range += 2.0; } },
      { tier: 3, name: 'Gravity Collapse', cost: 235, summary: '+68 dmg, 45% slow + 32% stun', apply: (s) => { s.damage += 68; s.slowAmount = 0.45; s.slowDuration = 2.6; s.stunChance = 0.32; s.stunDuration = 1.1; } },
      { tier: 4, name: 'Astral Nova', cost: 380, summary: '+140 dmg, huge 5.6m void blast', apply: (s) => { s.damage += 140; s.splashRadius += 1.6; s.armorShred = 1.0; } },
    ],
    pathB: [
      { tier: 1, name: 'Swift Incantation', cost: 65, summary: '+32% cast speed', apply: (s) => { s.fireRate *= 1.32; } },
      { tier: 2, name: 'Twin Comets', cost: 125, summary: 'Launches 2 star-shells per volley', apply: (s) => { s.multiShot = 2; s.damage += 12; } },
      { tier: 3, name: 'Starfire Residue', cost: 225, summary: '+32 burn DPS & +25% cast speed', apply: (s) => { s.burnDps += 32; s.burnDuration = 4.0; s.fireRate *= 1.25; } },
      { tier: 4, name: 'Meteor Sanctum', cost: 360, summary: '3 rapid comets + 65 burn DPS', apply: (s) => { s.multiShot = 3; s.damage += 38; s.burnDps += 35; s.splashRadius += 0.9; } },
    ],
  },

  sentinel: {
    type: 'sentinel',
    name: 'Aether Sentinel',
    shortName: 'Sentinel',
    role: 'Ultra-fast homing star-shards & anti-dragon sky-lance',
    cost: 80,
    accentColor: '#66f0d8',
    category: 'combat',
    armyId: 'aether_order',
    eraNames: ['Crystal Ward', 'Aether Sentinel', 'Sky-Lance Battery', 'Rail-Star Turret'],
    baseStats: makeBaseStats({
      damage: 17,
      range: 12.2,
      fireRate: 1.75,
      projectileSpeed: 42,
      canHitAir: true,
      armorShred: 0.3,
      critChance: 0.12,
      critMult: 1.9,
    }),
    pathAName: 'Sky-Piercer',
    pathBName: 'Shard Swarm',
    pathA: [
      { tier: 1, name: 'Crystalline Tips', cost: 60, summary: '+12 dmg, 50% pierce', apply: (s) => { s.damage += 12; s.armorShred = 0.5; } },
      { tier: 2, name: 'Horizon Sight', cost: 110, summary: '+3.4 range, +18 dmg, 24% crit', apply: (s) => { s.range += 3.4; s.damage += 18; s.critChance += 0.12; } },
      { tier: 3, name: 'Rail-Lance', cost: 210, summary: '+42 dmg, 75% pierce, 2.4× crit', apply: (s) => { s.damage += 42; s.armorShred = 0.75; s.critMult = 2.4; s.critChance += 0.14; } },
      { tier: 4, name: 'Wyrmbane Spire', cost: 350, summary: '+82 dmg, 95% pierce, executes <18%', apply: (s) => { s.damage += 82; s.armorShred = 0.95; s.executeBelowPct = 0.18; } },
    ],
    pathB: [
      { tier: 1, name: 'Harmonic Pulse', cost: 55, summary: '+36% fire rate', apply: (s) => { s.fireRate *= 1.36; } },
      { tier: 2, name: 'Twin Shards', cost: 110, summary: 'Fires 2 star-shards simultaneously', apply: (s) => { s.multiShot = 2; s.damage += 6; } },
      { tier: 3, name: 'Arc Ricochet', cost: 205, summary: '+2 chain jumps & +25% speed', apply: (s) => { s.chainCount += 2; s.fireRate *= 1.25; s.damage += 12; } },
      { tier: 4, name: 'Celestial Gatling', cost: 340, summary: '4 rapid homing shards with chain arcs', apply: (s) => { s.multiShot = 4; s.fireRate *= 1.3; s.damage += 20; s.chainCount += 2; } },
    ],
  },

  // =========================================================================
  // CRIMSON IRONCLAD HORDE — 5 UNIQUE TOWERS
  // =========================================================================
  flamethrower: {
    type: 'flamethrower',
    name: 'Dragonfire Brazier',
    shortName: 'Dragonfire',
    role: 'Roaring close-range inferno that incinerates entire packs',
    cost: 95,
    accentColor: '#ff6629',
    category: 'combat',
    armyId: 'crimson_horde',
    eraNames: ['Pitch Brazier', 'Dragonfire Tower', 'Napalm Furnace', 'Hellfire Turret'],
    baseStats: makeBaseStats({
      damage: 20,
      range: 8.8,
      fireRate: 1.9,
      projectileSpeed: 22,
      splashRadius: 2.7,
      canHitAir: true,
      burnDps: 24,
      burnDuration: 3.5,
      armorShred: 0.25,
    }),
    pathAName: 'Napalm Inferno',
    pathBName: 'Brimstone Storm',
    pathA: [
      { tier: 1, name: 'Pressurized Oil', cost: 65, summary: '+12 dmg, +20 burn DPS, +1.5 range', apply: (s) => { s.damage += 12; s.burnDps += 20; s.range += 1.5; } },
      { tier: 2, name: 'Slag Melt', cost: 120, summary: '60% armor melt, +0.8 flame radius', apply: (s) => { s.armorShred = 0.6; s.splashRadius += 0.8; s.burnDps += 20; } },
      { tier: 3, name: 'White-Hot Jet', cost: 225, summary: '+32 dmg, +45 burn DPS, 45% slow', apply: (s) => { s.damage += 32; s.burnDps += 45; s.slowAmount = 0.45; s.slowDuration = 2.5; } },
      { tier: 4, name: 'Volcanic Crematorium', cost: 365, summary: '+60 dmg, 140+ burn DPS, 85% melt', apply: (s) => { s.damage += 60; s.burnDps += 65; s.armorShred = 0.85; s.splashRadius += 1.2; } },
    ],
    pathB: [
      { tier: 1, name: 'Twin Nozzles', cost: 65, summary: 'Scorches 2 targets at once', apply: (s) => { s.multiShot = 2; } },
      { tier: 2, name: 'Bellows Overdrive', cost: 115, summary: '+35% flame rate & +10 dmg', apply: (s) => { s.fireRate *= 1.35; s.damage += 10; } },
      { tier: 3, name: 'Explosive Cinders', cost: 215, summary: '3 targets, 22% crit, +22 dmg', apply: (s) => { s.multiShot = 3; s.damage += 22; s.critChance += 0.22; } },
      { tier: 4, name: 'Inferno Engine', cost: 355, summary: '4 fire jets, huge splash & +40 dmg', apply: (s) => { s.multiShot = 4; s.damage += 40; s.fireRate *= 1.25; s.burnDps += 45; } },
    ],
  },

  reaper: {
    type: 'reaper',
    name: 'Harpoon Ballista',
    shortName: 'Harpoon',
    role: 'Vicious armor-rending harpoons & rotary shredder bolts',
    cost: 80,
    accentColor: '#e64949',
    category: 'combat',
    armyId: 'crimson_horde',
    eraNames: ['Harpoon Ballista', 'Barbed Scorpion', 'Twin Autocannon', 'Vulcan Shredder'],
    baseStats: makeBaseStats({
      damage: 21,
      range: 11.4,
      fireRate: 1.5,
      projectileSpeed: 36,
      canHitAir: true,
      armorShred: 0.3,
      critChance: 0.14,
      critMult: 2.0,
    }),
    pathAName: 'Skull-Piercer',
    pathBName: 'Rotary Shredder',
    pathA: [
      { tier: 1, name: 'Serrated Barbs', cost: 60, summary: '+14 dmg, 50% armor shred', apply: (s) => { s.damage += 14; s.armorShred = 0.5; } },
      { tier: 2, name: 'Executioner Bolts', cost: 115, summary: '+22 dmg, 28% crit (2.3×)', apply: (s) => { s.damage += 22; s.critChance += 0.14; s.critMult = 2.3; } },
      { tier: 3, name: 'Dragon Harpoon', cost: 215, summary: '+48 dmg, +3.0 range, 75% pierce', apply: (s) => { s.damage += 48; s.range += 3.0; s.armorShred = 0.75; } },
      { tier: 4, name: 'Blood-Reaper Cannon', cost: 355, summary: '+95 dmg, executes <20% HP, 95% pierce', apply: (s) => { s.damage += 95; s.armorShred = 0.95; s.executeBelowPct = 0.2; } },
    ],
    pathB: [
      { tier: 1, name: 'Crank Loader', cost: 55, summary: '+40% fire rate', apply: (s) => { s.fireRate *= 1.4; } },
      { tier: 2, name: 'Twin Barrels', cost: 110, summary: 'Fires 2 harpoons per burst', apply: (s) => { s.multiShot = 2; s.damage += 8; } },
      { tier: 3, name: 'Crimson Rounds', cost: 205, summary: 'Explosive 1.8m splash + +25% speed', apply: (s) => { s.splashRadius = 1.8; s.fireRate *= 1.25; s.damage += 16; } },
      { tier: 4, name: 'Ironclad Minigun', cost: 345, summary: '4 rapid explosive bolts + 28% crit', apply: (s) => { s.multiShot = 4; s.fireRate *= 1.32; s.damage += 24; s.critChance += 0.16; } },
    ],
  },

  plague: {
    type: 'plague',
    name: 'Blight Crucible',
    shortName: 'Blight Vat',
    role: 'Corrosive venom bombs that melt armor & cripple speed',
    cost: 95,
    accentColor: '#7be04a',
    category: 'combat',
    armyId: 'crimson_horde',
    eraNames: ['Blight Cauldron', 'Plague Crucible', 'Venom Mortar', 'Contagion Foundry'],
    baseStats: makeBaseStats({
      damage: 18,
      range: 10.2,
      fireRate: 0.95,
      projectileSpeed: 22,
      splashRadius: 2.8,
      canHitAir: true,
      poisonDps: 24,
      poisonDuration: 4.5,
      slowAmount: 0.28,
      slowDuration: 3.0,
      armorShred: 0.35,
    }),
    pathAName: 'Necrotic Melt',
    pathBName: 'Plague Barrage',
    pathA: [
      { tier: 1, name: 'Caustic Bile', cost: 65, summary: '+24 poison DPS, 55% armor shred', apply: (s) => { s.poisonDps += 24; s.armorShred = 0.55; } },
      { tier: 2, name: 'Mire Sludge', cost: 115, summary: '50% slow (4s) & +0.8 splash', apply: (s) => { s.slowAmount = 0.5; s.slowDuration = 4.0; s.splashRadius += 0.8; s.damage += 16; } },
      { tier: 3, name: 'Blight Catalyst', cost: 220, summary: '+50 poison DPS, executes <16% HP', apply: (s) => { s.poisonDps += 50; s.poisonDuration = 6.0; s.executeBelowPct = 0.16; s.damage += 26; } },
      { tier: 4, name: 'Scourge Vat', cost: 355, summary: '140+ poison DPS, 90% shred, executes <24%', apply: (s) => { s.poisonDps += 65; s.armorShred = 0.9; s.executeBelowPct = 0.24; s.splashRadius += 1.4; } },
    ],
    pathB: [
      { tier: 1, name: 'Pressurized Vats', cost: 60, summary: '+32% throw speed', apply: (s) => { s.fireRate *= 1.32; } },
      { tier: 2, name: 'Twin Vials', cost: 115, summary: 'Hurls 2 corrosive bombs per volley', apply: (s) => { s.multiShot = 2; s.poisonDps += 14; } },
      { tier: 3, name: 'Toxic Shrapnel', cost: 215, summary: '+32 dmg, +2.0 range, +25% speed', apply: (s) => { s.damage += 32; s.range += 2.0; s.fireRate *= 1.25; } },
      { tier: 4, name: 'Alchemical Apocalypse', cost: 350, summary: '3 massive venom bombs + stun', apply: (s) => { s.multiShot = 3; s.damage += 48; s.stunChance = 0.35; s.stunDuration = 1.2; } },
    ],
  },

  hellcannon: {
    type: 'hellcannon',
    name: 'Obsidian Hellcannon',
    shortName: 'Hellcannon',
    role: 'Catastrophic molten-iron meteor artillery with massive blast',
    cost: 130,
    accentColor: '#ff4b2b',
    category: 'combat',
    armyId: 'crimson_horde',
    eraNames: ['Magma Catapult', 'Obsidian Hellcannon', 'Molten Siege Gun', 'Brimstone Dreadnought'],
    baseStats: makeBaseStats({
      damage: 56,
      range: 13.6,
      fireRate: 0.42,
      projectileSpeed: 16,
      splashRadius: 3.5,
      armorShred: 0.35,
      burnDps: 22,
      burnDuration: 3.5,
    }),
    pathAName: 'Molten Colossus',
    pathBName: 'Brimstone Salvo',
    pathA: [
      { tier: 1, name: 'Slag Core', cost: 80, summary: '+34 dmg, +0.7 blast radius', apply: (s) => { s.damage += 34; s.splashRadius += 0.7; } },
      { tier: 2, name: 'Obsidian Barrel', cost: 140, summary: '+52 dmg, 65% pierce, +2.4 range', apply: (s) => { s.damage += 52; s.armorShred = 0.65; s.range += 2.4; } },
      { tier: 3, name: 'Earthshatter Shell', cost: 250, summary: '+82 dmg, 45% stun (1.4s)', apply: (s) => { s.damage += 82; s.stunChance = 0.45; s.stunDuration = 1.4; s.splashRadius += 1.0; } },
      { tier: 4, name: 'Doomsday Forge', cost: 400, summary: '+165 dmg, 90% pierce, colossal crater', apply: (s) => { s.damage += 165; s.armorShred = 0.9; s.stunChance = 0.65; s.stunDuration = 1.7; s.splashRadius += 1.6; } },
    ],
    pathB: [
      { tier: 1, name: 'Furnace Reload', cost: 75, summary: '+32% reload speed', apply: (s) => { s.fireRate *= 1.32; } },
      { tier: 2, name: 'Cluster Embers', cost: 135, summary: 'Fires 2 molten shells & +24 burn', apply: (s) => { s.multiShot = 2; s.burnDps += 24; } },
      { tier: 3, name: 'Sky-Fire Flak', cost: 235, summary: 'Hits Air & Dragons, +40 dmg', apply: (s) => { s.canHitAir = true; s.damage += 40; s.fireRate *= 1.22; } },
      { tier: 4, name: 'Cataclysm Battery', cost: 375, summary: '3 scorching air+ground shells', apply: (s) => { s.multiShot = 3; s.canHitAir = true; s.damage += 55; s.burnDps += 50; } },
    ],
  },

  warlord: {
    type: 'warlord',
    name: 'Warlord Keep',
    shortName: 'Warlord Keep',
    role: 'Crimson battle-cleave, plunder gold on hit & war-drum frenzy',
    cost: 110,
    accentColor: '#d9483b',
    category: 'combat',
    armyId: 'crimson_horde',
    eraNames: ['Skull Totem', 'Warlord Keep', 'Ironclad Warhouse', 'Crimson Dreadfort'],
    baseStats: makeBaseStats({
      damage: 34,
      range: 9.2,
      fireRate: 0.96,
      projectileSpeed: 28,
      splashRadius: 2.5,
      canHitAir: true,
      armorShred: 0.3,
      goldOnHit: 2,
      auraBuffRate: 0.14,
    }),
    pathAName: 'Blood Cleaver',
    pathBName: 'Pillager Lord',
    pathA: [
      { tier: 1, name: 'Spiked Ramparts', cost: 65, summary: '+22 dmg, +0.6 cleave radius', apply: (s) => { s.damage += 22; s.splashRadius += 0.6; } },
      { tier: 2, name: 'Crimson Wrath', cost: 120, summary: '+32 dmg, 26% crit (2.2×)', apply: (s) => { s.damage += 32; s.critChance += 0.26; s.critMult = 2.2; } },
      { tier: 3, name: 'Dread Shockwave', cost: 220, summary: '+52 dmg, 38% stun, 65% pierce', apply: (s) => { s.damage += 52; s.stunChance = 0.38; s.stunDuration = 1.1; s.armorShred = 0.65; } },
      { tier: 4, name: 'Avatar of Slaughter', cost: 365, summary: 'Twin smites, +98 dmg, executes <18%', apply: (s) => { s.multiShot = 2; s.damage += 98; s.executeBelowPct = 0.18; s.splashRadius += 1.2; } },
    ],
    pathB: [
      { tier: 1, name: 'War Drums', cost: 65, summary: '+24% ally speed aura & +3g/hit', apply: (s) => { s.auraBuffRate = 0.24; s.goldOnHit += 1; s.range += 1.2; } },
      { tier: 2, name: 'Spoils of War', cost: 115, summary: '+6g per hit & +22% attack speed', apply: (s) => { s.goldOnHit += 3; s.fireRate *= 1.22; } },
      { tier: 3, name: 'Bloodlust Banner', cost: 215, summary: '+36% ally speed aura, +35 dmg', apply: (s) => { s.auraBuffRate = 0.36; s.damage += 35; s.goldOnHit += 3; } },
      { tier: 4, name: 'Overlord Citadel', cost: 355, summary: '+48% ally speed aura & +12g/hit', apply: (s) => { s.auraBuffRate = 0.48; s.damage += 58; s.goldOnHit += 6; s.range += 1.8; } },
    ],
  },

  // =========================================================================
  // UNIVERSAL ECONOMY & SUPPORT BUILDINGS (Available to ALL 3 Armies!)
  // =========================================================================
  gold_mine: {
    type: 'gold_mine',
    name: 'Royal Gold Mine',
    shortName: 'Gold Mine',
    role: 'Generates passive gold during active waves + capped wave-end treasury interest',
    cost: 155,
    accentColor: '#f5cc58',
    category: 'economy',
    eraNames: ['Timber Gold Mine', 'Deep Stone Quarry', 'Steam Ore Foundry', 'Gilded Imperial Mint'],
    baseStats: makeBaseStats({
      damage: 0,
      range: 5.0,
      fireRate: 0,
      goldPerSec: 2,
      waveInterestPct: 0,
      isEconomyBuilding: true,
    }),
    pathAName: 'Deep Vein Shafts',
    pathBName: 'Imperial Mint',
    pathA: [
      { tier: 1, name: 'Iron Pickaxes', cost: 130, summary: '+1.5g/s passive gold during waves', apply: (s) => { s.goldPerSec += 1.5; } },
      { tier: 2, name: 'Rail Ore Carts', cost: 225, summary: '+2.5g/s passive gold during waves', apply: (s) => { s.goldPerSec += 2.5; } },
      { tier: 3, name: 'Steam Dredger', cost: 360, summary: '+4g/s passive gold during waves', apply: (s) => { s.goldPerSec += 4; } },
      { tier: 4, name: 'Motherlode Foundry', cost: 560, summary: '+6.5g/s passive income during waves', apply: (s) => { s.goldPerSec += 6.5; } },
    ],
    pathB: [
      { tier: 1, name: 'Smelting Kiln', cost: 125, summary: '+1g/s & +3% wave-end bonus gold', apply: (s) => { s.goldPerSec += 1; s.waveInterestPct += 0.03; } },
      { tier: 2, name: 'Coin Press', cost: 215, summary: '+1.5g/s & +6% wave-end treasury interest', apply: (s) => { s.goldPerSec += 1.5; s.waveInterestPct += 0.03; } },
      { tier: 3, name: 'Merchant Vault', cost: 345, summary: '+2.5g/s, +9% interest & +1g/hit aura', apply: (s) => { s.goldPerSec += 2.5; s.waveInterestPct += 0.03; s.supportGoldOnHit += 1; s.range = 10.5; } },
      { tier: 4, name: 'Crown Treasury', cost: 530, summary: '+4g/s, +13% wave interest & +2g/hit aura', apply: (s) => { s.goldPerSec += 4; s.waveInterestPct += 0.04; s.supportGoldOnHit += 1; s.range = 12.5; } },
    ],
  },

  war_beacon: {
    type: 'war_beacon',
    name: 'Command Beacon',
    shortName: 'Buff Beacon',
    role: 'Powers up all allied towers in range (+Range, +DMG, +Speed, Anti-Air)',
    cost: 145,
    accentColor: '#58e2b6',
    category: 'support',
    eraNames: ['Signal Brazier', 'War Observatory', 'Imperial Command Relay', 'Aether-Steel Reactor'],
    baseStats: makeBaseStats({
      damage: 0,
      range: 10.5,
      fireRate: 0,
      supportRangePct: 0.14,
      supportDamagePct: 0.1,
      supportFireRatePct: 0.1,
      isSupportBuilding: true,
    }),
    pathAName: 'Grand Observatory',
    pathBName: 'War Forge',
    pathA: [
      { tier: 1, name: 'Spyglass Turret', cost: 105, summary: 'Allies gain +22% Range & +2.0m aura radius', apply: (s) => { s.supportRangePct += 0.08; s.range += 2.0; } },
      { tier: 2, name: 'Sky-Spotter Optics', cost: 185, summary: 'Grants Anti-Air to all ground towers in range!', apply: (s) => { s.supportGrantAntiAir = true; s.supportRangePct += 0.06; s.supportCritBonus += 0.08; } },
      { tier: 3, name: 'Master Telemetry', cost: 310, summary: 'Allies gain +36% Range, +22% DMG, +16% Crit', apply: (s) => { s.supportRangePct += 0.08; s.supportDamagePct += 0.12; s.supportCritBonus += 0.08; s.range += 2.0; } },
      { tier: 4, name: 'Sovereign Eye', cost: 485, summary: '+48% Range, +36% DMG, +25% Crit & huge aura', apply: (s) => { s.supportRangePct += 0.12; s.supportDamagePct += 0.14; s.supportCritBonus += 0.09; s.range += 2.5; } },
    ],
    pathB: [
      { tier: 1, name: 'Blacksmith Bellows', cost: 105, summary: 'Allies gain +20% Fire Rate & +18% DMG', apply: (s) => { s.supportFireRatePct += 0.1; s.supportDamagePct += 0.08; } },
      { tier: 2, name: 'Tempered Munitions', cost: 185, summary: 'Allies gain +22% Armor Shred & +28% Speed', apply: (s) => { s.supportArmorShred += 0.22; s.supportFireRatePct += 0.08; } },
      { tier: 3, name: 'Artillery Supply', cost: 305, summary: 'Allies gain +40% Fire Rate, +28% DMG & +1g/hit', apply: (s) => { s.supportFireRatePct += 0.12; s.supportDamagePct += 0.1; s.supportGoldOnHit += 1; s.range += 1.6; } },
      { tier: 4, name: 'Overdrive Reactor', cost: 485, summary: '+55% Fire Rate, +42% DMG, +38% Armor Shred', apply: (s) => { s.supportFireRatePct += 0.15; s.supportDamagePct += 0.14; s.supportArmorShred += 0.16; s.supportGoldOnHit += 1; } },
    ],
  },

  // =========================================================================
  // DEDICATED AIR-ONLY ANTI-AIR SPECIALIST TOWERS (ALL ARMIES)
  // =========================================================================
  skyhunter: {
    type: 'skyhunter',
    name: 'Wyrm-Piercer Ballista',
    shortName: 'Sky-Piercer',
    role: 'Air-only heavy harpoon battery · 1.9× damage vs. Dragons & Sky-Galleons',
    cost: 105,
    accentColor: '#5ec8ff',
    category: 'anti_air',
    eraNames: ['Wyrm-Piercer Ballista', 'Heavy Sky-Scorpion', 'Imperial AA Harpoon Gun', 'Ironclad Sky-Railgun'],
    baseStats: makeBaseStats({
      damage: 54,
      range: 16.5,
      fireRate: 1.05,
      projectileSpeed: 44,
      canHitAir: true,
      airOnly: true,
      armorShred: 0.45,
      bonusVsBoss: 1.9,
      bonusVsArmored: 1.45,
      critChance: 0.12,
      critMult: 2.1,
    }),
    pathAName: 'Dragonslayer Harpoon',
    pathBName: 'Twin Sky-Salvo',
    pathA: [
      { tier: 1, name: 'Barbed Sky-Lance', cost: 70, summary: '+26 dmg, 2.15× vs Dragons & Galleons, 60% pierce', apply: (s) => { s.damage += 26; s.bonusVsBoss = 2.15; s.armorShred = Math.max(s.armorShred, 0.6); } },
      { tier: 2, name: 'Long-Sight Quadrant', cost: 130, summary: '+3.5m sky range, +38 dmg, 22% crit', apply: (s) => { s.range += 3.5; s.damage += 38; s.critChance += 0.1; } },
      { tier: 3, name: 'Wyrm-Bane Winch', cost: 220, summary: '+68 dmg, 2.45× vs Flying Bosses, 80% armor pierce', apply: (s) => { s.damage += 68; s.bonusVsBoss = 2.45; s.bonusVsArmored = 1.75; s.armorShred = Math.max(s.armorShred, 0.8); } },
      { tier: 4, name: 'Titan-Slayer Railgun', cost: 360, summary: '+135 dmg, 2.8× vs Flying Bosses, executes <18% HP', apply: (s) => { s.damage += 135; s.bonusVsBoss = 2.8; s.armorShred = 0.92; s.executeBelowPct = 0.18; s.range += 2.5; } },
    ],
    pathB: [
      { tier: 1, name: 'Counterweight Reload', cost: 65, summary: '+35% fire rate, +12 dmg', apply: (s) => { s.fireRate *= 1.35; s.damage += 12; } },
      { tier: 2, name: 'Twin Harpoon Rails', cost: 125, summary: 'Engages 2 flying targets at once, +20% speed', apply: (s) => { s.multiShot = Math.max(s.multiShot, 2); s.fireRate *= 1.2; } },
      { tier: 3, name: 'Incendiary Sky-Bolts', cost: 215, summary: '28 burn DPS (4s) + slows flyers 25%', apply: (s) => { s.burnDps += 28; s.burnDuration = 4.0; s.slowAmount = Math.max(s.slowAmount, 0.25); s.slowDuration = Math.max(s.slowDuration, 2.5); s.damage += 24; } },
      { tier: 4, name: 'Tempest Sky-Battery', cost: 350, summary: '3 simultaneous bolts, +35% speed, 2.2× vs Armored Air', apply: (s) => { s.multiShot = 3; s.fireRate *= 1.35; s.damage += 36; s.bonusVsArmored = 2.2; s.burnDps += 24; } },
    ],
  },

  flak_battery: {
    type: 'flak_battery',
    name: 'Skyburst Flak Battery',
    shortName: 'Flak Battery',
    role: 'Air-only shrapnel airburst · 1.9× damage vs. Harpies & Wyvern flocks',
    cost: 115,
    accentColor: '#f5a642',
    category: 'anti_air',
    eraNames: ['Skyburst Pot-Mortar', 'Shrapnel Sky-Culverin', 'Imperial Flak Cannon', 'Quad Rotary Flak'],
    baseStats: makeBaseStats({
      damage: 34,
      range: 14.8,
      fireRate: 1.4,
      projectileSpeed: 36,
      splashRadius: 3.4,
      canHitAir: true,
      airOnly: true,
      bonusVsLightAir: 1.9,
      armorShred: 0.2,
    }),
    pathAName: 'Shrapnel Airburst',
    pathBName: 'Quad Rotary Flak',
    pathA: [
      { tier: 1, name: 'Iron Flechette Shells', cost: 75, summary: '+16 dmg, +0.9m airburst radius, 2.15× vs Harpies/Wyverns', apply: (s) => { s.damage += 16; s.splashRadius += 0.9; s.bonusVsLightAir = 2.15; } },
      { tier: 2, name: 'Black-Powder Airburst', cost: 135, summary: '+24 dmg, +0.9m radius, shreds 45% air armor', apply: (s) => { s.damage += 24; s.splashRadius += 0.9; s.armorShred = Math.max(s.armorShred, 0.45); } },
      { tier: 3, name: 'Sky-Shredder Barrage', cost: 230, summary: '+44 dmg, 2.5× vs Light Air, ignites clouds (22 DPS)', apply: (s) => { s.damage += 44; s.splashRadius += 0.8; s.bonusVsLightAir = 2.5; s.burnDps += 22; s.burnDuration = 3.2; } },
      { tier: 4, name: 'Tempest Flak Curtain', cost: 365, summary: '+78 dmg, huge 6.4m flak cloud, 2.85× vs Light Air', apply: (s) => { s.damage += 78; s.splashRadius += 0.8; s.bonusVsLightAir = 2.85; s.armorShred = Math.max(s.armorShred, 0.65); } },
    ],
    pathB: [
      { tier: 1, name: 'Twin Elevation Barrels', cost: 70, summary: '+38% fire rate, +1.8m range', apply: (s) => { s.fireRate *= 1.38; s.range += 1.8; } },
      { tier: 2, name: 'Concussion Flak', cost: 130, summary: 'Slows hit flyers 35% (2.6s) + 18% mid-air stun', apply: (s) => { s.slowAmount = Math.max(s.slowAmount, 0.35); s.slowDuration = Math.max(s.slowDuration, 2.6); s.stunChance = Math.max(s.stunChance, 0.18); s.stunDuration = 0.7; } },
      { tier: 3, name: 'Dual-Target Tracking', cost: 225, summary: 'Fires 2 flak shells per salvo, +25% speed', apply: (s) => { s.multiShot = Math.max(s.multiShot, 2); s.fireRate *= 1.25; s.damage += 18; } },
      { tier: 4, name: 'Ironclad Quad Flak', cost: 355, summary: '3 rapid airbursts, 30% air-stun, +40% fire rate', apply: (s) => { s.multiShot = 3; s.fireRate *= 1.4; s.damage += 28; s.stunChance = Math.max(s.stunChance, 0.3); s.stunDuration = 0.9; } },
    ],
  },
};

export const TOWER_ORDER: TowerType[] = [
  'archer',
  'trebuchet',
  'bastion',
  'mortar',
  'alchemist',
];

export const TRAP_DEFINITIONS: Record<TrapType, TrapDefinition> = {
  tar: {
    type: 'tar',
    name: 'Pitch Tar Pool',
    cost: 35,
    charges: 18,
    radius: 2.3,
    slowAmount: 0.45,
    slowDuration: 3.4,
    damage: 8,
    fireVulnMult: 1.5,
    accentColor: '#9b7b56',
    role: '45% slow + 50% extra fire damage taken',
  },
  caltrops: {
    type: 'caltrops',
    name: 'Iron Caltrops',
    cost: 45,
    charges: 14,
    radius: 2.0,
    slowAmount: 0.3,
    slowDuration: 2.5,
    damage: 42,
    armorShred: 0.35,
    accentColor: '#9fb0c4',
    role: 'Spiked iron bleed + 35% armor shred',
  },
  frost_snare: {
    type: 'frost_snare',
    name: 'Runic Frost Snare',
    cost: 65,
    charges: 8,
    radius: 2.6,
    slowAmount: 0.6,
    slowDuration: 4.0,
    damage: 25,
    freezeDuration: 1.4,
    accentColor: '#67e0f5',
    role: 'Freezes enemies solid for 1.4s + heavy slow',
  },
};

export const TRAP_ORDER: TrapType[] = ['tar', 'caltrops', 'frost_snare'];

export const ENEMY_DEFINITIONS: Record<EnemyType, EnemyDefinition> = {
  peasant: { type: 'peasant', name: 'Footman Militia', maxHp: 58, speed: 3.35, armor: 0.0, reward: 9, livesCost: 1, flying: false, scale: 0.94 },
  raider: { type: 'raider', name: 'Brigand Raider', maxHp: 96, speed: 4.5, armor: 0.1, reward: 13, livesCost: 1, flying: false, scale: 1.0 },
  berserker: { type: 'berserker', name: 'Ironjaw Berserker', maxHp: 185, speed: 4.7, armor: 0.08, reward: 19, livesCost: 1, flying: false, scale: 1.08, enrageBelowPct: 0.45 },
  knight: { type: 'knight', name: 'Ironclad Knight', maxHp: 245, speed: 2.65, armor: 0.42, reward: 22, livesCost: 2, flying: false, scale: 1.12 },
  cavalier: { type: 'cavalier', name: 'Dread Cavalier', maxHp: 195, speed: 5.15, armor: 0.25, reward: 26, livesCost: 2, flying: false, scale: 1.12 },
  witch: { type: 'witch', name: 'Hex Coven Witch', maxHp: 170, speed: 3.55, armor: 0.15, reward: 28, livesCost: 2, flying: false, scale: 1.04, witchAura: true },
  golem: { type: 'golem', name: 'Obsidian Siege Golem', maxHp: 1120, speed: 1.55, armor: 0.62, reward: 78, livesCost: 4, flying: false, scale: 1.32, isBoss: true },
  ram: { type: 'ram', name: 'Siege Battering Ram', maxHp: 880, speed: 1.75, armor: 0.56, reward: 65, livesCost: 4, flying: false, scale: 1.24, isBoss: true },
  harpy: { type: 'harpy', name: 'Skyscream Harpy', maxHp: 118, speed: 5.3, armor: 0.05, reward: 16, livesCost: 1, flying: true, scale: 0.94 },
  wyvern: { type: 'wyvern', name: 'Blight Wyvern', maxHp: 330, speed: 4.2, armor: 0.18, reward: 40, livesCost: 3, flying: true, scale: 1.08 },
  dreadship: { type: 'dreadship', name: 'Ironclad Sky-Galleon', maxHp: 1680, speed: 2.05, armor: 0.48, reward: 145, livesCost: 5, flying: true, scale: 1.36, isBoss: true },
  dragon: { type: 'dragon', name: 'Ancient Dread Dragon', maxHp: 3400, speed: 2.15, armor: 0.44, reward: 280, livesCost: 8, flying: true, scale: 1.5, isBoss: true },
};

export const WAVES: WaveDefinition[] = [
  { waveNumber: 1, title: 'The Vanguard Skirmish', subtitle: 'Enemy footmen probe the outer stone maze.', rewardBonus: 45, groups: [{ enemy: 'peasant', count: 10, interval: 1.15, delay: 0.3 }] },
  { waveNumber: 2, title: 'Brigand Raiders', subtitle: 'Swift raiders sprint ahead of the infantry line.', rewardBonus: 55, groups: [{ enemy: 'peasant', count: 8, interval: 1.0, delay: 0.2 }, { enemy: 'raider', count: 6, interval: 0.9, delay: 4.5 }] },
  { waveNumber: 3, title: 'Iron & Fury', subtitle: 'Armored Knights and enraged Ironjaw Berserkers enter the fray.', rewardBonus: 68, groups: [{ enemy: 'berserker', count: 6, interval: 1.05, delay: 0.2 }, { enemy: 'knight', count: 5, interval: 1.45, delay: 3.8 }] },
  { waveNumber: 4, title: 'Screaming Skies & Coven', subtitle: 'High Castle Age unlocked! Skyscream Harpies swoop overhead—build Flak or Sky-Piercer.', rewardBonus: 85, groups: [{ enemy: 'harpy', count: 8, interval: 0.88, delay: 0.3 }, { enemy: 'witch', count: 4, interval: 1.8, delay: 2.5 }, { enemy: 'knight', count: 5, interval: 1.35, delay: 6.2 }] },
  { waveNumber: 5, title: 'BOSS · The Ironbreaker Juggernaut', subtitle: 'Boss Battle! A massive Siege Battering Ram leads Dread Cavaliers toward the gate.', rewardBonus: 135, groups: [{ enemy: 'ram', count: 1, interval: 1.0, delay: 0.6 }, { enemy: 'cavalier', count: 7, interval: 1.0, delay: 2.4 }, { enemy: 'berserker', count: 8, interval: 0.85, delay: 4.8 }, { enemy: 'witch', count: 3, interval: 1.7, delay: 7.2 }] },
  { waveNumber: 6, title: 'Darkened Skies', subtitle: 'Blight Wyverns lead a Harpy flock. Flak Batteries shred aerial swarms!', rewardBonus: 115, groups: [{ enemy: 'harpy', count: 10, interval: 0.68, delay: 0.3 }, { enemy: 'wyvern', count: 6, interval: 1.35, delay: 2.4 }, { enemy: 'knight', count: 6, interval: 1.15, delay: 6.8 }] },
  { waveNumber: 7, title: 'Thunder of Hooves', subtitle: 'Dread Cavaliers and Ironjaw Berserkers charge through the stone labyrinth.', rewardBonus: 125, groups: [{ enemy: 'cavalier', count: 9, interval: 0.85, delay: 0.3 }, { enemy: 'berserker', count: 10, interval: 0.78, delay: 3.0 }, { enemy: 'witch', count: 4, interval: 1.6, delay: 5.5 }] },
  { waveNumber: 8, title: 'Gunpowder & Steel', subtitle: 'Imperial Gunpowder Age unlocked! Heavy rams and sky raiders test your new artillery.', rewardBonus: 145, groups: [{ enemy: 'ram', count: 1, interval: 1.0, delay: 0.5 }, { enemy: 'harpy', count: 10, interval: 0.62, delay: 2.0 }, { enemy: 'knight', count: 9, interval: 0.88, delay: 3.6 }, { enemy: 'witch', count: 5, interval: 1.4, delay: 6.5 }] },
  { waveNumber: 9, title: 'Tempest of Wings', subtitle: 'Dense flocks of Blight Wyverns and Harpies escort armored footmen.', rewardBonus: 155, groups: [{ enemy: 'wyvern', count: 8, interval: 1.1, delay: 0.3 }, { enemy: 'harpy', count: 12, interval: 0.55, delay: 2.4 }, { enemy: 'berserker', count: 11, interval: 0.72, delay: 4.5 }, { enemy: 'cavalier', count: 8, interval: 0.78, delay: 6.8 }] },
  { waveNumber: 10, title: 'BOSS · The Obsidian Colossus', subtitle: 'Boss Battle! Twin Obsidian Siege Golems march behind a Hex Coven & Ironclad Phalanx.', rewardBonus: 215, groups: [{ enemy: 'golem', count: 2, interval: 4.4, delay: 0.5 }, { enemy: 'witch', count: 6, interval: 1.3, delay: 2.0 }, { enemy: 'knight', count: 12, interval: 0.82, delay: 3.2 }, { enemy: 'ram', count: 1, interval: 1.0, delay: 5.8 }] },
  { waveNumber: 11, title: 'Storm of Talons', subtitle: 'Relentless aerial waves dive above charging cavaliers.', rewardBonus: 175, groups: [{ enemy: 'harpy', count: 14, interval: 0.5, delay: 0.2 }, { enemy: 'wyvern', count: 9, interval: 0.9, delay: 2.6 }, { enemy: 'cavalier', count: 12, interval: 0.68, delay: 5.0 }] },
  { waveNumber: 12, title: 'Juggernaut Vanguard', subtitle: 'Ironclad Dreadnought Age unlocked! Modernize your keep to crush armored columns.', rewardBonus: 195, groups: [{ enemy: 'golem', count: 2, interval: 3.8, delay: 0.4 }, { enemy: 'ram', count: 2, interval: 3.4, delay: 2.2 }, { enemy: 'knight', count: 14, interval: 0.72, delay: 3.4 }, { enemy: 'witch', count: 5, interval: 1.3, delay: 6.2 }] },
  { waveNumber: 13, title: 'Ironclad Sky-Corsair', subtitle: 'An armored Ironclad Sky-Galleon sails overhead beneath a Harpy swarm.', rewardBonus: 215, groups: [{ enemy: 'dreadship', count: 1, interval: 1.0, delay: 0.6 }, { enemy: 'harpy', count: 14, interval: 0.48, delay: 2.2 }, { enemy: 'berserker', count: 14, interval: 0.6, delay: 4.0 }, { enemy: 'wyvern', count: 7, interval: 0.92, delay: 6.4 }] },
  { waveNumber: 14, title: 'The Obsidian Phalanx', subtitle: 'Golems, siege rams, and knights advance in unyielding formation.', rewardBonus: 230, groups: [{ enemy: 'golem', count: 3, interval: 3.4, delay: 0.3 }, { enemy: 'ram', count: 3, interval: 3.0, delay: 2.0 }, { enemy: 'knight', count: 14, interval: 0.68, delay: 3.4 }, { enemy: 'witch', count: 6, interval: 1.15, delay: 5.8 }] },
  { waveNumber: 15, title: 'BOSS · Sovereign Sky-Armada', subtitle: 'Boss Battle! Twin Sky-Galleons and an Ancient Dread Dragon command the skies!', rewardBonus: 310, groups: [{ enemy: 'dreadship', count: 2, interval: 4.8, delay: 0.5 }, { enemy: 'wyvern', count: 8, interval: 0.92, delay: 2.0 }, { enemy: 'dragon', count: 1, interval: 1.0, delay: 4.5 }, { enemy: 'harpy', count: 14, interval: 0.48, delay: 6.2 }, { enemy: 'berserker', count: 12, interval: 0.62, delay: 7.4 }] },
  { waveNumber: 16, title: 'The Black Legion', subtitle: 'Siege titans, dreadships, and dark riders press every bastion.', rewardBonus: 265, groups: [{ enemy: 'golem', count: 3, interval: 3.0, delay: 0.3 }, { enemy: 'ram', count: 3, interval: 2.8, delay: 1.8 }, { enemy: 'dreadship', count: 1, interval: 1.0, delay: 3.6 }, { enemy: 'cavalier', count: 15, interval: 0.56, delay: 5.0 }, { enemy: 'witch', count: 6, interval: 1.1, delay: 6.8 }] },
  { waveNumber: 17, title: 'Twin Brood of Fire', subtitle: 'Two Ancient Dread Dragons swoop down behind enraged berserkers.', rewardBonus: 295, groups: [{ enemy: 'berserker', count: 16, interval: 0.52, delay: 0.2 }, { enemy: 'dragon', count: 2, interval: 6.0, delay: 2.6 }, { enemy: 'wyvern', count: 10, interval: 0.82, delay: 5.2 }, { enemy: 'harpy', count: 16, interval: 0.44, delay: 7.2 }] },
  { waveNumber: 18, title: 'Ironclad Onslaught', subtitle: 'Heavy Sky-Galleons and an Obsidian Golem column hammer the outer maze.', rewardBonus: 325, groups: [{ enemy: 'golem', count: 4, interval: 2.8, delay: 0.3 }, { enemy: 'ram', count: 3, interval: 2.6, delay: 1.6 }, { enemy: 'dreadship', count: 2, interval: 4.6, delay: 3.4 }, { enemy: 'knight', count: 16, interval: 0.58, delay: 4.8 }, { enemy: 'witch', count: 7, interval: 1.0, delay: 6.8 }] },
  { waveNumber: 19, title: 'Eclipse of Wings & Steel', subtitle: 'The penultimate storm—twin dragons, dreadships, and dark cavalry strike together.', rewardBonus: 365, groups: [{ enemy: 'dreadship', count: 2, interval: 4.4, delay: 0.4 }, { enemy: 'golem', count: 3, interval: 3.0, delay: 1.6 }, { enemy: 'dragon', count: 2, interval: 5.4, delay: 3.6 }, { enemy: 'cavalier', count: 16, interval: 0.52, delay: 5.4 }, { enemy: 'wyvern', count: 12, interval: 0.72, delay: 7.4 }] },
  { waveNumber: 20, title: 'FINAL BOSS · Armageddon of the Elder Wyrms', subtitle: 'Final Boss Battle! Three Ancient Dread Dragons, Three Sky-Galleons & the entire Warhost!', rewardBonus: 560, groups: [{ enemy: 'golem', count: 4, interval: 2.6, delay: 0.2 }, { enemy: 'ram', count: 4, interval: 2.5, delay: 1.2 }, { enemy: 'witch', count: 8, interval: 0.95, delay: 2.0 }, { enemy: 'dreadship', count: 3, interval: 4.2, delay: 3.0 }, { enemy: 'harpy', count: 18, interval: 0.4, delay: 4.2 }, { enemy: 'dragon', count: 3, interval: 4.8, delay: 5.6 }, { enemy: 'berserker', count: 18, interval: 0.46, delay: 7.2 }] },
];

const ENDLESS_WAVE_TITLES: Array<{ title: string; subtitle: string }> = [
  { title: 'The Endless Vanguard', subtitle: 'Berserkers and dark warbands surge from the breach without pause.' },
  { title: 'Tempest of Wings', subtitle: 'Harpy swarms and wyvern flocks blot out the heavens above the moat.' },
  { title: 'Obsidian Juggernauts', subtitle: 'Siege Golems and iron rams march in lockstep toward the gate.' },
  { title: 'Ironclad Sky-Armada', subtitle: 'Armored Sky-Galleons sail over the labyrinth beneath flak clouds.' },
  { title: 'Wyrmlord Reckoning', subtitle: 'A massive brood of Ancient Dread Dragons descends upon the keep!' },
  { title: 'Obsidian Apocalypse', subtitle: 'Every siege titan, airship, and elder wyrm assaults at once.' },
];

/**
 * Returns handcrafted waves 1–20 (with Boss Battles on 5, 10, 15, 20), or procedurally escalating Endless Siege waves for Wave 21+.
 */
export function getWaveDefinition(waveNumber: number): WaveDefinition {
  if (waveNumber >= 1 && waveNumber <= WAVES.length) {
    return WAVES[waveNumber - 1];
  }

  const endlessIndex = Math.max(1, waveNumber - TOTAL_WAVES); // 1 for Wave 21, 2 for Wave 22...
  const isBossMilestone = waveNumber % 5 === 0;
  const themeEntry = isBossMilestone
    ? ENDLESS_WAVE_TITLES[4]
    : ENDLESS_WAVE_TITLES[(endlessIndex - 1) % ENDLESS_WAVE_TITLES.length];

  const cadence = Math.max(0.26, 0.72 - endlessIndex * 0.022);
  const golemCount = Math.min(16, 3 + Math.floor(endlessIndex * 0.75));
  const ramCount = Math.min(16, 3 + Math.floor(endlessIndex * 0.75));
  const berserkerCount = Math.min(44, 12 + Math.floor(endlessIndex * 1.9));
  const knightCount = Math.min(44, 12 + Math.floor(endlessIndex * 1.7));
  const witchCount = Math.min(18, 5 + Math.floor(endlessIndex * 0.8));
  const harpyCount = Math.min(46, 14 + endlessIndex * 2);
  const wyvernCount = Math.min(30, 8 + Math.floor(endlessIndex * 1.25));
  const dreadshipCount = Math.min(12, 2 + Math.floor(endlessIndex * 0.55));
  const dragonCount = isBossMilestone
    ? Math.min(14, 3 + Math.floor(endlessIndex * 0.65))
    : Math.min(9, 1 + Math.floor(endlessIndex * 0.35));

  const groups: WaveDefinition['groups'] = [
    { enemy: 'berserker', count: berserkerCount, interval: Math.max(0.24, cadence * 0.82), delay: 0.2 },
    { enemy: 'golem', count: golemCount, interval: Math.max(1.2, 2.6 - endlessIndex * 0.07), delay: 0.7 },
    { enemy: 'harpy', count: harpyCount, interval: Math.max(0.22, cadence * 0.68), delay: 1.4 },
    { enemy: 'ram', count: ramCount, interval: Math.max(1.2, 2.6 - endlessIndex * 0.07), delay: 2.0 },
    { enemy: 'witch', count: witchCount, interval: Math.max(0.55, 1.0 - endlessIndex * 0.025), delay: 2.4 },
    { enemy: 'dreadship', count: dreadshipCount, interval: Math.max(2.0, 4.2 - endlessIndex * 0.12), delay: 3.2 },
    { enemy: 'wyvern', count: wyvernCount, interval: Math.max(0.32, cadence * 0.92), delay: 3.6 },
    { enemy: 'knight', count: knightCount, interval: Math.max(0.24, cadence * 0.78), delay: 4.4 },
    { enemy: 'dragon', count: dragonCount, interval: Math.max(2.0, 4.8 - endlessIndex * 0.14), delay: 5.0 },
  ];

  const rewardBonus = 270 + endlessIndex * 36 + (isBossMilestone ? 150 : 0);

  return {
    waveNumber,
    title: isBossMilestone ? `Endless Boss · ${themeEntry.title}` : themeEntry.title,
    subtitle: `${themeEntry.subtitle} (Endless Wave ${waveNumber})`,
    rewardBonus,
    groups,
  };
}

export function canUpgradePath(
  tierA: number,
  tierB: number,
  path: 'A' | 'B'
): { allowed: boolean; reason?: string } {
  const targetTier = path === 'A' ? tierA + 1 : tierB + 1;
  const otherTier = path === 'A' ? tierB : tierA;
  if (targetTier > 4) return { allowed: false, reason: 'Path maxed out' };
  if (targetTier >= 3 && otherTier >= 3) {
    return { allowed: false, reason: 'Mastery locked (other path is Tier 3+)' };
  }
  return { allowed: true };
}

export function computeTowerStats(
  type: TowerType,
  tierA: number,
  tierB: number,
  techEra: TechEra = 1,
  armyId: ArmyId = 'iron_crown',
  buffs: ActiveTowerBuffs = EMPTY_BUFFS
): ComputedTowerStats {
  const def = TOWER_DEFINITIONS[type];
  const stats: ComputedTowerStats = { ...def.baseStats };

  for (let i = 0; i < tierA && i < def.pathA.length; i++) {
    def.pathA[i].apply(stats);
  }
  for (let i = 0; i < tierB && i < def.pathB.length; i++) {
    def.pathB[i].apply(stats);
  }

  const era = TECH_ERAS[techEra] || TECH_ERAS[1];
  const army = ARMY_DEFINITIONS[armyId] || ARMY_DEFINITIONS.iron_crown;

  if (stats.isEconomyBuilding) {
    stats.goldPerSec = Number((stats.goldPerSec * era.mineMult * army.mineYieldMult).toFixed(1));
    stats.range = Number((stats.range * (1 + (era.rangeMult - 1) * 0.5)).toFixed(1));
  } else if (stats.isSupportBuilding) {
    // Support beacon aura scales modestly with Tech Era modernization!
    const eraAuraBoost = 1 + (techEra - 1) * 0.08;
    stats.range = Number((stats.range * era.rangeMult).toFixed(1));
    stats.supportRangePct = Number((stats.supportRangePct * eraAuraBoost).toFixed(2));
    stats.supportDamagePct = Number((stats.supportDamagePct * eraAuraBoost).toFixed(2));
    stats.supportFireRatePct = Number((stats.supportFireRatePct * eraAuraBoost).toFixed(2));
  } else {
    // Combat tower: compose Upgrade Tiers × Tech Era × Army Passive × Support Beacon Buffs!
    const totalDmgMult = era.damageMult * army.damageMult * (1 + buffs.damageBonusPct);
    const totalRangeMult = era.rangeMult * army.rangeMult * (1 + buffs.rangeBonusPct);
    const totalRateMult = era.fireRateMult * army.fireRateMult * (1 + buffs.fireRateBonusPct);

    stats.damage = Math.round(stats.damage * totalDmgMult);
    stats.range = Number((stats.range * totalRangeMult).toFixed(1));
    stats.fireRate = Number((stats.fireRate * totalRateMult).toFixed(2));
    stats.burnDps = Math.round(stats.burnDps * era.damageMult * army.damageMult);
    stats.poisonDps = Math.round(stats.poisonDps * era.damageMult * army.damageMult);
    stats.armorShred = Math.min(
      1.0,
      Number((stats.armorShred + army.bonusArmorShred + buffs.armorShredBonus).toFixed(2))
    );
    stats.critChance = Math.min(0.85, Number((stats.critChance + buffs.critBonus).toFixed(2)));
    stats.goldOnHit += buffs.goldOnHitBonus;
    if (buffs.grantAntiAir) stats.canHitAir = true;
  }

  return stats;
}

export function getTowerEraDisplayName(type: TowerType, techEra: TechEra): string {
  const def = TOWER_DEFINITIONS[type];
  if (def.eraNames && def.eraNames[techEra - 1]) {
    return def.eraNames[techEra - 1];
  }
  return def.name;
}

export function getTowerStatureTitle(
  type: TowerType,
  tierA: number,
  tierB: number,
  techEra: TechEra = 1
): string {
  const def = TOWER_DEFINITIONS[type];
  if (tierA === 0 && tierB === 0) return getTowerEraDisplayName(type, techEra);
  if (tierA >= tierB && tierA > 0) return def.pathA[tierA - 1].name;
  return def.pathB[tierB - 1].name;
}

/**
 * Progressive tower & building placement cost that scales as you expand your army & modernize.
 * - Gold Mines escalate +45% per existing mine so economy snowballing requires true investment
 * - Command Beacons escalate +35% per existing beacon
 * - Combat & AA towers escalate with Tech Era (+12%/+24%/+38%), duplicate copies (+10%), and wave progression
 */
export function getEffectiveTowerCost(
  type: TowerType,
  existingSameTypeCount: number,
  techEra: TechEra,
  wave: number
): number {
  const base = TOWER_DEFINITIONS[type].cost;
  const safeCount = Math.max(0, existingSameTypeCount);
  const wavePressure = 1 + Math.max(0, wave - 3) * 0.028;
  if (type === 'gold_mine') {
    const dupMult = 1 + safeCount * 0.45;
    return Math.round((base * dupMult * wavePressure) / 5) * 5;
  }
  if (type === 'war_beacon') {
    const dupMult = 1 + safeCount * 0.35;
    return Math.round((base * dupMult * wavePressure) / 5) * 5;
  }
  const eraMult = techEra === 1 ? 1.0 : techEra === 2 ? 1.12 : techEra === 3 ? 1.25 : 1.4;
  const dupMult = 1 + safeCount * 0.1;
  const lateWaveMult = 1 + Math.max(0, wave - 5) * 0.016;
  return Math.round((base * eraMult * dupMult * lateWaveMult) / 5) * 5;
}

/**
 * Progressive upgrade cost scaling across Tiers 1–4, Tech Eras, and Wave progression.
 */
export function getEffectiveUpgradeCost(
  baseCost: number,
  tier: 1 | 2 | 3 | 4,
  techEra: TechEra,
  wave: number
): number {
  const tierMult = tier === 1 ? 1.12 : tier === 2 ? 1.3 : tier === 3 ? 1.54 : 1.82;
  const eraMult = 1 + (techEra - 1) * 0.1;
  const waveMult = 1 + Math.max(0, wave - 4) * 0.018;
  return Math.round((baseCost * tierMult * eraMult * waveMult) / 5) * 5;
}

/**
 * Progressive trap cost scaling as enemy waves intensify.
 */
export function getEffectiveTrapCost(type: TrapType, wave: number): number {
  const base = TRAP_DEFINITIONS[type].cost;
  const waveMult = 1 + Math.max(0, wave - 3) * 0.04;
  return Math.round((base * waveMult) / 5) * 5;
}
