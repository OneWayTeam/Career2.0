import type { OrgSubRole } from '@career-nav/shared-types';

interface AerospaceBannerArtProps {
  variant: 'parent' | 'org' | 'admin';
  subRole?: OrgSubRole | null;
}

/**
 * Pure 2D aerospace vector blueprint backdrop for role hero banners.
 * Matches the Rocket Journey landing page and Auth aerospace line-art aesthetic
 * with zero stock photography, zero 3D/WebGL, and zero ambient CSS animations.
 */
export function AerospaceBannerArt({ variant, subRole }: AerospaceBannerArtProps) {
  const accentStroke =
    variant === 'org' && subRole === 'METHODIST'
      ? '#2dd4bf'
      : variant === 'org' && subRole === 'ADMISSIONS_CAREER'
        ? '#fbbf24'
        : variant === 'org' && subRole === 'TEACHER_REVIEWER'
          ? '#818cf8'
          : variant === 'org' && subRole === 'CURATOR'
            ? '#38bdf8'
            : '#60a5fa';

  return (
    <svg
      className="aero-banner-art"
      viewBox="0 0 720 340"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`aero-glow-${variant}`} cx="78%" cy="22%" r="62%">
          <stop offset="0%" stopColor={accentStroke} stopOpacity="0.28" />
          <stop offset="55%" stopColor="#1d4ed8" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#08142b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`aero-arc-${variant}`} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={accentStroke} stopOpacity="0.1" />
          <stop offset="55%" stopColor={accentStroke} stopOpacity="0.58" />
          <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.92" />
        </linearGradient>
      </defs>

      {/* Atmospheric radial glow */}
      <rect width="720" height="340" fill={`url(#aero-glow-${variant})`} />

      {/* Subtle architectural coordinate grid */}
      <g stroke="rgba(148, 163, 184, 0.1)" strokeWidth="1">
        <line x1="0" y1="85" x2="720" y2="85" />
        <line x1="0" y1="170" x2="720" y2="170" />
        <line x1="0" y1="255" x2="720" y2="255" />
        <line x1="180" y1="0" x2="180" y2="340" />
        <line x1="360" y1="0" x2="360" y2="340" />
        <line x1="540" y1="0" x2="540" y2="340" />
      </g>

      {/* Concentric orbital rings */}
      <circle
        cx="585"
        cy="170"
        r="210"
        stroke="rgba(147, 197, 253, 0.14)"
        strokeWidth="1"
        strokeDasharray="4 6"
      />
      <circle cx="585" cy="170" r="142" stroke="rgba(147, 197, 253, 0.2)" strokeWidth="1" />
      <circle cx="585" cy="170" r="76" stroke="rgba(147, 197, 253, 0.14)" strokeWidth="1" />

      {/* Primary ascending trajectory arc */}
      <path
        d="M 40 318 C 210 288, 395 205, 610 56"
        stroke={`url(#aero-arc-${variant})`}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M 110 330 C 268 292, 430 220, 650 112"
        stroke="rgba(147, 197, 253, 0.22)"
        strokeWidth="1.25"
        strokeDasharray="5 5"
      />

      {/* Waypoint nodes along the trajectory */}
      <circle cx="290" cy="240" r="3.5" fill={accentStroke} fillOpacity="0.65" />
      <circle cx="445" cy="160" r="4.5" fill={accentStroke} fillOpacity="0.85" />
      <circle cx="610" cy="56" r="5" fill="#e0f2fe" />
      <circle cx="610" cy="56" r="11" stroke={accentStroke} strokeOpacity="0.45" strokeWidth="1.5" />

      {/* Role-specific minimal 2D vector emblem */}
      {variant === 'parent' && (
        <g transform="translate(556, 138)" stroke={accentStroke} strokeWidth="1.5" opacity="0.55">
          {/* Minimal 2D ascending rocket silhouette */}
          <path d="M29 4 C38 15, 42 28, 42 42 L16 42 C16 28, 20 15, 29 4 Z" fill="rgba(96, 165, 250, 0.14)" />
          <path d="M16 32 L6 44 L16 44 Z" fill="rgba(96, 165, 250, 0.1)" />
          <path d="M42 32 L52 44 L42 44 Z" fill="rgba(96, 165, 250, 0.1)" />
          <circle cx="29" cy="24" r="5" fill="#08142b" />
          <line x1="22" y1="50" x2="36" y2="50" strokeOpacity="0.7" />
        </g>
      )}

      {variant === 'org' && (
        <g transform="translate(544, 134)" stroke={accentStroke} strokeWidth="1.5" opacity="0.52">
          {/* Minimal 2D college station silhouette */}
          <rect x="24" y="12" width="34" height="44" rx="2" fill="rgba(96, 165, 250, 0.12)" />
          <rect x="4" y="26" width="20" height="30" rx="2" fill="rgba(96, 165, 250, 0.08)" />
          <rect x="58" y="26" width="20" height="30" rx="2" fill="rgba(96, 165, 250, 0.08)" />
          <line x1="0" y1="56" x2="82" y2="56" />
          <path d="M35 56 L35 42 A6 6 0 0 1 47 42 L47 56" />
          <line x1="41" y1="4" x2="41" y2="12" />
          <circle cx="41" cy="4" r="2" fill={accentStroke} />
        </g>
      )}

      {variant === 'admin' && (
        <g transform="translate(546, 132)" stroke={accentStroke} strokeWidth="1.5" opacity="0.52">
          {/* Minimal 2D telemetry radar / mission control compass */}
          <circle cx="38" cy="38" r="32" fill="rgba(96, 165, 250, 0.08)" />
          <circle cx="38" cy="38" r="19" strokeDasharray="3 4" />
          <line x1="38" y1="2" x2="38" y2="74" strokeOpacity="0.45" />
          <line x1="2" y1="38" x2="74" y2="38" strokeOpacity="0.45" />
          <path d="M38 38 L60 18" strokeWidth="2" />
          <circle cx="60" cy="18" r="3" fill={accentStroke} />
          <circle cx="38" cy="38" r="3.5" fill="#e0f2fe" />
        </g>
      )}

      {/* Subtle starfield points */}
      <g fill="#bae6fd" opacity="0.48">
        <circle cx="96" cy="54" r="1.5" />
        <circle cx="242" cy="42" r="1.2" />
        <circle cx="394" cy="68" r="1.5" />
        <circle cx="496" cy="34" r="1.2" />
        <circle cx="668" cy="84" r="1.6" />
        <circle cx="640" cy="264" r="1.4" />
        <circle cx="152" cy="212" r="1.2" />
      </g>
    </svg>
  );
}
