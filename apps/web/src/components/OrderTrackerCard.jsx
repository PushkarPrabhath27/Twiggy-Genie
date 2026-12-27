import React, { useEffect, useMemo, useState } from 'react';
import '../tracking-showpiece.css';

const STAGES = [
  { id: 'PLACED', label: 'Placed', tier: '1' },
  { id: 'ACCEPTED', label: 'Accepted', tier: '2' },
  { id: 'PREPARING', label: 'Preparing', tier: '3' },
  { id: 'OUT_FOR_DELIVERY', label: 'On the way', tier: '4' },
  { id: 'DELIVERED', label: 'Delivered', tier: '5' },
];

const HEADLINES = {
  PLACED: 'Order slip flying to the kitchen',
  ACCEPTED: 'Kitchen bell rung — order accepted!',
  PREPARING: 'Cooking fresh over a live flame',
  OUT_FOR_DELIVERY: 'Scooter cruising toward your doorstep',
  DELIVERED: 'Delivered — genie out of the tiffin!',
  CANCELLED: 'Order cancelled — flame gently off',
};

const SUBLINES = {
  PLACED: 'Sent from your device to the restaurant counter.',
  ACCEPTED: 'The chef stamped your ticket and fired up the station.',
  PREPARING: 'Hot steam, fresh spice, packed right when it finishes.',
  OUT_FOR_DELIVERY: 'Live map simulation only — not real GPS telemetry.',
  DELIVERED: 'Hope every bite hits the spot!',
  CANCELLED: 'No worries — nothing is simmering right now.',
};

const CONFETTI_PIECES = [
  { left: '6%', color: 'var(--mango)', delay: '0s', dur: '2.6s' },
  { left: '14%', color: 'var(--chilli)', delay: '0.4s', dur: '3.0s' },
  { left: '22%', color: 'var(--mint)', delay: '0.9s', dur: '2.5s' },
  { left: '31%', color: 'var(--magenta)', delay: '0.2s', dur: '3.1s' },
  { left: '40%', color: 'var(--saffron)', delay: '1.1s', dur: '2.7s' },
  { left: '49%', color: 'var(--violet)', delay: '0.5s', dur: '2.9s' },
  { left: '58%', color: 'var(--mango)', delay: '1.3s', dur: '2.6s' },
  { left: '67%', color: 'var(--mint)', delay: '0.1s', dur: '3.2s' },
  { left: '76%', color: 'var(--chilli)', delay: '0.7s', dur: '2.8s' },
  { left: '84%', color: 'var(--magenta)', delay: '1.0s', dur: '2.4s' },
  { left: '92%', color: 'var(--saffron)', delay: '0.3s', dur: '3.0s' },
  { left: '27%', color: 'var(--cream)', delay: '1.5s', dur: '2.9s' },
];

const CHIME_NOTES = {
  PLACED: [523.25],
  ACCEPTED: [587.33, 783.99],
  PREPARING: [440, 554.37, 659.25],
  OUT_FOR_DELIVERY: [523.25, 659.25, 783.99],
  DELIVERED: [523.25, 659.25, 783.99, 1046.5],
  CANCELLED: [392, 329.63],
};

function collectDishNames(items, order) {
  const fromItems = Array.isArray(items) ? items : [];
  const fromLines = Array.isArray(order?.lines) ? order.lines : [];
  return [...fromItems, ...fromLines]
    .map(entry => {
      if (typeof entry === 'string') return entry;
      return entry?.name || entry?.dish_name || entry?.title || '';
    })
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function resolveCookingVessel(dishText) {
  if (/dosa|paratha|roti|uttapam|chapati|naan|kulcha/.test(dishText)) {
    return { kind: 'tawa', label: 'Hot tawa' };
  }
  if (/biryani|pulao|khichdi/.test(dishText)) {
    return { kind: 'handi', label: 'Lidded handi' };
  }
  if (/idli|momo|dhokla|dimsum/.test(dishText)) {
    return { kind: 'steamer', label: 'Bamboo steamer' };
  }
  if (/paneer|curry|dal|masala|korma|makhani|sabzi|chole/.test(dishText)) {
    return { kind: 'kadai', label: 'Bubbling kadai' };
  }
  return { kind: 'wok', label: 'Sizzling wok' };
}

function normalizeCity(rawCity, order) {
  const text = `${rawCity || ''} ${order?.city || ''} ${order?.restaurant_city || ''}`.toLowerCase();
  if (text.includes('bengaluru') || text.includes('bangalore')) return 'Bengaluru';
  if (text.includes('mumbai') || text.includes('bombay')) return 'Mumbai';
  if (text.includes('delhi') || text.includes('gurgaon') || text.includes('noida')) return 'Delhi';
  if (text.includes('hyderabad')) return 'Hyderabad';
  if (text.includes('chennai') || text.includes('madras')) return 'Chennai';
  if (text.includes('pune')) return 'Pune';
  return rawCity || 'City';
}

function playChime(status) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = CHIME_NOTES[status] || [523.25];
    const start = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start + idx * 0.12);
      gain.gain.setValueAtTime(0.0001, start + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.09, start + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + idx * 0.12 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + idx * 0.12);
      osc.stop(start + idx * 0.12 + 0.3);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {
    // Web Audio unavailable or blocked — fail silently
  }
}

function readLocalRating(orderId) {
  if (!orderId) return 0;
  try {
    const raw = window.localStorage.getItem(`tg_rating_${orderId}`);
    const parsed = Number(raw);
    return parsed >= 1 && parsed <= 5 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveLocalRating(orderId, stars) {
  if (!orderId) return;
  try {
    window.localStorage.setItem(`tg_rating_${orderId}`, String(stars));
  } catch {
    // storage disabled — keep in-memory state only
  }
}

function PlacedScene() {
  return (
    <svg className="ot-scene-svg" viewBox="0 0 640 360" role="img" aria-label="Order slip prints and flies as a paper plane to the kitchen window">
      <rect width="640" height="360" fill="var(--plum)" />
      <circle cx="520" cy="88" r="110" fill="var(--violet)" opacity="0.24" />
      <circle cx="140" cy="290" r="130" fill="var(--magenta)" opacity="0.16" />
      <rect x="0" y="294" width="640" height="66" fill="#1D0B33" />

      {/* Counter printer machine */}
      <g transform="translate(76 178)">
        <rect x="0" y="42" width="128" height="74" rx="14" fill="var(--cream)" stroke="var(--ink)" strokeWidth="4" />
        <rect x="16" y="28" width="96" height="22" rx="6" fill="var(--ink)" />
        <circle cx="102" cy="70" r="7" fill="var(--mint)" stroke="var(--ink)" strokeWidth="2.5" />
        <circle cx="80" cy="70" r="7" fill="var(--mango)" stroke="var(--ink)" strokeWidth="2.5" />
        <rect x="20" y="88" width="88" height="10" rx="5" fill="var(--plum)" opacity="0.2" />
        {/* Printing order slip */}
        <g className="ot-anim-slip">
          <path d="M28 -26h72v66l-9-6-9 6-9-6-9 6-9-6-9 6-9-6-9 6z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3.5" />
          <line x1="40" y1="-10" x2="86" y2="-10" stroke="var(--chilli)" strokeWidth="4" strokeLinecap="round" />
          <line x1="40" y1="4" x2="82" y2="4" stroke="var(--plum)" strokeWidth="3" strokeLinecap="round" />
          <line x1="40" y1="16" x2="72" y2="16" stroke="var(--plum)" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
        </g>
      </g>

      {/* Flight trail */}
      <path d="M180 156 Q 320 64 470 132" fill="none" stroke="var(--mango)" strokeWidth="4" strokeDasharray="10 10" strokeLinecap="round" opacity="0.7" />

      {/* Paper plane */}
      <g transform="translate(160 158)">
        <g className="ot-anim-plane">
          <polygon points="0,12 62,0 18,34" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="18,34 62,0 32,38" fill="var(--cream)" stroke="var(--ink)" strokeWidth="3.5" strokeLinejoin="round" />
          <line x1="18" y1="34" x2="62" y2="0" stroke="var(--chilli)" strokeWidth="3" />
        </g>
      </g>

      {/* Kitchen window */}
      <g transform="translate(446 92)">
        <rect x="0" y="0" width="136" height="122" rx="16" fill="var(--saffron)" stroke="var(--ink)" strokeWidth="4" className="ot-anim-win-glow" />
        <rect x="14" y="14" width="108" height="82" rx="10" fill="var(--mango)" stroke="var(--ink)" strokeWidth="3" />
        {/* Warm kitchen silhouettes */}
        <circle cx="68" cy="54" r="18" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3" />
        <rect x="52" y="64" width="32" height="16" rx="4" fill="var(--paper)" stroke="var(--ink)" strokeWidth="3" />
        <rect x="-12" y="102" width="160" height="22" rx="8" fill="var(--chilli)" stroke="var(--ink)" strokeWidth="4" />
      </g>
    </svg>
  );
}

function AcceptedScene() {
  return (
    <svg className="ot-scene-svg" viewBox="0 0 640 360" role="img" aria-label="Chef bell rings and ACCEPTED stamp lands onto the order slip">
      <rect width="640" height="360" fill="var(--cream)" />
      <rect x="0" y="286" width="640" height="74" fill="var(--saffron)" stroke="var(--ink)" strokeWidth="4" />
      <circle cx="150" cy="86" r="64" fill="var(--mango)" opacity="0.45" />
      <circle cx="515" cy="96" r="78" fill="var(--magenta)" opacity="0.18" />

      {/* Ringing service bell */}
      <g transform="translate(116 142)">
        <g className="ot-anim-wave" opacity="0.9">
          <path d="M12 20 Q -4 52 12 84" fill="none" stroke="var(--chilli)" strokeWidth="5" strokeLinecap="round" />
          <path d="M156 20 Q 172 52 156 84" fill="none" stroke="var(--chilli)" strokeWidth="5" strokeLinecap="round" />
        </g>
        <g className="ot-anim-bell">
          <rect x="68" y="8" width="32" height="16" rx="6" fill="var(--mango)" stroke="var(--ink)" strokeWidth="4" />
          <path d="M24 106 C24 44, 144 44, 144 106 Z" fill="var(--mango)" stroke="var(--ink)" strokeWidth="4" />
          <path d="M44 82 C54 58, 74 52, 88 52" fill="none" stroke="var(--paper)" strokeWidth="6" strokeLinecap="round" opacity="0.85" />
        </g>
        <rect x="10" y="106" width="148" height="22" rx="10" fill="var(--plum)" stroke="var(--ink)" strokeWidth="4" />
        <rect x="0" y="128" width="168" height="16" rx="8" fill="var(--ink)" />
      </g>

      {/* Order slip with animated stamp */}
      <g transform="translate(338 56)">
        <path d="M0 0h210v224l-21-14-21 14-21-14-21 14-21-14-21 14-21-14-21 14-21-14-21 14z" fill="var(--paper)" stroke="var(--ink)" strokeWidth="4" />
        <rect x="26" y="28" width="106" height="14" rx="7" fill="var(--plum)" />
        <rect x="26" y="58" width="158" height="10" rx="5" fill="var(--plum)" opacity="0.28" />
        <rect x="26" y="80" width="132" height="10" rx="5" fill="var(--plum)" opacity="0.28" />
        <rect x="26" y="102" width="144" height="10" rx="5" fill="var(--plum)" opacity="0.28" />

        <g transform="translate(105 154)">
          <g className="ot-anim-stamp">
            <rect x="-86" y="-28" width="172" height="56" rx="10" fill="var(--mint)" fillOpacity="0.22" stroke="var(--chilli)" strokeWidth="5" />
            <text x="0" y="8" textAnchor="middle" fill="var(--chilli)" fontFamily="Bricolage Grotesque, sans-serif" fontSize="26" fontWeight="800" letterSpacing="2">
              ACCEPTED
            </text>
          </g>
        </g>
      </g>
    </svg>
  );
}

function CookingVessel({ kind }) {
  if (kind === 'tawa') {
    return (
      <g transform="translate(190 198)">
        <line x1="258" y1="22" x2="364" y2="-6" stroke="var(--ink)" strokeWidth="14" strokeLinecap="round" />
        <line x1="258" y1="22" x2="364" y2="-6" stroke="var(--chilli)" strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="130" cy="24" rx="134" ry="20" fill="var(--ink)" stroke="var(--cream)" strokeWidth="2.5" />
        <ellipse cx="130" cy="18" rx="92" ry="12" fill="var(--mango)" stroke="var(--saffron)" strokeWidth="3" />
        <circle cx="96" cy="15" r="5" fill="var(--paper)" className="ot-anim-sizzle" />
        <circle cx="158" cy="19" r="4" fill="var(--paper)" className="ot-anim-sizzle" />
      </g>
    );
  }
  if (kind === 'handi') {
    return (
      <g transform="translate(216 144)">
        <path d="M12 66 C12 22, 196 22, 196 66 L184 98 C172 118, 36 118, 24 98 Z" fill="var(--saffron)" stroke="var(--ink)" strokeWidth="4" />
        <ellipse cx="104" cy="40" rx="86" ry="14" fill="var(--chilli)" stroke="var(--ink)" strokeWidth="4" />
        <g className="ot-anim-lid">
          <path d="M26 36 C46 2, 162 2, 182 36 Z" fill="var(--mango)" stroke="var(--ink)" strokeWidth="4" />
          <circle cx="104" cy="8" r="10" fill="var(--chilli)" stroke="var(--ink)" strokeWidth="3" />
        </g>
      </g>
    );
  }
  if (kind === 'steamer') {
    return (
      <g transform="translate(226 122)">
        <rect x="0" y="74" width="188" height="44" rx="8" fill="var(--mango)" stroke="var(--ink)" strokeWidth="4" />
        <rect x="0" y="34" width="188" height="42" rx="8" fill="var(--cream)" stroke="var(--ink)" strokeWidth="4" />
        <g className="ot-anim-lid">
          <path d="M8 34 C38 0, 150 0, 180 34 Z" fill="var(--saffron)" stroke="var(--ink)" strokeWidth="4" />
          <rect x="78" y="4" width="32" height="12" rx="6" fill="var(--ink)" />
        </g>
        <line x1="20" y1="54" x2="168" y2="54" stroke="var(--ink)" strokeWidth="2.5" strokeDasharray="8 8" opacity="0.4" />
        <line x1="20" y1="96" x2="168" y2="96" stroke="var(--ink)" strokeWidth="2.5" strokeDasharray="8 8" opacity="0.4" />
      </g>
    );
  }
  if (kind === 'kadai') {
    return (
      <g transform="translate(200 156)">
        <path d="M12 24 C-16 24, -16 56, 18 56" fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />
        <path d="M228 24 C256 24, 256 56, 222 56" fill="none" stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />
        <path d="M18 22 H222 C214 98, 26 98, 18 22 Z" fill="var(--plum)" stroke="var(--cream)" strokeWidth="3.5" />
        <ellipse cx="120" cy="24" rx="98" ry="16" fill="var(--chilli)" stroke="var(--ink)" strokeWidth="3.5" />
        <circle cx="88" cy="22" r="8" fill="var(--mango)" className="ot-anim-sizzle" />
        <circle cx="148" cy="26" r="6" fill="var(--paper)" className="ot-anim-sizzle" />
        <rect x="116" y="12" width="18" height="18" rx="4" fill="var(--paper)" opacity="0.9" />
      </g>
    );
  }
  return (
    <g transform="translate(196 156)">
      <g className="ot-anim-wok">
        <line x1="234" y1="22" x2="338" y2="-18" stroke="var(--saffron)" strokeWidth="10" strokeLinecap="round" />
        <path d="M12 18 H236 C214 96, 34 96, 12 18 Z" fill="var(--ink)" stroke="var(--cream)" strokeWidth="3.5" />
        <ellipse cx="124" cy="20" rx="108" ry="14" fill="var(--saffron)" stroke="var(--ink)" strokeWidth="3" />
        <circle cx="90" cy="14" r="6" fill="var(--mint)" className="ot-anim-sizzle" />
        <circle cx="146" cy="12" r="6" fill="var(--chilli)" className="ot-anim-sizzle" />
        <circle cx="122" cy="8" r="5" fill="var(--mango)" className="ot-anim-sizzle" />
      </g>
    </g>
  );
}

function PreparingScene({ dishText }) {
  const vessel = resolveCookingVessel(dishText);
  return (
    <svg className="ot-scene-svg" viewBox="0 0 640 360" role="img" aria-label={`Chef cooking with a ${vessel.label.toLowerCase()} over rising flames and steam`}>
      <rect width="640" height="360" fill="var(--plum)" />
      <circle cx="320" cy="236" r="170" fill="var(--saffron)" opacity="0.18" />

      {/* Rising steam ribbons */}
      <g fill="none" stroke="var(--cream)" strokeWidth="7" strokeLinecap="round" opacity="0.82">
        <path className="ot-anim-steam" d="M256 138 C242 114, 272 96, 258 72" />
        <path className="ot-anim-steam d2" d="M320 128 C306 102, 336 84, 322 58" />
        <path className="ot-anim-steam d3" d="M384 138 C370 114, 400 96, 386 72" />
      </g>

      <CookingVessel kind={vessel.kind} />

      {/* Stove body & live flame */}
      <rect x="176" y="274" width="288" height="22" rx="8" fill="var(--ink)" />
      <rect x="120" y="294" width="400" height="66" fill="#1D0B33" />
      <g className="ot-anim-flame">
        <path d="M256 276 Q272 238 288 276 Q304 226 320 276 Q336 230 352 276 Q368 240 384 276 Z" fill="var(--chilli)" />
        <path d="M276 276 Q294 246 308 276 Q320 240 336 276 Q350 248 364 276 Z" fill="var(--mango)" />
      </g>
    </svg>
  );
}

function CitySilhouette({ cityName }) {
  if (cityName === 'Mumbai') {
    return (
      <g fill="#411C6E">
        <rect x="40" y="130" width="92" height="120" />
        <path d="M40 130 L86 92 L132 130 Z" />
        <path d="M56 250 Q86 190 116 250 Z" fill="var(--plum)" />
        <rect x="210" y="106" width="54" height="144" />
        <rect x="280" y="152" width="66" height="98" />
        <path d="M390 250 Q480 120 570 250" fill="none" stroke="#411C6E" strokeWidth="10" />
      </g>
    );
  }
  if (cityName === 'Delhi') {
    return (
      <g fill="#411C6E">
        <rect x="90" y="128" width="120" height="122" />
        <path d="M124 250 Q150 176 176 250 Z" fill="var(--plum)" />
        <rect x="108" y="112" width="84" height="18" />
        <polygon points="390,250 404,76 420,76 434,250" />
        <rect x="300" y="162" width="60" height="88" />
      </g>
    );
  }
  if (cityName === 'Hyderabad') {
    return (
      <g fill="#411C6E">
        <rect x="130" y="140" width="120" height="110" />
        <rect x="118" y="88" width="22" height="162" />
        <rect x="240" y="88" width="22" height="162" />
        <circle cx="129" cy="84" r="14" />
        <circle cx="251" cy="84" r="14" />
        <path d="M164 250 Q190 182 216 250 Z" fill="var(--plum)" />
        <rect x="420" y="160" width="90" height="90" />
      </g>
    );
  }
  if (cityName === 'Chennai') {
    return (
      <g fill="#411C6E">
        <polygon points="100,250 126,96 184,96 210,250" />
        <rect x="118" y="138" width="74" height="10" fill="var(--plum)" />
        <rect x="112" y="176" width="86" height="10" fill="var(--plum)" />
        <rect x="340" y="150" width="140" height="100" />
        <rect x="520" y="122" width="28" height="128" />
      </g>
    );
  }
  if (cityName === 'Pune') {
    return (
      <g fill="#411C6E">
        <rect x="80" y="148" width="170" height="102" />
        <path d="M132 250 Q165 186 198 250 Z" fill="var(--plum)" />
        <polygon points="360,250 430,136 510,250" />
        <polygon points="460,250 538,154 610,250" />
      </g>
    );
  }
  /* Default: Bengaluru (Vidhana Soudha-inspired dome) */
  return (
    <g fill="#411C6E">
      <rect x="70" y="166" width="190" height="84" />
      <path d="M126 166 C126 112, 204 112, 204 166 Z" />
      <rect x="160" y="92" width="10" height="24" />
      <rect x="330" y="138" width="44" height="112" />
      <rect x="394" y="114" width="54" height="136" />
      <rect x="468" y="154" width="72" height="96" />
    </g>
  );
}

function OutForDeliveryScene({ cityName }) {
  return (
    <svg className="ot-scene-svg" viewBox="0 0 640 360" role="img" aria-label={`Illustrative scooter delivery cruising through ${cityName}`}>
      <rect width="640" height="360" fill="var(--plum)" />
      <circle cx="520" cy="76" r="40" fill="var(--mango)" />

      {/* Parallax skyline */}
      <g className="ot-anim-scroll-slow">
        <CitySilhouette cityName={cityName} />
        <g transform="translate(640 0)">
          <CitySilhouette cityName={cityName} />
        </g>
      </g>

      {/* Road */}
      <rect x="0" y="250" width="640" height="110" fill="#1D0B33" />
      <g className="ot-anim-scroll-mid" stroke="var(--mango)" strokeWidth="6" strokeDasharray="36 32" strokeLinecap="round">
        <line x1="0" y1="306" x2="1280" y2="306" />
      </g>

      {/* Speed lines */}
      <line className="ot-anim-speed" x1="170" y1="196" x2="218" y2="196" stroke="var(--cream)" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      <line className="ot-anim-speed d2" x1="140" y1="224" x2="196" y2="224" stroke="var(--mint)" strokeWidth="4" strokeLinecap="round" opacity="0.7" />

      {/* Exhaust puffs behind tailpipe */}
      <g transform="translate(216 250)">
        <g className="ot-anim-exhaust" fill="var(--cream)" opacity="0.55">
          <circle cx="-12" cy="0" r="7" />
          <circle cx="-26" cy="-4" r="5" />
        </g>
        <g className="ot-anim-exhaust d2" fill="var(--cream)" opacity="0.4">
          <circle cx="-18" cy="4" r="6" />
        </g>
      </g>

      {/* Scooter rider with hot box */}
      <g transform="translate(216 146)">
        <g className="ot-anim-scooter">
          {/* Hot box */}
          <rect x="18" y="34" width="58" height="48" rx="10" fill="var(--chilli)" stroke="var(--ink)" strokeWidth="4" />
          <rect x="26" y="48" width="42" height="12" rx="4" fill="var(--mango)" />
          {/* Rider */}
          <circle cx="104" cy="18" r="18" fill="var(--saffron)" stroke="var(--ink)" strokeWidth="4" />
          <path d="M98 14 Q112 10 122 18" fill="none" stroke="var(--cream)" strokeWidth="4" strokeLinecap="round" />
          <path d="M94 36 L124 44 L132 82 L88 82 Z" fill="var(--violet)" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />
          {/* Chassis */}
          <path d="M36 98 L152 98 L168 58 L142 52 L134 86 L42 86 Z" fill="var(--cream)" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />
          {/* Wheels */}
          <g transform="translate(46 112)">
            <g className="ot-anim-wheel">
              <circle cx="0" cy="0" r="22" fill="var(--ink)" stroke="var(--cream)" strokeWidth="4" />
              <line x1="-14" y1="0" x2="14" y2="0" stroke="var(--mango)" strokeWidth="3" />
              <line x1="0" y1="-14" x2="0" y2="14" stroke="var(--mango)" strokeWidth="3" />
            </g>
          </g>
          <g transform="translate(154 112)">
            <g className="ot-anim-wheel">
              <circle cx="0" cy="0" r="22" fill="var(--ink)" stroke="var(--cream)" strokeWidth="4" />
              <line x1="-14" y1="0" x2="14" y2="0" stroke="var(--mango)" strokeWidth="3" />
              <line x1="0" y1="-14" x2="0" y2="14" stroke="var(--mango)" strokeWidth="3" />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}

function DeliveredScene() {
  return (
    <svg className="ot-scene-svg" viewBox="0 0 640 360" role="img" aria-label="Door opens, tiffin box lifts, and steam forms a smiling genie">
      <rect width="640" height="360" fill="var(--cream)" />
      <rect x="0" y="290" width="640" height="70" fill="var(--plum)" />
      <circle cx="320" cy="144" r="140" fill="var(--mango)" opacity="0.28" />

      {/* Open doorway */}
      <g transform="translate(216 64)">
        <rect x="0" y="0" width="208" height="226" rx="16" fill="var(--plum)" stroke="var(--ink)" strokeWidth="5" />
        <rect x="14" y="14" width="180" height="212" rx="8" fill="var(--mango)" opacity="0.35" />
        {/* Swinging door */}
        <g className="ot-anim-door">
          <rect x="14" y="14" width="180" height="212" rx="6" fill="var(--chilli)" stroke="var(--ink)" strokeWidth="4" />
          <circle cx="164" cy="120" r="9" fill="var(--mango)" stroke="var(--ink)" strokeWidth="3" />
        </g>
      </g>

      {/* Welcome mat in front of door */}
      <rect x="240" y="286" width="160" height="14" rx="6" fill="var(--saffron)" stroke="var(--ink)" strokeWidth="3.5" />

      {/* Smiling steam genie rising out of the tiffin box */}
      <g transform="translate(320 132)">
        <g className="ot-anim-genie">
          <path d="M0 78 C-14 54, -46 38, -46 8 C-46 -28, -22 -48, 0 -48 C22 -48, 46 -28, 46 8 C46 38, 14 54, 0 78 Z" fill="var(--violet)" stroke="var(--ink)" strokeWidth="4" />
          <circle cx="-14" cy="-10" r="5" fill="var(--paper)" />
          <circle cx="14" cy="-10" r="5" fill="var(--paper)" />
          <path d="M-14 10 Q0 24 14 10" fill="none" stroke="var(--mango)" strokeWidth="5" strokeLinecap="round" />
          <circle cx="0" cy="-56" r="10" fill="var(--mint)" stroke="var(--ink)" strokeWidth="3" />
        </g>
      </g>

      {/* Tiffin box centered on welcome mat with lifting lid */}
      <g transform="translate(268 206)">
        <rect x="0" y="28" width="104" height="58" rx="10" fill="var(--saffron)" stroke="var(--ink)" strokeWidth="4" />
        <g className="ot-anim-box-lift">
          <rect x="-6" y="14" width="116" height="18" rx="6" fill="var(--mango)" stroke="var(--ink)" strokeWidth="4" />
          <path d="M36 14 C36 -2, 68 -2, 68 14" fill="none" stroke="var(--ink)" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

function CancelledScene() {
  return (
    <svg className="ot-scene-svg" viewBox="0 0 640 360" role="img" aria-label="Calm stove flame fading out with a gentle shrug">
      <rect width="640" height="360" fill="var(--cream)" />
      <rect x="0" y="276" width="640" height="84" fill="var(--plum)" />

      {/* Calm puff of smoke */}
      <g className="ot-anim-puff" fill="var(--plum)" opacity="0.28">
        <circle cx="320" cy="186" r="22" />
        <circle cx="300" cy="176" r="16" />
        <circle cx="342" cy="174" r="18" />
      </g>

      {/* Resting stove burner */}
      <rect x="200" y="248" width="240" height="28" rx="10" fill="var(--ink)" />
      <g className="ot-anim-flame-out">
        <path d="M276 248 Q296 208 320 248 Q344 208 364 248 Z" fill="var(--saffron)" />
      </g>

      {/* Gentle shrugging genie */}
      <g transform="translate(320 132)">
        <g className="ot-anim-shrug">
          <path d="M-76 22 Q-52 0 -34 24" fill="none" stroke="var(--plum)" strokeWidth="10" strokeLinecap="round" />
          <path d="M76 22 Q52 0 34 24" fill="none" stroke="var(--plum)" strokeWidth="10" strokeLinecap="round" />
          <circle cx="0" cy="-10" r="36" fill="var(--violet)" stroke="var(--ink)" strokeWidth="4" />
          <line x1="-14" y1="-16" x2="-8" y2="-16" stroke="var(--paper)" strokeWidth="4" strokeLinecap="round" />
          <line x1="8" y1="-16" x2="14" y2="-16" stroke="var(--paper)" strokeWidth="4" strokeLinecap="round" />
          <line x1="-10" y1="2" x2="10" y2="2" stroke="var(--mango)" strokeWidth="4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

function SceneSwitch({ status, dishText, cityName }) {
  if (status === 'ACCEPTED') return <AcceptedScene />;
  if (status === 'PREPARING') return <PreparingScene dishText={dishText} />;
  if (status === 'OUT_FOR_DELIVERY') return <OutForDeliveryScene cityName={cityName} />;
  if (status === 'DELIVERED') return <DeliveredScene />;
  if (status === 'CANCELLED') return <CancelledScene />;
  return <PlacedScene />;
}

export function OrderTrackerCard({ order, compact = false, city = '', items = [], onReorder, onMinimize }) {
  const status = order?.status || '';
  const orderId = order?.order_id ? String(order.order_id) : '';
  const [soundOn, setSoundOn] = useState(false);
  const [tabHidden, setTabHidden] = useState(typeof document !== 'undefined' ? document.hidden : false);
  const [rating, setRating] = useState(() => readLocalRating(orderId));

  const dishText = useMemo(() => collectDishNames(items, order), [items, order]);
  const cityName = useMemo(() => normalizeCity(city, order), [city, order]);
  const vesselLabel = useMemo(() => resolveCookingVessel(dishText).label, [dishText]);

  useEffect(() => {
    setRating(readLocalRating(orderId));
  }, [orderId]);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    if (!soundOn || !status) return;
    playChime(status);
  }, [soundOn, status]);

  if (!status) return null;

  const stageIndex = STAGES.findIndex(stage => stage.id === status);
  const progress = status === 'CANCELLED' ? 0 : stageIndex >= 0 ? (stageIndex / (STAGES.length - 1)) * 100 : 0;

  const handleRate = (value) => {
    setRating(value);
    saveLocalRating(orderId, value);
  };

  return (
    <section
      className={`ot-showpiece ${compact ? 'is-compact' : ''} ${tabHidden ? 'is-paused' : ''}`}
      role="status"
      aria-live="polite"
      data-status={status}
    >
      <div className="ot-head">
        <div className="ot-head-left">
          <span className={`ot-status-pill is-${status.toLowerCase()}`}>
            <span className="ot-status-dot" aria-hidden="true" />
            {status.replaceAll('_', ' ')}
          </span>
          <span className="ot-status-text">Status: <strong>{status}</strong></span>
        </div>

        <div className="ot-head-actions">
          <button
            type="button"
            className={`ot-icon-btn ${soundOn ? 'is-on' : ''}`}
            aria-pressed={soundOn}
            aria-label={soundOn ? 'Mute stage chime' : 'Enable stage chime'}
            onClick={() => setSoundOn(prev => !prev)}
          >
            <span aria-hidden="true">{soundOn ? '🔔' : '🔕'}</span>
            {!compact && <span>{soundOn ? 'Chime on' : 'Chime off'}</span>}
          </button>
          {typeof onMinimize === 'function' && (
            <button type="button" className="ot-icon-btn" onClick={onMinimize} aria-label="Minimize order tracker">
              Minimize
            </button>
          )}
        </div>
      </div>

      <div className="ot-stage">
        {status === 'DELIVERED' && (
          <div className="ot-confetti" aria-hidden="true">
            {CONFETTI_PIECES.map((piece, idx) => (
              <span
                key={idx}
                className="ot-confetti-piece"
                style={{
                  left: piece.left,
                  background: piece.color,
                  '--delay': piece.delay,
                  '--dur': piece.dur,
                }}
              />
            ))}
          </div>
        )}

        <SceneSwitch status={status} dishText={dishText} cityName={cityName} />

        {status === 'OUT_FOR_DELIVERY' && (
          <span className="ot-illustrative-chip">Illustrative</span>
        )}
        {status === 'PREPARING' && (
          <span className="ot-stage-caption">{vesselLabel}</span>
        )}
        {status === 'OUT_FOR_DELIVERY' && (
          <span className="ot-stage-caption">{cityName} skyline</span>
        )}
      </div>

      <div className="ot-copy-block">
        <p className="ot-headline">{HEADLINES[status] || status}</p>
        {!compact && <p className="ot-subline">{SUBLINES[status] || ''}</p>}
      </div>

      {status !== 'CANCELLED' && (
        <div className="ot-tiffin-path" aria-label="Five-stop tiffin progress">
          <div className="ot-tiffin-rail" aria-hidden="true">
            <span className="ot-tiffin-fill" style={{ width: `${progress}%` }} />
          </div>
          <ol className="ot-tiffin-stops">
            {STAGES.map((stage, i) => {
              const done = stageIndex > i || status === 'DELIVERED';
              const active = stageIndex === i && status !== 'DELIVERED';
              return (
                <li
                  key={stage.id}
                  className={`ot-tiffin-stop ${done ? 'is-done' : ''} ${active ? 'is-active' : ''}`}
                  aria-current={active ? 'step' : undefined}
                >
                  <span className="ot-tiffin-tier" aria-hidden="true">{done ? '✓' : stage.tier}</span>
                  <span className="ot-tiffin-label">{stage.label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {status === 'DELIVERED' && (
        <div className="ot-feedback">
          <div className="ot-feedback-row">
            <span className="ot-feedback-title">How was it?</span>
            <span className="ot-feedback-note">Saved on this device only</span>
          </div>
          <div className="ot-stars" role="group" aria-label="Rate your order from 1 to 5 stars">
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                type="button"
                className={`ot-star-btn ${rating >= star ? 'is-lit' : ''}`}
                aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                aria-pressed={rating === star}
                onClick={() => handleRate(star)}
              >
                ★
              </button>
            ))}
          </div>
          {typeof onReorder === 'function' && (
            <button type="button" className="ot-reorder-btn" onClick={() => onReorder(order)}>
              Order again
            </button>
          )}
        </div>
      )}

      {!compact && orderId && (
        <details className="ot-details">
          <summary>Order details</summary>
          <div className="ot-details-body">
            <span>Current state: {status}</span>
            <span>Order ID: {orderId}</span>
            {order?.total_inr != null && <span>Total: ₹{order.total_inr}</span>}
          </div>
        </details>
      )}
    </section>
  );
}
