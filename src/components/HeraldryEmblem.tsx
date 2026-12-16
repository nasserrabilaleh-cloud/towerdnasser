import React, { useId } from 'react';
import { Dices, X } from 'lucide-react';
import {
  BANNER_STYLES,
  CHARGE_METALS,
  FIELD_DIVISIONS,
  FieldDivision,
  HERALDIC_CHARGES,
  HeraldicCharge,
  HERALDRY_PRESETS,
  HeraldryConfig,
  PRIMARY_TINCTURES,
  randomizeHeraldry,
  SECONDARY_TINCTURES,
} from '../game/heraldry';

/** Crisp hand-crafted SVG heraldic charges rendered in a 0..100 coordinate space centered at (50,50) */
const ChargeArtwork: React.FC<{ charge: HeraldicCharge; color: string; yOffset?: number }> = ({
  charge,
  color,
  yOffset = 0,
}) => {
  const stroke = 'rgba(18, 13, 9, 0.65)';
  return (
    <g transform={`translate(0, ${yOffset})`} fill={color} stroke={stroke} strokeWidth="2" strokeLinejoin="round">
      {charge === 'crown' && (
        <>
          <path d="M24 61 L20 34 L36 46 L50 26 L64 46 L80 34 L76 61 Z" />
          <rect x="24" y="64" width="52" height="8" rx="1.5" />
          <circle cx="20" cy="31" r="3" />
          <circle cx="50" cy="22" r="3.5" />
          <circle cx="80" cy="31" r="3" />
        </>
      )}

      {charge === 'lion' && (
        <>
          {/* Stylized heraldic lion head & rampant mane silhouette */}
          <path d="M50 22 L58 27 L67 24 L69 34 L76 40 L70 50 L73 60 L62 63 L57 74 L50 69 L43 74 L38 63 L27 60 L30 50 L24 40 L31 34 L33 24 L42 27 Z" />
          <path d="M40 42 L46 40 L44 46 Z M60 42 L54 40 L56 46 Z" fill="#17120e" stroke="none" />
          <path d="M46 53 L50 57 L54 53 L50 51 Z" fill="#17120e" stroke="none" />
        </>
      )}

      {charge === 'eagle' && (
        <>
          <path d="M50 22 L56 30 L54 38 L78 28 L74 41 L82 46 L68 53 L74 60 L58 56 L62 75 L50 67 L38 75 L42 56 L26 60 L32 53 L18 46 L26 41 L22 28 L46 38 L44 30 Z" />
          <path d="M45 27 L39 24 L44 31 Z" />
        </>
      )}

      {charge === 'dragon' && (
        <>
          <path d="M24 68 C22 44, 34 26, 54 24 L66 28 L58 36 L72 34 L63 44 L80 48 L62 56 L72 68 L52 60 L44 74 L38 61 Z" />
          <path d="M44 26 L38 18 L48 23 Z M52 24 L50 16 L58 23 Z" />
        </>
      )}

      {charge === 'crossed_swords' && (
        <>
          <path d="M25 24 L31 24 L72 65 L66 71 L25 30 Z" />
          <path d="M75 24 L69 24 L28 65 L34 71 L75 30 Z" />
          <path d="M23 58 L41 76 L37 80 L19 62 Z" />
          <path d="M77 58 L59 76 L63 80 L81 62 Z" />
          <circle cx="24" cy="76" r="4" />
          <circle cx="76" cy="76" r="4" />
        </>
      )}

      {charge === 'tower' && (
        <>
          <path d="M30 74 L34 38 L28 38 L28 24 L36 24 L36 30 L45 30 L45 24 L55 24 L55 30 L64 30 L64 24 L72 24 L72 38 L66 38 L70 74 Z" />
          <path d="M43 74 L43 58 C43 52, 57 52, 57 58 L57 74 Z" fill="#17120e" stroke="none" />
          <rect x="47" y="42" width="6" height="9" fill="#17120e" stroke="none" />
        </>
      )}

      {charge === 'stag' && (
        <>
          <path d="M42 75 L37 52 L50 42 L63 52 L58 75 L50 69 Z" />
          <path
            d="M44 45 L30 33 L24 22 M33 36 L34 24 M39 40 L24 38 M56 45 L70 33 L76 22 M67 36 L66 24 M61 40 L76 38"
            fill="none"
            stroke={color}
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <circle cx="45" cy="54" r="2.2" fill="#17120e" stroke="none" />
          <circle cx="55" cy="54" r="2.2" fill="#17120e" stroke="none" />
        </>
      )}

      {charge === 'fleur' && (
        <>
          <path d="M50 18 C59 31, 58 46, 53 56 C61 44, 71 36, 77 44 C82 51, 72 60, 58 60 L64 74 L50 70 L36 74 L42 60 C28 60, 18 51, 23 44 C29 36, 39 44, 47 56 C42 46, 41 31, 50 18 Z" />
          <rect x="33" y="57" width="34" height="6" rx="2" />
        </>
      )}
    </g>
  );
};

/** Renders the heraldic division inside a 0..100 × 0..120 clipped field */
const DivisionArtwork: React.FC<{
  division: FieldDivision;
  primary: string;
  secondary: string;
  height?: number;
}> = ({ division, primary, secondary, height = 115 }) => {
  const cy = height * 0.48;
  return (
    <g>
      <rect x="0" y="0" width="100" height={height} fill={primary} />
      {division === 'per_pale' && <rect x="50" y="0" width="50" height={height} fill={secondary} />}
      {division === 'per_fess' && <rect x="0" y={cy} width="100" height={height - cy} fill={secondary} />}
      {division === 'quarterly' && (
        <>
          <rect x="50" y="0" width="50" height={cy} fill={secondary} />
          <rect x="0" y={cy} width="50" height={height - cy} fill={secondary} />
        </>
      )}
      {division === 'chevron' && (
        <path
          d={`M0 ${height * 0.72} L50 ${height * 0.34} L100 ${height * 0.72} L100 ${height * 0.92} L50 ${height * 0.54} L0 ${height * 0.92} Z`}
          fill={secondary}
        />
      )}
      {division === 'saltire' && (
        <g stroke={secondary} strokeWidth="20">
          <line x1="-5" y1="-5" x2="105" y2={height + 5} />
          <line x1="105" y1="-5" x2="-5" y2={height + 5} />
        </g>
      )}
      {division === 'cross' && (
        <>
          <rect x="40" y="0" width="20" height={height} fill={secondary} />
          <rect x="0" y={cy - 10} width="100" height="20" fill={secondary} />
        </>
      )}
    </g>
  );
};

/** Compact Coat of Arms Heater Shield SVG (used in HUD top bar, presets, and chronicle) */
export const CoatOfArmsShield: React.FC<{
  config: HeraldryConfig;
  className?: string;
}> = ({ config, className = 'h-7 w-6' }) => {
  const uid = useId().replace(/:/g, '');
  const shieldPath = 'M10 8 H90 V54 C90 83 70 101 50 112 C30 101 10 83 10 54 Z';

  return (
    <svg viewBox="0 0 100 120" className={className} aria-hidden="true">
      <defs>
        <clipPath id={`shield-clip-${uid}`}>
          <path d={shieldPath} />
        </clipPath>
        <linearGradient id={`shield-sheen-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
          <stop offset="48%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.34" />
        </linearGradient>
      </defs>

      <g clipPath={`url(#shield-clip-${uid})`}>
        <DivisionArtwork
          division={config.division}
          primary={config.primaryColor}
          secondary={config.secondaryColor}
          height={120}
        />
        <ChargeArtwork charge={config.charge} color={config.chargeColor} yOffset={6} />
        <rect x="0" y="0" width="100" height="120" fill={`url(#shield-sheen-${uid})`} />
      </g>

      {/* Double antique-bronze shield bezel */}
      <path d={shieldPath} fill="none" stroke="#362410" strokeWidth="7" />
      <path d={shieldPath} fill="none" stroke="#d8ad5a" strokeWidth="3.5" />
    </svg>
  );
};

/** Full Hanging Medieval Heraldry Banner SVG (supports Gonfalon, Swallowtail, Standard & Heater) */
export const HeraldryBannerPreview: React.FC<{
  config: HeraldryConfig;
  className?: string;
}> = ({ config, className = 'h-32 w-24' }) => {
  const uid = useId().replace(/:/g, '');

  if (config.bannerStyle === 'heater') {
    return <CoatOfArmsShield config={config} className={className} />;
  }

  let clothPath = 'M14 14 H86 V104 L70 120 L50 104 L30 120 L14 104 Z';
  if (config.bannerStyle === 'swallowtail') {
    clothPath = 'M14 14 H86 V124 L50 98 L14 124 Z';
  } else if (config.bannerStyle === 'standard') {
    clothPath = 'M14 14 H86 V96 L50 126 L14 96 Z';
  }

  return (
    <svg viewBox="0 0 100 136" className={className} aria-hidden="true">
      <defs>
        <clipPath id={`banner-clip-${uid}`}>
          <path d={clothPath} />
        </clipPath>
        <linearGradient id={`cloth-fold-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.32" />
          <stop offset="25%" stopColor="#fff2d6" stopOpacity="0.1" />
          <stop offset="52%" stopColor="#000000" stopOpacity="0.16" />
          <stop offset="78%" stopColor="#fff2d6" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.35" />
        </linearGradient>
      </defs>

      {/* Wrought-iron crossbar & antique gold finials */}
      <line x1="6" y1="14" x2="94" y2="14" stroke="#7d5d30" strokeWidth="5" strokeLinecap="round" />
      <line x1="6" y1="13" x2="94" y2="13" stroke="#e4bc6e" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="6" cy="14" r="4.2" fill="#d9ad59" stroke="#3a2711" strokeWidth="1.5" />
      <circle cx="94" cy="14" r="4.2" fill="#d9ad59" stroke="#3a2711" strokeWidth="1.5" />

      {/* Hanging banner cloth */}
      <g clipPath={`url(#banner-clip-${uid})`}>
        <DivisionArtwork
          division={config.division}
          primary={config.primaryColor}
          secondary={config.secondaryColor}
          height={132}
        />
        <ChargeArtwork charge={config.charge} color={config.chargeColor} yOffset={12} />
        <rect x="0" y="12" width="100" height="122" fill={`url(#cloth-fold-${uid})`} />
      </g>

      {/* Gold embroidered hem */}
      <path d={clothPath} fill="none" stroke="#382510" strokeWidth="4.5" />
      <path d={clothPath} fill="none" stroke="#d8ad5a" strokeWidth="2.2" />
    </svg>
  );
};

interface HeraldryCustomizerModalProps {
  config: HeraldryConfig;
  onChange: (next: HeraldryConfig) => void;
  onClose: () => void;
}

/** Age of Empires walnut & bronze Coat of Arms / Heraldry Banner Studio Modal */
export const HeraldryCustomizerModal: React.FC<HeraldryCustomizerModalProps> = ({
  config,
  onChange,
  onClose,
}) => {
  const update = (patch: Partial<HeraldryConfig>) => {
    onChange({ ...config, ...patch });
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#090705]/78 p-4"
      onClick={onClose}
    >
      <div
        className="aoe-panel relative w-full max-w-2xl rounded-xs p-5 text-[#efe5cf]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Corner bronze rivets */}
        <span className="pointer-events-none absolute top-1.5 left-1.5 h-1.5 w-1.5 rounded-full border border-[#3a2811] bg-[#c99d4e]" />
        <span className="pointer-events-none absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full border border-[#3a2811] bg-[#c99d4e]" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-1.5 w-1.5 rounded-full border border-[#3a2811] bg-[#c99d4e]" />
        <span className="pointer-events-none absolute right-1.5 bottom-1.5 h-1.5 w-1.5 rounded-full border border-[#3a2811] bg-[#c99d4e]" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#4a371e] pb-3">
          <div>
            <h2 className="font-display text-base font-bold tracking-wide text-[#f6e6c4]">
              Coat of Arms &amp; Royal Heraldry
            </h2>
            <p className="text-[11px] text-[#b9a788]">
              Your banner flies on the Grand Citadel battlements and across your command ribbon.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChange(randomizeHeraldry(config.houseName))}
              className="aoe-slot flex cursor-pointer items-center gap-1.5 rounded-xs px-2.5 py-1 text-[11px] font-semibold text-[#e6c98e] whitespace-nowrap"
            >
              <Dices className="h-3.5 w-3.5 text-[#d4a652]" />
              <span>Randomize</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Close"
              className="aoe-slot cursor-pointer rounded-xs p-1.5 text-[#bfa989] hover:text-[#f7ebd2]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main 2-column Studio Body */}
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-[210px_1fr]">
          {/* Left Preview Column */}
          <div className="aoe-plate flex flex-col items-center justify-between gap-3 rounded-xs p-4">
            <div className="flex flex-col items-center">
              <HeraldryBannerPreview config={config} className="h-36 w-28 drop-shadow-[0_8px_14px_rgba(0,0,0,0.8)]" />
              <div className="font-display mt-2 text-center text-sm font-bold text-[#f6e6c4]">
                {config.houseName.trim() || 'House Ironhold'}
              </div>
              <div className="mt-0.5 text-[10px] text-[#a39278]">
                {BANNER_STYLES.find((b) => b.id === config.bannerStyle)?.label} ·{' '}
                {HERALDIC_CHARGES.find((c) => c.id === config.charge)?.label}
              </div>
            </div>

            <div className="w-full">
              <label className="block text-[10px] font-semibold tracking-wide text-[#b59f7b]">
                House or Order Name
              </label>
              <input
                type="text"
                maxLength={22}
                value={config.houseName}
                onChange={(e) => update({ houseName: e.target.value })}
                placeholder="House Ironhold"
                className="mt-1 w-full rounded-xs border border-[#5e4727] bg-[#120e0a] px-2.5 py-1.5 text-xs font-medium text-[#f5e7ca] focus:border-[#d4a652] focus:outline-none"
              />
            </div>
          </div>

          {/* Right Controls Column */}
          <div className="flex flex-col gap-3">
            {/* Noble House Presets */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-[#cbb894]">Noble House Presets</div>
              <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {HERALDRY_PRESETS.map((preset) => {
                  const isMatch =
                    config.division === preset.config.division &&
                    config.charge === preset.config.charge &&
                    config.primaryColor === preset.config.primaryColor &&
                    config.secondaryColor === preset.config.secondaryColor;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChange({ ...preset.config })}
                      className={`flex cursor-pointer flex-col items-center gap-1 rounded-xs px-1.5 py-1.5 transition-colors ${
                        isMatch ? 'aoe-slot-active' : 'aoe-slot'
                      }`}
                    >
                      <CoatOfArmsShield config={preset.config} className="h-7 w-6" />
                      <span className="max-w-full truncate text-[10px] font-semibold text-[#e6d7ba]">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Banner Cut & Field Division */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 text-[11px] font-semibold text-[#cbb894]">Banner Cut</div>
                <div className="grid grid-cols-2 gap-1">
                  {BANNER_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => update({ bannerStyle: st.id })}
                      className={`cursor-pointer rounded-xs px-2 py-1 text-[11px] font-semibold whitespace-nowrap ${
                        config.bannerStyle === st.id ? 'aoe-slot-active text-[#fae0a2]' : 'aoe-slot text-[#c7b596]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-semibold text-[#cbb894]">Field Pattern</div>
                <div className="grid grid-cols-4 gap-1">
                  {FIELD_DIVISIONS.map((div) => (
                    <button
                      key={div.id}
                      type="button"
                      onClick={() => update({ division: div.id })}
                      title={div.label}
                      className={`cursor-pointer rounded-xs px-1 py-1 text-[10px] font-semibold whitespace-nowrap ${
                        config.division === div.id ? 'aoe-slot-active text-[#fae0a2]' : 'aoe-slot text-[#c7b596]'
                      }`}
                    >
                      {div.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Heraldic Charge */}
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-[#cbb894]">Emblem Charge</div>
              <div className="grid grid-cols-4 gap-1 sm:grid-cols-8">
                {HERALDIC_CHARGES.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => update({ charge: ch.id })}
                    className={`flex cursor-pointer flex-col items-center gap-0.5 rounded-xs px-1 py-1.5 ${
                      config.charge === ch.id ? 'aoe-slot-active text-[#fae0a2]' : 'aoe-slot text-[#c7b596]'
                    }`}
                  >
                    <svg viewBox="0 0 100 100" className="h-5 w-5" aria-hidden="true">
                      <ChargeArtwork charge={ch.id} color={config.chargeColor} />
                    </svg>
                    <span className="text-[9px] font-semibold">{ch.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Color Tinctures */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <div className="mb-1 text-[10px] font-semibold text-[#b9a788]">Primary Field</div>
                <div className="flex flex-wrap gap-1.5">
                  {PRIMARY_TINCTURES.map((t) => (
                    <button
                      key={t.hex}
                      type="button"
                      title={t.name}
                      onClick={() => update({ primaryColor: t.hex })}
                      className={`h-5 w-5 cursor-pointer rounded-xs border transition-transform ${
                        config.primaryColor === t.hex
                          ? 'scale-110 border-[#f4d484] ring-1 ring-[#f4d484]'
                          : 'border-[#5a4526] hover:scale-105'
                      }`}
                      style={{ backgroundColor: t.hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-semibold text-[#b9a788]">Secondary Field</div>
                <div className="flex flex-wrap gap-1.5">
                  {SECONDARY_TINCTURES.map((t) => (
                    <button
                      key={t.hex}
                      type="button"
                      title={t.name}
                      onClick={() => update({ secondaryColor: t.hex })}
                      className={`h-5 w-5 cursor-pointer rounded-xs border transition-transform ${
                        config.secondaryColor === t.hex
                          ? 'scale-110 border-[#f4d484] ring-1 ring-[#f4d484]'
                          : 'border-[#5a4526] hover:scale-105'
                      }`}
                      style={{ backgroundColor: t.hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] font-semibold text-[#b9a788]">Emblem Metal</div>
                <div className="flex flex-wrap gap-1.5">
                  {CHARGE_METALS.map((t) => (
                    <button
                      key={t.hex}
                      type="button"
                      title={t.name}
                      onClick={() => update({ chargeColor: t.hex })}
                      className={`h-5 w-5 cursor-pointer rounded-xs border transition-transform ${
                        config.chargeColor === t.hex
                          ? 'scale-110 border-[#f4d484] ring-1 ring-[#f4d484]'
                          : 'border-[#5a4526] hover:scale-105'
                      }`}
                      style={{ backgroundColor: t.hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Confirm */}
        <div className="mt-4 flex items-center justify-end border-t border-[#4a371e] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="aoe-btn-gold font-display cursor-pointer rounded-xs px-5 py-1.5 text-xs font-bold tracking-wider uppercase"
          >
            Save Heraldry
          </button>
        </div>
      </div>
    </div>
  );
};
