import * as THREE from 'three';

export type BannerStyle = 'gonfalon' | 'swallowtail' | 'standard' | 'heater';

export type FieldDivision =
  | 'solid'
  | 'per_pale'
  | 'per_fess'
  | 'quarterly'
  | 'chevron'
  | 'saltire'
  | 'cross';

export type HeraldicCharge =
  | 'crown'
  | 'lion'
  | 'eagle'
  | 'dragon'
  | 'crossed_swords'
  | 'tower'
  | 'stag'
  | 'fleur';

export interface HeraldryConfig {
  houseName: string;
  bannerStyle: BannerStyle;
  division: FieldDivision;
  charge: HeraldicCharge;
  primaryColor: string;
  secondaryColor: string;
  chargeColor: string;
}

export interface HeraldryPreset {
  id: string;
  label: string;
  config: HeraldryConfig;
}

export const HERALDRY_STORAGE_KEY = 'bastion_of_iron_heraldry_v1';

export const PRIMARY_TINCTURES: Array<{ name: string; hex: string }> = [
  { name: 'Gules Crimson', hex: '#7a1c1e' },
  { name: 'Royal Azure', hex: '#1c3763' },
  { name: 'Forest Vert', hex: '#1f4930' },
  { name: 'Sable Iron', hex: '#1d1c20' },
  { name: 'Imperial Purpure', hex: '#491e4a' },
  { name: 'Tenne Umber', hex: '#6e3d1a' },
];

export const SECONDARY_TINCTURES: Array<{ name: string; hex: string }> = [
  { name: 'Sable Charcoal', hex: '#1b1a1e' },
  { name: 'Or Gold', hex: '#b88934' },
  { name: 'Argent Parchment', hex: '#cfc7b6' },
  { name: 'Gules Crimson', hex: '#7a1c1e' },
  { name: 'Royal Azure', hex: '#1c3763' },
  { name: 'Forest Vert', hex: '#1f4930' },
];

export const CHARGE_METALS: Array<{ name: string; hex: string }> = [
  { name: 'Burnished Gold', hex: '#ebc56c' },
  { name: 'Forged Silver', hex: '#ece7dc' },
  { name: 'Wrought Ebony', hex: '#171514' },
  { name: 'Heraldic Crimson', hex: '#992224' },
];

export const BANNER_STYLES: Array<{ id: BannerStyle; label: string }> = [
  { id: 'gonfalon', label: 'Gonfalon' },
  { id: 'swallowtail', label: 'Swallowtail' },
  { id: 'standard', label: 'Standard' },
  { id: 'heater', label: 'Heater' },
];

export const FIELD_DIVISIONS: Array<{ id: FieldDivision; label: string }> = [
  { id: 'solid', label: 'Solid' },
  { id: 'per_pale', label: 'Per Pale' },
  { id: 'per_fess', label: 'Per Fess' },
  { id: 'quarterly', label: 'Quarterly' },
  { id: 'chevron', label: 'Chevron' },
  { id: 'saltire', label: 'Saltire' },
  { id: 'cross', label: 'Cross' },
];

export const HERALDIC_CHARGES: Array<{ id: HeraldicCharge; label: string }> = [
  { id: 'crown', label: 'Crown' },
  { id: 'lion', label: 'Lion' },
  { id: 'eagle', label: 'Eagle' },
  { id: 'dragon', label: 'Dragon' },
  { id: 'crossed_swords', label: 'Swords' },
  { id: 'tower', label: 'Keep' },
  { id: 'stag', label: 'Stag' },
  { id: 'fleur', label: 'Fleur' },
];

export const HERALDRY_PRESETS: HeraldryPreset[] = [
  {
    id: 'ironhold',
    label: 'Ironhold',
    config: {
      houseName: 'House Ironhold',
      bannerStyle: 'gonfalon',
      division: 'quarterly',
      charge: 'crown',
      primaryColor: '#7a1c1e',
      secondaryColor: '#1b1a1e',
      chargeColor: '#ebc56c',
    },
  },
  {
    id: 'golden_lion',
    label: 'Valemont',
    config: {
      houseName: 'House Valemont',
      bannerStyle: 'swallowtail',
      division: 'per_pale',
      charge: 'lion',
      primaryColor: '#1c3763',
      secondaryColor: '#7a1c1e',
      chargeColor: '#ebc56c',
    },
  },
  {
    id: 'blackeagle',
    label: 'Blackeagle',
    config: {
      houseName: 'Blackeagle Order',
      bannerStyle: 'standard',
      division: 'chevron',
      charge: 'eagle',
      primaryColor: '#1d1c20',
      secondaryColor: '#7a1c1e',
      chargeColor: '#ece7dc',
    },
  },
  {
    id: 'thornwood',
    label: 'Thornwood',
    config: {
      houseName: 'Thornwood Wardens',
      bannerStyle: 'heater',
      division: 'saltire',
      charge: 'stag',
      primaryColor: '#1f4930',
      secondaryColor: '#1b1a1e',
      chargeColor: '#ebc56c',
    },
  },
  {
    id: 'drakenfell',
    label: 'Drakenfell',
    config: {
      houseName: 'House Drakenfell',
      bannerStyle: 'swallowtail',
      division: 'cross',
      charge: 'dragon',
      primaryColor: '#491e4a',
      secondaryColor: '#1b1a1e',
      chargeColor: '#ebc56c',
    },
  },
  {
    id: 'silverwatch',
    label: 'Silverwatch',
    config: {
      houseName: 'Silverwatch Keep',
      bannerStyle: 'gonfalon',
      division: 'per_fess',
      charge: 'tower',
      primaryColor: '#1c3763',
      secondaryColor: '#cfc7b6',
      chargeColor: '#992224',
    },
  },
];

export const DEFAULT_HERALDRY: HeraldryConfig = HERALDRY_PRESETS[0].config;

export function loadSavedHeraldry(): HeraldryConfig {
  try {
    const raw = localStorage.getItem(HERALDRY_STORAGE_KEY);
    if (!raw) return DEFAULT_HERALDRY;
    const parsed = JSON.parse(raw) as Partial<HeraldryConfig>;
    return {
      houseName:
        typeof parsed.houseName === 'string' && parsed.houseName.trim().length > 0
          ? parsed.houseName.slice(0, 22)
          : DEFAULT_HERALDRY.houseName,
      bannerStyle: BANNER_STYLES.some((b) => b.id === parsed.bannerStyle)
        ? (parsed.bannerStyle as BannerStyle)
        : DEFAULT_HERALDRY.bannerStyle,
      division: FIELD_DIVISIONS.some((d) => d.id === parsed.division)
        ? (parsed.division as FieldDivision)
        : DEFAULT_HERALDRY.division,
      charge: HERALDIC_CHARGES.some((c) => c.id === parsed.charge)
        ? (parsed.charge as HeraldicCharge)
        : DEFAULT_HERALDRY.charge,
      primaryColor:
        typeof parsed.primaryColor === 'string'
          ? parsed.primaryColor
          : DEFAULT_HERALDRY.primaryColor,
      secondaryColor:
        typeof parsed.secondaryColor === 'string'
          ? parsed.secondaryColor
          : DEFAULT_HERALDRY.secondaryColor,
      chargeColor:
        typeof parsed.chargeColor === 'string'
          ? parsed.chargeColor
          : DEFAULT_HERALDRY.chargeColor,
    };
  } catch {
    return DEFAULT_HERALDRY;
  }
}

export function saveHeraldry(config: HeraldryConfig): void {
  try {
    localStorage.setItem(HERALDRY_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore restricted storage
  }
}

export function randomizeHeraldry(currentName?: string): HeraldryConfig {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const p = pick(PRIMARY_TINCTURES).hex;
  const secPool = SECONDARY_TINCTURES.filter((c) => c.hex !== p);
  const s = pick(secPool).hex;
  const chargePool = CHARGE_METALS.filter((c) => c.hex !== p);
  const c = pick(chargePool).hex;
  const houseNames = [
    'House Ironhold',
    'House Valemont',
    'Blackeagle Order',
    'Thornwood Wardens',
    'House Drakenfell',
    'Silverwatch Keep',
    'House Stormcrest',
    'Ashford Vanguard',
  ];
  return {
    houseName: currentName && currentName.trim() ? currentName : pick(houseNames),
    bannerStyle: pick(BANNER_STYLES).id,
    division: pick(FIELD_DIVISIONS).id,
    charge: pick(HERALDIC_CHARGES).id,
    primaryColor: p,
    secondaryColor: s,
    chargeColor: c,
  };
}

/**
 * Generates a woven 256x128 medieval cloth CanvasTexture for the 3D Grand Citadel flags & pennants
 * so the player's Coat of Arms flies live over the 3D battlefield!
 */
export function createHeraldryBannerTexture(config: HeraldryConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  // 1. Primary base field
  ctx.fillStyle = config.primaryColor;
  ctx.fillRect(0, 0, w, h);

  // 2. Heraldic division overlay
  ctx.fillStyle = config.secondaryColor;
  switch (config.division) {
    case 'per_pale':
      ctx.fillRect(w * 0.5, 0, w * 0.5, h);
      break;
    case 'per_fess':
      ctx.fillRect(0, h * 0.5, w, h * 0.5);
      break;
    case 'quarterly':
      ctx.fillRect(w * 0.5, 0, w * 0.5, h * 0.5);
      ctx.fillRect(0, h * 0.5, w * 0.5, h * 0.5);
      break;
    case 'chevron':
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(w * 0.38, h * 0.5);
      ctx.lineTo(0, 0);
      ctx.lineTo(w * 0.22, 0);
      ctx.lineTo(w * 0.6, h * 0.5);
      ctx.lineTo(w * 0.22, h);
      ctx.closePath();
      ctx.fill();
      break;
    case 'saltire':
      ctx.lineWidth = 24;
      ctx.strokeStyle = config.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, h);
      ctx.moveTo(w, 0);
      ctx.lineTo(0, h);
      ctx.stroke();
      break;
    case 'cross':
      ctx.fillRect(w * 0.34, 0, 26, h);
      ctx.fillRect(0, h * 0.5 - 13, w, 26);
      break;
    case 'solid':
    default:
      break;
  }

  // 3. Woven antique-gold border trim
  ctx.strokeStyle = '#d4a652';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  // 4. Bold heraldic charge centered near hoist (x = 92, y = 64) so it reads clearly on 3D flapping flags
  ctx.save();
  ctx.translate(96, 64);
  ctx.fillStyle = config.chargeColor;
  ctx.strokeStyle = 'rgba(18, 12, 8, 0.55)';
  ctx.lineWidth = 2.5;

  switch (config.charge) {
    case 'crown':
      ctx.beginPath();
      ctx.moveTo(-26, 16);
      ctx.lineTo(-30, -14);
      ctx.lineTo(-12, 0);
      ctx.lineTo(0, -22);
      ctx.lineTo(12, 0);
      ctx.lineTo(30, -14);
      ctx.lineTo(26, 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-26, 18, 52, 7);
      break;
    case 'tower':
      ctx.fillRect(-16, -12, 32, 36);
      ctx.fillRect(-22, -24, 10, 14);
      ctx.fillRect(-5, -24, 10, 14);
      ctx.fillRect(12, -24, 10, 14);
      ctx.fillRect(-20, -14, 40, 8);
      ctx.fillStyle = 'rgba(15, 11, 9, 0.72)';
      ctx.beginPath();
      ctx.arc(0, 12, 8, Math.PI, 0);
      ctx.lineTo(8, 24);
      ctx.lineTo(-8, 24);
      ctx.closePath();
      ctx.fill();
      break;
    case 'crossed_swords':
      ctx.strokeStyle = config.chargeColor;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-24, 24);
      ctx.lineTo(24, -24);
      ctx.moveTo(24, 24);
      ctx.lineTo(-24, -24);
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-24, 8);
      ctx.lineTo(-8, 24);
      ctx.moveTo(24, 8);
      ctx.lineTo(8, 24);
      ctx.stroke();
      break;
    case 'eagle':
      ctx.beginPath();
      ctx.moveTo(0, -24);
      ctx.lineTo(8, -10);
      ctx.lineTo(34, -18);
      ctx.lineTo(26, 4);
      ctx.lineTo(10, 4);
      ctx.lineTo(14, 24);
      ctx.lineTo(0, 16);
      ctx.lineTo(-14, 24);
      ctx.lineTo(-10, 4);
      ctx.lineTo(-26, 4);
      ctx.lineTo(-34, -18);
      ctx.lineTo(-8, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'dragon':
      ctx.beginPath();
      ctx.moveTo(-24, 18);
      ctx.quadraticCurveTo(-22, -20, 4, -22);
      ctx.lineTo(22, -16);
      ctx.lineTo(10, -4);
      ctx.lineTo(28, 6);
      ctx.lineTo(4, 12);
      ctx.lineTo(16, 24);
      ctx.lineTo(-10, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'stag':
      ctx.beginPath();
      ctx.moveTo(-10, 24);
      ctx.lineTo(-14, 0);
      ctx.lineTo(0, -10);
      ctx.lineTo(14, 0);
      ctx.lineTo(10, 24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = config.chargeColor;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(-22, -24);
      ctx.moveTo(-14, -16);
      ctx.lineTo(-14, -26);
      ctx.moveTo(6, -8);
      ctx.lineTo(22, -24);
      ctx.moveTo(14, -16);
      ctx.lineTo(14, -26);
      ctx.stroke();
      break;
    case 'fleur':
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.quadraticCurveTo(12, -8, 4, 8);
      ctx.lineTo(18, -8);
      ctx.quadraticCurveTo(26, 4, 8, 12);
      ctx.lineTo(12, 24);
      ctx.lineTo(-12, 24);
      ctx.lineTo(-8, 12);
      ctx.quadraticCurveTo(-26, 4, -18, -8);
      ctx.lineTo(-4, 8);
      ctx.quadraticCurveTo(-12, -8, 0, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'lion':
    default:
      ctx.beginPath();
      ctx.arc(0, -10, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-14, -2);
      ctx.lineTo(14, -2);
      ctx.lineTo(18, 22);
      ctx.lineTo(4, 14);
      ctx.lineTo(-4, 14);
      ctx.lineTo(-18, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }
  ctx.restore();

  // 5. Subtle medieval linen weave & weathered shadow fold lines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }
  const shade = ctx.createLinearGradient(0, 0, w, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.22)');
  shade.addColorStop(0.28, 'rgba(255,245,220,0.06)');
  shade.addColorStop(0.62, 'rgba(0,0,0,0.14)');
  shade.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
