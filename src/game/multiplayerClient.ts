import type { HeraldryConfig } from './heraldry';
import type {
  ClientToServerMessage,
  IncomingTroopEvent,
  MultiplayerRoomSnapshot,
  MultiplayerRoundSpawnEvent,
  ServerToClientMessage,
} from './multiplayerTypes';
import type { ArmyId, MapId, TechEra } from './types';

const PLAYER_ID_KEY = 'bastion_of_iron_mp_player_id_v1';

export function getOrCreateSessionPlayerId(): string {
  try {
    const existing = sessionStorage.getItem(PLAYER_ID_KEY);
    if (existing) return existing;
    const generated = `cmd_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    sessionStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `cmd_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export interface MultiplayerClientHandlers {
  onConnectionChange?: (connected: boolean) => void;
  onRoomState?: (room: MultiplayerRoomSnapshot | null) => void;
  onMatchStarted?: (room: MultiplayerRoomSnapshot) => void;
  onEcoTick?: (ecoEarned: number, nextEcoInMs: number, room: MultiplayerRoomSnapshot) => void;
  onRoundSpawn?: (payload: MultiplayerRoundSpawnEvent, room: MultiplayerRoomSnapshot) => void;
  onTroopIncoming?: (payload: IncomingTroopEvent, room: MultiplayerRoomSnapshot) => void;
  onTroopSent?: (sendId: string, optionId: string, newEco: number, room: MultiplayerRoomSnapshot) => void;
  onMatchEnded?: (
    winnerId: string,
    winReason: 'lives_depleted' | 'forfeit' | 'disconnect',
    room: MultiplayerRoomSnapshot
  ) => void;
  onError?: (message: string) => void;
}

export class MultiplayerClient {
  public readonly playerId: string;
  private ws: WebSocket | null = null;
  private handlers: MultiplayerClientHandlers;
  private reconnectTimer: number | null = null;
  private reconnectDelay = 900;
  private disposed = false;
  private pendingQueue: ClientToServerMessage[] = [];
  private activeRoomCode: string | null = null;
  private lastProfile: {
    houseName: string;
    armyId: ArmyId;
    heraldry: HeraldryConfig;
  } | null = null;
  private processedIncomingIds = new Set<string>();

  constructor(handlers: MultiplayerClientHandlers) {
    this.playerId = getOrCreateSessionPlayerId();
    this.handlers = handlers;
  }

  public setHandlers(handlers: MultiplayerClientHandlers): void {
    this.handlers = handlers;
  }

  public connect(): void {
    if (this.disposed) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.reconnectDelay = 900;
        this.handlers.onConnectionChange?.(true);

        // Rejoin room seamlessly after reconnect if we were in one
        if (this.activeRoomCode && this.lastProfile) {
          this.rawSend({
            type: 'room:join',
            playerId: this.playerId,
            code: this.activeRoomCode,
            houseName: this.lastProfile.houseName,
            armyId: this.lastProfile.armyId,
            heraldry: this.lastProfile.heraldry,
          });
        }

        // Flush any queued messages
        while (this.pendingQueue.length > 0 && ws.readyState === WebSocket.OPEN) {
          const next = this.pendingQueue.shift();
          if (next) this.rawSend(next);
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerToClientMessage;
          this.handleMessage(msg);
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.handlers.onConnectionChange?.(false);
        if (!this.disposed) {
          this.scheduleReconnect();
        }
      };

      ws.onerror = () => {
        // onclose handles reconnect cleanly
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer !== null || this.disposed) return;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelay = Math.min(5000, Math.round(this.reconnectDelay * 1.5));
      this.connect();
    }, this.reconnectDelay);
  }

  private rawSend(msg: ClientToServerMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      this.pendingQueue.push(msg);
      if (this.pendingQueue.length > 24) {
        this.pendingQueue.shift();
      }
      this.connect();
    }
  }

  private handleMessage(msg: ServerToClientMessage): void {
    switch (msg.type) {
      case 'room:state':
        this.activeRoomCode = msg.room.code;
        this.handlers.onRoomState?.(msg.room);
        break;
      case 'room:left':
        this.activeRoomCode = null;
        this.processedIncomingIds.clear();
        this.handlers.onRoomState?.(null);
        break;
      case 'match:started':
        this.activeRoomCode = msg.room.code;
        this.processedIncomingIds.clear();
        this.handlers.onMatchStarted?.(msg.room);
        break;
      case 'eco:tick':
        this.handlers.onEcoTick?.(msg.ecoEarned, msg.nextEcoInMs, msg.room);
        break;
      case 'round:spawn':
        this.handlers.onRoundSpawn?.(msg.payload, msg.room);
        break;
      case 'troop:incoming':
        if (this.processedIncomingIds.has(msg.payload.sendId)) return;
        this.processedIncomingIds.add(msg.payload.sendId);
        if (this.processedIncomingIds.size > 600) {
          const oldest = this.processedIncomingIds.values().next().value;
          if (oldest) this.processedIncomingIds.delete(oldest);
        }
        this.handlers.onTroopIncoming?.(msg.payload, msg.room);
        break;
      case 'troop:sent':
        this.handlers.onTroopSent?.(msg.sendId, msg.optionId, msg.newEco, msg.room);
        break;
      case 'match:ended':
        this.handlers.onMatchEnded?.(msg.winnerId, msg.winReason, msg.room);
        break;
      case 'error':
        this.handlers.onError?.(msg.message);
        break;
    }
  }

  public createRoom(params: {
    houseName: string;
    armyId: ArmyId;
    heraldry: HeraldryConfig;
    mapId: MapId;
  }): void {
    this.lastProfile = {
      houseName: params.houseName,
      armyId: params.armyId,
      heraldry: params.heraldry,
    };
    this.rawSend({
      type: 'room:create',
      playerId: this.playerId,
      ...params,
    });
  }

  public joinRoom(params: {
    code: string;
    houseName: string;
    armyId: ArmyId;
    heraldry: HeraldryConfig;
  }): void {
    this.lastProfile = {
      houseName: params.houseName,
      armyId: params.armyId,
      heraldry: params.heraldry,
    };
    this.rawSend({
      type: 'room:join',
      playerId: this.playerId,
      ...params,
    });
  }

  public updateProfile(params: {
    houseName: string;
    armyId: ArmyId;
    heraldry: HeraldryConfig;
  }): void {
    this.lastProfile = params;
    if (!this.activeRoomCode) return;
    this.rawSend({ type: 'room:update_profile', ...params });
  }

  public setMap(mapId: MapId): void {
    if (!this.activeRoomCode) return;
    this.rawSend({ type: 'room:set_map', mapId });
  }

  public setReady(ready: boolean): void {
    if (!this.activeRoomCode) return;
    this.rawSend({ type: 'room:ready', ready });
  }

  public leaveRoom(): void {
    this.activeRoomCode = null;
    this.processedIncomingIds.clear();
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:leave' }));
    }
    this.handlers.onRoomState?.(null);
  }

  public requestRematch(): void {
    if (!this.activeRoomCode) return;
    this.rawSend({ type: 'room:rematch' });
  }

  public sendTroop(optionId: string): string {
    const sendId = `${this.playerId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.rawSend({ type: 'match:send_troop', sendId, optionId });
    return sendId;
  }

  public reportLeak(damage: number, enemyName: string): void {
    if (!this.activeRoomCode) return;
    this.rawSend({ type: 'match:leak', damage, enemyName });
  }

  public reportStats(stats: {
    gold: number;
    kills: number;
    towersBuilt: number;
    techEra: TechEra;
  }): void {
    if (!this.activeRoomCode) return;
    this.rawSend({ type: 'match:stats', ...stats });
  }

  public forfeit(): void {
    if (!this.activeRoomCode) return;
    this.rawSend({ type: 'match:forfeit' });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
