import { DIFFICULTY_DEFINITIONS } from './difficulty';
import { HeraldryConfig } from './heraldry';
import { MAP_ORDER } from './maps';
import { ArmyId, DifficultyId, GameMode, MapId, TechEra } from './types';

export const LEADERBOARD_STORAGE_KEY = 'bastion_of_iron_leaderboard_v1';
const MAX_STORED_ENTRIES = 50;

export interface LeaderboardEntry {
  id: string;
  houseName: string;
  heraldry: HeraldryConfig;
  mapId: MapId;
  armyId?: ArmyId;
  techEra?: TechEra;
  mode?: GameMode;
  difficulty?: DifficultyId;
  outcome: 'victory' | 'defeat';
  score: number;
  durationSec: number;
  wave: number;
  totalWaves: number;
  kills: number;
  livesRemaining: number;
  maxLives: number;
  goldRemaining: number;
  achievedAt: number;
}

export interface ScoreCalculationInput {
  mapId: MapId;
  mode?: GameMode;
  difficulty?: DifficultyId;
  outcome: 'victory' | 'defeat' | 'in_progress';
  combatKillScore: number;
  wavesCleared: number;
  goldRemaining: number;
  livesRemaining: number;
  durationSec: number;
}

export interface MapRecordSummary {
  mapId: MapId;
  victories: number;
  bestScore: number | null;
  bestTimeSec: number | null;
}

export interface RecordSaveResult {
  entry: LeaderboardEntry;
  isNewHighScore: boolean;
  isNewBestTime: boolean;
  rank: number;
  entries: LeaderboardEntry[];
}

export const MAP_SCORE_MULTIPLIER: Record<MapId, number> = {
  highland_keep: 1.0,
  frostpeak_pass: 1.25,
  ashen_caldera: 1.5,
};

/**
 * Computes a deterministic, difficulty-scaled medieval siege score.
 * Rewards combat kills, waves survived, remaining treasury & citadel health,
 * and faster campaign completion times upon victory.
 */
export function calculateCampaignScore(input: ScoreCalculationInput): number {
  const mapMult = MAP_SCORE_MULTIPLIER[input.mapId] ?? 1.0;
  const diffMult = DIFFICULTY_DEFINITIONS[input.difficulty ?? 'commander']?.scoreMult ?? 1.0;
  const baseWaves = Math.min(20, input.wavesCleared);
  const endlessWaves = Math.max(0, input.wavesCleared - 20);
  const waveScore = baseWaves * 250 + endlessWaves * 420;
  const goldBonus = Math.round(Math.max(0, input.goldRemaining) * 1.5);
  const livesBonus =
    input.outcome === 'victory'
      ? Math.max(0, input.livesRemaining) * 180
      : Math.max(0, input.livesRemaining) * 40;
  const victoryBonus = input.outcome === 'victory' ? 2500 : 0;
  const speedBonus =
    input.outcome === 'victory'
      ? Math.max(0, Math.round((900 - Math.min(900, Math.max(0, input.durationSec))) * 4))
      : 0;

  const raw = input.combatKillScore + waveScore + goldBonus + livesBonus + victoryBonus + speedBonus;
  return Math.max(0, Math.round(raw * mapMult * diffMult));
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatShortDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function isValidEntry(raw: unknown): raw is LeaderboardEntry {
  if (!raw || typeof raw !== 'object') return false;
  const e = raw as Partial<LeaderboardEntry>;
  return (
    typeof e.id === 'string' &&
    typeof e.houseName === 'string' &&
    typeof e.mapId === 'string' &&
    MAP_ORDER.includes(e.mapId as MapId) &&
    (e.outcome === 'victory' || e.outcome === 'defeat') &&
    typeof e.score === 'number' &&
    Number.isFinite(e.score) &&
    typeof e.durationSec === 'number' &&
    Number.isFinite(e.durationSec) &&
    typeof e.wave === 'number' &&
    typeof e.totalWaves === 'number' &&
    typeof e.kills === 'number' &&
    typeof e.achievedAt === 'number' &&
    !!e.heraldry &&
    typeof e.heraldry === 'object'
  );
}

export function loadLeaderboard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LEADERBOARD_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidEntry)
      .sort((a, b) => b.score - a.score || a.durationSec - b.durationSec);
  } catch {
    return [];
  }
}

function persistLeaderboard(entries: LeaderboardEntry[]): void {
  try {
    localStorage.setItem(LEADERBOARD_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota or sandbox restrictions
  }
}

export function clearLeaderboard(): void {
  try {
    localStorage.removeItem(LEADERBOARD_STORAGE_KEY);
  } catch {
    // Ignore storage access restrictions
  }
}

/**
 * Trims stored entries while guaranteeing top scores AND fastest victory times
 * per map are preserved even across long play histories.
 */
function pruneEntries(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  if (entries.length <= MAX_STORED_ENTRIES) {
    return [...entries].sort((a, b) => b.score - a.score || a.durationSec - b.durationSec);
  }
  const keepIds = new Set<string>();
  const byScore = [...entries].sort((a, b) => b.score - a.score || a.durationSec - b.durationSec);
  byScore.slice(0, 30).forEach((e) => keepIds.add(e.id));

  for (const mapId of MAP_ORDER) {
    const mapVictories = entries
      .filter((e) => e.mapId === mapId && e.outcome === 'victory')
      .sort((a, b) => a.durationSec - b.durationSec || b.score - a.score);
    mapVictories.slice(0, 6).forEach((e) => keepIds.add(e.id));
  }

  return byScore.filter((e) => keepIds.has(e.id)).slice(0, MAX_STORED_ENTRIES);
}

export function recordCampaignResult(
  input: Omit<LeaderboardEntry, 'id' | 'achievedAt'>
): RecordSaveResult {
  const existing = loadLeaderboard();

  const prevMapScores = existing.filter((e) => e.mapId === input.mapId);
  const prevBestMapScore =
    prevMapScores.length > 0 ? Math.max(...prevMapScores.map((e) => e.score)) : -1;

  const prevMapVictories = prevMapScores.filter((e) => e.outcome === 'victory');
  const prevBestMapTime =
    prevMapVictories.length > 0
      ? Math.min(...prevMapVictories.map((e) => e.durationSec))
      : Infinity;

  const entry: LeaderboardEntry = {
    ...input,
    id: `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    houseName: input.houseName.trim() || 'House Ironhold',
    heraldry: { ...input.heraldry },
    durationSec: Math.max(1, Math.round(input.durationSec)),
    achievedAt: Date.now(),
  };

  const isNewHighScore = entry.score > prevBestMapScore && entry.score > 0;
  const isNewBestTime =
    entry.outcome === 'victory' && entry.durationSec < prevBestMapTime;

  const nextEntries = pruneEntries([...existing, entry]);
  persistLeaderboard(nextEntries);

  const mapRanked = nextEntries
    .filter((e) => e.mapId === entry.mapId)
    .sort((a, b) => b.score - a.score || a.durationSec - b.durationSec);
  const rank = Math.max(1, mapRanked.findIndex((e) => e.id === entry.id) + 1);

  return {
    entry,
    isNewHighScore,
    isNewBestTime,
    rank,
    entries: nextEntries,
  };
}

export function getMapRecordSummaries(
  entries: LeaderboardEntry[]
): Record<MapId, MapRecordSummary> {
  const result = {} as Record<MapId, MapRecordSummary>;
  for (const mapId of MAP_ORDER) {
    const forMap = entries.filter((e) => e.mapId === mapId);
    const victories = forMap.filter((e) => e.outcome === 'victory');
    result[mapId] = {
      mapId,
      victories: victories.length,
      bestScore: forMap.length > 0 ? Math.max(...forMap.map((e) => e.score)) : null,
      bestTimeSec:
        victories.length > 0 ? Math.min(...victories.map((e) => e.durationSec)) : null,
    };
  }
  return result;
}
