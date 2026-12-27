import React, { useEffect, useRef, useState } from 'react';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIET_OPTIONS = [
  { id: 'veg', label: 'Vegetarian' },
  { id: 'nonveg', label: 'Non-veg' },
  { id: 'jain', label: 'Jain' },
  { id: 'eggetarian', label: 'Eggetarian' },
];
const ALLERGENS = ['peanut', 'dairy', 'gluten', 'shellfish', 'soy'];

function getPasswordStrength(value) {
  const pwd = String(value || '');
  const checks = {
    length: pwd.length >= 12,
    letters: /[A-Za-z]/.test(pwd),
    digits: /\d/.test(pwd),
    symbols: /[^A-Za-z0-9]/.test(pwd),
  };
  const score = Object.values(checks).filter(Boolean).length;
  if (!pwd) return { level: 'empty', label: 'Weak', bars: 0, checks };
  if (checks.length && score >= 4) return { level: 'strong', label: 'Strong', bars: 3, checks };
  if (checks.length || score >= 3) return { level: 'fair', label: 'Fair', bars: 2, checks };
  return { level: 'weak', label: 'Weak', bars: 1, checks };
}

function OptionChips({ label, options, value, onChange }) {
  return (
    <fieldset className="modal-option-field">
      <legend className="label-block">{label}</legend>
      <div className="modal-option-grid">
        {options.map(option => (
          <button
            key={option.id}
            type="button"
            className={`modal-option-chip ${value === option.id ? 'active' : ''}`}
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
          >{option.label}</button>
        ))}
      </div>
    </fieldset>
  );
}

export function AuthProfileModal({
  open,
  onClose,
  profile,
  authMode,
  onSignup,
  onLogin,
  onLogout,
  onSaveProfile,
  onQuickDemo,
}) {
  const [tab, setTab] = useState(profile ? 'profile' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState(profile?.city || 'Bengaluru');
  const [addressLabel, setAddressLabel] = useState(profile?.address_label || 'Home');
  const [diet, setDiet] = useState(profile?.diet || 'veg');
  const [allergens, setAllergens] = useState(profile?.allergens || []);
  const [budget, setBudget] = useState(profile?.budget_inr ?? 500);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const dialogRef = useRef(null);
  const returnFocusRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setTab(profile ? 'profile' : 'login');
    setEmail('');
    setPassword('');
    setCity(profile?.city || 'Bengaluru');
    setAddressLabel(profile?.address_label || 'Home');
    setDiet(profile?.diet || 'veg');
    setAllergens(profile?.allergens || []);
    setBudget(profile?.budget_inr ?? 500);
    setError('');
    setNotice('');
    returnFocusRef.current = document.activeElement;
    const frame = requestAnimationFrame(() => dialogRef.current?.querySelector('[role="tab"]')?.focus());

    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key !== 'Tab') return;
      const focusable = [...(dialogRef.current?.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled])') || [])]
        .filter(element => element.getClientRects().length > 0 && element.tabIndex >= 0);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!dialogRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
    };
  }, [open]);

  function onTabKeyDown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]')];
    const current = tabs.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    event.preventDefault();
    tabs[next]?.click();
    tabs[next]?.focus();
  }

  if (!open) return null;

  async function run(fn) {
    setBusy(true); setError(''); setNotice('');
    try { await fn(); } catch (e) { setError(e.message || 'Something went wrong.'); } finally { setBusy(false); }
  }

  function toggleAllergen(a) {
    setAllergens(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);
  }

  return (
    <>
      <div className="sheet-backdrop" aria-hidden="true" onClick={onClose} />
      <div ref={dialogRef} className="modal-dialog" role="dialog" aria-modal="true" aria-label="Account and profile">
        <div className="tg-sheet-head">
          <div>
            <h3>{profile ? 'Your Account & Profile' : 'Sign in to Twiggy Genie'}</h3>
            <small>{profile ? `${authMode === 'cookie' ? 'Account session' : 'Demo profile'} · ${profile.city}` : 'Your city, diet and allergies help Genie find a better fit.'}</small>
          </div>
          <button type="button" className="icon-close" aria-label="Close account modal" onClick={onClose}>×</button>
        </div>

        <div className="modal-tabs" role="tablist" aria-label="Account sections" onKeyDown={onTabKeyDown}>
          {profile && <button id="account-tab-profile" aria-controls="account-tab-panel" tabIndex={tab === 'profile' ? 0 : -1} type="button" role="tab" aria-selected={tab === 'profile'} className={tab === 'profile' ? 'active' : ''} onClick={() => { setTab('profile'); setError(''); setNotice(''); }}>Profile</button>}
          <button id="account-tab-login" aria-controls="account-tab-panel" tabIndex={tab === 'login' ? 0 : -1} type="button" role="tab" aria-selected={tab === 'login'} className={tab === 'login' ? 'active' : ''} onClick={() => { setTab('login'); setError(''); setNotice(''); }}>Log in</button>
          <button id="account-tab-signup" aria-controls="account-tab-panel" tabIndex={tab === 'signup' ? 0 : -1} type="button" role="tab" aria-selected={tab === 'signup'} className={tab === 'signup' ? 'active' : ''} onClick={() => { setTab('signup'); setError(''); setNotice(''); }}>Sign up</button>
        </div>

        <div id="account-tab-panel" className="modal-body" role="tabpanel" aria-labelledby={`account-tab-${tab}`}>
          {tab === 'login' && (
            <form className="step-stack" onSubmit={e => { e.preventDefault(); run(async () => { await onLogin({ email, password }); onClose(); }); }}>
              <label className="label-block">Email
                <input className="tg-input mt-4" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
              </label>
              <label className="label-block">Password
                <input className="tg-input mt-4" type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Your account password" />
              </label>
              <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
              <button type="button" className="btn-ghost w-full" disabled={busy} onClick={() => run(async () => { await onQuickDemo(); onClose(); })}>Use instant demo profile instead</button>
            </form>
          )}

          {tab === 'signup' && (
            <form className="step-stack" onSubmit={e => { e.preventDefault(); run(async () => { await onSignup({ email, password, city, diet, allergens, budget: Number(budget) }); onClose(); }); }}>
              <label className="label-block">Email
                <input className="tg-input mt-4" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
              </label>
              <label className="label-block">Password (12+ characters)
                <input className="tg-input mt-4" type="password" required minLength={12} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 12 characters" />
              </label>
              {(() => {
                const strength = getPasswordStrength(password);
                return (
                  <div className="password-meter" role="status" aria-live="polite">
                    <div className="password-strength-bars" aria-hidden="true">
                      {[1, 2, 3].map(bar => (
                        <span
                          key={bar}
                          className={`password-strength-bar ${strength.bars >= bar ? `filled ${strength.level}` : ''}`}
                        />
                      ))}
                    </div>
                    <div className="password-strength-meta">
                      <small>{password.length >= 12 ? 'Meets the 12-character minimum' : `${Math.max(0, 12 - password.length)} more characters needed`}</small>
                      {password.length > 0 && (
                        <span className={`password-strength-badge password-strength-badge--${strength.level}`}>
                          {strength.label}
                        </span>
                      )}
                    </div>
                    <ul className="password-checks" aria-label="Password requirements">
                      <li className={strength.checks.length ? 'met' : ''}>12+ chars</li>
                      <li className={strength.checks.letters ? 'met' : ''}>Letters</li>
                      <li className={strength.checks.digits ? 'met' : ''}>Digits</li>
                      <li className={strength.checks.symbols ? 'met' : ''}>Symbols</li>
                    </ul>
                  </div>
                );
              })()}
              <div className="modal-grid-2">
                <OptionChips label="City" options={CITIES.map(c => ({ id: c, label: c }))} value={city} onChange={setCity} />
                <OptionChips label="Diet" options={DIET_OPTIONS} value={diet} onChange={setDiet} />
              </div>
              <div>
                <span className="label-block">Allergens to block</span>
                <div className="chip-group">
                  {ALLERGENS.map(a => (
                    <button key={a} type="button" className={`sel-chip ${allergens.includes(a) ? 'active' : ''}`} aria-pressed={allergens.includes(a)} onClick={() => toggleAllergen(a)}>{a}</button>
                  ))}
                </div>
              </div>
              <label className="label-block">Default budget (₹)
                <input className="tg-input mt-4" type="number" min={100} max={10000} value={budget} onChange={e => setBudget(e.target.value)} />
              </label>
              <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
            </form>
          )}

          {tab === 'profile' && profile && (
            <form className="step-stack" onSubmit={e => {
              e.preventDefault();
              run(async () => {
                await onSaveProfile({ city, address_label: addressLabel.trim() || 'Home', diet, allergens, budget_inr: Number(budget) });
                setNotice('Profile saved and safety rules updated.');
              });
            }}>
              <label className="label-block">Delivery address label
                <input className="tg-input mt-4" required maxLength={160} value={addressLabel} onChange={e => setAddressLabel(e.target.value)} placeholder="Home · Indiranagar" />
              </label>
              <div className="modal-grid-2">
                <OptionChips label="City" options={CITIES.map(c => ({ id: c, label: c }))} value={city} onChange={setCity} />
                <OptionChips label="Diet" options={DIET_OPTIONS} value={diet} onChange={setDiet} />
              </div>
              <div>
                <span className="label-block">Allergens to block</span>
                <div className="chip-group">
                  {ALLERGENS.map(a => (
                    <button key={a} type="button" className={`sel-chip ${allergens.includes(a) ? 'active' : ''}`} aria-pressed={allergens.includes(a)} onClick={() => toggleAllergen(a)}>{a}</button>
                  ))}
                </div>
              </div>
              <label className="label-block">Default budget (₹)
                <input className="tg-input mt-4" type="number" min={100} max={10000} value={budget} onChange={e => setBudget(e.target.value)} />
              </label>
              <div className="action-row">
                <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button>
                <button type="button" className="btn-ghost" disabled={busy} onClick={() => run(async () => { await onLogout(); onClose(); })}>Log out</button>
              </div>
            </form>
          )}

          {error && <p className="err-text" role="alert">{error}</p>}
          {notice && <p className="group-notice" role="status">{notice}</p>}
        </div>
      </div>
    </>
  );
}
