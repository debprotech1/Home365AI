import { useState } from 'react';
import { Check, Crown, ShieldCheck, Sparkles } from 'lucide-react';
import { apiRequest, formatGBP } from '../lib/api';
import type { HouseholdProfile, MembershipPlan } from '../types/portal';

interface MembershipSectionProps {
  profile: HouseholdProfile;
  plans: MembershipPlan[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function MembershipSection({ profile, plans, onRefresh, onToast }: MembershipSectionProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(profile.billingCycle || 'annual');
  const [updating, setUpdating] = useState<string | null>(null);

  async function selectPlan(tier: MembershipPlan['id'], planName: string) {
    setUpdating(tier);
    try {
      await apiRequest('/api/membership/select', {
        method: 'POST',
        body: JSON.stringify({ tier, billingCycle }),
      });
      await onRefresh();
      onToast(`Membership updated to ${planName} (${billingCycle}).`);
    } finally {
      setUpdating(null);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Membership: Free &amp; Paid Services</h1>
          <p className="page-subtitle">
            Start free with core home bills, marketplace, and community features — upgrade anytime for automated warranty trader dispatch, fine alerts, and exclusive VIP vouchers.
          </p>
        </div>
        <div className="segmented" role="tablist" aria-label="Billing cycle">
          <button
            className={`seg-btn ${billingCycle === 'monthly' ? 'active' : ''}`}
            onClick={() => setBillingCycle('monthly')}
          >
            Monthly
          </button>
          <button
            className={`seg-btn ${billingCycle === 'annual' ? 'active' : ''}`}
            onClick={() => setBillingCycle('annual')}
          >
            Annual (Save 20%)
          </button>
        </div>
      </div>

      <section className="cards-grid-3">
        {plans.map((plan) => {
          const isCurrent = profile.membershipTier === plan.id;
          const isPopular = plan.id === 'plus';
          const displayPrice = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
          return (
            <article
              key={plan.id}
              className="surface surface-pad"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                borderColor: isCurrent ? 'var(--brand)' : isPopular ? 'var(--accent-warm)' : undefined,
                borderWidth: isCurrent || isPopular ? 2 : 1,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className={`badge ${isPopular ? 'badge-warm' : plan.id === 'family_pro' ? 'badge-brand' : 'badge-neutral'}`}>
                  {plan.id === 'plus' ? <Sparkles size={13} /> : plan.id === 'family_pro' ? <Crown size={13} /> : <ShieldCheck size={13} />}
                  {plan.badge}
                </span>
                {isCurrent && <span className="badge badge-brand">Active Plan</span>}
              </div>

              <div>
                <h2 className="section-heading" style={{ fontSize: '1.3rem' }}>{plan.name}</h2>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{plan.tagline}</p>
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                <span className="kpi-value mono">
                  {displayPrice === 0 ? '£0' : formatGBP(displayPrice, billingCycle === 'monthly')}
                </span>
                <span style={{ fontSize: '0.84rem', color: 'var(--ink-tertiary)' }}>
                  {displayPrice === 0 ? 'forever' : billingCycle === 'annual' ? '/ year' : '/ month'}
                </span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 9, flex: 1 }}>
                {plan.features.map((feat, idx) => (
                  <div key={`${plan.id}-f-${idx}`} style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: '0.86rem' }}>
                    <Check size={16} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>

              <button
                id={`select-plan-${plan.id}`}
                className={`btn ${isCurrent ? 'btn-secondary' : 'btn-primary'}`}
                style={{ width: '100%' }}
                disabled={updating === plan.id}
                onClick={() => selectPlan(plan.id, plan.name)}
              >
                {isCurrent
                  ? 'Current Plan'
                  : updating === plan.id
                  ? 'Updating...'
                  : plan.id === 'free'
                  ? 'Switch to Free'
                  : `Activate ${plan.name}`}
              </button>
            </article>
          );
        })}
      </section>

      <section className="surface surface-pad">
        <div className="surface-header">
          <div>
            <h2 className="section-heading">Why Plus Pays for Itself</h2>
            <p className="section-meta">Estimated annual member value compared to £95/yr Home365 Plus membership</p>
          </div>
        </div>
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Avoided PCN / MOT Fines</div>
            <div className="kpi-value mono">£130–£1,000</div>
            <div className="kpi-sub">Automated 14-day PCN, ULEZ &amp; MOT WhatsApp alerts</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Warranty Pre-Expiry Saves</div>
            <div className="kpi-value mono">£350+/yr</div>
            <div className="kpi-sub">Auto-assigning local Gas Safe &amp; EV engineers before cover lapses</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">VIP Vouchers &amp; Cashback</div>
            <div className="kpi-value mono">£290+/yr</div>
            <div className="kpi-sub">Exclusive broadband, EV charger, trade &amp; family travel codes</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Homeowner / Tenant Switches</div>
            <div className="kpi-value mono">£1,200+/yr</div>
            <div className="kpi-sub">Tailored UK mortgage, rent, energy &amp; Tax-Free Childcare playbooks</div>
          </div>
        </div>
      </section>
    </>
  );
}
