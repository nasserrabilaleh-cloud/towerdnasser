/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { STARTING_GOLD, STARTING_LIVES, TOTAL_WAVES } from './game/data';
import { BattleEngine } from './game/engine';
import { CameraPreset, GameHUDState, TargetingMode, TowerType, TrapType } from './game/types';

const INITIAL_HUD: GameHUDState = {
  phase: 'title',
  gold: STARTING_GOLD,
  lives: STARTING_LIVES,
  maxLives: STARTING_LIVES,
  wave: 0,
  totalWaves: TOTAL_WAVES,
  waveActive: false,
  enemiesRemaining: 0,
  autoStartWave: false,
  autoStartCountdown: null,
  gameSpeed: 1,
  paused: false,
  muted: false,
  bestWave: 0,
  totalKills: 0,
  buildMode: { kind: 'none' },
  selectedTower: null,
  activeWaveBanner: null,
  activeTrapsCount: 0,
  towersBuiltCount: 0,
  cameraPreset: 'battle',
  notice: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BattleEngine | null>(null);
  const [hud, setHud] = useState<GameHUDState>(INITIAL_HUD);
  const [webglError, setWebglError] = useState<string | null>(null);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    try {
      const engine = new BattleEngine(mount, (nextState) => {
        setHud(nextState);
      });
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
        <GameHUD
          hud={hud}
          onStartGame={handleStartGame}
          onStartWave={handleStartWave}
          onToggleAutoStart={handleToggleAutoStart}
          onSetSpeed={handleSetSpeed}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onSetCameraPreset={handleSetCameraPreset}
          onSelectBuildTower={handleSelectBuildTower}
          onSelectBuildTrap={handleSelectBuildTrap}
          onCancelBuild={handleCancelBuild}
          onDeselectTower={handleDeselectTower}
          onSetTargeting={handleSetTargeting}
          onUpgradeTower={handleUpgradeTower}
          onSellTower={handleSellTower}
        />
      )}
    </main>
  );
}
