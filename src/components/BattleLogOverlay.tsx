import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Flag,
  Flame,
  ScrollText,
  ShieldAlert,
  Skull,
  Swords,
} from 'lucide-react';
import { formatDuration } from '../game/leaderboard';
import { BattleLogCategory, BattleLogEntry } from '../game/types';

interface BattleLogOverlayProps {
  entries: BattleLogEntry[];
}

type LogFilter = 'all' | 'kill' | 'trap' | 'boss';

const FILTER_TABS: Array<{ id: LogFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'kill', label: 'Kills' },
  { id: 'trap', label: 'Traps' },
  { id: 'boss', label: 'Bosses' },
];

function EntryIcon({ category }: { category: BattleLogCategory }) {
  switch (category) {
    case 'boss':
      return <Skull className="mt-0.5 h-3 w-3 shrink-0 text-[#f59e0b]" />;
    case 'kill':
      return <Swords className="mt-0.5 h-3 w-3 shrink-0 text-[#d4a652]" />;
    case 'trap':
      return <Flame className="mt-0.5 h-3 w-3 shrink-0 text-[#67e0f5]" />;
    case 'breach':
      return <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-[#f87171]" />;
    default:
      return <Flag className="mt-0.5 h-3 w-3 shrink-0 text-[#bfa989]" />;
  }
}

export const BattleLogOverlay: React.FC<BattleLogOverlayProps> = ({ entries }) => {
  const [collapsed, setCollapsed] = useState(false);
  const [filter, setFilter] = useState<LogFilter>('all');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);

  const filteredEntries = useMemo(() => {
    if (filter === 'all') return entries;
    if (filter === 'boss') {
      return entries.filter((e) => e.category === 'boss' || e.category === 'breach');
    }
    return entries.filter((e) => e.category === filter);
  }, [entries, filter]);

  // Toggle Battle Log with hotkey 'L' (ignoring inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'l' || e.key === 'L') {
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-scroll to latest combat entry when pinned to bottom
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || collapsed) return;
    if (stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [filteredEntries, collapsed]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 26;
  };

  const latestEntry = entries.length > 0 ? entries[entries.length - 1] : null;

  return (
    <aside
      aria-label="Real-time Battle Log"
      className="pointer-events-auto fixed top-[58px] left-2.5 z-20 w-[288px] max-w-[calc(100vw-20px)] select-none"
    >
      <div className="aoe-panel rounded-xs border-[#7d6033] bg-[#16110c]/92 shadow-[0_10px_28px_rgba(0,0,0,0.68)]">
        {/* Header Bar */}
        <div className="flex items-center justify-between gap-2 border-b border-[#3f301b] px-2.5 py-1.5">
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 text-left"
          >
            <ScrollText className="h-3.5 w-3.5 shrink-0 text-[#d4a652]" />
            <span className="font-display text-[11px] font-bold tracking-wider text-[#f3e4c3] uppercase">
              Battle Log
            </span>
            <span className="font-mono-num text-[10px] text-[#9b8667] tabular-nums">
              ({entries.length})
            </span>
            <span className="ml-auto text-[10px] text-[#8d795b]">[L]</span>
            {collapsed ? (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#c99e4e]" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#c99e4e]" />
            )}
          </button>
        </div>

        {/* Collapsed Single-Line Preview */}
        {collapsed ? (
          latestEntry && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[#cbb894]">
              <EntryIcon category={latestEntry.category} />
              <span className="truncate">{latestEntry.message}</span>
            </div>
          )
        ) : (
          <>
            {/* Filter Tabs */}
            <div className="flex items-center border-b border-[#322616] bg-[#110d09]/95 px-1.5">
              {FILTER_TABS.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setFilter(tab.id);
                      stickToBottomRef.current = true;
                    }}
                    className={`cursor-pointer border-b-2 px-2 py-1 text-[10px] font-semibold tracking-wide transition-colors ${
                      active
                        ? 'border-[#d4a652] text-[#fae09e]'
                        : 'border-transparent text-[#8c785b] hover:text-[#d5c3a3]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Live Scrolling Feed */}
            <div
              ref={scrollRef}
              onScroll={handleScroll}
              className="h-[172px] overflow-y-auto px-2 py-1.5"
            >
              {filteredEntries.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-3 text-center text-[11px] text-[#857255]">
                  <span>Awaiting engagement.</span>
                  <span className="mt-0.5 text-[10px] text-[#6d5d45]">
                    Tower kills, trap triggers &amp; boss spawns stream here live.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  {filteredEntries.map((entry) => {
                    const rowTone =
                      entry.category === 'boss'
                        ? 'bg-[#2c1910]/90 text-[#fbe2a8] border border-[#6e4621]'
                        : entry.category === 'breach'
                        ? 'bg-[#2c1212]/90 text-[#fca5a5] border border-[#6e2424]'
                        : entry.category === 'trap'
                        ? 'bg-[#111e24]/80 text-[#c9eef6] border border-[#244452]'
                        : 'bg-[#1c1610]/70 text-[#dfd1b5] border border-transparent';

                    const detailTone =
                      entry.category === 'breach'
                        ? 'text-[#f87171]'
                        : entry.category === 'boss'
                        ? 'text-[#f5c86b]'
                        : entry.category === 'trap'
                        ? 'text-[#7dd3fc]'
                        : 'text-[#e3b963]';

                    return (
                      <div
                        key={entry.id}
                        className={`flex items-start gap-1.5 rounded-xs px-1.5 py-1 text-[11px] leading-snug ${rowTone}`}
                      >
                        <EntryIcon category={entry.category} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-1.5">
                            <span className="break-words font-medium">{entry.message}</span>
                            {entry.detail && (
                              <span
                                className={`font-mono-num shrink-0 text-[10px] font-semibold tabular-nums ${detailTone}`}
                              >
                                {entry.detail}
                              </span>
                            )}
                          </div>
                          <div className="font-mono-num mt-0.5 flex items-center gap-1.5 text-[9px] text-[#8a7659] tabular-nums">
                            <span>{formatDuration(entry.timeSec)}</span>
                            <span aria-hidden="true">·</span>
                            <span>W{entry.wave}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
