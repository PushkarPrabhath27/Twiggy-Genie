import React, { useEffect, useState } from 'react';

const REFRESH_MS = 30_000;
const MINUTES_PER_DAY = 24 * 60;
const DAY_START_MINS = 6 * 60;
const DAY_END_MINS = 19 * 60;
const DAY_SPAN_MINS = DAY_END_MINS - DAY_START_MINS;
const NIGHT_SPAN_MINS = MINUTES_PER_DAY - DAY_SPAN_MINS;

const ARC_CENTER_X = 110;
const ARC_HORIZON_Y = 82;
const ARC_RADIUS_X = 86;
const ARC_RADIUS_Y = 60;

const RING_RADIUS = 22;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const SKY_LABELS = {
  sunrise: 'Morning sky',
  noon: 'Midday sun',
  dusk: 'Chai-time dusk',
  night: 'Starry night',
};

const STARS = [
  { x: 26, y: 20, r: 1.8, delay: '0s' },
  { x: 54, y: 12, r: 1.3, delay: '0.7s' },
  { x: 84, y: 28, r: 1.5, delay: '1.2s' },
  { x: 138, y: 14, r: 1.8, delay: '0.4s' },
  { x: 168, y: 24, r: 1.4, delay: '1.6s' },
  { x: 194, y: 16, r: 1.6, delay: '0.9s' },
  { x: 42, y: 44, r: 1.1, delay: '1.4s' },
  { x: 178, y: 46, r: 1.2, delay: '0.3s' },
];

const WINDOWS = [
  {
    start: 6,
    end: 9,
    name: 'Early Breakfast',
    subtitle: 'Light, warm South Indian picks to start the day.',
    chips: [
      { label: 'Dosa', query: 'dosa', img: '/images/dosa.webp', alt: 'Crispy masala dosa' },
      { label: 'Idli & Vada', query: 'idli', img: '/images/idli.webp', alt: 'Steamed idli plate' },
      { label: 'Under ₹250', filter: 'budget', img: '/images/medu_vada.webp', alt: 'Golden medu vada' },
    ],
  },
  {
    start: 9,
    end: 11,
    name: 'Late Breakfast',
    subtitle: 'Quick tiffins and crisp plates ready in under 30 min.',
    chips: [
      { label: 'South Indian', query: 'South Indian', img: '/images/dosa.webp', alt: 'South Indian dosa' },
      { label: 'Paratha', query: 'paratha', img: '/images/paratha.webp', alt: 'Flaky stuffed paratha' },
      { label: 'Veg Only', filter: 'vegOnly', img: '/images/chole_bhature.webp', alt: 'Vegetarian chole bhature' },
    ],
  },
  {
    start: 11,
    end: 15,
    name: 'Lunch Rush',
    subtitle: 'Hearty biryani, thalis, and filling bowls for midday.',
    chips: [
      { label: 'Biryani', query: 'Biryani', img: '/images/biryani.webp', alt: 'Spiced dum biryani' },
      { label: 'North Indian', query: 'North Indian', img: '/images/north.webp', alt: 'North Indian curry bowl' },
      { label: 'Under ₹300', filter: 'budget', img: '/images/thali.webp', alt: 'Complete Indian thali' },
    ],
  },
  {
    start: 15,
    end: 19,
    name: 'Evening Snacks',
    subtitle: 'Chai-time favourites and crispy street bites.',
    chips: [
      { label: 'Spicy', filter: 'spicy', img: '/images/samosa.webp', alt: 'Crispy samosa snacks' },
      { label: 'Chinese', query: 'Chinese', img: '/images/chinese.webp', alt: 'Wok-tossed Chinese dish' },
      { label: 'Desserts', query: 'Desserts', img: '/images/dessert.webp', alt: 'Sweet Indian dessert' },
    ],
  },
  {
    start: 19,
    end: 23,
    name: 'Dinner Table',
    subtitle: 'Rich curries, tandoori classics, and sweet finishes.',
    chips: [
      { label: 'North Indian', query: 'North Indian', img: '/images/butter_chicken.webp', alt: 'Rich butter chicken curry' },
      { label: 'Biryani', query: 'Biryani', img: '/images/biryani.webp', alt: 'Aromatic dinner biryani' },
      { label: 'Desserts', query: 'Desserts', img: '/images/rasmalai.webp', alt: 'Chilled rasmalai dessert' },
    ],
  },
  {
    start: 23,
    end: 6,
    name: 'Late-Night Cravings',
    subtitle: 'Fast comfort food from open kitchens near you.',
    chips: [
      { label: 'Chinese', query: 'Chinese', img: '/images/chowmein.webp', alt: 'Hot street-style chowmein' },
      { label: 'Biryani', query: 'Biryani', img: '/images/biryani.webp', alt: 'Late-night biryani' },
      { label: 'Spicy', filter: 'spicy', img: '/images/pav_bhaji.webp', alt: 'Spicy buttered pav bhaji' },
    ],
  },
];

function getSkyPhase(hour) {
  if (hour >= 6 && hour < 11) return 'sunrise';
  if (hour >= 11 && hour < 15) return 'noon';
  if (hour >= 15 && hour < 19) return 'dusk';
  return 'night';
}

function getArcPoint(curMins, skyPhase) {
  const isNight = skyPhase === 'night';
  const rawProgress = isNight
    ? (curMins >= DAY_END_MINS ? curMins - DAY_END_MINS : curMins + (MINUTES_PER_DAY - DAY_END_MINS)) / NIGHT_SPAN_MINS
    : (curMins - DAY_START_MINS) / DAY_SPAN_MINS;
  const clamped = Math.min(0.96, Math.max(0.04, rawProgress));
  const theta = Math.PI * (1 - clamped);
  return {
    cx: ARC_CENTER_X + ARC_RADIUS_X * Math.cos(theta),
    cy: ARC_HORIZON_Y - ARC_RADIUS_Y * Math.sin(theta),
    isNight,
    progress: clamped,
  };
}

function getIstWindow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 12) % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  const curMins = hour * 60 + minute;

  const timeLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const win = WINDOWS.find((w) => (
    w.start < w.end ? (hour >= w.start && hour < w.end) : (hour >= w.start || hour < w.end)
  )) || WINDOWS[2];

  const winLenMins = win.start < win.end
    ? (win.end - win.start) * 60
    : (24 - win.start + win.end) * 60;

  const endHour = win.end === 0 ? 24 : win.end;
  const targetMins = endHour * 60;
  const minsUntil = curMins < targetMins
    ? targetMins - curMins
    : (MINUTES_PER_DAY - curMins) + targetMins;

  const slotElapsedRatio = Math.min(1, Math.max(0, (winLenMins - minsUntil) / winLenMins));
  const hrsLeft = Math.floor(minsUntil / 60);
  const remMins = minsUntil % 60;
  const skyPhase = getSkyPhase(hour);
  const arc = getArcPoint(curMins, skyPhase);

  return {
    win,
    timeLabel,
    countdown: hrsLeft > 0 ? `${hrsLeft}h ${remMins}m` : `${remMins}m`,
    slotElapsedRatio,
    skyPhase,
    arc,
  };
}

function SkyArc({ skyPhase, arc }) {
  const { cx, cy, isNight } = arc;
  const arcStart = `${ARC_CENTER_X - ARC_RADIUS_X} ${ARC_HORIZON_Y}`;
  const arcEnd = `${ARC_CENTER_X + ARC_RADIUS_X} ${ARC_HORIZON_Y}`;

  return (
    <div className="ist-sky-stage" aria-hidden="true">
      <svg className="ist-sky-svg" viewBox="0 0 220 94" width="220" height="94" focusable="false">
        {isNight && (
          <g className="ist-stars">
            {STARS.map((s) => (
              <circle
                key={`${s.x}-${s.y}`}
                className="ist-star"
                cx={s.x}
                cy={s.y}
                r={s.r}
                style={{ animationDelay: s.delay }}
              />
            ))}
          </g>
        )}

        <path
          className="ist-arc-track"
          d={`M ${arcStart} A ${ARC_RADIUS_X} ${ARC_RADIUS_Y} 0 0 1 ${arcEnd}`}
          fill="none"
        />

        <line
          className="ist-horizon"
          x1="10"
          y1={ARC_HORIZON_Y}
          x2="210"
          y2={ARC_HORIZON_Y}
        />

        <g
          className="ist-orb-group"
          style={{ transform: `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)` }}
        >
          {isNight ? (
            <>
              <circle className="ist-orb-halo is-moon" r="17" />
              <path
                className="ist-moon-body"
                d="M -2 -10 A 10 10 0 1 0 9 5 A 8 8 0 1 1 -2 -10 Z"
              />
            </>
          ) : (
            <>
              <circle className={`ist-orb-halo is-${skyPhase}`} r="18" />
              <circle className={`ist-sun-body is-${skyPhase}`} r="10.5" />
            </>
          )}
        </g>
      </svg>
      <span className="ist-sky-badge">{SKY_LABELS[skyPhase]}</span>
    </div>
  );
}

function CountdownRing({ progress, countdown, timeLabel }) {
  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);

  return (
    <div className="ist-countdown" aria-label={`Current IST time ${timeLabel}, next slot in ${countdown}`}>
      <svg className="ist-ring-svg" viewBox="0 0 56 56" width="56" height="56" aria-hidden="true">
        <circle className="ist-ring-track" cx="28" cy="28" r={RING_RADIUS} />
        <circle
          className="ist-ring-fill"
          cx="28"
          cy="28"
          r={RING_RADIUS}
          strokeDasharray={RING_CIRCUMFERENCE.toFixed(2)}
          strokeDashoffset={dashOffset.toFixed(2)}
        />
      </svg>
      <div className="ist-countdown-copy">
        <span className="ist-countdown-time">{timeLabel} IST</span>
        <span className="ist-countdown-left">Next slot in {countdown}</span>
      </div>
    </div>
  );
}

export function TimeSuggestions({ onPickCuisine, onToggleFilter, onAskGenie }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  const { win, timeLabel, countdown, slotElapsedRatio, skyPhase, arc } = getIstWindow(now);

  return (
    <section className="ist-section container" aria-label="Time-of-day suggestions">
      <div className={`ist-card ist-sky ist-sky--${skyPhase}`}>
        <div className="ist-top-row">
          <div className="ist-copy">
            <span className="ist-kicker">
              <span className="ist-live-dot" aria-hidden="true" />
              Right now in IST
            </span>
            <h3>{win.name}</h3>
            <p>{win.subtitle}</p>
          </div>

          <SkyArc skyPhase={skyPhase} arc={arc} />
        </div>

        <div className="ist-meta-row">
          <CountdownRing progress={slotElapsedRatio} countdown={countdown} timeLabel={timeLabel} />
          <button
            type="button"
            className="ist-ask-btn"
            onClick={() => onAskGenie(`suggest something for ${win.name.toLowerCase()}`)}
          >
            Ask Genie
          </button>
        </div>

        <div className="ist-chips">
          {win.chips.map((c) => (
            <button
              key={c.label}
              type="button"
              className="ist-chip"
              onClick={() => (c.query ? onPickCuisine(c.query) : onToggleFilter(c.filter))}
            >
              <img
                src={c.img}
                alt={c.alt}
                className="ist-chip-thumb"
                width="36"
                height="36"
                loading="lazy"
              />
              <span className="ist-chip-label">{c.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default TimeSuggestions;
