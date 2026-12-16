import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Flame,
  Infinity as InfinityIcon,
  Lock,
  LogOut,
  Map as MapIcon,
  Music,
  Pause,
  Play,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { ACHIEVEMENT_DEFINITIONS, ACHIEVEMENT_MAP } from '../game/achievements';
import {
  AIR_SPECIALIST_ORDER,
  ARMY_DEFINITIONS,
  ARMY_ORDER,
  SPLASH_ART_URL,
  SUPPORT_BUILDING_ORDER,
  TECH_ERAS,
} from '../game/armies';
import {
  canUpgradePath,
  computeTowerStats,
  getEffectiveTowerCost,
  getEffectiveTrapCost,
  getEffectiveUpgradeCost,
  getTowerEraDisplayName,
  TOWER_DEFINITIONS,
  TRAP_DEFINITIONS,
  TRAP_ORDER,
} from '../game/data';
import { DIFFICULTY_DEFINITIONS, DIFFICULTY_ORDER } from '../game/difficulty';
import { HERALDRY_PRESETS, HeraldryConfig } from '../game/heraldry';
import {
  formatDuration,
  getMapRecordSummaries,
  LeaderboardEntry,
} from '../game/leaderboard';
import { MAP_DEFINITIONS, MAP_ORDER, MapDefinition } from '../game/maps';
import {
  ArmyId,
  CameraPreset,
  ComputedTowerStats,
  DifficultyId,
  GameHUDState,
  GameMode,
  MapId,
  TargetingMode,
  TechEra,
  TowerType,
  TrapType,
} from '../game/types';
import { AchievementMedallion, AchievementsModal } from './AchievementsModal';
import { BattleLogOverlay } from './BattleLogOverlay';
import {
  CoatOfArmsShield,
  HeraldryBannerPreview,
  HeraldryCustomizerModal,
} from './HeraldryEmblem';
import { TowerIcon, TrapIcon } from './Icons';
import { LeaderboardModal } from './LeaderboardModal';

interface GameHUDProps {
  hud: GameHUDState;
  leaderboard: LeaderboardEntry[];
  onEnterSetup: () => void;
  onReturnToSplash: () => void;
  onOpenMultiplayer: () => void;
  onStartGame: () => void;
  onStartWave: () => void;
  onToggleAutoStart: (enabled: boolean) => void;
  onSetSpeed: (speed: 1 | 2 | 3) => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onSetCameraPreset: (preset: CameraPreset) => void;
  onSelectBuildTower: (type: TowerType) => void;
  onSelectBuildTrap: (type: TrapType) => void;
  onCancelBuild: () => void;
  onDeselectTower: () => void;
  onSetTargeting: (towerId: string, mode: TargetingMode) => void;
  onUpgradeTower: (path: 'A' | 'B') => void;
  onSellTower: () => void;
  onUpdateHeraldry: (config: HeraldryConfig) => void;
  onSelectMap: (mapId: MapId) => void;
  onSelectArmy: (armyId: ArmyId) => void;
  onSelectDifficulty: (difficulty: DifficultyId) => void;
  onSetGameMode: (mode: GameMode) => void;
  onContinueEndless: () => void;
  onAdvanceTechEra: () => void;
  onTriggerArmyAbility: () => void;
  onReturnToTitle: () => void;
  onClearLeaderboard: () => void;
  onClearAchievements: () => void;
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

const ABILITY_SHORT_LABELS: Record<ArmyId, string> = {
  iron_crown: 'Barrage',
  aether_order: 'Tempest',
  crimson_horde: 'Cataclysm',
};

/** Computes crisp live before -> after stat deltas for Tower & Building upgrade previews */
function buildUpgradeDeltas(
  cur: ComputedTowerStats,
  next: ComputedTowerStats
): Array<{ label: string; highlight?: 'gold' | 'green' | 'sky' }> {
  const deltas: Array<{ label: string; highlight?: 'gold' | 'green' | 'sky' }> = [];

  if (cur.isEconomyBuilding) {
    if (next.goldPerSec > cur.goldPerSec + 0.05) {
      deltas.push({
        label: `Income +${cur.goldPerSec} → +${next.goldPerSec}g/s`,
        highlight: 'green',
      });
    }
    if (next.waveInterestPct > cur.waveInterestPct + 0.005) {
      deltas.push({
        label: `Wave Mint +${Math.round(next.waveInterestPct * 100)}%`,
        highlight: 'gold',
      });
    }
    if (next.supportGoldOnHit > cur.supportGoldOnHit) {
      deltas.push({
        label: `Aura +${next.supportGoldOnHit}g/hit`,
        highlight: 'gold',
      });
    }
    if (next.range > cur.range + 0.15) {
      deltas.push({
        label: `Aura ${cur.range} → ${next.range}m`,
        highlight: 'sky',
      });
    }
    return deltas.slice(0, 4);
  }

  if (cur.isSupportBuilding) {
    if (next.range > cur.range + 0.15) {
      deltas.push({ label: `Aura ${cur.range} → ${next.range}m`, highlight: 'sky' });
    }
    if (next.supportRangePct > cur.supportRangePct + 0.005) {
      deltas.push({
        label: `+${Math.round(cur.supportRangePct * 100)}% → +${Math.round(
          next.supportRangePct * 100
        )}% RNG`,
        highlight: 'green',
      });
    }
    if (next.supportDamagePct > cur.supportDamagePct + 0.005) {
      deltas.push({
        label: `+${Math.round(cur.supportDamagePct * 100)}% → +${Math.round(
          next.supportDamagePct * 100
        )}% DMG`,
        highlight: 'gold',
      });
    }
    if (next.supportFireRatePct > cur.supportFireRatePct + 0.005) {
      deltas.push({
        label: `+${Math.round(cur.supportFireRatePct * 100)}% → +${Math.round(
          next.supportFireRatePct * 100
        )}% SPD`,
        highlight: 'sky',
      });
    }
    if (next.supportGrantAntiAir && !cur.supportGrantAntiAir) {
      deltas.push({ label: 'Grants Anti-Air', highlight: 'sky' });
    }
    if (next.supportArmorShred > cur.supportArmorShred + 0.01) {
      deltas.push({
        label: `Aura Shred +${Math.round(next.supportArmorShred * 100)}%`,
        highlight: 'gold',
      });
    }
    if (next.supportCritBonus > cur.supportCritBonus + 0.01) {
      deltas.push({
        label: `Aura Crit +${Math.round(next.supportCritBonus * 100)}%`,
        highlight: 'gold',
      });
    }
    return deltas.slice(0, 4);
  }

  // Combat Towers
  if (next.damage > cur.damage) {
    deltas.push({
      label: `DMG ${cur.damage} → ${next.damage}`,
      highlight: 'gold',
    });
  }
  if (next.range > cur.range + 0.15) {
    deltas.push({
      label: `RNG ${cur.range} → ${next.range}m`,
      highlight: 'green',
    });
  }
  if (next.fireRate > cur.fireRate + 0.04) {
    deltas.push({
      label: `SPD ${cur.fireRate} → ${next.fireRate}/s`,
      highlight: 'sky',
    });
  }
  if (next.splashRadius > cur.splashRadius + 0.15) {
    deltas.push({ label: `Splash ${next.splashRadius.toFixed(1)}m`, highlight: 'gold' });
  }
  if (next.chainCount > cur.chainCount) {
    deltas.push({ label: `Chains ${next.chainCount}`, highlight: 'sky' });
  }
  if (next.multiShot > cur.multiShot) {
    deltas.push({ label: `Volley ×${next.multiShot}`, highlight: 'gold' });
  }
  if (next.canHitAir && !cur.canHitAir) {
    deltas.push({ label: '+Anti-Air', highlight: 'sky' });
  }
  if (next.critChance > cur.critChance + 0.02) {
    deltas.push({ label: `Crit ${Math.round(next.critChance * 100)}%`, highlight: 'gold' });
  }
  if (next.armorShred > cur.armorShred + 0.03) {
    deltas.push({ label: `Shred ${Math.round(next.armorShred * 100)}%`, highlight: 'gold' });
  }
  if (next.slowAmount > cur.slowAmount + 0.02) {
    deltas.push({ label: `Slow ${Math.round(next.slowAmount * 100)}%`, highlight: 'sky' });
  }
  if (next.stunChance > cur.stunChance + 0.02) {
    deltas.push({ label: `Stun ${Math.round(next.stunChance * 100)}%`, highlight: 'gold' });
  }
  if ((next.bonusVsBoss ?? 1) > (cur.bonusVsBoss ?? 1) + 0.05) {
    deltas.push({
      label: `Boss ×${(next.bonusVsBoss ?? 1).toFixed(2).replace(/\.00$/, '')}`,
      highlight: 'gold',
    });
  }
  if ((next.bonusVsLightAir ?? 1) > (cur.bonusVsLightAir ?? 1) + 0.05) {
    deltas.push({
      label: `Air Swarm ×${(next.bonusVsLightAir ?? 1).toFixed(2).replace(/\.00$/, '')}`,
      highlight: 'sky',
    });
  }
  if ((next.bonusVsArmored ?? 1) > (cur.bonusVsArmored ?? 1) + 0.05) {
    deltas.push({
      label: `Armored ×${(next.bonusVsArmored ?? 1).toFixed(2).replace(/\.00$/, '')}`,
      highlight: 'gold',
    });
  }
  if (next.burnDps > cur.burnDps + 1) {
    deltas.push({ label: `Burn ${next.burnDps}/s`, highlight: 'gold' });
  }
  if (next.poisonDps > cur.poisonDps + 1) {
    deltas.push({ label: `Venom ${next.poisonDps}/s`, highlight: 'green' });
  }
  return deltas.slice(0, 4);
}

/** Hammered antique-bronze corner rivets for authentic Age of Empires panel framing */
const CornerRivets: React.FC = () => (
  <>
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-1 left-1 h-1.5 w-1.5 rounded-full border border-[#3a2811] bg-[#c99d4e]"
    />
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-1 right-1 h-1.5 w-1.5 rounded-full border border-[#3a2811] bg-[#c99d4e]"
    />
    <span
      aria-hidden="true"
      className="pointer-events-none absolute bottom-1 left-1 h-1.5 w-1.5 rounded-full border border-[#3a2811] bg-[#c99d4e]"
    />
    <span
      aria-hidden="true"
      className="pointer-events-none absolute right-1 bottom-1 h-1.5 w-1.5 rounded-full border border-[#3a2811] bg-[#c99d4e]"
    />
  </>
);

/** Tactical parchment/iron mini-map rendering the actual 3D labyrinth path & moat */
const MapMiniPreview: React.FC<{ mapDef: MapDefinition; active: boolean }> = ({
  mapDef,
  active,
}) => {
  const sx = (x: number) => ((x + 33) / 67) * 112 + 4;
  const sz = (z: number) => ((z + 20) / 40) * 58 + 4;

  const pathPoints = mapDef.waypoints
    .map(([x, z]) => `${sx(x).toFixed(1)},${sz(z).toFixed(1)}`)
    .join(' ');

  const moatPoints: string[] = [];
  for (let z = -20; z <= 20; z += 4) {
    const mx = 23.2 + Math.sin(z * 0.09) * 1.1;
    moatPoints.push(`${sx(mx).toFixed(1)},${sz(z).toFixed(1)}`);
  }

  const [px, pz] = mapDef.waypoints[0];
  const bgFill =
    mapDef.id === 'frostpeak_pass'
      ? '#1b2b38'
      : mapDef.id === 'ashen_caldera'
      ? '#261715'
      : '#1c2818';
  const moatStroke =
    mapDef.id === 'frostpeak_pass'
      ? '#6ec4e8'
      : mapDef.id === 'ashen_caldera'
      ? '#e8581e'
      : '#2e7ba3';
  const roadStroke =
    mapDef.id === 'frostpeak_pass'
      ? '#cbd9e6'
      : mapDef.id === 'ashen_caldera'
      ? '#b89b88'
      : '#d9c8a9';
  const portalFill =
    mapDef.id === 'frostpeak_pass'
      ? '#5cc8ff'
      : mapDef.id === 'ashen_caldera'
      ? '#ff6a2b'
      : '#e33b54';

  return (
    <svg
      viewBox="0 0 120 66"
      className="h-12 w-full rounded-xs border border-[#3a2c1b]"
      style={{ background: bgFill }}
      aria-hidden="true"
    >
      <path
        d="M 30 0 V 66 M 60 0 V 66 M 90 0 V 66 M 0 22 H 120 M 0 44 H 120"
        stroke="rgba(255,255,255,0.05)"
        strokeWidth="0.6"
      />
      <polyline
        points={moatPoints.join(' ')}
        fill="none"
        stroke={moatStroke}
        strokeWidth="4.8"
        strokeLinecap="round"
        opacity="0.72"
      />
      <polyline
        points={pathPoints}
        fill="none"
        stroke="#0e0c0a"
        strokeWidth="4.4"
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
      <polyline
        points={pathPoints}
        fill="none"
        stroke={active ? '#f5dca4' : roadStroke}
        strokeWidth="2.4"
        strokeLinejoin="miter"
        strokeLinecap="square"
      />
      <circle cx={sx(px)} cy={sz(pz)} r="3.2" fill={portalFill} stroke="#140d09" strokeWidth="1" />
      <rect
        x={sx(27.5) - 4.2}
        y={sz(4) - 5}
        width="8.4"
        height="10"
        rx="1"
        fill="#d9ad54"
        stroke="#21160b"
        strokeWidth="1"
      />
    </svg>
  );
};

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  leaderboard,
  onEnterSetup,
  onReturnToSplash,
  onOpenMultiplayer,
  onStartGame,
  onStartWave,
  onToggleAutoStart,
  onSetSpeed,
  onTogglePause,
  onToggleMute,
  onToggleMusic,
  onSetCameraPreset,
  onSelectBuildTower,
  onSelectBuildTrap,
  onCancelBuild,
  onDeselectTower,
  onSetTargeting,
  onUpgradeTower,
  onSellTower,
  onUpdateHeraldry,
  onSelectMap,
  onSelectArmy,
  onSelectDifficulty,
  onSetGameMode,
  onContinueEndless,
  onAdvanceTechEra,
  onTriggerArmyAbility,
  onReturnToTitle,
  onClearLeaderboard,
  onClearAchievements,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [heraldryOpen, setHeraldryOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [quitConfirmOpen, setQuitConfirmOpen] = useState(false);

  const activeMap = MAP_DEFINITIONS[hud.mapId] || MAP_DEFINITIONS.highland_keep;
  const activeArmy = ARMY_DEFINITIONS[hud.armyId] || ARMY_DEFINITIONS.iron_crown;
  const activeDiff = DIFFICULTY_DEFINITIONS[hud.difficulty] || DIFFICULTY_DEFINITIONS.commander;
  const activeEra = TECH_ERAS[hud.techEra] || TECH_ERAS[1];
  const nextEra = hud.techEra < 4 ? TECH_ERAS[(hud.techEra + 1) as TechEra] : null;
  const mapSummaries = useMemo(() => getMapRecordSummaries(leaderboard), [leaderboard]);
  const totalVictories = useMemo(
    () => leaderboard.filter((e) => e.outcome === 'victory').length,
    [leaderboard]
  );
  const earnedHonorsCount = useMemo(
    () => Object.keys(hud.unlockedAchievements).length,
    [hud.unlockedAchievements]
  );
  const totalHonorsCount = ACHIEVEMENT_DEFINITIONS.length;

  useEffect(() => {
    if (hud.phase !== 'playing' && quitConfirmOpen) {
      setQuitConfirmOpen(false);
    }
  }, [hud.phase, quitConfirmOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && quitConfirmOpen) {
        setQuitConfirmOpen(false);
        return;
      }
      if (e.key === 'Escape' && achievementsOpen) {
        setAchievementsOpen(false);
        return;
      }
      if (e.key === 'Escape' && leaderboardOpen) {
        setLeaderboardOpen(false);
        return;
      }
      if (e.key === 'Escape' && heraldryOpen) {
        setHeraldryOpen(false);
        return;
      }
      if (
        hud.phase !== 'playing' ||
        heraldryOpen ||
        leaderboardOpen ||
        achievementsOpen ||
        quitConfirmOpen
      )
        return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase, heraldryOpen, leaderboardOpen, achievementsOpen]);

  useEffect(() => {
    if (hud.selectedTower) {
      setDockCollapsed(false);
    }
  }, [hud.selectedTower]);

  const houseLabel = hud.heraldry.houseName.trim() || 'House Ironhold';

  // =========================================================================
  // 0. FULL-BLEED MAIN MENU SPLASH SCREEN
  // =========================================================================
  if (hud.phase === 'splash') {
    return (
      <div className="pointer-events-auto fixed inset-0 z-30 flex flex-col justify-between overflow-hidden bg-[#120d09] p-5 md:p-10">
        {/* Full-bleed AAA Siege Key Art */}
        <img
          src={SPLASH_ART_URL}
          alt="Medieval fortress under siege by a dread dragon at dusk"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
        />

        {/* Asymmetric obsidian-and-ember vignette so key art breathes on the right while typography pops on the left */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(100deg, rgba(11,8,6,0.92) 0%, rgba(14,10,7,0.74) 38%, rgba(14,10,7,0.22) 72%, rgba(11,8,6,0.52) 100%), linear-gradient(180deg, rgba(11,8,6,0.68) 0%, rgba(11,8,6,0.08) 32%, rgba(11,8,6,0.84) 100%)',
          }}
        />

        {/* Top Bar: House Heraldry + Records */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setHeraldryOpen(true)}
            title="Customize House Coat of Arms"
            className="aoe-plate flex cursor-pointer items-center gap-2 rounded-xs px-3 py-1.5 transition-colors hover:border-[#b58d4b]"
          >
            <CoatOfArmsShield config={hud.heraldry} className="h-5 w-4 shrink-0" />
            <span className="max-w-[180px] truncate text-xs font-semibold text-[#f2dfb6]">
              {houseLabel}
            </span>
            <span className="text-[#6b5535]" aria-hidden="true">
              ·
            </span>
            <span className="text-[11px] font-medium text-[#cbb894]">Customize Arms</span>
          </button>

          <div className="flex items-center gap-2">
            {hud.bestWave > 0 && (
              <div className="aoe-plate hidden rounded-xs px-3 py-1.5 text-xs text-[#cbb894] whitespace-nowrap sm:block">
                Best Wave{' '}
                <span className="font-mono-num font-bold text-[#f4d793] tabular-nums">
                  {hud.bestWave}/{hud.totalWaves}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setAchievementsOpen(true)}
              className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-semibold text-[#f2dfb6] transition-colors whitespace-nowrap"
            >
              <Award className="h-3.5 w-3.5 text-[#e6b95c]" />
              <span>Honors</span>
              <span className="font-mono-num text-[11px] font-normal text-[#cbb894] tabular-nums">
                · {earnedHonorsCount}/{totalHonorsCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setLeaderboardOpen(true)}
              className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-semibold text-[#f2dfb6] transition-colors whitespace-nowrap"
            >
              <Trophy className="h-3.5 w-3.5 text-[#e6b95c]" />
              <span>Leaderboard</span>
              {totalVictories > 0 && (
                <span className="font-mono-num text-[11px] font-normal text-[#cbb894] tabular-nums">
                  · {totalVictories} {totalVictories === 1 ? 'Win' : 'Wins'}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onToggleMusic}
              title={hud.musicEnabled ? 'Pause Medieval Soundtrack' : 'Play Medieval Soundtrack'}
              className={`aoe-slot flex cursor-pointer items-center gap-1 rounded-xs px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                hud.musicEnabled ? 'text-[#f4d793]' : 'text-[#8c7b62]'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Lower-Left Hero Monument & Launch Actions */}
        <div className="relative z-10 my-auto max-w-2xl pt-8 pb-4">
          <div className="flex items-center gap-2.5 text-xs font-semibold tracking-widest text-[#e5ba62] uppercase">
            <span>Siege Defense Campaign</span>
            <span className="text-[#7d5f32]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#d4c2a3]">{activeArmy.name}</span>
          </div>

          <h1
            className="font-display mt-2 text-4xl font-bold tracking-wide text-[#faf0d9] sm:text-6xl"
            style={{
              textWrap: 'balance',
              textShadow: '0 4px 18px rgba(0,0,0,0.92), 0 1px 0 rgba(212,162,76,0.35)',
            }}
          >
            Bastion of Iron
          </h1>

          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#ddd0b8] sm:text-base">
            Command one of three distinct warhosts, construct gold mines and arcane war beacons,
            and advance through four ages of warfare to modernize your defenses against fifteen
            relentless siege waves.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onEnterSetup}
              className="aoe-btn-gold font-display cursor-pointer rounded-xs px-8 py-3 text-sm font-bold tracking-wider uppercase transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
            >
              Play Campaign
            </button>

            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="aoe-slot font-display flex cursor-pointer items-center gap-2 rounded-xs border-[#c49244] bg-[#2a1d11] px-6 py-3 text-sm font-bold tracking-wider text-[#fae09e] uppercase transition-transform duration-150 hover:scale-[1.02] hover:border-[#f4d48c] active:scale-[0.98]"
            >
              <Users className="h-4 w-4 text-[#e6b95c]" />
              <span>1v1 Multiplayer</span>
            </button>

            <button
              type="button"
              onClick={() => setHeraldryOpen(true)}
              className="aoe-slot font-display flex cursor-pointer items-center gap-2 rounded-xs px-5 py-3 text-xs font-bold tracking-wider text-[#f3e3c2] uppercase"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#d4a652]" />
              <span>Customize Arms</span>
            </button>

            <button
              type="button"
              onClick={() => setLeaderboardOpen(true)}
              className="aoe-slot font-display flex cursor-pointer items-center gap-2 rounded-xs px-5 py-3 text-xs font-bold tracking-wider text-[#f3e3c2] uppercase"
            >
              <Trophy className="h-3.5 w-3.5 text-[#e6b95c]" />
              <span>Hall of Chronicles</span>
            </button>
          </div>
        </div>

        {/* Bottom Unboxed Editorial Metadata Strip */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[#8a6a38]/35 pt-3 text-xs font-medium text-[#cbb894]">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="text-[#f2dfb6]">3 Rival Armies</span>
            <span className="text-[#7d5f32]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#f2dfb6]">4 Difficulty Levels</span>
            <span className="text-[#7d5f32]" aria-hidden="true">
              ·
            </span>
            <span>Air-Only AA Specialists</span>
            <span className="text-[#7d5f32]" aria-hidden="true">
              ·
            </span>
            <span>1v1 Room Code Battles</span>
            <span className="text-[#7d5f32]" aria-hidden="true">
              ·
            </span>
            <span>20-Wave Campaign &amp; Endless Mode</span>
          </div>

          <span className="text-[11px] text-[#a79579]">
            House Banner &amp; Campaign Records saved locally
          </span>
        </div>

        {heraldryOpen && (
          <HeraldryCustomizerModal
            config={hud.heraldry}
            onChange={onUpdateHeraldry}
            onClose={() => setHeraldryOpen(false)}
          />
        )}

        {leaderboardOpen && (
          <LeaderboardModal
            entries={leaderboard}
            initialMapFilter={hud.mapId}
            onClearRecords={onClearLeaderboard}
            onClose={() => setLeaderboardOpen(false)}
          />
        )}

        {achievementsOpen && (
          <AchievementsModal
            unlocked={hud.unlockedAchievements}
            onClearAchievements={onClearAchievements}
            onClose={() => setAchievementsOpen(false)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // 1. CAMPAIGN SETUP OVERLAY (ARMY + MAP + HERALDRY OVER LIVE 3D WORLD)
  // =========================================================================
  if (hud.phase === 'title') {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-6">
        <div
          className="pointer-events-none fixed inset-0 -z-10"
          style={{
            background:
              'linear-gradient(180deg, rgba(14,11,8,0.62) 0%, rgba(14,11,8,0.06) 36%, rgba(14,11,8,0.90) 100%)',
          }}
        />

        {/* Top Navigation Bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onReturnToSplash}
              className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-semibold text-[#efe0be] transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#d4a652]" />
              <span>Main Menu</span>
            </button>

            <button
              type="button"
              onClick={() => setHeraldryOpen(true)}
              title="Customize Coat of Arms"
              className="aoe-plate flex cursor-pointer items-center gap-2 rounded-xs px-3 py-1.5 transition-colors hover:border-[#b58d4b]"
            >
              <CoatOfArmsShield config={hud.heraldry} className="h-5 w-4 shrink-0" />
              <span className="font-display hidden text-xs font-bold tracking-wide text-[#f2dfb6] sm:inline whitespace-nowrap">
                Bastion of Iron
              </span>
              <span className="hidden text-[#6b5535] sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="max-w-[150px] truncate text-xs font-medium text-[#cbb894]">
                {houseLabel}
              </span>
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            {hud.bestEndlessWave > 0 ? (
              <div className="aoe-plate hidden rounded-xs px-3 py-1.5 text-xs text-[#cbb894] whitespace-nowrap sm:block">
                Best Endless{' '}
                <span className="font-mono-num font-bold text-[#f4d793] tabular-nums">
                  Wave {hud.bestEndlessWave}
                </span>
              </div>
            ) : (
              hud.bestWave > 0 && (
                <div className="aoe-plate hidden rounded-xs px-3 py-1.5 text-xs text-[#cbb894] whitespace-nowrap sm:block">
                  Best Wave{' '}
                  <span className="font-mono-num font-bold text-[#f4d793] tabular-nums">
                    {hud.bestWave}/{hud.totalWaves}
                  </span>
                </div>
              )
            )}

            <button
              type="button"
              onClick={() => setAchievementsOpen(true)}
              className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-semibold text-[#f2dfb6] transition-colors whitespace-nowrap"
            >
              <Award className="h-3.5 w-3.5 text-[#e6b95c]" />
              <span>Honors</span>
              <span className="font-mono-num text-[11px] font-normal text-[#cbb894] tabular-nums">
                · {earnedHonorsCount}/{totalHonorsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setLeaderboardOpen(true)}
              className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-semibold text-[#f2dfb6] transition-colors whitespace-nowrap"
            >
              <Trophy className="h-3.5 w-3.5 text-[#e6b95c]" />
              <span>Leaderboard</span>
              {totalVictories > 0 && (
                <span className="font-mono-num text-[11px] font-normal text-[#cbb894] tabular-nums">
                  · {totalVictories} {totalVictories === 1 ? 'Win' : 'Wins'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              title={hud.musicEnabled ? 'Pause Medieval Soundtrack' : 'Play Medieval Soundtrack'}
              className={`aoe-slot cursor-pointer rounded-xs p-1.5 transition-colors ${
                hud.musicEnabled ? 'text-[#f4d793]' : 'text-[#8c7b62]'
              }`}
            >
              <Music className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Campaign War Council Panel */}
        <div className="pointer-events-auto mx-auto mb-1 w-full max-w-5xl">
          <div className="aoe-banner relative max-h-[82vh] overflow-y-auto rounded-xs p-3.5 md:p-4">
            <CornerRivets />

            <div className="flex flex-col gap-3">
              {/* Step 1: Choose Your Army (3 Rival Factions with Unique Towers & Abilities) */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#b5a07c]">
                  <span>1. Choose Your Warhost · 3 Armies</span>
                  <span style={{ color: activeArmy.accentHex }}>{activeArmy.name}</span>
                </div>
                <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                  {ARMY_ORDER.map((id) => {
                    const army = ARMY_DEFINITIONS[id];
                    const selected = hud.armyId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectArmy(id)}
                        className={`group flex cursor-pointer flex-col overflow-hidden rounded-xs text-left transition-all ${
                          selected ? 'aoe-slot-active' : 'aoe-slot'
                        }`}
                      >
                        <div className="relative h-20 w-full overflow-hidden border-b border-[#3d2e1c] bg-[#14100b]">
                          <img
                            src={army.imageUrl}
                            alt={army.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(180deg, rgba(12,9,7,0.08) 0%, rgba(12,9,7,0.88) 100%)',
                            }}
                          />
                          <div className="absolute right-2 bottom-1.5 left-2 flex items-baseline justify-between gap-2">
                            <span className="font-display truncate text-xs font-bold text-[#f9edd3]">
                              {army.name}
                            </span>
                            <span
                              className="shrink-0 text-[10px] font-semibold"
                              style={{ color: army.accentHex }}
                            >
                              {army.epithet}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-1 flex-col justify-between gap-1 p-2">
                          <div className="text-[10px] leading-snug text-[#d4c4a8]">
                            <span className="font-semibold text-[#f3dfba]">
                              {army.passiveName}:
                            </span>{' '}
                            {army.passiveSummary}
                          </div>
                          <div className="truncate text-[10px] text-[#b4a182]">
                            <span className="font-semibold" style={{ color: army.accentHex }}>
                              Ability:
                            </span>{' '}
                            {army.abilityName}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Choose Battlefield & Heraldry */}
              <div className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-[1fr_210px]">
                {/* 3-Map Selector */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#b5a07c]">
                    <span>2. Choose Battlefield · 3 Realms</span>
                    <span className="text-[#e6bd64]">{activeMap.name}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {MAP_ORDER.map((id) => {
                      const mapDef = MAP_DEFINITIONS[id];
                      const summary = mapSummaries[id];
                      const active = hud.mapId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectMap(id)}
                          className={`group flex cursor-pointer flex-col overflow-hidden rounded-xs text-left transition-all ${
                            active ? 'aoe-slot-active' : 'aoe-slot'
                          }`}
                        >
                          {/* Full-bleed AAA Map Painting + Subtle Tactical Route Inset */}
                          <div className="relative h-24 w-full overflow-hidden border-b border-[#3d2e1c] bg-[#14100b]">
                            <img
                              src={mapDef.imageUrl}
                              alt={`${mapDef.name} — ${mapDef.region}`}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0"
                              style={{
                                background:
                                  'linear-gradient(180deg, rgba(11,8,6,0.12) 0%, rgba(11,8,6,0.22) 48%, rgba(11,8,6,0.92) 100%)',
                              }}
                            />
                            {/* Compact Tactical Route Inset (Top-Right) */}
                            <div className="pointer-events-none absolute top-1.5 right-1.5 w-14 opacity-85 shadow-md">
                              <MapMiniPreview mapDef={mapDef} active={active} />
                            </div>
                            <div className="absolute right-2 bottom-1.5 left-2 flex items-baseline justify-between gap-1.5">
                              <span className="font-display truncate text-xs font-bold text-[#faf0d9]">
                                {mapDef.name}
                              </span>
                              <span
                                className="shrink-0 text-[10px] font-semibold"
                                style={{ color: mapDef.accentHex }}
                              >
                                {mapDef.difficulty}
                              </span>
                            </div>
                          </div>

                          <div className="truncate px-2 py-1.5 text-[10px] text-[#c2b194]">
                            {summary.bestScore !== null ? (
                              <span className="font-mono-num tabular-nums">
                                Best {summary.bestScore.toLocaleString()}
                                {summary.bestTimeSec !== null
                                  ? ` · ${formatDuration(summary.bestTimeSec)}`
                                  : ''}
                              </span>
                            ) : (
                              mapDef.region
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Compact House Heraldry & Quick Presets */}
                <div className="aoe-plate flex flex-col justify-between rounded-xs p-2">
                  <div className="flex items-center gap-2">
                    <HeraldryBannerPreview
                      config={hud.heraldry}
                      className="h-12 w-9 shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.75)]"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold tracking-wider text-[#a69273]">
                        House Banner
                      </div>
                      <div className="font-display truncate text-xs font-bold text-[#f6e6c4]">
                        {houseLabel}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 grid grid-cols-6 gap-1">
                    {HERALDRY_PRESETS.map((preset) => {
                      const active =
                        hud.heraldry.division === preset.config.division &&
                        hud.heraldry.charge === preset.config.charge &&
                        hud.heraldry.primaryColor === preset.config.primaryColor &&
                        hud.heraldry.secondaryColor === preset.config.secondaryColor;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onUpdateHeraldry({ ...preset.config })}
                          title={`Select ${preset.config.houseName}`}
                          className={`flex cursor-pointer items-center justify-center rounded-xs p-1 transition-colors ${
                            active ? 'aoe-slot-active' : 'aoe-slot'
                          }`}
                        >
                          <CoatOfArmsShield config={preset.config} className="h-4 w-3.5" />
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setHeraldryOpen(true)}
                    className="aoe-slot mt-2 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xs px-2 py-1 text-[11px] font-semibold text-[#e6c98e] whitespace-nowrap"
                  >
                    <SlidersHorizontal className="h-3 w-3 text-[#d4a652]" />
                    <span>Customize Arms</span>
                  </button>
                </div>
              </div>

              {/* Step 3: Difficulty Selection (Recruit, Commander, Warlord, Nightmare) */}
              <div className="flex flex-col gap-1.5 border-t border-[#4a371e] pt-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold tracking-wider text-[#b5a07c]">
                  <span>3. Choose Siege Difficulty</span>
                  <span className="font-mono-num text-[11px] font-medium text-[#d4c4a8] tabular-nums">
                    <strong style={{ color: activeDiff.accentHex }}>{activeDiff.name}</strong> ·{' '}
                    {activeDiff.startGold}g Start · {activeDiff.startLives} Lives ·{' '}
                    {Math.round(activeDiff.enemyHpMult * 100)}% Foe HP · {activeDiff.scoreMult}× Score
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {DIFFICULTY_ORDER.map((id) => {
                    const d = DIFFICULTY_DEFINITIONS[id];
                    const selected = hud.difficulty === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectDifficulty(id)}
                        title={d.description}
                        className={`flex cursor-pointer flex-col rounded-xs px-2.5 py-1.5 text-left transition-all ${
                          selected ? 'aoe-slot-active' : 'aoe-slot'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-1">
                          <span
                            className="font-display text-xs font-bold"
                            style={{ color: selected ? '#faf0d9' : d.accentHex }}
                          >
                            {d.name}
                          </span>
                          <span className="font-mono-num text-[10px] font-semibold text-[#cbb894] tabular-nums">
                            {d.scoreMult}×
                          </span>
                        </div>
                        <div className="font-mono-num mt-0.5 truncate text-[10px] text-[#b4a182] tabular-nums">
                          {d.startGold}g · {d.startLives} HP · {Math.round(d.enemyHpMult * 100)}% Foes
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Launch Row: Mode Switch (Campaign vs Endless) + 1v1 Multiplayer + Start Battle */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#4a371e] pt-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  {/* Interactive Mode Segmented Switch */}
                  <div className="aoe-plate flex items-center gap-0.5 rounded-xs p-0.5">
                    <button
                      type="button"
                      onClick={() => onSetGameMode('campaign')}
                      className={`cursor-pointer rounded-xs px-3 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                        hud.gameMode === 'campaign'
                          ? 'bg-[#b38232] text-[#140f08]'
                          : 'text-[#b5a284] hover:text-[#f5e7ca]'
                      }`}
                    >
                      Campaign · 20 Waves
                    </button>
                    <button
                      type="button"
                      onClick={() => onSetGameMode('endless')}
                      className={`flex cursor-pointer items-center gap-1 rounded-xs px-3 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                        hud.gameMode === 'endless'
                          ? 'bg-[#b38232] text-[#140f08]'
                          : 'text-[#b5a284] hover:text-[#f5e7ca]'
                      }`}
                    >
                      <InfinityIcon className="h-3.5 w-3.5" />
                      <span>Endless Siege</span>
                    </button>
                  </div>

                  <div className="hidden flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium text-[#b9a788] xl:flex">
                    <span className="font-semibold" style={{ color: activeArmy.accentHex }}>
                      {activeArmy.name}
                    </span>
                    <span className="text-[#7d5f32]" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-[#e5d2ad]">{activeMap.name}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenMultiplayer}
                    className="aoe-slot font-display flex cursor-pointer items-center gap-1.5 rounded-xs border-[#b58d4b] px-4 py-2 text-xs font-bold tracking-wider text-[#fae09e] uppercase transition-colors hover:border-[#f4d48c]"
                  >
                    <Users className="h-3.5 w-3.5 text-[#e6b95c]" />
                    <span>1v1 Duel</span>
                  </button>

                  <button
                    type="button"
                    onClick={onStartGame}
                    className="aoe-btn-gold font-display cursor-pointer rounded-xs px-8 py-2 text-sm font-bold tracking-wider uppercase transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
                  >
                    {hud.gameMode === 'endless' ? 'Start Endless' : 'Start Battle'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {heraldryOpen && (
          <HeraldryCustomizerModal
            config={hud.heraldry}
            onChange={onUpdateHeraldry}
            onClose={() => setHeraldryOpen(false)}
          />
        )}

        {leaderboardOpen && (
          <LeaderboardModal
            entries={leaderboard}
            initialMapFilter={hud.mapId}
            onClearRecords={onClearLeaderboard}
            onClose={() => setLeaderboardOpen(false)}
          />
        )}

        {achievementsOpen && (
          <AchievementsModal
            unlocked={hud.unlockedAchievements}
            onClearAchievements={onClearAchievements}
            onClose={() => setAchievementsOpen(false)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // 2. IN-GAME BATTLE HUD
  // =========================================================================
  const selectedTower = hud.selectedTower;
  const selectedDef = selectedTower ? TOWER_DEFINITIONS[selectedTower.type] : null;
  const sellRefund = selectedTower ? Math.round(selectedTower.totalInvested * 0.75) : 0;
  const integrityPct = Math.max(0, Math.min(100, (hud.lives / Math.max(1, hud.maxLives)) * 100));

  const nextEraWaveUnlocked = nextEra ? hud.wave >= nextEra.unlockWave : false;
  const canAdvanceEra = Boolean(nextEra && nextEraWaveUnlocked && hud.gold >= nextEra.cost);
  const abilityReady = hud.abilityCooldown <= 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* ===================================================================== */}
      {/* AGE OF EMPIRES STYLE TOP RESOURCE, TECH ERA & SIEGE COMMAND RIBBON    */}
      {/* ===================================================================== */}
      <header className="aoe-bar pointer-events-auto flex w-full flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 text-[#efe5cf]">
        {/* Left: House Crest + Integrity + Gold (+g/s) + Wave + Tech Age + Army Ability */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setHeraldryOpen(true)}
            title={`Customize Coat of Arms (${houseLabel} · ${activeArmy.name})`}
            className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-2 py-0.5 transition-colors shrink-0"
          >
            <CoatOfArmsShield config={hud.heraldry} className="h-5 w-4 shrink-0" />
            <span className="font-display hidden max-w-[110px] truncate text-xs font-bold tracking-wide text-[#e8c37a] 2xl:inline whitespace-nowrap">
              {activeArmy.shortName}
            </span>
          </button>

          {/* Citadel Integrity Plate */}
          <div
            className="aoe-plate flex items-center gap-1.5 rounded-xs px-2 py-1 whitespace-nowrap"
            title="Citadel Gate Integrity"
          >
            <Shield className="h-3.5 w-3.5 text-[#cc413b] shrink-0" />
            <div className="hidden h-1.5 w-10 overflow-hidden rounded-xs border border-[#3c2d19] bg-[#1a0d0c] md:block">
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${integrityPct}%`,
                  background: 'linear-gradient(90deg, #8c1e1a 0%, #d4423b 100%)',
                }}
              />
            </div>
            <span className="font-mono-num text-xs font-bold text-[#f3e6cc] tabular-nums">
              {hud.lives}
              <span className="text-[#8e7d62]">/{hud.maxLives}</span>
            </span>
          </div>

          {/* Treasury Gold Plate + Passive Gold Mine Rate */}
          <div
            className="aoe-plate flex items-center gap-1.5 rounded-xs px-2 py-1 whitespace-nowrap"
            title={
              hud.goldPerSec > 0
                ? `Royal Treasury Gold · Generating +${hud.goldPerSec}g/s from Gold Mines`
                : 'Royal Treasury Gold — Build a Gold Mine (Key 8) for passive income'
            }
          >
            <Coins className="h-3.5 w-3.5 text-[#e6b95c] shrink-0" />
            <span className="font-mono-num text-xs font-bold text-[#f7da92] tabular-nums">
              {hud.gold}
            </span>
            {hud.goldPerSec > 0 && (
              <span className="font-mono-num text-[11px] font-semibold text-[#9be084] tabular-nums">
                +{hud.goldPerSec}/s
              </span>
            )}
          </div>

          {/* Siege Wave Plate (Campaign 20-Wave, Endless, or 1v1 Duel) */}
          <div
            className="aoe-plate flex items-center gap-1.5 rounded-xs px-2 py-1 whitespace-nowrap"
            title={
              hud.gameMode === 'multiplayer'
                ? '1v1 Siege Duel Round'
                : hud.gameMode === 'endless'
                ? `Endless Siege · ${activeDiff.name}`
                : `Campaign · ${activeDiff.name}`
            }
          >
            {hud.gameMode === 'endless' ? (
              <InfinityIcon className="h-3.5 w-3.5 text-[#f0b84d] shrink-0" />
            ) : (
              <Swords className="h-3.5 w-3.5 text-[#b5a489] shrink-0" />
            )}
            <span className="font-mono-num text-xs font-bold text-[#f3e6cc] tabular-nums">
              {hud.gameMode === 'multiplayer' ? `R${hud.wave}` : `W${hud.wave}`}
              {hud.gameMode === 'campaign' ? (
                <span className="text-[#8e7d62]">/{hud.totalWaves}</span>
              ) : hud.gameMode === 'endless' ? (
                <span className="ml-1 font-sans text-[10px] font-semibold text-[#e8b95c]">
                  Endless
                </span>
              ) : (
                <span className="ml-1 font-sans text-[10px] font-semibold text-[#f08a3c]">
                  1v1 Duel
                </span>
              )}
            </span>
            {hud.gameMode !== 'multiplayer' && (
              <span
                className="hidden text-[10px] font-semibold md:inline"
                style={{ color: activeDiff.accentHex }}
              >
                · {activeDiff.name}
              </span>
            )}
            {hud.waveActive && (
              <span className="hidden text-[11px] text-[#c4b293] sm:inline">
                ·{' '}
                <span className="font-mono-num text-[#e6a593] tabular-nums">
                  {hud.enemiesRemaining}
                </span>
              </span>
            )}
          </div>

          {/* Tech Era Stage & Modernization Advance Button */}
          {nextEra ? (
            <button
              type="button"
              onClick={onAdvanceTechEra}
              disabled={!canAdvanceEra}
              title={`Current: ${activeEra.name} (Age ${activeEra.roman}). Advance to ${nextEra.name} (Unlocks Wave ${nextEra.unlockWave}, Cost ${nextEra.cost}g): ${nextEra.summary}`}
              className={`flex cursor-pointer items-center gap-1.5 rounded-xs px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                canAdvanceEra
                  ? 'aoe-btn-gold'
                  : nextEraWaveUnlocked
                  ? 'aoe-slot border-[#8a6a38]/80 text-[#e4cfa3]'
                  : 'aoe-plate cursor-not-allowed text-[#9e8d71]'
              }`}
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span>
                {nextEraWaveUnlocked
                  ? `Advance Age ${nextEra.roman} · ${nextEra.cost}g`
                  : `Age ${activeEra.roman} · Next W${nextEra.unlockWave}`}
              </span>
            </button>
          ) : (
            <div
              title={`${activeEra.name}: ${activeEra.summary}`}
              className="aoe-plate flex items-center gap-1 rounded-xs border-[#b58d4b] px-2 py-1 text-[11px] font-bold text-[#ffae63] whitespace-nowrap"
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span>Age IV · Ironclad</span>
            </div>
          )}

          {/* Active Army Battle Ability (Hotkey R) */}
          <button
            type="button"
            onClick={onTriggerArmyAbility}
            disabled={!abilityReady}
            title={`${activeArmy.abilityName} (Key R): ${activeArmy.abilitySummary}`}
            className={`flex cursor-pointer items-center gap-1 rounded-xs px-2 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
              abilityReady
                ? 'aoe-slot border-[#a88240] text-[#f7e5be] hover:border-[#e6b95c]'
                : 'aoe-plate cursor-not-allowed text-[#8f7e64]'
            }`}
          >
            {hud.armyId === 'aether_order' ? (
              <Zap
                className="h-3 w-3 shrink-0"
                style={{ color: abilityReady ? activeArmy.accentHex : '#73654e' }}
              />
            ) : (
              <Flame
                className="h-3 w-3 shrink-0"
                style={{ color: abilityReady ? activeArmy.accentHex : '#73654e' }}
              />
            )}
            <span>
              {ABILITY_SHORT_LABELS[hud.armyId]} (R)
              {!abilityReady && (
                <span className="font-mono-num ml-1 text-[#cbb894] tabular-nums">
                  {hud.abilityCooldown}s
                </span>
              )}
            </span>
          </button>

          {/* Live Campaign Score & Battle Clock Plate */}
          <button
            type="button"
            onClick={() => setLeaderboardOpen(true)}
            title="Campaign Score & Battle Time — Click to open Leaderboard"
            className="aoe-slot hidden cursor-pointer items-center gap-1.5 rounded-xs px-2 py-1 text-[11px] transition-colors whitespace-nowrap xl:flex"
          >
            <span className="flex items-center gap-1 font-mono-num font-bold text-[#f4cf7a] tabular-nums">
              <Trophy className="h-3 w-3 text-[#e6b95c]" />
              <span>{hud.score.toLocaleString()}</span>
            </span>
            <span className="text-[#5a4526]" aria-hidden="true">
              ·
            </span>
            <span className="flex items-center gap-1 font-mono-num text-[#cde2ec] tabular-nums">
              <Clock className="h-3 w-3 text-[#92b5c7]" />
              <span>{formatDuration(hud.campaignTimeSec)}</span>
            </span>
          </button>
        </div>

        {/* Right: Camera Presets + Speed, Pause, Audio, Setup, Auto-Start & Start Wave */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="aoe-plate hidden items-center gap-0.5 rounded-xs p-0.5 2xl:flex">
            {CAMERA_OPTIONS.map((cam) => (
              <button
                key={cam.id}
                onClick={() => onSetCameraPreset(cam.id)}
                className={`cursor-pointer rounded-xs px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  hud.cameraPreset === cam.id
                    ? 'border border-[#9e7a40] bg-[#332617] text-[#f6e0ae]'
                    : 'border border-transparent text-[#a39278] hover:text-[#efe5cf]'
                }`}
              >
                {cam.label}
              </button>
            ))}
          </div>

          {hud.gameMode !== 'multiplayer' && (
            <>
              <div className="aoe-plate flex items-center rounded-xs p-0.5">
                {([1, 2, 3] as const).map((sp) => (
                  <button
                    key={sp}
                    onClick={() => onSetSpeed(sp)}
                    className={`font-mono-num cursor-pointer rounded-xs px-1.5 py-0.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                      hud.gameSpeed === sp
                        ? 'bg-[#b38232] text-[#140f08]'
                        : 'text-[#a39278] hover:text-[#f2e4c8]'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
              </div>

              <button
                onClick={onTogglePause}
                title={hud.paused ? 'Resume' : 'Pause'}
                className="aoe-slot cursor-pointer rounded-xs p-1.5 text-[#d9c8ab] hover:text-[#f7ebd2]"
              >
                {hud.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
            </>
          )}

          <button
            onClick={() => setAchievementsOpen(true)}
            title={`Hall of Honors (${earnedHonorsCount}/${totalHonorsCount} earned)`}
            className={`aoe-slot flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#f2dfb6] hover:text-[#faf0d9] whitespace-nowrap transition-colors ${
              hud.activeAchievementToast ? 'honor-btn-glow text-[#fff3cd]' : ''
            }`}
          >
            <Award className="h-3.5 w-3.5 text-[#f2c864]" />
            <span className="font-mono-num tabular-nums">
              {earnedHonorsCount}/{totalHonorsCount}
            </span>
          </button>

          <button
            onClick={onToggleMusic}
            title={hud.musicEnabled ? 'Soundtrack On — Click to Silence Music' : 'Soundtrack Off — Click to Play Music'}
            className={`aoe-slot cursor-pointer rounded-xs p-1.5 transition-colors ${
              hud.musicEnabled
                ? 'border-[#9e7a40] text-[#f5d585]'
                : 'text-[#7c6c56] hover:text-[#cbb894]'
            }`}
          >
            <Music className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={onToggleMute}
            title={hud.muted ? 'Unmute All Audio' : 'Mute All Audio'}
            className="aoe-slot cursor-pointer rounded-xs p-1.5 text-[#d9c8ab] hover:text-[#f7ebd2]"
          >
            {hud.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>

          {hud.gameMode !== 'multiplayer' && (
            <>
              <button
                onClick={() => setQuitConfirmOpen(true)}
                title={`Quit current battle & return to Setup (${activeMap.name})`}
                className="aoe-slot flex cursor-pointer items-center gap-1 rounded-xs border-[#753932] px-2 py-1 text-[11px] font-semibold text-[#ebb6ac] transition-colors hover:border-[#d45f55] hover:bg-[#2e1513] hover:text-[#ffd6ce] whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5 text-[#e67367]" />
                <span className="hidden lg:inline">Quit</span>
              </button>

              {/* Auto-Start Wave Checkbox (OFF by default unless user ticks it) */}
              <label className="aoe-plate flex cursor-pointer items-center gap-1.5 rounded-xs px-2 py-1 text-[11px] font-medium text-[#d8c8ab] transition-colors hover:border-[#9b773e] whitespace-nowrap shrink-0">
                <input
                  type="checkbox"
                  checked={hud.autoStartWave}
                  onChange={(e) => onToggleAutoStart(e.target.checked)}
                  className="h-3 w-3 cursor-pointer accent-[#c8963e]"
                />
                <span>Auto-Start</span>
              </label>

              <button
                onClick={onStartWave}
                disabled={hud.waveActive || (hud.gameMode === 'campaign' && hud.wave >= hud.totalWaves)}
                className={`font-display cursor-pointer rounded-xs px-3 py-1 text-[11px] font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
                  hud.waveActive || (hud.gameMode === 'campaign' && hud.wave >= hud.totalWaves)
                    ? 'cursor-not-allowed border border-[#3d301e] bg-[#19140f] text-[#6d604c]'
                    : 'aoe-btn-gold'
                }`}
              >
                {hud.waveActive
                  ? `Wave ${hud.wave}`
                  : hud.autoStartCountdown !== null
                  ? `Next in ${hud.autoStartCountdown}s`
                  : `Start Wave ${hud.gameMode === 'endless' ? hud.wave + 1 : Math.min(hud.totalWaves, hud.wave + 1)}`}
              </button>
            </>
          )}
        </div>
      </header>

      {/* ===================================================================== */}
      {/* HERALDIC WAVE SCROLL BANNER & BATTLE NOTICES                          */}
      {/* ===================================================================== */}
      <div className="pointer-events-none flex flex-col items-center gap-1.5 pt-2">
        {hud.activeAchievementToast && (() => {
          const def = ACHIEVEMENT_MAP[hud.activeAchievementToast.id];
          return (
            <button
              key={hud.activeAchievementToast.id}
              type="button"
              onClick={() => setAchievementsOpen(true)}
              className="aoe-banner honor-toast-enter pointer-events-auto relative flex cursor-pointer items-center gap-3 rounded-md border-[#f2ca6b] px-4 py-2.5 text-left transition-colors hover:border-[#ffebb0]"
            >
              <CornerRivets />
              <div className="honor-medallion-shimmer relative shrink-0">
                <AchievementMedallion
                  tier={hud.activeAchievementToast.tier}
                  icon={def?.icon ?? 'crown'}
                  unlocked={true}
                  className="h-11 w-11 shrink-0"
                />
              </div>
              <div className="relative z-10 min-w-0">
                <div className="flex items-center gap-1.5 text-[10px] font-bold tracking-widest text-[#ffe08a] uppercase">
                  <span>Honor Unlocked</span>
                  <span className="text-[#a8823c]" aria-hidden="true">
                    ·
                  </span>
                  <span>{hud.activeAchievementToast.tier}</span>
                </div>
                <div className="font-display text-xs font-bold text-[#fff7e2]">
                  {hud.activeAchievementToast.title}
                </div>
                <div className="text-[11px] text-[#e2d2b5]">
                  {hud.activeAchievementToast.description}
                </div>
              </div>
            </button>
          );
        })()}

        {hud.activeWaveBanner && (() => {
          const isBossBanner =
            hud.activeWaveBanner.wave % 5 === 0 ||
            hud.activeWaveBanner.title.toUpperCase().includes('BOSS');
          return (
            <div
              className={`aoe-banner relative rounded-xs px-6 py-1.5 text-center ${
                isBossBanner ? 'border-[#d9534f] bg-[#24110f]/95' : ''
              }`}
            >
              <CornerRivets />
              <div
                className={`text-[11px] font-semibold tracking-wider ${
                  isBossBanner ? 'text-[#f87171]' : 'text-[#d4a652]'
                }`}
              >
                {hud.gameMode === 'endless'
                  ? `Endless Wave ${hud.activeWaveBanner.wave}`
                  : hud.gameMode === 'multiplayer'
                  ? `Duel Round ${hud.activeWaveBanner.wave}`
                  : `Wave ${hud.activeWaveBanner.wave} of ${hud.totalWaves}`}{' '}
                ·{' '}
                <span className="font-display font-bold text-[#f7ebd2]">
                  {hud.activeWaveBanner.title}
                </span>
              </div>
              <div className="text-[11px] text-[#c7b79a]">{hud.activeWaveBanner.subtitle}</div>
            </div>
          );
        })()}

        {hud.notice && (
          <div className="aoe-plate rounded-xs border-[#9b773e]/70 px-4 py-1 text-[11px] font-medium text-[#f2dfb6] shadow-lg">
            {hud.notice}
          </div>
        )}

        {hud.paused && hud.phase === 'playing' && (
          <div className="aoe-banner pointer-events-auto rounded-xs px-4 py-1.5 text-xs font-semibold text-[#f3e6cc]">
            Battle Paused ·{' '}
            <button
              onClick={onTogglePause}
              className="cursor-pointer text-[#e8c37a] underline hover:text-[#fae0a2]"
            >
              Resume
            </button>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* REAL-TIME BATTLE LOG OVERLAY (Kills, Trap Triggers, Boss Spawns)      */}
      {/* ===================================================================== */}
      {hud.phase === 'playing' && <BattleLogOverlay entries={hud.battleLog} />}

      {/* ===================================================================== */}
      {/* COMPACT AGE OF EMPIRES COMMAND & RESEARCH DOCK (Collapsible via H)    */}
      {/* ===================================================================== */}
      <div
        className="pointer-events-none fixed bottom-2 left-1/2 z-30 w-[min(1220px,98vw)] -translate-x-1/2 transition-transform duration-200"
        style={{
          transform: dockCollapsed
            ? 'translate(-50%, calc(100% - 22px))'
            : 'translate(-50%, 0)',
        }}
      >
        {/* Bronze Tab Handle */}
        <div className="flex justify-center">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="pointer-events-auto flex cursor-pointer items-center gap-1 rounded-t-xs border border-b-0 border-[#8a6a38] bg-[#1e1711] px-3.5 py-0.5 text-[10px] font-semibold tracking-wide text-[#cbb894] transition-colors hover:text-[#f7ebd2]"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3 w-3 text-[#d4a652]" />
                <span>Show Command Bar (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3 text-[#d4a652]" />
                <span>Hide Command Bar (H)</span>
              </>
            )}
          </button>
        </div>

        {/* Main Ornate Walnut & Hammered Bronze Dock */}
        <div className="aoe-panel pointer-events-auto relative rounded-xs p-2.5">
          <CornerRivets />

          {selectedTower && selectedDef ? (
            /* --------------------------------------------------------------- */
            /* MODE B: UPGRADED GARRISON / BUILDING INSPECTOR & RESEARCH MENU  */
            /* --------------------------------------------------------------- */
            <div className="flex flex-col gap-2.5">
              {/* Top Inspector Title & Live Telemetry Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4a371e] pb-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className="aoe-plate flex h-9 w-9 shrink-0 items-center justify-center rounded-xs border-[#b58d4b]"
                    style={{ color: selectedDef.accentColor }}
                  >
                    <TowerIcon type={selectedTower.type} className="h-5 w-5" />
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="font-display text-sm font-bold tracking-wide text-[#faf0d9]">
                        {selectedTower.statureTitle}
                      </span>
                      <span className="font-mono-num text-[11px] font-bold text-[#e5ba62]">
                        Tier {selectedTower.tierA}–{selectedTower.tierB}
                      </span>
                      <span className="text-[#5a4526]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[11px] font-semibold text-[#9fc3db]">
                        Age {TECH_ERAS[selectedTower.techEra].roman}
                      </span>
                    </div>

                    {/* Conditional Live Stats Row for Gold Mine vs War Beacon vs Combat Tower */}
                    {selectedTower.stats.isEconomyBuilding ? (
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#bfa989]">
                        <span>
                          Income{' '}
                          <strong className="font-mono-num text-[#9be084] tabular-nums">
                            +{selectedTower.stats.goldPerSec}g/s
                          </strong>
                        </span>
                        {selectedTower.stats.waveInterestPct > 0 && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span>
                              Wave Mint{' '}
                              <strong className="font-mono-num text-[#f7da92] tabular-nums">
                                +{Math.round(selectedTower.stats.waveInterestPct * 100)}%
                              </strong>
                            </span>
                          </>
                        )}
                        {selectedTower.stats.supportGoldOnHit > 0 && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span>
                              Aura Bounty{' '}
                              <strong className="font-mono-num text-[#f7da92] tabular-nums">
                                +{selectedTower.stats.supportGoldOnHit}g/hit
                              </strong>
                            </span>
                          </>
                        )}
                      </div>
                    ) : selectedTower.stats.isSupportBuilding ? (
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#bfa989]">
                        <span>
                          Aura{' '}
                          <strong className="font-mono-num text-[#8be6d5] tabular-nums">
                            {selectedTower.stats.range}m
                          </strong>
                        </span>
                        {selectedTower.stats.supportRangePct > 0 && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span className="font-mono-num text-[#9be084] tabular-nums">
                              +{Math.round(selectedTower.stats.supportRangePct * 100)}% RNG
                            </span>
                          </>
                        )}
                        {selectedTower.stats.supportDamagePct > 0 && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span className="font-mono-num text-[#f5c178] tabular-nums">
                              +{Math.round(selectedTower.stats.supportDamagePct * 100)}% DMG
                            </span>
                          </>
                        )}
                        {selectedTower.stats.supportFireRatePct > 0 && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span className="font-mono-num text-[#8ecbf5] tabular-nums">
                              +{Math.round(selectedTower.stats.supportFireRatePct * 100)}% SPD
                            </span>
                          </>
                        )}
                        {selectedTower.stats.supportGrantAntiAir && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span className="font-semibold text-[#98c7db]">Grants Anti-Air</span>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#bfa989]">
                        <span>
                          DMG{' '}
                          <strong className="font-mono-num text-[#f5e7ca] tabular-nums">
                            {selectedTower.stats.damage}
                          </strong>
                        </span>
                        <span className="text-[#5a4526]">·</span>
                        <span>
                          RNG{' '}
                          <strong className="font-mono-num text-[#f5e7ca] tabular-nums">
                            {selectedTower.stats.range}m
                          </strong>
                        </span>
                        <span className="text-[#5a4526]">·</span>
                        <span>
                          SPD{' '}
                          <strong className="font-mono-num text-[#f5e7ca] tabular-nums">
                            {selectedTower.stats.fireRate}/s
                          </strong>
                        </span>
                        <span className="text-[#5a4526]">·</span>
                        <span>
                          DPS{' '}
                          <strong className="font-mono-num text-[#f4cf7a] tabular-nums">
                            {Math.round(
                              selectedTower.stats.damage *
                                selectedTower.stats.fireRate *
                                Math.max(1, selectedTower.stats.multiShot)
                            )}
                          </strong>
                        </span>
                        <span className="text-[#5a4526]">·</span>
                        <span>
                          Slain{' '}
                          <strong className="font-mono-num text-[#f5e7ca] tabular-nums">
                            {selectedTower.kills}
                          </strong>
                        </span>
                        {selectedTower.stats.airOnly ? (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span className="font-semibold text-[#6dc4f2]">Air-Only AA</span>
                          </>
                        ) : (
                          selectedTower.stats.canHitAir && (
                            <>
                              <span className="text-[#5a4526]">·</span>
                              <span className="font-semibold text-[#98c7db]">Anti-Air</span>
                            </>
                          )
                        )}
                        {(selectedTower.stats.bonusVsBoss ?? 1) > 1.05 && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span className="font-mono-num font-semibold text-[#f5cf70] tabular-nums">
                              {(selectedTower.stats.bonusVsBoss ?? 1).toFixed(2).replace(/\.00$/, '')}×
                              Bosses
                            </span>
                          </>
                        )}
                        {(selectedTower.stats.bonusVsLightAir ?? 1) > 1.05 && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span className="font-mono-num font-semibold text-[#8ecbf5] tabular-nums">
                              {(selectedTower.stats.bonusVsLightAir ?? 1)
                                .toFixed(2)
                                .replace(/\.00$/, '')}
                              × Air Swarms
                            </span>
                          </>
                        )}
                        {(selectedTower.stats.bonusVsArmored ?? 1) > 1.05 && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span className="font-mono-num font-semibold text-[#f0b36a] tabular-nums">
                              {(selectedTower.stats.bonusVsArmored ?? 1)
                                .toFixed(2)
                                .replace(/\.00$/, '')}
                              × Armored
                            </span>
                          </>
                        )}
                        {selectedTower.activeBuffs.sourceCount > 0 && (
                          <>
                            <span className="text-[#5a4526]">·</span>
                            <span className="font-mono-num font-semibold text-[#7ae3b8] tabular-nums">
                              Empowered (
                              {[
                                selectedTower.activeBuffs.rangeBonusPct > 0
                                  ? `+${Math.round(selectedTower.activeBuffs.rangeBonusPct * 100)}% RNG`
                                  : null,
                                selectedTower.activeBuffs.damageBonusPct > 0
                                  ? `+${Math.round(selectedTower.activeBuffs.damageBonusPct * 100)}% DMG`
                                  : null,
                                selectedTower.activeBuffs.fireRateBonusPct > 0
                                  ? `+${Math.round(selectedTower.activeBuffs.fireRateBonusPct * 100)}% SPD`
                                  : null,
                              ]
                                .filter(Boolean)
                                .join(' ')}
                              )
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!selectedTower.stats.isEconomyBuilding &&
                    !selectedTower.stats.isSupportBuilding && (
                      <div className="aoe-plate flex items-center gap-0.5 rounded-xs p-0.5">
                        {TARGETING_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            onClick={() => onSetTargeting(selectedTower.id, opt.id)}
                            className={`cursor-pointer rounded-xs px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              selectedTower.targeting === opt.id
                                ? 'bg-[#b38232] text-[#140f08]'
                                : 'text-[#a39278] hover:text-[#f5e7ca]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                  <button
                    onClick={onSellTower}
                    title="Dismantle structure for 75% gold refund (Key Delete)"
                    className="aoe-btn-crimson flex cursor-pointer items-center gap-1 rounded-xs px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Sell +{sellRefund}g</span>
                    <span className="hidden font-mono-num text-[9px] text-[#e0a69b] sm:inline">
                      (Del)
                    </span>
                  </button>

                  <button
                    onClick={onDeselectTower}
                    title="Close Inspector (Esc)"
                    className="aoe-slot cursor-pointer rounded-xs p-1 text-[#bfa989] hover:text-[#f7ebd2]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Dual Research Tracks with Live Stat Delta Previews & Q/E Hotkeys */}
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {(['A', 'B'] as const).map((path) => {
                  const nodes = path === 'A' ? selectedDef.pathA : selectedDef.pathB;
                  const pathTitle = path === 'A' ? selectedDef.pathAName : selectedDef.pathBName;
                  const curTier = path === 'A' ? selectedTower.tierA : selectedTower.tierB;
                  const otherTier = path === 'A' ? selectedTower.tierB : selectedTower.tierA;
                  const check = canUpgradePath(selectedTower.tierA, selectedTower.tierB, path);
                  const nextNode = curTier < 4 ? nodes[curTier] : null;
                  const nextUpgradeCost = nextNode
                    ? getEffectiveUpgradeCost(nextNode.cost, nextNode.tier, hud.techEra, hud.wave)
                    : 0;
                  const canAfford = nextNode ? hud.gold >= nextUpgradeCost : false;
                  const hotkey = path === 'A' ? 'Q' : 'E';

                  const previewDeltas =
                    nextNode && check.allowed
                      ? buildUpgradeDeltas(
                          selectedTower.stats,
                          computeTowerStats(
                            selectedTower.type,
                            path === 'A' ? selectedTower.tierA + 1 : selectedTower.tierA,
                            path === 'B' ? selectedTower.tierB + 1 : selectedTower.tierB,
                            selectedTower.techEra,
                            hud.armyId,
                            selectedTower.activeBuffs
                          )
                        )
                      : [];

                  return (
                    <div
                      key={path}
                      className="aoe-plate flex flex-col justify-between gap-2 rounded-xs p-2.5"
                    >
                      {/* Path Title + Visual 4-Tier Bar */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono-num text-[10px] font-bold text-[#9c8767]">
                            [{hotkey}]
                          </span>
                          <span className="font-display truncate text-xs font-bold tracking-wide text-[#ecc77a]">
                            Path {path} · {pathTitle}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {[1, 2, 3, 4].map((t) => {
                            const unlocked = curTier >= t;
                            const crossLocked = t >= 3 && otherTier >= 3;
                            return (
                              <span
                                key={t}
                                title={
                                  unlocked
                                    ? `Tier ${t} Researched`
                                    : crossLocked
                                    ? 'Locked — Opposite path mastered (Tier 3+)'
                                    : `Tier ${t} Available`
                                }
                                className={`h-2 w-4.5 rounded-xs border transition-colors ${
                                  unlocked
                                    ? 'border-[#f4d48c] bg-[#cf9b3c]'
                                    : crossLocked
                                    ? 'border-[#4a2624] bg-[#241312]'
                                    : curTier + 1 === t && check.allowed
                                    ? 'border-[#8a6a38] bg-[#2b2114]'
                                    : 'border-[#3a2d1b] bg-[#16120d]'
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>

                      {/* Primary Action Upgrade Card with Live Before -> After Stat Preview */}
                      {nextNode && check.allowed ? (
                        <button
                          onClick={() => onUpgradeTower(path)}
                          disabled={!canAfford}
                          className={`group flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xs px-3 py-2 text-left transition-all ${
                            canAfford
                              ? 'aoe-upgrade-ready'
                              : 'cursor-not-allowed border border-[#322719] bg-[#14100c] opacity-60'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-display truncate text-xs font-bold text-[#faf0d9]">
                                Tier {nextNode.tier} · {nextNode.name}
                              </span>
                              <ArrowRight className="h-3 w-3 shrink-0 text-[#d4a652] transition-transform group-hover:translate-x-0.5" />
                            </div>
                            <div className="mt-0.5 truncate text-[10px] text-[#cbb894]">
                              {nextNode.summary}
                            </div>
                            {previewDeltas.length > 0 && (
                              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono-num text-[10px] font-semibold tabular-nums">
                                {previewDeltas.map((d, dIdx) => (
                                  <React.Fragment key={d.label}>
                                    {dIdx > 0 && (
                                      <span className="text-[#5a4526]" aria-hidden="true">
                                        ·
                                      </span>
                                    )}
                                    <span
                                      className={
                                        d.highlight === 'green'
                                          ? 'text-[#9be084]'
                                          : d.highlight === 'sky'
                                          ? 'text-[#8ecbf5]'
                                          : 'text-[#f6d586]'
                                      }
                                    >
                                      {d.label}
                                    </span>
                                  </React.Fragment>
                                ))}
                              </div>
                            )}
                          </div>

                          <div
                            className={`flex shrink-0 flex-col items-end justify-center rounded-xs border px-2.5 py-1.5 ${
                              canAfford
                                ? 'border-[#d4a652] bg-[#1a130b]'
                                : 'border-[#3c2d19] bg-[#110d09]'
                            }`}
                          >
                            <div className="flex items-center gap-1 font-mono-num text-xs font-bold tabular-nums">
                              <Coins className="h-3.5 w-3.5 text-[#e6b95c]" />
                              <span className={canAfford ? 'text-[#fae09e]' : 'text-[#c46b5e]'}>
                                {nextUpgradeCost}
                              </span>
                            </div>
                            <span className="text-[9px] font-semibold text-[#9c8767]">
                              Key {hotkey}
                            </span>
                          </div>
                        </button>
                      ) : (
                        <div className="flex items-center justify-between gap-2 rounded-xs border border-[#3a2d1c] bg-[#14100c] px-3 py-2 text-[11px]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {curTier >= 4 ? (
                              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#f5cf70]" />
                            ) : (
                              <Lock className="h-3.5 w-3.5 shrink-0 text-[#8a6a58]" />
                            )}
                            <span
                              className={`truncate font-semibold ${
                                curTier >= 4 ? 'text-[#f5d895]' : 'text-[#a39075]'
                              }`}
                            >
                              {curTier >= 4
                                ? `Mastered — ${nodes[3].name}`
                                : check.reason || 'Mastery locked — opposite path is Tier 3+'}
                            </span>
                          </div>
                          <span className="font-mono-num shrink-0 font-bold text-[#d4a652] tabular-nums">
                            {curTier}/4
                          </span>
                        </div>
                      )}

                      {/* 4-Tier Progression Strip */}
                      <div className="grid grid-cols-4 gap-1 text-[9px]">
                        {nodes.map((n) => {
                          const done = curTier >= n.tier;
                          const isNext = curTier + 1 === n.tier && check.allowed;
                          const isLocked = n.tier >= 3 && otherTier >= 3;
                          const tierCost = getEffectiveUpgradeCost(
                            n.cost,
                            n.tier,
                            hud.techEra,
                            hud.wave
                          );
                          return (
                            <div
                              key={n.tier}
                              title={`${n.name} (${tierCost}g): ${n.summary}`}
                              className={`truncate rounded-xs border px-1.5 py-0.5 text-center ${
                                done
                                  ? 'border-[#9b773e] bg-[#2f2314] font-semibold text-[#f7de9c]'
                                  : isNext
                                  ? 'border-[#6e542c] bg-[#221a11] font-medium text-[#f2e4c8]'
                                  : isLocked
                                  ? 'border-[#2e1a19] bg-[#150d0c] text-[#6b4f4a] line-through'
                                  : 'border-[#271e14] bg-[#110e0a] text-[#6d5f4b]'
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
            /* MODE A: 12-SLOT DOCK (5 ARMY + 2 AIR-ONLY + 2 SUPPORT + 3 TRAP) */
            /* --------------------------------------------------------------- */
            <div className="flex flex-col gap-1.5">
              {hud.buildMode.kind !== 'none' ? (
                <div className="flex items-center justify-between border-b border-[#4a371e] pb-1.5 text-[11px]">
                  <span className="text-[#f2dfb6]">
                    {hud.buildMode.kind === 'tower'
                      ? `Constructing ${getTowerEraDisplayName(hud.buildMode.type, hud.techEra)}${
                          TOWER_DEFINITIONS[hud.buildMode.type].baseStats.airOnly
                            ? ' (Air-Only Specialist)'
                            : ''
                        } — click open ground around the labyrinth.`
                      : `Laying ${TRAP_DEFINITIONS[hud.buildMode.type].name} — click along the cobblestone siege road.`}
                  </span>
                  <button
                    onClick={onCancelBuild}
                    className="cursor-pointer font-semibold text-[#e6b95c] hover:underline whitespace-nowrap"
                  >
                    Cancel (Esc)
                  </button>
                </div>
              ) : (
                <div className="hidden items-center justify-between px-0.5 text-[10px] font-semibold tracking-wider text-[#9c8767] uppercase sm:flex">
                  <span>{activeArmy.shortName} · Keys 1–5</span>
                  <span className="text-[#7dc8f0]">Air-Only AA · Keys 6–7</span>
                  <span className="text-[#9fd6b7]">Support · Keys 8–9</span>
                  <span>Road Traps · Z / X / C</span>
                </div>
              )}

              <div className="grid grid-cols-6 gap-1 sm:grid-cols-12">
                {/* 5 Active Army Unique Combat Towers (Keys 1–5) */}
                {activeArmy.towers.map((type, idx) => {
                  const def = TOWER_DEFINITIONS[type];
                  const eraDisplayName = getTowerEraDisplayName(type, hud.techEra);
                  const active = hud.buildMode.kind === 'tower' && hud.buildMode.type === type;
                  const liveCost = getEffectiveTowerCost(
                    type,
                    hud.towerCounts[type] || 0,
                    hud.techEra,
                    hud.wave
                  );
                  const canAfford = hud.gold >= liveCost;
                  return (
                    <button
                      key={type}
                      onClick={() => onSelectBuildTower(type)}
                      title={`${eraDisplayName} (${liveCost}g) — ${def.role}`}
                      className={`flex cursor-pointer flex-col justify-between rounded-xs px-1.5 py-1.5 text-left transition-all ${
                        active
                          ? 'aoe-slot-active'
                          : canAfford
                          ? 'aoe-slot'
                          : 'aoe-slot opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="aoe-plate flex h-5 w-5 items-center justify-center rounded-xs"
                          style={{ color: def.accentColor }}
                        >
                          <TowerIcon type={type} className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-mono-num text-[9px] font-semibold text-[#877458]">
                          {idx + 1}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[10px] font-bold text-[#f3e6cc]">
                        {eraDisplayName}
                      </div>
                      <div className="mt-0.5 flex items-center gap-0.5 font-mono-num text-[10px] font-bold text-[#f6d98c] tabular-nums">
                        <Coins className="h-2.5 w-2.5 text-[#e6b95c]" />
                        <span>{liveCost}</span>
                      </div>
                    </button>
                  );
                })}

                {/* 2 Air-Only Anti-Air Specialist Towers (Keys 6 & 7) */}
                {AIR_SPECIALIST_ORDER.map((type, idx) => {
                  const def = TOWER_DEFINITIONS[type];
                  const eraDisplayName = getTowerEraDisplayName(type, hud.techEra);
                  const active = hud.buildMode.kind === 'tower' && hud.buildMode.type === type;
                  const liveCost = getEffectiveTowerCost(
                    type,
                    hud.towerCounts[type] || 0,
                    hud.techEra,
                    hud.wave
                  );
                  const canAfford = hud.gold >= liveCost;
                  return (
                    <button
                      key={type}
                      onClick={() => onSelectBuildTower(type)}
                      title={`${eraDisplayName} (${liveCost}g) · AIR-ONLY — ${def.role}`}
                      className={`flex cursor-pointer flex-col justify-between rounded-xs px-1.5 py-1.5 text-left transition-all ${
                        active
                          ? 'aoe-slot-active'
                          : canAfford
                          ? 'aoe-slot border-[#356c8f] hover:border-[#6dc4f2]'
                          : 'aoe-slot opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="aoe-plate flex h-5 w-5 items-center justify-center rounded-xs border-[#325b78]"
                          style={{ color: def.accentColor }}
                        >
                          <TowerIcon type={type} className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-mono-num text-[9px] font-semibold text-[#7dc8f0]">
                          {idx + 6}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[10px] font-bold text-[#bce4fa]">
                        {def.shortName}
                      </div>
                      <div className="mt-0.5 flex items-center justify-between gap-0.5 font-mono-num text-[10px] font-bold text-[#f6d98c] tabular-nums">
                        <span className="flex items-center gap-0.5">
                          <Coins className="h-2.5 w-2.5 text-[#e6b95c]" />
                          <span>{liveCost}</span>
                        </span>
                        <span className="font-sans text-[8px] font-semibold text-[#7dc8f0]">
                          AA
                        </span>
                      </div>
                    </button>
                  );
                })}

                {/* 2 Economy & Support Buildings: Gold Mine (Key 8) & War Beacon (Key 9) */}
                {SUPPORT_BUILDING_ORDER.map((type, idx) => {
                  const def = TOWER_DEFINITIONS[type];
                  const eraDisplayName = getTowerEraDisplayName(type, hud.techEra);
                  const active = hud.buildMode.kind === 'tower' && hud.buildMode.type === type;
                  const liveCost = getEffectiveTowerCost(
                    type,
                    hud.towerCounts[type] || 0,
                    hud.techEra,
                    hud.wave
                  );
                  const canAfford = hud.gold >= liveCost;
                  const isMine = type === 'gold_mine';
                  return (
                    <button
                      key={type}
                      onClick={() => onSelectBuildTower(type)}
                      title={`${eraDisplayName} (${liveCost}g) — ${def.role}`}
                      className={`flex cursor-pointer flex-col justify-between rounded-xs px-1.5 py-1.5 text-left transition-all ${
                        active
                          ? 'aoe-slot-active'
                          : canAfford
                          ? isMine
                            ? 'aoe-slot border-[#8a7033]'
                            : 'aoe-slot border-[#2f6b64]'
                          : 'aoe-slot opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="aoe-plate flex h-5 w-5 items-center justify-center rounded-xs"
                          style={{ color: def.accentColor }}
                        >
                          <TowerIcon type={type} className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-mono-num text-[9px] font-semibold text-[#9fd6b7]">
                          {idx + 8}
                        </span>
                      </div>
                      <div
                        className="mt-1 truncate text-[10px] font-bold"
                        style={{ color: isMine ? '#f7df99' : '#9ee8dc' }}
                      >
                        {def.shortName}
                      </div>
                      <div className="mt-0.5 flex items-center gap-0.5 font-mono-num text-[10px] font-bold text-[#f6d98c] tabular-nums">
                        <Coins className="h-2.5 w-2.5 text-[#e6b95c]" />
                        <span>{liveCost}</span>
                      </div>
                    </button>
                  );
                })}

                {/* 3 Tactical Road Traps (Keys Z, X, C) */}
                {TRAP_ORDER.map((type, idx) => {
                  const def = TRAP_DEFINITIONS[type];
                  const active = hud.buildMode.kind === 'trap' && hud.buildMode.type === type;
                  const liveCost = getEffectiveTrapCost(type, hud.wave);
                  const canAfford = hud.gold >= liveCost;
                  const keyLabel = idx === 0 ? 'Z' : idx === 1 ? 'X' : 'C';
                  return (
                    <button
                      key={type}
                      onClick={() => onSelectBuildTrap(type)}
                      title={`${def.name} (${liveCost}g) — ${def.role}`}
                      className={`flex cursor-pointer flex-col justify-between rounded-xs px-1.5 py-1.5 text-left transition-all ${
                        active
                          ? 'aoe-slot-trap-active'
                          : canAfford
                          ? 'aoe-slot-trap'
                          : 'aoe-slot-trap opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="aoe-plate flex h-5 w-5 items-center justify-center rounded-xs border-[#3d4c54]"
                          style={{ color: def.accentColor }}
                        >
                          <TrapIcon type={type} className="h-3.5 w-3.5" />
                        </span>
                        <span className="font-mono-num text-[9px] font-semibold text-[#7b8b94]">
                          {keyLabel}
                        </span>
                      </div>
                      <div className="mt-1 truncate text-[10px] font-bold text-[#dde8ec]">
                        {def.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-0.5 font-mono-num text-[10px] font-bold text-[#f6d98c] tabular-nums">
                        <Coins className="h-2.5 w-2.5 text-[#e6b95c]" />
                        <span>{liveCost}</span>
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
      {/* HERALDIC VICTORY / DEFEAT BATTLE CHRONICLE MODAL                      */}
      {/* ===================================================================== */}
      {(hud.phase === 'victory' || hud.phase === 'defeat') && hud.gameMode !== 'multiplayer' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0a0806]/82 p-6">
          <div className="aoe-banner relative w-full max-w-md rounded-xs p-6 text-center">
            <CornerRivets />
            <div className="flex items-center justify-center gap-3">
              <span className="aoe-divider-gold w-12" />
              <HeraldryBannerPreview config={hud.heraldry} className="h-16 w-12" />
              <span className="aoe-divider-gold w-12" />
            </div>

            <div className="mt-2 text-[11px] font-bold tracking-widest text-[#d4a652] uppercase">
              {houseLabel} · {activeArmy.shortName} · {activeMap.name}
            </div>
            <h2 className="font-display mt-1.5 text-2xl font-bold text-[#f7ebd2]">
              {hud.phase === 'victory' ? 'Victory at the Bastion' : 'The Gates Have Fallen'}
            </h2>
            <div className="mt-0.5 text-[11px] font-medium text-[#b5a07c]">
              <span style={{ color: activeDiff.accentHex }}>{activeDiff.name}</span> (
              {activeDiff.scoreMult}× Score) · Reached {activeEra.name} (Age {activeEra.roman})
            </div>

            {hud.lastRunRecord &&
              (hud.lastRunRecord.isNewHighScore || hud.lastRunRecord.isNewBestTime) && (
                <div className="mt-1.5 text-xs font-semibold text-[#f5cf70]">
                  {[
                    hud.lastRunRecord.isNewHighScore ? 'New High Score' : null,
                    hud.lastRunRecord.isNewBestTime ? 'New Fastest Victory' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}

            <p className="mt-2 text-xs leading-relaxed text-[#cbb894]">
              {hud.phase === 'victory'
                ? `All ${hud.totalWaves} siege waves were broken across ${activeMap.name} under the banner of ${activeArmy.name}. Continue into Endless Mode to test how long your fortress can stand!`
                : hud.gameMode === 'endless'
                ? `Your garrison endured to Wave ${hud.wave} of Endless Siege across ${activeMap.name}. Reinforce your warhost and push even further.`
                : `Your garrison held ${activeMap.name} until Wave ${hud.wave} of ${hud.totalWaves}. Reinforce your warhost and ride out again.`}
            </p>

            <div className="aoe-plate mt-4 grid grid-cols-2 gap-2 rounded-xs p-3 sm:grid-cols-4">
              <div>
                <div className="text-[10px] font-semibold tracking-wide text-[#9c8767]">
                  Final Score
                </div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-[#f4cf7a] tabular-nums">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="sm:border-l sm:border-[#3a2d1c]">
                <div className="text-[10px] font-semibold tracking-wide text-[#9c8767]">
                  Battle Time
                </div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-[#cde2ec] tabular-nums">
                  {formatDuration(hud.lastRunRecord?.durationSec ?? hud.campaignTimeSec)}
                </div>
              </div>
              <div className="sm:border-l sm:border-[#3a2d1c]">
                <div className="text-[10px] font-semibold tracking-wide text-[#9c8767]">
                  {hud.gameMode === 'endless' ? 'Endless Wave' : 'Wave'}
                </div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-[#f5e7ca] tabular-nums">
                  {hud.gameMode === 'endless' ? `W${hud.wave}` : `${hud.wave}/${hud.totalWaves}`}
                </div>
              </div>
              <div className="sm:border-l sm:border-[#3a2d1c]">
                <div className="text-[10px] font-semibold tracking-wide text-[#9c8767]">
                  Foes Slain
                </div>
                <div className="font-mono-num mt-0.5 text-base font-bold text-[#f5e7ca] tabular-nums">
                  {hud.totalKills}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {hud.phase === 'victory' && (
                <button
                  type="button"
                  onClick={onContinueEndless}
                  className="aoe-btn-gold font-display inline-flex cursor-pointer items-center gap-2 rounded-xs px-5 py-2 text-xs font-bold tracking-wider uppercase"
                >
                  <InfinityIcon className="h-4 w-4" />
                  <span>Continue Endless</span>
                </button>
              )}
              <button
                type="button"
                onClick={onStartGame}
                className={`${
                  hud.phase === 'victory' ? 'aoe-slot text-[#f4d793]' : 'aoe-btn-gold'
                } font-display inline-flex cursor-pointer items-center gap-2 rounded-xs px-5 py-2 text-xs font-bold tracking-wider uppercase`}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={() => setAchievementsOpen(true)}
                className="aoe-slot font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-4 py-2 text-xs font-bold tracking-wider text-[#f4d793] uppercase"
              >
                <Award className="h-3.5 w-3.5 text-[#e6b95c]" />
                <span>Honors ({earnedHonorsCount}/{totalHonorsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setLeaderboardOpen(true)}
                className="aoe-slot font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-4 py-2 text-xs font-bold tracking-wider text-[#f4d793] uppercase"
              >
                <Trophy className="h-3.5 w-3.5 text-[#e6b95c]" />
                <span>Leaderboard</span>
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="aoe-slot font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-4 py-2 text-xs font-bold tracking-wider text-[#efe0be] uppercase"
              >
                <MapIcon className="h-3.5 w-3.5 text-[#d4a652]" />
                <span>Campaign Setup</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* QUIT TO SETUP CONFIRMATION POPUP MODAL                                */}
      {/* ===================================================================== */}
      {quitConfirmOpen && hud.phase === 'playing' && (
        <div
          className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setQuitConfirmOpen(false)}
        >
          <div
            className="aoe-panel w-full max-w-md rounded-xs border-[#8c362e] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xs border border-[#b04438]/70 bg-[#2b100e] text-[#ff9385]">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-[10px] font-bold tracking-[0.2em] text-[#e07b6c] uppercase">
                  Leave Active Battle
                </div>
                <h2 className="font-display mt-0.5 text-lg font-bold tracking-wide text-[#f6e3b6]">
                  Quit to Campaign Setup?
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-[#d9c8a6]">
                  {hud.gameMode === 'multiplayer'
                    ? 'Returning to the Setup screen will forfeit your 1v1 multiplayer duel and disconnect you from the room.'
                    : `Returning to the Setup menu will end your current siege at Wave ${Math.max(1, hud.wave)} and discard all towers, traps, and progress from this match.`}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-[#7a5b32]/40 pt-3.5">
              <button
                type="button"
                onClick={() => setQuitConfirmOpen(false)}
                className="aoe-slot font-display cursor-pointer rounded-xs px-4 py-2 text-xs font-bold tracking-wider text-[#f4d793] uppercase"
              >
                Keep Fighting
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuitConfirmOpen(false);
                  onReturnToTitle();
                }}
                className="font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xs border border-[#c74e42] bg-[#751d17] px-4 py-2 text-xs font-bold tracking-wider text-[#fff0eb] uppercase transition hover:bg-[#91241c]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Yes, Quit Game</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* IN-GAME COAT OF ARMS & HERALDRY CUSTOMIZER MODAL                      */}
      {/* ===================================================================== */}
      {heraldryOpen && (
        <HeraldryCustomizerModal
          config={hud.heraldry}
          onChange={onUpdateHeraldry}
          onClose={() => setHeraldryOpen(false)}
        />
      )}

      {/* ===================================================================== */}
      {/* HALL OF CHRONICLES LOCAL HIGH SCORE & BEST TIME LEADERBOARD MODAL     */}
      {/* ===================================================================== */}
      {leaderboardOpen && (
        <LeaderboardModal
          entries={leaderboard}
          initialMapFilter={hud.mapId}
          highlightEntryId={hud.lastRunRecord?.entryId ?? null}
          onClearRecords={onClearLeaderboard}
          onClose={() => setLeaderboardOpen(false)}
        />
      )}

      {/* ===================================================================== */}
      {/* HALL OF HONORS MEDIEVAL ACHIEVEMENT BADGES MODAL                      */}
      {/* ===================================================================== */}
      {achievementsOpen && (
        <AchievementsModal
          unlocked={hud.unlockedAchievements}
          onClearAchievements={onClearAchievements}
          onClose={() => setAchievementsOpen(false)}
        />
      )}
    </div>
  );
};
