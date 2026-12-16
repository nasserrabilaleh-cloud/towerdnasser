import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocket, WebSocketServer } from 'ws';
import type { HeraldryConfig } from './src/game/heraldry.ts';
import {
  MULTIPLAYER_ECO_INTERVAL_SEC,
  MULTIPLAYER_ROUND_INTERVAL_SEC,
  MULTIPLAYER_START_ECO,
  MULTIPLAYER_START_GOLD,
  MULTIPLAYER_START_LIVES,
  MULTIPLAYER_TROOP_SEND_MAP,
  type ClientToServerMessage,
  type IncomingTroopEvent,
  type MultiplayerPlayerSnapshot,
  type MultiplayerRoomSnapshot,
  type MultiplayerRoomStatus,
  type MultiplayerRoundSpawnEvent,
  type ServerToClientMessage,
} from './src/game/multiplayerTypes.ts';
import type { ArmyId, MapId, TechEra } from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALLOWED_MAPS = new Set<MapId>(['highland_keep', 'frostpeak_pass', 'ashen_caldera']);
const ALLOWED_ARMIES = new Set<ArmyId>(['iron_crown', 'aether_order', 'crimson_horde']);

interface ServerPlayer {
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
  lastSendAt: number;
  disconnectedAt: number | null;
  ws: WebSocket | null;
}

interface BattleRoom {
  code: string;
  mapId: MapId;
  status: MultiplayerRoomStatus;
  countdownEndsAt: number | null;
  lastCountdownBroadcast: number;
  startedAt: number | null;
  endedAt: number | null;
  round: number;
  nextEcoAt: number;
  nextRoundAt: number;
  players: ServerPlayer[];
  processedSendIds: Set<string>;
  winnerId: string | null;
  winReason: 'lives_depleted' | 'forfeit' | 'disconnect' | null;
  lastActivityAt: number;
}

interface SocketSession {
  playerId: string | null;
  roomCode: string | null;
}

const rooms = new Map<string, BattleRoom>();
const socketSessions = new Map<WebSocket, SocketSession>();

function sanitizeHouseName(raw: unknown): string {
  if (typeof raw !== 'string') return 'House Ironhold';
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 26);
  return cleaned || 'House Ironhold';
}

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `B${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

function sendJson(ws: WebSocket | null, payload: ServerToClientMessage): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore transient closed-socket write errors
  }
}

function serializePlayer(p: ServerPlayer): MultiplayerPlayerSnapshot {
  return {
    id: p.id,
    seat: p.seat,
    houseName: p.houseName,
    armyId: p.armyId,
    heraldry: p.heraldry,
    ready: p.ready,
    connected: p.connected,
    lives: p.lives,
    maxLives: p.maxLives,
    eco: p.eco,
    gold: p.gold,
    kills: p.kills,
    towersBuilt: p.towersBuilt,
    techEra: p.techEra,
    troopsSent: p.troopsSent,
    rematchReady: p.rematchReady,
  };
}

function serializeRoom(room: BattleRoom, now = Date.now()): MultiplayerRoomSnapshot {
  const countdownSec =
    room.status === 'countdown' && room.countdownEndsAt
      ? Math.max(0, Math.ceil((room.countdownEndsAt - now) / 1000))
      : 0;

  const elapsedSec =
    room.startedAt === null
      ? 0
      : Math.max(0, Math.floor(((room.endedAt ?? now) - room.startedAt) / 1000));

  return {
    code: room.code,
    mapId: room.mapId,
    status: room.status,
    countdownSec,
    round: room.round,
    nextEcoInMs: room.status === 'active' ? Math.max(0, room.nextEcoAt - now) : 0,
    ecoIntervalMs: MULTIPLAYER_ECO_INTERVAL_SEC * 1000,
    nextRoundInMs: room.status === 'active' ? Math.max(0, room.nextRoundAt - now) : 0,
    elapsedSec,
    players: room.players.map(serializePlayer),
    winnerId: room.winnerId,
    winReason: room.winReason,
  };
}

function broadcastRoomState(room: BattleRoom): void {
  const snapshot = serializeRoom(room);
  for (const player of room.players) {
    sendJson(player.ws, { type: 'room:state', room: snapshot });
  }
}

/**
 * Generates synchronized natural Bloons-Battles-style rounds sent to BOTH players equally.
 */
function buildNaturalMultiplayerRound(round: number): MultiplayerRoundSpawnEvent {
  const scale = 1 + Math.max(0, round - 1) * 0.14 + Math.max(0, round - 10) * 0.12;
  const speedScale = Math.min(1.38, 1 + Math.max(0, round - 4) * 0.025);

  if (round === 1) {
    return {
      round,
      title: 'Opening Skirmish',
      groups: [{ type: 'peasant', count: 8, spacing: 0.72, startDelay: 0.4, hpScale: 0.92, speedScale: 1 }],
    };
  }
  if (round === 2) {
    return {
      round,
      title: 'Raider Vanguard',
      groups: [
        { type: 'peasant', count: 6, spacing: 0.55, startDelay: 0.3, hpScale: 1.0, speedScale: 1 },
        { type: 'raider', count: 5, spacing: 0.85, startDelay: 3.4, hpScale: 1.0, speedScale: 1 },
      ],
    };
  }
  if (round === 3) {
    return {
      round,
      title: 'Cavalry Charge',
      groups: [
        { type: 'raider', count: 6, spacing: 0.72, startDelay: 0.3, hpScale: 1.05, speedScale: 1 },
        { type: 'cavalier', count: 5, spacing: 0.6, startDelay: 4.4, hpScale: 1.0, speedScale: 1.04 },
      ],
    };
  }
  if (round === 4) {
    return {
      round,
      title: 'Bloodaxe Assault',
      groups: [
        { type: 'berserker', count: 5, spacing: 0.78, startDelay: 0.3, hpScale: 1.08, speedScale: 1.02 },
        { type: 'harpy', count: 5, spacing: 0.65, startDelay: 3.8, hpScale: 1.0, speedScale: 1.0 },
      ],
    };
  }
  if (round === 5) {
    return {
      round,
      title: 'BOSS · Ironbreaker Siege',
      groups: [
        { type: 'ram', count: 1, spacing: 1.0, startDelay: 0.4, hpScale: 1.0, speedScale: 1.0 },
        { type: 'knight', count: 5, spacing: 0.85, startDelay: 2.0, hpScale: 1.12, speedScale: 1.0 },
        { type: 'harpy', count: 7, spacing: 0.52, startDelay: 4.0, hpScale: 1.08, speedScale: 1.04 },
      ],
    };
  }
  if (round === 6) {
    return {
      round,
      title: 'Wyvern Raid',
      groups: [
        { type: 'berserker', count: 6, spacing: 0.62, startDelay: 0.3, hpScale: 1.18, speedScale: 1.04 },
        { type: 'wyvern', count: 4, spacing: 0.95, startDelay: 3.0, hpScale: 1.1, speedScale: 1.02 },
      ],
    };
  }
  if (round === 7) {
    return {
      round,
      title: 'Coven & Plate',
      groups: [
        { type: 'knight', count: 6, spacing: 0.85, startDelay: 0.4, hpScale: 1.18, speedScale: 1.0 },
        { type: 'witch', count: 4, spacing: 0.85, startDelay: 2.4, hpScale: 1.15, speedScale: 1.04 },
      ],
    };
  }
  if (round === 8) {
    return {
      round,
      title: 'Siege Column',
      groups: [
        { type: 'ram', count: 1, spacing: 1.0, startDelay: 0.4, hpScale: 1.15, speedScale: 1.0 },
        { type: 'knight', count: 7, spacing: 0.65, startDelay: 2.2, hpScale: 1.25, speedScale: 1.05 },
        { type: 'harpy', count: 8, spacing: 0.45, startDelay: 5.0, hpScale: 1.15, speedScale: 1.06 },
      ],
    };
  }
  if (round === 9) {
    return {
      round,
      title: 'Storm of Talons',
      groups: [
        { type: 'cavalier', count: 8, spacing: 0.55, startDelay: 0.3, hpScale: 1.24, speedScale: 1.06 },
        { type: 'wyvern', count: 6, spacing: 0.78, startDelay: 2.6, hpScale: 1.25, speedScale: 1.06 },
      ],
    };
  }
  if (round === 10) {
    return {
      round,
      title: 'BOSS · Obsidian Colossus',
      groups: [
        { type: 'golem', count: 2, spacing: 3.6, startDelay: 0.4, hpScale: 1.08, speedScale: 1.0 },
        { type: 'witch', count: 5, spacing: 0.8, startDelay: 2.0, hpScale: 1.22, speedScale: 1.05 },
        { type: 'berserker', count: 8, spacing: 0.5, startDelay: 3.8, hpScale: 1.32, speedScale: 1.08 },
      ],
    };
  }

  if (round === 15) {
    return {
      round,
      title: 'BOSS · Sovereign Sky-Armada',
      groups: [
        { type: 'dreadship', count: 2, spacing: 3.6, startDelay: 0.4, hpScale: scale * 0.78, speedScale },
        { type: 'dragon', count: 1, spacing: 1.0, startDelay: 3.0, hpScale: scale * 0.62, speedScale },
        { type: 'wyvern', count: 8, spacing: 0.52, startDelay: 4.5, hpScale: scale * 0.84, speedScale },
      ],
    };
  }

  if (round === 20) {
    return {
      round,
      title: 'FINAL BOSS · Elder Wyrms',
      groups: [
        { type: 'dragon', count: 3, spacing: 3.4, startDelay: 0.4, hpScale: scale * 0.72, speedScale },
        { type: 'dreadship', count: 2, spacing: 3.2, startDelay: 2.4, hpScale: scale * 0.82, speedScale },
        { type: 'golem', count: 3, spacing: 2.4, startDelay: 4.2, hpScale: scale * 0.85, speedScale },
      ],
    };
  }

  // Round 11+ Endless Escalation
  const bossCount = Math.min(4, 1 + Math.floor((round - 11) / 3));
  const groups: MultiplayerRoundSpawnEvent['groups'] = [
    {
      type: round % 2 === 0 ? 'dreadship' : 'golem',
      count: bossCount,
      spacing: 2.6,
      startDelay: 0.4,
      hpScale: scale * 0.72,
      speedScale,
    },
    {
      type: round % 3 === 0 ? 'wyvern' : 'harpy',
      count: Math.min(14, 6 + Math.floor(round * 0.5)),
      spacing: 0.45,
      startDelay: 2.4,
      hpScale: scale * 0.82,
      speedScale,
    },
    {
      type: 'knight',
      count: Math.min(12, 5 + Math.floor(round * 0.4)),
      spacing: 0.55,
      startDelay: 4.8,
      hpScale: scale * 0.85,
      speedScale,
    },
  ];
  if (round >= 13) {
    groups.push({
      type: 'dragon',
      count: Math.min(3, 1 + Math.floor((round - 13) / 4)),
      spacing: 3.4,
      startDelay: 6.2,
      hpScale: scale * 0.65,
      speedScale: Math.min(1.22, speedScale),
    });
  }

  return {
    round,
    title: round >= 13 ? `Sudden Death · Round ${round}` : `Escalation · Round ${round}`,
    groups,
  };
}

function resetPlayersForMatch(room: BattleRoom): void {
  room.round = 0;
  room.winnerId = null;
  room.winReason = null;
  room.startedAt = null;
  room.endedAt = null;
  room.processedSendIds.clear();
  for (const player of room.players) {
    player.lives = MULTIPLAYER_START_LIVES;
    player.maxLives = MULTIPLAYER_START_LIVES;
    player.eco = MULTIPLAYER_START_ECO;
    player.gold = MULTIPLAYER_START_GOLD;
    player.kills = 0;
    player.towersBuilt = 0;
    player.techEra = 1;
    player.troopsSent = 0;
    player.rematchReady = false;
    player.lastSendAt = 0;
  }
}

function startCountdown(room: BattleRoom): void {
  resetPlayersForMatch(room);
  room.status = 'countdown';
  room.countdownEndsAt = Date.now() + 3200;
  room.lastCountdownBroadcast = 3;
  room.lastActivityAt = Date.now();
  broadcastRoomState(room);
}

function startActiveMatch(room: BattleRoom, now: number): void {
  room.status = 'active';
  room.countdownEndsAt = null;
  room.startedAt = now;
  room.endedAt = null;
  room.round = 1;
  room.nextEcoAt = now + MULTIPLAYER_ECO_INTERVAL_SEC * 1000;
  room.nextRoundAt = now + MULTIPLAYER_ROUND_INTERVAL_SEC * 1000;
  room.lastActivityAt = now;

  const snapshot = serializeRoom(room, now);
  for (const player of room.players) {
    sendJson(player.ws, { type: 'match:started', room: snapshot });
  }

  // Launch synchronized Round 1 right away!
  const roundPayload = buildNaturalMultiplayerRound(1);
  for (const player of room.players) {
    sendJson(player.ws, {
      type: 'round:spawn',
      payload: roundPayload,
      room: snapshot,
    });
  }
}

function finishMatch(
  room: BattleRoom,
  winnerId: string,
  winReason: 'lives_depleted' | 'forfeit' | 'disconnect'
): void {
  if (room.status === 'finished') return;
  const now = Date.now();
  room.status = 'finished';
  room.endedAt = now;
  room.winnerId = winnerId;
  room.winReason = winReason;
  room.lastActivityAt = now;
  for (const p of room.players) {
    p.ready = false;
    p.rematchReady = false;
  }
  const snapshot = serializeRoom(room, now);
  for (const player of room.players) {
    sendJson(player.ws, {
      type: 'match:ended',
      winnerId,
      winReason,
      room: snapshot,
    });
  }
}

function removePlayerFromRoom(room: BattleRoom, playerId: string, reason?: string): void {
  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return;

  const leaving = room.players[idx];
  if (leaving.ws) {
    const sess = socketSessions.get(leaving.ws);
    if (sess && sess.roomCode === room.code) {
      sess.roomCode = null;
    }
    sendJson(leaving.ws, { type: 'room:left', reason });
  }

  if (room.status === 'active') {
    const opponent = room.players.find((p) => p.id !== playerId);
    if (opponent) {
      finishMatch(room, opponent.id, 'forfeit');
    }
  }

  room.players.splice(idx, 1);

  if (room.players.length === 0) {
    rooms.delete(room.code);
    return;
  }

  // Promote remaining player to host if host left
  if (room.players[0].seat !== 'host') {
    room.players[0].seat = 'host';
  }
  if (room.status === 'countdown') {
    room.status = 'lobby';
    room.countdownEndsAt = null;
  }
  room.players[0].ready = false;
  room.players[0].rematchReady = false;
  room.lastActivityAt = Date.now();
  broadcastRoomState(room);
}

// Authoritative server tick (250ms resolution)
setInterval(() => {
  const now = Date.now();

  for (const [code, room] of rooms.entries()) {
    // Cleanup abandoned rooms (> 20 minutes inactive or empty)
    if (
      room.players.length === 0 ||
      (room.players.every((p) => !p.connected) && now - room.lastActivityAt > 120_000) ||
      now - room.lastActivityAt > 20 * 60_000
    ) {
      rooms.delete(code);
      continue;
    }

    if (room.status === 'countdown' && room.countdownEndsAt !== null) {
      if (room.players.length < 2 || room.players.some((p) => !p.connected)) {
        room.status = 'lobby';
        room.countdownEndsAt = null;
        for (const p of room.players) p.ready = false;
        broadcastRoomState(room);
        continue;
      }
      const secLeft = Math.max(0, Math.ceil((room.countdownEndsAt - now) / 1000));
      if (now >= room.countdownEndsAt) {
        startActiveMatch(room, now);
      } else if (secLeft !== room.lastCountdownBroadcast) {
        room.lastCountdownBroadcast = secLeft;
        broadcastRoomState(room);
      }
      continue;
    }

    if (room.status === 'active') {
      // Check disconnect grace timeout (20s)
      for (const player of room.players) {
        if (!player.connected && player.disconnectedAt && now - player.disconnectedAt > 20_000) {
          const opponent = room.players.find((p) => p.id !== player.id && p.connected);
          if (opponent) {
            finishMatch(room, opponent.id, 'disconnect');
          }
          break;
        }
      }
      if (room.status !== 'active') continue;

      // Authoritative Eco Cycle (every 6 seconds)
      if (now >= room.nextEcoAt) {
        room.nextEcoAt = now + MULTIPLAYER_ECO_INTERVAL_SEC * 1000;
        room.lastActivityAt = now;
        const snapshot = serializeRoom(room, now);
        for (const player of room.players) {
          sendJson(player.ws, {
            type: 'eco:tick',
            ecoEarned: player.eco,
            nextEcoInMs: Math.max(0, room.nextEcoAt - now),
            room: snapshot,
          });
        }
      }

      // Synchronized Natural Round Spawner (every 18 seconds)
      if (now >= room.nextRoundAt) {
        room.round += 1;
        room.nextRoundAt = now + MULTIPLAYER_ROUND_INTERVAL_SEC * 1000;
        room.lastActivityAt = now;
        const roundPayload = buildNaturalMultiplayerRound(room.round);
        const snapshot = serializeRoom(room, now);
        for (const player of room.players) {
          sendJson(player.ws, {
            type: 'round:spawn',
            payload: roundPayload,
            room: snapshot,
          });
        }
      }
    }
  }
}, 250);

function handleClientMessage(ws: WebSocket, raw: string): void {
  let msg: ClientToServerMessage;
  try {
    msg = JSON.parse(raw) as ClientToServerMessage;
  } catch {
    sendJson(ws, { type: 'error', message: 'Invalid message payload.' });
    return;
  }

  const session = socketSessions.get(ws);
  if (!session) return;

  if (msg.type === 'room:create') {
    const playerId = typeof msg.playerId === 'string' && msg.playerId.trim() ? msg.playerId.trim().slice(0, 48) : `p_${Date.now()}`;
    if (session.roomCode) {
      const prev = rooms.get(session.roomCode);
      if (prev) removePlayerFromRoom(prev, playerId);
    }

    const code = generateRoomCode();
    const mapId: MapId = ALLOWED_MAPS.has(msg.mapId) ? msg.mapId : 'highland_keep';
    const armyId: ArmyId = ALLOWED_ARMIES.has(msg.armyId) ? msg.armyId : 'iron_crown';

    const host: ServerPlayer = {
      id: playerId,
      seat: 'host',
      houseName: sanitizeHouseName(msg.houseName),
      armyId,
      heraldry: msg.heraldry,
      ready: false,
      connected: true,
      lives: MULTIPLAYER_START_LIVES,
      maxLives: MULTIPLAYER_START_LIVES,
      eco: MULTIPLAYER_START_ECO,
      gold: MULTIPLAYER_START_GOLD,
      kills: 0,
      towersBuilt: 0,
      techEra: 1,
      troopsSent: 0,
      rematchReady: false,
      lastSendAt: 0,
      disconnectedAt: null,
      ws,
    };

    const room: BattleRoom = {
      code,
      mapId,
      status: 'lobby',
      countdownEndsAt: null,
      lastCountdownBroadcast: 0,
      startedAt: null,
      endedAt: null,
      round: 0,
      nextEcoAt: 0,
      nextRoundAt: 0,
      players: [host],
      processedSendIds: new Set(),
      winnerId: null,
      winReason: null,
      lastActivityAt: Date.now(),
    };

    rooms.set(code, room);
    session.playerId = playerId;
    session.roomCode = code;
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'room:join') {
    const playerId = typeof msg.playerId === 'string' && msg.playerId.trim() ? msg.playerId.trim().slice(0, 48) : `p_${Date.now()}`;
    const code = sanitizeRoomCode(msg.code);
    if (code.length < 4) {
      sendJson(ws, { type: 'error', message: 'Enter a valid 6-character room code.' });
      return;
    }

    const room = rooms.get(code);
    if (!room) {
      sendJson(ws, { type: 'error', message: `Battle room "${code}" was not found.` });
      return;
    }

    // Reattach if already in this room (reconnection)
    const existing = room.players.find((p) => p.id === playerId);
    if (existing) {
      existing.ws = ws;
      existing.connected = true;
      existing.disconnectedAt = null;
      existing.houseName = sanitizeHouseName(msg.houseName);
      if (room.status === 'lobby') {
        existing.armyId = ALLOWED_ARMIES.has(msg.armyId) ? msg.armyId : existing.armyId;
        existing.heraldry = msg.heraldry;
      }
      session.playerId = playerId;
      session.roomCode = code;
      room.lastActivityAt = Date.now();
      broadcastRoomState(room);
      return;
    }

    if (room.players.length >= 2) {
      sendJson(ws, { type: 'error', message: `Room ${code} is already full (2/2 commanders).` });
      return;
    }

    if (room.status !== 'lobby') {
      sendJson(ws, { type: 'error', message: `Battle in room ${code} is already underway.` });
      return;
    }

    // Leave any previous room first
    if (session.roomCode && session.roomCode !== code) {
      const prev = rooms.get(session.roomCode);
      if (prev) removePlayerFromRoom(prev, playerId);
    }

    const armyId: ArmyId = ALLOWED_ARMIES.has(msg.armyId) ? msg.armyId : 'iron_crown';
    const guest: ServerPlayer = {
      id: playerId,
      seat: 'guest',
      houseName: sanitizeHouseName(msg.houseName),
      armyId,
      heraldry: msg.heraldry,
      ready: false,
      connected: true,
      lives: MULTIPLAYER_START_LIVES,
      maxLives: MULTIPLAYER_START_LIVES,
      eco: MULTIPLAYER_START_ECO,
      gold: MULTIPLAYER_START_GOLD,
      kills: 0,
      towersBuilt: 0,
      techEra: 1,
      troopsSent: 0,
      rematchReady: false,
      lastSendAt: 0,
      disconnectedAt: null,
      ws,
    };

    room.players.push(guest);
    room.lastActivityAt = Date.now();
    session.playerId = playerId;
    session.roomCode = code;
    broadcastRoomState(room);
    return;
  }

  // All subsequent commands require an active room session
  if (!session.roomCode || !session.playerId) return;
  const room = rooms.get(session.roomCode);
  if (!room) {
    session.roomCode = null;
    sendJson(ws, { type: 'room:left', reason: 'Room closed.' });
    return;
  }

  const player = room.players.find((p) => p.id === session.playerId);
  if (!player) return;

  room.lastActivityAt = Date.now();

  if (msg.type === 'room:leave') {
    removePlayerFromRoom(room, player.id, 'Left battle room.');
    return;
  }

  if (msg.type === 'room:update_profile') {
    if (room.status !== 'lobby') return;
    player.houseName = sanitizeHouseName(msg.houseName);
    if (ALLOWED_ARMIES.has(msg.armyId)) {
      player.armyId = msg.armyId;
    }
    player.heraldry = msg.heraldry;
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'room:set_map') {
    if (room.status !== 'lobby' || player.seat !== 'host') return;
    if (!ALLOWED_MAPS.has(msg.mapId)) return;
    room.mapId = msg.mapId;
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'room:ready') {
    if (room.status !== 'lobby' && room.status !== 'countdown') return;
    player.ready = Boolean(msg.ready);
    if (!player.ready && room.status === 'countdown') {
      room.status = 'lobby';
      room.countdownEndsAt = null;
      broadcastRoomState(room);
      return;
    }
    if (
      room.status === 'lobby' &&
      room.players.length === 2 &&
      room.players.every((p) => p.connected && p.ready)
    ) {
      startCountdown(room);
    } else {
      broadcastRoomState(room);
    }
    return;
  }

  if (msg.type === 'room:rematch') {
    if (room.status !== 'finished') return;
    player.rematchReady = true;
    if (
      room.players.length === 2 &&
      room.players.every((p) => p.connected && p.rematchReady)
    ) {
      startCountdown(room);
    } else {
      broadcastRoomState(room);
    }
    return;
  }

  if (msg.type === 'match:send_troop') {
    if (room.status !== 'active') return;
    if (!msg.sendId || room.processedSendIds.has(msg.sendId)) return;

    const option = MULTIPLAYER_TROOP_SEND_MAP[msg.optionId];
    if (!option) return;
    if (room.round < option.unlockRound) {
      sendJson(ws, {
        type: 'error',
        message: `${option.name} unlocks at Round ${option.unlockRound}.`,
      });
      return;
    }

    const now = Date.now();
    if (now - player.lastSendAt < 240) return;

    player.lastSendAt = now;
    room.processedSendIds.add(msg.sendId);
    if (room.processedSendIds.size > 1200) {
      const oldest = room.processedSendIds.values().next().value;
      if (oldest) room.processedSendIds.delete(oldest);
    }

    player.eco = Math.max(150, player.eco + option.ecoDelta);
    player.troopsSent += option.count;

    const opponent = room.players.find((p) => p.id !== player.id);
    const snapshot = serializeRoom(room, now);

    // Late-game round scaling keeps sent troops dangerous all match long
    const roundHpScale = option.hpScale * (1 + Math.max(0, room.round - option.unlockRound) * 0.08);
    const roundSpeedScale = option.speedScale * Math.min(1.22, 1 + Math.max(0, room.round - 5) * 0.015);

    sendJson(player.ws, {
      type: 'troop:sent',
      sendId: msg.sendId,
      optionId: option.id,
      newEco: player.eco,
      room: snapshot,
    });

    if (opponent) {
      const incoming: IncomingTroopEvent = {
        sendId: msg.sendId,
        fromPlayerId: player.id,
        fromHouseName: player.houseName,
        optionId: option.id,
        enemyType: option.enemyType,
        label: option.name,
        count: option.count,
        spacing: option.spacing,
        hpScale: roundHpScale,
        speedScale: roundSpeedScale,
        isAir: option.isAir,
        isBoss: option.isBoss,
      };
      sendJson(opponent.ws, {
        type: 'troop:incoming',
        payload: incoming,
        room: snapshot,
      });
    }
    return;
  }

  if (msg.type === 'match:leak') {
    if (room.status !== 'active') return;
    const damage = Math.max(1, Math.min(50, Math.round(Number(msg.damage) || 1)));
    player.lives = Math.max(0, player.lives - damage);
    if (player.lives <= 0) {
      const opponent = room.players.find((p) => p.id !== player.id);
      if (opponent) {
        finishMatch(room, opponent.id, 'lives_depleted');
      } else {
        broadcastRoomState(room);
      }
    } else {
      broadcastRoomState(room);
    }
    return;
  }

  if (msg.type === 'match:stats') {
    if (room.status !== 'active') return;
    player.gold = Math.max(0, Math.round(Number(msg.gold) || 0));
    player.kills = Math.max(0, Math.round(Number(msg.kills) || 0));
    player.towersBuilt = Math.max(0, Math.round(Number(msg.towersBuilt) || 0));
    if (msg.techEra === 1 || msg.techEra === 2 || msg.techEra === 3 || msg.techEra === 4) {
      player.techEra = msg.techEra;
    }
    broadcastRoomState(room);
    return;
  }

  if (msg.type === 'match:forfeit') {
    if (room.status !== 'active') return;
    const opponent = room.players.find((p) => p.id !== player.id);
    if (opponent) {
      finishMatch(room, opponent.id, 'forfeit');
    }
  }
}

async function bootstrap(): Promise<void> {
  const app = express();
  const server = http.createServer(app);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, activeRooms: rooms.size });
  });

  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    socketSessions.set(ws, { playerId: null, roomCode: null });

    ws.on('message', (data) => {
      handleClientMessage(ws, data.toString());
    });

    ws.on('close', () => {
      const session = socketSessions.get(ws);
      socketSessions.delete(ws);
      if (!session?.roomCode || !session.playerId) return;
      const room = rooms.get(session.roomCode);
      if (!room) return;
      const player = room.players.find((p) => p.id === session.playerId);
      if (!player || player.ws !== ws) return;

      player.ws = null;
      player.connected = false;
      player.disconnectedAt = Date.now();
      if (room.status === 'countdown') {
        room.status = 'lobby';
        room.countdownEndsAt = null;
        for (const p of room.players) p.ready = false;
      }
      broadcastRoomState(room);
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Bastion of Iron server listening on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start Bastion of Iron server:', err);
  process.exit(1);
});
