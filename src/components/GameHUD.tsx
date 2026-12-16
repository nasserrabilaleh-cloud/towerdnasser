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

  // Keyboard shortcut 'H' toggles the collapsible bottom dock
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

  // Expand dock automatically if user selects a tower on the battlefield
  useEffect(() => {
    if (hud.selectedTower) {
      setDockCollapsed(false);
    }
  }, [hud.selectedTower]);

  // =========================================================================
  // 1. TITLE SCREEN OVERLAY (Live sunlit 3D Castle & Maze visible behind)
  // =========================================================================
  if (hud.phase === 'title') {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10">
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              'linear-gradient(180deg, rgba(14,16,21,0.52) 0%, rgba(14,16,21,0.08) 42%, rgba(14,16,21,0.82) 100%)',
          }}
        />

        <div className="flex items-center justify-between">
          <div className="font-display text-lg font-bold tracking-wider text-[#f3efe6]">
            Bastion of Iron
          </div>
          {hud.bestWave > 0 && (
            <div className="text-sm text-[#d8c7a3]">
              Best Campaign Record · Wave{' '}
              <span className="font-mono-num font-semibold text-[#f3efe6]">
                {hud.bestWave} / {hud.totalWaves}
              </span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto mx-auto mb-6 max-w-2xl text-center">
          <h1
            className="font-display text-4xl font-bold tracking-wide text-[#f6f1e6] md:text-6xl"
            style={{ textWrap: 'balance' }}
          >
            Hold the Citadel Against the Siege
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#d4cec2] md:text-base">
            Command 5 evolving medieval fortifications with dual-path upgrades, lay tar and frost
            traps along the stone labyrinth, and withstand 15 escalating waves of knights, witches,
            and ancient dragons.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={onStartGame}
              className="cursor-pointer rounded-md border border-[#e8c170] bg-[#c9953c] px-8 py-3 text-sm font-bold tracking-wide text-[#13110e] shadow-lg transition-transform duration-150 hover:scale-[1.02] hover:bg-[#dba84e] active:scale-[0.98]"
            >
              Start Battle
            </button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[#b5afa2]">
            <span>5 Evolving Towers</span>
            <span aria-hidden="true">·</span>
            <span>8 Upgrades Per Tower</span>
            <span aria-hidden="true">·</span>
            <span>3 Tactical Road Traps</span>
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
      {/* TOP COMMAND BAR (Slim, single-row, opaque dark obsidian — zero blur) */}
      {/* ===================================================================== */}
      <header className="pointer-events-auto flex w-full items-center justify-between gap-4 border-b border-[#d4a24c]/25 bg-[#12151c]/95 px-4 py-2.5 text-[#f3efe6]">
        {/* Left: Brand & Battle Resources */}
        <div className="flex items-center gap-5">
          <span className="font-display hidden text-base font-bold tracking-wide text-[#e8c170] lg:inline whitespace-nowrap shrink-0">
            Bastion of Iron
          </span>

          <div className="flex items-center gap-4 text-sm">
            <div className="flex items-center gap-1.5 whitespace-nowrap" title="Castle Integrity">
              <Shield className="h-4 w-4 text-[#d9534f]" />
              <span className="font-mono-num font-semibold text-[#f3efe6]">
                {hud.lives}
                <span className="text-[#8d887d]">/{hud.maxLives}</span>
              </span>
            </div>

            <span className="text-[#3f4452]" aria-hidden="true">
              |
            </span>

            <div className="flex items-center gap-1.5 whitespace-nowrap" title="Treasury Gold">
              <Coins className="h-4 w-4 text-[#e8c170]" />
              <span className="font-mono-num font-semibold text-[#f6d98c]">{hud.gold}</span>
            </div>

            <span className="text-[#3f4452]" aria-hidden="true">
              |
            </span>

            <div className="flex items-center gap-2 whitespace-nowrap">
              <Swords className="h-4 w-4 text-[#a39e93]" />
              <span className="text-xs text-[#a39e93]">Wave</span>
              <span className="font-mono-num font-semibold text-[#f3efe6]">
                {hud.wave} / {hud.totalWaves}
              </span>
              {hud.waveActive && (
                <span className="text-xs text-[#b5afa2]">
                  · <span className="font-mono-num">{hud.enemiesRemaining}</span> foes
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Center: Camera View Presets */}
        <div className="hidden items-center gap-1 rounded bg-[#1b202b] p-0.5 xl:flex">
          {CAMERA_OPTIONS.map((cam) => (
            <button
              key={cam.id}
              onClick={() => onSetCameraPreset(cam.id)}
              className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                hud.cameraPreset === cam.id
                  ? 'bg-[#2c3342] text-[#f3efe6]'
                  : 'text-[#9a958a] hover:text-[#f3efe6]'
              }`}
            >
              {cam.label}
            </button>
          ))}
        </div>

        {/* Right: Speed, Pause, Auto-Start Wave Toggle, Mute & Start Wave CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Speed Selector */}
          <div className="flex items-center rounded bg-[#1b202b] p-0.5">
            {([1, 2, 3] as const).map((sp) => (
              <button
                key={sp}
                onClick={() => onSetSpeed(sp)}
                className={`font-mono-num cursor-pointer rounded px-2 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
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
            className="cursor-pointer rounded border border-[#2f3545] bg-[#1b202b] p-1.5 text-[#d4cec2] transition-colors hover:border-[#d4a24c]/60 hover:text-[#f3efe6]"
          >
            {hud.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>

          <button
            onClick={onToggleMute}
            title={hud.muted ? 'Unmute Audio' : 'Mute Audio'}
            className="cursor-pointer rounded border border-[#2f3545] bg-[#1b202b] p-1.5 text-[#d4cec2] transition-colors hover:border-[#d4a24c]/60 hover:text-[#f3efe6]"
          >
            {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          {/* Auto-Start Wave Checkbox (OFF by default unless ticked) */}
          <label className="flex cursor-pointer items-center gap-2 rounded border border-[#2f3545] bg-[#1b202b] px-2.5 py-1 text-xs text-[#d4cec2] transition-colors hover:border-[#d4a24c]/50 whitespace-nowrap shrink-0">
            <input
              type="checkbox"
              checked={hud.autoStartWave}
              onChange={(e) => onToggleAutoStart(e.target.checked)}
              className="h-3.5 w-3.5 cursor-pointer accent-[#d4a24c]"
            />
            <span>Auto-Start</span>
          </label>

          {/* Primary Start Wave Button */}
          <button
            onClick={onStartWave}
            disabled={hud.waveActive || hud.wave >= hud.totalWaves}
            className={`cursor-pointer rounded border px-4 py-1.5 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
              hud.waveActive || hud.wave >= hud.totalWaves
                ? 'cursor-not-allowed border-[#2c3240] bg-[#1a1f29] text-[#6d6a62]'
                : 'border-[#e8c170] bg-[#c9953c] text-[#13110e] hover:bg-[#dba84e]'
            }`}
          >
            {hud.waveActive
              ? `Wave ${hud.wave} Active`
              : hud.autoStartCountdown !== null
              ? `Next in ${hud.autoStartCountdown}s`
              : `Start Wave ${Math.min(hud.totalWaves, hud.wave + 1)}`}
          </button>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* SUBTLE TOP-CENTER WAVE BANNER & NOTICE TOAST                          */}
      {/* ===================================================================== */}
      <div className="pointer-events-none flex flex-col items-center gap-2 pt-3">
        {hud.activeWaveBanner && (
          <div className="rounded-md border border-[#d4a24c]/45 bg-[#12151c]/95 px-6 py-2.5 text-center shadow-xl">
            <div className="text-xs font-medium tracking-wider text-[#d4a24c]">
              Wave {hud.activeWaveBanner.wave} of {hud.totalWaves}
            </div>
            <div className="font-display text-lg font-bold text-[#f6f1e6]">
              {hud.activeWaveBanner.title}
            </div>
            <div className="text-xs text-[#b5afa2]">{hud.activeWaveBanner.subtitle}</div>
          </div>
        )}

        {hud.notice && (
          <div className="rounded border border-[#d4a24c]/35 bg-[#161a23]/95 px-4 py-1.5 text-xs font-medium text-[#f0e6d2] shadow-lg">
            {hud.notice}
          </div>
        )}

        {hud.paused && hud.phase === 'playing' && (
          <div className="pointer-events-auto rounded border border-[#d4a24c]/40 bg-[#12151c]/95 px-5 py-2 text-sm font-semibold text-[#f3efe6] shadow-lg">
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
      {/* UNIFIED COLLAPSIBLE BOTTOM DOCK (Zero Viewport Flank Occlusion)       */}
      {/* ===================================================================== */}
      <div
        className="pointer-events-none fixed bottom-3 left-1/2 z-30 w-[min(1080px,96vw)] -translate-x-1/2 transition-transform duration-200"
        style={{
          transform: dockCollapsed
            ? 'translate(-50%, calc(100% - 26px))'
            : 'translate(-50%, 0)',
        }}
      >
        {/* Collapse / Expand Handle */}
        <div className="flex justify-center">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-t-md border border-b-0 border-[#d4a24c]/30 bg-[#12151c]/95 px-3.5 py-1 text-[11px] font-medium text-[#b5afa2] transition-colors hover:text-[#f3efe6]"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Show Controls (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Hide Controls (H)</span>
              </>
            )}
          </button>
        </div>

        {/* Main Dock Panel */}
        <div className="pointer-events-auto rounded-lg border border-[#d4a24c]/30 bg-[#12151c]/95 p-3 shadow-2xl">
          {selectedTower && selectedDef ? (
            /* --------------------------------------------------------------- */
            /* MODE B: SELECTED TOWER DUAL-PATH UPGRADE & COMMAND INSPECTOR    */
            /* --------------------------------------------------------------- */
            <div className="flex flex-col gap-3">
              {/* Top Inspector Summary Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262c3a] pb-2.5">
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded border border-[#d4a24c]/40 bg-[#1b202b]"
                    style={{ color: selectedDef.accentColor }}
                  >
                    <TowerIcon type={selectedTower.type} className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-bold text-[#f6f1e6]">
                        {selectedTower.statureTitle}
                      </span>
                      <span className="text-xs text-[#9a958a]">
                        · {selectedDef.name} (Path A {selectedTower.tierA}/4 · Path B{' '}
                        {selectedTower.tierB}/4)
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[#b5afa2]">
                      <span>
                        Damage{' '}
                        <strong className="font-mono-num text-[#f3efe6]">
                          {selectedTower.stats.damage}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Range{' '}
                        <strong className="font-mono-num text-[#f3efe6]">
                          {selectedTower.stats.range}m
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Rate{' '}
                        <strong className="font-mono-num text-[#f3efe6]">
                          {selectedTower.stats.fireRate}/s
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Kills{' '}
                        <strong className="font-mono-num text-[#f3efe6]">
                          {selectedTower.kills}
                        </strong>
                      </span>
                      {selectedTower.stats.canHitAir && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#8bc4ff]">Anti-Air</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Targeting Priority + Sell + Close */}
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-0.5 rounded bg-[#1b202b] p-0.5">
                    {TARGETING_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => onSetTargeting(selectedTower.id, opt.id)}
                        className={`cursor-pointer rounded px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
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
                    className="flex cursor-pointer items-center gap-1.5 rounded border border-[#7c2e2e] bg-[#2a1618] px-3 py-1.5 text-xs font-semibold text-[#f0a3a3] transition-colors hover:bg-[#3c1d20] whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Sell +{sellRefund}g</span>
                  </button>

                  <button
                    onClick={onDeselectTower}
                    title="Close Inspector"
                    className="cursor-pointer rounded border border-[#2f3545] bg-[#1b202b] p-1.5 text-[#a39e93] hover:text-[#f3efe6]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Dual-Path Upgrade Tracks (Path A: 4 Tiers | Path B: 4 Tiers = 8 Upgrades) */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
                      className="flex flex-col justify-between gap-2 rounded-md border border-[#262c3a] bg-[#171b24] p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-[#e8c170]">
                          Path {path}: {pathTitle}
                        </div>
                        {/* 4-tier visual progress pips */}
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4].map((t) => {
                            const unlocked = curTier >= t;
                            const crossLocked =
                              t >= 3 &&
                              (path === 'A' ? selectedTower.tierB >= 3 : selectedTower.tierA >= 3);
                            return (
                              <span
                                key={t}
                                className={`h-1.5 w-5 rounded-xs ${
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

                      {/* Next Upgrade Action Card OR Maxed / Locked State */}
                      {nextNode && check.allowed ? (
                        <button
                          onClick={() => onUpgradeTower(path)}
                          disabled={!canAfford}
                          className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded border px-3 py-2 text-left transition-colors ${
                            canAfford
                              ? 'border-[#d4a24c]/60 bg-[#222733] hover:border-[#e8c170] hover:bg-[#2a303f]'
                              : 'cursor-not-allowed border-[#262c3a] bg-[#141720] opacity-60'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs font-bold text-[#f3efe6]">
                              <span>
                                Tier {nextNode.tier} · {nextNode.name}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] leading-snug text-[#b5afa2]">
                              {nextNode.summary}
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1 rounded bg-[#11141b] px-2.5 py-1.5 font-mono-num text-xs font-bold text-[#f6d98c]">
                            <Coins className="h-3.5 w-3.5 text-[#e8c170]" />
                            <span>{nextNode.cost}</span>
                          </div>
                        </button>
                      ) : (
                        <div className="flex items-center justify-between rounded border border-[#262c3a] bg-[#141720] px-3 py-2 text-xs text-[#8d887d]">
                          <span>
                            {curTier >= 4
                              ? `Path ${path} Mastered (${nodes[3].name})`
                              : check.reason || 'Locked by primary mastery path'}
                          </span>
                          <span className="font-mono-num text-[#d4a24c]">{curTier}/4</span>
                        </div>
                      )}

                      {/* Compact 4-tier ability roadmap preview */}
                      <div className="grid grid-cols-4 gap-1 text-[10px]">
                        {nodes.map((n) => {
                          const done = curTier >= n.tier;
                          const isNext = curTier + 1 === n.tier && check.allowed;
                          return (
                            <div
                              key={n.tier}
                              title={`${n.name} (${n.cost}g): ${n.summary}`}
                              className={`truncate rounded px-1.5 py-0.5 text-center ${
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
            /* MODE A: ARSENAL BUILD DOCK (5 Evolving Towers + 3 Road Traps)   */
            /* --------------------------------------------------------------- */
            <div className="flex flex-col gap-2">
              {hud.buildMode.kind !== 'none' && (
                <div className="flex items-center justify-between border-b border-[#262c3a] pb-2 text-xs">
                  <span className="text-[#f0e6d2]">
                    {hud.buildMode.kind === 'tower'
                      ? `Placing ${TOWER_DEFINITIONS[hud.buildMode.type].name} — click any stone bastion plot along the maze.`
                      : `Deploying ${TRAP_DEFINITIONS[hud.buildMode.type].name} — click anywhere on the cobblestone road.`}
                  </span>
                  <button
                    onClick={onCancelBuild}
                    className="cursor-pointer text-[#e8c170] hover:underline"
                  >
                    Cancel (Esc)
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-stretch justify-between gap-2">
                {/* 5 Medieval Towers */}
                <div className="flex flex-1 flex-wrap items-stretch gap-1.5">
                  {TOWER_ORDER.map((type, idx) => {
                    const def = TOWER_DEFINITIONS[type];
                    const active =
                      hud.buildMode.kind === 'tower' && hud.buildMode.type === type;
                    const canAfford = hud.gold >= def.cost;
                    return (
                      <button
                        key={type}
                        onClick={() => onSelectBuildTower(type)}
                        className={`flex min-w-[116px] flex-1 cursor-pointer flex-col justify-between rounded-md border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'border-[#e8c170] bg-[#2a2519]'
                            : canAfford
                            ? 'border-[#272d3b] bg-[#181c26] hover:border-[#d4a24c]/60 hover:bg-[#1f2431]'
                            : 'border-[#202530] bg-[#14171f] opacity-55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span style={{ color: def.accentColor }}>
                            <TowerIcon type={type} className="h-5 w-5" />
                          </span>
                          <span className="font-mono-num text-[10px] text-[#6f6c64]">
                            [{idx + 1}]
                          </span>
                        </div>
                        <div className="mt-1.5">
                          <div className="truncate text-xs font-bold text-[#f3efe6]">
                            {def.name}
                          </div>
                          <div className="truncate text-[10px] text-[#9a958a]">{def.role}</div>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1 font-mono-num text-xs font-semibold text-[#f6d98c]">
                          <Coins className="h-3 w-3 text-[#e8c170]" />
                          <span>{def.cost}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Vertical Divider */}
                <div className="hidden w-px bg-[#2b3140] md:block" />

                {/* 3 Tactical Road Traps */}
                <div className="flex flex-wrap items-stretch gap-1.5">
                  {TRAP_ORDER.map((type, idx) => {
                    const def = TRAP_DEFINITIONS[type];
                    const active =
                      hud.buildMode.kind === 'trap' && hud.buildMode.type === type;
                    const canAfford = hud.gold >= def.cost;
                    return (
                      <button
                        key={type}
                        onClick={() => onSelectBuildTrap(type)}
                        className={`flex w-[108px] cursor-pointer flex-col justify-between rounded-md border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'border-[#67d4e8] bg-[#172830]'
                            : canAfford
                            ? 'border-[#272d3b] bg-[#161b24] hover:border-[#67d4e8]/60 hover:bg-[#1c2330]'
                            : 'border-[#202530] bg-[#14171f] opacity-55'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span style={{ color: def.accentColor }}>
                            <TrapIcon type={type} className="h-4 w-4" />
                          </span>
                          <span className="font-mono-num text-[10px] text-[#6f6c64]">
                            [{idx + 6}]
                          </span>
                        </div>
                        <div className="mt-1">
                          <div className="truncate text-xs font-semibold text-[#f3efe6]">
                            {def.name}
                          </div>
                          <div className="truncate text-[10px] text-[#8ea5b5]">{def.role}</div>
                        </div>
                        <div className="mt-1 flex items-center gap-1 font-mono-num text-xs font-semibold text-[#f6d98c]">
                          <Coins className="h-3 w-3 text-[#e8c170]" />
                          <span>{def.cost}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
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
          <div className="w-full max-w-md rounded-lg border border-[#d4a24c]/50 bg-[#141720] p-7 text-center shadow-2xl">
            <div className="text-xs font-semibold tracking-widest text-[#d4a24c]">
              {hud.phase === 'victory' ? 'CITADEL SAVED' : 'CITADEL BREACHED'}
            </div>
            <h2 className="font-display mt-2 text-3xl font-bold text-[#f6f1e6]">
              {hud.phase === 'victory' ? 'Victory at the Bastion' : 'The Gates Have Fallen'}
            </h2>
            <p className="mt-2 text-sm text-[#b5afa2]">
              {hud.phase === 'victory'
                ? 'You repelled all 15 siege waves and slew the Ancient Dread Dragons before the Royal Keep.'
                : `Your garrison held out until Wave ${hud.wave} of ${hud.totalWaves}. Reinforce the labyrinth and try again.`}
            </p>

            <div className="mt-6 grid grid-cols-3 gap-3 border-y border-[#262c3a] py-4">
              <div>
                <div className="text-[11px] text-[#9a958a]">Wave Reached</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-[#f3efe6]">
                  {hud.wave}/{hud.totalWaves}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9a958a]">Foes Slain</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-[#f3efe6]">
                  {hud.totalKills}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#9a958a]">Best Wave</div>
                <div className="font-mono-num mt-0.5 text-lg font-bold text-[#e8c170]">
                  {hud.bestWave}/{hud.totalWaves}
                </div>
              </div>
            </div>

            <button
              onClick={onStartGame}
              className="mt-6 inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#e8c170] bg-[#c9953c] px-7 py-2.5 text-sm font-bold text-[#13110e] transition-colors hover:bg-[#dba84e]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Play Again</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
