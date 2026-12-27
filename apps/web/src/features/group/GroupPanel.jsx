import React, { useEffect, useRef, useState } from 'react';
import { getFoodImage } from '../../lib/catalogue.js';

const GROUP_POLL_INTERVAL_MS = 6000;
const AVATAR_TONES = ['mango', 'mint', 'violet', 'magenta', 'saffron'];

function getMemberInitials(member, index) {
  const raw = member?.display_name || member?.name || member?.label || member?.email || '';
  const cleaned = String(raw).trim();
  if (!cleaned) return `F${index + 1}`;
  const parts = cleaned.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

function getMemberName(member, index, isHost) {
  const raw = member?.display_name || member?.name || member?.label || '';
  if (raw) return raw;
  if (member?.is_host || (isHost && index === 0)) return 'Host';
  return `Friend ${index + 1}`;
}

export function GroupPanel({ api, onCartChanged, pendingInvite = '', onInviteConsumed, availableDishes = [], onGroupChange, refreshKey = 0 }) {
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
  const shareTriggerRef = useRef(null);
  const shareModalRef = useRef(null);

  useEffect(() => {
    if (!shareModalOpen) return;
    const trigger = shareTriggerRef.current;
    const frame = requestAnimationFrame(() => shareModalRef.current?.querySelector('button')?.focus());
    const onKeyDown = event => {
      if (event.key === 'Escape') { event.preventDefault(); setShareModalOpen(false); return; }
      if (event.key !== 'Tab') return;
      const controls = [...(shareModalRef.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href]') ?? [])];
      if (!controls.length) return;
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && (document.activeElement === first || !shareModalRef.current?.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !shareModalRef.current?.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('keydown', onKeyDown); trigger?.focus(); };
  }, [shareModalOpen]);

  async function run(action) {
    setBusy(true); setError(''); setNotice('');
    try { await action(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  async function load(id) {
    const next = await api(`/api/groups/${id}`);
    setGroup(next);
    onGroupChange?.(next);
  }

  useEffect(() => {
    if (refreshKey && group?.group_id) load(group.group_id).catch(() => {});
  }, [refreshKey]);

  // Safe background polling every 6s while a group is open and tab is visible.
  useEffect(() => {
    if (!group?.group_id || group.status !== 'open') return undefined;
    let cancelled = false;
    const groupId = group.group_id;
    const timer = setInterval(async () => {
      if (cancelled || document.hidden) return;
      try {
        const next = await api(`/api/groups/${groupId}`);
        if (!cancelled && next && typeof next === 'object') {
          setGroup(next);
          onGroupChange?.(next);
        }
      } catch {
        // Silent background poll failure keeps manual refresh available without UI noise.
      }
    }, GROUP_POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [group?.group_id, group?.status, api]);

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
      if (typeof navigator.clipboard?.writeText !== 'function') throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setShowInvite(true);
      setNotice('Clipboard unavailable. Select and copy the shareable link below.');
    }
  }

  const memberCount = Math.max(0, Number(group?.member_count) || 0);
  const memberList = Array.isArray(group?.members) && group.members.length > 0
    ? group.members
    : Array.from({ length: memberCount }, (_, idx) => ({
      id: `member-${idx}`,
      label: idx === 0 && group?.role === 'host' ? 'You (host)' : idx === 0 ? 'Host' : `Friend ${idx + 1}`,
      is_host: idx === 0,
    }));

  return (
    <details className="group-panel group-panel--friends" open={Boolean(pendingInvite)}>
      <summary className="group-panel-summary">
        <div className="group-panel-heading">
          <span className="group-panel-kicker">Order with friends</span>
          <strong className="group-panel-title">Order together</strong>
          <span className="group-panel-sub">Invite friends with a shared link</span>
        </div>
        <span className="group-panel-chevron" aria-hidden="true">⌄</span>
      </summary>
      <div className="group-body">
        {!group ? (
          <div className="group-entry">
            <p className="muted-note m-0">Each person joins with their own demo profile. Only the host can add suggestions to their cart and approve checkout.</p>
            <button type="button" className="btn-primary group-start-btn" disabled={busy} onClick={() => run(async () => { const c = await api('/api/groups', { method: 'POST', body: JSON.stringify({}) }); setInvite(c.invite_code); setShowInvite(false); await onCartChanged(); await load(c.group_id); })}>Start a group</button>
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
            <div className="group-status-bar">
              <div><strong>{group.role === 'host' ? 'Your group' : 'Joined group'}</strong> · <span className="txt-sec">{group.member_count} member{group.member_count === 1 ? '' : 's'} · {group.status}</span></div>
              {group.status === 'open' && <span className="group-live-pill">Live sync · 6s</span>}
            </div>
            {memberList.length > 0 && (
              <ul className="group-members" aria-label="Group members">
                {memberList.map((member, index) => {
                  const tone = AVATAR_TONES[index % AVATAR_TONES.length];
                  const diet = member?.diet ? String(member.diet).trim().toLowerCase() : '';
                  const displayName = getMemberName(member, index, group.role === 'host');
                  return (
                    <li className="group-member-pill" key={member.id ?? member.user_id ?? index}>
                      <span className={`group-member-avatar group-member-avatar--${tone}`} aria-hidden="true">
                        {getMemberInitials(member, index)}
                      </span>
                      <span className="group-member-name">{displayName}</span>
                      {diet && <span className={`group-diet-badge group-diet-badge--${diet}`}>{diet}</span>}
                    </li>
                  );
                })}
              </ul>
            )}
            {group.role === 'host' && invite && group.status === 'open' && (
              <div>
                <div className="action-row">
                  <button ref={shareTriggerRef} type="button" onClick={() => setShareModalOpen(true)}>Share group link</button>
                  <button type="button" onClick={copyShareLink}>{copiedLink ? 'Link copied ✓' : 'Copy link'}</button>
                  <button type="button" onClick={() => setShowInvite(v => !v)} aria-expanded={showInvite}>{showInvite ? 'Hide invite code' : 'Show invite code'}</button>
                </div>
                {shareModalOpen && (
                  <>
                    <button type="button" className="sheet-backdrop" aria-label="Close share dialog" onClick={() => setShareModalOpen(false)} />
                    <div ref={shareModalRef} className="modal-dialog modal-sm" role="dialog" aria-modal="true" aria-label="Share group order link">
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
