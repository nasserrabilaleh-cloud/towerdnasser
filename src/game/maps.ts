import { MapId } from './types';

export interface MapBiomeTheme {
  horizonHex: number;
  fogDensity: number;
  fogNear: number;
  fogFar: number;
  skyStops: [string, string, string, string, string];
  cloudRgba: [string, string];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  exposure: number;
  // Terrain vertex palette
  grassColor: number;
  lushColor: number;
  dirtColor: number;
  rockColor: number;
  peakColor: number;
  // Masonry & roof accents
  stoneTint: number;
  darkStoneTint: number;
  roadTint: number;
  curbTint: number;
  slateRoofTint: number;
  // Moat river / frozen ice / volcanic magma
  waterColor: number;
  waterEmissive: number;
  waterEmissiveIntensity: number;
  waterRoughness: number;
  waterMetalness: number;
  waterWaveAmp: number;
  // Foliage & ambient particles
  pinePalette: 'forest' | 'frost' | 'charred';
  oakPalette: 'highland' | 'winter' | 'ember';
  shrubRgb: [number, number, number];
  rockTint: number;
  moteColor: number;
  moteDriftY: number; // positive = rising embers/motes, negative = falling snow!
  portalGlowColor: number;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  region: string;
  difficulty: 'Standard' | 'Challenging' | 'Brutal';
  description: string;
  accentHex: string;
  imageUrl: string;
  waypoints: Array<[number, number]>;
  portalPos: [number, number];
  archways: Array<[number, number, number]>;
  torches: Array<[number, number]>;
  gateCamPos: [number, number, number];
  gateCamTarget: [number, number, number];
  theme: MapBiomeTheme;
}

export const MAP_ORDER: MapId[] = ['highland_keep', 'frostpeak_pass', 'ashen_caldera'];
export const MAP_STORAGE_KEY = 'bastion_of_iron_map_v1';

export const MAP_DEFINITIONS: Record<MapId, MapDefinition> = {
  // =========================================================================
  // MAP 1: IRONHOLD VALLEY (Classic Highland Labyrinth)
  // =========================================================================
  highland_keep: {
    id: 'highland_keep',
    name: 'Ironhold Valley',
    region: 'Highland Marches',
    difficulty: 'Standard',
    description: 'Long serpentine stone labyrinth across lush meadows and a moat drawbridge.',
    accentHex: '#6ea354',
    imageUrl: '/src/assets/images/map_ironhold_valley_1797447594935.jpg',
    waypoints: [
      [-28, -16],
      [-19, -16],
      [-19, -4],
      [-25, -4],
      [-25, 11],
      [-13, 11],
      [-13, -12],
      [-3, -12],
      [-3, 13],
      [7, 13],
      [7, -11],
      [16, -11],
      [16, 4],
      [25, 4],
    ],
    portalPos: [-29.2, -16.0],
    archways: [
      [-19, -10.0, 0],
      [-13, 0.0, 0],
      [-3, 2.0, 0],
      [7, -1.5, 0],
      [16, -3.5, 0],
    ],
    torches: [
      [-21.2, -14.2],
      [-23.2, -2.2],
      [-15.2, 9.2],
      [-5.0, -10.2],
      [5.0, 11.0],
      [9.0, -9.2],
      [18.0, 2.0],
      [18.0, 6.0],
    ],
    gateCamPos: [-38, 22, 14],
    gateCamTarget: [-20, 1.5, -8],
    theme: {
      horizonHex: 0x6c7c8d,
      fogDensity: 0.002,
      fogNear: 84,
      fogFar: 205,
      skyStops: ['#182c48', '#38587c', '#6c859e', '#c8a986', '#6c7c8d'],
      cloudRgba: ['rgba(255, 240, 214, 0.28)', 'rgba(232, 214, 194, 0.14)'],
      hemiSky: 0x95b2d2,
      hemiGround: 0x353e2a,
      hemiIntensity: 0.86,
      sunColor: 0xffd496,
      sunIntensity: 2.55,
      sunPos: [32, 44, 26],
      rimColor: 0x7c98bc,
      rimIntensity: 0.68,
      exposure: 1.04,
      grassColor: 0x526e3c,
      lushColor: 0x3f5b31,
      dirtColor: 0x5c503e,
      rockColor: 0x636569,
      peakColor: 0x7c8085,
      stoneTint: 0xa29d93,
      darkStoneTint: 0x5c5b5a,
      roadTint: 0xb6aea0,
      curbTint: 0x78746c,
      slateRoofTint: 0x2e3b4f,
      waterColor: 0x1a4b63,
      waterEmissive: 0x000000,
      waterEmissiveIntensity: 0,
      waterRoughness: 0.12,
      waterMetalness: 0.72,
      waterWaveAmp: 1.0,
      pinePalette: 'forest',
      oakPalette: 'highland',
      shrubRgb: [0.24, 0.41, 0.18],
      rockTint: 0x76777a,
      moteColor: 0xffd796,
      moteDriftY: 0.014,
      portalGlowColor: 0xd92646,
    },
  },

  // =========================================================================
  // MAP 2: FROSTPEAK GORGE (Alpine Winter Pass & Glacial Basin)
  // =========================================================================
  frostpeak_pass: {
    id: 'frostpeak_pass',
    name: 'Frostpeak Gorge',
    region: 'Northern Glacier',
    difficulty: 'Challenging',
    description: 'Snowbound mountain switchbacks wrapping an alpine basin and frozen river moat.',
    accentHex: '#73b7d9',
    imageUrl: '/src/assets/images/map_frostpeak_gorge_1797447598532.jpg',
    waypoints: [
      [-28, 15],
      [16, 15],
      [16, 9],
      [-20, 9],
      [-20, -14],
      [-4, -14],
      [-4, -2],
      [6, -2],
      [6, -14],
      [16, -14],
      [16, 4],
      [25, 4],
    ],
    portalPos: [-29.2, 15.0],
    archways: [
      [-6.0, 15.0, Math.PI * 0.5],
      [-2.0, 9.0, Math.PI * 0.5],
      [-20.0, -3.0, 0],
      [-4.0, -8.0, 0],
      [16.0, -5.0, 0],
    ],
    torches: [
      [-23.5, 12.6],
      [13.8, 12.0],
      [-17.8, 6.8],
      [-17.8, -11.8],
      [-1.8, -4.2],
      [8.2, -11.8],
      [18.0, 2.0],
      [18.0, 6.0],
    ],
    gateCamPos: [-37, 22, 26],
    gateCamTarget: [-14, 1.5, 10],
    theme: {
      horizonHex: 0x7a8fa6,
      fogDensity: 0.0022,
      fogNear: 80,
      fogFar: 200,
      skyStops: ['#16263b', '#2e4a6a', '#64809e', '#b9ccd9', '#7a8fa6'],
      cloudRgba: ['rgba(235, 245, 255, 0.34)', 'rgba(190, 212, 232, 0.16)'],
      hemiSky: 0xb7d4f2,
      hemiGround: 0x455261,
      hemiIntensity: 0.96,
      sunColor: 0xe3efff,
      sunIntensity: 2.35,
      sunPos: [26, 42, -26],
      rimColor: 0x89b8e6,
      rimIntensity: 0.82,
      exposure: 1.02,
      grassColor: 0x9aa9b5,
      lushColor: 0xc2cfd9,
      dirtColor: 0x67707a,
      rockColor: 0x55606e,
      peakColor: 0xdce6ee,
      stoneTint: 0x9fa9b3,
      darkStoneTint: 0x4e5866,
      roadTint: 0x9da5ae,
      curbTint: 0x6e7885,
      slateRoofTint: 0x263954,
      waterColor: 0x4c8ca8,
      waterEmissive: 0x0e2a3a,
      waterEmissiveIntensity: 0.35,
      waterRoughness: 0.08,
      waterMetalness: 0.68,
      waterWaveAmp: 0.35,
      pinePalette: 'frost',
      oakPalette: 'winter',
      shrubRgb: [0.44, 0.54, 0.56],
      rockTint: 0x687280,
      moteColor: 0xeaf6ff,
      moteDriftY: -0.028, // drifting snowfall!
      portalGlowColor: 0x4db8ff,
    },
  },

  // =========================================================================
  // MAP 3: ASHEN CALDERA (Volcanic Magma Gauntlet — Fast & Intense)
  // =========================================================================
  ashen_caldera: {
    id: 'ashen_caldera',
    name: 'Ashen Caldera',
    region: 'Cinder Wastes',
    difficulty: 'Brutal',
    description: 'Compact obsidian causeway over a molten magma moat with fierce central crossfire.',
    accentHex: '#d96234',
    imageUrl: '/src/assets/images/map_ashen_caldera_1797447598678.jpg',
    waypoints: [
      [-28, 0],
      [-18, 0],
      [-18, -14],
      [16, -14],
      [16, -7],
      [-8, -7],
      [-8, 12],
      [16, 12],
      [16, 4],
      [25, 4],
    ],
    portalPos: [-29.2, 0.0],
    archways: [
      [-18.0, -7.0, 0],
      [-1.0, -14.0, Math.PI * 0.5],
      [4.0, -7.0, Math.PI * 0.5],
      [-8.0, 2.5, 0],
      [4.0, 12.0, Math.PI * 0.5],
    ],
    torches: [
      [-22.0, -2.4],
      [-22.0, 2.4],
      [-15.8, -11.8],
      [13.8, -11.8],
      [-5.8, -4.8],
      [-5.8, 9.8],
      [18.0, 2.0],
      [18.0, 6.0],
    ],
    gateCamPos: [-38, 21, 14],
    gateCamTarget: [-14, 1.5, 0],
    theme: {
      horizonHex: 0x4d3832,
      fogDensity: 0.0024,
      fogNear: 78,
      fogFar: 196,
      skyStops: ['#160f12', '#331d1c', '#5e3529', '#a65734', '#4d3832'],
      cloudRgba: ['rgba(235, 138, 86, 0.24)', 'rgba(110, 62, 48, 0.22)'],
      hemiSky: 0xc28064,
      hemiGround: 0x2a1c17,
      hemiIntensity: 0.82,
      sunColor: 0xffa86b,
      sunIntensity: 2.6,
      sunPos: [30, 36, 22],
      rimColor: 0xd96b3b,
      rimIntensity: 0.72,
      exposure: 1.0,
      grassColor: 0x3b3532,
      lushColor: 0x2c2624,
      dirtColor: 0x473831,
      rockColor: 0x2f2a29,
      peakColor: 0x523930,
      stoneTint: 0x6f6864,
      darkStoneTint: 0x383434,
      roadTint: 0x6e645e,
      curbTint: 0x4a423e,
      slateRoofTint: 0x2d2024,
      waterColor: 0xd94414,
      waterEmissive: 0xff4c0d,
      waterEmissiveIntensity: 1.45,
      waterRoughness: 0.36,
      waterMetalness: 0.15,
      waterWaveAmp: 1.25,
      pinePalette: 'charred',
      oakPalette: 'ember',
      shrubRgb: [0.24, 0.18, 0.14],
      rockTint: 0x3c3736,
      moteColor: 0xff8438,
      moteDriftY: 0.026, // rising volcanic ash & embers!
      portalGlowColor: 0xff5a1f,
    },
  },
};

export function loadSavedMapId(): MapId {
  try {
    const saved = localStorage.getItem(MAP_STORAGE_KEY);
    if (saved && MAP_ORDER.includes(saved as MapId)) {
      return saved as MapId;
    }
  } catch {
    // Ignore storage access issues
  }
  return 'highland_keep';
}

export function saveMapId(mapId: MapId): void {
  try {
    localStorage.setItem(MAP_STORAGE_KEY, mapId);
  } catch {
    // Ignore storage access issues
  }
}
