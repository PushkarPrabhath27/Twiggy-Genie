import React from 'react';

const EMPTY_SUGGESTIONS = [
  'Spicy veg under ₹300',
  'Quick dosa',
  'Something sweet',
];

/**
 * Friendly empty-state illustration featuring a sad empty tiffin box whose lid
 * gently opens on hover/idle, paired with quick-tap recovery suggestion buttons.
 * @param {{ onSuggest?: (prompt: string) => void }} props
 */
export function EmptyTiffin({ onSuggest }) {
  return (
    <section className="empty-tiffin" aria-label="No matching dishes">
      <div className="empty-tiffin-art" aria-hidden="true">
        <svg viewBox="0 0 180 156" width="164" height="142" role="presentation">
          {/* Soft floor shadow */}
          <ellipse cx="90" cy="138" rx="52" ry="9" fill="#1D0B33" opacity="0.14" />

          {/* Side latch bars */}
          <rect x="44" y="54" width="6" height="72" rx="3" fill="#2A0E4A" />
          <rect x="130" y="54" width="6" height="72" rx="3" fill="#2A0E4A" />

          {/* Bottom tier */}
          <rect x="50" y="102" width="80" height="28" rx="8" fill="#FFF4E2" stroke="#1D0B33" strokeWidth="3.5" />
          <path d="M53 118h74" stroke="#1D0B33" strokeWidth="2" opacity="0.18" />

          {/* Middle tier */}
          <rect x="50" y="76" width="80" height="28" rx="8" fill="#FFE6B8" stroke="#1D0B33" strokeWidth="3.5" />
          <rect x="54" y="80" width="72" height="5" rx="2.5" fill="#FFFFFF" opacity="0.65" />

          {/* Top tier with sad face */}
          <rect x="50" y="52" width="80" height="27" rx="8" fill="#FFC21A" stroke="#1D0B33" strokeWidth="3.5" />
          {/* Sad eyes */}
          <circle cx="77" cy="63" r="3" fill="#1D0B33" />
          <circle cx="103" cy="63" r="3" fill="#1D0B33" />
          {/* Tiny tear drop */}
          <path d="M107 66c1.8 2 2.4 3.6 1.4 4.8-1 1.1-2.7.5-2.6-1.1.1-1.1.6-2.4 1.2-3.7Z" fill="#00C48C" />
          {/* Sad mouth */}
          <path d="M81 73c3.5-3.4 14.5-3.4 18 0" fill="none" stroke="#1D0B33" strokeWidth="2.8" strokeLinecap="round" />

          {/* Lid that opens gently on hover / idle */}
          <g className="empty-tiffin-lid">
            {/* Carry handle */}
            <path d="M74 36V26c0-5 7.2-8 16-8s16 3 16 8v10" fill="none" stroke="#1D0B33" strokeWidth="3.5" strokeLinecap="round" />
            <rect x="81" y="14" width="18" height="7" rx="3.5" fill="#E8133F" stroke="#1D0B33" strokeWidth="2.5" />
            {/* Lid cap */}
            <path
              d="M46 52c0-10 9-16 20-16h48c11 0 20 6 20 16H46Z"
              fill="#FF7A00"
              stroke="#1D0B33"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <path d="M59 42h38" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
            {/* Little empty puff spark */}
            <circle cx="66" cy="30" r="2.2" fill="#6C2BFF" opacity="0.45" />
            <circle cx="117" cy="28" r="2.8" fill="#FF2E93" opacity="0.4" />
          </g>
        </svg>
      </div>

      <h3 className="empty-tiffin-title">This tiffin came up empty</h3>
      <p className="empty-tiffin-sub">
        Try loosening a filter or tap a quick craving below and Genie will fill it right up.
      </p>

      <div className="empty-tiffin-suggestions" role="group" aria-label="Suggested searches">
        {EMPTY_SUGGESTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="empty-tiffin-chip"
            onClick={() => onSuggest?.(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>
    </section>
  );
}
