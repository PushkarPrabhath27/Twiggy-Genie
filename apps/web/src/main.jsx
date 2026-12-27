import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './tokens.css';
import './style.css';
import { OrderTrackerCard } from './components/OrderTrackerCard.jsx';
import { TimeSuggestions } from './components/TimeSuggestions.jsx';
import { ApiMcpDocs } from './components/ApiMcpDocs.jsx';
import { AuthProfileModal } from './components/AuthProfileModal.jsx';

const API = import.meta.env.VITE_API_URL || '';
const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const SORT_OPTIONS = [
  { value: 'popularity', label: 'Sort: Popularity' },
  { value: 'rating', label: 'Sort: Rating' },
  { value: 'eta', label: 'Sort: ETA' },
  { value: 'cost_asc', label: 'Sort: Cost low → high' },
  { value: 'cost_desc', label: 'Sort: Cost high → low' },
];
const CUISINES = ['Biryani', 'Dosa', 'South Indian', 'North Indian', 'Chinese', 'Desserts', 'Spicy'];
const DIET_OPTIONS = [
  { id: 'veg', label: 'Vegetarian' },
  { id: 'nonveg', label: 'Non-veg' },
  { id: 'jain', label: 'Jain' },
  { id: 'eggetarian', label: 'Eggetarian' },
  { id: 'vegan', label: 'Vegan' },
];
const ALLERGY_OPTIONS = ['peanut', 'dairy', 'gluten', 'shellfish', 'soy'];
const PHOTO_POOL = [
  '/images/biryani.jpg',
  '/images/butter_chicken.jpg',
  '/images/chinese.jpg',
  '/images/chole_bhature.jpg',
  '/images/chowmein.jpg',
  '/images/dal_makhani.jpg',
  '/images/dessert.jpg',
  '/images/dosa.jpg',
  '/images/idli.jpg',
  '/images/medu_vada.jpg',
  '/images/north.jpg',
  '/images/paneer.jpg',
  '/images/paratha.jpg',
  '/images/pav_bhaji.jpg',
  '/images/rasmalai.jpg',
  '/images/samosa.jpg',
  '/images/thali.jpg',
  '/images/tikka_masala.jpg',
];

function getPreferredImages(name = '', cuisine = '') {
  const s = `${name} ${cuisine}`.toLowerCase();
  if (s.includes('biryani') || s.includes('pulao') || s.includes('hyderabadi')) return ['/images/biryani.jpg', '/images/tikka_masala.jpg', '/images/butter_chicken.jpg', '/images/thali.jpg'];
  if (s.includes('dosa')) return ['/images/dosa.jpg', '/images/idli.jpg', '/images/medu_vada.jpg'];
  if (s.includes('idli')) return ['/images/idli.jpg', '/images/medu_vada.jpg', '/images/dosa.jpg'];
  if (s.includes('vada') || s.includes('south') || s.includes('uttapam')) return ['/images/medu_vada.jpg', '/images/dosa.jpg', '/images/idli.jpg'];
  if (s.includes('noodle') || s.includes('chow')) return ['/images/chowmein.jpg', '/images/chinese.jpg'];
  if (s.includes('manchurian') || s.includes('chinese') || s.includes('fried rice') || s.includes('momos')) return ['/images/chinese.jpg', '/images/chowmein.jpg'];
  if (s.includes('rasmalai') || s.includes('sweet') || s.includes('kheer')) return ['/images/rasmalai.jpg', '/images/dessert.jpg'];
  if (s.includes('gulab') || s.includes('brownie') || s.includes('dessert') || s.includes('halwa') || s.includes('jamun')) return ['/images/dessert.jpg', '/images/rasmalai.jpg'];
  if (s.includes('chole') || s.includes('bhature')) return ['/images/chole_bhature.jpg', '/images/paratha.jpg', '/images/samosa.jpg'];
  if (s.includes('paratha')) return ['/images/paratha.jpg', '/images/dal_makhani.jpg', '/images/north.jpg'];
  if (s.includes('dal') || s.includes('rajma')) return ['/images/dal_makhani.jpg', '/images/north.jpg', '/images/thali.jpg'];
  if (s.includes('pav') || s.includes('bhaji') || s.includes('chaat')) return ['/images/pav_bhaji.jpg', '/images/samosa.jpg', '/images/chole_bhature.jpg'];
  if (s.includes('samosa') || s.includes('snack')) return ['/images/samosa.jpg', '/images/pav_bhaji.jpg'];
  if (s.includes('thali')) return ['/images/thali.jpg', '/images/north.jpg', '/images/dal_makhani.jpg'];
  if (s.includes('butter chicken') || s.includes('chicken')) return ['/images/butter_chicken.jpg', '/images/tikka_masala.jpg'];
  if (s.includes('tikka') || s.includes('tandoori')) return ['/images/tikka_masala.jpg', '/images/butter_chicken.jpg', '/images/paneer.jpg'];
  if (s.includes('paneer')) return ['/images/paneer.jpg', '/images/north.jpg', '/images/dal_makhani.jpg'];
  if (s.includes('north')) return ['/images/north.jpg', '/images/thali.jpg', '/images/dal_makhani.jpg', '/images/paratha.jpg'];
  return PHOTO_POOL;
}

function getFoodImage(name = '', cuisine = '') {
  return getPreferredImages(name, cuisine)[0] || PHOTO_POOL[0];
}

function assignUniqueRestaurantImages(restaurants) {
  const used = new Set();
  const map = new Map();
  const pickOrder = (r) => {
    const idNum = Number(String(r.id || '').replace(/\D/g, '')) || 0;
    const rotated = PHOTO_POOL.slice(idNum % PHOTO_POOL.length).concat(PHOTO_POOL.slice(0, idNum % PHOTO_POOL.length));
    return [...new Set([...getPreferredImages(r.dishes?.[0]?.name, r.cuisine), ...rotated])];
  };
  restaurants.forEach((r, idx) => {
    const candidates = pickOrder(r);
    const unique = candidates.find(img => !used.has(img));
    const chosen = unique || PHOTO_POOL[idx % PHOTO_POOL.length];
    used.add(chosen);
    map.set(r.id, chosen);
  });
  return map;
}

async function readChatStream(response, onEvent) {
  if (!response.body) throw new Error('Streaming is unavailable in this browser.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
    const frames = buffer.split(/\r?\n\r?\n/);
    buffer = frames.pop() ?? '';
    for (const frame of frames) {
      const event = /^event: (.+)$/m.exec(frame)?.[1];
      const data = /^data: (.+)$/m.exec(frame)?.[1];
      if (event && data) onEvent(event, JSON.parse(data));
    }
    if (done) break;
  }
}

function formatGenieReply(reply) {
  return String(reply ?? 'Checked.').replace('choose a dish ID to add it', 'tap ADD on a dish to add it');
}

function sameCartLines(left, right) {
  const lines = cart => (cart?.lines ?? []).map(line => `${line.dish_id}:${line.quantity}`).sort();
  return JSON.stringify(lines(left)) === JSON.stringify(lines(right));
}

function GroupPanel({ api, onCartChanged, pendingInvite = '', onInviteConsumed, availableDishes = [], onGroupChange, refreshKey = 0 }) {
  const [group, setGroup] = useState(null);
  const [invite, setInvite] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [joinCode, setJoinCode] = useState(pendingInvite);
  const [dishId, setDishId] = useState('');
  const [dishSearch, setDishSearch] = useState('');
  const [manualIdOpen, setManualIdOpen] = useState(false);
  const [searchedDishes, setSearchedDishes] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const autoJoinedRef = useRef('');
  async function run(action) {
    setBusy(true); setError(''); setNotice('');
    try { await action(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function load(id) {
    const next = await api(`/api/groups/${id}`);
    setGroup(next);
    onGroupChange?.(next);
  }
  useEffect(() => { if (refreshKey && group?.group_id) load(group.group_id).catch(() => {}); }, [refreshKey]);
  useEffect(() => {
    if (!dishSearch.trim()) { setSearchedDishes([]); return; }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const result = await api(`/api/restaurants?query=${encodeURIComponent(dishSearch.trim())}`);
        if (!cancelled) setSearchedDishes((result.restaurants ?? []).flatMap(r => (r.dishes ?? []).map(d => ({ ...d, restaurant_name: r.name, cuisine: r.cuisine }))));
      } catch { if (!cancelled) setSearchedDishes([]); }
    }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [dishSearch]);
  const dishMatches = [...searchedDishes, ...availableDishes].filter((d, index, list) => list.findIndex(item => item.dish_id === d.dish_id) === index && `${d.name} ${d.restaurant_name}`.toLowerCase().includes(dishSearch.toLowerCase())).slice(0, 8);
  useEffect(() => {
    if (!pendingInvite || group || autoJoinedRef.current === pendingInvite) return;
    autoJoinedRef.current = pendingInvite;
    setJoinCode(pendingInvite);
    run(async () => {
      const j = await api('/api/groups/join', { method: 'POST', body: JSON.stringify({ invite_code: pendingInvite }) });
      setInvite(''); setJoinCode('');
      await onCartChanged();
      await load(j.group_id);
      setNotice('Joined group from shared link. Suggest dishes below.');
      onInviteConsumed?.();
    });
  }, [pendingInvite]);
  const shareUrl = invite ? `${window.location.origin}/?group=${encodeURIComponent(invite)}` : '';
  async function copyShareLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setShowInvite(true);
    }
  }
  return (
    <details className="group-panel" open={Boolean(pendingInvite)}>
      <summary>
        <div>Order together<span>Invite friends with a shared link</span></div>
        <span aria-hidden="true">⌄</span>
      </summary>
      <div className="group-body">
        {!group ? (
          <div className="group-entry">
            <p className="muted-note m-0">Each person joins with their own demo profile. Only the host can add suggestions to their cart and approve checkout.</p>
            <button type="button" disabled={busy} onClick={() => run(async () => { const c = await api('/api/groups', { method: 'POST', body: JSON.stringify({}) }); setInvite(c.invite_code); setShowInvite(false); await onCartChanged(); await load(c.group_id); })}>Start a group</button>
            <form onSubmit={e => { e.preventDefault(); run(async () => { const j = await api('/api/groups/join', { method: 'POST', body: JSON.stringify({ invite_code: joinCode.trim() }) }); setInvite(''); setJoinCode(''); await onCartChanged(); await load(j.group_id); }); }}>
              <label htmlFor="group-invite-input">Have an invite code?</label>
              <div>
                <input id="group-invite-input" value={joinCode} onChange={e => setJoinCode(e.target.value)} autoComplete="off" placeholder="Paste a private invite code" />
                <button disabled={busy || !joinCode.trim()}>Join</button>
              </div>
            </form>
          </div>
        ) : (
          <div className="group-entry">
            <div><strong>{group.role === 'host' ? 'Your group' : 'Joined group'}</strong> · <span className="txt-sec">{group.member_count} member{group.member_count === 1 ? '' : 's'} · {group.status}</span></div>
            {group.role === 'host' && invite && group.status === 'open' && (
              <div>
                <div className="action-row">
                  <button type="button" onClick={() => setShareModalOpen(true)}>Share group link</button>
                  <button type="button" onClick={copyShareLink}>{copiedLink ? 'Link copied ✓' : 'Copy link'}</button>
                  <button type="button" onClick={() => setShowInvite(v => !v)} aria-expanded={showInvite}>{showInvite ? 'Hide invite code' : 'Show invite code'}</button>
                </div>
                {shareModalOpen && (
                  <>
                    <button type="button" className="sheet-backdrop" aria-label="Close share dialog" onClick={() => setShareModalOpen(false)} />
                    <div className="modal-dialog modal-sm" role="dialog" aria-modal="true" aria-label="Share group order link">
                      <div className="tg-sheet-head">
                        <div><h3>Share group link</h3><small>Friends join with their own safety profile</small></div>
                        <button type="button" className="icon-close" aria-label="Close share dialog" onClick={() => setShareModalOpen(false)}>×</button>
                      </div>
                      <div className="modal-body step-stack">
                        <label className="label-block">Shareable link
                          <input className="tg-input mt-4" readOnly value={shareUrl} onFocus={e => e.target.select()} />
                        </label>
                        <div className="action-row">
                          <button type="button" className="btn-primary" onClick={copyShareLink}>{copiedLink ? 'Link copied ✓' : 'Copy link'}</button>
                          {typeof navigator !== 'undefined' && navigator.share && (
                            <button type="button" className="btn-ghost" onClick={() => navigator.share({ title: 'Order together on Twiggy Genie', text: 'Join my group order and suggest dishes!', url: shareUrl }).catch(() => {})}>Share…</button>
                          )}
                        </div>
                        <p className="muted-note m-0">Only you (the host) can add friend suggestions to your cart and approve checkout.</p>
                      </div>
                    </div>
                  </>
                )}
                {showInvite && (
                  <div className="mt-8">
                    <label htmlFor="group-share-link">Shareable group link</label>
                    <input id="group-share-link" className="w-full mt-4" readOnly value={shareUrl} onFocus={e => e.target.select()} />
                    <label htmlFor="group-invite-code" className="mt-8">Private invite code</label>
                    <input id="group-invite-code" className="w-full mt-4" readOnly value={invite} onFocus={e => e.target.select()} />
                  </div>
                )}
              </div>
            )}
            {group.status === 'open' && (
              <form className="group-suggest" onSubmit={e => { e.preventDefault(); if (!dishId.trim()) { setError('Choose a dish before suggesting it.'); return; } run(async () => { await api(`/api/groups/${group.group_id}/proposals`, { method: 'POST', body: JSON.stringify({ dish_id: dishId.trim().toUpperCase(), quantity: Number(quantity) }) }); await onCartChanged(); setDishId(''); setDishSearch(''); setQuantity(1); setNotice('Suggestion sent. The host must accept it before it reaches their cart.'); await load(group.group_id); }); }}>
                <p className="muted-note m-0">Search and choose a dish to suggest.</p>
                <input className="group-dish-picker tg-input" aria-label="Search dishes to suggest" value={dishSearch} onChange={e => { setDishSearch(e.target.value); setDishId(''); }} placeholder="Search dishes" />
                {dishSearch && dishMatches.length > 0 && <div className="group-dish-options" role="listbox" aria-label="Matching dishes">
                  {dishMatches.map(d => <button className="group-dish-option" type="button" role="option" aria-selected={dishId === d.dish_id} key={d.dish_id} onClick={() => { setDishId(d.dish_id); setDishSearch(d.name); }}><img src={getFoodImage(d.name, d.cuisine)} alt="" /><span>{d.name}<small>{d.restaurant_name} · ₹{d.price_inr}</small></span></button>)}
                </div>}
                {dishId && !manualIdOpen && <p className="group-selected-dish">Selected: {dishSearch}</p>}
                <details className="group-manual-id" onToggle={e => setManualIdOpen(e.currentTarget.open)}>
                  <summary>Enter catalogue ID instead</summary>
                  <label htmlFor="group-dish">Suggest a dish by its catalogue ID</label>
                  <input id="group-dish" className="w-dish" value={dishId} onChange={e => setDishId(e.target.value)} placeholder="D0001" pattern="[dD][0-9]{4}" required={manualIdOpen} />
                </details>
                <div>
                  <label htmlFor="group-quantity">Qty</label>
                  <input id="group-quantity" className="w-qty" type="number" min="1" max="10" value={quantity} onChange={e => setQuantity(e.target.value)} required />
                  <button disabled={busy || !dishId.trim()}>Suggest</button>
                </div>
              </form>
            )}
            <div className="group-proposals">
              <b>Suggestions</b>
              {group.proposals?.length ? (
                <ul>{group.proposals.map(p => (
                  <li key={p.id}>
                    <span><strong>{p.name}</strong><br /><small>Qty {p.quantity}{p.subtotal_inr != null ? ` · ₹${p.subtotal_inr}` : ''} · {p.status}{p.proposed_by_me ? ' · Your suggestion' : ''}</small></span>
                    {group.role === 'host' && group.status === 'open' && p.status === 'pending' && (
                      <button disabled={busy} onClick={() => run(async () => { await api(`/api/groups/${group.group_id}/proposals/${p.id}/accept`, { method: 'POST', body: JSON.stringify({}) }); await onCartChanged(); await load(group.group_id); setNotice('Suggestion added to your cart. Review it before checkout.'); })}>Add to my cart</button>
                    )}
                  </li>
                ))}</ul>
              ) : <p className="muted-note">No suggestions yet.</p>}
            </div>
            <div className="action-row">
              <button disabled={busy} onClick={() => run(() => load(group.group_id))}>Refresh suggestions</button>
              {group.role === 'host' && group.status === 'open' && <button disabled={busy} onClick={() => run(async () => { await api(`/api/groups/${group.group_id}/close`, { method: 'POST', body: JSON.stringify({}) }); setInvite(''); await onCartChanged(); await load(group.group_id); })}>Stop new suggestions</button>}
            </div>
            {group.status === 'closed' && group.role === 'host' && <p className="muted-note">Accepted dishes remain in your cart. Review them before checkout.</p>}
          </div>
        )}
        {error && <p role="alert" className="err-text">{error}</p>}
        {notice && <p role="status" className="group-notice">{notice}</p>}
      </div>
    </details>
  );
}

function App() {
  const [token, setToken] = useState('');
  const [authMode, setAuthMode] = useState('none'); // none | bearer | cookie
  const [csrfToken, setCsrfToken] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [pastOrders, setPastOrders] = useState([]);
  const [profile, setProfile] = useState(null);
  const [cart, setCart] = useState(null);
  const [preview, setPreview] = useState(null);
  const [order, setOrder] = useState(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [chatTrackedOrderId, setChatTrackedOrderId] = useState('');
  const [activeGroup, setActiveGroup] = useState(null);
  const [groupRefreshKey, setGroupRefreshKey] = useState(0);
  const [pendingGroupInvite, setPendingGroupInvite] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return (p.get('group') || p.get('invite') || '').trim();
    } catch { return ''; }
  });
  const seenOrderEventsRef = useRef(new Set());

  const [form, setForm] = useState({ city: 'Bengaluru', diet: 'veg', allergens: ['peanut'], budget: 500 });
  const [step, setStep] = useState(1);
  const [cityOpen, setCityOpen] = useState(false);
  const [cityIndex, setCityIndex] = useState(0);
  const [stepError, setStepError] = useState('');
  const [saveState, setSaveState] = useState('idle'); // idle | saving | saved
  const [showWizard, setShowWizard] = useState(true);

  const [scrolled, setScrolled] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('');
  const [sortBy, setSortBy] = useState('popularity');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef(null);
  const [filters, setFilters] = useState({ vegOnly: false, spicy: false, budget: false, openNow: true });
  const [restaurants, setRestaurants] = useState([]);
  const [loadingList, setLoadingList] = useState(false);

  const [chatOpen, setChatOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [badgeBounce, setBadgeBounce] = useState(false);
  const [toast, setToast] = useState(null);
  const [cartConflict, setCartConflict] = useState(null);
  const [replacingCart, setReplacingCart] = useState(false);
  const [newReply, setNewReply] = useState(false);
  const [quoteSeconds, setQuoteSeconds] = useState(0);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [slidePosition, setSlidePosition] = useState(0);
  const [locationOpen, setLocationOpen] = useState(false);
  const [adding, setAdding] = useState('');

  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([{ role: 'assistant', text: 'Namaste! Tell me what sounds good. I’ll check the menu against your preferences and show you why it fits.' }]);

  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('idle');
  const [voiceMessage, setVoiceMessage] = useState('');
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechMuted, setSpeechMuted] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const recognitionRef = useRef(null);
  const voiceUserStoppedRef = useRef(false);
  const voiceBaseTextRef = useRef('');
  const voiceFinalRef = useRef('');
  const voiceErrorRef = useRef(false);
  const cartCloseRef = useRef(null);
  const cartTriggerRef = useRef(null);
  const cartPanelRef = useRef(null);
  const wizardRef = useRef(null);
  const chatScrollRef = useRef(null);
  const chatAtBottomRef = useRef(true);
  const chatUserScrollRef = useRef(false);
  const latestOrderRef = useRef(null);
  const restaurantRequestRef = useRef(0);
  const conflictDialogRef = useRef(null);
  const conflictKeepRef = useRef(null);
  const conflictPreviousFocusRef = useRef(null);
  const cartActionFocusRef = useRef(null);
  const replacingCartRef = useRef(false);
  const prevCartCount = useRef(0);
  latestOrderRef.current = order;

  function showToast(msg, type = 'error') {
    setToast({ message: msg, type, id: Date.now() });
  }
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  replacingCartRef.current = replacingCart;
  useEffect(() => {
    if (!cartConflict) return;
    conflictPreviousFocusRef.current = cartActionFocusRef.current?.isConnected ? cartActionFocusRef.current : document.activeElement;
    const frame = requestAnimationFrame(() => conflictKeepRef.current?.focus());
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        if (!replacingCartRef.current) { event.preventDefault(); setCartConflict(null); }
        return;
      }
      if (event.key !== 'Tab') return;
      const elements = [...(conflictDialogRef.current?.querySelectorAll('button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])') ?? [])];
      if (!elements.length) return;
      const first = elements[0];
      const last = elements.at(-1);
      if (event.shiftKey && (document.activeElement === first || !conflictDialogRef.current?.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !conflictDialogRef.current?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      conflictPreviousFocusRef.current?.focus?.();
    };
  }, [cartConflict]);
  useEffect(() => {
    if (!preview?.expires_at) { setQuoteSeconds(0); return; }
    const tick = () => setQuoteSeconds(Math.max(0, Math.ceil((new Date(preview.expires_at).getTime() - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [preview?.expires_at]);
  function scrollChatToLatest(behavior = 'instant') {
    const node = chatScrollRef.current;
    if (!node) return;
    chatUserScrollRef.current = false;
    node.scrollTo({ top: node.scrollHeight, behavior });
    chatAtBottomRef.current = true;
    setNewReply(false);
  }
  useEffect(() => {
    if (!chatOpen) return;
    requestAnimationFrame(() => scrollChatToLatest('instant'));
  }, [chatOpen]);
  useEffect(() => {
    if (!chatOpen) return;
    const frame = requestAnimationFrame(() => {
      // Streaming can grow the pane faster than a smooth scroll reaches its
      // previous target. Snap each incoming chunk to the current bottom, and
      // reserve smooth scrolling for an explicit jump from the reader.
      if (chatAtBottomRef.current) scrollChatToLatest('instant');
      else setNewReply(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [messages, busy, chatOpen]);

  // Scroll glass header + subtle hero parallax
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        setScrolled(window.scrollY > 40);
        raf = 0;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // Keep scroll handler clean; cards render visibly immediately (no stuck opacity:0)

  // Cart badge bounce
  const cartCount = cart?.lines?.reduce((s, l) => s + (l.quantity || 1), 0) || 0;
  useEffect(() => {
    if (cartCount > prevCartCount.current) {
      setBadgeBounce(true);
      const t = setTimeout(() => setBadgeBounce(false), 320);
      prevCartCount.current = cartCount;
      return () => clearTimeout(t);
    }
    prevCartCount.current = cartCount;
  }, [cartCount]);

  // Voice & Speech support
  useEffect(() => {
    setVoiceSupported(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition));
    setSpeechSupported(Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance));
    return () => {
      voiceUserStoppedRef.current = true;
      recognitionRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  function stopSpeech() { window.speechSynthesis?.cancel(); setSpeaking(false); }
  function stopVoiceSession(message = 'Recording stopped. Review the text before sending.') {
    voiceUserStoppedRef.current = true;
    const active = recognitionRef.current;
    recognitionRef.current = null;
    try { active?.stop(); } catch { /* ignore */ }
    setVoiceStatus('review');
    setVoiceMessage(message);
  }
  function speakSummary() {
    if (!speechSupported || speechMuted) return;
    if (speaking) { stopSpeech(); return; }
    if (voiceStatus === 'listening') stopVoiceSession();
    const latest = [...messages].reverse().find(m => m.role === 'assistant' && m.text)?.text;
    if (!latest) return;
    stopSpeech();
    const u = new window.SpeechSynthesisUtterance(latest.slice(0, 350));
    u.lang = 'en-IN';
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    try { window.speechSynthesis.speak(u); setSpeaking(true); }
    catch { setSpeaking(false); }
  }
  function toggleVoice() {
    if (voiceStatus === 'listening') {
      stopVoiceSession('Voice text is ready. Review and edit it before sending.');
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    stopSpeech();
    voiceUserStoppedRef.current = true;
    const prev = recognitionRef.current;
    recognitionRef.current = null;
    try { prev?.abort(); } catch { /* ignore */ }

    const recognition = new Recognition();
    recognitionRef.current = recognition;
    voiceUserStoppedRef.current = false;
    voiceErrorRef.current = false;
    voiceBaseTextRef.current = text.trim();
    voiceFinalRef.current = '';
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    let lastSessionText = '';
    recognition.onresult = event => {
      if (recognitionRef.current !== recognition) return;
      const finals = [], interims = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        const piece = (res?.[0]?.transcript || '').trim();
        if (!piece) continue;
        if (res.isFinal === false) interims.push(piece);
        else finals.push(piece);
      }
      const f = finals.join(' ').trim();
      const s = [f, interims.join(' ').trim()].filter(Boolean).join(' ').trim();
      if (!s || s === lastSessionText) return;
      lastSessionText = s;
      if (f) voiceFinalRef.current = f;
      setText([voiceBaseTextRef.current, s].filter(Boolean).join(' ').trim());
      setVoiceMessage('Listening… keep speaking, or tap Stop recording when done.');
    };
    recognition.onerror = event => {
      if (recognitionRef.current !== recognition || event.error === 'aborted') return;
      if (event.error === 'no-speech') return;
      voiceErrorRef.current = true;
      setVoiceStatus('error');
      const c = event.error;
      if (c === 'not-allowed' || c === 'service-not-allowed') setVoiceMessage('Microphone access was denied. Allow it in your browser or type your request.');
      else if (c === 'audio-capture') setVoiceMessage('No microphone was found. Connect one or type your request.');
      else if (c === 'network') setVoiceMessage('Voice service is unavailable in this browser (network error). Try Chrome or Edge, or type your request.');
      else setVoiceMessage(`Voice input stopped (${c || 'unknown'}). Please try again or type your request.`);
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      if (!voiceUserStoppedRef.current && !voiceErrorRef.current) {
        voiceBaseTextRef.current = [voiceBaseTextRef.current, voiceFinalRef.current].filter(Boolean).join(' ').trim();
        voiceFinalRef.current = '';
        lastSessionText = '';
        try { recognition.start(); return; } catch { /* fall through */ }
      }
      recognitionRef.current = null;
      if (!voiceErrorRef.current) {
        setVoiceStatus('review');
        setVoiceMessage(voiceBaseTextRef.current || text.trim() ? 'Voice text is ready. Review and edit it before sending.' : 'No words were captured. Try again or type your request.');
      }
    };
    try {
      recognition.start();
      setVoiceStatus('listening');
      setVoiceMessage('Listening… keep speaking, or tap Stop recording when done.');
      if (!chatOpen) setChatOpen(true);
    } catch {
      recognitionRef.current = null;
      setVoiceStatus('error');
      setVoiceMessage('Voice input could not start. Please type your request.');
    }
  }

  useEffect(() => {
    if (!sortOpen) return;
    const onDown = e => { if (!sortRef.current?.contains(e.target)) setSortOpen(false); };
    const onKey = e => { if (e.key === 'Escape') setSortOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [sortOpen]);

  // Lock body scroll whenever Genie chat or Cart drawer is open (no 10px double scrollbar)
  useEffect(() => {
    const locked = chatOpen || cartOpen || showConfirm;
    document.body.style.overflow = locked ? 'hidden' : '';
    document.documentElement.style.overflow = locked ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, [chatOpen, cartOpen, showConfirm]);

  // Accessible mobile cart dialog handling
  useEffect(() => {
    if (cartOpen && voiceStatus === 'listening') stopVoiceSession();
  }, [cartOpen, voiceStatus]);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)');
    const closeAtDesktop = () => { if (!media.matches) setCartOpen(false); };
    media.addEventListener('change', closeAtDesktop);
    return () => media.removeEventListener('change', closeAtDesktop);
  }, []);
  useEffect(() => {
    if (!cartOpen) return;
    const mobile = window.matchMedia('(max-width: 760px)').matches;
    if (mobile) cartCloseRef.current?.focus();
    const onKey = e => {
      if (e.key === 'Escape') setCartOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); if (mobile) cartTriggerRef.current?.focus(); };
  }, [cartOpen]);

  // G3: Live order tracking pushed into Genie chat over SSE (/api/orders/:id/events)
  useEffect(() => {
    if ((!token && authMode !== 'cookie') || !order?.order_id || ['DELIVERED', 'CANCELLED'].includes(order.status)) return;
    const orderId = order.order_id;
    const controller = new AbortController();
    let cancelled = false;
    let lastSeq = 0;
    const statusRank = { PLACED: 1, ACCEPTED: 2, PREPARING: 3, OUT_FOR_DELIVERY: 4, DELIVERED: 5, CANCELLED: 6 };

    const pushStatus = (status, seq) => {
      const key = `${orderId}:${seq}`;
      if (seenOrderEventsRef.current.has(key)) return;
      seenOrderEventsRef.current.add(key);
      const labels = {
        PLACED: 'placed',
        ACCEPTED: 'accepted by the kitchen',
        PREPARING: 'being prepared',
        OUT_FOR_DELIVERY: 'out for delivery',
        DELIVERED: 'delivered',
        CANCELLED: 'cancelled',
      };
      const text = `Order update (${orderId.slice(0, 8)}): ${labels[status] || status}.`;
      setMessages(m => [...m, { role: 'assistant', text, orderId, sequence: seq }]);
    };

    async function streamEvents() {
      while (!cancelled) {
        try {
          const res = await fetch(`${API}/api/orders/${orderId}/events`, {
            credentials: 'include',
            headers: {
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
              ...(lastSeq > 0 ? { 'Last-Event-ID': String(lastSeq) } : {}),
            },
            signal: controller.signal,
          });
          if (!res.ok) break;
          let terminal = false;
          await readChatStream(res, (event, payload) => {
            if (event === 'order_status' && payload?.status) {
              if (!Number.isInteger(payload.sequence) || payload.sequence <= lastSeq) return;
              lastSeq = payload.sequence;
              const current = latestOrderRef.current;
              if (current?.order_id === orderId &&
                (['DELIVERED', 'CANCELLED'].includes(current.status) ||
                  (payload.status !== 'CANCELLED' && (statusRank[payload.status] ?? 0) < (statusRank[current.status] ?? 0)))) return;
              latestOrderRef.current = { ...current, order_id: orderId, status: payload.status, sequence: payload.sequence };
              setOrder(prev => prev && prev.order_id === orderId ? { ...prev, status: payload.status } : prev);
              pushStatus(payload.status, payload.sequence);
              if (['DELIVERED', 'CANCELLED'].includes(payload.status)) terminal = true;
            }
          });
          if (terminal || cancelled) break;
        } catch {
          if (cancelled) break;
          await new Promise(r => setTimeout(r, 2500));
        }
      }
    }

    streamEvents();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [token, authMode, order?.order_id]);

  const hasSession = Boolean(token || authMode === 'cookie');

  async function api(path, init = {}) {
    const method = (init.method || 'GET').toUpperCase();
    const isMutation = !['GET', 'HEAD'].includes(method);
    const res = await fetch(`${API}${path}`, {
      ...init,
      credentials: 'include',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(isMutation && csrfToken && !token ? { 'X-CSRF-Token': csrfToken } : {}),
        ...init.headers,
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(data.message || `${path} failed (${res.status})`);
      error.code = data.code;
      throw error;
    }
    return data;
  }

  async function loadPastOrders(overrideToken = token) {
    try {
      const headers = overrideToken ? { Authorization: `Bearer ${overrideToken}` } : {};
      const res = await fetch(`${API}/api/orders`, { credentials: 'include', headers });
      if (!res.ok) return;
      const data = await res.json();
      setPastOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch { /* ignore */ }
  }

  async function loadRestaurants(tok = token) {
    if (!tok && authMode !== 'cookie') return;
    const requestId = ++restaurantRequestRef.current;
    setLoadingList(true);
    try {
      const qs = new URLSearchParams();
      if (searchQuery.trim()) qs.set('query', searchQuery.trim());
      if (['South Indian', 'North Indian', 'Chinese'].includes(selectedCuisine)) qs.set('cuisine', selectedCuisine);
      else if (!searchQuery.trim() && selectedCuisine && selectedCuisine !== 'Spicy') qs.set('query', selectedCuisine);
      if (filters.vegOnly) qs.set('veg', 'veg');
      if (filters.spicy || selectedCuisine === 'Spicy') qs.set('min_spice_level', '3');
      if (filters.budget) qs.set('max_price', '300');
      const headers = tok ? { Authorization: `Bearer ${tok}` } : {};
      const res = await fetch(`${API}/api/restaurants?${qs.toString()}`, { credentials: 'include', headers });
      const data = await res.json().catch(() => ({}));
      if (res.ok && requestId === restaurantRequestRef.current) setRestaurants(Array.isArray(data.restaurants) ? data.restaurants : []);
    } catch { /* graceful */ } finally { if (requestId === restaurantRequestRef.current) setLoadingList(false); }
  }

  useEffect(() => {
    if (hasSession) loadRestaurants(token);
  }, [token, authMode, selectedCuisine, searchQuery, filters.vegOnly, filters.spicy, filters.budget]);
  useEffect(() => { if (hasSession) loadPastOrders(token); }, [token, authMode]);

  const displayedRestaurants = useMemo(() => {
    const list = [...restaurants];
    if (sortBy === 'rating') list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    else if (sortBy === 'eta') list.sort((a, b) => (a.dishes?.[0]?.eta_minutes ?? 99) - (b.dishes?.[0]?.eta_minutes ?? 99));
    else if (sortBy === 'cost_asc') list.sort((a, b) => (a.dishes?.[0]?.price_inr ?? 9999) - (b.dishes?.[0]?.price_inr ?? 9999));
    else if (sortBy === 'cost_desc') list.sort((a, b) => (b.dishes?.[0]?.price_inr ?? 0) - (a.dishes?.[0]?.price_inr ?? 0));
    return filters.openNow ? list.filter(r => r.is_open !== false) : list;
  }, [restaurants, sortBy, filters.openNow]);

  const restaurantImageMap = useMemo(
    () => assignUniqueRestaurantImages(displayedRestaurants),
    [displayedRestaurants]
  );

  async function startSession(override = form) {
    setSaveState('saving'); setStepError('');
    try {
      const diet = override.diet === 'vegan' ? 'veg' : override.diet;
      const allergens = override.diet === 'vegan'
        ? [...new Set([...override.allergens, 'dairy', 'egg'])]
        : override.allergens;
      const created = await fetch(`${API}/api/eval/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ city: override.city, diet, allergens, budget: Number(override.budget) }),
      });
      const data = await created.json();
      if (!created.ok || !data.token) throw new Error(data.message || 'Could not create profile.');
      setToken(data.token);
      setAuthMode('bearer');
      setCsrfToken('');
      const headers = { Authorization: `Bearer ${data.token}` };
      const [p, c] = await Promise.all([fetch(`${API}/api/profile`, { headers }), fetch(`${API}/api/cart`, { headers })]);
      setProfile(await p.json());
      setCart(await c.json());
      await loadPastOrders(data.token);
      setSaveState('saved');
      setTimeout(() => { setShowWizard(false); setSaveState('idle'); }, 650);
    } catch (e) {
      setSaveState('idle');
      showToast(e.message.includes('Failed to fetch') ? 'Can’t reach Twiggy Genie API.' : e.message);
    }
  }

  async function handleSignup(payload) {
    const res = await fetch(`${API}/api/auth/signup`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Sign up failed.');
    setToken(''); setAuthMode('cookie'); setCsrfToken(data.csrf_token || '');
    const [p, c] = await Promise.all([fetch(`${API}/api/profile`, { credentials: 'include' }), fetch(`${API}/api/cart`, { credentials: 'include' })]);
    setProfile(await p.json()); setCart(await c.json()); setShowWizard(false);
    await loadPastOrders('');
  }

  async function handleLogin(payload) {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Invalid email or password.');
    setToken(''); setAuthMode('cookie'); setCsrfToken(data.csrf_token || '');
    const [p, c] = await Promise.all([fetch(`${API}/api/profile`, { credentials: 'include' }), fetch(`${API}/api/cart`, { credentials: 'include' })]);
    setProfile(await p.json()); setCart(await c.json()); setShowWizard(false);
    await loadPastOrders('');
  }

  async function handleLogout() {
    if (authMode === 'cookie') {
      await fetch(`${API}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : {},
      }).catch(() => {});
    }
    setToken(''); setAuthMode('none'); setCsrfToken(''); setProfile(null); setCart(null); setPastOrders([]); setOrder(null); setPreview(null); setActiveGroup(null); setShowWizard(true);
  }

  async function handleSaveProfile(patch) {
    const updated = await api('/api/profile', { method: 'PATCH', body: JSON.stringify(patch) });
    setProfile(updated);
    setPreview(null);
    await loadRestaurants(token);
  }

  async function refreshCart() {
    if (!hasSession) return;
    const next = await api('/api/cart');
    setCart(next);
    setPreview(null);
  }

  async function setCartDish(dishId, quantity, version) {
    return api('/api/cart', {
      method: 'POST',
      body: JSON.stringify({ dish_id: dishId, operation: quantity <= 0 ? 'remove' : 'set', quantity: Math.max(0, quantity), expected_cart_version: version }),
    });
  }

  async function editCartQty(dishId, quantity, targetRestaurant = '') {
    if (!hasSession) { wizardRef.current?.scrollIntoView({ behavior: 'smooth' }); showToast('Personalize your city & diet first.'); return; }
    if (document.activeElement instanceof HTMLElement) cartActionFocusRef.current = document.activeElement;
    setAdding(dishId);
    try {
      const next = await setCartDish(dishId, quantity, cart?.cart_version);
      setCart(next); setPreview(null);
    } catch (e) {
      if (e.code === 'MULTI_RESTAURANT') {
        try {
          const latest = await api('/api/cart');
          setCart(latest);
          const target = restaurants.find(r => r.dishes?.some(d => d.dish_id === dishId));
          const dish = target?.dishes?.find(d => d.dish_id === dishId);
          setCartConflict({ dishId, quantity, targetRestaurant: targetRestaurant || target?.name || 'another kitchen', targetDishName: dish?.name || 'Your chosen dish', original: latest });
        } catch (cause) { showToast(cause.message); }
      } else if (e.code === 'CART_CHANGED') {
        await refreshCart().catch(() => {});
        showToast('Your cart changed elsewhere. Review it and try again.', 'info');
      } else showToast(e.message);
    }
    finally { setAdding(''); }
  }

  async function replaceCartRestaurant() {
    if (!cartConflict || replacingCart) return;
    setReplacingCart(true);
    const { dishId, quantity, original } = cartConflict;
    let working = null;
    const sameLines = (left, right) => {
      const entries = lines => new Map((lines ?? []).map(line => [line.dish_id, Number(line.quantity)]));
      const a = entries(left);
      const b = entries(right);
      return a.size === b.size && [...a].every(([id, count]) => b.get(id) === count);
    };
    try {
      working = await api('/api/cart');
      if (working.cart_version !== original.cart_version) throw new Error('Your cart changed elsewhere. Review it before replacing.');
      for (const line of original.lines ?? []) working = await setCartDish(line.dish_id, 0, working.cart_version);
      working = await setCartDish(dishId, quantity, working.cart_version);
      setCart(working); setPreview(null); setCartConflict(null);
      showToast('Started a new cart with your chosen dish.', 'success');
    } catch (cause) {
      let recovery = 'Please review your cart before trying again.';
      try {
        let latest = await api('/api/cart');
        const targetOnly = latest.lines?.length === 1 && latest.lines[0].dish_id === dishId && Number(latest.lines[0].quantity) === Number(quantity);
        if (targetOnly) {
          setCart(latest); setPreview(null); setCartConflict(null);
          showToast('Your new cart is ready. The connection ended before we received confirmation.', 'success');
          return;
        }
        if (sameLines(latest.lines, original.lines)) recovery = 'Your previous cart is still intact.';
        else {
          const originalById = new Map((original.lines ?? []).map(line => [line.dish_id, Number(line.quantity)]));
          const partialRemoval = (latest.lines ?? []).every(line => originalById.get(line.dish_id) === Number(line.quantity))
            && latest.cart_version >= original.cart_version
            && latest.cart_version <= original.cart_version + (original.lines?.length ?? 0);
          if (partialRemoval) {
            for (const line of original.lines ?? []) {
              if (!(latest.lines ?? []).some(current => current.dish_id === line.dish_id)) {
                latest = await setCartDish(line.dish_id, line.quantity, latest.cart_version);
              }
            }
            recovery = sameLines(latest.lines, original.lines)
              ? 'Your previous cart was restored.'
              : 'We could not fully restore your previous cart. Please review it.';
          } else recovery = 'Your cart changed in another session. Please review it before editing.';
        }
        setCart(latest);
      } catch {
        await refreshCart().catch(() => {});
        recovery = 'We could not verify or fully restore your previous cart. Please review it.';
      }
      setCartConflict(null);
      showToast(`${cause.message} ${recovery}`);
    } finally { setReplacingCart(false); }
  }

  async function suggestToGroup(dishId) {
    if (!activeGroup?.group_id || activeGroup.status !== 'open') return;
    try {
      await api(`/api/groups/${activeGroup.group_id}/proposals`, { method: 'POST', body: JSON.stringify({ dish_id: dishId, quantity: 1 }) });
      setGroupRefreshKey(key => key + 1);
      showToast('Suggestion sent to your group.', 'success');
    } catch (cause) { showToast(cause.message); }
  }

  async function sendChat(value = text) {
    const input = value.trim();
    if (!input || busy || voiceStatus === 'listening') return;
    stopSpeech();
    if (!chatOpen) setChatOpen(true);
    setMessages(m => [...m, { role: 'user', text: input }]);
    setText(''); setBusy(true);
    let messageId;
    try {
      if (!hasSession) throw new Error('Sign in or create a demo profile first to chat with Genie.');
      messageId = crypto.randomUUID();
      setMessages(m => [...m, { id: messageId, role: 'assistant', text: '' }]);
      const res = await fetch(`${API}/api/chat/stream`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(csrfToken && !token ? { 'X-CSRF-Token': csrfToken } : {}),
        },
        body: JSON.stringify({ text: input, turn_id: crypto.randomUUID() }),
      });
      if (!res.ok) throw new Error(`Genie is unavailable (${res.status}).`);
      let data;
      await readChatStream(res, (event, payload) => {
        if (event === 'status' && payload?.message) {
          setMessages(m => m.map(item => item.id === messageId && !item.text ? { ...item, statusNote: payload.message } : item));
        }
        if (event === 'delta') setMessages(m => m.map(item => item.id === messageId ? { ...item, text: item.text + payload.text, statusNote: '' } : item));
        if (event === 'result') {
          data = payload;
          setMessages(m => m.map(item => item.id === messageId ? {
            ...item,
             text: formatGenieReply(payload.reply),
            statusNote: '',
            results: payload.results,
            toolSequence: payload.tool_sequence,
            toolTrace: payload.tool_trace,
            toolCalls: payload.tool_calls,
            suggestions: payload.suggestions,
          } : item));
        }
        if (event === 'error') throw new Error(payload.message || 'Could not complete request.');
      });
      if (data?.cart) { setCart(data.cart); setPreview(null); }
      if (data?.preview?.confirmation_id) setPreview(data.preview);
      if (data?.order) {
        setOrder(data.order);
        setChatTrackedOrderId(data.order.order_id);
        if (data.tool_sequence?.includes('place_order')) setShowConfirm(true);
        await refreshCart();
      }
      else if (data && !data.cart) await refreshCart();
    } catch (e) {
      if (messageId) setMessages(m => m.filter(item => item.id !== messageId));
      showToast(e.message);
    } finally { setBusy(false); }
  }

  const cartQtyMap = useMemo(() => new Map((cart?.lines ?? []).map(l => [l.dish_id, l.quantity])), [cart]);
  const filteredCities = CITIES.filter(c => c.toLowerCase().includes(form.city.toLowerCase()));
  const sliderPct = ((form.budget - 100) / 900) * 100;

  async function placePreviewOrder() {
    if (!preview?.confirmation_id || (preview.expires_at && quoteSeconds <= 0) || placingOrder) return;
    setPlacingOrder(true);
    try {
      const result = await api('/api/orders', { method: 'POST', body: JSON.stringify({ confirmation_id: preview.confirmation_id }) });
      if (result.code === 'SECOND_CONFIRMATION_REQUIRED') { setPreview(previous => ({ ...previous, ...result, expires_at: null })); setSlidePosition(0); return; }
      setOrder(result); setChatTrackedOrderId(result.order_id); setPreview(null); setCartOpen(false); setShowConfirm(true);
      await refreshCart();
    } catch (cause) {
      showToast(cause.message);
      if (['PREVIEW_EXPIRED', 'CART_CHANGED', 'CONFIRMATION_USED'].includes(cause.code)) setPreview(null);
    } finally { setPlacingOrder(false); setSlidePosition(0); }
  }

  return (
    <div>
      {toast && <div className={`tg-toast ${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
        <span className="toast-icon" aria-hidden="true">{toast.type === 'success' ? '✓' : toast.type === 'info' ? 'i' : '!'}</span>
        <span className="toast-copy">{toast.message}</span>
        <button type="button" className="toast-dismiss" aria-label="Dismiss notification" onClick={() => setToast(null)}>×</button>
      </div>}

      <header className={`tg-header ${scrolled ? 'scrolled' : ''}`}>
        <div className="tg-header-inner">
          <a href="#top" className="tg-logo" aria-label="Twiggy Genie home">
            <span className="tg-logo-mark" aria-hidden="true">T</span>
            <span>twiggy</span>{' '}
            <span className="accent-word">genie</span>
          </a>

          <button type="button" className="tg-loc-pill" onClick={() => setLocationOpen(open => !open)} aria-label="Edit delivery location" aria-expanded={locationOpen}>
            <span className="tg-loc-pin" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></svg>
            </span>
            <span>{profile ? profile.city : 'Choose your city'}</span>
          </button>
          {locationOpen && <div className="location-picker" role="group" aria-label="Choose your city">
            {CITIES.map(city => <button type="button" key={city} onClick={async () => {
              if (profile) { try { await handleSaveProfile({ city }); showToast(`Delivery city set to ${city}.`, 'success'); } catch (cause) { showToast(cause.message); return; } }
              else { setForm(current => ({ ...current, city })); setShowWizard(true); setStep(1); wizardRef.current?.scrollIntoView({ behavior: 'smooth' }); }
              setLocationOpen(false);
            }}>{city}</button>)}
          </div>}

          <div className="tg-header-actions">
            <a href="#docs" className="btn-nav-link">API &amp; MCP</a>
            <button type="button" className="btn-ghost" onClick={() => setAuthModalOpen(true)}>
              {profile ? 'Profile' : 'Sign in'}
            </button>
            <button ref={cartTriggerRef} type="button" className="btn-cart" aria-controls="mobile-cart-panel" aria-expanded={cartOpen} onClick={() => setCartOpen(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" /></svg>
              <span>Cart</span>
              <span className={`cart-badge ${badgeBounce ? 'bounce' : ''}`}>{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="tg-hero">
          <div className="tg-hero-inner">
            <span className="tg-kicker"><span className="tg-kicker-dot" aria-hidden="true" />Verified menus · Live MCP</span>
            <h1 className="tg-hero-title">
              Cravings, <span className="accent-word">verified</span> &amp; delivered.
            </h1>
            <p className="tg-hero-sub">Order in English, Hinglish, or live voice. Every dish is checked against your diet, allergies, spice preference, and budget before checkout.</p>

            <form className="tg-search-bar" onSubmit={e => { e.preventDefault(); if (hasSession) { loadRestaurants(token); document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' }); } else { wizardRef.current?.scrollIntoView({ behavior: 'smooth' }); } }}>
              <span className="tg-search-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
              </span>
              <input value={searchQuery} onChange={e => { setSearchQuery(e.target.value); if (e.target.value.trim() && ['Biryani', 'Dosa', 'Desserts'].includes(selectedCuisine)) setSelectedCuisine(''); }} placeholder="Try 'spicy paneer under ₹250'…" aria-label="Search dishes or restaurants" />
              <button type="button" className="tg-mic-pill" aria-label="Start voice search" onClick={toggleVoice}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" x2="12" y1="19" y2="22" /></svg>
              </button>
            </form>

            <div className="tg-cuisines" role="list" aria-label="Popular cuisines">
              {CUISINES.map(c => (
                <button key={c} type="button" className={`cuisine-chip ${selectedCuisine === c ? 'active' : ''}`} onClick={() => { if (['Biryani', 'Dosa', 'Desserts'].includes(c)) setSearchQuery(''); setSelectedCuisine(prev => prev === c ? '' : c); }}>
                  {c}
                </button>
              ))}
            </div>

            <div className="tg-stats">
              <span><strong>Verified kitchens</strong> across {CITIES.length} cities</span>
              <span className="tg-stats-sep">·</span>
              <span><strong className="accent-word">Live MCP</strong></span>
            </div>
          </div>
        </section>

        {(showWizard || !profile) && (
          <section className="tg-section container" ref={wizardRef} aria-label="Personalization">
            <div className="wizard-card">
              <div className="wizard-head">
                <div>
                  <span className="wizard-kicker">Personalize your search</span>
                  <h2>A few details, then we’ll find your meal.</h2>
                </div>
                {profile && <button type="button" className="icon-close" aria-label="Close profile editor" onClick={() => setShowWizard(false)}>×</button>}
              </div>

              <div className="wizard-steps" aria-label={`Step ${step} of 3`}>
                <span className={`wizard-step-dot ${step === 1 ? 'active' : step > 1 ? 'done' : ''}`}><i>1</i>City</span>
                <span className="wizard-track"><span className="wizard-fill" style={{ width: step >= 2 ? '100%' : '0%' }} /></span>
                <span className={`wizard-step-dot ${step === 2 ? 'active' : step > 2 ? 'done' : ''}`}><i>2</i>Diet</span>
                <span className="wizard-track"><span className="wizard-fill" style={{ width: step >= 3 ? '100%' : '0%' }} /></span>
                <span className={`wizard-step-dot ${step === 3 ? 'active' : ''}`}><i>3</i>Budget</span>
              </div>

              <div className="wizard-body">
                {step === 1 && (
                  <div className="step-stack">
                    <label htmlFor="wizard-city">City
                      <input
                        id="wizard-city"
                        className={`tg-input ${stepError ? 'invalid' : ''}`}
                        value={form.city}
                        onChange={e => { setForm({ ...form, city: e.target.value }); setStepError(''); }}
                        placeholder="Choose or type your city"
                      />
                    </label>
                    <div className="city-pills" role="group" aria-label="Available cities">
                      {CITIES.map(c => (
                        <button key={c} type="button" className={`sel-chip ${form.city === c ? 'active' : ''}`} onClick={() => { setForm({ ...form, city: c }); setStepError(''); }}>
                          <span>{c}</span>
                        </button>
                      ))}
                    </div>
                    {stepError && <p className="err-text" role="alert">{stepError}</p>}
                  </div>
                )}

                {step === 2 && (
                  <>
                    <div>
                      <span className="label-block">Diet</span>
                      <div className="chip-group">
                        {DIET_OPTIONS.map(d => (
                          <button key={d.id} type="button" className={`sel-chip ${form.diet === d.id ? 'active' : ''}`} onClick={() => setForm({ ...form, diet: d.id })}>
                            <span className={`diet-dot ${d.id}`} aria-hidden="true" />
                            <span>{d.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="label-block">Allergies (select any to exclude)</span>
                      <div className="chip-group">
                        {ALLERGY_OPTIONS.map(a => {
                          const on = form.allergens.includes(a);
                          return (
                            <button key={a} type="button" className={`sel-chip ${on ? 'active' : ''}`} onClick={() => setForm({ ...form, allergens: on ? form.allergens.filter(x => x !== a) : [...form.allergens, a] })}>
                              {on && <span className="pop-check" aria-hidden="true">✓</span>}
                              <span>{a[0].toUpperCase() + a.slice(1)}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <div className="step-stack">
                    <span className="label-block">Max budget</span>
                    <div className="slider-wrap">
                      <span className="slider-bubble" style={{ left: `${sliderPct}%` }}>₹{form.budget}</span>
                      <label htmlFor="wizard-budget" className="sr-only">Budget in rupees</label>
                      <input id="wizard-budget" className="tg-range" type="range" min="100" max="1000" step="50" value={form.budget} onChange={e => setForm({ ...form, budget: Number(e.target.value) })} />
                      <div className="slider-ticks-abs"><span>₹100</span><span className="t300">₹300</span><span className="t500">₹500</span><span className="t700">₹700</span><span className="t900">₹900</span><span>₹1000</span></div>
                    </div>
                  </div>
                )}
              </div>

              <div className="wizard-foot">
                <div className="action-row">
                  {step > 1 && <button type="button" className="btn-ghost" onClick={() => setStep(s => s - 1)}>Back</button>}
                  <button type="button" className="btn-ghost" onClick={() => startSession()}>Create a demo profile</button>
                </div>
                {step < 3 ? (
                  <button type="button" className="btn-primary" onClick={() => {
                    if (step === 1 && !CITIES.includes(form.city)) { setStepError('Choose one of: Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune.'); return; }
                    setStepError(''); setStep(s => s + 1);
                  }}>Continue</button>
                ) : (
                  <button type="button" className="btn-primary" disabled={saveState !== 'idle'} onClick={() => startSession()}>
                    {saveState === 'saving' ? <><span className="spinner" /> Saving…</> : saveState === 'saved' ? 'Preferences saved ✓' : 'Find my meal'}
                  </button>
                )}
              </div>
              <p className="muted-note">Simulated ordering only. No payment or delivery.</p>
            </div>
          </section>
        )}

        <TimeSuggestions
          onPickCuisine={q => {
            setSelectedCuisine(q);
            document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' });
          }}
          onToggleFilter={key => {
            setFilters(f => ({ ...f, [key]: true }));
            document.getElementById('listings')?.scrollIntoView({ behavior: 'smooth' });
          }}
          onAskGenie={prompt => sendChat(prompt)}
        />

        {profile && pastOrders.length > 0 && (() => {
          const seenDish = new Set();
          const usualItems = pastOrders
            .flatMap(o => (o.lines || []).map(l => ({ ...l, order_status: o.status })))
            .filter(l => {
              if (!l.dish_id || seenDish.has(l.dish_id)) return false;
              seenDish.add(l.dish_id);
              return true;
            })
            .slice(0, 4);
          if (!usualItems.length) return null;
          return (
            <section className="usual-section container" aria-label="Your usual orders">
              <div className="section-head">
                <h2>Order again · Your usual</h2>
                <button type="button" className="btn-ghost" onClick={() => sendChat('order my usual')}>Ask Genie for usual</button>
              </div>
              <div className="usual-grid">
                {usualItems.map(item => (
                  <div className="usual-card" key={item.dish_id}>
                    <img src={getFoodImage(item.dish_name, item.restaurant_name)} alt={item.dish_name || item.dish_id} />
                    <div className="usual-copy">
                      <b>{item.dish_name || item.dish_id}</b>
                      <small>{item.restaurant_name || 'Past kitchen'}{item.unit_price_inr ? ` · ₹${item.unit_price_inr}` : ''}</small>
                    </div>
                    <button type="button" className="btn-add" onClick={() => sendChat(item.restaurant_name ? `usual from ${item.restaurant_name}` : 'order my usual')}>REORDER</button>
                  </div>
                ))}
              </div>
            </section>
          );
        })()}

        <section id="listings" className="tg-section" aria-label="Restaurants">
          <div className="filter-bar">
            <div className="container filter-row">
              <div className="sort-menu" ref={sortRef}>
                <button
                  type="button"
                  className="sort-trigger"
                  aria-label="Sort restaurants"
                  aria-haspopup="listbox"
                  aria-expanded={sortOpen}
                  onClick={() => setSortOpen(v => !v)}
                >
                  <span>{SORT_OPTIONS.find(o => o.value === sortBy)?.label || 'Sort: Popularity'}</span>
                  <svg className={sortOpen ? 'open' : ''} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                </button>
                {sortOpen && (
                  <ul className="sort-popover" role="listbox" aria-label="Sort options">
                    {SORT_OPTIONS.map(opt => (
                      <li key={opt.value} role="option" aria-selected={sortBy === opt.value}>
                        <button
                          type="button"
                          className={sortBy === opt.value ? 'active' : ''}
                          onClick={() => { setSortBy(opt.value); setSortOpen(false); }}
                        >
                          {opt.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="filter-inner">
                <button type="button" className={`filter-chip ${filters.vegOnly ? 'active' : ''}`} onClick={() => setFilters(f => ({ ...f, vegOnly: !f.vegOnly }))}>Veg Only</button>
                <button type="button" className={`filter-chip ${filters.spicy ? 'active' : ''}`} onClick={() => setFilters(f => ({ ...f, spicy: !f.spicy }))}>Spicy</button>
                <button type="button" className={`filter-chip ${filters.budget ? 'active' : ''}`} onClick={() => setFilters(f => ({ ...f, budget: !f.budget }))}>Budget-friendly</button>
                <button type="button" className={`filter-chip ${filters.openNow ? 'active' : ''}`} onClick={() => setFilters(f => ({ ...f, openNow: !f.openNow }))}>Open Now</button>
              </div>
            </div>
          </div>

          <div className="container">
            <div className="section-head">
              <h2>{profile ? `Verified kitchens in ${profile.city}` : 'Featured kitchens'}</h2>
              <span>{displayedRestaurants.length} shown</span>
            </div>

            {loadingList ? (
              <div className="rest-grid">{[1, 2, 3, 4].map(n => <div className="skel-card" key={n}><div className="skel-block skel-img" /><div className="skel-block skel-line" /><div className="skel-block skel-line short" /></div>)}</div>
            ) : displayedRestaurants.length > 0 ? (
              <div className="rest-grid">
                {displayedRestaurants.map((r, idx) => {
                  const rating = Number(r.rating ?? 0);
                  const rClass = rating >= 4 ? 'high' : rating >= 3 ? 'mid' : 'low';
                  const lead = r.dishes?.[0];
                  const seen = new Set();
                  const uniqueDishes = (r.dishes ?? []).filter(d => {
                    const key = (d.name || d.dish_id).toLowerCase();
                    if (seen.has(key)) return false;
                    seen.add(key);
                    return true;
                  }).slice(0, 2);
                  const etaMin = lead?.eta_minutes;
                  return (
                    <article className="rest-card reveal" key={r.id}>
                      <div className="rest-media">
                        <img className="rest-photo" src={restaurantImageMap.get(r.id) || getFoodImage(lead?.name, r.cuisine)} alt={`${r.name} — ${r.cuisine}`} loading="lazy" />
                        <span className="veg-corner"><span className={`veg-sq ${lead?.veg_type === 'nonveg' ? 'nonveg' : lead?.veg_type === 'egg' ? 'egg' : ''}`}><i /></span></span>
                      </div>
                      <div className="rest-body">
                        <div className="rest-title-row">
                          <h3>{r.name}</h3>
                          <span className={`rating-pill ${rClass}`}>★ {rating.toFixed(1)}</span>
                        </div>
                        <div className="rest-sub">{r.cuisine} · {r.city}</div>
                        <div className="rest-meta">
                          {etaMin != null && <span>⏱ {etaMin} min</span>}
                          {etaMin != null && lead?.price_inr != null && <span>·</span>}
                          {lead?.price_inr != null && <span>from ₹{lead.price_inr}</span>}
                        </div>
                      </div>
                      {uniqueDishes.length > 0 && (
                        <div className="dish-strip">
                          {uniqueDishes.map(d => {
                            const q = cartQtyMap.get(d.dish_id) || 0;
                            return (
                              <div className="dish-row" key={d.dish_id}>
                                <div className="dish-row-info">
                                  <span className="dish-row-name"><span className={`veg-sq ${d.veg_type === 'nonveg' ? 'nonveg' : d.veg_type === 'egg' ? 'egg' : ''}`}><i /></span>{d.name}</span>
                                  <span className="dish-row-meta">
                                    ₹{d.price_inr}
                                    <span className="flames" aria-label={`Spice ${d.spice_level}`}>{[1, 2, 3].map(n => <i key={n} className={n <= Math.ceil((d.spice_level ?? 0) / 2) ? 'on' : ''} />)}</span>
                                  </span>
                                </div>
                                {q > 0 ? (
                                  <div className="qty-stepper">
                                    <button type="button" aria-label="Decrease quantity" onClick={() => editCartQty(d.dish_id, q - 1)}>−</button>
                                    <span>{q}</span>
                                    <button type="button" aria-label="Increase quantity" onClick={() => editCartQty(d.dish_id, q + 1)}>+</button>
                                  </div>
                                ) : (
                                  <button type="button" className="btn-add" disabled={adding === d.dish_id} onClick={() => editCartQty(d.dish_id, 1, r.name)}>ADD</button>
                                )}
                                {activeGroup?.status === 'open' && <button type="button" className="suggest-to-group" onClick={() => suggestToGroup(d.dish_id)}>Suggest to group</button>}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="empty-box">
                <div className="empty-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
                </div>
                <h3>{profile ? 'No kitchens match these filters' : 'Personalize to browse verified kitchens'}</h3>
                <p>{profile ? 'Try clearing a filter or ask Genie for a smart alternative.' : 'Set your city, diet, and allergies in the 3-step card above.'}</p>
                <button type="button" className="btn-primary mt-12" onClick={() => profile ? (setFilters({ vegOnly: false, spicy: false, budget: false, openNow: true }), setSelectedCuisine(''), setSearchQuery(''), setSortBy('popularity')) : startSession()}>
                  {profile ? 'Reset filters' : 'Quick start demo profile'}
                </button>
              </div>
            )}

            {profile && (
              <GroupPanel
                api={api}
                onCartChanged={refreshCart}
                pendingInvite={pendingGroupInvite}
                availableDishes={restaurants.flatMap(r => (r.dishes ?? []).map(d => ({ ...d, restaurant_name: r.name, cuisine: r.cuisine })))}
                onGroupChange={setActiveGroup}
                refreshKey={groupRefreshKey}
                onInviteConsumed={() => {
                  setPendingGroupInvite('');
                  try {
                    const url = new URL(window.location.href);
                    url.searchParams.delete('group');
                    url.searchParams.delete('invite');
                    window.history.replaceState({}, '', url.toString());
                  } catch { /* ignore */ }
                }}
              />
            )}
          </div>
        </section>
        <ApiMcpDocs />
      </main>

      <footer className="tg-footer">
        <div className="tg-footer-inner">
          <div className="tg-logo"><span className="tg-logo-mark" aria-hidden="true">T</span><span>twiggy</span>{' '}<span className="accent-word">genie</span></div>
          <nav className="tg-footer-links" aria-label="Footer">
            <a href="#top">Home</a>
            <a href="#listings">Restaurants</a>
            <a href="#docs">API &amp; MCP</a>
            <a href="https://github.com/PushkarPrabhath27/Twiggy-Genie" target="_blank" rel="noreferrer">GitHub</a>
          </nav>
          <p className="tg-disclaimer">Simulated ordering only. No payment or delivery. Every menu constraint is verified server-side over live MCP.</p>
        </div>
      </footer>

      {/* Floating Genie Chat Button */}
      <button type="button" className="genie-fab" aria-label="Open Genie chat" onClick={() => setChatOpen(true)}>
        <span className="genie-fab-dot" aria-hidden="true" />
        <span>Ask Genie</span>
      </button>

      {/* Genie Chat Sheet */}
      {chatOpen && (
        <>
          <button type="button" className="sheet-backdrop" aria-label="Close Genie chat" onClick={() => setChatOpen(false)} />
          <aside className="tg-sheet" role="dialog" aria-modal="true" aria-label="Genie chat">
            <div className="tg-sheet-head">
              <div className="genie-avatar" aria-hidden="true">G<span className="genie-online" /></div>
              <div><h3>Genie</h3><small>English · Hinglish · Voice</small></div>
              <button type="button" className="icon-close" aria-label="Close Genie chat" onClick={() => setChatOpen(false)}>×</button>
            </div>
            <div ref={chatScrollRef} className="chat-scroll" aria-live="polite" onPointerDown={e => { if (e.target === e.currentTarget || e.clientX >= e.currentTarget.getBoundingClientRect().right - 24) chatUserScrollRef.current = true; }} onWheel={e => { chatUserScrollRef.current = true; if (e.deltaY < 0) chatAtBottomRef.current = false; }} onTouchMove={() => { chatUserScrollRef.current = true; chatAtBottomRef.current = false; }} onKeyDown={e => { if (['ArrowUp', 'PageUp', 'Home'].includes(e.key)) { chatUserScrollRef.current = true; chatAtBottomRef.current = false; } }} onScroll={e => {
              const node = e.currentTarget;
              const nearBottom = node.scrollHeight - node.clientHeight - node.scrollTop < 72;
              if (chatUserScrollRef.current) chatAtBottomRef.current = nearBottom;
              if (nearBottom) { chatUserScrollRef.current = false; setNewReply(false); }
            }}>
              {messages.filter(m => m.role === 'user' || m.text || m.results).map((m, i) => (
                <div key={i} className={`chat-msg ${m.role}`}>
                  {m.role === 'assistant' && <span className="chat-mini-avatar" aria-hidden="true">G</span>}
                  <div className="chat-bubble">
                    <div>{m.text || m.statusNote}</div>
                    {(m.toolTrace?.length > 0 || m.toolSequence?.length > 0) && (
                      <details className="trace-mini">
                        <summary>Verified via {m.toolCalls ?? m.toolTrace?.length ?? m.toolSequence.length} MCP calls</summary>
                        {m.toolTrace?.length > 0 ? (
                          <div className="trace-list">
                            {m.toolTrace.map((step, k) => (
                              <div className="trace-step" key={k}>
                                <div className="trace-step-head">
                                  <span className="trace-tool-name">{step.tool}</span>
                                  {step.summary && <span className="trace-tool-summary">{step.summary}</span>}
                                </div>
                                {step.input && Object.keys(step.input).length > 0 && (
                                  <code className="trace-tool-args">{JSON.stringify(step.input)}</code>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="trace-chips">{m.toolSequence.map((t, k) => <span key={k}>{t}</span>)}</div>
                        )}
                      </details>
                    )}
                    {m.suggestions?.length > 0 && (
                      <div className="chat-suggestions" role="group" aria-label="Quick suggestions">
                        {m.suggestions.map(s => (
                          <button key={s} type="button" className="chat-suggest-chip" disabled={busy} onClick={() => sendChat(s)}>{s}</button>
                        ))}
                      </div>
                    )}
                    {m.results?.restaurants?.length > 0 && (() => {
                      const allInline = m.results.restaurants.flatMap(r => (r.dishes || []).map(d => ({ ...d, cuisine: r.cuisine, restaurant_name: r.name })));
                      return (
                        <div className="inline-dish-list">
                          {allInline.slice(0, 3).map(d => (
                            <div className="inline-dish" key={d.dish_id}>
                              <div className="inline-dish-art"><img src={getFoodImage(d.name, d.cuisine)} alt={d.name} /></div>
                              <div className="inline-dish-copy"><b>{d.name}</b><small>₹{d.price_inr} · {d.eta_minutes}m</small></div>
                              <button type="button" className="btn-add" onClick={() => editCartQty(d.dish_id, (cartQtyMap.get(d.dish_id) || 0) + 1, d.restaurant_name)}>ADD</button>
                              {activeGroup?.status === 'open' && <button type="button" className="suggest-to-group" onClick={() => suggestToGroup(d.dish_id)}>Suggest to group</button>}
                            </div>
                          ))}
                          {allInline.length > 3 && <p className="inline-count-note">Showing top 3 of {allInline.length} verified matches</p>}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              ))}
              {order?.order_id && (chatTrackedOrderId === order.order_id || messages.some(m => m.orderId === order.order_id)) && <div className="chat-live-tracker"><OrderTrackerCard order={order} compact /><button type="button" className="btn-ghost" onClick={() => setShowConfirm(true)}>Open full tracking</button></div>}
              {busy && <div className="chat-msg assistant"><span className="chat-mini-avatar" aria-hidden="true">G</span><div className="chat-bubble"><span className="typing-dots"><i /><i /><i /></span></div></div>}
            </div>
            {newReply && <button type="button" className="chat-new-reply" onClick={() => scrollChatToLatest('smooth')}>New reply ↓</button>}

            {voiceStatus === 'listening' && (
              <div className="voice-wave-box" aria-live="polite">
                <div className="voice-wave" aria-hidden="true"><span /><span /><span /><span /><span /></div>
                <small>{text || 'Listening… speak naturally, tap Stop when done.'}</small>
              </div>
            )}

            <div className="speech-row">
              <button type="button" aria-label={speaking ? 'Stop spoken summary' : 'Speak latest reply'} disabled={!speechSupported || speechMuted || busy} onClick={speakSummary}>{speaking ? 'Stop speaking' : 'Read reply aloud'}</button>
              <button type="button" aria-label={speechMuted ? 'Unmute spoken summaries' : 'Mute spoken summaries'} aria-pressed={speechMuted} disabled={!speechSupported} onClick={() => { stopSpeech(); setSpeechMuted(v => !v); }}>{speechMuted ? 'Unmute' : 'Mute'}</button>
              {!speechSupported && <small>Spoken summaries unavailable in this browser.</small>}
            </div>

            <form className="chat-input-bar" onSubmit={e => { e.preventDefault(); sendChat(); }}>
              <label htmlFor="prompt" className="sr-only">Tell Genie what you’d like</label>
              <input id="prompt" value={text} onChange={e => setText(e.target.value)} placeholder="Ask Genie anything…" />
              <button type="button" className={`chat-mic ${voiceStatus === 'listening' ? 'recording' : ''}`} aria-label={voiceSupported ? voiceStatus === 'listening' ? 'Stop recording' : 'Start voice input' : 'Voice input unavailable in this browser'} aria-pressed={voiceStatus === 'listening'} disabled={!voiceSupported || busy} onClick={toggleVoice}>
                {voiceStatus === 'listening' ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5" /></svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" x2="12" y1="19" y2="22" /></svg>
                )}
              </button>
              <button className="chat-send" aria-label="Send message" disabled={busy || !text.trim() || voiceStatus === 'listening'}>↑</button>
            </form>
            {voiceMessage && <small className="voice-hint">{voiceMessage}</small>}
          </aside>
        </>
      )}

      {/* Cart Drawer */}
      {cartOpen && (
        <>
          <button type="button" className="sheet-backdrop" aria-label="Close order summary" onClick={() => setCartOpen(false)} />
          <aside ref={cartPanelRef} id="mobile-cart-panel" className="tg-sheet" role="dialog" aria-modal="true" aria-label="Order summary">
            <div className="tg-sheet-head">
              <div><h3>Your Cart ({cartCount})</h3><small>{profile?.city || 'Simulated checkout'}</small></div>
              <button ref={cartCloseRef} type="button" className="icon-close" aria-label="Close order summary" onClick={() => setCartOpen(false)}>×</button>
            </div>
            {cart?.lines?.length ? (
              <>
                <div className="cart-lines">
                  {cart.lines.map(line => (
                    <div className="cart-item" key={line.dish_id}>
                      <div><b>{line.name || line.dish_id}</b><small>{line.restaurant_name || ''} · ₹{line.price_inr}</small></div>
                      <div className="qty-stepper">
                        <button type="button" aria-label="Decrease" onClick={() => editCartQty(line.dish_id, line.quantity - 1)}>−</button>
                        <span>{line.quantity}</span>
                        <button type="button" aria-label="Increase" onClick={() => editCartQty(line.dish_id, line.quantity + 1)}>+</button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="bill-box">
                  <div className="bill-row r0"><span>Item total</span><span>₹{cart.total_inr}</span></div>
                  <div className="bill-row r1"><span>Taxes &amp; delivery</span><span>₹0</span></div>
                  <div className="bill-row grand r2"><span>Grand total</span><span>₹{cart.total_inr}</span></div>
                </div>
                <div className="cart-foot">
                  {preview && (
                    <div className={`preview-card review-order ${preview.code === 'SECOND_CONFIRMATION_REQUIRED' ? 'high-value' : ''}`}>
                      <b>{preview.code === 'SECOND_CONFIRMATION_REQUIRED' ? 'High-value order: confirm again' : 'Review before you approve'}</b>
                      <div className="review-lines">{(preview.lines?.length ? preview.lines : cart.lines).map(line => <div key={line.dish_id}><span>{line.quantity} × {line.name}</span><strong>₹{line.price_inr * line.quantity}</strong></div>)}</div>
                      <div className="review-total"><span>Exact total</span><strong>₹{preview.total_inr}</strong></div>
                      <div className={`review-countdown ${preview.expires_at ? 'with-expiry' : ''}`} role={preview.expires_at ? 'timer' : 'note'} aria-label={preview.expires_at ? 'Time remaining to approve' : undefined} style={{ '--quote-progress': `${Math.min(100, quoteSeconds / 300 * 100)}%` }}>{!preview.expires_at ? 'Confirm promptly (up to 5 minutes)' : quoteSeconds > 0 ? `${Math.floor(quoteSeconds / 60)}:${String(quoteSeconds % 60).padStart(2, '0')} left to approve` : 'Quote expired — review again'}</div>
                      {(!preview.expires_at || quoteSeconds > 0) ? <>
                        <label className="review-slide">Slide to confirm
                          <input type="range" min="0" max="100" value={slidePosition} style={{ '--slide-progress': `${slidePosition}%` }} aria-label="Slide to confirm order" disabled={placingOrder} onChange={e => { const value = Number(e.target.value); setSlidePosition(value); if (value >= 99) placePreviewOrder(); }} />
                        </label>
                        <button type="button" className="cta-full review-confirm" disabled={placingOrder} onClick={placePreviewOrder}>Place order · ₹{preview.total_inr}</button>
                      </> : <button type="button" className="cta-full" onClick={async () => { try { setPreview(await api('/api/orders/preview', { method: 'POST', body: JSON.stringify({}) })); } catch (cause) { showToast(cause.message); } }}>Refresh review</button>}
                    </div>
                  )}
                  {!preview && (
                    <button type="button" className="cta-full" onClick={async () => { try { setPreview(await api('/api/orders/preview', { method: 'POST', body: JSON.stringify({}) })); } catch (e) { showToast(e.message); } }}>
                      Review your order · ₹{cart.total_inr}
                    </button>
                  )}
                  <small className="txt-center-xs">Simulated order — no payment or delivery.</small>
                </div>
              </>
            ) : (
              <div className="empty-box empty-cart-wrap">
                <div className="empty-icon" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" /><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" /></svg>
                </div>
                <h3>Your cart is empty</h3>
                <p>Add dishes from verified kitchens or ask Genie.</p>
              </div>
            )}
          </aside>
        </>
      )}

      {cartConflict && <>
        <button type="button" className="conflict-backdrop sheet-backdrop" aria-label="Keep current cart" onClick={() => setCartConflict(null)} />
        <div ref={conflictDialogRef} className="conflict-sheet modal-dialog modal-sm" role="dialog" aria-modal="true" aria-label="Choose a restaurant for your cart">
          <div className="tg-sheet-head"><h3>One kitchen at a time</h3><button type="button" className="icon-close" aria-label="Keep current cart" onClick={() => setCartConflict(null)}>×</button></div>
          <div className="modal-body">
            <p>Your cart has dishes from <strong>{cartConflict.original.lines?.[0]?.restaurant_name || 'another kitchen'}</strong>. Start a new cart with <strong>{cartConflict.targetRestaurant}</strong>?</p>
            <div className="conflict-dishes">
              {(cartConflict.original.lines ?? []).map(line => <div key={line.dish_id}><img src={getFoodImage(line.name, line.restaurant_name)} alt="" /><span>{line.quantity} × {line.name}</span></div>)}
              <div className="conflict-target"><img src={getFoodImage(cartConflict.targetDishName, cartConflict.targetRestaurant)} alt="" /><span>New: {cartConflict.targetDishName}</span></div>
            </div>
            <p className="muted-note">If the new dish cannot be added, we will check your cart and restore your items when it is safe to do so.</p>
            <div className="conflict-actions action-row">
              <button ref={conflictKeepRef} type="button" className="btn-ghost" disabled={replacingCart} onClick={() => setCartConflict(null)}>Keep my cart</button>
              <button type="button" className="btn-primary" disabled={replacingCart} onClick={replaceCartRestaurant}>{replacingCart ? 'Replacing…' : 'Replace cart'}</button>
            </div>
          </div>
        </div>
      </>}

      {/* Animated Live Order Tracking Overlay */}
      {showConfirm && order && (
        <div className="confirm-overlay" role="dialog" aria-modal="true" aria-label="Order confirmed">
          <div className="confirm-card confirm-card-wide">
            <h2>{order.status === 'DELIVERED' ? 'Order delivered!' : order.status === 'CANCELLED' ? 'Order cancelled' : 'Live order tracking'}</h2>
            <OrderTrackerCard order={order} />
            <p className="txt-muted-xs mt-8">Status: <strong>{order.status}</strong> · Reference {order.order_id}</p>
            <p className="txt-muted-xs mt-4">Simulated order — no payment or delivery.</p>
            <div className="confirm-actions">
              <button type="button" className="btn-ghost" onClick={async () => { try { setOrder(await api(`/api/orders/${order.order_id}`)); } catch (e) { showToast(e.message); } }}>Refresh tracking</button>
              {!['DELIVERED', 'CANCELLED'].includes(order.status) && (
                <button type="button" className="btn-ghost" onClick={async () => { try { setOrder(await api(`/api/orders/${order.order_id}/cancel`, { method: 'POST', body: JSON.stringify({}) })); } catch (e) { showToast(e.message); } }}>Cancel order</button>
              )}
              <button type="button" className="btn-primary" onClick={() => setShowConfirm(false)}>Minimize</button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Active Order Pill */}
      {!showConfirm && order && !['DELIVERED', 'CANCELLED'].includes(order.status) && (
        <button type="button" className="live-order-pill" onClick={() => setShowConfirm(true)}>
          <span className="ist-live-dot" aria-hidden="true" />
          <span>{order.status.replaceAll('_', ' ')}</span>
          <small>Track</small>
        </button>
      )}

      <AuthProfileModal
        key={`${authModalOpen ? 'open' : 'closed'}-${profile ? 'profile' : 'guest'}`}
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        profile={profile}
        authMode={authMode}
        onSignup={handleSignup}
        onLogin={handleLogin}
        onLogout={handleLogout}
        onSaveProfile={handleSaveProfile}
        onQuickDemo={() => startSession()}
      />
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
