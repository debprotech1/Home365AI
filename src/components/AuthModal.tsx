import { useState, type FormEvent } from 'react';
import { LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';
import { apiRequest } from '../lib/api';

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
  const [residencyType, setResidencyType] = useState<'homeowner' | 'tenant'>('homeowner');
  const [postcode, setPostcode] = useState('TW9 2AQ');
  const [town, setTown] = useState('Richmond, Surrey');
  const [whatsappNumber, setWhatsappNumber] = useState('+447700900412');
  const [membershipTier, setMembershipTier] = useState<'free' | 'plus' | 'family_pro'>('free');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function fillDemoAccount() {
    setMode('login');
    setEmail('priya@home365.uk');
    setPassword('home365demo');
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
        await onSuccess('Signed in to your Home365AI household account.');
      } else {
        await apiRequest('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            name,
            email,
            password,
            householdName,
            residencyType,
            postcode,
            town,
            whatsappNumber,
            membershipTier,
          }),
        });
        await onSuccess(`Welcome to Home365AI, ${name}! Your household account is ready.`);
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
              {mode === 'login' ? 'Sign In to Home365AI' : 'Create Your Household Account'}
            </h2>
            <p className="section-meta">
              {mode === 'login'
                ? 'Access your saved bills, warranties, fine alerts, deals, and membership perks'
                : 'Register free in seconds — pick Homeowner or Tenant mode and your membership tier'}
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
                <label className="field-label" htmlFor="auth-household">Household Name</label>
                <input
                  id="auth-household"
                  className="input"
                  placeholder="The Carter Family"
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
                <label className="field-label" htmlFor="auth-residency">Residency Type</label>
                <select
                  id="auth-residency"
                  className="select"
                  value={residencyType}
                  onChange={(e) => setResidencyType(e.target.value as 'homeowner' | 'tenant')}
                >
                  <option value="homeowner">Homeowner</option>
                  <option value="tenant">Tenant / Renter</option>
                </select>
              </div>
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
                <input
                  id="auth-postcode"
                  className="input mono"
                  value={postcode}
                  onChange={(e) => setPostcode(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="auth-wa">WhatsApp Number</label>
                <input
                  id="auth-wa"
                  className="input mono"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="auth-town">Town / Area</label>
                <input
                  id="auth-town"
                  className="input"
                  value={town}
                  onChange={(e) => setTown(e.target.value)}
                />
              </div>
            </>
          )}

          {mode === 'login' && (
            <div className="form-field full">
              <div className="scheme-callout" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheck size={15} color="var(--brand)" />
                  Demo account: <strong className="mono">priya@home365.uk</strong> / <strong className="mono">home365demo</strong>
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={fillDemoAccount}>
                  Fill Demo
                </button>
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
