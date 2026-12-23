import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const API = import.meta.env.VITE_API_URL || '';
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
  return <div className="why-fit"><b>Why this fits</b><span>{facts ? `${facts.city} · ${facts.restaurant_open ? 'Open' : 'Closed'} · ${facts.requested_diet} request` : 'Catalogue result'}</span><span>₹{facts?.total_for_quantity_inr ?? dish.price_inr}{facts?.max_price_inr != null ? ` ≤ ₹${facts.max_price_inr} limit` : ''} · {dish.eta_minutes} min ETA{facts?.max_eta_minutes != null ? ` ≤ ${facts.max_eta_minutes} min limit` : ''}</span><span>{dish.prep_minutes} min prep + {dish.eta_minutes - dish.prep_minutes} min estimated travel · Spice {dish.spice_level ?? 'unknown'}/5</span><span>{facts?.requested_exclusions?.length ? `Excluded: ${facts.requested_exclusions.join(', ')}. ` : ''}{dish.allergens?.length ? `Catalogue lists: ${dish.allergens.join(', ')}` : 'No allergens listed in the catalogue'} · Kitchen cross-contact unknown</span></div>;
}
function ResultCards({ results, onAdd, adding }) {
  const restaurants = results?.restaurants;
  if (!Array.isArray(restaurants)) return null;
  const dishes = restaurants.flatMap(restaurant => (restaurant.dishes || []).map(dish => ({ restaurant, dish })));
  if (!dishes.length) return <div className="no-match"><b>No verified match yet.</b><span>Nothing was added to your cart. You can loosen a time or price limit, or ask me to search another way.</span></div>;
  return <div className="result-list" aria-label="Matching meals">{dishes.slice(0, 3).map(({ restaurant, dish }) => <article className="result-card" key={dish.dish_id || dish.id}><div className="result-top"><span className="eyebrow">{restaurant.name} · {restaurant.id}</span><span className="result-rating">★ {dish.rating ?? restaurant.rating ?? '—'}</span></div><h3>{dish.name}</h3><div className="result-facts"><b>₹{dish.price_inr}</b><span>{dish.eta_minutes} min</span><span>{dish.veg_type === 'veg' ? 'Vegetarian' : dish.veg_type}</span><span>Spice {dish.spice_level ?? '—'}/5</span></div><MatchFacts dish={dish}/><button className="add-result" disabled={adding === (dish.dish_id || dish.id)} onClick={() => onAdd(dish)}>{adding === (dish.dish_id || dish.id) ? 'Adding…' : `Add · ₹${dish.price_inr}`} <span>Dish {dish.dish_id || dish.id}</span></button></article>)}</div>;
}
function ProfileEditor({ profile, onSave, onClose, inert }) {
  const [fields, setFields] = useState({ city: profile.city, diet: profile.diet, allergens: (profile.allergens || []).join(', '), budget: profile.budget_inr == null ? '' : String(profile.budget_inr) });
  return <form className="profile-editor" inert={inert} onSubmit={event => { event.preventDefault(); onSave(fields); }}>
    <div className="profile-editor-title"><div><span className="eyebrow">YOUR PREFERENCES</span><h2>Make this meal fit.</h2></div><button type="button" onClick={onClose} aria-label="Close profile editor">×</button></div>
    <div className="fields"><label>City<select value={fields.city} onChange={event => setFields({ ...fields, city: event.target.value })}>{['Bengaluru','Mumbai','Delhi','Hyderabad','Chennai','Pune'].map(city => <option key={city}>{city}</option>)}</select></label><label>Diet<select value={fields.diet} onChange={event => setFields({ ...fields, diet: event.target.value })}>{['veg','jain','eggetarian','nonveg'].map(diet => <option key={diet} value={diet}>{diet[0].toUpperCase()+diet.slice(1)}</option>)}</select></label><label>Excluded allergens<input value={fields.allergens} onChange={event => setFields({ ...fields, allergens: event.target.value })} /></label><label>Budget in ₹<input inputMode="numeric" value={fields.budget} onChange={event => setFields({ ...fields, budget: event.target.value })} /></label></div>
    <p>Changing these details invalidates any open order preview. Delivery uses an approximate city location.</p><button className="start">Save preferences</button>
  </form>;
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
  return <details className="group-panel" inert={inert}>
    <summary>Order together <span>Invite friends to suggest dishes</span></summary>
    <div className="group-body">
      {!group ? <div className="group-entry"><p>Each person joins with their own demo profile. Only the host can add suggestions to their cart and approve checkout.</p><button type="button" disabled={busy} onClick={() => run(async () => { const created = await api('/api/groups', { method: 'POST', body: JSON.stringify({}) }); setInvite(created.invite_code); setShowInvite(false); await onCartChanged(); await load(created.group_id); })}>Start a group</button><form onSubmit={event => { event.preventDefault(); run(async () => { const joined = await api('/api/groups/join', { method: 'POST', body: JSON.stringify({ invite_code: joinCode.trim() }) }); setInvite(''); setJoinCode(''); await onCartChanged(); await load(joined.group_id); }); }}><label htmlFor="group-invite-input">Have an invite code?</label><div><input id="group-invite-input" value={joinCode} onChange={event => setJoinCode(event.target.value)} autoComplete="off" placeholder="Paste a private invite code"/><button disabled={busy || !joinCode.trim()}>Join</button></div></form></div> : <div className="group-active">
        <div className="group-meta"><strong>{group.role === 'host' ? 'Your group' : 'Joined group'}</strong><span>{group.member_count} member{group.member_count === 1 ? '' : 's'} · {group.status}</span></div>
        {group.role === 'host' && invite && group.status === 'open' && <div className="group-invite"><button type="button" onClick={() => setShowInvite(value => !value)} aria-expanded={showInvite}>{showInvite ? 'Hide invite code' : 'Show invite code'}</button>{showInvite && <div><label htmlFor="group-invite-code">Private invite code</label><input id="group-invite-code" readOnly value={invite} onFocus={event => event.target.select()}/><small>Share this code privately. It expires with the group.</small></div>}</div>}
        {group.status === 'open' && <form className="group-suggest" onSubmit={event => { event.preventDefault(); run(async () => { await api(`/api/groups/${group.group_id}/proposals`, { method: 'POST', body: JSON.stringify({ dish_id: dishId.trim().toUpperCase(), quantity: Number(quantity) }) }); await onCartChanged(); setDishId(''); setQuantity(1); setNotice('Suggestion sent. The host must accept it before it reaches their cart.'); await load(group.group_id); }); }}><label htmlFor="group-dish">Suggest a dish by its catalogue ID</label><div><input id="group-dish" value={dishId} onChange={event => setDishId(event.target.value)} placeholder="D0001" pattern="[dD][0-9]{4}" required/><label htmlFor="group-quantity">Qty</label><input id="group-quantity" type="number" min="1" max="10" value={quantity} onChange={event => setQuantity(event.target.value)} required/><button disabled={busy}>Suggest</button></div><small>Find a dish ID on a meal card. Each participant’s diet and allergen rules apply; the host’s budget governs checkout.</small></form>}
        <div className="group-proposals"><b>Suggestions</b>{group.proposals?.length ? <ul>{group.proposals.map(proposal => <li key={proposal.id}><span><strong>{proposal.name} · {proposal.dish_id}</strong><small>Qty {proposal.quantity}{proposal.subtotal_inr != null ? ` · ₹${proposal.subtotal_inr}` : ''} · {proposal.status}{proposal.proposed_by_me === true ? ' · Your suggestion' : ''}</small></span>{group.role === 'host' && group.status === 'open' && proposal.status === 'pending' && <button disabled={busy} onClick={() => run(async () => { await api(`/api/groups/${group.group_id}/proposals/${proposal.id}/accept`, { method: 'POST', body: JSON.stringify({}) }); await onCartChanged(); await load(group.group_id); setNotice('Suggestion added to your cart. Review it before checkout.'); })}>Add to my cart</button>}</li>)}</ul> : <p>No suggestions yet.</p>}</div>
        <div className="group-actions"><button disabled={busy} onClick={() => run(() => load(group.group_id))}>Refresh suggestions</button>{group.role === 'host' && group.status === 'open' && <button disabled={busy} onClick={() => run(async () => { await api(`/api/groups/${group.group_id}/close`, { method: 'POST', body: JSON.stringify({}) }); setInvite(''); await onCartChanged(); await load(group.group_id); })}>Stop new suggestions</button>}</div>{group.status === 'closed' && group.role === 'host' && <p>Accepted dishes remain in your cart. Review them before checkout.</p>}
      </div>}
      {error && <p role="alert" className="error">{error}</p>}{notice && <p role="status" className="group-notice">{notice}</p>}
    </div>
  </details>;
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
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechMuted, setSpeechMuted] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef(null);
  const cartTriggerRef = useRef(null);
  const cartCloseRef = useRef(null);
  const cartPanelRef = useRef(null);
  useEffect(() => {
    setVoiceSupported(Boolean(window.SpeechRecognition || window.webkitSpeechRecognition));
    setSpeechSupported(Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance));
    return () => { recognitionRef.current?.abort(); recognitionRef.current = null; window.speechSynthesis?.cancel(); };
  }, []);
  function stopSpeech() { window.speechSynthesis?.cancel(); setSpeaking(false); }
  function speakSummary() {
    if (!speechSupported || speechMuted) return;
    if (speaking) { stopSpeech(); return; }
    if (voiceStatus === 'listening') {
      recognitionRef.current?.stop();
      setVoiceStatus('review');
      setVoiceMessage('Recording stopped. Review the text before sending.');
    }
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
    if (cartOpen && voiceStatus === 'listening') {
      recognitionRef.current?.stop();
      setVoiceStatus('review');
      setVoiceMessage('Recording stopped. Review the text before sending.');
    }
  }, [cartOpen, voiceStatus]);
  function toggleVoice() {
    if (voiceStatus === 'listening') {
      recognitionRef.current?.stop();
      setVoiceStatus('review');
      setVoiceMessage('Recording stopped. Review the text before sending.');
      return;
    }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) return;
    stopSpeech();
    recognitionRef.current?.abort();
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = 'en-IN';
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    let acceptedResult = false;
    recognition.onresult = event => {
      if (acceptedResult || recognitionRef.current !== recognition) return;
      const spoken = Array.from(event.results).map(result => result[0]?.transcript || '').join(' ').trim();
      acceptedResult = true;
      if (spoken) setText(current => current.trim() ? `${current.trim()} ${spoken}` : spoken);
      setVoiceStatus('review');
      setVoiceMessage(spoken ? 'Voice text is ready. Review and edit it before sending.' : 'No words were captured. Try again or type your request.');
    };
    recognition.onerror = event => {
      setVoiceStatus('error');
      setVoiceMessage(event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'Microphone access was denied. Allow it in your browser or type your request.' : 'Voice input stopped. Please try again or type your request.');
    };
    recognition.onend = () => {
      setVoiceStatus(current => current === 'listening' ? 'idle' : current);
      setVoiceMessage(current => current.startsWith('Listening.') ? 'No words were captured. Try again or type your request.' : current);
    };
    try {
      recognition.start();
      setVoiceStatus('listening');
      setVoiceMessage('Listening. Tap Stop recording when you are done.');
    } catch {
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
      } catch { /* Keep the last known state; manual refresh remains available. */ }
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
      const data = await created.json(); if (!created.ok || !data.token) throw new Error(data.message || `Profile could not be created (${created.status})`);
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
    try { const next = await api('/api/cart', { method: 'POST', body: JSON.stringify({ dish_id: dishId, quantity: 1, expected_cart_version: cart?.cart_version }) }); setCart(next); setPreview(null); setCartOpen(window.matchMedia('(max-width: 760px)').matches); }
    catch (e) { setError(`${e.message} Your current cart was kept.`); }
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
        if (event === 'result') { data = payload; setMessages(m => m.map(item => item.id === messageId ? { ...item, text: payload.reply ?? 'I checked the request.', evidence: payload.evidence, action: payload.action, results: payload.results } : item)); }
        if (event === 'error') throw new Error(payload.message || 'Genie could not complete this request.');
      });
      if (!data) throw new Error('Genie stopped before completing the reply.');
      if (data.cart) { setCart(data.cart); setPreview(null); if (data.cart.lines?.length) setCartOpen(window.matchMedia('(max-width: 760px)').matches); }
      if (data.preview?.confirmation_id) setPreview(data.preview);
      if (data.order) { setOrder(data.order); await refreshCart(); }
      else if (!data.cart) await refreshCart();
    } catch (e) { if (messageId) setMessages(m => m.filter(item => item.id !== messageId)); setError(e.message.includes('Failed to fetch') ? 'Can’t reach Twiggy Genie yet. Check that the local API is running, then try again.' : e.message); }
    finally { setBusy(false); }
  }
  return <main className="shell">
    <header inert={cartOpen || undefined}><div className="brand"><span className="mark">t.</span><span><b>twiggy genie</b><small>your thoughtful food companion</small></span></div>{profile&&<button className="location" aria-label="Edit delivery location" onClick={()=>setEditingProfile(open=>!open)}>⌖ &nbsp; {profile.city || form.city} <span>⌄</span></button>}<button className="profile" aria-label={profile?'Edit profile':'Guest'} aria-expanded={profile ? editingProfile : undefined} disabled={!profile} onClick={()=>setEditingProfile(open=>!open)}>{profile?'P':'·'}</button></header>
    {profile&&editingProfile&&<ProfileEditor profile={profile} onSave={saveProfile} onClose={()=>setEditingProfile(false)} inert={cartOpen || undefined}/>}
    {!profile&&<form className="onboarding" inert={cartOpen || undefined} onSubmit={startSession}><span className="eyebrow">LET’S MAKE THIS YOURS</span><h2>A few details, then we’ll find your meal.</h2><div className="fields"><label>City<select value={form.city} onChange={e=>setForm({...form,city:e.target.value})}>{['Bengaluru','Mumbai','Delhi','Hyderabad','Chennai','Pune'].map(c=><option key={c}>{c}</option>)}</select></label><label>Diet<select value={form.diet} onChange={e=>setForm({...form,diet:e.target.value})}>{['veg','jain','eggetarian','nonveg'].map(c=><option key={c} value={c}>{c[0].toUpperCase()+c.slice(1)}</option>)}</select></label><label>Allergies <small>(comma separated; blank means none)</small><input value={form.allergens} onChange={e=>setForm({...form,allergens:e.target.value})}/></label><label>Budget <small>(₹)</small><input inputMode="numeric" value={form.budget} onChange={e=>setForm({...form,budget:e.target.value})}/></label></div><button className="start" disabled={busy}>Create a demo profile</button><small>Simulated ordering only. No payment or delivery.</small></form>}
    {profile&&<GroupPanel api={api} onCartChanged={refreshCart} inert={cartOpen || undefined}/>}
    <div className="layout"><section className="conversation" inert={cartOpen || undefined} aria-label="Genie conversation"><div className="heading"><span className="eyebrow">A LITTLE HELP WITH LUNCH</span><h1>What are you<br/><em>in the mood for?</em></h1><p>Tell me what matters. I’ll find a meal that fits.</p></div>
      <div className="chips" aria-label="Try a suggestion">{['Spicy, under ₹300','Something Jain','Show me quick meals'].map(x=><button key={x} onClick={()=>send(x)}>{x} <span>↗</span></button>)}</div>
      <div className="messages" aria-live="polite">{messages.map((m,i)=><article key={i} className={`message ${m.role}`}><span className="avatar">{m.role==='assistant'?'t':'P'}</span><div><div className="bubble">{m.text}</div>{m.evidence&&<div className="evidence"><b>Why this fits</b><span>{m.evidence}</span></div>}{m.results&&<ResultCards results={m.results} onAdd={addDish} adding={adding}/>}</div></article>)}{busy&&<div className="thinking">Checking menus <i>···</i></div>}</div>
      <div className="speech-controls"><button type="button" aria-label={speaking ? 'Stop spoken summary' : 'Speak latest reply'} disabled={!speechSupported || speechMuted || busy} onClick={speakSummary}>{speaking ? 'Stop speaking' : 'Read reply aloud'}</button><button type="button" aria-label={speechMuted ? 'Unmute spoken summaries' : 'Mute spoken summaries'} aria-pressed={speechMuted} disabled={!speechSupported} onClick={() => { stopSpeech(); setSpeechMuted(value => !value); }}>{speechMuted ? 'Unmute' : 'Mute'}</button>{!speechSupported&&<small>Spoken summaries unavailable in this browser.</small>}</div>
      {error&&<p role="alert" className="error">{error}</p>}
      <form className="composer" onSubmit={e=>{e.preventDefault();send();}}><label className="sr-only" htmlFor="prompt">Tell Genie what you’d like</label><input id="prompt" value={text} onChange={e=>setText(e.target.value)} placeholder="Tell me what you’re craving…"/><button type="button" className={`voice-button ${voiceStatus === 'listening' ? 'recording' : ''}`} aria-label={voiceSupported ? voiceStatus === 'listening' ? 'Stop recording' : 'Start voice input' : 'Voice input unavailable in this browser'} aria-pressed={voiceStatus === 'listening'} disabled={!voiceSupported || busy} onClick={toggleVoice}>{voiceStatus === 'listening' ? '■' : '🎙'}</button><button aria-label="Send message" disabled={busy||!text.trim()||voiceStatus === 'listening'}>↑</button></form>{voiceMessage&&<p className="voice-status" role="status">{voiceMessage}</p>}<p className="footnote">Simulated ordering · no payments or deliveries</p>
    </section><button ref={cartTriggerRef} inert={cartOpen || undefined} className="mobile-cart-trigger" aria-controls="mobile-cart-panel" aria-expanded={cartOpen} onClick={()=>setCartOpen(true)}><span>View order · {cart?.lines?.length || 0} item{cart?.lines?.length===1?'':'s'}</span><strong>{cart?.lines?.length ? `₹${cart.total_inr}` : 'Open'}</strong></button>{cartOpen&&<button className="cart-backdrop" aria-label="Close order summary" onClick={()=>setCartOpen(false)}/>}<aside ref={cartPanelRef} role={cartOpen ? 'dialog' : undefined} aria-modal={cartOpen ? 'true' : undefined} id="mobile-cart-panel" className={`order ${cartOpen?'open':''}`} aria-label="Order summary"><div className="order-top"><span className="eyebrow">YOUR ORDER</span><span className="count">{cart?.lines?.length || 0}</span><button ref={cartCloseRef} className="mobile-cart-close" aria-label="Close order summary" onClick={()=>setCartOpen(false)}>×</button></div>{cart?.lines?.length ? <><div className="cart-lines">{cart.lines.map(line=><div className="cart-line" key={line.dish_id}><div><b>{line.name || line.dish_id}</b><small>{line.restaurant_name || ''} · Qty {line.quantity}</small></div><strong>₹{line.price_inr * line.quantity}</strong></div>)}</div><div className="cart-total"><b>Total</b><b>₹{cart.total_inr}</b><small>ETA {cart.eta_minutes} min</small></div>{cart.blockers?.length>0&&<p role="alert" className="error">{cart.blockers.join(', ')}</p>}<button className="checkout active" disabled={!token||busy} onClick={async()=>{try{setPreview(await api('/api/orders/preview',{method:'POST',body:JSON.stringify({})}));}catch(e){setError(e.message);}}}>Preview order <span>₹{cart.total_inr}</span></button>{preview&&<div className="preview"><b>Review before you approve</b><small>Expires {new Date(preview.expires_at).toLocaleTimeString()}</small><button className="checkout active" onClick={async()=>{try{const result=await api('/api/orders',{method:'POST',body:JSON.stringify({confirmation_id:preview.confirmation_id})});if(result.code==='SECOND_CONFIRMATION_REQUIRED'){setPreview(result);return;}setOrder(result);setPreview(null);await refreshCart();}catch(e){setError(e.message);}}}>Place order · ₹{preview.total_inr}</button></div>}</>:<><div className="empty-art">✳</div><h2>A good meal starts<br/>with a good question.</h2><p>Your picks will gather here. I’ll keep an eye on the details.</p><div className="promise"><span>✦</span><div><b>Made to fit you</b><small>Your preferences stay in view.</small></div></div></>}{order&&<div className="tracking"><b>Order {order.order_id}</b><small>Status: {order.status}</small><button onClick={async()=>{try{setOrder(await api(`/api/orders/${order.order_id}`));}catch(e){setError(e.message);}}}>Refresh tracking</button><button onClick={async()=>{try{setOrder(await api(`/api/orders/${order.order_id}/cancel`,{method:'POST',body:JSON.stringify({})}));}catch(e){setError(e.message);}}}>Cancel order</button></div>}<small className="tiny">No fees added · simulated checkout</small></aside></div>
  </main>
}
createRoot(document.getElementById('root')).render(<App/>);
