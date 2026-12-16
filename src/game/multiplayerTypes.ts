import type { HeraldryConfig } from './heraldry';
import type { ArmyId, EnemyType, MapId, TechEra } from './types';

export type MultiplayerRoomStatus = 'lobby' | 'countdown' | 'active' | 'finished';

export interface MultiplayerTroopSendOption {
  id: string;
  name: string;
  shortName: string;
  enemyType: EnemyType;
  count: number;
  spacing: number;
  cost: number;
  ecoDelta: number;
  unlockRound: number;
  hpScale: number;
  speedScale: number;
  isAir?: boolean;
  isBoss?: boolean;
  tag: string;
  accentHex: string;
}

export const MULTIPLAYER_START_GOLD = 450;
export const MULTIPLAYER_START_LIVES = 150;
export const MULTIPLAYER_START_ECO = 250;
export const MULTIPLAYER_ECO_INTERVAL_SEC = 6;
export const MULTIPLAYER_ROUND_INTERVAL_SEC = 18;

/**
 * Bloons TD Battles-inspired troop sends:
 * - Early & mid grouped squads increase your passive Eco (+Eco every 6s)
 * - Late-game MOAB/Boss siege sends drain Eco (-Eco) for lethal finishing rushes
 */
export const MULTIPLAYER_TROOP_SENDS: MultiplayerTroopSendOption[] = [
  {
    id: 'send_peasants',
    name: 'Militia Mob',
    shortName: 'Militia',
    enemyType: 'peasant',
    count: 6,
    spacing: 0.3,
    cost: 40,
    ecoDelta: 12,
    unlockRound: 1,
    hpScale: 1.0,
    speedScale: 1.06,
    tag: '6x Swarm',
    accentHex: '#7ac76c',
  },
  {
    id: 'send_raiders',
    name: 'Raider Warband',
    shortName: 'Raiders',
    enemyType: 'raider',
    count: 5,
    spacing: 0.44,
    cost: 65,
    ecoDelta: 18,
    unlockRound: 1,
    hpScale: 1.05,
    speedScale: 1.02,
    tag: '5x Infantry',
    accentHex: '#94b86c',
  },
  {
    id: 'send_cavaliers',
    name: 'Warhorse Charge',
    shortName: 'Cavaliers',
    enemyType: 'cavalier',
    count: 4,
    spacing: 0.4,
    cost: 95,
    ecoDelta: 25,
    unlockRound: 2,
    hpScale: 1.05,
    speedScale: 1.06,
    tag: '4x Cavalry',
    accentHex: '#d4a359',
  },
  {
    id: 'send_berserkers',
    name: 'Frenzied Berserkers',
    shortName: 'Berserkers',
    enemyType: 'berserker',
    count: 4,
    spacing: 0.48,
    cost: 135,
    ecoDelta: 32,
    unlockRound: 3,
    hpScale: 1.1,
    speedScale: 1.04,
    tag: '4x Enrage',
    accentHex: '#e36449',
  },
  {
    id: 'send_harpies',
    name: 'Harpy Flock',
    shortName: 'Harpies',
    enemyType: 'harpy',
    count: 5,
    spacing: 0.38,
    cost: 155,
    ecoDelta: 36,
    unlockRound: 4,
    hpScale: 1.05,
    speedScale: 1.04,
    isAir: true,
    tag: '5x Flying',
    accentHex: '#6dc4f2',
  },
  {
    id: 'send_knights',
    name: 'Iron Vanguard',
    shortName: 'Knights',
    enemyType: 'knight',
    count: 4,
    spacing: 0.6,
    cost: 215,
    ecoDelta: 44,
    unlockRound: 5,
    hpScale: 1.12,
    speedScale: 1.0,
    tag: '4x Armored',
    accentHex: '#a5b5c7',
  },
  {
    id: 'send_wyverns',
    name: 'Wyvern Flight',
    shortName: 'Wyverns',
    enemyType: 'wyvern',
    count: 3,
    spacing: 0.72,
    cost: 285,
    ecoDelta: 40,
    unlockRound: 6,
    hpScale: 1.12,
    speedScale: 1.02,
    isAir: true,
    tag: '3x Heavy Air',
    accentHex: '#5ca7e6',
  },
  {
    id: 'send_witches',
    name: 'Coven Hexers',
    shortName: 'Witches',
    enemyType: 'witch',
    count: 3,
    spacing: 0.75,
    cost: 320,
    ecoDelta: 35,
    unlockRound: 7,
    hpScale: 1.15,
    speedScale: 1.04,
    tag: '3x Haste Aura',
    accentHex: '#b97aff',
  },
  {
    id: 'send_ram',
    name: 'Battering Ram',
    shortName: 'Siege Ram',
    enemyType: 'ram',
    count: 1,
    spacing: 1.0,
    cost: 440,
    ecoDelta: -15,
    unlockRound: 8,
    hpScale: 1.15,
    speedScale: 1.0,
    isBoss: true,
    tag: 'Siege Boss',
    accentHex: '#e09a43',
  },
  {
    id: 'send_golem',
    name: 'Obsidian Golem',
    shortName: 'Golem',
    enemyType: 'golem',
    count: 1,
    spacing: 1.0,
    cost: 580,
    ecoDelta: -25,
    unlockRound: 9,
    hpScale: 1.18,
    speedScale: 1.0,
    isBoss: true,
    tag: 'Armored Boss',
    accentHex: '#c97236',
  },
  {
    id: 'send_dreadship',
    name: 'Sky-Dreadnought',
    shortName: 'Dreadship',
    enemyType: 'dreadship',
    count: 1,
    spacing: 1.0,
    cost: 760,
    ecoDelta: -45,
    unlockRound: 11,
    hpScale: 1.18,
    speedScale: 1.0,
    isAir: true,
    isBoss: true,
    tag: 'Air Boss',
    accentHex: '#f08a3c',
  },
  {
    id: 'send_dragon',
    name: 'Elder Dread Dragon',
    shortName: 'Dragon',
    enemyType: 'dragon',
    count: 1,
    spacing: 1.0,
    cost: 1150,
    ecoDelta: -75,
    unlockRound: 13,
    hpScale: 1.22,
    speedScale: 1.02,
    isAir: true,
    isBoss: true,
    tag: 'Apex Boss',
    accentHex: '#ef5350',
  },
];

export const MULTIPLAYER_TROOP_SEND_MAP: Record<string, MultiplayerTroopSendOption> =
  MULTIPLAYER_TROOP_SENDS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<string, MultiplayerTroopSendOption>
  );

export interface MultiplayerPlayerSnapshot {
  id: string;
  seat: 'host' | 'guest';
  houseName: string;
  armyId: ArmyId;
  heraldry: HeraldryConfig;
  ready: boolean;
  connected: boolean;
  lives: number;
  maxLives: number;
  eco: number;
  gold: number;
  kills: number;
  towersBuilt: number;
  techEra: TechEra;
  troopsSent: number;
  rematchReady: boolean;
}

export interface MultiplayerRoomSnapshot {
  code: string;
  mapId: MapId;
  status: MultiplayerRoomStatus;
  countdownSec: number;
  round: number;
  nextEcoInMs: number;
  ecoIntervalMs: number;
  nextRoundInMs: number;
  elapsedSec: number;
  players: MultiplayerPlayerSnapshot[];
  winnerId: string | null;
  winReason: 'lives_depleted' | 'forfeit' | 'disconnect' | null;
}

export interface IncomingTroopEvent {
  sendId: string;
  fromPlayerId: string;
  fromHouseName: string;
  optionId: string;
  enemyType: EnemyType;
  label: string;
  count: number;
  spacing: number;
  hpScale: number;
  speedScale: number;
  isAir?: boolean;
  isBoss?: boolean;
}

export interface MultiplayerRoundSpawnEvent {
  round: number;
  title: string;
  groups: Array<{
    type: EnemyType;
    count: number;
    spacing: number;
    startDelay: number;
    hpScale: number;
    speedScale: number;
  }>;
}

export type ServerToClientMessage =
  | { type: 'connected'; playerId: string }
  | { type: 'room:state'; room: MultiplayerRoomSnapshot }
  | { type: 'room:left'; reason?: string }
  | { type: 'match:started'; room: MultiplayerRoomSnapshot }
  | {
      type: 'eco:tick';
      ecoEarned: number;
      nextEcoInMs: number;
      room: MultiplayerRoomSnapshot;
    }
  | {
      type: 'round:spawn';
      payload: MultiplayerRoundSpawnEvent;
      room: MultiplayerRoomSnapshot;
    }
  | {
      type: 'troop:incoming';
      payload: IncomingTroopEvent;
      room: MultiplayerRoomSnapshot;
    }
  | {
      type: 'troop:sent';
      sendId: string;
      optionId: string;
      newEco: number;
      room: MultiplayerRoomSnapshot;
    }
  | {
      type: 'match:ended';
      winnerId: string;
      winReason: 'lives_depleted' | 'forfeit' | 'disconnect';
      room: MultiplayerRoomSnapshot;
    }
  | { type: 'error'; message: string };

export type ClientToServerMessage =
  | {
      type: 'room:create';
      playerId: string;
      houseName: string;
      armyId: ArmyId;
      heraldry: HeraldryConfig;
      mapId: MapId;
    }
  | {
      type: 'room:join';
      playerId: string;
      code: string;
      houseName: string;
      armyId: ArmyId;
      heraldry: HeraldryConfig;
    }
  | {
      type: 'room:update_profile';
      houseName: string;
      armyId: ArmyId;
      heraldry: HeraldryConfig;
    }
  | {
      type: 'room:set_map';
      mapId: MapId;
    }
  | {
      type: 'room:ready';
      ready: boolean;
    }
  | {
      type: 'room:leave';
    }
  | {
      type: 'room:rematch';
    }
  | {
      type: 'match:send_troop';
      sendId: string;
      optionId: string;
    }
  | {
      type: 'match:leak';
      damage: number;
      enemyName: string;
    }
  | {
      type: 'match:stats';
      gold: number;
      kills: number;
      towersBuilt: number;
      techEra: TechEra;
    }
  | {
      type: 'match:forfeit';
    };
