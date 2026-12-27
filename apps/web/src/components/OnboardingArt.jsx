import React from 'react';

const CITY_LANDMARK_META = {
  bengaluru: { label: 'Vidhana Soudha silhouette' },
  mumbai: { label: 'Gateway of India silhouette' },
  delhi: { label: 'India Gate silhouette' },
  hyderabad: { label: 'Charminar silhouette' },
  chennai: { label: 'Temple gopuram silhouette' },
  pune: { label: 'Shaniwar Wada silhouette' },
};

/**
 * Playful circular thali SVG that fills katori bowls progressively for steps 1, 2, and 3.
 * @param {{ step?: number }} props
 */
export function ThaliProgress({ step = 1 }) {
  const safeStep = Math.max(1, Math.min(3, Number(step) || 1));
  const bowls = [
    { id: 'city', cx: 60, cy: 27, label: 'City', fill: '#FF7A00', inner: '#FFC21A', active: safeStep >= 1 },
    { id: 'diet', cx: 31, cy: 76, label: 'Diet', fill: '#00C48C', inner: '#BFF7E3', active: safeStep >= 2 },
    { id: 'budget', cx: 89, cy: 76, label: 'Budget', fill: '#6C2BFF', inner: '#E3D5FF', active: safeStep >= 3 },
  ];

  return (
    <div className="thali-progress" aria-label={`Onboarding progress: step ${safeStep} of 3`}>
      <svg
        className="thali-progress-svg"
        viewBox="0 0 120 120"
        width="108"
        height="108"
        role="img"
        aria-label={`Thali with ${safeStep} of 3 bowls filled`}
      >
        {/* Plate outer rim & shadow */}
        <circle cx="62" cy="63" r="53" fill="var(--ink)" />
        <circle cx="60" cy="60" r="53" fill="var(--cream)" stroke="var(--ink)" strokeWidth="4" />
        <circle cx="60" cy="60" r="46" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2.5" />

        {/* Center roti / papad accent */}
        <circle cx="60" cy="61" r="14" fill="var(--mango)" stroke="var(--ink)" strokeWidth="2.5" />
        <circle cx="55" cy="57" r="2" fill="var(--saffron)" />
        <circle cx="64" cy="64" r="2.2" fill="var(--saffron)" />
        <circle cx="61" cy="54" r="1.5" fill="var(--ink)" opacity="0.3" />

        {/* Three katori bowls */}
        {bowls.map((bowl, index) => (
          <g
            key={bowl.id}
            className={`thali-bowl ${bowl.active ? 'is-filled' : 'is-empty'}`}
            style={{ '--bowl-delay': `${index * 60}ms` }}
          >
            <circle
              cx={bowl.cx}
              cy={bowl.cy}
              r="18"
              fill={bowl.active ? 'var(--paper)' : 'var(--cream)'}
              stroke="var(--ink)"
              strokeWidth="3"
              strokeDasharray={bowl.active ? 'none' : '4 3'}
            />
            <circle
              className="thali-bowl-fill"
              cx={bowl.cx}
              cy={bowl.cy}
              r="13"
              fill={bowl.active ? bowl.fill : 'transparent'}
            />
            {bowl.active && (
              <circle cx={bowl.cx - 4} cy={bowl.cy - 4} r="3.5" fill={bowl.inner} opacity="0.9" />
            )}
            <text
              x={bowl.cx}
              y={bowl.cy + 4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="800"
              fill={bowl.active ? (bowl.id === 'budget' ? '#FFFFFF' : '#1D0B33') : '#5F4D6D'}
            >
              {bowl.active ? '✓' : index + 1}
            </text>
          </g>
        ))}
      </svg>
      <div className="thali-progress-meta">
        <strong className="thali-progress-count tabular">Step {safeStep} of 3</strong>
        <span className="thali-progress-label">
          {safeStep === 1 ? 'Pick your city' : safeStep === 2 ? 'Diet & allergies' : 'Set your budget'}
        </span>
      </div>
    </div>
  );
}

/**
 * Minimal landmark SVG silhouette for each of the 6 supported cities.
 * @param {{ city?: string, className?: string }} props
 */
export function CityLandmarkIcon({ city = '', className = '' }) {
  const key = String(city).trim().toLowerCase();
  const meta = CITY_LANDMARK_META[key] || { label: 'City landmark silhouette' };

  return (
    <svg
      className={`city-landmark-icon ${className}`.trim()}
      viewBox="0 0 48 48"
      width="42"
      height="42"
      role="img"
      aria-label={meta.label}
      fill="none"
    >
      {key === 'bengaluru' && (
        <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 8v4" />
          <path d="M16 20a8 8 0 0 1 16 0" fill="var(--mango)" />
          <rect x="12" y="20" width="24" height="5" rx="1.5" fill="var(--cream)" />
          <rect x="7" y="25" width="34" height="14" rx="1.5" fill="var(--paper)" />
          <path d="M13 25v14M19 25v14M29 25v14M35 25v14" />
          <path d="M5 39h38" />
        </g>
      )}
      {key === 'mumbai' && (
        <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="18" width="30" height="21" rx="1.5" fill="var(--cream)" />
          <path d="M9 18v-5l4-3 4 3v5M31 18v-5l4-3 4 3v5" fill="var(--mango)" />
          <path d="M17 18a7 7 0 0 1 14 0" fill="var(--saffron)" />
          <path d="M18 39v-9a6 6 0 0 1 12 0v9" fill="var(--plum)" />
          <path d="M5 39h38" />
        </g>
      )}
      {key === 'delhi' && (
        <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <rect x="12" y="10" width="24" height="6" rx="1" fill="var(--saffron)" />
          <rect x="10" y="16" width="28" height="23" rx="1.5" fill="var(--cream)" />
          <path d="M18 39v-12a6 6 0 0 1 12 0v12" fill="var(--plum)" />
          <path d="M15 21h18" />
          <path d="M6 39h36" />
        </g>
      )}
      {key === 'hyderabad' && (
        <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="11" width="5" height="28" rx="1" fill="var(--mango)" />
          <rect x="34" y="11" width="5" height="28" rx="1" fill="var(--mango)" />
          <path d="M9 11l2.5-4 2.5 4M34 11l2.5-4 2.5 4" fill="var(--chilli)" />
          <rect x="14" y="21" width="20" height="18" fill="var(--cream)" />
          <path d="M19 39v-7a5 5 0 0 1 10 0v7" fill="var(--plum)" />
          <path d="M14 25h20M5 39h38" />
        </g>
      )}
      {key === 'chennai' && (
        <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 14h14l2 7H15l2-7z" fill="var(--magenta)" />
          <path d="M13 21h22l2 8H11l2-8z" fill="var(--saffron)" />
          <path d="M9 29h30l2 10H7l2-10z" fill="var(--mango)" />
          <path d="M20 39v-6a4 4 0 0 1 8 0v6" fill="var(--plum)" />
          <path d="M19 14v-3M24 14V9M29 14v-3" />
          <path d="M5 39h38" />
        </g>
      )}
      {key === 'pune' && (
        <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 18h6v-3h5v3h10v-3h5v3h6v21H8V18z" fill="var(--cream)" />
          <path d="M19 39v-10a5 5 0 0 1 10 0v10" fill="var(--plum)" />
          <path d="M13 26h2M33 26h2" strokeWidth="3" />
          <path d="M5 39h38" />
        </g>
      )}
      {!CITY_LANDMARK_META[key] && (
        <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 40s12-10 12-20a12 12 0 1 0-24 0c0 10 12 20 12 20z" fill="var(--mango)" />
          <circle cx="24" cy="20" r="4.5" fill="var(--paper)" />
        </g>
      )}
    </svg>
  );
}

/**
 * Chunky circular plate that fills with more food items as budget rises from ₹100 to ₹1000.
 * @param {{ budget?: number }} props
 */
export function BudgetPlate({ budget = 500 }) {
  const safeBudget = Math.max(100, Math.min(1000, Math.round(Number(budget) || 500)));
  const ratio = (safeBudget - 100) / 900;
  const itemCount = Math.max(1, Math.min(7, 1 + Math.round(ratio * 6)));
  const label =
    itemCount <= 2
      ? 'Snack plate'
      : itemCount <= 4
        ? 'Comfort meal'
        : itemCount <= 6
          ? 'Full thali'
          : 'Grand feast';

  return (
    <div className="budget-plate" aria-label={`Budget ₹${safeBudget}: ${label}`}>
      <svg
        className="budget-plate-svg"
        viewBox="0 0 140 140"
        width="124"
        height="124"
        role="img"
        aria-label={`Plate with ${itemCount} dishes for ₹${safeBudget}`}
      >
        <circle cx="73" cy="74" r="60" fill="var(--ink)" />
        <circle cx="70" cy="70" r="60" fill="var(--cream)" stroke="var(--ink)" strokeWidth="4" />
        <circle cx="70" cy="70" r="50" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2.5" />

        {/* Item 1: Base idli / roti (always visible at ₹100) */}
        <g className="budget-plate-item">
          <circle cx="48" cy="52" r="14" fill="var(--cream)" stroke="var(--ink)" strokeWidth="2.5" />
          <circle cx="45" cy="49" r="2.2" fill="var(--saffron)" opacity="0.6" />
        </g>

        {/* Item 2: Dal / sambar katori */}
        {itemCount >= 2 && (
          <g className="budget-plate-item">
            <circle cx="92" cy="52" r="14" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2.5" />
            <circle cx="92" cy="52" r="10" fill="var(--saffron)" />
            <circle cx="89" cy="49" r="2.5" fill="var(--mango)" />
          </g>
        )}

        {/* Item 3: Crisp dosa fold */}
        {itemCount >= 3 && (
          <g className="budget-plate-item">
            <ellipse cx="52" cy="88" rx="22" ry="11" transform="rotate(-14 52 88)" fill="var(--mango)" stroke="var(--ink)" strokeWidth="2.5" />
            <path d="M36 91c10-4 21-6 31-5" stroke="var(--ink)" strokeWidth="1.8" opacity="0.4" />
          </g>
        )}

        {/* Item 4: Mint chutney bowl */}
        {itemCount >= 4 && (
          <g className="budget-plate-item">
            <circle cx="96" cy="86" r="12" fill="var(--paper)" stroke="var(--ink)" strokeWidth="2.5" />
            <circle cx="96" cy="86" r="8.5" fill="var(--mint)" />
          </g>
        )}

        {/* Item 5: Berry / jamun sweet */}
        {itemCount >= 5 && (
          <g className="budget-plate-item">
            <circle cx="70" cy="36" r="9.5" fill="var(--plum)" stroke="var(--ink)" strokeWidth="2.5" />
            <circle cx="67" cy="33" r="2.4" fill="var(--magenta)" />
          </g>
        )}

        {/* Item 6: Chilli pickle / tandoor bite */}
        {itemCount >= 6 && (
          <g className="budget-plate-item">
            <rect x="64" y="61" width="16" height="16" rx="6" transform="rotate(12 72 69)" fill="var(--chilli)" stroke="var(--ink)" strokeWidth="2.5" />
            <circle cx="70" cy="67" r="2.2" fill="var(--cream)" />
          </g>
        )}

        {/* Item 7: Golden papad & garnish (grand feast) */}
        {itemCount >= 7 && (
          <g className="budget-plate-item">
            <circle cx="73" cy="107" r="10" fill="var(--violet)" stroke="var(--ink)" strokeWidth="2.5" />
            <path d="M69 107l3 3 5-6" stroke="var(--paper)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
      </svg>

      <div className="budget-plate-meta">
        <strong className="budget-plate-value tabular">₹{safeBudget}</strong>
        <span className="budget-plate-label">{label}</span>
      </div>
    </div>
  );
}
