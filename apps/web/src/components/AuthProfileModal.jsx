import React, { useState } from 'react';

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
const DIET_OPTIONS = [
  { id: 'veg', label: 'Vegetarian' },
  { id: 'nonveg', label: 'Non-veg' },
  { id: 'jain', label: 'Jain' },
  { id: 'eggetarian', label: 'Eggetarian' },
];
const ALLERGENS = ['peanut', 'dairy', 'gluten', 'shellfish', 'soy'];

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
      <button type="button" className="sheet-backdrop" aria-label="Close account modal" onClick={onClose} />
      <div className="modal-dialog" role="dialog" aria-modal="true" aria-label="Account and profile">
        <div className="tg-sheet-head">
          <div>
            <h3>{profile ? 'Your Account & Profile' : 'Sign in to Twiggy Genie'}</h3>
            <small>{profile ? `${authMode === 'cookie' ? 'Account session' : 'Demo profile'} · ${profile.city}` : 'M1 Auth, address, diet & allergen protection'}</small>
          </div>
          <button type="button" className="icon-close" aria-label="Close account modal" onClick={onClose}>×</button>
        </div>

        <div className="modal-tabs" role="tablist">
          {profile && <button type="button" role="tab" aria-selected={tab === 'profile'} className={tab === 'profile' ? 'active' : ''} onClick={() => { setTab('profile'); setError(''); setNotice(''); }}>Profile</button>}
          <button type="button" role="tab" aria-selected={tab === 'login'} className={tab === 'login' ? 'active' : ''} onClick={() => { setTab('login'); setError(''); setNotice(''); }}>Log in</button>
          <button type="button" role="tab" aria-selected={tab === 'signup'} className={tab === 'signup' ? 'active' : ''} onClick={() => { setTab('signup'); setError(''); setNotice(''); }}>Sign up</button>
        </div>

        <div className="modal-body">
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
              <div className="modal-grid-2">
                <label className="label-block">City
                  <select className="tg-input mt-4" value={city} onChange={e => setCity(e.target.value)}>
                    {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="label-block">Diet
                  <select className="tg-input mt-4" value={diet} onChange={e => setDiet(e.target.value)}>
                    {DIET_OPTIONS.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
                  </select>
                </label>
              </div>
              <div>
                <span className="label-block">Allergens to block</span>
                <div className="chip-group">
                  {ALLERGENS.map(a => (
                    <button key={a} type="button" className={`sel-chip ${allergens.includes(a) ? 'active' : ''}`} onClick={() => toggleAllergen(a)}>{a}</button>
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
                <label className="label-block">City
                  <select className="tg-input mt-4" value={city} onChange={e => setCity(e.target.value)}>
                    {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="label-block">Diet
                  <select className="tg-input mt-4" value={diet} onChange={e => setDiet(e.target.value)}>
                    {DIET_OPTIONS.map(d => <option key={d.id} value={d.id}>{d.label}</option>)}
                  </select>
                </label>
              </div>
              <div>
                <span className="label-block">Allergens to block</span>
                <div className="chip-group">
                  {ALLERGENS.map(a => (
                    <button key={a} type="button" className={`sel-chip ${allergens.includes(a) ? 'active' : ''}`} onClick={() => toggleAllergen(a)}>{a}</button>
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
