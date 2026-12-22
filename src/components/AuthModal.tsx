import { useState, type FormEvent } from 'react';
import { LogIn, ShieldCheck, UserPlus, Wrench, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { UserType } from '../types/portal';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  onClose: () => void;
  onSuccess: (message: string) => Promise<void>;
}

export function AuthModal({ initialMode, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [householdName, setHouseholdName] = useState('');
  const [userType, setUserType] = useState<UserType>('homeowner');
  const [postcode, setPostcode] = useState('TW9 2AQ');
  const [town, setTown] = useState('Richmond, Surrey');
  const [whatsappNumber, setWhatsappNumber] = useState('+447700900412');
  const [membershipTier, setMembershipTier] = useState<'free' | 'plus' | 'family_pro'>('free');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function fillDemoHomeowner() {
    setMode('login');
    setEmail('priya@home365.uk');
    setPassword('home365demo');
    setError(null);
  }

  function fillDemoTrader() {
    setMode('login');
    setEmail('callum@thamesideheating.uk');
    setPassword('traderdemo');
    setError(null);
  }

  function fillDemoAdmin() {
    setMode('login');
    setEmail('admin@home365.uk');
    setPassword('admin365demo');
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'login') {
        await apiRequest('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        await onSuccess('Signed in to your Home365AI account.');
      } else {
        await apiRequest('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            password,
            householdName: householdName || (userType === 'local_trader' ? `${name} Trade Services` : `${name}'s Household`),
            userType,
            residencyType: userType === 'tenant' ? 'tenant' : 'homeowner',
            postcode,
            town,
            whatsappNumber,
            membershipTier,
          }),
        });
        await onSuccess(`Welcome to Home365AI, ${name}! Your ${userType.replace('_', ' ')} account is ready.`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="section-heading">
              {mode === 'login' ? 'Sign In to Home365AI' : 'Create Your Home365AI Account'}
            </h2>
            <p className="section-meta">
              {mode === 'login'
                ? 'Sign in as a Homeowner, Tenant, Local Trader, or Community Host'
                : 'Choose your user type to unlock tailored savings, trader listings, and local networking'}
            </p>
          </div>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="segmented" style={{ width: 'fit-content' }}>
          <button
            id="auth-tab-login"
            type="button"
            className={`seg-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            <LogIn size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Sign In
          </button>
          <button
            id="auth-tab-register"
            type="button"
            className={`seg-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            <UserPlus size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Register
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              background: 'var(--danger-soft)',
              color: 'var(--danger)',
              padding: '10px 12px',
              borderRadius: 10,
              fontSize: '0.86rem',
            }}
          >
            {error}
          </div>
        )}

        <form className="form-grid" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <>
              <div className="form-field full">
                <label className="field-label" htmlFor="auth-usertype">User Type / Account Role</label>
                <select
                  id="auth-usertype"
                  className="select"
                  value={userType}
                  onChange={(e) => setUserType(e.target.value as UserType)}
                >
                  <option value="homeowner">Homeowner — Bills, Mortgage Savings, Warranties &amp; Neighbours</option>
                  <option value="tenant">Tenant / Renter — Rent Negotiation, Water Meter &amp; Deals</option>
                  <option value="local_trader">Local Trader / Service Provider — List &amp; Manage Your Services</option>
                  <option value="community_host">Community Organiser / Parent — Events, Safety &amp; Local Guides</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="auth-name">Full Name</label>
                <input
                  id="auth-name"
                  className="input"
                  required
                  placeholder="Alex Carter"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="auth-household">
                  {userType === 'local_trader' ? 'Business / Trade Name' : 'Household Name'}
                </label>
                <input
                  id="auth-household"
                  className="input"
                  placeholder={userType === 'local_trader' ? 'Carter Electrical & EV' : 'The Carter Family'}
                  value={householdName}
                  onChange={(e) => setHouseholdName(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="form-field full">
            <label className="field-label" htmlFor="auth-email">Email Address</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              required
              placeholder="name@example.co.uk"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-field full">
            <label className="field-label" htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              className="input"
              type="password"
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {mode === 'register' && (
            <>
              <div className="form-field">
                <label className="field-label" htmlFor="auth-tier">Membership Plan</label>
                <select
                  id="auth-tier"
                  className="select"
                  value={membershipTier}
                  onChange={(e) => setMembershipTier(e.target.value as 'free' | 'plus' | 'family_pro')}
                >
                  <option value="free">Home365 Free (£0/mo)</option>
                  <option value="plus">Home365 Plus (£9.99/mo)</option>
                  <option value="family_pro">Home365 Family Pro (£19.99/mo)</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="auth-postcode">Postcode</label>
                <input id="auth-postcode" className="input mono" value={postcode} onChange={(e) => setPostcode(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="auth-wa">WhatsApp Number</label>
                <input id="auth-wa" className="input mono" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="auth-town">Town / Area</label>
                <input id="auth-town" className="input" value={town} onChange={(e) => setTown(e.target.value)} />
              </div>
            </>
          )}

          {mode === 'login' && (
            <div className="form-field full">
              <div className="scheme-callout" style={{ flexDirection: 'column', gap: 8 }}>
                <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>Quick Demo Accounts by User Type:</div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button id="fill-demo-homeowner" type="button" className="btn btn-secondary btn-sm" onClick={fillDemoHomeowner}>
                    <ShieldCheck size={14} color="var(--brand)" /> Homeowner
                  </button>
                  <button id="fill-demo-trader" type="button" className="btn btn-secondary btn-sm" onClick={fillDemoTrader}>
                    <Wrench size={14} color="var(--accent-warm)" /> Local Trader
                  </button>
                  <button id="fill-demo-admin" type="button" className="btn btn-primary btn-sm" onClick={fillDemoAdmin}>
                    <ShieldCheck size={14} /> Admin (admin@home365.uk)
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button id="auth-submit-btn" type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
