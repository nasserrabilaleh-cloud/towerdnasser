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
    case 'bastion':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" />
          <path d="M12 7v8" />
          <path d="M9 10h6" />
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
