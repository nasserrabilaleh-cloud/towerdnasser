import React, { useMemo, useState } from 'react';
import { Clock, Crown, Trash2, Trophy, X } from 'lucide-react';
import { DIFFICULTY_DEFINITIONS } from '../game/difficulty';
import {
  formatDuration,
  formatShortDate,
  getMapRecordSummaries,
  LeaderboardEntry,
} from '../game/leaderboard';
import { MAP_DEFINITIONS, MAP_ORDER } from '../game/maps';
import { MapId } from '../game/types';
import { CoatOfArmsShield } from './HeraldryEmblem';

interface LeaderboardModalProps {
  entries: LeaderboardEntry[];
  initialMapFilter?: MapId | 'all';
  highlightEntryId?: string | null;
  onClearRecords: () => void;
  onClose: () => void;
}

type LeaderboardTab = 'high_scores' | 'best_times';

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  entries,
  initialMapFilter = 'all',
  highlightEntryId = null,
  onClearRecords,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('high_scores');
  const [mapFilter, setMapFilter] = useState<MapId | 'all'>(initialMapFilter);
  const [confirmClear, setConfirmClear] = useState(false);

  const mapSummaries = useMemo(() => getMapRecordSummaries(entries), [entries]);

  const filteredEntries = useMemo(() => {
    const byMap =
      mapFilter === 'all' ? entries : entries.filter((e) => e.mapId === mapFilter);

    if (activeTab === 'best_times') {
      return byMap
        .filter((e) => e.outcome === 'victory')
        .sort((a, b) => a.durationSec - b.durationSec || b.score - a.score)
        .slice(0, 15);
    }

    return [...byMap]
      .sort((a, b) => b.score - a.score || a.durationSec - b.durationSec)
      .slice(0, 15);
  }, [entries, mapFilter, activeTab]);

  const totalVictories = useMemo(
    () => entries.filter((e) => e.outcome === 'victory').length,
    [entries]
  );

  const allTimeBestScore = useMemo(
    () => (entries.length > 0 ? Math.max(...entries.map((e) => e.score)) : null),
    [entries]
  );

  const allTimeFastestVictory = useMemo(() => {
    const victories = entries.filter((e) => e.outcome === 'victory');
    if (victories.length === 0) return null;
    return Math.min(...victories.map((e) => e.durationSec));
  }, [entries]);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#090705]/84 p-4"
      onClick={onClose}
    >
      <div
        className="aoe-banner relative flex max-h-[90vh] w-full max-w-3xl flex-col rounded-xs p-5 text-[#efe5cf]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Antique Bronze Corner Rivets */}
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

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#4a371e] pb-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-[#e6b95c]" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-[#f7ebd2]">
                Hall of Chronicles
              </h2>
              <p className="text-[11px] text-[#b9a788]">
                Local campaign victories, high scores, and fastest battle clears
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="aoe-slot cursor-pointer rounded-xs p-1.5 text-[#cbb894] hover:text-[#f7ebd2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Top Campaign Summary Strip */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <div className="aoe-plate rounded-xs px-3 py-2">
            <div className="text-[10px] font-semibold tracking-wider text-[#a69273]">
              Campaign Victories
            </div>
            <div className="font-mono-num mt-0.5 flex items-baseline gap-1.5 text-lg font-bold text-[#f6e8cb] tabular-nums">
              <span>{totalVictories}</span>
              <span className="text-[11px] font-normal text-[#9c8767]">
                of {entries.length} {entries.length === 1 ? 'battle' : 'battles'}
              </span>
            </div>
          </div>

          <div className="aoe-plate rounded-xs px-3 py-2">
            <div className="text-[10px] font-semibold tracking-wider text-[#a69273]">
              All-Time High Score
            </div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-[#f4cf7a] tabular-nums">
              {allTimeBestScore !== null ? allTimeBestScore.toLocaleString() : '—'}
            </div>
          </div>

          <div className="aoe-plate rounded-xs px-3 py-2">
            <div className="text-[10px] font-semibold tracking-wider text-[#a69273]">
              Fastest Victory
            </div>
            <div className="font-mono-num mt-0.5 text-lg font-bold text-[#9bd2eb] tabular-nums">
              {allTimeFastestVictory !== null ? formatDuration(allTimeFastestVictory) : '—'}
            </div>
          </div>
        </div>

        {/* Per-Realm Best Records Strip */}
        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
          {MAP_ORDER.map((id) => {
            const def = MAP_DEFINITIONS[id];
            const summary = mapSummaries[id];
            const active = mapFilter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMapFilter(active ? 'all' : id)}
                className={`flex cursor-pointer flex-col rounded-xs px-2.5 py-1.5 text-left transition-colors ${
                  active ? 'aoe-slot-active' : 'aoe-slot'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display truncate text-xs font-bold text-[#f5e7ca]">
                    {def.name}
                  </span>
                  <span
                    className="shrink-0 text-[10px] font-semibold"
                    style={{ color: def.accentHex }}
                  >
                    {summary.victories} {summary.victories === 1 ? 'Win' : 'Wins'}
                  </span>
                </div>
                <div className="font-mono-num mt-0.5 flex items-center gap-1.5 text-[10px] text-[#b9a788] tabular-nums">
                  <span>
                    Best{' '}
                    <strong className="text-[#f0d697]">
                      {summary.bestScore !== null ? summary.bestScore.toLocaleString() : '—'}
                    </strong>
                  </span>
                  <span className="text-[#5e492c]" aria-hidden="true">
                    ·
                  </span>
                  <span>
                    Time{' '}
                    <strong className="text-[#d9e7ee]">
                      {summary.bestTimeSec !== null ? formatDuration(summary.bestTimeSec) : '—'}
                    </strong>
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Interactive Mode & Realm Filter Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="aoe-plate flex items-center gap-0.5 rounded-xs p-0.5">
            <button
              type="button"
              onClick={() => setActiveTab('high_scores')}
              className={`flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'high_scores'
                  ? 'bg-[#b38232] text-[#140f08]'
                  : 'text-[#b5a284] hover:text-[#f5e7ca]'
              }`}
            >
              <Crown className="h-3.5 w-3.5" />
              <span>High Scores</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('best_times')}
              className={`flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === 'best_times'
                  ? 'bg-[#b38232] text-[#140f08]'
                  : 'text-[#b5a284] hover:text-[#f5e7ca]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Fastest Victories</span>
            </button>
          </div>

          <div className="aoe-plate flex flex-wrap items-center gap-0.5 rounded-xs p-0.5">
            <button
              type="button"
              onClick={() => setMapFilter('all')}
              className={`cursor-pointer rounded-xs px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                mapFilter === 'all'
                  ? 'border border-[#9e7a40] bg-[#332617] text-[#f6e0ae]'
                  : 'border border-transparent text-[#a39278] hover:text-[#efe5cf]'
              }`}
            >
              All Realms
            </button>
            {MAP_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setMapFilter(id)}
                className={`cursor-pointer rounded-xs px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  mapFilter === id
                    ? 'border border-[#9e7a40] bg-[#332617] text-[#f6e0ae]'
                    : 'border border-transparent text-[#a39278] hover:text-[#efe5cf]'
                }`}
              >
                {MAP_DEFINITIONS[id].name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Ranked Records Table */}
        <div className="aoe-plate mt-3 min-h-[210px] flex-1 overflow-auto rounded-xs">
          {filteredEntries.length === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center px-6 text-center">
              <Trophy className="h-8 w-8 text-[#5e4a2d]" />
              <div className="font-display mt-2 text-sm font-bold text-[#d9c7a6]">
                {activeTab === 'best_times'
                  ? 'No Campaign Victories Recorded'
                  : 'No Battles Inscribed Yet'}
              </div>
              <p className="mt-1 max-w-sm text-xs text-[#9c8767]">
                {activeTab === 'best_times'
                  ? 'Withstand all 20 siege waves to claim a fastest victory time on this battlefield.'
                  : 'Complete a siege battle to record your score, duration, and royal coat of arms.'}
              </p>
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#3d2e1b] bg-[#16110c] text-[10px] font-semibold tracking-wider text-[#a69273]">
                  <th className="w-10 px-3 py-2 text-center">#</th>
                  <th className="px-2 py-2">House</th>
                  <th className="px-2 py-2">Realm</th>
                  <th className="px-2 py-2">Result</th>
                  <th className="px-2 py-2 text-right">Score</th>
                  <th className="px-2 py-2 text-right">Time</th>
                  <th className="hidden px-2 py-2 text-right sm:table-cell">Slain</th>
                  <th className="hidden px-3 py-2 text-right md:table-cell">Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry, index) => {
                  const isHighlighted = highlightEntryId === entry.id;
                  const mapDef = MAP_DEFINITIONS[entry.mapId] || MAP_DEFINITIONS.highland_keep;
                  const diffDef =
                    DIFFICULTY_DEFINITIONS[entry.difficulty ?? 'commander'] ||
                    DIFFICULTY_DEFINITIONS.commander;
                  return (
                    <tr
                      key={entry.id}
                      className={`border-b border-[#2b2115] last:border-b-0 ${
                        isHighlighted
                          ? 'bg-[#3b2c15]/85'
                          : index % 2 === 0
                          ? 'bg-[#120e0a]/60'
                          : 'bg-[#17120d]/50'
                      }`}
                    >
                      <td className="font-mono-num px-3 py-2 text-center font-bold tabular-nums">
                        <span
                          className={
                            index === 0
                              ? 'text-[#f5cf70]'
                              : index === 1
                              ? 'text-[#d4dce6]'
                              : index === 2
                              ? 'text-[#d49663]'
                              : 'text-[#87755b]'
                          }
                        >
                          {index + 1}
                        </span>
                      </td>
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-2">
                          <CoatOfArmsShield
                            config={entry.heraldry}
                            className="h-5 w-4 shrink-0"
                          />
                          <span className="max-w-[140px] truncate font-semibold text-[#f3e6cc]">
                            {entry.houseName}
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        <div className="text-[#cbb894]">{mapDef.name}</div>
                        <div
                          className="text-[10px] font-semibold"
                          style={{ color: diffDef.accentHex }}
                        >
                          {diffDef.name}
                        </div>
                      </td>
                      <td className="px-2 py-2 whitespace-nowrap">
                        {entry.mode === 'endless' ? (
                          <span className="font-semibold text-[#8be6d5]">
                            Endless · Wave {entry.wave}
                          </span>
                        ) : entry.outcome === 'victory' ? (
                          <span className="font-semibold text-[#e8c36b]">
                            Victory · {entry.livesRemaining} HP
                          </span>
                        ) : (
                          <span className="text-[#a89477]">
                            Wave {entry.wave}/{entry.totalWaves}
                          </span>
                        )}
                      </td>
                      <td className="font-mono-num px-2 py-2 text-right font-bold text-[#f7da92] tabular-nums">
                        {entry.score.toLocaleString()}
                      </td>
                      <td className="font-mono-num px-2 py-2 text-right font-semibold text-[#cde2ec] tabular-nums">
                        {formatDuration(entry.durationSec)}
                      </td>
                      <td className="font-mono-num hidden px-2 py-2 text-right text-[#cbb894] tabular-nums sm:table-cell">
                        {entry.kills}
                      </td>
                      <td className="hidden px-3 py-2 text-right text-[11px] text-[#8f7d63] whitespace-nowrap md:table-cell">
                        {formatShortDate(entry.achievedAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-[11px] text-[#968366]">
            Saved locally on this device · Faster victories and harder realms multiply score
          </span>

          <div className="flex items-center gap-2">
            {entries.length > 0 &&
              (confirmClear ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClearRecords();
                      setConfirmClear(false);
                    }}
                    className="aoe-btn-crimson cursor-pointer rounded-xs px-3 py-1 text-[11px] font-semibold whitespace-nowrap"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="aoe-slot cursor-pointer rounded-xs px-3 py-1 text-[11px] font-semibold text-[#cbb894] whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="aoe-slot flex cursor-pointer items-center gap-1 rounded-xs px-2.5 py-1 text-[11px] font-semibold text-[#c99d95] hover:text-[#f2c4bc] whitespace-nowrap"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear Records</span>
                </button>
              ))}

            <button
              type="button"
              onClick={onClose}
              className="aoe-btn-gold font-display cursor-pointer rounded-xs px-5 py-1 text-xs font-bold tracking-wider uppercase"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
