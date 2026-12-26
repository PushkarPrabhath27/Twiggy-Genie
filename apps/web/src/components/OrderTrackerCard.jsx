import React from 'react';

const STAGES = [
  { id: 'PLACED', label: 'Placed', detail: 'Order received' },
  { id: 'ACCEPTED', label: 'Accepted', detail: 'Kitchen confirmed' },
  { id: 'PREPARING', label: 'Preparing', detail: 'Cooking fresh' },
  { id: 'OUT_FOR_DELIVERY', label: 'On the way', detail: 'Rider nearby' },
  { id: 'DELIVERED', label: 'Delivered', detail: 'Enjoy your meal' },
];

function StageIllustration({ status }) {
  if (status === 'CANCELLED') {
    return (
      <div className="ot-stage-art cancelled" aria-hidden="true">
        <svg viewBox="0 0 80 48" width="80" height="48" fill="none">
          <circle cx="40" cy="24" r="16" stroke="currentColor" strokeWidth="2.5" />
          <path d="M33 17l14 14M47 17L33 31" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  if (status === 'PREPARING') {
    return (
      <div className="ot-stage-art preparing" aria-hidden="true">
        <svg viewBox="0 0 80 48" width="80" height="48" fill="none">
          <path className="ot-steam s1" d="M30 16c0-4 4-4 4-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path className="ot-steam s2" d="M40 15c0-4 4-4 4-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <path className="ot-steam s3" d="M50 16c0-4 4-4 4-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="20" y="21" width="40" height="18" rx="6" stroke="currentColor" strokeWidth="2.5" fill="rgba(242,84,27,0.12)" />
          <path d="M14 25h6M60 25h6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M27 21h26" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          <path className="ot-flame" d="M34 43h12" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  if (status === 'OUT_FOR_DELIVERY') {
    return (
      <div className="ot-stage-art riding" aria-hidden="true">
        <svg viewBox="0 0 110 48" width="110" height="48" fill="none">
          <line x1="8" y1="40" x2="102" y2="40" stroke="var(--divider-strong)" strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="96" cy="22" r="4" fill="var(--success)" />
          <g className="ot-scooter">
            <rect x="22" y="14" width="12" height="10" rx="2" fill="var(--accent)" />
            <circle cx="28" cy="34" r="5" stroke="currentColor" strokeWidth="2.4" />
            <circle cx="52" cy="34" r="5" stroke="currentColor" strokeWidth="2.4" />
            <path d="M28 34h16l5-12h-8l-2 6H28" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="44" cy="14" r="3" fill="currentColor" />
            <path d="M51 22h6" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    );
  }
  if (status === 'DELIVERED') {
    return (
      <div className="ot-stage-art delivered" aria-hidden="true">
        <svg viewBox="0 0 56 56" width="56" height="56">
          <circle className="confirm-circle" cx="28" cy="28" r="24" />
          <path className="confirm-check" d="M17 29l7 7 15-15" />
        </svg>
      </div>
    );
  }
  return (
    <div className="ot-stage-art placed" aria-hidden="true">
      <svg viewBox="0 0 64 48" width="64" height="48" fill="none">
        <circle className="ot-pulse" cx="32" cy="24" r="16" stroke="var(--accent)" strokeWidth="2" />
        <circle cx="32" cy="24" r="13" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2.2" />
        <path d="M26 24l4 4 8-8" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

const HEADLINES = {
  PLACED: 'Order received — confirming with kitchen',
  ACCEPTED: 'Kitchen accepted your order',
  PREPARING: 'Chef is cooking your meal fresh',
  OUT_FOR_DELIVERY: 'On the way to your doorstep',
  DELIVERED: 'Delivered — enjoy your meal!',
  CANCELLED: 'Order cancelled',
};

export function OrderTrackerCard({ order, compact = false }) {
  if (!order?.status) return null;
  const status = order.status;
  const idx = STAGES.findIndex(s => s.id === status);
  const progress = status === 'CANCELLED' ? 0 : idx >= 0 ? (idx / (STAGES.length - 1)) * 100 : 0;

  return (
    <div className={`ot-card ${compact ? 'compact' : ''}`} role="status" aria-live="polite">
      <div className="ot-top">
        <StageIllustration status={status} />
        <div className="ot-copy">
          <span className={`ot-badge ${status.toLowerCase()}`}>{status.replaceAll('_', ' ')}</span>
          <strong>{HEADLINES[status] || status}</strong>
          {order.order_id && <small className="tabular">Order {String(order.order_id).slice(0, 8)}{order.total_inr ? ` · ₹${order.total_inr}` : ''}</small>}
        </div>
      </div>

      {status !== 'CANCELLED' && (
        <div className="ot-stepper" aria-label="Order progress">
          <div className="ot-track">
            <span className="ot-track-fill" style={{ width: `${progress}%` }} />
          </div>
          <div className="ot-steps">
            {STAGES.map((stage, i) => {
              const done = idx > i || status === 'DELIVERED';
              const active = idx === i && status !== 'DELIVERED';
              return (
                <div key={stage.id} className={`ot-step ${done ? 'done' : ''} ${active ? 'active' : ''}`}>
                  <i aria-hidden="true">{done ? '✓' : i + 1}</i>
                  <span>{stage.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
