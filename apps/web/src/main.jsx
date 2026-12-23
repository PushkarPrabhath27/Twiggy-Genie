import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API = import.meta.env.VITE_API_URL || '';
const ORDER_STEPS = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const VIZ_BAR_COUNT = 22;

const CATEGORIES = [
  { label: 'Spicy & Bold', sub: 'Under ₹300', badge: 'c1', glyph: '🔥', prompt: 'Spicy veg under ₹300, no peanuts, 30 min' },
  { label: 'Jain Friendly', sub: 'Pure verified', badge: 'c2', glyph: '🌿', prompt: 'Something Jain' },
  { label: 'Quick Bites', sub: 'Fast ETA', badge: 'c3', glyph: '⚡', prompt: 'Show me quick meals' },
  { label: 'Biryani', sub: 'Classic feasts', badge: 'c4', glyph: '🍛', prompt: 'chicken biryani for two' },
  { label: 'Sweet Treats', sub: 'Desserts', badge: 'c5', glyph: '🍮', prompt: 'a dessert under 150' },
  { label: 'Gluten Free', sub: 'Safe filtered', badge: 'c6', glyph: '✓', prompt: 'jain food, gluten free' },
];

const Icon = {
  Logo: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 11h16" />
      <path d="M6 11a6 6 0 0 1 12 0" />
      <path d="M12 5V3" />
      <path d="M7 15h10l-1 4H8l-1-4Z" />
    </svg>
  ),
  Pin: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  ChevronDown: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  ),
  Mic: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  ),
  Stop: () => (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2.5" />
    </svg>
  ),
  Send: () => (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 19V5" />
      <path d="m5 12 7-7 7 7" />
    </svg>
  ),
  Bag: () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  ),
};

function DietMark({ type }) {
  const kind = type === 'egg' ? 'egg' : type === 'nonveg' ? 'nonveg' : 'veg';
  const label = type === 'egg' ? 'Contains egg' : type === 'nonveg' ? 'Non-vegetarian' : 'Vegetarian';
  return <span className={`diet-mark ${kind}`} title={label} aria-label={label}><i /></span>;
}

function SpicePips({ level }) {
  if (!Number.isInteger(level)) return <span>Spice —</span>;
  return (
    <span className="spice-pips" aria-label={`Spice ${level} of 5`}>
      {[1, 2, 3, 4, 5].map(n => <i key={n} className={n <= level ? 'on' : ''} />)}
      <span>{level}/5</span>
    </span>
  );
}

function ToolTraceRail({ sequence, count }) {
  if (!Array.isArray(sequence) || !sequence.length) return null;
  const total = Number.isInteger(count) ? count : sequence.length;
  return (
    <details className="trace-rail">
      <summary>
        <span className="trace-dot" aria-hidden="true" />
        <span>Verified via {total} MCP {total === 1 ? 'call' : 'calls'} · {sequence[0].replaceAll('_', ' ')}</span>
      </summary>
      <div className="trace-steps">
        {sequence.map((tool, index) => <span className="trace-step" key={`${tool}-${index}`}>{tool}</span>)}
      </div>
    </details>
  );
}

function OrderStepper({ status }) {
  const cancelled = status === 'CANCELLED';
  const activeIndex = ORDER_STEPS.indexOf(status);
  return (
    <div className="status-stepper" aria-label={`Order status: ${status}`}>
      {ORDER_STEPS.map((step, index) => (
        <span
          key={step}
          className={`status-step ${cancelled ? 'cancelled' : index <= activeIndex ? 'done' : ''}`}
          title={step.replaceAll('_', ' ')}
        />
      ))}
    </div>
  );
}

/** ChatGPT/Gemini-style live audio visualizer shown while recording. */
function VoiceVisualizer({ transcript, levels, seconds }) {
  const mins = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, '0');
  const hasRealLevels = Array.isArray(levels) && levels.some(v => v > 0.05);
  return (
    <div className="voice-visualizer" aria-live="polite">
      <div className="viz-top">
        <span className="viz-live"><i className="viz-rec-dot" aria-hidden="true" />Listening live…</span>
        <span className="viz-timer">{mins}:{secs}</span>
      </div>
      <div className="viz-bars" aria-hidden="true">
        {Array.from({ length: VIZ_BAR_COUNT }).map((_, i) => {
          const h = hasRealLevels ? Math.round(8 + (levels[i] ?? 0) * 38) : undefined;
          const style = hasRealLevels
            ? { height: `${h}px`, animation: 'none' }
            : { height: `${14 + ((i * 11) % 28)}px`, animationDelay: `${(i % 7) * 0.11}s` };
          return <span className="viz-bar" key={i} style={style} />;
        })}
      </div>
      <p className="viz-transcript">
        {transcript ? transcript : <em>Speak naturally — I’ll keep listening until you tap Stop.</em>}
      </p>
    </div>
  );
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

function MatchFacts({ dish }) {
  const facts = dish.match_evidence;
  return (
    <div className="why-fit">
      <b>Why this fits</b>
      <span>{facts ? `${facts.city} · ${facts.restaurant_open ? 'Open' : 'Closed'} · ${facts.requested_diet}` : 'Verified catalogue result'} · {dish.prep_minutes}m prep + {dish.eta_minutes - dish.prep_minutes}m travel</span>
      <span>{facts?.requested_exclusions?.length ? `Excluded: ${facts.requested_exclusions.join(', ')} · ` : ''}{dish.allergens?.length ? `Lists: ${dish.allergens.join(', ')}` : 'No listed allergens'} · Cross-contact unknown</span>
    </div>
  );
}

function ResultCards({ results, onAdd, adding }) {
  const restaurants = results?.restaurants;
  if (!Array.isArray(restaurants)) return null;
  const dishes = restaurants.flatMap(restaurant => (restaurant.dishes || []).map(dish => ({ restaurant, dish })));
  if (!dishes.length) {
    return (
      <div className="no-match">
        <b>No verified match yet.</b>
        <span>Nothing was added to your cart. You can loosen a time or price limit, or search another way.</span>
      </div>
    );
  }
  return (
    <div className="result-list" aria-label="Matching meals">
      {dishes.slice(0, 3).map(({ restaurant, dish }, index) => {
        const id = dish.dish_id || dish.id;
        const tag = index === 0 ? 'Top Pick' : dish.jain_friendly ? 'Jain Safe' : dish.spice_level >= 4 ? 'Spicy' : 'Verified';
        return (
          <article className="result-card" key={id}>
            <div className={`dish-banner t${index % 3}`}>
              <div className="dish-banner-top">
                <span className="dish-tag">{tag}</span>
                <span className="dish-rating-pill">★ {dish.rating ?? restaurant.rating ?? '—'}</span>
              </div>
              <div className="dish-banner-bottom">
                <span className="dish-eta-pill">{dish.eta_minutes} min</span>
                <span className="dish-price-float">₹{dish.price_inr}</span>
              </div>
            </div>
            <div className="dish-body">
              <div className="result-rest">
                <DietMark type={dish.veg_type} />
                <span className="eyebrow">{restaurant.name} · {restaurant.id}</span>
              </div>
              <h3>{dish.name}</h3>
              <div className="result-facts">
                <span>{dish.veg_type === 'veg' ? 'Vegetarian' : dish.veg_type}{dish.jain_friendly ? ' · Jain' : ''}</span>
                <SpicePips level={dish.spice_level} />
              </div>
              <MatchFacts dish={dish} />
              <button className="add-result" disabled={adding === id} onClick={() => onAdd(dish)}>
                {adding === id ? 'Adding…' : `Add · ₹${dish.price_inr}`}
                <span>{id}</span>
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function ProfileEditor({ profile, onSave, onClose, inert }) {
  const [fields, setFields] = useState({
    city: profile.city,
    diet: profile.diet,
    allergens: (profile.allergens || []).join(', '),
    budget: profile.budget_inr == null ? '' : String(profile.budget_inr),
  });
  return (
    <form className="profile-editor" inert={inert} onSubmit={event => { event.preventDefault(); onSave(fields); }}>
      <div className="profile-editor-title">
        <div>
          <span className="eyebrow">Preferences</span>
          <h2>Update delivery & safety</h2>
        </div>
        <button type="button" onClick={onClose} aria-label="Close profile editor">×</button>
      </div>
      <div className="fields">
        <label>City<select value={fields.city} onChange={event => setFields({ ...fields, city: event.target.value })}>{['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'].map(city => <option key={city}>{city}</option>)}</select></label>
        <label>Diet<select value={fields.diet} onChange={event => setFields({ ...fields, diet: event.target.value })}>{['veg', 'jain', 'eggetarian', 'nonveg'].map(diet => <option key={diet} value={diet}>{diet[0].toUpperCase() + diet.slice(1)}</option>)}</select></label>
        <label>Excluded allergens<input value={fields.allergens} onChange={event => setFields({ ...fields, allergens: event.target.value })} /></label>
        <label>Budget in ₹<input inputMode="numeric" value={fields.budget} onChange={event => setFields({ ...fields, budget: event.target.value })} /></label>
      </div>
      <p>Changing these details invalidates any open order preview. Delivery uses an approximate city location.</p>
      <button className="start">Save preferences</button>
    </form>
  );
}

function GroupPanel({ api, onCartChanged, inert }) {
  const [group, setGroup] = useState(null);
  const [invite, setInvite] = useState('');
  const [showInvite, setShowInvite] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [dishId, setDishId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function run(action) {
    setBusy(true); setError(''); setNotice('');
    try { await action(); }
    catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }
  async function load(id) { setGroup(await api(`/api/groups/${id}`)); }
  return (
    <details className="group-panel" inert={inert}>
      <summary>
        <div className="group-summary-copy">
          Order together
          <span>Invite friends to suggest dishes</span>
        </div>
        <span className="group-chevron"><Icon.ChevronDown /></span>
      </summary>
      <div className="group-body">
        {!group ? (
          <div className="group-entry">
            <p>Each person joins with their own demo profile. Only the host can add suggestions to their cart and approve checkout.</p>
            <button type="button" disabled={busy} onClick={() => run(async () => { const created = await api('/api/groups', { method: 'POST', body: JSON.stringify({}) }); setInvite(created.invite_code); setShowInvite(false); await onCartChanged(); await load(created.group_id); })}>Start a group</button>
            <form onSubmit={event => { event.preventDefault(); run(async () => { const joined = await api('/api/groups/join', { method: 'POST', body: JSON.stringify({ invite_code: joinCode.trim() }) }); setInvite(''); setJoinCode(''); await onCartChanged(); await load(joined.group_id); }); }}>
              <label htmlFor="group-invite-input">Have an invite code?</label>
              <div>
                <input id="group-invite-input" value={joinCode} onChange={event => setJoinCode(event.target.value)} autoComplete="off" placeholder="Paste a private invite code" />
                <button disabled={busy || !joinCode.trim()}>Join</button>
              </div>
            </form>
          </div>
        ) : (
          <div className="group-active">
            <div className="group-meta">
              <strong>{group.role === 'host' ? 'Your group' : 'Joined group'}</strong>
              <span>{group.member_count} member{group.member_count === 1 ? '' : 's'} · {group.status}</span>
            </div>
            {group.role === 'host' && invite && group.status === 'open' && (
              <div className="group-invite">
                <button type="button" onClick={() => setShowInvite(value => !value)} aria-expanded={showInvite}>{showInvite ? 'Hide invite code' : 'Show invite code'}</button>
                {showInvite && (
                  <div>
                    <label htmlFor="group-invite-code">Private invite code</label>
                    <input id="group-invite-code" readOnly value={invite} onFocus={event => event.target.select()} />
                    <small>Share this code privately. It expires with the group.</small>
                  </div>
                )}
              </div>
            )}
            {group.status === 'open' && (
              <form className="group-suggest" onSubmit={event => { event.preventDefault(); run(async () => { await api(`/api/groups/${group.group_id}/proposals`, { method: 'POST', body: JSON.stringify({ dish_id: dishId.trim().toUpperCase(), quantity: Number(quantity) }) }); await onCartChanged(); setDishId(''); setQuantity(1); setNotice('Suggestion sent. The host must accept it before it reaches their cart.'); await load(group.group_id); }); }}>
                <label htmlFor="group-dish">Suggest a dish by its catalogue ID</label>
                <div>
                  <input id="group-dish" value={dishId} onChange={event => setDishId(event.target.value)} placeholder="D0001" pattern="[dD][0-9]{4}" required />
                  <label htmlFor="group-quantity">Qty</label>
                  <input id="group-quantity" type="number" min="1" max="10" value={quantity} onChange={event => setQuantity(event.target.value)} required />
                  <button disabled={busy}>Suggest</button>
                </div>
                <small>Find a dish ID on a meal card. Each participant’s diet and allergen rules apply; the host’s budget governs checkout.</small>
              </form>
            )}
            <div className="group-proposals">
              <b>Suggestions</b>
              {group.proposals?.length ? (
                <ul>
                  {group.proposals.map(proposal => (
                    <li key={proposal.id}>
                      <span>
                        <strong>{proposal.name} · {proposal.dish_id}</strong>
                        <small>Qty {proposal.quantity}{proposal.subtotal_inr != null ? ` · ₹${proposal.subtotal_inr}` : ''} · {proposal.status}{proposal.proposed_by_me === true ? ' · Your suggestion' : ''}</small>
                      </span>
                      {group.role === 'host' && group.status === 'open' && proposal.status === 'pending' && (
                        <button disabled={busy} onClick={() => run(async () => { await api(`/api/groups/${group.group_id}/proposals/${proposal.id}/accept`, { method: 'POST', body: JSON.stringify({}) }); await onCartChanged(); await load(group.group_id); setNotice('Suggestion added to your cart. Review it before checkout.'); })}>Add to my cart</button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p>No suggestions yet.</p>}
            </div>
            <div className="group-actions">
              <button disabled={busy} onClick={() => run(() => load(group.group_id))}>Refresh suggestions</button>
              {group.role === 'host' && group.status === 'open' && (
                <button disabled={busy} onClick={() => run(async () => { await api(`/api/groups/${group.group_id}/close`, { method: 'POST', body: JSON.stringify({}) }); setInvite(''); await onCartChanged(); await load(group.group_id); })}>Stop new suggestions</button>
              )}
            </div>
            {group.status === 'closed' && group.role === 'host' && <p>Accepted dishes remain in your cart. Review them before checkout.</p>}
          </div>
        )}
        {error && <p role="alert" className="error">{error}</p>}
        {notice && <p role="status" className="group-notice">{notice}</p>}
      </div>
    </details>
  );
}

function App() {
  const [token, setToken] = useState('');
  const [profile, setProfile] = useState(null);
  const [cart, setCart] = useState(null);
  const [preview, setPreview] = useState(null);
  const [order, setOrder] = useState(null);
  const [form, setForm] = useState({ city: 'Bengaluru', diet: 'veg', allergens: 'peanut', budget: '500' });
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([{ role: 'assistant', text: 'Namaste! Tell me what sounds good. I’ll check the menu against your preferences and show you why it fits.' }]);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('idle');
  const [voiceMessage, setVoiceMessage] = useState('');
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [vizLevels, setVizLevels] = useState([]);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechMuted, setSpeechMuted] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const recognitionRef = useRef(null);
  const voiceUserStoppedRef = useRef(false);
  const voiceBaseTextRef = useRef('');
  const voiceFinalRef = useRef('');
  const voiceErrorRef = useRef(false);
  const audioCtxRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const rafRef = useRef(null);
  const cartTriggerRef = useRef(null);
  const cartCloseRef = useRef(null);
  const cartPanelRef = useRef(null);

  function stopVisualizerAudio() {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    mediaStreamRef.current?.getTracks().forEach(track => track.stop());
    mediaStreamRef.current = null;
    if (audioCtxRef.current) { audioCtxRef.current.close().catch(() => {}); audioCtxRef.current = null; }
    setVizLevels([]);
  }

  async function startVisualizerAudio() {
    if (!navigator.mediaDevices?.getUserMedia || !(window.AudioContext || window.webkitAudioContext)) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (voiceUserStoppedRef.current) { stream.getTracks().forEach(t => t.stop()); return; }
      mediaStreamRef.current = stream;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const bins = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!audioCtxRef.current) return;
        analyser.getByteFrequencyData(bins);
        const next = Array.from({ length: VIZ_BAR_COUNT }, (_, i) => {
          const idx = Math.floor((i / VIZ_BAR_COUNT) * bins.length);
          return bins[idx] / 255;
        });
        setVizLevels(next);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      /* Gracefully fall back to CSS equalizer animation. */
    }
  }

  useEffect(() => {
    setVoiceSupported(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition));
    setSpeechSupported(Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance));
    return () => {
      voiceUserStoppedRef.current = true;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
      stopVisualizerAudio();
      window.speechSynthesis?.cancel();
    };
  }, []);

  useEffect(() => {
    if (voiceStatus !== 'listening') { setVoiceSeconds(0); return; }
    const timer = setInterval(() => setVoiceSeconds(s => s + 1), 1000);
    return () => clearInterval(timer);
  }, [voiceStatus]);

  function stopSpeech() { window.speechSynthesis?.cancel(); setSpeaking(false); }
  function stopVoiceSession(message = 'Recording stopped. Review the text before sending.') {
    voiceUserStoppedRef.current = true;
    const active = recognitionRef.current;
    recognitionRef.current = null;
    try { active?.stop(); } catch { /* Already stopped. */ }
    stopVisualizerAudio();
    setVoiceStatus('review');
    setVoiceMessage(message);
  }

  function speakSummary() {
    if (!speechSupported || speechMuted) return;
    if (speaking) { stopSpeech(); return; }
    if (voiceStatus === 'listening') stopVoiceSession();
    const latest = [...messages].reverse().find(message => message.role === 'assistant' && message.text)?.text;
    if (!latest) return;
    stopSpeech();
    const utterance = new window.SpeechSynthesisUtterance(latest.slice(0, 350));
    utterance.lang = 'en-IN';
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    try { window.speechSynthesis.speak(utterance); setSpeaking(true); }
    catch { setSpeaking(false); setVoiceMessage('Spoken summary could not start. The text reply is available above.'); }
  }

  useEffect(() => {
    if (cartOpen && voiceStatus === 'listening') stopVoiceSession();
  }, [cartOpen, voiceStatus]);

  function toggleVoice() {
    if (voiceStatus === 'listening') {
      stopVoiceSession('Voice text is ready. Review and edit it before sending.');
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    stopSpeech();
    voiceUserStoppedRef.current = true;
    const previous = recognitionRef.current;
    recognitionRef.current = null;
    try { previous?.abort(); } catch { /* Already stopped. */ }
    stopVisualizerAudio();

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
      const finals = [];
      const interims = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        const piece = (result?.[0]?.transcript || '').trim();
        if (!piece) continue;
        if (result.isFinal === false) interims.push(piece);
        else finals.push(piece);
      }
      const finalText = finals.join(' ').trim();
      const interimText = interims.join(' ').trim();
      const sessionText = [finalText, interimText].filter(Boolean).join(' ').trim();
      if (!sessionText || sessionText === lastSessionText) return;
      lastSessionText = sessionText;
      if (finalText) voiceFinalRef.current = finalText;
      const combined = [voiceBaseTextRef.current, sessionText].filter(Boolean).join(' ').trim();
      setText(combined);
      setVoiceMessage('Listening… keep speaking, or tap Stop recording when done.');
    };
    recognition.onerror = event => {
      if (recognitionRef.current !== recognition || event.error === 'aborted') return;
      const code = event.error;
      if (code === 'no-speech') return;
      voiceErrorRef.current = true;
      stopVisualizerAudio();
      setVoiceStatus('error');
      if (code === 'not-allowed' || code === 'service-not-allowed') setVoiceMessage('Microphone access was denied. Allow it in your browser or type your request.');
      else if (code === 'audio-capture') setVoiceMessage('No microphone was found. Connect one or type your request.');
      else if (code === 'network') setVoiceMessage('Voice service is unavailable in this browser (network error). Try Chrome or Edge, or type your request.');
      else setVoiceMessage(`Voice input stopped (${code || 'unknown'}). Please try again or type your request.`);
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      if (!voiceUserStoppedRef.current && !voiceErrorRef.current) {
        voiceBaseTextRef.current = [voiceBaseTextRef.current, voiceFinalRef.current].filter(Boolean).join(' ').trim();
        voiceFinalRef.current = '';
        lastSessionText = '';
        try {
          recognition.start();
          return;
        } catch {
          // Fall through if browser blocks restart.
        }
      }
      recognitionRef.current = null;
      stopVisualizerAudio();
      if (!voiceErrorRef.current) {
        setVoiceStatus('review');
        setVoiceMessage(voiceBaseTextRef.current || text.trim() ? 'Voice text is ready. Review and edit it before sending.' : 'No words were captured. Try again or type your request.');
      }
    };
    try {
      recognition.start();
      setVoiceStatus('listening');
      setVoiceMessage('Listening… keep speaking, or tap Stop recording when done.');
      startVisualizerAudio();
    } catch {
      recognitionRef.current = null;
      stopVisualizerAudio();
      setVoiceStatus('error');
      setVoiceMessage('Voice input could not start. Please type your request.');
    }
  }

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
    const closeOnEscape = event => {
      if (event.key === 'Escape') setCartOpen(false);
      if (mobile && event.key === 'Tab') {
        const focusable = [...cartPanelRef.current.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled])')];
        const first = focusable[0], last = focusable.at(-1);
        if (!first) return;
        if (event.shiftKey && (document.activeElement === first || !cartPanelRef.current.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || !cartPanelRef.current.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => { window.removeEventListener('keydown', closeOnEscape); if (mobile) cartTriggerRef.current?.focus(); };
  }, [cartOpen]);

  useEffect(() => {
    if (!token || !order?.order_id || ['DELIVERED', 'CANCELLED'].includes(order.status)) return;
    const orderId = order.order_id;
    const timer = setInterval(async () => {
      try {
        const response = await fetch(`${API}/api/orders/${orderId}`, { headers: { Authorization: `Bearer ${token}` } });
        if (!response.ok) return;
        const current = await response.json();
        setOrder(previous => previous?.order_id === orderId ? current : previous);
      } catch { /* Keep the last known state. */ }
    }, 2500);
    return () => clearInterval(timer);
  }, [token, order?.order_id, order?.status]);

  async function api(path, init = {}) {
    const response = await fetch(`${API}${path}`, { ...init, headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.message || `${path} failed (${response.status})`);
    return data;
  }

  async function startSession(event) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      const created = await fetch(`${API}/api/eval/token`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ diet: form.diet, allergens: form.allergens.split(',').map(x => x.trim()).filter(Boolean), city: form.city, ...(form.budget.trim() ? { budget: Number(form.budget) } : {}) }) });
      const data = await created.json();
      if (!created.ok || !data.token) throw new Error(data.message || `Profile could not be created (${created.status})`);
      setToken(data.token);
      const headers = { Authorization: `Bearer ${data.token}` };
      const [p, c] = await Promise.all([fetch(`${API}/api/profile`, { headers }), fetch(`${API}/api/cart`, { headers })]);
      if (!p.ok || !c.ok) throw new Error('Profile was created, but the session could not load. Please create a fresh profile.');
      setProfile(await p.json()); setCart(await c.json());
    } catch (e) { setError(e.message.includes('Failed to fetch') ? 'Can’t reach Twiggy Genie yet. Start the API and try again.' : e.message); }
    finally { setBusy(false); }
  }

  async function refreshCart() { const next = await api('/api/cart'); setCart(next); setPreview(null); }
  async function saveProfile(fields) {
    setError('');
    if (fields.budget.trim() && !/^\d+$/.test(fields.budget.trim())) { setError('Enter a whole-number budget.'); return; }
    try {
      const updated = await api('/api/profile', { method: 'PATCH', body: JSON.stringify({ city: fields.city, diet: fields.diet, allergens: fields.allergens.split(',').map(item => item.trim()).filter(Boolean), budget_inr: fields.budget.trim() ? Number(fields.budget) : null }) });
      setProfile(updated); setEditingProfile(false); await refreshCart();
      setMessages(messages => [...messages, { role: 'assistant', text: 'Preferences updated. I’ll check the new details before another checkout.' }]);
    } catch (cause) { setError(cause.message); }
  }

  async function addDish(dish) {
    const dishId = dish.dish_id || dish.id;
    setAdding(dishId); setError('');
    try {
      const next = await api('/api/cart', { method: 'POST', body: JSON.stringify({ dish_id: dishId, quantity: 1, expected_cart_version: cart?.cart_version }) });
      setCart(next); setPreview(null); setCartOpen(window.matchMedia('(max-width: 760px)').matches);
    } catch (e) { setError(`${e.message} Your current cart was kept.`); }
    finally { setAdding(''); }
  }

  async function send(value = text) {
    const input = value.trim(); if (!input || busy || voiceStatus === 'listening') return;
    stopSpeech();
    setMessages(m => [...m, { role: 'user', text: input }]); setText(''); setError(''); setBusy(true);
    let messageId;
    try {
      if (!token) throw new Error('Create a demo profile before starting a conversation.');
      messageId = crypto.randomUUID();
      setMessages(m => [...m, { id: messageId, role: 'assistant', text: '' }]);
      const response = await fetch(`${API}/api/chat/stream`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ text: input, turn_id: crypto.randomUUID() }) });
      if (!response.ok) throw new Error(`Genie is unavailable (${response.status}). Your cart has not changed.`);
      let data;
      await readChatStream(response, (event, payload) => {
        if (event === 'delta') setMessages(m => m.map(item => item.id === messageId ? { ...item, text: item.text + payload.text } : item));
        if (event === 'result') {
          data = payload;
          setMessages(m => m.map(item => item.id === messageId ? {
            ...item,
            text: payload.reply ?? 'I checked the request.',
            evidence: payload.evidence,
            action: payload.action,
            results: payload.results,
            toolSequence: payload.tool_sequence,
            toolCalls: payload.tool_calls,
          } : item));
        }
        if (event === 'error') throw new Error(payload.message || 'Genie could not complete this request.');
      });
      if (!data) throw new Error('Genie stopped before completing the reply.');
      if (data.cart) { setCart(data.cart); setPreview(null); if (data.cart.lines?.length) setCartOpen(window.matchMedia('(max-width: 760px)').matches); }
      if (data.preview?.confirmation_id) setPreview(data.preview);
      if (data.order) { setOrder(data.order); await refreshCart(); }
      else if (!data.cart) await refreshCart();
    } catch (e) {
      if (messageId) setMessages(m => m.filter(item => item.id !== messageId));
      setError(e.message.includes('Failed to fetch') ? 'Can’t reach Twiggy Genie yet. Check that the local API is running, then try again.' : e.message);
    } finally { setBusy(false); }
  }

  return (
    <main className="shell">
      <header inert={cartOpen || undefined}>
        <div className="brand">
          <span className="mark"><Icon.Logo /></span>
          <span>
            <b>twiggy genie</b>
            <small>verified Indian food ordering</small>
          </span>
        </div>
        {profile && (
          <button className="location" aria-label="Edit delivery location" onClick={() => setEditingProfile(open => !open)}>
            <span className="location-pin"><Icon.Pin /></span>
            <span>{profile.city || form.city}</span>
            <span className="location-diet">{profile.diet}</span>
            <span className="location-caret"><Icon.ChevronDown /></span>
          </button>
        )}
        <button className="profile" aria-label={profile ? 'Edit profile' : 'Guest'} aria-expanded={profile ? editingProfile : undefined} disabled={!profile} onClick={() => setEditingProfile(open => !open)}>
          {profile ? 'P' : '·'}
        </button>
      </header>

      <section className="hero-band" inert={cartOpen || undefined}>
        <div className="hero-inner">
          <span className="hero-pill"><i className="hero-pill-dot" aria-hidden="true" />120 Restaurants · 3,000 Verified Dishes · Live MCP</span>
          <h1>Cravings, <em>verified & delivered.</em></h1>
          <p>Order in English, Hinglish, or live voice. Every dish is checked against your diet, allergies, spice preference, and budget before checkout.</p>
          <div className="category-strip" aria-label="Quick categories">
            {CATEGORIES.map(cat => (
              <button type="button" className="cat-tile" key={cat.label} onClick={() => send(cat.prompt)}>
                <span className={`cat-badge ${cat.badge}`} aria-hidden="true">{cat.glyph}</span>
                <span>{cat.label}</span>
                <small>{cat.sub}</small>
              </button>
            ))}
          </div>
        </div>
      </section>

      {profile && editingProfile && <ProfileEditor profile={profile} onSave={saveProfile} onClose={() => setEditingProfile(false)} inert={cartOpen || undefined} />}

      {!profile && (
        <form className="onboarding" inert={cartOpen || undefined} onSubmit={startSession}>
          <span className="eyebrow">Personalize your search</span>
          <h2>A few details, then we’ll find your meal.</h2>
          <div className="fields">
            <label>City<select value={form.city} onChange={e => setForm({ ...form, city: e.target.value })}>{['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'].map(c => <option key={c}>{c}</option>)}</select></label>
            <label>Diet<select value={form.diet} onChange={e => setForm({ ...form, diet: e.target.value })}>{['veg', 'jain', 'eggetarian', 'nonveg'].map(c => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</select></label>
            <label>Allergies <small>(comma separated; blank = none)</small><input value={form.allergens} onChange={e => setForm({ ...form, allergens: e.target.value })} /></label>
            <label>Budget <small>(₹)</small><input inputMode="numeric" value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })} /></label>
          </div>
          <button className="start" disabled={busy}>Create a demo profile</button>
          <small>Simulated ordering only. No payment or delivery.</small>
        </form>
      )}

      {profile && <GroupPanel api={api} onCartChanged={refreshCart} inert={cartOpen || undefined} />}

      <div className="layout">
        <section className="conversation" inert={cartOpen || undefined} aria-label="Genie conversation">
          <div className="messages" aria-live="polite">
            {messages.map((m, i) => (
              <article key={i} className={`message ${m.role}`}>
                {m.role === 'assistant' && <span className="avatar">t</span>}
                <div className="message-body">
                  <div className="bubble">{m.text}</div>
                  {m.toolSequence?.length > 0 && <ToolTraceRail sequence={m.toolSequence} count={m.toolCalls} />}
                  {m.evidence && <div className="evidence"><b>Why this fits</b><span>{m.evidence}</span></div>}
                  {m.results && <ResultCards results={m.results} onAdd={addDish} adding={adding} />}
                </div>
              </article>
            ))}
            {busy && <div className="thinking"><span className="thinking-bar" aria-hidden="true" /><span>Checking verified menus…</span></div>}
          </div>

          <div className="composer-dock">
            {voiceStatus === 'listening' && <VoiceVisualizer transcript={text} levels={vizLevels} seconds={voiceSeconds} />}

            <div className="speech-controls">
              <button type="button" aria-label={speaking ? 'Stop spoken summary' : 'Speak latest reply'} disabled={!speechSupported || speechMuted || busy} onClick={speakSummary}>
                {speaking ? 'Stop speaking' : 'Read reply aloud'}
              </button>
              <button type="button" aria-label={speechMuted ? 'Unmute spoken summaries' : 'Mute spoken summaries'} aria-pressed={speechMuted} disabled={!speechSupported} onClick={() => { stopSpeech(); setSpeechMuted(value => !value); }}>
                {speechMuted ? 'Unmute' : 'Mute'}
              </button>
              {!speechSupported && <small>Spoken summaries unavailable in this browser.</small>}
            </div>

            {error && <p role="alert" className="error">{error}</p>}

            <form className="composer" onSubmit={e => { e.preventDefault(); send(); }}>
              <label className="sr-only" htmlFor="prompt">Tell Genie what you’d like</label>
              <input id="prompt" value={text} onChange={e => setText(e.target.value)} placeholder="Ask in English, Hinglish, or tap the mic…" />
              <button
                type="button"
                className={`voice-button ${voiceStatus === 'listening' ? 'recording' : ''}`}
                aria-label={voiceSupported ? voiceStatus === 'listening' ? 'Stop recording' : 'Start voice input' : 'Voice input unavailable in this browser'}
                aria-pressed={voiceStatus === 'listening'}
                disabled={!voiceSupported || busy}
                onClick={toggleVoice}
              >
                {voiceStatus === 'listening' ? <Icon.Stop /> : <Icon.Mic />}
              </button>
              <button aria-label="Send message" disabled={busy || !text.trim() || voiceStatus === 'listening'}>
                <Icon.Send />
              </button>
            </form>
            {voiceMessage && <p className="voice-status" role="status">{voiceMessage}</p>}
            <p className="footnote">Simulated ordering · no payments or deliveries</p>
          </div>
        </section>

        <button ref={cartTriggerRef} inert={cartOpen || undefined} className="mobile-cart-trigger" aria-controls="mobile-cart-panel" aria-expanded={cartOpen} onClick={() => setCartOpen(true)}>
          <span>View order · {cart?.lines?.length || 0} item{cart?.lines?.length === 1 ? '' : 's'}</span>
          <strong className="tabular">{cart?.lines?.length ? `₹${cart.total_inr}` : 'Open'}</strong>
        </button>

        {cartOpen && <button className="cart-backdrop" aria-label="Close order summary" onClick={() => setCartOpen(false)} />}

        <aside ref={cartPanelRef} role={cartOpen ? 'dialog' : undefined} aria-modal={cartOpen ? 'true' : undefined} id="mobile-cart-panel" className={`order ${cartOpen ? 'open' : ''}`} aria-label="Order summary">
          <div className="order-top">
            <span className="eyebrow">Your order</span>
            <span className="count">{cart?.lines?.length || 0}</span>
            <button ref={cartCloseRef} className="mobile-cart-close" aria-label="Close order summary" onClick={() => setCartOpen(false)}>×</button>
          </div>
          <div className="order-body">
            {cart?.lines?.length ? (
              <>
                <div className="cart-lines">
                  {cart.lines.map(line => (
                    <div className="cart-line" key={line.dish_id}>
                      <div>
                        <b>{line.name || line.dish_id}</b>
                        <small>{line.restaurant_name || ''} · Qty {line.quantity}</small>
                      </div>
                      <strong>₹{line.price_inr * line.quantity}</strong>
                    </div>
                  ))}
                </div>
                <div className="cart-total">
                  <b>Total</b>
                  <b>₹{cart.total_inr}</b>
                  <small>ETA {cart.eta_minutes} min</small>
                </div>
                {cart.blockers?.length > 0 && <p role="alert" className="error">{cart.blockers.join(', ')}</p>}
                <button className="checkout active" disabled={!token || busy} onClick={async () => { try { setPreview(await api('/api/orders/preview', { method: 'POST', body: JSON.stringify({}) })); } catch (e) { setError(e.message); } }}>
                  Preview order <span>₹{cart.total_inr}</span>
                </button>
                {preview && (
                  <div className={`preview ${preview.code === 'SECOND_CONFIRMATION_REQUIRED' ? 'high-value' : ''}`}>
                    <b>{preview.code === 'SECOND_CONFIRMATION_REQUIRED' ? 'High-value order: confirm again' : 'Review before you approve'}</b>
                    <small>{preview.expires_at ? `Expires ${new Date(preview.expires_at).toLocaleTimeString()}` : 'Second approval required above ₹2,000'}</small>
                    <button className="checkout active" onClick={async () => { try { const result = await api('/api/orders', { method: 'POST', body: JSON.stringify({ confirmation_id: preview.confirmation_id }) }); if (result.code === 'SECOND_CONFIRMATION_REQUIRED') { setPreview(result); return; } setOrder(result); setPreview(null); await refreshCart(); } catch (e) { setError(e.message); } }}>
                      Place order · ₹{preview.total_inr}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="empty-state">
                <div className="empty-icon"><Icon.Bag /></div>
                <h2>Your tray is empty</h2>
                <p>Tap a category above or tell Genie what you’re craving. Verified picks land here.</p>
                <div className="promise">
                  <span className="promise-dot" aria-hidden="true" />
                  <div>
                    <b>Safety verified</b>
                    <small>Diet, allergens, and budget are enforced server-side.</small>
                  </div>
                </div>
              </div>
            )}

            {order && (
              <div className="tracking">
                <b>Order {order.order_id}</b>
                <small>Status: {order.status}</small>
                <OrderStepper status={order.status} />
                <div className="tracking-actions">
                  <button onClick={async () => { try { setOrder(await api(`/api/orders/${order.order_id}`)); } catch (e) { setError(e.message); } }}>Refresh tracking</button>
                  <button onClick={async () => { try { setOrder(await api(`/api/orders/${order.order_id}/cancel`, { method: 'POST', body: JSON.stringify({}) })); } catch (e) { setError(e.message); } }}>Cancel order</button>
                </div>
              </div>
            )}
            <small className="tiny">No fees added · simulated checkout</small>
          </div>
        </aside>
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
