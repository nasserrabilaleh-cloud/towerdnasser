import React, { useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  LogOut,
  Shield,
  Swords,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ARMY_DEFINITIONS, ARMY_ORDER } from '../game/armies';
import type { HeraldryConfig } from '../game/heraldry';
import { MAP_DEFINITIONS, MAP_ORDER } from '../game/maps';
import type { MultiplayerRoomSnapshot } from '../game/multiplayerTypes';
import type { ArmyId, MapId } from '../game/types';
import { CoatOfArmsShield, HeraldryBannerPreview } from './HeraldryEmblem';

interface MultiplayerModalProps {
  connected: boolean;
  playerId: string;
  room: MultiplayerRoomSnapshot | null;
  initialJoinCode?: string;
  error: string | null;
  houseName: string;
  armyId: ArmyId;
  mapId: MapId;
  heraldry: HeraldryConfig;
  onCreateRoom: (mapId: MapId) => void;
  onJoinRoom: (code: string) => void;
  onSelectArmy: (armyId: ArmyId) => void;
  onSelectRoomMap: (mapId: MapId) => void;
  onToggleReady: (ready: boolean) => void;
  onLeaveRoom: () => void;
  onClearError: () => void;
  onClose: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  connected,
  playerId,
  room,
  initialJoinCode = '',
  error,
  houseName,
  armyId,
  mapId,
  heraldry,
  onCreateRoom,
  onJoinRoom,
  onSelectArmy,
  onSelectRoomMap,
  onToggleReady,
  onLeaveRoom,
  onClearError,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState(initialJoinCode.toUpperCase());
  const [hostMapId, setHostMapId] = useState<MapId>(mapId);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const me = room?.players.find((p) => p.id === playerId) ?? null;
  const rival = room?.players.find((p) => p.id !== playerId) ?? null;
  const isHost = me?.seat === 'host';
  const activeMapDef = MAP_DEFINITIONS[room?.mapId ?? hostMapId] || MAP_DEFINITIONS.highland_keep;

  const handleCopyCode = () => {
    if (!room) return;
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleCopyInviteLink = () => {
    if (!room) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', room.code);
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#090705]/86 p-4"
      onClick={() => {
        if (!room) onClose();
      }}
    >
      <div
        className="aoe-banner relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-y-auto rounded-xs p-5 text-[#efe5cf]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Hammered Bronze Rivets */}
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
            <Swords className="h-5 w-5 text-[#e6b95c]" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-[#f7ebd2]">
                1v1 Siege Duel · Multiplayer Arena
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-[#b9a788]">
                <span>Head-to-head survival — send troops to raise Eco &amp; break your rival</span>
                <span className="text-[#5e492c]" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    connected ? 'text-[#87db9c]' : 'text-[#e38f7c]'
                  }`}
                >
                  {connected ? (
                    <>
                      <Wifi className="h-3 w-3" />
                      <span>Online</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3" />
                      <span>Connecting...</span>
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={room ? onLeaveRoom : onClose}
            aria-label="Close multiplayer arena"
            className="aoe-slot cursor-pointer rounded-xs p-1.5 text-[#cbb894] hover:text-[#f7ebd2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Error Notice */}
        {error && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xs border border-[#9e3e38] bg-[#2a1312] px-3 py-2 text-xs text-[#f5c4bc]">
            <span>{error}</span>
            <button
              type="button"
              onClick={onClearError}
              className="cursor-pointer text-[11px] font-semibold text-[#e6b95c] hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {!room ? (
          /* =============================================================== */
          /* CREATE OR JOIN ROOM VIEW                                        */
          /* =============================================================== */
          <div className="mt-4 flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {/* Host New Room Card */}
              <div className="aoe-plate flex flex-col justify-between gap-3 rounded-xs p-4">
                <div>
                  <div className="text-[10px] font-bold tracking-widest text-[#d4a652] uppercase">
                    Host a Battle
                  </div>
                  <h3 className="font-display mt-0.5 text-base font-bold text-[#faf0d9]">
                    Create Room Code
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#cbb894]">
                    Open a private 1v1 siege room, select the battlefield, and share the 6-letter
                    code with a challenger.
                  </p>

                  <div className="mt-3">
                    <div className="mb-1 text-[10px] font-semibold tracking-wider text-[#a69273] uppercase">
                      Battlefield Map
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {MAP_ORDER.map((id) => {
                        const def = MAP_DEFINITIONS[id];
                        const active = hostMapId === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setHostMapId(id)}
                            className={`cursor-pointer rounded-xs px-2 py-1.5 text-left text-[11px] font-semibold transition-colors ${
                              active ? 'aoe-slot-active text-[#faf0d9]' : 'aoe-slot text-[#cbb894]'
                            }`}
                          >
                            <div className="truncate">{def.name.split(' ')[0]}</div>
                            <div
                              className="truncate text-[9px] font-medium"
                              style={{ color: def.accentHex }}
                            >
                              {def.difficulty}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!connected}
                  onClick={() => {
                    onClearError();
                    onCreateRoom(hostMapId);
                  }}
                  className="aoe-btn-gold font-display mt-2 w-full cursor-pointer rounded-xs px-4 py-2.5 text-xs font-bold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Create Battle Room
                </button>
              </div>

              {/* Join Existing Room Card */}
              <form
                onSubmit={handleJoinSubmit}
                className="aoe-plate flex flex-col justify-between gap-3 rounded-xs p-4"
              >
                <div>
                  <div className="text-[10px] font-bold tracking-widest text-[#89c9e8] uppercase">
                    Join Challenger
                  </div>
                  <h3 className="font-display mt-0.5 text-base font-bold text-[#faf0d9]">
                    Enter Room Code
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#cbb894]">
                    Have a code from a friend? Type the 6-character code below to enter their war
                    room.
                  </p>

                  <div className="mt-3">
                    <label
                      htmlFor="mp-room-code-input"
                      className="mb-1 block text-[10px] font-semibold tracking-wider text-[#a69273] uppercase"
                    >
                      Room Code
                    </label>
                    <input
                      id="mp-room-code-input"
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) =>
                        setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                      }
                      placeholder="e.g. K7M9P2"
                      className="font-mono-num w-full rounded-xs border border-[#6e542c] bg-[#120e0a] px-3 py-2 text-center text-lg font-bold tracking-[0.28em] text-[#fae09e] uppercase placeholder:text-sm placeholder:tracking-normal placeholder:text-[#6e5f4b] focus:border-[#e6b95c] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!connected || joinCode.trim().length < 4}
                  className="aoe-slot font-display mt-2 w-full cursor-pointer rounded-xs border-[#b58d4b] px-4 py-2.5 text-xs font-bold tracking-wider text-[#faf0d9] uppercase transition-colors hover:border-[#f4d48c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Join Battle Room
                </button>
              </form>
            </div>

            {/* Active House & Army Preview */}
            <div className="aoe-plate flex flex-wrap items-center justify-between gap-3 rounded-xs px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <CoatOfArmsShield config={heraldry} className="h-6 w-5 shrink-0" />
                <div>
                  <div className="text-[10px] font-semibold tracking-wider text-[#a69273]">
                    Your House &amp; Warhost
                  </div>
                  <div className="text-xs font-bold text-[#f5e7ca]">
                    {houseName} ·{' '}
                    <span style={{ color: ARMY_DEFINITIONS[armyId].accentHex }}>
                      {ARMY_DEFINITIONS[armyId].name}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {ARMY_ORDER.map((id) => {
                  const def = ARMY_DEFINITIONS[id];
                  const active = armyId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectArmy(id)}
                      className={`cursor-pointer rounded-xs px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        active ? 'aoe-slot-active text-[#faf0d9]' : 'aoe-slot text-[#b9a788]'
                      }`}
                    >
                      {def.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Concise Rules Footer */}
            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-t border-[#4a371e] pt-3 text-[11px] text-[#b9a788]">
              <span className="font-semibold text-[#f2dfb6]">150 Citadel Lives</span>
              <span className="text-[#6b5535]">·</span>
              <span>Eco pays gold every 6 seconds</span>
              <span className="text-[#6b5535]">·</span>
              <span>Send troops to boost your Eco or rush rival bosses</span>
              <span className="text-[#6b5535]">·</span>
              <span className="font-semibold text-[#f4cf7a]">Last Citadel Standing Wins</span>
            </div>
          </div>
        ) : (
          /* =============================================================== */
          /* LIVE ROOM LOBBY & COUNTDOWN VIEW                                */
          /* =============================================================== */
          <div className="mt-4 flex flex-col gap-3.5">
            {/* Room Code Share Bar */}
            <div className="aoe-plate flex flex-wrap items-center justify-between gap-3 rounded-xs border-[#9e7a40] px-4 py-3">
              <div>
                <div className="text-[10px] font-bold tracking-widest text-[#b5a07c] uppercase">
                  Share Room Code
                </div>
                <div className="font-mono-num mt-0.5 text-2xl font-bold tracking-[0.26em] text-[#fae09e]">
                  {room.code}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-semibold text-[#f3e6cc]"
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-[#87db9c]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#d4a652]" />
                  )}
                  <span>{copiedCode ? 'Code Copied' : 'Copy Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyInviteLink}
                  className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-semibold text-[#f3e6cc]"
                >
                  {copiedLink ? (
                    <Check className="h-3.5 w-3.5 text-[#87db9c]" />
                  ) : (
                    <Link2 className="h-3.5 w-3.5 text-[#89c9e8]" />
                  )}
                  <span>{copiedLink ? 'Invite Link Copied' : 'Copy Invite Link'}</span>
                </button>
              </div>
            </div>

            {/* Side-by-Side Commanders */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {[me, rival].map((seatPlayer, idx) => {
                const isSelf = idx === 0;
                if (!seatPlayer) {
                  return (
                    <div
                      key="empty-seat"
                      className="aoe-plate flex min-h-[126px] flex-col items-center justify-center gap-1.5 rounded-xs border-dashed border-[#5c4829] p-4 text-center"
                    >
                      <Users className="h-6 w-6 text-[#7d6847]" />
                      <div className="font-display text-sm font-bold text-[#d4c2a3]">
                        Awaiting Challenger
                      </div>
                      <p className="max-w-xs text-[11px] text-[#9c8767]">
                        Send room code <strong className="text-[#f4cf7a]">{room.code}</strong> or
                        open a second browser tab to test 1v1 locally.
                      </p>
                    </div>
                  );
                }
                const pArmy = ARMY_DEFINITIONS[seatPlayer.armyId] || ARMY_DEFINITIONS.iron_crown;
                return (
                  <div
                    key={seatPlayer.id}
                    className={`aoe-plate flex items-center gap-3 rounded-xs p-3.5 ${
                      seatPlayer.ready ? 'border-[#6db87c]' : ''
                    }`}
                  >
                    <HeraldryBannerPreview
                      config={seatPlayer.heraldry}
                      className="h-16 w-12 shrink-0 drop-shadow-[0_4px_8px_rgba(0,0,0,0.75)]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider uppercase">
                        <span className="text-[#b5a07c]">
                          {isSelf ? 'You' : 'Rival'} · {seatPlayer.seat}
                        </span>
                        <span className="text-[#5a4526]">·</span>
                        <span
                          className={
                            seatPlayer.ready
                              ? 'font-bold text-[#87db9c]'
                              : 'text-[#cbb894]'
                          }
                        >
                          {seatPlayer.ready ? 'Ready' : 'Preparing'}
                        </span>
                      </div>
                      <div className="font-display mt-0.5 truncate text-base font-bold text-[#faf0d9]">
                        {seatPlayer.houseName}
                      </div>
                      <div
                        className="mt-0.5 text-xs font-semibold"
                        style={{ color: pArmy.accentHex }}
                      >
                        {pArmy.name}
                      </div>
                      <div className="mt-1 text-[10px] text-[#a69273]">
                        {pArmy.passiveName} · {pArmy.abilityName}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Lobby Army & Battlefield Selector */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="aoe-plate rounded-xs p-3">
                <div className="mb-1.5 text-[10px] font-semibold tracking-wider text-[#a69273] uppercase">
                  Choose Your Warhost
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {ARMY_ORDER.map((id) => {
                    const def = ARMY_DEFINITIONS[id];
                    const active = (me?.armyId ?? armyId) === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={room.status !== 'lobby'}
                        onClick={() => onSelectArmy(id)}
                        className={`cursor-pointer rounded-xs px-2 py-1.5 text-left transition-colors ${
                          active ? 'aoe-slot-active text-[#faf0d9]' : 'aoe-slot text-[#cbb894]'
                        }`}
                      >
                        <div className="truncate text-[11px] font-bold">{def.shortName}</div>
                        <div
                          className="truncate text-[9px] font-medium"
                          style={{ color: def.accentHex }}
                        >
                          {def.epithet}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="aoe-plate rounded-xs p-3">
                <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold tracking-wider text-[#a69273] uppercase">
                  <span>Battlefield Realm</span>
                  <span className="text-[#e6bd64]">
                    {isHost ? 'Host Selects' : activeMapDef.name}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {MAP_ORDER.map((id) => {
                    const def = MAP_DEFINITIONS[id];
                    const active = room.mapId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        disabled={!isHost || room.status !== 'lobby'}
                        onClick={() => onSelectRoomMap(id)}
                        className={`rounded-xs px-2 py-1.5 text-left transition-colors ${
                          active ? 'aoe-slot-active text-[#faf0d9]' : 'aoe-slot text-[#cbb894]'
                        } ${isHost && room.status === 'lobby' ? 'cursor-pointer' : 'cursor-default opacity-80'}`}
                      >
                        <div className="truncate text-[11px] font-bold">
                          {def.name.split(' ')[0]}
                        </div>
                        <div
                          className="truncate text-[9px] font-medium"
                          style={{ color: def.accentHex }}
                        >
                          {def.difficulty}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Countdown Banner or Ready Controls */}
            {room.status === 'countdown' ? (
              <div className="aoe-plate flex items-center justify-center gap-3 rounded-xs border-[#e6b95c] bg-[#2a1e0e] py-3 text-center">
                <Shield className="h-5 w-5 text-[#f4cf7a]" />
                <span className="font-display text-base font-bold tracking-wider text-[#faf0d9] uppercase">
                  Siege Duel Launches in{' '}
                  <span className="font-mono-num text-xl text-[#f4cf7a] tabular-nums">
                    {Math.max(1, room.countdownSec)}
                  </span>
                  ...
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#4a371e] pt-3">
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-3.5 py-2 text-xs font-semibold text-[#d9a79c]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Leave Room</span>
                </button>

                <button
                  type="button"
                  disabled={room.players.length < 2}
                  onClick={() => onToggleReady(!me?.ready)}
                  className={`${
                    me?.ready ? 'aoe-slot border-[#78c98a] text-[#9be084]' : 'aoe-btn-gold'
                  } font-display cursor-pointer rounded-xs px-6 py-2 text-xs font-bold tracking-wider uppercase disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  {room.players.length < 2
                    ? 'Waiting for Rival (1/2)'
                    : me?.ready
                    ? 'Ready! Waiting for Rival...'
                    : 'Ready for Battle'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
