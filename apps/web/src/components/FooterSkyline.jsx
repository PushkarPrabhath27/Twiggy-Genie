import React from 'react';

const SKYLINE_STARS = [
  { x: 64, y: 22, r: 1.5 },
  { x: 162, y: 34, r: 1.2 },
  { x: 298, y: 18, r: 1.6 },
  { x: 432, y: 28, r: 1.3 },
  { x: 586, y: 16, r: 1.7 },
  { x: 742, y: 26, r: 1.4 },
  { x: 896, y: 20, r: 1.5 },
  { x: 1034, y: 30, r: 1.3 },
  { x: 1142, y: 18, r: 1.6 },
];

const WINDOWS = [
  { x: 118, y: 74 }, { x: 132, y: 74 }, { x: 118, y: 92 },
  { x: 232, y: 66 }, { x: 248, y: 66 }, { x: 232, y: 84 }, { x: 248, y: 84 },
  { x: 356, y: 78 }, { x: 372, y: 78 }, { x: 356, y: 94 },
  { x: 626, y: 62 }, { x: 642, y: 62 }, { x: 658, y: 62 }, { x: 642, y: 82 },
  { x: 794, y: 72 }, { x: 810, y: 72 }, { x: 810, y: 90 },
  { x: 966, y: 66 }, { x: 982, y: 66 }, { x: 966, y: 84 }, { x: 982, y: 84 },
  { x: 1094, y: 76 }, { x: 1110, y: 76 },
];

export function FooterSkyline() {
  return (
    <div className="footer-skyline" aria-hidden="true">
      <svg
        className="footer-skyline-svg"
        viewBox="0 0 1200 132"
        preserveAspectRatio="xMidYMax slice"
        role="presentation"
        focusable="false"
      >
        <defs>
          <linearGradient id="tgSkylineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1D0B33" />
            <stop offset="68%" stopColor="#2A0E4A" />
            <stop offset="100%" stopColor="#43166E" />
          </linearGradient>
        </defs>

        <rect width="1200" height="132" fill="url(#tgSkylineGrad)" />

        <g className="footer-skyline-stars">
          {SKYLINE_STARS.map((s) => (
            <circle key={`${s.x}-${s.y}`} cx={s.x} cy={s.y} r={s.r} fill="#FFF4E2" opacity="0.72" />
          ))}
        </g>

        <circle cx="1078" cy="36" r="14" fill="#FFC21A" opacity="0.2" />
        <path
          d="M 1076 26 A 10 10 0 1 0 1086 41 A 8 8 0 1 1 1076 26 Z"
          fill="#FFF4E2"
        />

        {/* Back skyline layer: towers, domes, arches */}
        <path
          fill="#18082B"
          d="M0 112 L0 86 L34 86 L34 68 L74 68 L74 90 L108 90 L108 58 L152 58 L152 84 L184 84 L184 74 C184 60 208 60 208 74 L208 84 L222 84 L222 48 L266 48 L266 86 L296 86 L296 70 L328 70 L328 92 L346 92 L346 62 L392 62 L392 88 L428 88 L428 72 L462 72 L462 56 L470 50 L478 56 L478 72 L500 72 L500 94 L538 94 L538 66 Q566 40 594 66 L594 94 L616 94 L616 46 L678 46 L678 90 L712 90 L712 72 L754 72 L754 88 L784 88 L784 58 L828 58 L828 84 L858 84 L858 68 Q878 50 898 68 L898 84 L922 84 L922 94 L956 94 L956 50 L1002 50 L1002 86 L1042 86 L1042 74 L1084 74 L1084 60 L1128 60 L1128 88 L1164 88 L1164 76 L1200 76 L1200 112 Z"
        />

        {/* Warm lit windows */}
        <g fill="#FFC21A" opacity="0.8">
          {WINDOWS.map((w) => (
            <rect key={`${w.x}-${w.y}`} x={w.x} y={w.y} width="6" height="8" rx="1" />
          ))}
        </g>

        {/* Distant string lights */}
        <path
          d="M 40 94 Q 150 106 260 94 Q 370 106 480 94 Q 590 106 700 94 Q 810 106 920 94 Q 1040 106 1160 94"
          fill="none"
          stroke="rgba(255, 244, 226, 0.25)"
          strokeWidth="1"
        />

        {/* Looping street-food cart */}
        <g className="footer-cart-track">
          <g className="footer-cart">
            {/* Soft warm lantern glow */}
            <circle cx="38" cy="-34" r="18" fill="#FF7A00" opacity="0.22" />
            {/* Cart awning */}
            <path d="M 4 -40 L 72 -40 L 66 -29 L 10 -29 Z" fill="#E8133F" stroke="#1D0B33" strokeWidth="2" />
            <path d="M 18 -40 L 30 -40 L 27 -29 L 16 -29 Z" fill="#FFC21A" />
            <path d="M 44 -40 L 56 -40 L 52 -29 L 41 -29 Z" fill="#FFC21A" />
            {/* Awning poles */}
            <line x1="14" y1="-29" x2="14" y2="-16" stroke="#FFF4E2" strokeWidth="2" />
            <line x1="62" y1="-29" x2="62" y2="-16" stroke="#FFF4E2" strokeWidth="2" />
            {/* Hanging warm bulb */}
            <circle cx="38" cy="-26" r="3" fill="#FFF4E2" />
            {/* Cart body */}
            <rect x="10" y="-17" width="56" height="14" rx="3" fill="#FF7A00" stroke="#1D0B33" strokeWidth="2" />
            <rect x="17" y="-12" width="18" height="4" rx="1" fill="#FFF4E2" opacity="0.9" />
            {/* Push handle */}
            <path d="M 10 -14 L 1 -18" stroke="#FFF4E2" strokeWidth="2.5" strokeLinecap="round" />
            {/* Steam puff */}
            <circle className="footer-cart-steam" cx="48" cy="-22" r="2.6" fill="#FFF4E2" opacity="0.7" />
            <circle className="footer-cart-steam is-delay" cx="53" cy="-25" r="2" fill="#FFF4E2" opacity="0.55" />
            {/* Wheels */}
            <circle cx="22" cy="-1" r="6" fill="#2A0E4A" stroke="#FFF4E2" strokeWidth="2" />
            <circle cx="22" cy="-1" r="2" fill="#FFC21A" />
            <circle cx="56" cy="-1" r="6" fill="#2A0E4A" stroke="#FFF4E2" strokeWidth="2" />
            <circle cx="56" cy="-1" r="2" fill="#FFC21A" />
          </g>
        </g>

        {/* Ground road */}
        <rect x="0" y="112" width="1200" height="20" fill="#1D0B33" />
        <line x1="0" y1="112" x2="1200" y2="112" stroke="#FFC21A" strokeWidth="2" opacity="0.55" />
        <line
          x1="0"
          y1="122"
          x2="1200"
          y2="122"
          stroke="rgba(255, 244, 226, 0.25)"
          strokeWidth="2"
          strokeDasharray="18 22"
        />
      </svg>
    </div>
  );
}

export default FooterSkyline;
