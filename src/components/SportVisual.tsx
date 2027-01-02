import React, { useEffect, useState } from 'react';
import {
  Activity,
  Apple,
  Award,
  Brain,
  Compass,
  Dumbbell,
  Flame,
  HeartPulse,
  Moon,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import { safeImageUrl } from '../lib/firebase';

export function getSportIcon(key: string, className = 'w-5 h-5') {
  switch (key) {
    case 'football':
      return <Target className={className} />;
    case 'volleyball':
      return <Activity className={className} />;
    case 'basketball':
      return <Flame className={className} />;
    case 'badminton':
      return <Zap className={className} />;
    case 'athletics':
      return <TrendingUp className={className} />;
    case 'gymnastics':
      return <Sparkles className={className} />;
    case 'silat':
      return <ShieldCheck className={className} />;
    case 'fitness':
      return <Dumbbell className={className} />;
    case 'health':
      return <HeartPulse className={className} />;
    case 'heart':
      return <HeartPulse className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'apple':
      return <Apple className={className} />;
    case 'brain':
      return <Brain className={className} />;
    case 'moon':
      return <Moon className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'award':
      return <Award className={className} />;
    default:
      return <Activity className={className} />;
  }
}

const FALLBACK_PALETTES: Record<string, { bg: string; accent: string; line: string }> = {
  'Sepak Bola': { bg: '#142B4A', accent: '#1769FF', line: '#4A91FF' },
  'Bola Voli': { bg: '#16355C', accent: '#FF8A26', line: '#FFC83D' },
  'Bola Basket': { bg: '#1A2D50', accent: '#FF647C', line: '#FF9E6D' },
  'Bulu Tangkis': { bg: '#0E3B4A', accent: '#32C7C5', line: '#7CE4E2' },
  Atletik: { bg: '#2C264F', accent: '#FFC83D', line: '#FF8A26' },
  'Pencak Silat': { bg: '#142B4A', accent: '#7956D8', line: '#A98DF0' },
  Senam: { bg: '#252652', accent: '#7956D8', line: '#FF8A26' },
  'Kebugaran Jasmani': { bg: '#123A3B', accent: '#38B66B', line: '#7DE0A5' },
  Kesehatan: { bg: '#0F3A47', accent: '#32C7C5', line: '#38B66B' },
  'Pola Hidup Sehat': { bg: '#133C38', accent: '#38B66B', line: '#FFC83D' },
};

export function SportCoverImage({
  src,
  alt,
  sportTag = 'PJOK',
  className = 'w-full h-full',
  imgClassName = 'w-full h-full object-cover',
}: {
  src?: string;
  alt: string;
  sportTag?: string;
  className?: string;
  imgClassName?: string;
}) {
  const [failed, setFailed] = useState(false);
  const validSrc = safeImageUrl(src);
  useEffect(() => {
    setFailed(false);
  }, [validSrc]);
  const palette = FALLBACK_PALETTES[sportTag] || { bg: '#142B4A', accent: '#1769FF', line: '#32C7C5' };

  if (validSrc && !failed) {
    return (
      <div className={`relative overflow-hidden bg-[#E9F4FF] ${className}`}>
        <img
          src={validSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className={imgClassName}
        />
      </div>
    );
  }

  // Bespoke athletic court-geometry SVG cover (never an empty placeholder)
  return (
    <div
      className={`relative overflow-hidden flex flex-col justify-end p-5 ${className}`}
      style={{
        background: `linear-gradient(135deg, ${palette.bg} 0%, ${palette.accent} 145%)`,
      }}
    >
      <svg
        viewBox="0 0 360 220"
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="300" cy="40" r="88" stroke={palette.line} strokeWidth="2" />
        <circle cx="300" cy="40" r="46" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="6 6" />
        <path d="M-20 180 Q130 90 380 155" stroke={palette.line} strokeWidth="2.5" />
        <path d="M-20 205 Q150 120 380 185" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.7" />
        <rect x="28" y="26" width="120" height="72" rx="12" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.55" />
      </svg>
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-medium tracking-wide text-white/80 mb-1">PJOK Digital</div>
          <div className="font-display font-bold text-lg text-white leading-snug line-clamp-2">
            {sportTag}
          </div>
        </div>
        <div
          className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0"
          style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
        >
          {getSportIcon(
            sportTag.toLowerCase().includes('silat')
              ? 'silat'
              : sportTag.toLowerCase().includes('senam')
                ? 'gymnastics'
                : sportTag.toLowerCase().includes('bulu')
                  ? 'badminton'
                  : sportTag.toLowerCase().includes('atletik')
                    ? 'athletics'
                    : sportTag.toLowerCase().includes('kebugaran')
                      ? 'fitness'
                      : sportTag.toLowerCase().includes('sehat') || sportTag.toLowerCase().includes('kesehatan')
                        ? 'health'
                        : 'activity',
            'w-5 h-5',
          )}
        </div>
      </div>
    </div>
  );
}
