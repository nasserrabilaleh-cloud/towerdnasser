import React, { useMemo, useState } from 'react';
import { Award, Lock, Trash2, X } from 'lucide-react';
import {
  ACHIEVEMENT_DEFINITIONS,
  AchievementDefinition,
  AchievementIconKind,
  AchievementTier,
} from '../game/achievements';

interface AchievementsModalProps {
  unlocked: Record<string, number>;
  onClearAchievements: () => void;
  onClose: () => void;
}

const TIER_META: Record<
  AchievementTier,
  {
    label: string;
    rimLight: string;
    rimDark: string;
    fillTop: string;
    fillBot: string;
    glyph: string;
    textHex: string;
  }
> = {
  bronze: {
    label: 'Bronze',
    rimLight: '#e0a56b',
    rimDark: '#6b3e1b',
    fillTop: '#4a2b14',
    fillBot: '#241409',
    glyph: '#f3c694',
    textHex: '#e2a970',
  },
  silver: {
    label: 'Silver',
    rimLight: '#e4edf5',
    rimDark: '#5b6b7d',
    fillTop: '#364352',
    fillBot: '#1b222b',
    glyph: '#edf4fa',
    textHex: '#c6d8e8',
  },
  gold: {
    label: 'Gold',
    rimLight: '#fae08c',
    rimDark: '#8c6018',
    fillTop: '#593d12',
    fillBot: '#291b07',
    glyph: '#ffe79e',
    textHex: '#f5cf70',
  },
  imperial: {
    label: 'Imperial',
    rimLight: '#ffbe6b',
    rimDark: '#801c22',
    fillTop: '#6e1920',
    fillBot: '#2b090d',
    glyph: '#ffe4a8',
    textHex: '#ffae66',
  },
};

function renderMedallionGlyph(icon: AchievementIconKind, color: string) {
  switch (icon) {
    case 'swords':
      return (
        <g stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" fill="none">
          <path d="M14 14 L34 34 M34 14 L14 34" />
          <path d="M12 20 L20 12 M28 12 L36 20" />
          <path d="M14 31 L17 34 M34 31 L31 34" />
        </g>
      );
    case 'tower':
      return (
        <g fill={color}>
          <path d="M15 35 V20 L13 18 V12 H17 V15 H21 V12 H27 V15 H31 V12 H35 V18 L33 20 V35 Z" />
          <rect x="21.5" y="24" width="5" height="11" rx="2.5" fill="#18120c" />
        </g>
      );
    case 'coins':
      return (
        <g stroke={color} strokeWidth="1.9" fill="none">
          <ellipse cx="21" cy="18" rx="7.5" ry="3.4" fill={color} fillOpacity="0.22" />
          <path d="M13.5 18 V26 C13.5 28 16.8 29.4 21 29.4 C25.2 29.4 28.5 28 28.5 26 V18" />
          <ellipse cx="28" cy="24.5" rx="6.5" ry="3" fill={color} fillOpacity="0.3" />
          <path d="M21.5 24.5 V31.5 C21.5 33.2 24.4 34.4 28 34.4 C31.6 34.4 34.5 33.2 34.5 31.5 V24.5" />
        </g>
      );
    case 'beacon':
      return (
        <g stroke={color} strokeWidth="1.9" strokeLinecap="round" fill="none">
          <circle cx="24" cy="19" r="3.6" fill={color} />
          <path d="M24 23 V35 M19 35 H29" />
          <path d="M16.5 14 C13.5 17 13.5 21 16.5 24 M31.5 14 C34.5 17 34.5 21 31.5 24" />
          <path d="M12.5 11 C8.5 15.5 8.5 22.5 12.5 27 M35.5 11 C39.5 15.5 39.5 22.5 35.5 27" opacity="0.65" />
        </g>
      );
    case 'dragon':
      return (
        <g fill={color}>
          <path d="M10 21 C13 14 19 13 22 18 L24 12 L26 18 C29 13 35 14 38 21 C34 22 31 24 29 27 L24 36 L19 27 C17 24 14 22 10 21 Z" />
          <circle cx="21.5" cy="22" r="1.3" fill="#180f0a" />
          <circle cx="26.5" cy="22" r="1.3" fill="#180f0a" />
        </g>
      );
    case 'arsenal':
      return (
        <g fill={color}>
          <polygon points="24,10 27.6,18.5 36.8,19.3 29.8,25.3 31.9,34.4 24,29.6 16.1,34.4 18.2,25.3 11.2,19.3 20.4,18.5" />
          <circle cx="24" cy="23.5" r="3.1" fill="#1a120a" />
        </g>
      );
    case 'gear':
      return (
        <g fill={color}>
          <path d="M21.8 11 H26.2 L27 14.5 L30.2 15.8 L33.2 13.8 L36.2 16.8 L34.2 19.8 L35.5 23 L39 23.8 V28.2 L35.5 29 L34.2 32.2 L36.2 35.2 L33.2 38.2 L30.2 36.2 L27 37.5 L26.2 41 H21.8 L21 37.5 L17.8 36.2 L14.8 38.2 L11.8 35.2 L13.8 32.2 L12.5 29 L9 28.2 V23.8 L12.5 23 L13.8 19.8 L11.8 16.8 L14.8 13.8 L17.8 15.8 L21 14.5 Z" transform="scale(0.84) translate(4.5, 3)" />
          <circle cx="24" cy="24" r="4.4" fill="#18120c" />
        </g>
      );
    case 'crown':
      return (
        <g fill={color}>
          <path d="M11 31 L13 17 L20 23 L24 14 L28 23 L35 17 L37 31 Z" />
          <rect x="11.5" y="32.5" width="25" height="3" rx="1" />
        </g>
      );
    case 'shield':
      return (
        <g fill={color}>
          <path d="M24 11 L35 15 V24 C35 30.2 30.2 34.8 24 37.5 C17.8 34.8 13 30.2 13 24 V15 Z" />
          <path d="M24 15.5 V33 M17.5 22.5 H30.5" stroke="#1a110b" strokeWidth="2.4" />
        </g>
      );
    case 'infinity':
      return (
        <path
          d="M17.5 29 C13.5 29 11 26.8 11 24 C11 21.2 13.5 19 17.5 19 C21.5 19 26.5 29 30.5 29 C34.5 29 37 26.8 37 24 C37 21.2 34.5 19 30.5 19 C26.5 19 21.5 29 17.5 29 Z"
          stroke={color}
          strokeWidth="2.8"
          fill="none"
          strokeLinecap="round"
        />
      );
    case 'volcano':
      return (
        <g fill={color}>
          <path d="M10 35 L19 18 H29 L38 35 Z" />
          <path d="M20 18 L24 24 L28 18" fill="#1a100c" />
          <path d="M21 15 C21 12 24 10 24 10 C24 10 27 12 27 15 C27 16.5 25.6 17.5 24 17.5 C22.4 17.5 21 16.5 21 15 Z" />
        </g>
      );
    case 'banners':
      return (
        <g fill={color}>
          <path d="M11 13 H18 V32 L14.5 28.5 L11 32 Z" />
          <path d="M20.5 11 H27.5 V35 L24 31 L20.5 35 Z" />
          <path d="M30 13 H37 V32 L33.5 28.5 L30 32 Z" />
        </g>
      );
  }
}

/** Carved heraldic octagonal wax-and-metal medallion for both Hall of Honors & unlock toasts */
export const AchievementMedallion: React.FC<{
  tier: AchievementTier;
  icon: AchievementIconKind;
  unlocked: boolean;
  className?: string;
}> = ({ tier, icon, unlocked, className = 'h-11 w-11' }) => {
  const palette = TIER_META[tier];
  const gradId = `med_${tier}_${icon}_${unlocked ? 'u' : 'l'}`;

  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={unlocked ? palette.fillTop : '#211b15'} />
          <stop offset="100%" stopColor={unlocked ? palette.fillBot : '#120e0a'} />
        </linearGradient>
      </defs>
      {/* Outer Hammered Octagonal Rim */}
      <polygon
        points="15,3 33,3 45,15 45,33 33,45 15,45 3,33 3,15"
        fill={`url(#${gradId})`}
        stroke={unlocked ? palette.rimLight : '#473927'}
        strokeWidth="2.4"
      />
      {/* Inner Bevel Ring */}
      <polygon
        points="16.5,6.5 31.5,6.5 41.5,16.5 41.5,31.5 31.5,41.5 16.5,41.5 6.5,31.5 6.5,16.5"
        fill="none"
        stroke={unlocked ? palette.rimDark : '#2b2218'}
        strokeWidth="1.2"
      />
      {renderMedallionGlyph(icon, unlocked ? palette.glyph : '#5c4e3c')}
    </svg>
  );
};

function formatUnlockDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return 'Earned';
  }
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  unlocked,
  onClearAchievements,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | 'earned' | 'locked'>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const stats = useMemo(() => {
    let earnedCount = 0;
    let earnedPoints = 0;
    let totalPoints = 0;
    for (const def of ACHIEVEMENT_DEFINITIONS) {
      totalPoints += def.points;
      if (unlocked[def.id]) {
        earnedCount += 1;
        earnedPoints += def.points;
      }
    }
    return {
      earnedCount,
      totalCount: ACHIEVEMENT_DEFINITIONS.length,
      earnedPoints,
      totalPoints,
      pct: Math.round((earnedCount / Math.max(1, ACHIEVEMENT_DEFINITIONS.length)) * 100),
    };
  }, [unlocked]);

  const filteredList: AchievementDefinition[] = useMemo(() => {
    return ACHIEVEMENT_DEFINITIONS.filter((def) => {
      const isEarned = Boolean(unlocked[def.id]);
      if (filter === 'earned') return isEarned;
      if (filter === 'locked') return !isEarned;
      return true;
    });
  }, [filter, unlocked]);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#0a0806]/82 p-4"
      onClick={onClose}
    >
      <div
        className="aoe-banner relative flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xs p-5 text-[#efe5cf]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#4a371e] pb-3">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-[#d4a652] uppercase">
              <Award className="h-3.5 w-3.5 text-[#e6b95c]" />
              <span>Royal Order of the Bastion</span>
            </div>
            <h2 className="font-display mt-0.5 text-xl font-bold text-[#f7ebd2]">
              Hall of Honors
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Close Hall of Honors"
            className="aoe-slot cursor-pointer rounded-xs p-1.5 text-[#cbb894] hover:text-[#f7ebd2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Summary & Filter Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 items-center gap-3 min-w-[220px]">
            <div className="flex-1">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-[#f2dfb6]">
                  Earned{' '}
                  <span className="font-mono-num text-[#f5cf70] tabular-nums">
                    {stats.earnedCount}/{stats.totalCount}
                  </span>
                </span>
                <span className="font-mono-num text-[11px] text-[#cbb894] tabular-nums">
                  {stats.earnedPoints} / {stats.totalPoints} Honor Pts · {stats.pct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-xs border border-[#4f3c22] bg-[#120d09]">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${stats.pct}%`,
                    background: 'linear-gradient(90deg, #9b6c22 0%, #e6bc65 100%)',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="aoe-plate flex items-center gap-0.5 rounded-xs p-0.5">
            {(
              [
                { id: 'all', label: `All (${stats.totalCount})` },
                { id: 'earned', label: `Earned (${stats.earnedCount})` },
                { id: 'locked', label: `Locked (${stats.totalCount - stats.earnedCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`cursor-pointer rounded-xs px-2.5 py-1 text-[11px] font-bold transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-[#b38232] text-[#140f08]'
                    : 'text-[#b5a284] hover:text-[#f5e7ca]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Achievement Cards Grid */}
        <div className="mt-3 grid flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {filteredList.length === 0 ? (
            <div className="aoe-plate col-span-full flex flex-col items-center justify-center rounded-xs py-10 text-center text-xs text-[#9c8767]">
              <Award className="mb-2 h-7 w-7 text-[#6d593d]" />
              <span>
                {filter === 'earned'
                  ? 'No royal honors earned yet. March into battle to claim your first medallion.'
                  : 'Every honor in the realm has been conquered!'}
              </span>
            </div>
          ) : (
            filteredList.map((def) => {
              const earnedTs = unlocked[def.id];
              const isEarned = Boolean(earnedTs);
              const meta = TIER_META[def.tier];
              return (
                <div
                  key={def.id}
                  className={`flex items-center gap-3 rounded-md border p-2.5 transition-colors ${
                    isEarned
                      ? 'aoe-slot-active honor-card-unlocked'
                      : 'border-[#33271a] bg-[#14100b]/90 opacity-75'
                  }`}
                >
                  <AchievementMedallion
                    tier={def.tier}
                    icon={def.icon}
                    unlocked={isEarned}
                    className="h-12 w-12 shrink-0 drop-shadow-[0_3px_6px_rgba(0,0,0,0.7)]"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-display truncate text-xs font-bold ${
                          isEarned ? 'text-[#faf0d9]' : 'text-[#a8987e]'
                        }`}
                      >
                        {def.title}
                      </span>
                      {!isEarned && <Lock className="h-3 w-3 shrink-0 text-[#6e5e49]" />}
                    </div>

                    <p
                      className={`mt-0.5 text-[11px] leading-snug ${
                        isEarned ? 'text-[#d9c9ac]' : 'text-[#877862]'
                      }`}
                    >
                      {def.description}
                    </p>

                    <div className="mt-1 flex items-center gap-1.5 text-[10px] font-semibold">
                      <span style={{ color: isEarned ? meta.textHex : '#7a6a55' }}>
                        {meta.label}
                      </span>
                      <span className="text-[#5a4526]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-num text-[#c7b38f] tabular-nums">
                        +{def.points} pts
                      </span>
                      {isEarned && (
                        <>
                          <span className="text-[#5a4526]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[#9be084]">
                            Claimed {formatUnlockDate(earnedTs)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#4a371e] pt-3 text-[11px]">
          <span className="text-[#9c8767]">Honors are engraved locally in your browser chronicle.</span>
          {stats.earnedCount > 0 && (
            <div className="flex items-center gap-1.5">
              {confirmClear ? (
                <>
                  <span className="text-[#e6a593]">Reset all honors?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAchievements();
                      setConfirmClear(false);
                    }}
                    className="aoe-btn-crimson cursor-pointer rounded-xs px-2.5 py-1 text-[11px] font-semibold"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="aoe-slot cursor-pointer rounded-xs px-2.5 py-1 text-[11px] font-semibold text-[#cbb894]"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="aoe-slot flex cursor-pointer items-center gap-1 rounded-xs px-2.5 py-1 text-[11px] font-semibold text-[#bfa989] hover:text-[#f4d6cf]"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Reset Honors</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
