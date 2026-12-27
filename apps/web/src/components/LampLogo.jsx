import React, { useId } from 'react';

/**
 * Twiggy Genie brand mark: an original genie lamp whose rising smoke
 * curls into a three-tine fork silhouette. Puffs softly on hover.
 *
 * @param {object} props
 * @param {number} [props.size=28]
 * @param {string} [props.className='']
 */
export function LampLogo({ size = 28, className = '' }) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const lampGradId = `tg-lamp-body-${uid}`;
  const smokeGradId = `tg-lamp-smoke-${uid}`;

  const classes = ['tg-lamp-logo', className].filter(Boolean).join(' ');

  return (
    <span className={classes} style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Twiggy Genie lamp logo"
      >
        <defs>
          <linearGradient id={lampGradId} x1="10" y1="36" x2="54" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--mango, #FFC21A)" />
            <stop offset="55%" stopColor="var(--saffron, #FF7A00)" />
            <stop offset="100%" stopColor="var(--chilli, #E8133F)" />
          </linearGradient>
          <linearGradient id={smokeGradId} x1="36" y1="36" x2="48" y2="6" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="var(--violet, #6C2BFF)" />
            <stop offset="100%" stopColor="var(--magenta, #FF2E93)" />
          </linearGradient>
        </defs>

        {/* Rising smoke forming a fork silhouette */}
        <g className="tg-lamp-smoke">
          <path
            d="M47 36 C49 30 43 27 42 22 L42 18 C37 17 35 14 35 9 L35 6 M42 18 L42 6 M42 18 C47 17 49 14 49 9 L49 6"
            stroke={`url(#${smokeGradId})`}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            className="tg-lamp-puff tg-lamp-puff-1"
            cx="32"
            cy="24"
            r="2.6"
            fill="var(--magenta, #FF2E93)"
          />
          <circle
            className="tg-lamp-puff tg-lamp-puff-2"
            cx="52"
            cy="21"
            r="2.2"
            fill="var(--violet, #6C2BFF)"
          />
        </g>

        {/* Lamp handle */}
        <path
          d="M17 45 C9 45 7 36 14 34 C17 33 19 36 18 39"
          stroke="var(--ink, #1D0B33)"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />

        {/* Lamp body + spout */}
        <path
          d="M17 41 C20 35 30 34 36 39 C40 42 46 39 51 34 C52 38 49 46 40 49 C37 50 35 51 32 51 L24 51 C19 51 15 46 17 41 Z"
          fill={`url(#${lampGradId})`}
          stroke="var(--ink, #1D0B33)"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />

        {/* Lid knob */}
        <path
          d="M27 36 C27 32 33 32 33 36"
          fill="var(--mango, #FFC21A)"
          stroke="var(--ink, #1D0B33)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Base pedestal */}
        <path
          d="M21 55 H36 C35 52 33 51 28.5 51 C24 51 22 52 21 55 Z"
          fill="var(--saffron, #FF7A00)"
          stroke="var(--ink, #1D0B33)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Playful glint */}
        <path
          d="M22 42 C24 40 27 39.5 30 40"
          stroke="var(--paper, #FFFFFF)"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
    </span>
  );
}

export default LampLogo;
