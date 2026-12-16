import React from 'react';
import { TowerType, TrapType } from '../game/types';

export const TowerIcon: React.FC<{ type: TowerType; className?: string }> = ({
  type,
  className = 'w-6 h-6',
}) => {
  switch (type) {
    case 'archer':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 19L19 5" />
          <path d="M14 5h5v5" />
          <path d="M7 7c5 0 10 5 10 10" />
          <path d="M5 16l3 3" />
        </svg>
      );
    case 'trebuchet':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 19h18" />
          <path d="M7 19l5-10 5 10" />
          <path d="M5 12l13-6" />
          <circle cx="18.5" cy="5.5" r="2" />
          <rect x="4" y="13" width="3" height="3.5" rx="0.5" />
        </svg>
      );
    case 'bastion':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" />
          <path d="M12 7v8" />
          <path d="M9 10h6" />
        </svg>
      );
    case 'mortar':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19h16" />
          <path d="M7 19l2-5h6l2 5" />
          <path d="M9 14L15 5l4 3-6 8" />
          <circle cx="18.5" cy="4.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'alchemist':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 3h6" />
          <path d="M10 3v5l-4.5 8.5A2 2 0 0 0 7.2 19.5h9.6a2 2 0 0 0 1.7-3L14 8V3" />
          <path d="M7.5 15h9" />
        </svg>
      );
    case 'arcane':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 2 16 9 12 15 8 9 12 2" />
          <path d="M7 21h10" />
          <path d="M9 15l-1 6" />
          <path d="M15 15l1 6" />
          <circle cx="12" cy="9" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'prism':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 3 19 18 5 18 12 3" />
          <path d="M12 3v15" />
          <path d="M2 12h4" />
          <path d="M18 12h4" />
        </svg>
      );
    case 'chrono':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="8.5" />
          <ellipse cx="12" cy="12" rx="8.5" ry="3.5" transform="rotate(35 12 12)" />
          <path d="M12 8v4l2.8 1.8" />
        </svg>
      );
    case 'runecaster':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="7.5" />
          <polygon points="12 5 17 15 7 15 12 5" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        </svg>
      );
    case 'sentinel':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2l3 9-3 11-3-11 3-9z" />
          <path d="M4 12l5-2" />
          <path d="M20 12l-5-2" />
        </svg>
      );
    case 'flamethrower':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2.5c3.5 4.2 6 7 6 11a6 6 0 1 1-12 0c0-2.8 1.5-5.3 3.4-7.4.3 1.8 1.2 2.9 2.2 3.3-.4-2.5.1-4.8.4-6.9z" />
        </svg>
      );
    case 'reaper':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20L20 4" />
          <path d="M13 4h7v7" />
          <path d="M9 9l6 6" />
          <path d="M4 14l6 6" />
        </svg>
      );
    case 'plague':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 11h14l-1.8 7.5a2 2 0 0 1-2 1.5H8.8a2 2 0 0 1-2-1.5L5 11z" />
          <circle cx="9.5" cy="6.5" r="1.5" />
          <circle cx="14.5" cy="5.5" r="2" />
          <path d="M8 15h8" />
        </svg>
      );
    case 'hellcannon':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="17" r="3" />
          <path d="M7 14l9-9 4 4-9 9" />
          <path d="M16 5l3-2" />
          <path d="M19 8l2-3" />
        </svg>
      );
    case 'warlord':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 6l4 4 3-6 3 6 4-4v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6z" />
          <path d="M9 15h6" />
        </svg>
      );
    case 'gold_mine':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19h16" />
          <path d="M6 19l1.5-8h9L18 19" />
          <path d="M9 11l3-5 3 5" />
          <circle cx="12" cy="15" r="2" />
        </svg>
      );
    case 'war_beacon':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="9" r="3" />
          <path d="M12 12v9" />
          <path d="M8 21h8" />
          <path d="M6.5 5.5a7.5 7.5 0 0 0 0 7" />
          <path d="M17.5 5.5a7.5 7.5 0 0 1 0 7" />
        </svg>
      );
    case 'skyhunter':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 19L19 5" />
          <path d="M13 5h6v6" />
          <path d="M4 13c4-4 8-1 11 4" />
          <path d="M6 21h12" />
          <path d="M9 21v-3h6v3" />
        </svg>
      );
    case 'flak_battery':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 20h12" />
          <path d="M8 20l1.5-5h5L16 20" />
          <path d="M10.5 15L6 6.5" />
          <path d="M13.5 15L18 6.5" />
          <path d="M12 4v2.5" />
          <path d="M9 4.5l1.5 1.8" />
          <path d="M15 4.5l-1.5 1.8" />
        </svg>
      );
  }
};

export const TrapIcon: React.FC<{ type: TrapType; className?: string }> = ({
  type,
  className = 'w-5 h-5',
}) => {
  switch (type) {
    case 'tar':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="12" cy="15.5" rx="8.5" ry="4" />
          <circle cx="9.5" cy="14.5" r="1.2" />
          <circle cx="14.5" cy="15.5" r="1.5" />
          <path d="M12 6c1.5 1.8 1.5 3.2 0 4.5-1.5-1.3-1.5-2.7 0-4.5z" />
        </svg>
      );
    case 'caltrops':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 18l3-9 3 9" />
          <path d="M9.5 18l2.5-11 2.5 11" />
          <path d="M14 18l3-9 3 9" />
          <path d="M3 18h18" />
        </svg>
      );
    case 'frost_snare':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v18" />
          <path d="M4.2 7.5l15.6 9" />
          <path d="M19.8 7.5l-15.6 9" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
  }
};
