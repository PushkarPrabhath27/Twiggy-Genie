import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getFoodImage } from '../lib/catalogue.js';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const DIET_LABELS = {
  veg: 'Veg',
  vegetarian: 'Veg',
  nonveg: 'Non-veg',
  'non-veg': 'Non-veg',
  egg: 'Egg',
  eggetarian: 'Egg',
  jain: 'Jain',
  vegan: 'Vegan',
};

function getCartQty(cartQtyMap, dishId) {
  if (!cartQtyMap || !dishId) return 0;
  if (typeof cartQtyMap.get === 'function') return cartQtyMap.get(dishId) || 0;
  return cartQtyMap[dishId] || 0;
}

function normalizeDietKey(dish) {
  const raw = String(dish?.diet ?? dish?.veg_type ?? '').trim().toLowerCase();
  if (raw.includes('non')) return 'nonveg';
  if (raw.includes('jain')) return 'jain';
  if (raw.includes('vegan')) return 'vegan';
  if (raw.includes('egg')) return 'egg';
  if (raw.includes('veg')) return 'veg';
  return 'veg';
}

function extractDishes(payload, fallbackDishes) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.dishes)) return payload.dishes;
  if (Array.isArray(payload?.menu)) return payload.menu;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.restaurant?.dishes)) return payload.restaurant.dishes;
  if (Array.isArray(fallbackDishes)) return fallbackDishes;
  return [];
}

function VegMark({ dietKey }) {
  const isNonVeg = dietKey === 'nonveg';
  const label = DIET_LABELS[dietKey] || 'Veg';
  return (
    <span
      className={`fms-veg-mark fms-veg-mark--${dietKey}`}
      title={label}
      aria-label={label}
    >
      <span className={isNonVeg ? 'fms-veg-tri' : 'fms-veg-dot'} aria-hidden="true" />
    </span>
  );
}

function SpiceIcons({ level }) {
  const count = Math.max(0, Math.min(3, Number(level) || 0));
  if (count === 0) return null;
  const label = count === 1 ? 'Mild spice' : count === 2 ? 'Medium spice' : 'Spicy';
  return (
    <span className="fms-spice" aria-label={label} title={label}>
      {Array.from({ length: count }, (_, idx) => (
        <svg
          key={idx}
          className="fms-chilli"
          viewBox="0 0 16 16"
          width="13"
          height="13"
          aria-hidden="true"
        >
          <path
            d="M11.6 2.1c.6.8.7 1.8.4 2.7l1-.4c.4 1.8-.3 4.4-2.1 6.5-2 2.4-4.7 3.4-7.2 3.1-.5-.1-.7-.6-.4-1 1-.9 2-2.2 2.8-3.8C7.2 7.1 8.1 5 9.2 3.9c.5-.5 1.1-.8 1.6-.9.2-.4.5-.7.8-.9Z"
            fill="currentColor"
          />
          <path
            d="M10.8 3.2c-.3-1.1-.9-1.9-1.8-2.3"
            fill="none"
            stroke="#16834B"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </span>
  );
}

function MenuShimmer() {
  const shapes = ['plate', 'bowl', 'dosa', 'plate', 'bowl'];
  return (
    <div
      className="fms-shimmer-list"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label="Loading menu"
    >
      <span className="sr-only">Loading full menu…</span>
      {shapes.map((shape, idx) => (
        <div className="fms-shimmer-row" key={idx} aria-hidden="true">
          <div className={`fms-shimmer-thumb fms-shimmer-thumb--${shape} fms-shimmer-wave`}>
            {shape === 'plate' && <span className="fms-shimmer-ring" />}
            {shape === 'bowl' && <span className="fms-shimmer-bowl" />}
            {shape === 'dosa' && <span className="fms-shimmer-dosa" />}
          </div>
          <div className="fms-shimmer-copy">
            <div className="fms-shimmer-line fms-shimmer-line--lg fms-shimmer-wave" />
            <div className="fms-shimmer-line fms-shimmer-line--sm fms-shimmer-wave" />
            <div className="fms-shimmer-line fms-shimmer-line--xs fms-shimmer-wave" />
          </div>
          <div className="fms-shimmer-cta fms-shimmer-wave" />
        </div>
      ))}
    </div>
  );
}

/**
 * Slide-over modal drawer showing a restaurant's full menu with eligibility badges,
 * spice indicators, veg/non-veg marks, cart steppers, and optional group suggestions.
 */
export function FullMenuSheet({
  restaurant,
  api,
  cartQtyMap,
  onEditQty,
  onClose,
  activeGroup,
  onSuggestToGroup,
}) {
  const [dishes, setDishes] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  const dialogRef = useRef(null);
  const returnFocusRef = useRef(null);

  useEffect(() => {
    if (!restaurant?.id) return undefined;
    let cancelled = false;
    setLoading(true);
    setError('');
    api(`/api/restaurants/${encodeURIComponent(restaurant.id)}/menu`)
      .then((payload) => {
        if (cancelled) return;
        setDishes(extractDishes(payload, restaurant.dishes));
        setMeta(payload?.restaurant ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || 'Could not load this menu. Please try again.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, restaurant?.id, retryCount]);

  useEffect(() => {
    if (!restaurant) return undefined;
    returnFocusRef.current = document.activeElement;
    const frame = requestAnimationFrame(() => {
      dialogRef.current?.querySelector('.icon-close')?.focus();
    });

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const root = dialogRef.current;
      if (!root) return;
      const controls = [...root.querySelectorAll(FOCUSABLE_SELECTOR)].filter(
        (el) => el.getClientRects().length > 0,
      );
      if (!controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (!root.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
    };
  }, [restaurant, onClose]);

  const restaurantName = meta?.name || restaurant?.name || 'Restaurant';
  const restaurantCuisine = meta?.cuisine || restaurant?.cuisine || '';
  const restaurantEta = meta?.eta_mins ?? restaurant?.eta_mins ?? restaurant?.eta ?? null;
  const restaurantRating = meta?.rating ?? restaurant?.rating ?? null;
  const canSuggest = activeGroup?.status === 'open' && typeof onSuggestToGroup === 'function';

  const summaryLine = useMemo(() => {
    const parts = [];
    if (restaurantCuisine) parts.push(restaurantCuisine);
    if (restaurantEta != null) parts.push(`${restaurantEta} min`);
    if (restaurantRating != null) parts.push(`★ ${restaurantRating}`);
    return parts.join(' · ') || 'Full menu';
  }, [restaurantCuisine, restaurantEta, restaurantRating]);

  if (!restaurant) return null;

  return (
    <>
      <div className="sheet-backdrop fms-backdrop" aria-hidden="true" onClick={onClose} />
      <aside
        ref={dialogRef}
        className="tg-sheet full-menu-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={`${restaurantName} full menu`}
      >
        <header className="tg-sheet-head fms-head">
          <div className="fms-head-copy">
            <span className="fms-eyebrow">Full menu</span>
            <h3>{restaurantName}</h3>
            <small>{summaryLine}</small>
          </div>
          <button
            type="button"
            className="icon-close fms-close"
            aria-label={`Close ${restaurantName} menu`}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className="fms-body">
          {loading && <MenuShimmer />}

          {!loading && error && (
            <div className="fms-error" role="alert">
              <p>{error}</p>
              <button
                type="button"
                className="btn-primary fms-retry-btn"
                onClick={() => setRetryCount((c) => c + 1)}
              >
                Retry menu
              </button>
            </div>
          )}

          {!loading && !error && dishes.length === 0 && (
            <div className="fms-empty">
              <p>No dishes are available on this menu right now.</p>
            </div>
          )}

          {!loading && !error && dishes.length > 0 && (
            <ul className="fms-list" aria-label={`${restaurantName} dishes`}>
              {dishes.map((dish) => {
                const dishId = dish.dish_id ?? dish.id;
                const qty = getCartQty(cartQtyMap, dishId);
                const dietKey = normalizeDietKey(dish);
                const dietLabel = DIET_LABELS[dietKey] || 'Veg';
                const allergens = Array.isArray(dish.allergens)
                  ? dish.allergens.filter(Boolean)
                  : [];
                const dishEta = dish.eta_mins ?? dish.prep_mins ?? restaurantEta;
                const isBlocked = dish.eligible === false || dish.blocked === true;
                const blockReason = dish.ineligible_reason || dish.blocked_reason || 'Blocked by profile';

                return (
                  <li
                    key={dishId}
                    className={`fms-dish ${isBlocked ? 'fms-dish--blocked' : ''}`}
                  >
                    <div className="fms-dish-media">
                      <img
                        src={dish.image_url || getFoodImage(dish.name, restaurantCuisine)}
                        alt=""
                        loading="lazy"
                      />
                    </div>

                    <div className="fms-dish-info">
                      <div className="fms-dish-title-row">
                        <VegMark dietKey={dietKey} />
                        <h4 className="fms-dish-name">{dish.name}</h4>
                        <SpiceIcons level={dish.spice_level} />
                      </div>

                      {dish.description && (
                        <p className="fms-dish-desc">{dish.description}</p>
                      )}

                      <div className="fms-dish-badges">
                        <span className={`fms-badge fms-badge--diet fms-badge--${dietKey}`}>
                          {dietLabel}
                        </span>
                        {allergens.map((allergen) => (
                          <span key={allergen} className="fms-badge fms-badge--allergen">
                            Contains {allergen}
                          </span>
                        ))}
                        {isBlocked && (
                          <span className="fms-badge fms-badge--blocked">
                            {blockReason}
                          </span>
                        )}
                      </div>

                      <div className="fms-dish-meta">
                        <span className="fms-price">₹{dish.price_inr}</span>
                        {dishEta != null && <span className="fms-eta">{dishEta} min</span>}
                      </div>

                      <div className="fms-dish-actions">
                        {qty > 0 ? (
                          <div className="fms-stepper" role="group" aria-label={`Quantity for ${dish.name}`}>
                            <button
                              type="button"
                              aria-label={`Remove one ${dish.name}`}
                              onClick={() => onEditQty?.(dishId, qty - 1, restaurantName)}
                            >
                              −
                            </button>
                            <span aria-live="polite">{qty}</span>
                            <button
                              type="button"
                              aria-label={`Add one more ${dish.name}`}
                              onClick={() => onEditQty?.(dishId, qty + 1, restaurantName)}
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn-add fms-add-btn"
                            disabled={isBlocked}
                            onClick={() => onEditQty?.(dishId, 1, restaurantName)}
                          >
                            ADD
                          </button>
                        )}

                        {canSuggest && (
                          <button
                            type="button"
                            className="suggest-to-group fms-suggest-btn"
                            onClick={() => onSuggestToGroup(dishId)}
                          >
                            Suggest to group
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}
