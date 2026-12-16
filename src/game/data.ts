import {
  BuildPlotDef,
  ComputedTowerStats,
  EnemyDefinition,
  EnemyType,
  TowerDefinition,
  TowerType,
  TrapDefinition,
  TrapType,
  WaveDefinition,
} from './types';

export const TOTAL_WAVES = 15;
export const STARTING_GOLD = 260;
export const STARTING_LIVES = 25;

/**
 * 5 Detailed Medieval Towers — each has 2 distinct Upgrade Paths (Path A & Path B)
 * with 4 tiers each = 8 unique upgrades per tower (40 total).
 * Follows Bloons TD cross-path mastery: specialize up to Tier 4 on one path
 * while cross-pathing up to Tier 2 on the other path!
 */
export const TOWER_DEFINITIONS: Record<TowerType, TowerDefinition> = {
  archer: {
    type: 'archer',
    name: 'Watchtower',
    role: 'Longbow & Ballista',
    cost: 75,
    accentColor: '#d4a24c',
    baseStats: {
      damage: 16,
      range: 11.5,
      fireRate: 1.35,
      splashRadius: 0,
      chainCount: 0,
      multiShot: 1,
      canHitAir: true,
      projectileSpeed: 36,
      slowAmount: 0,
      slowDuration: 0,
      burnDps: 0,
      burnDuration: 0,
      poisonDps: 0,
      poisonDuration: 0,
      armorShred: 0,
      critChance: 0.05,
      critMult: 1.8,
      auraBuffRate: 0,
      goldOnHit: 0,
      executeBelowPct: 0,
      stunChance: 0,
      stunDuration: 0,
    },
    pathAName: 'Heavy Ballista',
    pathBName: 'Royal Marksmen',
    pathA: [
      {
        tier: 1,
        path: 'A',
        name: 'Bodkin Bolts',
        cost: 65,
        summary: '+10 damage and shreds 15% enemy armor.',
        effects: { damageAdd: 10, armorShred: 0.15 },
      },
      {
        tier: 2,
        path: 'A',
        name: 'Fire-Tipped Quarrels',
        cost: 115,
        summary: 'Ignites targets for 14 burn DPS over 3s.',
        effects: { damageAdd: 8, burnDps: 14, burnDuration: 3.0 },
      },
      {
        tier: 3,
        path: 'A',
        name: 'Scorpion Ballista',
        cost: 210,
        summary: 'Mounts a massive siege ballista: +38 damage, +2 range, heavy crits.',
        effects: { damageAdd: 38, rangeAdd: 2.0, critChance: 0.2, critMult: 2.2 },
      },
      {
        tier: 4,
        path: 'A',
        name: 'Dragonslayer Twin-Scorpion',
        cost: 390,
        summary: 'Twin flaming harpoons that shred 45% armor and execute foes below 15% HP.',
        effects: {
          damageAdd: 58,
          multiShotAdd: 1,
          armorShred: 0.45,
          burnDps: 28,
          burnDuration: 4,
          executeBelowPct: 0.15,
        },
      },
    ],
    pathB: [
      {
        tier: 1,
        path: 'B',
        name: 'Elevated Parapet',
        cost: 60,
        summary: '+2.5 range and 20% faster draw speed.',
        effects: { rangeAdd: 2.5, fireRateMult: 1.2 },
      },
      {
        tier: 2,
        path: 'B',
        name: 'Twin Volley',
        cost: 120,
        summary: 'Fires 2 arrows simultaneously at nearby foes.',
        effects: { multiShotAdd: 1, fireRateMult: 1.12 },
      },
      {
        tier: 3,
        path: 'B',
        name: 'Garrison Gallery',
        cost: 215,
        summary: 'Three-archer battlement: +1 volley arrow and +35% attack speed.',
        effects: { multiShotAdd: 1, fireRateMult: 1.35, rangeAdd: 1.5 },
      },
      {
        tier: 4,
        path: 'B',
        name: 'Sovereign Arrowstorm',
        cost: 380,
        summary: 'Rapid 5-arrow gilded storm with +30% crit rate and deadly accuracy.',
        effects: {
          multiShotAdd: 2,
          fireRateMult: 1.4,
          damageAdd: 16,
          critChance: 0.3,
          rangeAdd: 2.0,
        },
      },
    ],
  },

  trebuchet: {
    type: 'trebuchet',
    name: 'Siege Trebuchet',
    role: 'Heavy Artillery',
    cost: 125,
    accentColor: '#d96b38',
    baseStats: {
      damage: 42,
      range: 14.5,
      fireRate: 0.42,
      splashRadius: 3.1,
      chainCount: 0,
      multiShot: 1,
      canHitAir: false,
      projectileSpeed: 18,
      slowAmount: 0,
      slowDuration: 0,
      burnDps: 0,
      burnDuration: 0,
      poisonDps: 0,
      poisonDuration: 0,
      armorShred: 0.1,
      critChance: 0,
      critMult: 1.5,
      auraBuffRate: 0,
      goldOnHit: 0,
      executeBelowPct: 0,
      stunChance: 0,
      stunDuration: 0,
    },
    pathAName: 'Greek Fire Siege',
    pathBName: 'Imperial Bombard',
    pathA: [
      {
        tier: 1,
        path: 'A',
        name: 'Iron Counterweight',
        cost: 85,
        summary: '+24 impact damage and +0.6 blast radius.',
        effects: { damageAdd: 24, splashRadiusAdd: 0.6 },
      },
      {
        tier: 2,
        path: 'A',
        name: 'Pitch Cauldrons',
        cost: 145,
        summary: 'Exploding oil jars burn all blasted foes for 22 DPS (3.5s).',
        effects: { burnDps: 22, burnDuration: 3.5, splashRadiusAdd: 0.5 },
      },
      {
        tier: 3,
        path: 'A',
        name: 'Inferno War-Trebuchet',
        cost: 255,
        summary: 'Colossal siege arm: +55 damage, +1.2 blast radius, stuns ground units.',
        effects: {
          damageAdd: 55,
          splashRadiusAdd: 1.2,
          stunChance: 0.35,
          stunDuration: 0.85,
          rangeAdd: 2.5,
        },
      },
      {
        tier: 4,
        path: 'A',
        name: 'Cataclysmic Brimstone',
        cost: 440,
        summary: 'Launches twin molten boulders with huge firestorm radius & 55 burn DPS.',
        effects: {
          damageAdd: 85,
          multiShotAdd: 1,
          splashRadiusAdd: 1.4,
          burnDps: 55,
          burnDuration: 4.5,
          stunChance: 0.5,
          stunDuration: 1.0,
        },
      },
    ],
    pathB: [
      {
        tier: 1,
        path: 'B',
        name: 'Winch Reloaders',
        cost: 80,
        summary: '+28% reload speed and +1.5 range.',
        effects: { fireRateMult: 1.28, rangeAdd: 1.5 },
      },
      {
        tier: 2,
        path: 'B',
        name: 'Flak Shrapnel',
        cost: 140,
        summary: 'Air-burst grapeshot enables hitting flying Wyverns & Dragons!',
        effects: { canHitAir: true, damageAdd: 18, armorShred: 0.25 },
      },
      {
        tier: 3,
        path: 'B',
        name: 'Brass Siege Bombard',
        cost: 245,
        summary: 'Upgrades to twin-cast cannon: +45% fire rate and heavy armor shatter.',
        effects: {
          fireRateMult: 1.45,
          damageAdd: 42,
          armorShred: 0.45,
          rangeAdd: 2.0,
        },
      },
      {
        tier: 4,
        path: 'B',
        name: 'Emperor Thunder-Battery',
        cost: 430,
        summary: 'Rapid 3-shell barrage tearing through dragons, rams, and iron knights.',
        effects: {
          multiShotAdd: 2,
          fireRateMult: 1.35,
          damageAdd: 60,
          splashRadiusAdd: 0.9,
          critChance: 0.25,
          critMult: 2.0,
        },
      },
    ],
  },

  arcane: {
    type: 'arcane',
    name: 'Arcane Spire',
    role: 'Chain Lightning & Runes',
    cost: 140,
    accentColor: '#5c9ce6',
    baseStats: {
      damage: 28,
      range: 11.0,
      fireRate: 0.95,
      splashRadius: 0,
      chainCount: 2,
      multiShot: 1,
      canHitAir: true,
      projectileSpeed: 48,
      slowAmount: 0,
      slowDuration: 0,
      burnDps: 0,
      burnDuration: 0,
      poisonDps: 0,
      poisonDuration: 0,
      armorShred: 0.5, // magic bypasses half armor
      critChance: 0.08,
      critMult: 1.75,
      auraBuffRate: 0,
      goldOnHit: 0,
      executeBelowPct: 0,
      stunChance: 0,
      stunDuration: 0,
    },
    pathAName: 'Stormcaller',
    pathBName: 'Runic Cataclysm',
    pathA: [
      {
        tier: 1,
        path: 'A',
        name: 'Conductive Glyphs',
        cost: 90,
        summary: 'Lightning arcs to +2 additional enemies.',
        effects: { chainCountAdd: 2, damageAdd: 8 },
      },
      {
        tier: 2,
        path: 'A',
        name: 'Static Shock',
        cost: 155,
        summary: '+25% cast speed and 25% chance to stun struck foes.',
        effects: { fireRateMult: 1.25, stunChance: 0.25, stunDuration: 0.65 },
      },
      {
        tier: 3,
        path: 'A',
        name: 'Tempest Obelisk',
        cost: 270,
        summary: 'Chains to 7 total foes with surging storm bolts (+34 dmg).',
        effects: {
          chainCountAdd: 3,
          damageAdd: 34,
          rangeAdd: 2.5,
          fireRateMult: 1.2,
        },
      },
      {
        tier: 4,
        path: 'A',
        name: 'Archmage Thunderlord',
        cost: 460,
        summary: 'Dual storm arcs chaining to 10 enemies with lethal lightning stuns.',
        effects: {
          multiShotAdd: 1,
          chainCountAdd: 3,
          damageAdd: 52,
          stunChance: 0.45,
          stunDuration: 0.9,
          armorShred: 1.0,
        },
      },
    ],
    pathB: [
      {
        tier: 1,
        path: 'B',
        name: 'Aether Prism',
        cost: 95,
        summary: '+20 spell damage and ignores 100% of enemy armor.',
        effects: { damageAdd: 20, armorShred: 1.0 },
      },
      {
        tier: 2,
        path: 'B',
        name: 'Soulfire Detonation',
        cost: 160,
        summary: 'Spells erupt in a 2.6m arcane blast that burns for 24 DPS.',
        effects: { splashRadiusAdd: 2.6, burnDps: 24, burnDuration: 3.0 },
      },
      {
        tier: 3,
        path: 'B',
        name: 'Obsidian Sanctum',
        cost: 280,
        summary: 'Searing void bolts: +65 damage, +25% crit chance, +2m range.',
        effects: {
          damageAdd: 65,
          critChance: 0.25,
          critMult: 2.3,
          rangeAdd: 2.0,
        },
      },
      {
        tier: 4,
        path: 'B',
        name: 'Astral Obliterator',
        cost: 480,
        summary: 'Calls starfire explosions executing enemies under 20% HP (+110 dmg).',
        effects: {
          damageAdd: 110,
          splashRadiusAdd: 1.6,
          burnDps: 50,
          burnDuration: 4.0,
          executeBelowPct: 0.2,
          fireRateMult: 1.25,
        },
      },
    ],
  },

  bastion: {
    type: 'bastion',
    name: "Knight's Bastion",
    role: 'Paladin Aura & Smite',
    cost: 115,
    accentColor: '#e8c170',
    baseStats: {
      damage: 34,
      range: 8.8,
      fireRate: 0.85,
      splashRadius: 2.4,
      chainCount: 0,
      multiShot: 1,
      canHitAir: true,
      projectileSpeed: 40,
      slowAmount: 0,
      slowDuration: 0,
      burnDps: 0,
      burnDuration: 0,
      poisonDps: 0,
      poisonDuration: 0,
      armorShred: 0.2,
      critChance: 0.1,
      critMult: 1.8,
      auraBuffRate: 0.12, // Nearby towers attack 12% faster!
      goldOnHit: 0,
      executeBelowPct: 0,
      stunChance: 0.15,
      stunDuration: 0.5,
    },
    pathAName: 'Solar Paladin',
    pathBName: 'Grand Warlord',
    pathA: [
      {
        tier: 1,
        path: 'A',
        name: 'Consecrated Banner',
        cost: 80,
        summary: 'Inspiring aura boosts nearby towers attack speed to +22%.',
        effects: { auraBuffRate: 0.22, rangeAdd: 1.4 },
      },
      {
        tier: 2,
        path: 'A',
        name: 'Radiant Lance',
        cost: 145,
        summary: 'Smites from above with +26 damage and 35% stun chance.',
        effects: { damageAdd: 26, stunChance: 0.35, stunDuration: 0.8 },
      },
      {
        tier: 3,
        path: 'A',
        name: 'Sun-Cathedral Keep',
        cost: 255,
        summary: 'Solar pillar blasts a 4.0m area, burns for 32 DPS, +32% ally haste.',
        effects: {
          damageAdd: 48,
          splashRadiusAdd: 1.6,
          burnDps: 32,
          burnDuration: 3.5,
          auraBuffRate: 0.32,
          rangeAdd: 1.8,
        },
      },
      {
        tier: 4,
        path: 'A',
        name: 'Avatar of the Dawn',
        cost: 445,
        summary: 'Twin heavenly beams with +45% ally haste aura & massive golden shockwaves.',
        effects: {
          multiShotAdd: 1,
          damageAdd: 75,
          splashRadiusAdd: 1.4,
          auraBuffRate: 0.45,
          stunChance: 0.5,
          stunDuration: 1.0,
          armorShred: 0.6,
        },
      },
    ],
    pathB: [
      {
        tier: 1,
        path: 'B',
        name: 'War Spoils',
        cost: 75,
        summary: 'Plunders +2 gold on every strike and +15% attack speed.',
        effects: { goldOnHit: 2, fireRateMult: 1.15 },
      },
      {
        tier: 2,
        path: 'B',
        name: 'Heavy Halberdiers',
        cost: 135,
        summary: '+28 cleave damage and strips 40% enemy armor.',
        effects: { damageAdd: 28, armorShred: 0.4, critChance: 0.2 },
      },
      {
        tier: 3,
        path: 'B',
        name: 'Royal Vanguard Hold',
        cost: 245,
        summary: 'Strikes 2 targets rapidly, plundering +4 gold per hit.',
        effects: {
          multiShotAdd: 1,
          fireRateMult: 1.35,
          damageAdd: 36,
          goldOnHit: 4,
        },
      },
      {
        tier: 4,
        path: 'B',
        name: 'Sovereign War-Citadel',
        cost: 425,
        summary: 'Relentless triple-cleave juggernaut with +6 gold/hit and 2.5x crits.',
        effects: {
          multiShotAdd: 1,
          fireRateMult: 1.35,
          damageAdd: 64,
          critChance: 0.35,
          critMult: 2.5,
          goldOnHit: 6,
          rangeAdd: 2.0,
        },
      },
    ],
  },

  alchemist: {
    type: 'alchemist',
    name: 'Frost Alchemist',
    role: 'Cryo Slow & Venom',
    cost: 105,
    accentColor: '#56c2b8',
    baseStats: {
      damage: 14,
      range: 10.2,
      fireRate: 0.9,
      splashRadius: 2.8,
      chainCount: 0,
      multiShot: 1,
      canHitAir: true,
      projectileSpeed: 28,
      slowAmount: 0.32,
      slowDuration: 2.8,
      burnDps: 0,
      burnDuration: 0,
      poisonDps: 8,
      poisonDuration: 3.0,
      armorShred: 0.15,
      critChance: 0,
      critMult: 1.5,
      auraBuffRate: 0,
      goldOnHit: 0,
      executeBelowPct: 0,
      stunChance: 0,
      stunDuration: 0,
    },
    pathAName: 'Glacial Cryomancer',
    pathBName: 'Plague Crucible',
    pathA: [
      {
        tier: 1,
        path: 'A',
        name: 'Hoarfrost Mist',
        cost: 70,
        summary: 'Deepens chill to 45% slow and widens frost radius by +0.8m.',
        effects: { slowAmount: 0.45, slowDuration: 3.4, splashRadiusAdd: 0.8 },
      },
      {
        tier: 2,
        path: 'A',
        name: 'Brittle Ice',
        cost: 130,
        summary: 'Chilled foes lose 45% armor and suffer +18 shatter damage.',
        effects: { armorShred: 0.45, damageAdd: 18, rangeAdd: 1.5 },
      },
      {
        tier: 3,
        path: 'A',
        name: 'Permafrost Conservatory',
        cost: 230,
        summary: '60% slow with 30% chance to freeze enemies solid for 1.1s.',
        effects: {
          slowAmount: 0.6,
          slowDuration: 4.0,
          stunChance: 0.3,
          stunDuration: 1.1,
          splashRadiusAdd: 1.0,
          damageAdd: 24,
        },
      },
      {
        tier: 4,
        path: 'A',
        name: 'Absolute Winter Spire',
        cost: 410,
        summary: '70% crippling froststorm hitting 2 clusters with deep freeze & +45 dmg.',
        effects: {
          multiShotAdd: 1,
          slowAmount: 0.7,
          slowDuration: 4.5,
          stunChance: 0.45,
          stunDuration: 1.25,
          damageAdd: 45,
          rangeAdd: 2.5,
        },
      },
    ],
    pathB: [
      {
        tier: 1,
        path: 'B',
        name: 'Corrosive Flasks',
        cost: 75,
        summary: 'Venom deals 22 poison DPS over 4s and melts 35% armor.',
        effects: { poisonDps: 22, poisonDuration: 4.0, armorShred: 0.35 },
      },
      {
        tier: 2,
        path: 'B',
        name: 'Pressurized Distiller',
        cost: 135,
        summary: '+35% flask throw rate and +1.5m range.',
        effects: { fireRateMult: 1.35, rangeAdd: 1.5, damageAdd: 10 },
      },
      {
        tier: 3,
        path: 'B',
        name: 'Blight-Fire Cauldron',
        cost: 240,
        summary: 'Hurls twin flasks inflicting 46 poison DPS and +30 splash damage.',
        effects: {
          multiShotAdd: 1,
          poisonDps: 46,
          poisonDuration: 5.0,
          damageAdd: 30,
          splashRadiusAdd: 0.9,
        },
      },
      {
        tier: 4,
        path: 'B',
        name: 'Grand Elixir of Ruin',
        cost: 420,
        summary: 'Dissolves armies with 85 poison DPS, 75% armor melt, and 18% execute.',
        effects: {
          poisonDps: 85,
          poisonDuration: 6.0,
          armorShred: 0.75,
          damageAdd: 50,
          fireRateMult: 1.25,
          executeBelowPct: 0.18,
        },
      },
    ],
  },
};

export const TOWER_ORDER: TowerType[] = [
  'archer',
  'trebuchet',
  'arcane',
  'bastion',
  'alchemist',
];

export const TRAP_DEFINITIONS: Record<TrapType, TrapDefinition> = {
  tar: {
    type: 'tar',
    name: 'Tar Pitch Pit',
    role: '55% Slow + Fire Vuln',
    cost: 45,
    radius: 2.3,
    charges: 14,
    damage: 6,
    slowAmount: 0.55,
    slowDuration: 3.2,
    fireVulnMult: 1.4,
    accentColor: '#9c6633',
  },
  caltrops: {
    type: 'caltrops',
    name: 'Iron Caltrops',
    role: '35% Slow + Bleed & Shred',
    cost: 60,
    radius: 2.1,
    charges: 12,
    damage: 36,
    slowAmount: 0.35,
    slowDuration: 2.2,
    armorShred: 0.35,
    accentColor: '#9aa4b2',
  },
  frost_snare: {
    type: 'frost_snare',
    name: 'Runic Frost Snare',
    role: 'Freeze + 65% Chill',
    cost: 95,
    radius: 2.7,
    charges: 10,
    damage: 28,
    slowAmount: 0.65,
    slowDuration: 4.0,
    freezeDuration: 1.15,
    accentColor: '#67d4e8',
  },
};

export const TRAP_ORDER: TrapType[] = ['tar', 'caltrops', 'frost_snare'];

export const ENEMY_DEFINITIONS: Record<EnemyType, EnemyDefinition> = {
  footman: {
    type: 'footman',
    name: 'Iron Marauder',
    maxHp: 68,
    speed: 3.1,
    armor: 0.05,
    reward: 11,
    livesCost: 1,
    flying: false,
    scale: 1.0,
  },
  raider: {
    type: 'raider',
    name: 'Shadow Raider',
    maxHp: 56,
    speed: 4.7,
    armor: 0.0,
    reward: 13,
    livesCost: 1,
    flying: false,
    scale: 0.96,
  },
  knight: {
    type: 'knight',
    name: 'Ironclad Knight',
    maxHp: 215,
    speed: 2.25,
    armor: 0.42,
    reward: 24,
    livesCost: 2,
    flying: false,
    scale: 1.18,
  },
  witch: {
    type: 'witch',
    name: 'Blight Witch',
    maxHp: 165,
    speed: 2.95,
    armor: 0.15,
    reward: 28,
    livesCost: 2,
    flying: false,
    scale: 1.08,
    witchAura: true,
  },
  cavalier: {
    type: 'cavalier',
    name: 'Dread Cavalier',
    maxHp: 310,
    speed: 4.05,
    armor: 0.32,
    reward: 35,
    livesCost: 3,
    flying: false,
    scale: 1.24,
  },
  ram: {
    type: 'ram',
    name: 'Siege Ram',
    maxHp: 780,
    speed: 1.45,
    armor: 0.55,
    reward: 65,
    livesCost: 5,
    flying: false,
    scale: 1.45,
  },
  wyvern: {
    type: 'wyvern',
    name: 'Crimson Wyvern',
    maxHp: 285,
    speed: 3.55,
    armor: 0.18,
    reward: 42,
    livesCost: 3,
    flying: true,
    scale: 1.22,
  },
  dragon: {
    type: 'dragon',
    name: 'Ancient Dread Dragon',
    maxHp: 3400,
    speed: 1.85,
    armor: 0.35,
    reward: 260,
    livesCost: 15,
    flying: true,
    scale: 2.05,
    boss: true,
  },
};

export const WAVES: WaveDefinition[] = [
  {
    waveNumber: 1,
    title: 'The Outrider Vanguard',
    subtitle: 'Iron Marauders probe the outer labyrinth.',
    rewardBonus: 55,
    groups: [{ enemy: 'footman', count: 10, interval: 1.15, delay: 0.4 }],
  },
  {
    waveNumber: 2,
    title: 'Raiders in the Mist',
    subtitle: 'Fast Shadow Raiders flank behind footmen.',
    rewardBonus: 65,
    groups: [
      { enemy: 'footman', count: 10, interval: 1.0, delay: 0.3 },
      { enemy: 'raider', count: 7, interval: 0.85, delay: 4.5 },
    ],
  },
  {
    waveNumber: 3,
    title: 'Phalanx of Steel',
    subtitle: 'Heavily armored Ironclad Knights enter the maze.',
    rewardBonus: 75,
    groups: [
      { enemy: 'footman', count: 12, interval: 0.85, delay: 0.3 },
      { enemy: 'knight', count: 5, interval: 1.9, delay: 3.5 },
    ],
  },
  {
    waveNumber: 4,
    title: 'The Witch Coven',
    subtitle: 'Blight Witches hasten nearby warriors with dark hexes.',
    rewardBonus: 85,
    groups: [
      { enemy: 'raider', count: 12, interval: 0.65, delay: 0.3 },
      { enemy: 'witch', count: 5, interval: 2.0, delay: 2.5 },
      { enemy: 'knight', count: 5, interval: 1.6, delay: 5.0 },
    ],
  },
  {
    waveNumber: 5,
    title: 'Thunder of Hooves',
    subtitle: 'Dread Cavaliers charge down the cobblestone switchbacks.',
    rewardBonus: 100,
    groups: [
      { enemy: 'footman', count: 14, interval: 0.6, delay: 0.2 },
      { enemy: 'cavalier', count: 6, interval: 1.75, delay: 3.0 },
      { enemy: 'witch', count: 4, interval: 2.2, delay: 6.0 },
    ],
  },
  {
    waveNumber: 6,
    title: 'Wings Over the Vale',
    subtitle: 'Flying Crimson Wyverns soar above ground traps!',
    rewardBonus: 110,
    groups: [
      { enemy: 'knight', count: 8, interval: 1.35, delay: 0.3 },
      { enemy: 'wyvern', count: 6, interval: 1.9, delay: 3.5 },
      { enemy: 'raider', count: 14, interval: 0.5, delay: 7.0 },
    ],
  },
  {
    waveNumber: 7,
    title: 'Breach the Gates',
    subtitle: 'Iron-banded Siege Rams lumber forward with armored escorts.',
    rewardBonus: 125,
    groups: [
      { enemy: 'ram', count: 3, interval: 4.5, delay: 0.5 },
      { enemy: 'knight', count: 10, interval: 1.15, delay: 2.0 },
      { enemy: 'witch', count: 6, interval: 1.8, delay: 4.5 },
    ],
  },
  {
    waveNumber: 8,
    title: 'Crimson Squadron',
    subtitle: 'A coordinated strike of Cavaliers and Wyverns.',
    rewardBonus: 135,
    groups: [
      { enemy: 'cavalier', count: 10, interval: 1.25, delay: 0.3 },
      { enemy: 'wyvern', count: 9, interval: 1.45, delay: 2.5 },
      { enemy: 'witch', count: 6, interval: 1.6, delay: 5.5 },
    ],
  },
  {
    waveNumber: 9,
    title: 'The Black Legion',
    subtitle: 'Relentless waves of knights, rams, and dark sorcery.',
    rewardBonus: 150,
    groups: [
      { enemy: 'knight', count: 16, interval: 0.9, delay: 0.2 },
      { enemy: 'ram', count: 4, interval: 3.8, delay: 3.0 },
      { enemy: 'witch', count: 8, interval: 1.5, delay: 4.0 },
      { enemy: 'raider', count: 18, interval: 0.4, delay: 9.0 },
    ],
  },
  {
    waveNumber: 10,
    title: 'The Dread Wyrm Awakens',
    subtitle: 'An Ancient Dread Dragon descends upon the Citadel!',
    rewardBonus: 220,
    groups: [
      { enemy: 'knight', count: 10, interval: 1.0, delay: 0.2 },
      { enemy: 'wyvern', count: 6, interval: 1.6, delay: 2.5 },
      { enemy: 'dragon', count: 1, interval: 1.0, delay: 5.5 },
      { enemy: 'witch', count: 6, interval: 1.8, delay: 6.5 },
    ],
  },
  {
    waveNumber: 11,
    title: 'Iron Stampede',
    subtitle: 'Heavy cavalry and siege rams crash through the maze.',
    rewardBonus: 175,
    groups: [
      { enemy: 'cavalier', count: 16, interval: 0.85, delay: 0.3 },
      { enemy: 'ram', count: 5, interval: 3.0, delay: 2.5 },
      { enemy: 'witch', count: 8, interval: 1.4, delay: 4.5 },
    ],
  },
  {
    waveNumber: 12,
    title: 'Skies of Ember',
    subtitle: 'Flocks of Wyverns darken the sky above armored columns.',
    rewardBonus: 190,
    groups: [
      { enemy: 'wyvern', count: 16, interval: 0.95, delay: 0.3 },
      { enemy: 'knight', count: 18, interval: 0.75, delay: 1.5 },
      { enemy: 'cavalier', count: 10, interval: 1.1, delay: 7.0 },
    ],
  },
  {
    waveNumber: 13,
    title: 'Siege of the Coven',
    subtitle: 'Witches empower a colossal march of siege rams and knights.',
    rewardBonus: 210,
    groups: [
      { enemy: 'ram', count: 7, interval: 2.6, delay: 0.3 },
      { enemy: 'witch', count: 14, interval: 1.0, delay: 1.2 },
      { enemy: 'knight', count: 20, interval: 0.65, delay: 3.0 },
      { enemy: 'wyvern', count: 10, interval: 1.15, delay: 8.5 },
    ],
  },
  {
    waveNumber: 14,
    title: 'Twin Horrors of Ash',
    subtitle: 'Two Dread Dragons lead the vanguard of the final war.',
    rewardBonus: 250,
    groups: [
      { enemy: 'cavalier', count: 16, interval: 0.75, delay: 0.3 },
      { enemy: 'dragon', count: 2, interval: 8.0, delay: 3.5 },
      { enemy: 'ram', count: 5, interval: 2.5, delay: 5.0 },
      { enemy: 'wyvern', count: 12, interval: 1.0, delay: 9.0 },
    ],
  },
  {
    waveNumber: 15,
    title: 'The Final Siege of Iron',
    subtitle: 'The full dark horde and Three Dread Dragons assault the Royal Keep!',
    rewardBonus: 400,
    groups: [
      { enemy: 'knight', count: 24, interval: 0.5, delay: 0.2 },
      { enemy: 'witch', count: 12, interval: 0.9, delay: 1.5 },
      { enemy: 'ram', count: 6, interval: 2.4, delay: 2.5 },
      { enemy: 'dragon', count: 3, interval: 7.2, delay: 4.5 },
      { enemy: 'wyvern', count: 16, interval: 0.85, delay: 7.0 },
      { enemy: 'cavalier', count: 18, interval: 0.65, delay: 11.0 },
    ],
  },
];

/**
 * Checks whether upgrading `path` to next tier is allowed under Bloons TD cross-path rules:
 * Max 4 on primary path, max 2 on secondary path once the other path reaches Tier 3.
 */
export function canUpgradePath(
  tierA: number,
  tierB: number,
  path: 'A' | 'B'
): { allowed: boolean; reason?: string } {
  const current = path === 'A' ? tierA : tierB;
  const other = path === 'A' ? tierB : tierA;
  if (current >= 4) {
    return { allowed: false, reason: 'Path maxed' };
  }
  if (current >= 2 && other >= 3) {
    return { allowed: false, reason: 'Cross-path limit (Tier 2)' };
  }
  return { allowed: true };
}

export function computeTowerStats(
  type: TowerType,
  tierA: number,
  tierB: number
): ComputedTowerStats {
  const def = TOWER_DEFINITIONS[type];
  const s: ComputedTowerStats = { ...def.baseStats };

  const applyNode = (node: TowerDefinition['pathA'][number]) => {
    const e = node.effects;
    if (e.damageAdd) s.damage += e.damageAdd;
    if (e.damageMult) s.damage *= e.damageMult;
    if (e.rangeAdd) s.range += e.rangeAdd;
    if (e.fireRateMult) s.fireRate *= e.fireRateMult;
    if (e.splashRadiusAdd) s.splashRadius += e.splashRadiusAdd;
    if (e.chainCountAdd) s.chainCount += e.chainCountAdd;
    if (e.multiShotAdd) s.multiShot += e.multiShotAdd;
    if (e.canHitAir) s.canHitAir = true;
    if (e.slowAmount !== undefined) s.slowAmount = Math.max(s.slowAmount, e.slowAmount);
    if (e.slowDuration !== undefined) s.slowDuration = Math.max(s.slowDuration, e.slowDuration);
    if (e.burnDps !== undefined) s.burnDps = Math.max(s.burnDps, e.burnDps);
    if (e.burnDuration !== undefined) s.burnDuration = Math.max(s.burnDuration, e.burnDuration);
    if (e.poisonDps !== undefined) s.poisonDps = Math.max(s.poisonDps, e.poisonDps);
    if (e.poisonDuration !== undefined)
      s.poisonDuration = Math.max(s.poisonDuration, e.poisonDuration);
    if (e.armorShred !== undefined) s.armorShred = Math.max(s.armorShred, e.armorShred);
    if (e.critChance !== undefined) s.critChance = Math.min(0.85, s.critChance + e.critChance);
    if (e.critMult !== undefined) s.critMult = Math.max(s.critMult, e.critMult);
    if (e.auraBuffRate !== undefined) s.auraBuffRate = Math.max(s.auraBuffRate, e.auraBuffRate);
    if (e.goldOnHit !== undefined) s.goldOnHit = Math.max(s.goldOnHit, e.goldOnHit);
    if (e.executeBelowPct !== undefined)
      s.executeBelowPct = Math.max(s.executeBelowPct, e.executeBelowPct);
    if (e.stunChance !== undefined) s.stunChance = Math.max(s.stunChance, e.stunChance);
    if (e.stunDuration !== undefined) s.stunDuration = Math.max(s.stunDuration, e.stunDuration);
  };

  for (let i = 0; i < tierA; i++) applyNode(def.pathA[i]);
  for (let i = 0; i < tierB; i++) applyNode(def.pathB[i]);

  s.damage = Math.round(s.damage);
  s.range = Number(s.range.toFixed(1));
  s.fireRate = Number(s.fireRate.toFixed(2));
  return s;
}

export function getTowerStatureTitle(type: TowerType, tierA: number, tierB: number): string {
  const def = TOWER_DEFINITIONS[type];
  if (tierA === 0 && tierB === 0) return `Base ${def.name}`;
  if (tierA >= tierB) {
    return def.pathA[tierA - 1].name;
  }
  return def.pathB[tierB - 1].name;
}

/**
 * Detailed 3D Stone Maze Path Waypoints (X, Z) from Dark Siege Gate (West-North)
 * weaving through 9 tactical labyrinth switchbacks, crossing the stone moat bridge,
 * and arriving at the Grand Citadel Gatehouse (East-South).
 */
export const MAZE_WAYPOINTS: Array<[number, number]> = [
  [-28, -16], // 0: Dark Breach Gate spawn
  [-19, -16], // 1: Outer approach
  [-19, -4],  // 2: First south plunge
  [-25, -4],  // 3: Western hairpin bend
  [-25, 11],  // 4: South-west bastion alley
  [-13, 11],  // 5: Long eastern trench
  [-13, -12], // 6: North central labyrinth climb
  [-3, -12],  // 7: Upper archway bend
  [-3, 13],   // 8: Central canyon run
  [7, 13],    // 9: Southern turn before moat
  [7, -11],   // 10: Northern moat parallel
  [16, -11],  // 11: Stone Bridge crossing over river!
  [16, 4],    // 12: Citadel outer approach
  [25, 4],    // 13: Citadel Drawbridge & Gatehouse!
];

/**
 * 26 Hand-Placed Elevated Bastion Plots nestled along every switchback and choke point
 * of the 3D medieval maze so players have rich tactical coverage and zero overlap with the road.
 */
export const BUILD_PLOTS: BuildPlotDef[] = [
  // West labyrinth flank
  { id: 0, x: -23.5, z: -11.5, elevation: 0.4 },
  { id: 1, x: -15.5, z: -15.5, elevation: 0.45 },
  { id: 2, x: -16.0, z: -8.0, elevation: 0.45 },
  { id: 3, x: -22.0, z: 3.5, elevation: 0.4 },
  { id: 4, x: -19.0, z: 7.2, elevation: 0.45 },
  { id: 5, x: -16.2, z: 2.0, elevation: 0.45 },
  { id: 6, x: -21.0, z: 15.0, elevation: 0.4 },

  // Central inner maze islands (high-value multi-lane coverage!)
  { id: 7, x: -8.0, z: -15.8, elevation: 0.5 },
  { id: 8, x: -8.0, z: -7.5, elevation: 0.55 },
  { id: 9, x: -8.0, z: -1.5, elevation: 0.55 },
  { id: 10, x: -8.0, z: 4.5, elevation: 0.55 },
  { id: 11, x: -8.0, z: 10.5, elevation: 0.5 },
  { id: 12, x: -13.0, z: 15.2, elevation: 0.4 },

  // East-central canyon islands
  { id: 13, x: 2.0, z: -15.5, elevation: 0.5 },
  { id: 14, x: 2.0, z: -7.0, elevation: 0.55 },
  { id: 15, x: 2.0, z: -1.0, elevation: 0.55 },
  { id: 16, x: 2.0, z: 5.0, elevation: 0.55 },
  { id: 17, x: 2.0, z: 9.8, elevation: 0.5 },
  { id: 18, x: 2.0, z: 16.8, elevation: 0.4 },

  // Riverbank & Bridgehead defenses
  { id: 19, x: 11.4, z: -15.2, elevation: 0.45 },
  { id: 20, x: 11.4, z: -6.5, elevation: 0.5 },
  { id: 21, x: 11.4, z: 0.5, elevation: 0.5 },
  { id: 22, x: 11.4, z: 7.5, elevation: 0.5 },
  { id: 23, x: 11.4, z: 14.0, elevation: 0.45 },

  // Citadel inner courtyard guard plots
  { id: 24, x: 20.4, z: -4.5, elevation: 0.5 },
  { id: 25, x: 20.4, z: 9.2, elevation: 0.5 },
];
