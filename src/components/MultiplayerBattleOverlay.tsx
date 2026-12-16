import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Flag,
  Lock,
  RotateCcw,
  Send,
  Shield,
  Swords,
  TrendingUp,
} from 'lucide-react';
import { ARMY_DEFINITIONS } from '../game/armies';
import { formatDuration } from '../game/leaderboard';
import {
  MULTIPLAYER_TROOP_SENDS,
  type MultiplayerRoomSnapshot,
  type MultiplayerTroopSendOption,
} from '../game/multiplayerTypes';
import { CoatOfArmsShield, HeraldryBannerPreview } from './HeraldryEmblem';

interface MultiplayerBattleOverlayProps {
  room: MultiplayerRoomSnapshot;
  playerId: string;
  gold: number;
  ecoNextTimestamp: number;
  lastSentId: string | null;
  onSendTroop: (option: MultiplayerTroopSendOption) => void;
  onForfeit: () => void;
  onRematch: () => void;
  onLeaveRoom: () => void;
}

export const MultiplayerBattleOverlay: React.FC<MultiplayerBattleOverlayProps> = ({
  room,
  playerId,
  gold,
  ecoNextTimestamp,
  lastSentId,
  onSendTroop,
  onForfeit,
  onRematch,
  onLeaveRoom,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (room.status !== 'active') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 120);
    return () => window.clearInterval(id);
  }, [room.status]);

  const me = room.players.find((p) => p.id === playerId) ?? null;
  const rival = room.players.find((p) => p.id !== playerId) ?? null;

  const ecoRemainingMs = Math.max(0, ecoNextTimestamp - nowMs);
  const ecoProgressPct = Math.max(
    0,
    Math.min(100, ((room.ecoIntervalMs - ecoRemainingMs) / Math.max(1, room.ecoIntervalMs)) * 100)
  );
  const ecoSecText = Math.max(1, Math.ceil(ecoRemainingMs / 1000));

  const rivalLivesPct = rival
    ? Math.max(0, Math.min(100, (rival.lives / Math.max(1, rival.maxLives)) * 100))
    : 0;

  // =========================================================================
  // HEAD-TO-HEAD MATCH FINISHED OVERLAY
  // =========================================================================
  if (room.status === 'finished') {
    const iWon = room.winnerId === playerId;
    const reasonText =
      room.winReason === 'forfeit'
        ? iWon
          ? 'Your rival sounded the retreat.'
          : 'You surrendered the siege.'
        : room.winReason === 'disconnect'
        ? iWon
          ? 'Your rival lost connection to the battlefield.'
          : 'Connection lost during the siege.'
        : iWon
        ? 'Your assault shattered the rival citadel gates!'
        : 'Your citadel walls fell to the rival siege.';

    return (
      <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#0a0806]/84 p-5">
        <div className="aoe-banner relative w-full max-w-xl rounded-xs p-6 text-center text-[#efe5cf]">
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

          <div className="text-[11px] font-bold tracking-widest text-[#d4a652] uppercase">
            1v1 Siege Duel · Room {room.code} · Round {room.round} · {formatDuration(room.elapsedSec)}
          </div>
          <h2 className="font-display mt-1 text-2xl font-bold text-[#faf0d9]">
            {iWon ? 'Victory in Siege Duel' : 'Defeat at the Bastion'}
          </h2>
          <p className="mt-1 text-xs text-[#cbb894]">{reasonText}</p>

          {/* Head-to-Head Commander Comparison */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {[me, rival].map((p, idx) => {
              if (!p) return null;
              const isWinner = room.winnerId === p.id;
              const army = ARMY_DEFINITIONS[p.armyId] || ARMY_DEFINITIONS.iron_crown;
              return (
                <div
                  key={p.id}
                  className={`aoe-plate rounded-xs p-3 text-left ${
                    isWinner ? 'border-[#e6b95c]' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <HeraldryBannerPreview config={p.heraldry} className="h-12 w-9 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold tracking-wider uppercase">
                        <span className={isWinner ? 'text-[#f4cf7a]' : 'text-[#9c8767]'}>
                          {idx === 0 ? 'You' : 'Rival'} · {isWinner ? 'Victor' : 'Defeated'}
                        </span>
                      </div>
                      <div className="font-display truncate text-sm font-bold text-[#faf0d9]">
                        {p.houseName}
                      </div>
                      <div className="text-[10px] font-semibold" style={{ color: army.accentHex }}>
                        {army.shortName}
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-x-2 gap-y-1 border-t border-[#3a2d1b] pt-2 font-mono-num text-[11px] tabular-nums">
                    <div className="text-[#a69273]">
                      Lives{' '}
                      <strong className="text-[#f5e7ca]">
                        {p.lives}/{p.maxLives}
                      </strong>
                    </div>
                    <div className="text-[#a69273]">
                      Eco <strong className="text-[#9be084]">+{p.eco}g</strong>
                    </div>
                    <div className="text-[#a69273]">
                      Sent <strong className="text-[#f4cf7a]">{p.troopsSent}</strong>
                    </div>
                    <div className="text-[#a69273]">
                      Slain <strong className="text-[#d9e7ee]">{p.kills}</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {room.players.length === 2 && (
              <button
                type="button"
                onClick={onRematch}
                disabled={Boolean(me?.rematchReady)}
                className="aoe-btn-gold font-display inline-flex cursor-pointer items-center gap-2 rounded-xs px-5 py-2 text-xs font-bold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-65"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>
                  {me?.rematchReady ? 'Waiting for Rival Rematch...' : 'Rematch in Room'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onLeaveRoom}
              className="aoe-slot font-display inline-flex cursor-pointer items-center gap-1.5 rounded-xs px-5 py-2 text-xs font-bold tracking-wider text-[#f3e6cc] uppercase"
            >
              <span>Leave Battle Room</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (room.status !== 'active') return null;

  return (
    <>
      {/* =================================================================== */}
      {/* TOP SUB-BAR: ECO CYCLE PROGRESS + LIVE RIVAL STATUS                 */}
      {/* =================================================================== */}
      <div className="pointer-events-none fixed top-[44px] right-2.5 left-2.5 z-20 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Room Code + Authoritative Eco Countdown */}
        <div className="aoe-plate pointer-events-auto flex items-center gap-2.5 rounded-xs border-[#9e7a40]/80 px-2.5 py-1 text-[11px]">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <TrendingUp className="h-3.5 w-3.5 text-[#9be084]" />
            <span className="text-[#bfa989]">Eco</span>
            <strong className="font-mono-num font-bold text-[#9be084] tabular-nums">
              +{me?.eco ?? 250}g
            </strong>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="h-1.5 w-16 overflow-hidden rounded-xs border border-[#3c2d19] bg-[#14100b]">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${ecoProgressPct}%`,
                  background: 'linear-gradient(90deg, #5ca34b 0%, #a5eb8f 100%)',
                }}
              />
            </div>
            <span className="font-mono-num w-6 text-[10px] text-[#cbb894] tabular-nums">
              {ecoSecText}s
            </span>
          </div>

          <span className="hidden text-[#5a4526] sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="hidden font-mono-num text-[10px] text-[#cbb894] sm:inline">
            Room <strong className="text-[#f4cf7a]">{room.code}</strong>
          </span>
        </div>

        {/* Right: Rival House Live Telemetry & Forfeit */}
        {rival && (
          <div className="aoe-plate pointer-events-auto flex items-center gap-2.5 rounded-xs border-[#8c3d38]/85 px-2.5 py-1 text-[11px]">
            <div className="flex items-center gap-1.5">
              <CoatOfArmsShield config={rival.heraldry} className="h-4.5 w-3.5 shrink-0" />
              <span className="max-w-[115px] truncate font-bold text-[#f5d8d0]">
                {rival.houseName}
              </span>
              {!rival.connected && (
                <span className="text-[10px] font-semibold text-[#f08a3c]">(Reconnecting)</span>
              )}
            </div>

            <div className="flex items-center gap-1.5 whitespace-nowrap">
              <Shield className="h-3.5 w-3.5 text-[#d94d48]" />
              <div className="hidden h-1.5 w-14 overflow-hidden rounded-xs border border-[#4a2624] bg-[#1a0d0c] sm:block">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${rivalLivesPct}%`,
                    background: 'linear-gradient(90deg, #8c1e1a 0%, #e04f47 100%)',
                  }}
                />
              </div>
              <span className="font-mono-num font-bold text-[#f7e2d9] tabular-nums">
                {rival.lives}
                <span className="text-[#8e7468]">/{rival.maxLives}</span>
              </span>
            </div>

            <span className="hidden text-[#5a4526] md:inline" aria-hidden="true">
              ·
            </span>
            <span className="hidden font-mono-num text-[10px] text-[#cbb894] tabular-nums md:inline">
              Eco <strong className="text-[#f4cf7a]">+{rival.eco}</strong> · {rival.towersBuilt}{' '}
              Towers
            </span>

            {confirmForfeit ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmForfeit(false);
                    onForfeit();
                  }}
                  className="aoe-btn-crimson cursor-pointer rounded-xs px-2 py-0.5 text-[10px] font-bold"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmForfeit(false)}
                  className="aoe-slot cursor-pointer rounded-xs px-1.5 py-0.5 text-[10px] text-[#cbb894]"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmForfeit(true)}
                title="Forfeit this 1v1 duel"
                className="aoe-slot flex cursor-pointer items-center gap-1 rounded-xs px-2 py-0.5 text-[10px] font-semibold text-[#d99d95] hover:text-[#f7c8c1]"
              >
                <Flag className="h-3 w-3" />
                <span className="hidden sm:inline">Forfeit</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* RIGHT-EDGE BLOONS BATTLES TROOP SEND DRAWER                         */}
      {/* =================================================================== */}
      <aside
        className="pointer-events-none fixed top-[84px] right-2.5 z-20 flex items-start gap-1"
        aria-label="Send troops to rival"
      >
        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          title={drawerOpen ? 'Collapse Troop Sends' : 'Open Troop Sends'}
          className="aoe-slot pointer-events-auto mt-1 flex cursor-pointer items-center gap-1 rounded-xs border-[#9e7a40] px-1.5 py-2 text-[10px] font-bold text-[#f4d793]"
        >
          {drawerOpen ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <>
              <ChevronLeft className="h-3.5 w-3.5" />
              <Swords className="h-3.5 w-3.5 text-[#e6b95c]" />
            </>
          )}
        </button>

        {drawerOpen && (
          <div className="aoe-panel pointer-events-auto flex max-h-[calc(100vh-225px)] w-[258px] flex-col overflow-hidden rounded-xs p-2">
            <div className="flex items-center justify-between border-b border-[#4a371e] pb-1.5">
              <div className="flex items-center gap-1.5">
                <Send className="h-3.5 w-3.5 text-[#e6b95c]" />
                <span className="font-display text-xs font-bold tracking-wide text-[#faf0d9]">
                  Send Assault
                </span>
              </div>
              <span className="font-mono-num text-[10px] font-semibold text-[#cbb894] tabular-nums">
                Round {room.round}
              </span>
            </div>

            <div className="mt-1.5 grid grid-cols-2 gap-1 overflow-y-auto pr-0.5">
              {MULTIPLAYER_TROOP_SENDS.map((opt) => {
                const locked = room.round < opt.unlockRound;
                const canAfford = !locked && gold >= opt.cost;
                const justSent = lastSentId === opt.id;
                const ecoPositive = opt.ecoDelta >= 0;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={locked || !canAfford}
                    onClick={() => onSendTroop(opt)}
                    title={
                      locked
                        ? `${opt.name} unlocks at Round ${opt.unlockRound}`
                        : `Send ${opt.count}× ${opt.name} to rival for ${opt.cost}g (${
                            ecoPositive ? `+${opt.ecoDelta}` : opt.ecoDelta
                          } Eco)`
                    }
                    className={`flex flex-col justify-between rounded-xs px-2 py-1.5 text-left transition-all ${
                      locked
                        ? 'cursor-not-allowed border border-[#2d2317] bg-[#14100c]/85 opacity-55'
                        : justSent
                        ? 'aoe-slot-active cursor-pointer'
                        : canAfford
                        ? opt.isBoss
                          ? 'aoe-slot cursor-pointer border-[#9e4738] hover:border-[#ef725d]'
                          : opt.isAir
                          ? 'aoe-slot cursor-pointer border-[#34698a] hover:border-[#6dc4f2]'
                          : 'aoe-slot cursor-pointer hover:border-[#d4a652]'
                        : 'aoe-slot cursor-not-allowed opacity-55'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className="truncate text-[10px] font-bold"
                        style={{ color: locked ? '#87765e' : '#f7ebd2' }}
                      >
                        {opt.shortName}
                      </span>
                      {locked ? (
                        <span className="flex items-center gap-0.5 font-mono-num text-[9px] text-[#8c785c]">
                          <Lock className="h-2.5 w-2.5" />
                          R{opt.unlockRound}
                        </span>
                      ) : (
                        <span
                          className="shrink-0 text-[9px] font-semibold"
                          style={{ color: opt.accentHex }}
                        >
                          {opt.tag}
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-center justify-between gap-1 font-mono-num text-[10px] tabular-nums">
                      <span
                        className={`flex items-center gap-0.5 font-bold ${
                          canAfford ? 'text-[#f6d98c]' : 'text-[#b87b6e]'
                        }`}
                      >
                        <Coins className="h-2.5 w-2.5 text-[#e6b95c]" />
                        {opt.cost}
                      </span>
                      <span
                        className={`font-semibold ${
                          ecoPositive ? 'text-[#87db9c]' : 'text-[#eb756a]'
                        }`}
                      >
                        {ecoPositive ? `+${opt.ecoDelta}` : opt.ecoDelta} Eco
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>
    </>
  );
};
