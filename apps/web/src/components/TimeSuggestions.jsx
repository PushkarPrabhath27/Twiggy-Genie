import React, { useEffect, useState } from 'react';

const WINDOWS = [
  { start: 6, end: 9, name: 'Early Breakfast', subtitle: 'Light, warm South Indian picks to start the day.', chips: [{ label: 'Dosa', query: 'dosa' }, { label: 'Idli & Vada', query: 'idli' }, { label: 'Under ₹250', filter: 'budget' }] },
  { start: 9, end: 11, name: 'Late Breakfast', subtitle: 'Quick tiffins and crisp plates ready in under 30 min.', chips: [{ label: 'South Indian', query: 'South Indian' }, { label: 'Paratha', query: 'paratha' }, { label: 'Veg Only', filter: 'vegOnly' }] },
  { start: 11, end: 15, name: 'Lunch Rush', subtitle: 'Hearty biryani, thalis, and filling bowls for midday.', chips: [{ label: 'Biryani', query: 'Biryani' }, { label: 'North Indian', query: 'North Indian' }, { label: 'Under ₹300', filter: 'budget' }] },
  { start: 15, end: 19, name: 'Evening Snacks', subtitle: 'Chai-time favourites and crispy street bites.', chips: [{ label: 'Spicy', filter: 'spicy' }, { label: 'Chinese', query: 'Chinese' }, { label: 'Desserts', query: 'Desserts' }] },
  { start: 19, end: 23, name: 'Dinner Table', subtitle: 'Rich curries, tandoori classics, and sweet finishes.', chips: [{ label: 'North Indian', query: 'North Indian' }, { label: 'Biryani', query: 'Biryani' }, { label: 'Desserts', query: 'Desserts' }] },
  { start: 23, end: 6, name: 'Late-Night Cravings', subtitle: 'Fast comfort food from open kitchens near you.', chips: [{ label: 'Chinese', query: 'Chinese' }, { label: 'Biryani', query: 'Biryani' }, { label: 'Spicy', filter: 'spicy' }] },
];

function getIstWindow(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hour = Number(parts.find(p => p.type === 'hour')?.value ?? 12) % 24;
  const minute = Number(parts.find(p => p.type === 'minute')?.value ?? 0);
  const timeLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);
  const win = WINDOWS.find(w => w.start < w.end ? (hour >= w.start && hour < w.end) : (hour >= w.start || hour < w.end)) || WINDOWS[2];
  const minsUntil = (() => {
    const endHour = win.end === 0 ? 24 : win.end;
    const targetMins = endHour * 60;
    const curMins = hour * 60 + minute;
    return curMins < targetMins ? targetMins - curMins : (24 * 60 - curMins) + targetMins;
  })();
  const hrsLeft = Math.floor(minsUntil / 60);
  const remMins = minsUntil % 60;
  return { win, timeLabel, countdown: hrsLeft > 0 ? `${hrsLeft}h ${remMins}m` : `${remMins}m` };
}

export function TimeSuggestions({ onPickCuisine, onToggleFilter, onAskGenie }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const { win, timeLabel, countdown } = getIstWindow(now);

  return (
    <section className="ist-section container" aria-label="Time-of-day suggestions">
      <div className="ist-card">
        <div className="ist-head">
          <div>
            <span className="ist-kicker">
              <span className="ist-live-dot" aria-hidden="true" />
              Right now in IST · {timeLabel} · next slot in {countdown}
            </span>
            <h3>{win.name}</h3>
            <p>{win.subtitle}</p>
          </div>
          <button type="button" className="btn-ghost" onClick={() => onAskGenie(`suggest something for ${win.name.toLowerCase()}`)}>
            Ask Genie
          </button>
        </div>
        <div className="ist-chips">
          {win.chips.map(c => (
            <button
              key={c.label}
              type="button"
              className="ist-chip"
              onClick={() => c.query ? onPickCuisine(c.query) : onToggleFilter(c.filter)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
