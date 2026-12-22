import { useState } from 'react';
import { Check, CreditCard, Crown, Receipt, ShieldCheck, Sparkles } from 'lucide-react';
import { apiRequest, formatGBP } from '../lib/api';
import type { HouseholdProfile, MembershipPlan, PaymentRecord, StripeGatewayInfo } from '../types/portal';
import type { StripeCheckoutIntent } from './StripeCheckoutModal';

interface MembershipSectionProps {
  profile: HouseholdProfile;
  plans: MembershipPlan[];
  payments: PaymentRecord[];
  stripeGateway: StripeGatewayInfo;
  onStartCheckout: (intent: StripeCheckoutIntent) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function MembershipSection({
  profile,
  plans,
  payments,
  stripeGateway,
  onStartCheckout,
  onRefresh,
  onToast,
}: MembershipSectionProps) {
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>(profile.billingCycle || 'annual');
  const [updating, setUpdating] = useState<string | null>(null);

  async function handlePlanAction(plan: MembershipPlan) {
    if (plan.id === 'free') {
      setUpdating('free');
      try {
        await apiRequest('/api/membership/select', {
          method: 'POST',
          body: JSON.stringify({ tier: 'free', billingCycle }),
        });
        await onRefresh();
        onToast('Switched to Home365 Free plan.');
      } finally {
        setUpdating(null);
      }
      return;
    }

    const amount = billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
    onStartCheckout({
      paymentType: 'membership',
      referenceId: plan.id,
      billingCycle,
      title: `${plan.name} (${billingCycle === 'annual' ? 'Annual' : 'Monthly'})`,
      subtitle: plan.tagline,
      amount,
    });
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
            <span className="badge" style={{ background: '#635bff', color: '#ffffff' }}>
              <CreditCard size={12} /> Powered by Stripe ({stripeGateway.mode})
            </span>
          </div>
          <h1 className="page-title">Membership &amp; Stripe Billing</h1>
          <p className="page-subtitle">
            Start free or pay securely via Stripe for Home365 Plus, Family Pro, Featured Car/House Boosts, Local Trader Spotlights, and refundable booking deposits.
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
                style={
                  !isCurrent && plan.id !== 'free'
                    ? { width: '100%', background: '#635bff', color: '#ffffff' }
                    : { width: '100%' }
                }
                disabled={updating === plan.id}
                onClick={() => handlePlanAction(plan)}
              >
                {isCurrent
                  ? 'Current Plan'
                  : updating === plan.id
                  ? 'Updating...'
                  : plan.id === 'free'
                  ? 'Switch to Free'
                  : (
                    <>
                      <CreditCard size={15} /> Pay {formatGBP(displayPrice, billingCycle === 'monthly')} via Stripe
                    </>
                  )}
              </button>
            </article>
          );
        })}
      </section>

      <section className="surface surface-pad">
        <div className="surface-header">
          <div>
            <h2 className="section-heading">Recent Stripe Payments &amp; Receipts</h2>
            <p className="section-meta">Memberships, featured car/property boosts, trader spotlights &amp; booking deposits</p>
          </div>
          <Receipt size={18} color="var(--brand)" />
        </div>
        {payments.length === 0 ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>No Stripe transactions recorded yet.</p>
        ) : (
          <div className="ledger-list">
            {payments.slice(0, 8).map((pay) => (
              <div key={pay.id} className="ledger-row">
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.94rem' }}>{pay.itemTitle}</span>
                    <span className={`badge ${pay.status === 'succeeded' ? 'badge-brand' : pay.status === 'refunded' ? 'badge-danger' : 'badge-warning'}`}>
                      {pay.status}
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)', marginTop: 3 }}>
                    {pay.customerName} • {pay.sessionId} • {new Date(pay.createdAt).toLocaleDateString('en-GB')}
                  </div>
                </div>
                <div className="mono" style={{ fontWeight: 700, fontSize: '0.98rem' }}>
                  {formatGBP(pay.amount, true)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
