import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Swords,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  canUpgradePath,
  TOWER_DEFINITIONS,
  TOWER_ORDER,
  TRAP_DEFINITIONS,
  TRAP_ORDER,
} from '../game/data';
import {
  CameraPreset,
  GameHUDState,
  TargetingMode,
  TowerType,
  TrapType,
} from '../game/types';
import { TowerIcon, TrapIcon } from './Icons';

interface GameHUDProps {
  hud: GameHUDState;
  onStartGame: () => void;
  onStartWave: () => void;
  onToggleAutoStart: (enabled: boolean) => void;
  onSetSpeed: (speed: 1 | 2 | 3) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onSetCameraPreset: (preset: CameraPreset) => void;
  onSelectBuildTower: (type: TowerType) => void;
  onSelectBuildTrap: (type: TrapType) => void;
  onCancelBuild: () => void;
  onDeselectTower: () => void;
  onSetTargeting: (towerId: string, mode: TargetingMode) => void;
  onUpgradeTower: (path: 'A' | 'B') => void;
  onSellTower: () => void;
}

const TARGETING_OPTIONS: Array<{ id: TargetingMode; label: string }> = [
  { id: 'first', label: 'First' },
  { id: 'strong', label: 'Strong' },
  { id: 'last', label: 'Last' },
  { id: 'close', label: 'Close' },
];

const CAMERA_OPTIONS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'battle', label: 'Battle' },
  { id: 'citadel', label: 'Citadel' },
  { id: 'overview', label: 'Map' },
  { id: 'gate', label: 'Gate' },
];

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  onStartGame,
  onStartWave,
  onToggleAutoStart,
  onSetSpeed,
  onTogglePause,
  onToggleMute,
  onSetCameraPreset,
  onSelectBuildTower,
  onSelectBuildTrap,
  onCancelBuild,
  onDeselectTower,
  onSetTargeting,
  onUpgradeTower,
  onSellTower,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hud.phase !== 'playing') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase]);

  useEffect(() => {
    if (hud.selectedTower) {
      setDockCollapsed(false);
    }
  }, [hud.selectedTower]);

  // =========================================================================
  // 1. TITLE SCREEN OVERLAY
  // =========================================================================
  if (hud.phase === 'title') {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 md:p-8">
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              'linear-gradient(180deg, rgba(14,16,21,0.5) 0%, rgba(14,16,21,0.06) 44%, rgba(14,16,21,0.84) 100%)',
          }}
        />

        <div className="flex items-center justify-between">
          <div className="font-display text-base font-bold tracking-wider text-[#f3efe6]">
            Bastion of Iron
          </div>
          {hud.bestWave > 0 && (
            <div className="text-xs text-[#d8c7a3]">
              Best Record · Wave{' '}
              <span className="font-mono-num font-semibold text-[#f3efe6]">
                {hud.bestWave} / {hud.totalWaves}
              </span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto mx-auto mb-3 max-w-xl text-center">
          <h1
            className="font-display text-3xl font-bold tracking-wide text-[#f6f1e6] md:text-5xl"
            style={{ textWrap: 'balance' }}
          >
            Hold the Citadel Against the Siege
          </h1>
          <p className="mx-auto mt-2.5 max-w-lg text-xs leading-relaxed text-[#d4cec2] md:text-sm">
            Build 5 evolving medieval fortifications anywhere along the labyrinth, deploy road
            traps, and survive 15 waves of knights, witches, and ancient dragons.
          </p>

          <div className="mt-5 flex items-center justify-center">
            <button
              onClick={onStartGame}
              className="cursor-pointer rounded-md border border-[#e8c170] bg-[#c9953c] px-7 py-2.5 text-sm font-bold tracking-wide text-[#13110e] shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-[#dba84e] active:scale-[0.98]"
            >
              Start Battle
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#b5afa2]">
            <span>5 Evolving Towers</span>
            <span aria-hidden="true">·</span>
            <span>8 Upgrades Each</span>
            <span aria-hidden="true">·</span>
            <span>Free Anywhere Placement</span>
            <span aria-hidden="true">·</span>
            <span>15 Siege Waves</span>
          </div>
        </div>
      </div>
    );
  }

  const selectedTower = hud.selectedTower;
  const selectedDef = selectedTower ? TOWER_DEFINITIONS[selectedTower.type] : null;
  const sellRefund = selectedTower ? Math.round(selectedTower.totalInvested * 0.75) : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* ===================================================================== */}
      {/* ULTRA-SLIM TOP COMMAND BAR (Fits cleanly on all viewport widths)      */}
      {/* ===================================================================== */}
      <header className="pointer-events-auto flex w-full items-center justify-between gap-2 border-b border-[#d4a24c]/25 bg-[#12151c]/95 px-3 py-1.5 text-[#f3efe6]">
        {/* Left: Resources */}
        <div className="flex items-center gap-3">
          <span className="font-display hidden text-sm font-bold tracking-wide text-[#e8c170] xl:inline whitespace-nowrap shrink-0">
            Bastion of Iron
          </span>

          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <div className="flex items-center gap-1 whitespace-nowrap" title="Castle Integrity">
              <Shield className="h-3.5 w-3.5 text-[#d9534f]" />
              <span className="font-mono-num font-semibold text-[#f3efe6]">
                {hud.lives}
                <span className="text-[#8d887d]">/{hud.maxLives}</span>
              </span>
            </div>

            <span className="text-[#363c4a]" aria-hidden="true">
              |
            </span>

            <div className="flex items-center gap-1 whitespace-nowrap" title="Treasury Gold">
              <Coins className="h-3.5 w-3.5 text-[#e8c170]" />
              <span className="font-mono-num font-semibold text-[#f6d98c]">{hud.gold}</span>
            </div>

            <span className="text-[#363c4a]" aria-hidden="true">
              |
            </span>

            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Swords className="h-3.5 w-3.5 text-[#a39e93]" />
              <span className="font-mono-num font-semibold text-[#f3efe6]">
                W{hud.wave}/{hud.totalWaves}
              </span>
              {hud.waveActive && (
                <span className="hidden text-[11px] text-[#b5afa2] sm:inline">
                  · <span className="font-mono-num">{hud.enemiesRemaining}</span> foes
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center: Camera Views */}
        <div className="hidden items-center gap-0.5 rounded bg-[#1b202b] p-0.5 lg:flex">
          {CAMERA_OPTIONS.map((cam) => (
            <button
              key={cam.id}
              onClick={() => onSetCameraPreset(cam.id)}
              className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                hud.cameraPreset === cam.id
                  ? 'bg-[#2c3342] text-[#f3efe6]'
                  : 'text-[#9a958a] hover:text-[#f3efe6]'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>

        {/* Right: Speed, Pause, Mute, Auto-Start & Start Wave */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center rounded bg-[#1b202b] p-0.5">
            {([1, 2, 3] as const).map((sp) => (
              <button
                key={sp}
                onClick={() => onSetSpeed(sp)}
                className={`font-mono-num cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  hud.gameSpeed === sp
                    ? 'bg-[#c9953c] text-[#13110e]'
                    : 'text-[#a39e93] hover:text-[#f3efe6]'
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>

          <button
            onClick={onTogglePause}
            title={hud.paused ? 'Resume' : 'Pause'}
            className="cursor-pointer rounded border border-[#2f3545] bg-[#1b202b] p-1 text-[#d4cec2] transition-colors hover:border-[#d4a24c]/60 hover:text-[#f3efe6]"
          >
            {hud.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          </button>

          <button
            onClick={onToggleMute}
            title={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
            className="cursor-pointer rounded border border-[#2f3545] bg-[#1b202b] p-1 text-[#d4cec2] transition-colors hover:border-[#d4a24c]/60 hover:text-[#f3efe6]"
          >
            {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          {/* Auto-Start Wave Checkbox (OFF by default unless ticked) */}
          <label className="flex cursor-pointer items-center gap-1.5 rounded border border-[#2f3545] bg-[#1b202b] px-2 py-0.5 text-[11px] text-[#d4cec2] transition-colors hover:border-[#d4a24c]/50 whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={hud.autoStartWave}
              onChange={(e) => onToggleAutoStart(e.target.checked)}
              className="h-3 w-3 cursor-pointer accent-[#d4a24c]"
            />
            <span>Auto-Start</span>
          </label>

          <button
            onClick={onStartWave}
            disabled={hud.waveActive || hud.wave >= hud.totalWaves}
            className={`cursor-pointer rounded border px-3 py-1 text-[11px] font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
              hud.waveActive || hud.wave >= hud.totalWaves
                ? 'cursor-not-allowed border-[#2c3240] bg-[#1a1f29] text-[#6d6a62]'
                : 'border-[#e8c170] bg-[#c9953c] text-[#13110e] hover:bg-[#dba84e]'
            }`}
          >
            {hud.waveActive
              ? `Wave ${hud.wave}`
              : hud.autoStartCountdown !== null
              ? `Next in ${hud.autoStartCountdown}s`
              : `Start Wave ${Math.min(hud.totalWaves, hud.wave + 1)}`}
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* SUBTLE TOP-CENTER WAVE BANNER & NOTICE TOAST                          */}
      {/* ===================================================================== */}
      <div className="pointer-events-none flex flex-col items-center gap-1.5 pt-2">
        {hud.activeWaveBanner && (
          <div className="rounded border border-[#d4a24c]/45 bg-[#12151c]/92 px-5 py-1.5 text-center shadow-xl">
            <div className="text-[11px] font-medium tracking-wider text-[#d4a24c]">
              Wave {hud.activeWaveBanner.wave} of {hud.totalWaves} ·{' '}
              <span className="font-display font-bold text-[#f6f1e6]">
                {hud.activeWaveBanner.title}
              </span>
            </div>
            <div className="text-[11px] text-[#b5afa2]">{hud.activeWaveBanner.subtitle}</div>
          </div>
        )}

        {hud.notice && (
          <div className="rounded border border-[#d4a24c]/35 bg-[#161a23]/95 px-3.5 py-1 text-[11px] font-medium text-[#f0e6d2] shadow-lg">
            {hud.notice}
          </div>
        )}

        {hud.paused && hud.phase === 'playing' && (
          <div className="pointer-events-auto rounded border border-[#d4a24c]/40 bg-[#12151c]/95 px-4 py-1.5 text-xs font-semibold text-[#f3efe6] shadow-lg">
            Battle Paused ·{' '}
            <button
              onClick={onTogglePause}
              className="cursor-pointer text-[#e8c170] underline hover:text-[#f6d98c]"
            >
              Resume
            </button>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* COMPACT COLLAPSIBLE BOTTOM DOCK (Zero Wrapping, Maximum 3D Viewport)  */}
      {/* ===================================================================== */}
      <div
        className="pointer-events-none fixed bottom-2 left-1/2 z-30 w-[min(960px,97vw)] -translate-x-1/2 transition-transform duration-200"
        style={{
          transform: dockCollapsed
            ? 'translate(-50%, calc(100% - 22px))'
            : 'translate(-50%, 0)',
        }}
      >
        {/* Collapse / Expand Handle */}
        <div className="flex justify-center">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="pointer-events-auto flex cursor-pointer items-center gap-1 rounded-t border border-b-0 border-[#d4a24c]/30 bg-[#12151c]/95 px-3 py-0.5 text-[10px] font-medium text-[#b5afa2] transition-colors hover:text-[#f3efe6]"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3 w-3" />
                <span>Show Controls (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3" />
                <span>Hide Controls (H)</span>
              </>
            )}
          </button>
        </div>

        {/* Main Dock Panel */}
        <div className="pointer-events-auto rounded-md border border-[#d4a24c]/30 bg-[#12151c]/95 p-2 shadow-2xl">
          {selectedTower && selectedDef ? (
            /* --------------------------------------------------------------- */
            /* MODE B: COMPACT DUAL-PATH TOWER INSPECTOR                       */
            /* --------------------------------------------------------------- */
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#262c3a] pb-1.5">
                <div className="flex items-center gap-2.5">
                  <div
                    className="flex h-7 w-7 items-center justify-center rounded border border-[#d4a24c]/40 bg-[#1b202b]"
                    style={{ color: selectedDef.accentColor }}
                  >
                    <TowerIcon type={selectedTower.type} className="h-4 w-4" />
                  </div>
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="font-display text-xs font-bold text-[#f6f1e6]">
                      {selectedTower.statureTitle}
                    </span>
                    <span className="text-[11px] text-[#9a958a]">
                      A:{selectedTower.tierA}/4 · B:{selectedTower.tierB}/4
                    </span>
                    <span className="text-[11px] text-[#b5afa2]">
                      DMG <strong className="font-mono-num text-[#f3efe6]">{selectedTower.stats.damage}</strong>
                      {' · '}RNG <strong className="font-mono-num text-[#f3efe6]">{selectedTower.stats.range}m</strong>
                      {' · '}SPD <strong className="font-mono-num text-[#f3efe6]">{selectedTower.stats.fireRate}/s</strong>
                      {' · '}Kills <strong className="font-mono-num text-[#f3efe6]">{selectedTower.kills}</strong>
                      {selectedTower.stats.canHitAir && (
                        <span className="text-[#8bc4ff]"> · Anti-Air</span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="flex items-center gap-0.5 rounded bg-[#1b202b] p-0.5">
                    {TARGETING_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => onSetTargeting(selectedTower.id, opt.id)}
                        className={`cursor-pointer rounded px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                          selectedTower.targeting === opt.id
                            ? 'bg-[#c9953c] text-[#13110e]'
                            : 'text-[#9a958a] hover:text-[#f3efe6]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={onSellTower}
                    className="flex cursor-pointer items-center gap-1 rounded border border-[#7c2e2e] bg-[#2a1618] px-2 py-1 text-[11px] font-semibold text-[#f0a3a3] transition-colors hover:bg-[#3c1d20] whitespace-nowrap"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Sell +{sellRefund}g</span>
                  </button>

                  <button
                    onClick={onDeselectTower}
                    title="Close Inspector"
                    className="cursor-pointer rounded border border-[#2f3545] bg-[#1b202b] p-1 text-[#a39e93] hover:text-[#f3efe6]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Dual-Path Upgrade Tracks (Path A 4 Tiers | Path B 4 Tiers) */}
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {(['A', 'B'] as const).map((path) => {
                  const nodes = path === 'A' ? selectedDef.pathA : selectedDef.pathB;
                  const pathTitle = path === 'A' ? selectedDef.pathAName : selectedDef.pathBName;
                  const curTier = path === 'A' ? selectedTower.tierA : selectedTower.tierB;
                  const check = canUpgradePath(selectedTower.tierA, selectedTower.tierB, path);
                  const nextNode = curTier < 4 ? nodes[curTier] : null;
                  const canAfford = nextNode ? hud.gold >= nextNode.cost : false;

                  return (
                    <div
                      key={path}
                      className="flex flex-col justify-between gap-1.5 rounded border border-[#262c3a] bg-[#171b24] p-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-semibold text-[#e8c170]">
                          Path {path}: {pathTitle}
                        </div>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4].map((t) => {
                            const unlocked = curTier >= t;
                            const crossLocked =
                              t >= 3 &&
                              (path === 'A' ? selectedTower.tierB >= 3 : selectedTower.tierA >= 3);
                            return (
                              <span
                                key={t}
                                className={`h-1.5 w-4 rounded-xs ${
                                  unlocked
                                    ? 'bg-[#e8c170]'
                                    : crossLocked
                                    ? 'bg-[#2a2226]'
                                    : 'bg-[#2b3242]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {nextNode && check.allowed ? (
                        <button
                          onClick={() => onUpgradeTower(path)}
                          disabled={!canAfford}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded border px-2.5 py-1.5 text-left transition-colors ${
                            canAfford
                              ? 'border-[#d4a24c]/60 bg-[#222733] hover:border-[#e8c170] hover:bg-[#2a303f]'
                              : 'cursor-not-allowed border-[#262c3a] bg-[#141720] opacity-60'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-bold text-[#f3efe6]">
                              Tier {nextNode.tier} · {nextNode.name}
                            </div>
                            <div className="truncate text-[10px] text-[#b5afa2]">
                              {nextNode.summary}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1 rounded bg-[#11141b] px-2 py-1 font-mono-num text-[11px] font-bold text-[#f6d98c]">
                            <Coins className="h-3 w-3 text-[#e8c170]" />
                            <span>{nextNode.cost}</span>
                          </div>
                        </button>
                      ) : (
                        <div className="flex items-center justify-between rounded border border-[#262c3a] bg-[#141720] px-2.5 py-1.5 text-[11px] text-[#8d887d]">
                          <span className="truncate">
                            {curTier >= 4
                              ? `Path ${path} Mastered (${nodes[3].name})`
                              : check.reason || 'Locked by primary mastery path'}
                          </span>
                          <span className="font-mono-num text-[#d4a24c]">{curTier}/4</span>
                        </div>
                      )}

                      <div className="grid grid-cols-4 gap-1 text-[9px]">
                        {nodes.map((n) => {
                          const done = curTier >= n.tier;
                          const isNext = curTier + 1 === n.tier && check.allowed;
                          return (
                            <div
                              key={n.tier}
                              title={`${n.name} (${n.cost}g): ${n.summary}`}
                              className={`truncate rounded px-1 py-0.5 text-center ${
                                done
                                  ? 'bg-[#2e2618] text-[#f6d98c]'
                                  : isNext
                                  ? 'bg-[#232938] text-[#f3efe6]'
                                  : 'bg-[#12151c] text-[#6d6a62]'
                              }`}
                            >
                              {n.tier}. {n.name}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* --------------------------------------------------------------- */
            /* MODE A: SINGLE-ROW COMPACT 8-SLOT BUILD BAR (5 Towers + 3 Traps)*/
            /* --------------------------------------------------------------- */
            <div className="flex flex-col gap-1.5">
              {hud.buildMode.kind !== 'none' && (
                <div className="flex items-center justify-between border-b border-[#262c3a] pb-1.5 text-[11px]">
                  <span className="text-[#f0e6d2]">
                    {hud.buildMode.kind === 'tower'
                      ? `Placing ${TOWER_DEFINITIONS[hud.buildMode.type].name} — click anywhere on open grassy ground around the maze.`
                      : `Deploying ${TRAP_DEFINITIONS[hud.buildMode.type].name} — click anywhere on the cobblestone road.`}
                  </span>
                  <button
                    onClick={onCancelBuild}
                    className="cursor-pointer text-[#e8c170] hover:underline whitespace-nowrap"
                  >
                    Cancel (Esc)
                  </button>
                </div>
              )}

              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                {/* 5 Medieval Towers */}
                {TOWER_ORDER.map((type, idx) => {
                  const def = TOWER_DEFINITIONS[type];
                  const active = hud.buildMode.kind === 'tower' && hud.buildMode.type === type;
                  const canAfford = hud.gold >= def.cost;
                  return (
                    <button
                      key={type}
                      onClick={() => onSelectBuildTower(type)}
                      title={`${def.name} (${def.cost}g) — ${def.role}`}
                      className={`flex cursor-pointer flex-col justify-between rounded border px-2 py-1.5 text-left transition-colors ${
                        active
                          ? 'border-[#e8c170] bg-[#2a2519]'
                          : canAfford
                          ? 'border-[#272d3b] bg-[#181c26] hover:border-[#d4a24c]/60 hover:bg-[#1f2431]'
                          : 'border-[#202530] bg-[#14171f] opacity-55'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span style={{ color: def.accentColor }}>
                          <TowerIcon type={type} className="h-4 w-4" />
                        </span>
                        <span className="font-mono-num text-[9px] text-[#6f6c64]">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[11px] font-bold text-[#f3efe6]">
                        {def.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 font-mono-num text-[11px] font-semibold text-[#f6d98c]">
                        <Coins className="h-2.5 w-2.5 text-[#e8c170]" />
                        <span>{def.cost}</span>
                      </div>
                    </button>
                  );
                })}

                {/* 3 Tactical Road Traps */}
                {TRAP_ORDER.map((type, idx) => {
                  const def = TRAP_DEFINITIONS[type];
                  const active = hud.buildMode.kind === 'trap' && hud.buildMode.type === type;
                  const canAfford = hud.gold >= def.cost;
                  return (
                    <button
                      key={type}
                      onClick={() => onSelectBuildTrap(type)}
                      title={`${def.name} (${def.cost}g) — ${def.role}`}
                      className={`flex cursor-pointer flex-col justify-between rounded border px-2 py-1.5 text-left transition-colors ${
                        active
                          ? 'border-[#67d4e8] bg-[#172830]'
                          : canAfford
                          ? 'border-[#2a3846] bg-[#151c24] hover:border-[#67d4e8]/60 hover:bg-[#1b2430]'
                          : 'border-[#202530] bg-[#14171f] opacity-55'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span style={{ color: def.accentColor }}>
                          <TrapIcon type={type} className="h-4 w-4" />
                        </span>
                        <span className="font-mono-num text-[9px] text-[#6f6c64]">
                          {idx + 6}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[11px] font-semibold text-[#e6f2f7]">
                        {def.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 font-mono-num text-[11px] font-semibold text-[#f6d98c]">
                        <Coins className="h-2.5 w-2.5 text-[#e8c170]" />
                        <span>{def.cost}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* VICTORY / DEFEAT BATTLE SUMMARY MODAL                                 */}
      {/* ===================================================================== */}
      {(hud.phase === 'victory' || hud.phase === 'defeat') && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0b0d12]/80 p-6">
          <div className="w-full max-w-md rounded-lg border border-[#d4a24c]/50 bg-[#141720] p-6 text-center shadow-2xl">
            <div className="text-xs font-semibold tracking-widest text-[#d4a24c]">
              {hud.phase === 'victory' ? 'CITADEL SAVED' : 'CITADEL BREACHED'}
            </div>
            <h2 className="font-display mt-2 text-2xl font-bold text-[#f6f1e6]">
              {hud.phase === 'victory' ? 'Victory at the Bastion' : 'The Gates Have Fallen'}
            </h2>
            <p className="mt-2 text-xs text-[#b5afa2]">
              {hud.phase === 'victory'
                ? 'You repelled all 15 siege waves and slew the Ancient Dread Dragons before the Royal Keep.'
                : `Your garrison held out until Wave ${hud.wave} of ${hud.totalWaves}. Reinforce the labyrinth and try again.`}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3 border-y border-[#262c3a] py-3.5">
              <div>
                <div className="text-[11px] text-[#9a958a]">Wave Reached</div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-[#f3efe6]">
                  {hud.wave}/{hud.totalWaves}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9a958a]">Foes Slain</div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-[#f3efe6]">
                  {hud.totalKills}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9a958a]">Best Wave</div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-[#e8c170]">
                  {hud.bestWave}/{hud.totalWaves}
                </div>
              </div>
            </div>

            <button
              onClick={onStartGame}
              className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#e8c170] bg-[#c9953c] px-6 py-2 text-xs font-bold text-[#13110e] transition-colors hover:bg-[#dba84e]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Play Again</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
