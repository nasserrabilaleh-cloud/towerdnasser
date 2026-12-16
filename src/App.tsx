/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { MultiplayerBattleOverlay } from './components/MultiplayerBattleOverlay';
import { MultiplayerModal } from './components/MultiplayerModal';
import { loadAchievementStore } from './game/achievements';
import { ARMY_DEFINITIONS, loadSavedArmyId } from './game/armies';
import { TOTAL_WAVES } from './game/data';
import { DIFFICULTY_DEFINITIONS, loadSavedDifficulty } from './game/difficulty';
import { BattleEngine } from './game/engine';
import { HeraldryConfig, loadSavedHeraldry } from './game/heraldry';
import {
  clearLeaderboard,
  LeaderboardEntry,
  loadLeaderboard,
} from './game/leaderboard';
import { loadSavedMapId } from './game/maps';
import { MultiplayerClient } from './game/multiplayerClient';
import {
  MULTIPLAYER_START_GOLD,
  MULTIPLAYER_START_LIVES,
  type MultiplayerRoomSnapshot,
  type MultiplayerTroopSendOption,
} from './game/multiplayerTypes';
import {
  ArmyId,
  CameraPreset,
  DifficultyId,
  GameHUDState,
  GameMode,
  MapId,
  TargetingMode,
  TowerType,
  TrapType,
} from './game/types';

const savedArmy = loadSavedArmyId();
const savedDifficulty = loadSavedDifficulty();
const savedDiffDef = DIFFICULTY_DEFINITIONS[savedDifficulty] || DIFFICULTY_DEFINITIONS.commander;

const INITIAL_HUD: GameHUDState = {
  phase: 'splash',
  gameMode: 'campaign',
  difficulty: savedDifficulty,
  gold: savedDiffDef.startGold,
  goldPerSec: 0,
  lives: savedDiffDef.startLives,
  maxLives: savedDiffDef.startLives,
  wave: 0,
  totalWaves: TOTAL_WAVES,
  waveActive: false,
  enemiesRemaining: 0,
  autoStartWave: false,
  autoStartCountdown: null,
  gameSpeed: 1,
  paused: false,
  muted: false,
  musicEnabled: true,
  bestWave: 0,
  bestEndlessWave: 0,
  totalKills: 0,
  buildMode: { kind: 'none' },
  selectedTower: null,
  activeWaveBanner: null,
  activeAchievementToast: null,
  unlockedAchievements: loadAchievementStore().unlocked,
  activeTrapsCount: 0,
  towersBuiltCount: 0,
  cameraPreset: 'battle',
  notice: null,
  heraldry: loadSavedHeraldry(),
  mapId: loadSavedMapId(),
  armyId: savedArmy,
  techEra: 1,
  abilityCooldown: 0,
  abilityMaxCooldown: ARMY_DEFINITIONS[savedArmy].abilityCooldown,
  score: 0,
  campaignTimeSec: 0,
  lastRunRecord: null,
  battleLog: [],
  towerCounts: {},
};

function readInitialRoomCodeFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      return code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    }
  } catch {
    // ignore URL parse issues
  }
  return '';
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BattleEngine | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const hudRef = useRef<GameHUDState>(INITIAL_HUD);

  const [hud, setHud] = useState<GameHUDState>(INITIAL_HUD);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(() =>
    loadLeaderboard()
  );
  const [webglError, setWebglError] = useState<string | null>(null);

  // Real-time 1v1 Multiplayer state
  const [initialUrlRoomCode] = useState<string>(() => readInitialRoomCodeFromUrl());
  const [mpModalOpen, setMpModalOpen] = useState<boolean>(() => Boolean(readInitialRoomCodeFromUrl()));
  const [mpConnected, setMpConnected] = useState(false);
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomSnapshot | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpEcoNextTimestamp, setMpEcoNextTimestamp] = useState<number>(0);
  const [mpLastSentId, setMpLastSentId] = useState<string | null>(null);
  const [mpPlayerId, setMpPlayerId] = useState<string>('');

  useEffect(() => {
    hudRef.current = hud;
  }, [hud]);

  // Mount 3D WebGL Engine
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const engine = new BattleEngine(mount, (nextState) => {
        setHud(nextState);
      });
      engine.onMultiplayerLeak = (damage, enemyName) => {
        mpClientRef.current?.reportLeak(damage, enemyName);
      };
      engine.onMultiplayerStatsSync = (stats) => {
        mpClientRef.current?.reportStats(stats);
      };
      engineRef.current = engine;
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'Unable to initialize 3D WebGL battlefield.'
      );
    }

    return () => {
      if (engineRef.current) {
        engineRef.current.dispose();
        engineRef.current = null;
      }
    };
  }, []);

  // Mount Real-Time WebSocket Multiplayer Client
  useEffect(() => {
    const client = new MultiplayerClient({
      onConnectionChange: (connected) => {
        setMpConnected(connected);
      },
      onRoomState: (room) => {
        setMpRoom(room);
        if (room) {
          setMpError(null);
          if (room.status === 'active') {
            setMpEcoNextTimestamp(Date.now() + room.nextEcoInMs);
          }
        }
      },
      onMatchStarted: (room) => {
        setMpRoom(room);
        setMpError(null);
        setMpModalOpen(false);
        setMpEcoNextTimestamp(Date.now() + room.nextEcoInMs);
        engineRef.current?.startMultiplayerMatch({
          mapId: room.mapId,
          startGold: MULTIPLAYER_START_GOLD,
          startLives: MULTIPLAYER_START_LIVES,
        });
      },
      onEcoTick: (ecoEarned, nextEcoInMs, room) => {
        setMpRoom(room);
        setMpEcoNextTimestamp(Date.now() + nextEcoInMs);
        engineRef.current?.applyMultiplayerEcoTick(ecoEarned);
      },
      onRoundSpawn: (payload, room) => {
        setMpRoom(room);
        engineRef.current?.spawnMultiplayerRound(payload);
      },
      onTroopIncoming: (payload, room) => {
        setMpRoom(room);
        engineRef.current?.spawnIncomingRivalSquad(payload);
      },
      onTroopSent: (_sendId, optionId, _newEco, room) => {
        setMpRoom(room);
        setMpLastSentId(optionId);
        window.setTimeout(() => {
          setMpLastSentId((prev) => (prev === optionId ? null : prev));
        }, 360);
      },
      onMatchEnded: (winnerId, _winReason, room) => {
        setMpRoom(room);
        engineRef.current?.endMultiplayerMatch(winnerId === client.playerId);
      },
      onError: (message) => {
        setMpError(message);
      },
    });

    mpClientRef.current = client;
    setMpPlayerId(client.playerId);
    client.connect();

    return () => {
      client.dispose();
      mpClientRef.current = null;
    };
  }, []);

  const handleEnterSetup = useCallback(() => engineRef.current?.enterSetupFromSplash(), []);
  const handleReturnToSplash = useCallback(() => engineRef.current?.returnToSplash(), []);
  const handleStartGame = useCallback(() => engineRef.current?.startGame(), []);
  const handleStartWave = useCallback(() => engineRef.current?.startNextWave(), []);
  const handleToggleAutoStart = useCallback(
    (enabled: boolean) => engineRef.current?.setAutoStartWave(enabled),
    []
  );
  const handleSetSpeed = useCallback(
    (speed: 1 | 2 | 3) => engineRef.current?.setGameSpeed(speed),
    []
  );
  const handleTogglePause = useCallback(() => engineRef.current?.togglePause(), []);
  const handleToggleMute = useCallback(() => engineRef.current?.toggleMute(), []);
  const handleToggleMusic = useCallback(() => engineRef.current?.toggleMusic(), []);
  const handleClearAchievements = useCallback(() => engineRef.current?.clearAchievements(), []);
  const handleSetCameraPreset = useCallback(
    (preset: CameraPreset) => engineRef.current?.setCameraPreset(preset),
    []
  );
  const handleSelectBuildTower = useCallback(
    (type: TowerType) => engineRef.current?.setBuildTowerMode(type),
    []
  );
  const handleSelectBuildTrap = useCallback(
    (type: TrapType) => engineRef.current?.setBuildTrapMode(type),
    []
  );
  const handleCancelBuild = useCallback(() => engineRef.current?.cancelBuildMode(), []);
  const handleDeselectTower = useCallback(() => engineRef.current?.deselectTower(), []);
  const handleSetTargeting = useCallback(
    (towerId: string, mode: TargetingMode) =>
      engineRef.current?.setTowerTargeting(towerId, mode),
    []
  );
  const handleUpgradeTower = useCallback(
    (path: 'A' | 'B') => engineRef.current?.upgradeSelectedTower(path),
    []
  );
  const handleSellTower = useCallback(() => engineRef.current?.sellSelectedTower(), []);
  const handleUpdateHeraldry = useCallback((config: HeraldryConfig) => {
    engineRef.current?.setHeraldry(config);
    mpClientRef.current?.updateProfile({
      houseName: config.houseName.trim() || 'House Ironhold',
      armyId: hudRef.current.armyId,
      heraldry: config,
    });
  }, []);
  const handleSelectMap = useCallback(
    (mapId: MapId) => engineRef.current?.setMap(mapId),
    []
  );
  const handleSelectArmy = useCallback((armyId: ArmyId) => {
    engineRef.current?.setArmy(armyId);
    mpClientRef.current?.updateProfile({
      houseName: hudRef.current.heraldry.houseName.trim() || 'House Ironhold',
      armyId,
      heraldry: hudRef.current.heraldry,
    });
  }, []);
  const handleSelectDifficulty = useCallback(
    (difficulty: DifficultyId) => engineRef.current?.setDifficulty(difficulty),
    []
  );
  const handleSetGameMode = useCallback(
    (mode: GameMode) => engineRef.current?.setGameMode(mode),
    []
  );
  const handleContinueEndless = useCallback(
    () => engineRef.current?.continueIntoEndless(),
    []
  );
  const handleAdvanceTechEra = useCallback(() => engineRef.current?.advanceTechEra(), []);
  const handleTriggerArmyAbility = useCallback(
    () => engineRef.current?.triggerArmyAbility(),
    []
  );
  const handleReturnToTitle = useCallback(() => {
    if (mpRoom) {
      mpClientRef.current?.leaveRoom();
      setMpRoom(null);
    }
    engineRef.current?.returnToTitle();
  }, [mpRoom]);

  // Multiplayer Modal & Match Actions
  const handleOpenMultiplayer = useCallback(() => {
    setMpError(null);
    setMpModalOpen(true);
    mpClientRef.current?.connect();
  }, []);

  const handleCreateRoom = useCallback((mapId: MapId) => {
    const current = hudRef.current;
    mpClientRef.current?.createRoom({
      houseName: current.heraldry.houseName.trim() || 'House Ironhold',
      armyId: current.armyId,
      heraldry: current.heraldry,
      mapId,
    });
  }, []);

  const handleJoinRoom = useCallback((code: string) => {
    const current = hudRef.current;
    mpClientRef.current?.joinRoom({
      code,
      houseName: current.heraldry.houseName.trim() || 'House Ironhold',
      armyId: current.armyId,
      heraldry: current.heraldry,
    });
  }, []);

  const handleSelectRoomMap = useCallback((mapId: MapId) => {
    mpClientRef.current?.setMap(mapId);
    engineRef.current?.setMap(mapId);
  }, []);

  const handleToggleReady = useCallback((ready: boolean) => {
    mpClientRef.current?.setReady(ready);
  }, []);

  const handleLeaveRoom = useCallback(() => {
    mpClientRef.current?.leaveRoom();
    setMpRoom(null);
    setMpModalOpen(false);
    if (hudRef.current.gameMode === 'multiplayer') {
      engineRef.current?.returnToTitle();
    }
  }, []);

  const handleSendTroop = useCallback((option: MultiplayerTroopSendOption) => {
    const engine = engineRef.current;
    const client = mpClientRef.current;
    if (!engine || !client) return;
    const paid = engine.spendGoldForMultiplayerSend(option.cost, option.name);
    if (!paid) return;
    client.sendTroop(option.id);
  }, []);

  const handleForfeit = useCallback(() => {
    mpClientRef.current?.forfeit();
  }, []);

  const handleRematch = useCallback(() => {
    mpClientRef.current?.requestRematch();
  }, []);

  useEffect(() => {
    if (hud.lastRunRecord?.entryId) {
      setLeaderboard(loadLeaderboard());
    }
  }, [hud.lastRunRecord?.entryId]);

  const handleClearLeaderboard = useCallback(() => {
    clearLeaderboard();
    setLeaderboard([]);
  }, []);

  const showLobbyModal =
    mpModalOpen ||
    (mpRoom !== null && (mpRoom.status === 'lobby' || mpRoom.status === 'countdown'));

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0e1015]">
      {/* Isolated empty mount ref for Three.js WebGL canvas */}
      <div ref={canvasMountRef} className="h-full w-full" />

      {webglError ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e1015] p-6 text-center">
          <div className="max-w-md rounded-lg border border-[#d4a24c]/40 bg-[#141821] p-6">
            <h1 className="font-display text-2xl font-bold text-[#f3efe6]">
              3D Graphics Unavailable
            </h1>
            <p className="mt-2 text-sm text-[#b5afa2]">{webglError}</p>
          </div>
        </div>
      ) : (
        <>
          <GameHUD
            hud={hud}
            leaderboard={leaderboard}
            onEnterSetup={handleEnterSetup}
            onReturnToSplash={handleReturnToSplash}
            onOpenMultiplayer={handleOpenMultiplayer}
            onStartGame={handleStartGame}
            onStartWave={handleStartWave}
            onToggleAutoStart={handleToggleAutoStart}
            onSetSpeed={handleSetSpeed}
            onTogglePause={handleTogglePause}
            onToggleMute={handleToggleMute}
            onToggleMusic={handleToggleMusic}
            onSetCameraPreset={handleSetCameraPreset}
            onSelectBuildTower={handleSelectBuildTower}
            onSelectBuildTrap={handleSelectBuildTrap}
            onCancelBuild={handleCancelBuild}
            onDeselectTower={handleDeselectTower}
            onSetTargeting={handleSetTargeting}
            onUpgradeTower={handleUpgradeTower}
            onSellTower={handleSellTower}
            onUpdateHeraldry={handleUpdateHeraldry}
            onSelectMap={handleSelectMap}
            onSelectArmy={handleSelectArmy}
            onSelectDifficulty={handleSelectDifficulty}
            onSetGameMode={handleSetGameMode}
            onContinueEndless={handleContinueEndless}
            onAdvanceTechEra={handleAdvanceTechEra}
            onTriggerArmyAbility={handleTriggerArmyAbility}
            onReturnToTitle={handleReturnToTitle}
            onClearLeaderboard={handleClearLeaderboard}
            onClearAchievements={handleClearAchievements}
          />

          {showLobbyModal && (
            <MultiplayerModal
              connected={mpConnected}
              playerId={mpPlayerId}
              room={mpRoom}
              initialJoinCode={initialUrlRoomCode}
              error={mpError}
              houseName={hud.heraldry.houseName.trim() || 'House Ironhold'}
              armyId={hud.armyId}
              mapId={hud.mapId}
              heraldry={hud.heraldry}
              onCreateRoom={handleCreateRoom}
              onJoinRoom={handleJoinRoom}
              onSelectArmy={handleSelectArmy}
              onSelectRoomMap={handleSelectRoomMap}
              onToggleReady={handleToggleReady}
              onLeaveRoom={handleLeaveRoom}
              onClearError={() => setMpError(null)}
              onClose={() => setMpModalOpen(false)}
            />
          )}

          {mpRoom &&
            hud.gameMode === 'multiplayer' &&
            (mpRoom.status === 'active' || mpRoom.status === 'finished') && (
              <MultiplayerBattleOverlay
                room={mpRoom}
                playerId={mpPlayerId}
                gold={hud.gold}
                ecoNextTimestamp={mpEcoNextTimestamp}
                lastSentId={mpLastSentId}
                onSendTroop={handleSendTroop}
                onForfeit={handleForfeit}
                onRematch={handleRematch}
                onLeaveRoom={handleLeaveRoom}
              />
            )}
        </>
      )}
    </main>
  );
}
