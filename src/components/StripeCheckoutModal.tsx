import { useState, type FormEvent } from 'react';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, X } from 'lucide-react';
import { apiRequest, formatGBP } from '../lib/api';
import type { PaymentRecord } from '../types/portal';

export interface StripeCheckoutIntent {
  paymentType: 'membership' | 'listing_boost' | 'trader_spotlight' | 'service_deposit';
  referenceId: string;
  billingCycle?: 'monthly' | 'annual';
  title: string;
  amount: number;
  subtitle?: string;
}

interface StripeCheckoutModalProps {
  intent: StripeCheckoutIntent;
  defaultName: string;
  defaultEmail: string;
  defaultPostcode: string;
  gatewayMode: string;
  onClose: () => void;
  onCompleted: (payment: PaymentRecord) => Promise<void>;
}

export function StripeCheckoutModal({
  intent,
  defaultName,
  defaultEmail,
  defaultPostcode,
  gatewayMode,
  onClose,
  onCompleted,
}: StripeCheckoutModalProps) {
  const [cardholderName, setCardholderName] = useState(defaultName);
  const [billingEmail, setBillingEmail] = useState(defaultEmail);
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12/29');
  const [cvc, setCvc] = useState('424');
  const [postcode, setPostcode] = useState(defaultPostcode);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PaymentRecord | null>(null);

  async function handlePay(e: FormEvent) {
    e.preventDefault();
    setProcessing(true);
    setError(null);
    try {
      const sessionRes = await apiRequest<{
        mode: 'stripe_live' | 'stripe_sandbox';
        checkoutUrl?: string;
        sessionId: string;
        payment: PaymentRecord;
      }>('/api/payments/create-checkout-session', {
        method: 'POST',
        body: JSON.stringify({
          paymentType: intent.paymentType,
          referenceId: intent.referenceId,
          billingCycle: intent.billingCycle,
        }),
      });

      if (sessionRes.mode === 'stripe_live' && sessionRes.checkoutUrl) {
        window.location.assign(sessionRes.checkoutUrl);
        return;
      }

      const confirmRes = await apiRequest<{ payment: PaymentRecord }>('/api/payments/confirm-sandbox', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: sessionRes.sessionId,
          cardLast4: cardNumber.replace(/[^\d]/g, '').slice(-4) || '4242',
          cardholderName,
          billingEmail,
        }),
      });
      setReceipt(confirmRes.payment);
      await onCompleted(confirmRes.payment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment could not be processed.');
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span className="badge" style={{ background: '#635bff', color: '#ffffff' }}>
                <CreditCard size={12} /> Stripe Checkout
              </span>
              <span className="badge badge-neutral">{gatewayMode}</span>
            </div>
            <h2 className="section-heading">{receipt ? 'Payment Confirmed' : intent.title}</h2>
            {intent.subtitle && !receipt && <p className="section-meta">{intent.subtitle}</p>}
          </div>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {receipt ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div
              style={{
                background: 'var(--brand-soft)',
                border: '1px solid rgba(14, 90, 76, 0.25)',
                borderRadius: 14,
                padding: 18,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
              }}
            >
              <CheckCircle2 size={22} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '1rem' }}>
                  Paid {formatGBP(receipt.amount, true)} GBP via Stripe
                </div>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                  {receipt.itemTitle} has been activated immediately on your account.
                </p>
                <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)', marginTop: 6 }}>
                  Session: {receipt.sessionId} • Card •••• {receipt.cardLast4 || '4242'}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button id="stripe-done-btn" className="btn btn-primary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <form className="form-grid" onSubmit={handlePay}>
            <div
              className="form-field full"
              style={{
                background: 'var(--bg-subtle)',
                borderRadius: 12,
                padding: '13px 15px',
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-tertiary)' }}>Amount due today</div>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{intent.title}</div>
              </div>
              <div className="price-tag mono" style={{ color: 'var(--brand-ink)' }}>
                {formatGBP(intent.amount, true)}
              </div>
            </div>

            {error && (
              <div
                className="form-field full"
                role="alert"
                style={{ background: 'var(--danger-soft)', color: 'var(--danger)', padding: '10px 12px', borderRadius: 10, fontSize: '0.85rem' }}
              >
                {error}
              </div>
            )}

            <div className="form-field">
              <label className="field-label" htmlFor="st-name">Cardholder Name</label>
              <input id="st-name" className="input" required value={cardholderName} onChange={(e) => setCardholderName(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="field-label" htmlFor="st-email">Receipt Email</label>
              <input id="st-email" className="input" type="email" required value={billingEmail} onChange={(e) => setBillingEmail(e.target.value)} />
            </div>
            <div className="form-field full">
              <label className="field-label" htmlFor="st-card">Card Number (Stripe Test Card: 4242 •••• 4242)</label>
              <input id="st-card" className="input mono" required value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="field-label" htmlFor="st-exp">Expiry (MM/YY)</label>
              <input id="st-exp" className="input mono" required value={expiry} onChange={(e) => setExpiry(e.target.value)} />
            </div>
            <div className="form-field">
              <label className="field-label" htmlFor="st-cvc">CVC</label>
              <input id="st-cvc" className="input mono" required value={cvc} onChange={(e) => setCvc(e.target.value)} />
            </div>
            <div className="form-field full">
              <label className="field-label" htmlFor="st-post">UK Billing Postcode</label>
              <input id="st-post" className="input mono" required value={postcode} onChange={(e) => setPostcode(e.target.value)} />
            </div>

            <div className="form-field full">
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)', display: 'flex', alignItems: 'flex-start', gap: 8, lineHeight: 1.45 }}>
                <Lock size={13} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Encrypted Stripe Checkout • Set <span className="mono">STRIPE_SECRET_KEY</span> on the server to redirect directly to live Stripe Hosted Checkout.
                </span>
              </div>
            </div>

            <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
              <button
                id="stripe-pay-submit-btn"
                type="submit"
                className="btn"
                style={{ background: '#635bff', color: '#ffffff' }}
                disabled={processing}
              >
                <ShieldCheck size={15} /> {processing ? 'Processing...' : `Pay ${formatGBP(intent.amount, true)} with Stripe`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
