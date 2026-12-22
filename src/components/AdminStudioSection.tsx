import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CreditCard,
  Crown,
  Lock,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
  Users,
} from 'lucide-react';
import { apiRequest, formatGBP } from '../lib/api';
import type {
  AuthUser,
  FrontendConfig,
  MembershipPlan,
  PaymentRecord,
  PortalData,
  StripeGatewayInfo,
  UserType,
} from '../types/portal';

interface AdminOverviewResponse {
  users: AuthUser[];
  frontendConfig: FrontendConfig;
  membershipPlans: MembershipPlan[];
  payments: PaymentRecord[];
  metrics: {
    totalUsers: number;
    grossRevenue: number;
    succeededCount: number;
    refundedCount: number;
    revenueByType: Record<string, number>;
    listingsCount: number;
    servicesCount: number;
    dealsCount: number;
    guidesCount: number;
  };
}

interface AdminStudioSectionProps {
  data: PortalData;
  stripeGateway: StripeGatewayInfo;
  onRefresh: () => Promise<void>;
  onOpenAdminLogin: () => void;
  onToast: (msg: string) => void;
}

const ROLE_LABELS: Record<UserType, string> = {
  homeowner: 'Homeowner',
  tenant: 'Tenant / Renter',
  local_trader: 'Local Trader',
  community_host: 'Community Host',
  admin: 'Admin',
};

export function AdminStudioSection({
  data,
  stripeGateway,
  onRefresh,
  onOpenAdminLogin,
  onToast,
}: AdminStudioSectionProps) {
  const [adminTab, setAdminTab] = useState<'cms' | 'stripe' | 'plans' | 'users'>('cms');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Editable CMS state
  const [cfg, setCfg] = useState<FrontendConfig>(data.frontendConfig);
  const [planDrafts, setPlanDrafts] = useState<Record<string, { monthly: string; annual: string; badge: string }>>({});

  const isAdmin = data.currentUser?.userType === 'admin';

  const loadAdmin = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await apiRequest<AdminOverviewResponse>('/api/admin/overview');
      setOverview(res);
      setCfg(res.frontendConfig);
      const drafts: Record<string, { monthly: string; annual: string; badge: string }> = {};
      for (const p of res.membershipPlans) {
        drafts[p.id] = {
          monthly: String(p.monthlyPrice),
          annual: String(p.annualPrice),
          badge: p.badge,
        };
      }
      setPlanDrafts(drafts);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  if (!isAdmin) {
    return (
      <section className="surface surface-pad" style={{ maxWidth: 560, margin: '36px auto', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
        <div className="brand-mark" style={{ width: 48, height: 48 }}>
          <Lock size={22} />
        </div>
        <h1 className="page-title" style={{ fontSize: '1.65rem' }}>Admin Studio Access Required</h1>
        <p style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
          Sign in with an Administrator account (<span className="mono">admin@home365.uk</span> / <span className="mono">admin365demo</span>) to manage frontend branding, hero copy, visible modules, membership pricing, users, and Stripe payments.
        </p>
        <button id="admin-gate-login-btn" className="btn btn-primary" onClick={onOpenAdminLogin}>
          <ShieldCheck size={16} /> Sign In as Admin
        </button>
      </section>
    );
  }

  async function saveFrontendConfig(e?: FormEvent) {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/admin/frontend', {
        method: 'PATCH',
        body: JSON.stringify(cfg),
      });
      await Promise.all([onRefresh(), loadAdmin()]);
      onToast('Frontend configuration published live!');
    } finally {
      setSaving(false);
    }
  }

  async function savePlan(planId: string) {
    const draft = planDrafts[planId];
    if (!draft) return;
    await apiRequest(`/api/admin/plans/${planId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        monthlyPrice: Number(draft.monthly),
        annualPrice: Number(draft.annual),
        badge: draft.badge,
      }),
    });
    await Promise.all([onRefresh(), loadAdmin()]);
    onToast(`Updated pricing for ${planId} membership plan.`);
  }

  async function updateUserRole(userId: string, nextRole: UserType, nextTier: 'free' | 'plus' | 'family_pro') {
    await apiRequest(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ userType: nextRole, membershipTier: nextTier }),
    });
    await Promise.all([onRefresh(), loadAdmin()]);
    onToast('Updated user role & membership tier.');
  }

  async function refundPayment(payment: PaymentRecord) {
    await apiRequest(`/api/admin/payments/${payment.id}/refund`, { method: 'POST' });
    await Promise.all([onRefresh(), loadAdmin()]);
    onToast(`Refunded ${formatGBP(payment.amount, true)} for ${payment.customerName}.`);
  }

  async function moderateDelete(collection: string, id: string, label: string) {
    await apiRequest(`/api/admin/content/${collection}/${id}`, { method: 'DELETE' });
    await Promise.all([onRefresh(), loadAdmin()]);
    onToast(`Removed "${label}" from ${collection}.`);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-brand">
              <ShieldCheck size={13} /> Admin Authenticated ({data.currentUser?.email})
            </span>
            <span className="badge" style={{ background: '#635bff', color: '#ffffff' }}>
              <CreditCard size={12} /> {stripeGateway.mode}
            </span>
          </div>
          <h1 className="page-title">Admin Studio: Frontend CMS &amp; Stripe Payments</h1>
          <p className="page-subtitle">
            Control site branding, theme palette, announcement banner, hero copy, active modules, membership pricing, user roles, and Stripe payment transactions in real time.
          </p>
        </div>
        <div className="header-actions">
          <button className="btn btn-secondary btn-sm" onClick={loadAdmin} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      {overview && (
        <section className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Stripe Gross Revenue</div>
            <div className="kpi-value mono" style={{ color: 'var(--brand)' }}>
              {formatGBP(overview.metrics.grossRevenue, true)}
            </div>
            <div className="kpi-sub">{overview.metrics.succeededCount} paid • {overview.metrics.refundedCount} refunded</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Registered Accounts</div>
            <div className="kpi-value mono">{overview.metrics.totalUsers}</div>
            <div className="kpi-sub">Homeowners, Tenants, Traders &amp; Admins</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Marketplace &amp; Pros</div>
            <div className="kpi-value mono">{overview.metrics.listingsCount + overview.metrics.servicesCount}</div>
            <div className="kpi-sub">{overview.metrics.listingsCount} listings • {overview.metrics.servicesCount} local traders</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Deals &amp; SEO Guides</div>
            <div className="kpi-value mono">{overview.metrics.dealsCount + overview.metrics.guidesCount}</div>
            <div className="kpi-sub">{overview.metrics.dealsCount} vouchers • {overview.metrics.guidesCount} guides</div>
          </div>
        </section>
      )}

      <div className="segmented" role="tablist" style={{ width: 'fit-content' }}>
        <button id="admin-tab-cms" role="tab" aria-selected={adminTab === 'cms'} className={`seg-btn ${adminTab === 'cms' ? 'active' : ''}`} onClick={() => setAdminTab('cms')}>
          <Palette size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Frontend CMS &amp; Modules
        </button>
        <button id="admin-tab-stripe" role="tab" aria-selected={adminTab === 'stripe'} className={`seg-btn ${adminTab === 'stripe' ? 'active' : ''}`} onClick={() => setAdminTab('stripe')}>
          <CreditCard size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Stripe Gateway &amp; Payments ({overview?.payments.length || 0})
        </button>
        <button id="admin-tab-plans" role="tab" aria-selected={adminTab === 'plans'} className={`seg-btn ${adminTab === 'plans' ? 'active' : ''}`} onClick={() => setAdminTab('plans')}>
          <Crown size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Membership Pricing
        </button>
        <button id="admin-tab-users" role="tab" aria-selected={adminTab === 'users'} className={`seg-btn ${adminTab === 'users' ? 'active' : ''}`} onClick={() => setAdminTab('users')}>
          <Users size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Users &amp; Moderation ({overview?.users.length || 0})
        </button>
      </div>

      {adminTab === 'cms' && (
        <form className="two-col" onSubmit={saveFrontendConfig}>
          <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="surface-header" style={{ marginBottom: 4 }}>
              <div>
                <h2 className="section-heading">Branding, Hero Copy &amp; Announcement Bar</h2>
                <p className="section-meta">Changes update the live frontend immediately for all users</p>
              </div>
              <button id="admin-save-cms-btn" type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                <Save size={14} /> {saving ? 'Publishing...' : 'Publish Frontend Changes'}
              </button>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label className="field-label" htmlFor="cms-sitename">Portal Brand Name</label>
                <input
                  id="cms-sitename"
                  className="input"
                  value={cfg.siteName}
                  onChange={(e) => setCfg({ ...cfg, siteName: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="cms-tagline">Sidebar Tagline</label>
                <input
                  id="cms-tagline"
                  className="input"
                  value={cfg.tagline}
                  onChange={(e) => setCfg({ ...cfg, tagline: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="cms-theme">Brand Colour Theme</label>
                <select
                  id="cms-theme"
                  className="select"
                  value={cfg.themePreset}
                  onChange={(e) =>
                    setCfg({ ...cfg, themePreset: e.target.value as FrontendConfig['themePreset'] })
                  }
                >
                  <option value="forest">Botanical Forest Teal (Default)</option>
                  <option value="navy">Royal British Navy</option>
                  <option value="terracotta">Warm Terracotta &amp; Clay</option>
                  <option value="emerald">Deep Emerald Slate</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="cms-cta">Hero Primary Button Label</label>
                <input
                  id="cms-cta"
                  className="input"
                  value={cfg.heroPrimaryCta}
                  onChange={(e) => setCfg({ ...cfg, heroPrimaryCta: e.target.value })}
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="cms-hero-title">Home Hub Hero Headline</label>
                <input
                  id="cms-hero-title"
                  className="input"
                  value={cfg.heroHeadline}
                  onChange={(e) => setCfg({ ...cfg, heroHeadline: e.target.value })}
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="cms-hero-sub">Home Hub Hero Subtitle</label>
                <textarea
                  id="cms-hero-sub"
                  className="textarea"
                  rows={3}
                  value={cfg.heroSubtitle}
                  onChange={(e) => setCfg({ ...cfg, heroSubtitle: e.target.value })}
                />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <input
                  id="cms-ann-on"
                  type="checkbox"
                  checked={cfg.announcementEnabled}
                  onChange={(e) => setCfg({ ...cfg, announcementEnabled: e.target.checked })}
                />
                <label htmlFor="cms-ann-on" style={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  Show Global Frontend Announcement Banner
                </label>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="cms-ann-text">Announcement Text</label>
                <input
                  id="cms-ann-text"
                  className="input"
                  value={cfg.announcementText}
                  onChange={(e) => setCfg({ ...cfg, announcementText: e.target.value })}
                />
              </div>
            </div>
          </section>

          <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="surface-header" style={{ marginBottom: 4 }}>
              <div>
                <h2 className="section-heading">Frontend Module Visibility</h2>
                <p className="section-meta">Toggle which hubs &amp; tools are active on the frontend</p>
              </div>
              <Sliders size={17} color="var(--brand)" />
            </div>

            {(
              [
                ['money', 'Bills, Savings & Deals Hub'],
                ['home_ops', 'Calendar, Warranties & Safety Hub'],
                ['market', 'Cars, Homes & Local Traders Hub'],
                ['family', 'Family, Kids Points & Travel Hub'],
                ['community', 'Neighbours, WhatsApp & Guides Hub'],
                ['aiAgent', 'AI Agent Command Centre & Quick Drawer'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '11px 13px',
                  borderRadius: 11,
                  border: '1px solid var(--border-hairline)',
                  background: cfg.enabledModules[key] ? 'var(--brand-soft)' : 'var(--bg-subtle)',
                  cursor: 'pointer',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                }}
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(cfg.enabledModules[key])}
                  onChange={(e) =>
                    setCfg({
                      ...cfg,
                      enabledModules: { ...cfg.enabledModules, [key]: e.target.checked },
                    })
                  }
                />
              </label>
            ))}

            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Save size={15} /> Save Module Switches
            </button>
          </section>
        </form>
      )}

      {adminTab === 'stripe' && overview && (
        <div className="two-col">
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Stripe Transactions Ledger</h2>
                <p className="section-meta">Payments from Homeowners, Tenants, Car/House Sellers, and Local Traders</p>
              </div>
            </div>
            <div className="ledger-list">
              {overview.payments.map((pay) => (
                <div key={pay.id} className="ledger-row" style={{ alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.94rem' }}>{pay.itemTitle}</span>
                      <span className={`badge ${pay.status === 'succeeded' ? 'badge-brand' : pay.status === 'refunded' ? 'badge-danger' : 'badge-warning'}`}>
                        {pay.status}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                      {pay.customerName} ({ROLE_LABELS[pay.userType] || pay.userType}) • {pay.customerEmail}
                    </div>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)', marginTop: 2 }}>
                      {pay.sessionId} • {pay.gatewayMode} {pay.cardLast4 ? `• •••• ${pay.cardLast4}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                    <span className="mono" style={{ fontWeight: 700, fontSize: '0.98rem' }}>
                      {formatGBP(pay.amount, true)}
                    </span>
                    {pay.status === 'succeeded' && (
                      <button
                        id={`refund-payment-${pay.id}`}
                        className="btn btn-secondary btn-sm"
                        onClick={() => refundPayment(pay)}
                      >
                        <RotateCcw size={13} /> Refund
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <h2 className="section-heading">Stripe Gateway &amp; Product Pricing</h2>
              <p className="section-meta">Configure GBP prices for boosts, trader spotlights, and booking deposits</p>
            </div>
            <div className="scheme-callout" style={{ flexDirection: 'column', gap: 6 }}>
              <div style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                Gateway Mode: {stripeGateway.mode}
              </div>
              <div>
                Set <span className="mono">STRIPE_SECRET_KEY</span> (and optional <span className="mono">STRIPE_WEBHOOK_SECRET</span>) in server environment variables to switch from local Stripe Test Sandbox to live Stripe Hosted Checkout &amp; webhook verification.
              </div>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label className="field-label" htmlFor="st-boost-price">Car/House Featured Boost (£)</label>
                <input
                  id="st-boost-price"
                  className="input mono"
                  type="number"
                  step="0.01"
                  value={cfg.stripeConfig.listingBoostPrice}
                  onChange={(e) =>
                    setCfg({
                      ...cfg,
                      stripeConfig: { ...cfg.stripeConfig, listingBoostPrice: Number(e.target.value) },
                    })
                  }
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="st-trader-price">Local Trader Spotlight (£)</label>
                <input
                  id="st-trader-price"
                  className="input mono"
                  type="number"
                  step="0.01"
                  value={cfg.stripeConfig.traderSpotlightPrice}
                  onChange={(e) =>
                    setCfg({
                      ...cfg,
                      stripeConfig: { ...cfg.stripeConfig, traderSpotlightPrice: Number(e.target.value) },
                    })
                  }
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="st-dep-price">Home Service Booking Deposit (£)</label>
                <input
                  id="st-dep-price"
                  className="input mono"
                  type="number"
                  step="0.01"
                  value={cfg.stripeConfig.serviceDepositPrice}
                  onChange={(e) =>
                    setCfg({
                      ...cfg,
                      stripeConfig: { ...cfg.stripeConfig, serviceDepositPrice: Number(e.target.value) },
                    })
                  }
                />
              </div>
            </div>
            <button className="btn btn-primary" onClick={() => saveFrontendConfig()} disabled={saving}>
              <Save size={15} /> Save Stripe Product Prices
            </button>
          </section>
        </div>
      )}

      {adminTab === 'plans' && overview && (
        <section className="cards-grid-3">
          {overview.membershipPlans.map((plan) => {
            const draft = planDrafts[plan.id] || {
              monthly: String(plan.monthlyPrice),
              annual: String(plan.annualPrice),
              badge: plan.badge,
            };
            return (
              <article key={plan.id} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 className="section-heading">{plan.name}</h2>
                <div className="form-field">
                  <label className="field-label">Badge Label</label>
                  <input
                    className="input"
                    value={draft.badge}
                    onChange={(e) =>
                      setPlanDrafts((prev) => ({ ...prev, [plan.id]: { ...draft, badge: e.target.value } }))
                    }
                  />
                </div>
                <div className="form-grid">
                  <div className="form-field">
                    <label className="field-label">Monthly (£)</label>
                    <input
                      className="input mono"
                      type="number"
                      step="0.01"
                      value={draft.monthly}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({ ...prev, [plan.id]: { ...draft, monthly: e.target.value } }))
                      }
                    />
                  </div>
                  <div className="form-field">
                    <label className="field-label">Annual (£)</label>
                    <input
                      className="input mono"
                      type="number"
                      step="0.01"
                      value={draft.annual}
                      onChange={(e) =>
                        setPlanDrafts((prev) => ({ ...prev, [plan.id]: { ...draft, annual: e.target.value } }))
                      }
                    />
                  </div>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => savePlan(plan.id)}>
                  <Save size={13} /> Save {plan.name}
                </button>
              </article>
            );
          })}
        </section>
      )}

      {adminTab === 'users' && overview && (
        <div className="two-col">
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">User Directory &amp; Role Management</h2>
                <p className="section-meta">Adjust user types and membership tiers across all accounts</p>
              </div>
            </div>
            <div className="ledger-list">
              {overview.users.map((u) => (
                <div key={u.id} className="ledger-row" style={{ flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{u.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                      {u.email} • {u.postcode}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      className="select"
                      style={{ width: 'auto', padding: '5px 8px', fontSize: '0.82rem' }}
                      value={u.userType}
                      onChange={(e) => updateUserRole(u.id, e.target.value as UserType, u.membershipTier)}
                    >
                      <option value="homeowner">Homeowner</option>
                      <option value="tenant">Tenant</option>
                      <option value="local_trader">Local Trader</option>
                      <option value="community_host">Community Host</option>
                      <option value="admin">Admin</option>
                    </select>
                    <select
                      className="select"
                      style={{ width: 'auto', padding: '5px 8px', fontSize: '0.82rem' }}
                      value={u.membershipTier}
                      onChange={(e) =>
                        updateUserRole(u.id, u.userType, e.target.value as 'free' | 'plus' | 'family_pro')
                      }
                    >
                      <option value="free">Free</option>
                      <option value="plus">Plus</option>
                      <option value="family_pro">Family Pro</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Quick Frontend Content Moderation</h2>
                <p className="section-meta">Review and moderate active marketplace listings &amp; deals</p>
              </div>
            </div>
            <div className="ledger-list">
              {data.listings.slice(0, 4).map((l) => (
                <div key={l.id} className="ledger-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{l.title}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                      {formatGBP(l.price)} • {l.sellerName} {l.featured ? '• Featured ★' : ''}
                    </div>
                  </div>
                  <button
                    className="btn btn-danger-ghost btn-sm"
                    onClick={() => moderateDelete('listings', l.id, l.title)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
