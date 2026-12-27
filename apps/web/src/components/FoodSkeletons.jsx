import React from 'react';

const SHAPES = ['plate', 'bowl', 'dosa'];

/**
 * Food-shaped shimmering skeleton cards for restaurant and dish loading states.
 * Falls back cleanly to a static appearance when prefers-reduced-motion is enabled.
 * @param {{ count?: number }} props
 */
export function FoodSkeletonGrid({ count = 4 }) {
  const safeCount = Math.max(1, Math.min(12, Number(count) || 4));
  const items = Array.from({ length: safeCount }, (_, index) => ({
    id: index,
    shape: SHAPES[index % SHAPES.length],
  }));

  return (
    <div
      className="food-skel-grid"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading kitchens and dishes"
    >
      <span className="sr-only">Loading kitchens and dishes…</span>
      {items.map((item) => (
        <article className="food-skel-card" key={item.id} aria-hidden="true">
          <div className="food-skel-stage">
            {item.shape === 'plate' && (
              <div className="food-skel-shape food-skel-shape--plate food-skel-shimmer">
                <span className="food-skel-plate-ring" />
              </div>
            )}
            {item.shape === 'bowl' && (
              <div className="food-skel-shape food-skel-shape--bowl">
                <span className="food-skel-bowl-steam" />
                <span className="food-skel-bowl-rim food-skel-shimmer" />
                <span className="food-skel-bowl-body food-skel-shimmer" />
              </div>
            )}
            {item.shape === 'dosa' && (
              <div className="food-skel-shape food-skel-shape--dosa">
                <span className="food-skel-dosa-cone food-skel-shimmer" />
                <span className="food-skel-dosa-dip food-skel-shimmer" />
              </div>
            )}
          </div>
          <div className="food-skel-body">
            <div className="food-skel-bar food-skel-bar--title food-skel-shimmer" />
            <div className="food-skel-bar food-skel-bar--meta food-skel-shimmer" />
            <div className="food-skel-row">
              <div className="food-skel-bar food-skel-bar--chip food-skel-shimmer" />
              <div className="food-skel-bar food-skel-bar--price food-skel-shimmer" />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
