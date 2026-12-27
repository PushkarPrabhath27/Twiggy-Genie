import React, { useId } from 'react';

const VALID_STATES = new Set([
  'idle',
  'listening',
  'thinking',
  'speaking',
  'happy',
  'sorry',
]);

const STATE_LABELS = {
  idle: 'Twiggy Genie ready',
  listening: 'Twiggy Genie listening',
  thinking: 'Twiggy Genie thinking',
  speaking: 'Twiggy Genie speaking',
  happy: 'Twiggy Genie happy',
  sorry: 'Twiggy Genie sorry',
};

/**
 * Friendly inline SVG steam-genie mascot with distinct visual poses
 * for idle, listening, thinking, speaking, happy, and sorry states.
 *
 * @param {object} props
 * @param {'idle'|'listening'|'thinking'|'speaking'|'happy'|'sorry'} [props.state='idle']
 * @param {number} [props.size=48]
 * @param {string} [props.className='']
 */
export function GenieMascot({ state = 'idle', size = 48, className = '' }) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const safeState = VALID_STATES.has(state) ? state : 'idle';

  const bodyGradId = `tg-genie-body-${uid}`;
  const faceGradId = `tg-genie-face-${uid}`;
  const potGradId = `tg-genie-pot-${uid}`;

  const classes = ['tg-genie-mascot', `is-${safeState}`, className]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      className={classes}
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={STATE_LABELS[safeState]}
      data-state={safeState}
    >
      <defs>
        <linearGradient id={bodyGradId} x1="16" y1="14" x2="64" y2="74" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--violet, #6C2BFF)" />
          <stop offset="58%" stopColor="var(--magenta, #FF2E93)" />
          <stop offset="100%" stopColor="var(--plum, #2A0E4A)" />
        </linearGradient>
        <linearGradient id={faceGradId} x1="26" y1="22" x2="54" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--paper, #FFFFFF)" />
          <stop offset="100%" stopColor="var(--cream, #FFF4E2)" />
        </linearGradient>
        <linearGradient id={potGradId} x1="24" y1="54" x2="56" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--mango, #FFC21A)" />
          <stop offset="100%" stopColor="var(--saffron, #FF7A00)" />
        </linearGradient>
      </defs>

      {/* Main animated genie group */}
      <g className="tg-genie-float">
        {/* Swirling steam tail */}
        <path
          className="tg-genie-tail"
          d="M40 72 C34 72 29 68 31 63 C22 61 18 54 22 46 C26 40 31 38 40 38 C49 38 54 40 58 46 C62 54 58 61 49 63 C51 68 46 72 40 72 Z"
          fill={`url(#${bodyGradId})`}
          stroke="var(--ink, #1D0B33)"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />

        {/* Head tuft / top steam curl */}
        <path
          className="tg-genie-tuft"
          d="M36 20 C33 12 40 8 44 13 C48 10 51 16 45 20"
          fill="var(--magenta, #FF2E93)"
          stroke="var(--ink, #1D0B33)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Head cloud */}
        <ellipse
          cx="40"
          cy="34"
          rx="18"
          ry="16"
          fill={`url(#${faceGradId})`}
          stroke="var(--ink, #1D0B33)"
          strokeWidth="2.6"
        />

        {/* Rosy cheeks */}
        <ellipse
          cx="28.5"
          cy="37.5"
          rx="3"
          ry="1.9"
          fill={safeState === 'sorry' ? 'var(--violet, #6C2BFF)' : 'var(--magenta, #FF2E93)'}
          opacity={safeState === 'sorry' ? 0.25 : 0.45}
        />
        <ellipse
          cx="51.5"
          cy="37.5"
          rx="3"
          ry="1.9"
          fill={safeState === 'sorry' ? 'var(--violet, #6C2BFF)' : 'var(--magenta, #FF2E93)'}
          opacity={safeState === 'sorry' ? 0.25 : 0.45}
        />

        {/* Eyes & brows per state */}
        {safeState === 'happy' && (
          <g stroke="var(--ink, #1D0B33)" strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M29 33 Q33 28 37 33" />
            <path d="M43 33 Q47 28 51 33" />
          </g>
        )}

        {safeState === 'sorry' && (
          <g>
            <path
              d="M29 27.5 L35.5 29.5"
              stroke="var(--ink, #1D0B33)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M51 27.5 L44.5 29.5"
              stroke="var(--ink, #1D0B33)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="33" cy="33.5" r="2.4" fill="var(--ink, #1D0B33)" />
            <circle cx="47" cy="33.5" r="2.4" fill="var(--ink, #1D0B33)" />
            <circle cx="33.8" cy="32.7" r="0.8" fill="var(--paper, #FFFFFF)" />
            <circle cx="47.8" cy="32.7" r="0.8" fill="var(--paper, #FFFFFF)" />
          </g>
        )}

        {safeState === 'thinking' && (
          <g>
            <path
              d="M28.5 27.5 Q32.5 25 36.5 27.5"
              stroke="var(--ink, #1D0B33)"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M43.5 28.5 L50.5 27"
              stroke="var(--ink, #1D0B33)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="33.5" cy="32.5" r="2.5" fill="var(--ink, #1D0B33)" />
            <circle cx="47.5" cy="32.5" r="2.5" fill="var(--ink, #1D0B33)" />
            <circle cx="34.5" cy="31.5" r="0.9" fill="var(--paper, #FFFFFF)" />
            <circle cx="48.5" cy="31.5" r="0.9" fill="var(--paper, #FFFFFF)" />
          </g>
        )}

        {(safeState === 'idle' || safeState === 'listening' || safeState === 'speaking') && (
          <g className="tg-genie-eyes">
            <circle
              cx="33"
              cy="33"
              r={safeState === 'listening' ? 3.1 : 2.7}
              fill="var(--ink, #1D0B33)"
            />
            <circle
              cx="47"
              cy="33"
              r={safeState === 'listening' ? 3.1 : 2.7}
              fill="var(--ink, #1D0B33)"
            />
            <circle cx="34" cy="32" r="1" fill="var(--paper, #FFFFFF)" />
            <circle cx="48" cy="32" r="1" fill="var(--paper, #FFFFFF)" />
          </g>
        )}

        {/* Mouth per state */}
        {safeState === 'idle' && (
          <path
            d="M35 39.5 Q40 43.5 45 39.5"
            stroke="var(--ink, #1D0B33)"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
          />
        )}
        {safeState === 'listening' && (
          <ellipse
            cx="40"
            cy="40.5"
            rx="2.7"
            ry="2.1"
            fill="var(--chilli, #E8133F)"
            stroke="var(--ink, #1D0B33)"
            strokeWidth="1.8"
          />
        )}
        {safeState === 'thinking' && (
          <path
            d="M36 40.5 Q40 39 44 40.5"
            stroke="var(--ink, #1D0B33)"
            strokeWidth="2.3"
            strokeLinecap="round"
            fill="none"
          />
        )}
        {safeState === 'speaking' && (
          <ellipse
            className="tg-genie-mouth-talk"
            cx="40"
            cy="40.5"
            rx="4.6"
            ry="3.1"
            fill="var(--chilli, #E8133F)"
            stroke="var(--ink, #1D0B33)"
            strokeWidth="2"
          />
        )}
        {safeState === 'happy' && (
          <path
            d="M33.5 38.5 Q40 47.5 46.5 38.5 Z"
            fill="var(--chilli, #E8133F)"
            stroke="var(--ink, #1D0B33)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
        {safeState === 'sorry' && (
          <path
            d="M35 42.5 Q40 38.5 45 42.5"
            stroke="var(--ink, #1D0B33)"
            strokeWidth="2.3"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Arms per pose */}
        {safeState === 'happy' ? (
          <g stroke="var(--ink, #1D0B33)" strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M23 47 C15 41 13 32 16 25" />
            <path d="M57 47 C65 41 67 32 64 25" />
          </g>
        ) : safeState === 'listening' ? (
          <g stroke="var(--ink, #1D0B33)" strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M23 48 C15 44 14 37 19 33" />
            <path d="M57 48 C65 44 66 37 61 33" />
          </g>
        ) : safeState === 'sorry' ? (
          <g stroke="var(--ink, #1D0B33)" strokeWidth="2.5" strokeLinecap="round" fill="none">
            <path d="M24 49 C18 53 17 58 20 62" />
            <path d="M56 49 C62 53 63 58 60 62" />
          </g>
        ) : (
          <g stroke="var(--ink, #1D0B33)" strokeWidth="2.5" strokeLinecap="round" fill="none">
            <path d="M24 48 C16 49 14 54 18 58" />
            <path d="M56 48 C64 49 66 54 62 58" />
          </g>
        )}

        {/* Thinking: tiny handi pot + stirring spoon */}
        {safeState === 'thinking' && (
          <g className="tg-genie-pot-group">
            <g className="tg-genie-spoon">
              <line
                x1="44"
                y1="49"
                x2="51"
                y2="60"
                stroke="var(--ink, #1D0B33)"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <circle cx="44" cy="48.5" r="2.2" fill="var(--cream, #FFF4E2)" stroke="var(--ink, #1D0B33)" strokeWidth="1.6" />
            </g>
            <path
              d="M29 59 H51 C53 64 50 70 40 70 C30 70 27 64 29 59 Z"
              fill={`url(#${potGradId})`}
              stroke="var(--ink, #1D0B33)"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <line
              x1="27"
              y1="59"
              x2="53"
              y2="59"
              stroke="var(--ink, #1D0B33)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
          </g>
        )}
      </g>

      {/* State-specific ambient overlays */}
      {safeState === 'idle' && (
        <path
          className="tg-genie-sparkle"
          d="M62 18 L64 22 L68 24 L64 26 L62 30 L60 26 L56 24 L60 22 Z"
          fill="var(--mango, #FFC21A)"
          stroke="var(--ink, #1D0B33)"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      )}

      {safeState === 'listening' && (
        <g className="tg-genie-waves" stroke="var(--violet, #6C2BFF)" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path className="tg-genie-wave-1" d="M12 29 Q9 35 12 41" />
          <path className="tg-genie-wave-2" d="M7 25 Q2 35 7 45" />
          <path className="tg-genie-wave-1" d="M68 29 Q71 35 68 41" />
          <path className="tg-genie-wave-2" d="M73 25 Q78 35 73 45" />
        </g>
      )}

      {safeState === 'thinking' && (
        <g className="tg-genie-thought">
          <circle className="tg-genie-dot-1" cx="59" cy="24" r="2.2" fill="var(--cream, #FFF4E2)" stroke="var(--ink, #1D0B33)" strokeWidth="1.6" />
          <circle className="tg-genie-dot-2" cx="64" cy="18" r="3" fill="var(--cream, #FFF4E2)" stroke="var(--ink, #1D0B33)" strokeWidth="1.6" />
          <circle className="tg-genie-dot-3" cx="70" cy="12" r="4.2" fill="var(--mango, #FFC21A)" stroke="var(--ink, #1D0B33)" strokeWidth="1.8" />
        </g>
      )}

      {safeState === 'speaking' && (
        <g className="tg-genie-pips">
          <circle className="tg-genie-pip-1" cx="62" cy="28" r="2.6" fill="var(--magenta, #FF2E93)" />
          <circle className="tg-genie-pip-2" cx="69" cy="21" r="2.2" fill="var(--saffron, #FF7A00)" />
          <circle className="tg-genie-pip-3" cx="66" cy="36" r="1.9" fill="var(--violet, #6C2BFF)" />
        </g>
      )}

      {safeState === 'happy' && (
        <g className="tg-genie-burst">
          <path
            d="M15 12 L16.8 16.2 L21 18 L16.8 19.8 L15 24 L13.2 19.8 L9 18 L13.2 16.2 Z"
            fill="var(--mango, #FFC21A)"
            stroke="var(--ink, #1D0B33)"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M66 10 L67.6 13.6 L71.2 15.2 L67.6 16.8 L66 20.4 L64.4 16.8 L60.8 15.2 L64.4 13.6 Z"
            fill="var(--mint, #00C48C)"
            stroke="var(--ink, #1D0B33)"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
        </g>
      )}

      {safeState === 'sorry' && (
        <path
          className="tg-genie-sweat"
          d="M58 24 C61 29 62 32 58 34 C54 32 55 29 58 24 Z"
          fill="var(--violet, #6C2BFF)"
          opacity="0.85"
          stroke="var(--ink, #1D0B33)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

export default GenieMascot;
