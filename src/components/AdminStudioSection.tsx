import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { apiRequest, formatGBP } from '../lib/api';
import type {
  AuthUser,
  FrontendConfig,
  MembershipPlan,
  PaymentRecord,
  PortalData,
  SeoSitemapSummary,
  StripeGatewayInfo,
  UserType,
} from '../types/portal';

interface AdminOverviewResponse {
  users: AuthUser[];
  frontendConfig: FrontendConfig;
  membershipPlans: MembershipPlan[];
  payments: PaymentRecord[];
  stripeGateway: StripeGatewayInfo;
  sitemapSummary: SeoSitemapSummary;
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

type AiContentType = 'guide' | 'deal' | 'event' | 'travel' | 'discussion';

interface GeneratedDraftResponse {
  contentType: AiContentType;
  engineSource: string;
  dedicatedPath: string;
  draft: Record<string, unknown>;
}

interface AdminStudioSectionProps {
  data: PortalData;
  stripeGateway: StripeGatewayInfo;
  onRefresh: () => Promise<void>;
  onOpenAdminLogin: () => void;
  onToast: (msg: string) => void;
}

const ROLE_LABELS: Record<UserType, string> = {
  member: 'Home Member',
  homeowner: 'Home Member',
  tenant: 'Home Member',
  local_trader: 'Local Trader',
  community_host: 'Home Member',
  admin: 'Admin',
};

const AI_TOPIC_PRESETS: { label: string; contentType: AiContentType; topic: string; postcode: string }[] = [
  {
    label: 'Energy & Boiler Savings Guide',
    contentType: 'guide',
    topic: 'Ofgem Energy Price Cap & Winter Boiler Efficiency Savings Checklist',
    postcode: 'TW9',
  },
  {
    label: 'Council Tax & Renter Rights Guide',
    contentType: 'guide',
    topic: 'UK Council Tax Band Check, Single-Person Discount & Tenant Bill Savings',
    postcode: 'SW15',
  },
  {
    label: 'Local Trader Voucher Deal',
    contentType: 'deal',
    topic: 'Thameside Heating 20% Off Annual Boiler & Smart Thermostat Service',
    postcode: 'TW9',
  },
  {
    label: 'Neighbourhood Swap & Repair Event',
    contentType: 'event',
    topic: 'Richmond Family Repair Cafe & Energy Bill Drop-In Clinic',
    postcode: 'TW9',
  },
  {
    label: 'Half-Term Budget Family Trip',
    contentType: 'travel',
    topic: 'Budget Half-Term Family Weekend in New Forest & Lymington',
    postcode: 'TW9',
  },
];

export function AdminStudioSection({
  data,
  stripeGateway,
  onRefresh,
  onOpenAdminLogin,
  onToast,
}: AdminStudioSectionProps) {
  const [adminTab, setAdminTab] = useState<'cms' | 'ai_content' | 'stripe' | 'plans' | 'users'>('cms');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Editable CMS state
  const [cfg, setCfg] = useState<FrontendConfig>(data.frontendConfig);
  const [planDrafts, setPlanDrafts] = useState<Record<string, { monthly: string; annual: string; badge: string }>>({});

  // Stripe API Keys Form
  const [stripePk, setStripePk] = useState('');
  const [stripeSk, setStripeSk] = useState('');
  const [stripeWhsec, setStripeWhsec] = useState('');
  const [stripeSaving, setStripeSaving] = useState(false);
  const [stripeTestResult, setStripeTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // AI Content Studio State
  const [aiType, setAiType] = useState<AiContentType>('guide');
  const [aiTopic, setAiTopic] = useState('Ofgem Energy Price Cap & Winter Boiler Efficiency Savings Checklist');
  const [aiRegion, setAiRegion] = useState(data.profile.town || 'Richmond, Surrey');
  const [aiPostcode, setAiPostcode] = useState(data.profile.postcode.split(' ')[0] || 'TW9');
  const [aiAudience, setAiAudience] = useState('Home Members (Homeowners & Tenants)');
  const [aiTone, setAiTone] = useState('Practical & Money-Saving');
  const [aiNotes, setAiNotes] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiPublishing, setAiPublishing] = useState(false);
  const [aiDraftRes, setAiDraftRes] = useState<GeneratedDraftResponse | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSlug, setDraftSlug] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [lastPublishedUrl, setLastPublishedUrl] = useState<string | null>(null);

  const isAdmin = data.currentUser?.userType === 'admin';
  const liveStripe = overview?.stripeGateway || stripeGateway;
  const sitemap = overview?.sitemapSummary || data.seoSummary;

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
          Sign in with an Administrator account (<span className="mono">admin@home365.uk</span> / <span className="mono">admin365demo</span>) to manage frontend branding, AI SEO content creation, Stripe API keys, membership pricing, and users.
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

  async function handleSaveStripeKeys(e: FormEvent) {
    e.preventDefault();
    setStripeSaving(true);
    setStripeTestResult(null);
    try {
      const payload: Record<string, string> = {};
      if (stripePk.trim()) payload.publishableKey = stripePk.trim();
      if (stripeSk.trim()) payload.secretKey = stripeSk.trim();
      if (stripeWhsec.trim()) payload.webhookSecret = stripeWhsec.trim();
      if (Object.keys(payload).length === 0) {
        onToast('Enter at least one Stripe key (Publishable, Secret, or Webhook Secret) to save.');
        return;
      }
      const res = await apiRequest<{ ok: boolean; stripeGateway: StripeGatewayInfo }>('/api/admin/stripe-keys', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStripePk('');
      setStripeSk('');
      setStripeWhsec('');
      await Promise.all([onRefresh(), loadAdmin()]);
      onToast(`Stripe keys saved securely! Mode: ${res.stripeGateway.mode}`);
    } catch (err) {
      setStripeTestResult({ ok: false, message: err instanceof Error ? err.message : 'Unable to save Stripe keys.' });
    } finally {
      setStripeSaving(false);
    }
  }

  async function handleTestStripeKeys() {
    setStripeSaving(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/admin/stripe-keys/test', {
        method: 'POST',
      });
      setStripeTestResult({ ok: res.ok, message: res.message });
    } catch (err) {
      setStripeTestResult({ ok: false, message: err instanceof Error ? err.message : 'Stripe test failed.' });
    } finally {
      setStripeSaving(false);
    }
  }

  async function handleClearStripeKeys() {
    setStripeSaving(true);
    setStripeTestResult(null);
    try {
      await apiRequest('/api/admin/stripe-keys', { method: 'DELETE' });
      await Promise.all([onRefresh(), loadAdmin()]);
      onToast('Cleared saved Stripe keys — reverted to Stripe Test Sandbox mode.');
    } finally {
      setStripeSaving(false);
    }
  }

  async function handleGenerateAiContent(e: FormEvent) {
    e.preventDefault();
    setAiGenerating(true);
    setLastPublishedUrl(null);
    try {
      const res = await apiRequest<GeneratedDraftResponse>('/api/admin/ai-content/generate', {
        method: 'POST',
        body: JSON.stringify({
          contentType: aiType,
          topic: aiTopic,
          region: aiRegion,
          postcode: aiPostcode,
          audience: aiAudience,
          tone: aiTone,
          customNotes: aiNotes,
        }),
      });
      setAiDraftRes(res);
      const d = res.draft as Record<string, unknown>;
      setDraftTitle(String(d.title || ''));
      setDraftSlug(String(d.slug || ''));
      setDraftSummary(
        String(d.quickAnswer || d.summary || d.moneySavingTip || d.description || '')
      );
      if (res.contentType === 'guide' && Array.isArray(d.sections)) {
        setDraftBody(
          (d.sections as { heading: string; body: string }[])
            .map((s) => `${s.heading}\n${s.body}`)
            .join('\n\n')
        );
      } else {
        setDraftBody(String(d.body || d.description || d.summary || d.moneySavingTip || ''));
      }
      onToast(`AI draft generated (${res.engineSource})! Review and publish to auto-index in sitemap.xml.`);
    } finally {
      setAiGenerating(false);
    }
  }

  async function handlePublishAiDraft() {
    if (!aiDraftRes) return;
    setAiPublishing(true);
    try {
      const mergedDraft: Record<string, unknown> = {
        ...aiDraftRes.draft,
        title: draftTitle,
        slug: draftSlug,
      };
      if (aiDraftRes.contentType === 'guide') {
        mergedDraft.quickAnswer = draftSummary;
        mergedDraft.metaDescription = draftSummary.slice(0, 210);
        const blocks = draftBody.split(/\n\n+/).filter(Boolean);
        if (blocks.length > 0) {
          mergedDraft.sections = blocks.map((blk, idx) => {
            const [firstLine, ...rest] = blk.split('\n');
            return rest.length > 0
              ? { heading: firstLine.trim(), body: rest.join('\n').trim() }
              : { heading: `Section ${idx + 1}`, body: firstLine.trim() };
          });
        }
      } else if (aiDraftRes.contentType === 'deal') {
        mergedDraft.summary = draftSummary || draftBody;
      } else if (aiDraftRes.contentType === 'event') {
        mergedDraft.description = draftBody || draftSummary;
      } else if (aiDraftRes.contentType === 'travel') {
        mergedDraft.moneySavingTip = draftSummary || draftBody;
      } else if (aiDraftRes.contentType === 'discussion') {
        mergedDraft.body = draftBody || draftSummary;
      }

      const res = await apiRequest<{
        ok: boolean;
        dedicatedPath: string;
        sitemapSummary: SeoSitemapSummary;
      }>('/api/admin/ai-content/publish', {
        method: 'POST',
        body: JSON.stringify({
          contentType: aiDraftRes.contentType,
          draft: mergedDraft,
        }),
      });
      setLastPublishedUrl(res.dedicatedPath);
      setAiDraftRes(null);
      await Promise.all([onRefresh(), loadAdmin()]);
      onToast(`Published live at ${res.dedicatedPath} & automatically added to /sitemap.xml (${res.sitemapSummary.totalUrls} URLs)!`);
    } finally {
      setAiPublishing(false);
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

  async function updateUserRole(
    userId: string,
    nextRole: UserType,
    nextTier: 'free' | 'plus' | 'family_pro',
    residencyType?: 'homeowner' | 'tenant'
  ) {
    await apiRequest(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ userType: nextRole, membershipTier: nextTier, residencyType }),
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

  function copyWebhookUrl() {
    const url = liveStripe.webhookUrl || `${window.location.origin}/api/payments/webhook`;
    if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
    onToast('Copied Stripe Webhook URL to clipboard!');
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
              <CreditCard size={12} /> {liveStripe.mode}
            </span>
            {sitemap && (
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noopener noreferrer"
                className="badge badge-neutral"
                style={{ textDecoration: 'none' }}
              >
                <Globe size={12} /> {sitemap.totalUrls} Auto-Indexed Sitemap URLs
              </a>
            )}
          </div>
          <h1 className="page-title">Admin Studio: Frontend CMS, AI Content &amp; Stripe Gateway</h1>
          <p className="page-subtitle">
            Manage live site branding, generate SEO/GEO content with AI, configure Stripe API keys &amp; webhooks, monitor auto-indexed sitemap URLs, and manage users.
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
            <div className="kpi-label">Auto-Indexed Sitemap URLs</div>
            <div className="kpi-value mono">{sitemap?.totalUrls || 0}</div>
            <div className="kpi-sub">Updates automatically in /sitemap.xml</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Registered Accounts</div>
            <div className="kpi-value mono">{overview.metrics.totalUsers}</div>
            <div className="kpi-sub">Home Members, Local Traders &amp; Admins</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Deals &amp; SEO Guides</div>
            <div className="kpi-value mono">{overview.metrics.dealsCount + overview.metrics.guidesCount}</div>
            <div className="kpi-sub">{overview.metrics.dealsCount} vouchers • {overview.metrics.guidesCount} guides</div>
          </div>
        </section>
      )}

      <div className="segmented" role="tablist" style={{ width: 'fit-content', flexWrap: 'wrap' }}>
        <button id="admin-tab-cms" role="tab" aria-selected={adminTab === 'cms'} className={`seg-btn ${adminTab === 'cms' ? 'active' : ''}`} onClick={() => setAdminTab('cms')}>
          <Palette size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Frontend CMS
        </button>
        <button id="admin-tab-ai-content" role="tab" aria-selected={adminTab === 'ai_content'} className={`seg-btn ${adminTab === 'ai_content' ? 'active' : ''}`} onClick={() => setAdminTab('ai_content')}>
          <Wand2 size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          AI Content Studio &amp; SEO
        </button>
        <button id="admin-tab-stripe" role="tab" aria-selected={adminTab === 'stripe'} className={`seg-btn ${adminTab === 'stripe' ? 'active' : ''}`} onClick={() => setAdminTab('stripe')}>
          <CreditCard size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Stripe Keys &amp; Payments ({overview?.payments.length || 0})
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

      {/* TAB 1: FRONTEND CMS */}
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
                <input id="cms-sitename" className="input" value={cfg.siteName} onChange={(e) => setCfg({ ...cfg, siteName: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="cms-tagline">Sidebar Tagline</label>
                <input id="cms-tagline" className="input" value={cfg.tagline} onChange={(e) => setCfg({ ...cfg, tagline: e.target.value })} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="cms-theme">Brand Colour Theme</label>
                <select
                  id="cms-theme"
                  className="select"
                  value={cfg.themePreset}
                  onChange={(e) => setCfg({ ...cfg, themePreset: e.target.value as FrontendConfig['themePreset'] })}
                >
                  <option value="forest">Botanical Forest Teal (Default)</option>
                  <option value="navy">Royal British Navy</option>
                  <option value="terracotta">Warm Terracotta &amp; Clay</option>
                  <option value="emerald">Deep Emerald Slate</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="cms-cta">Hero Primary Button Label</label>
                <input id="cms-cta" className="input" value={cfg.heroPrimaryCta} onChange={(e) => setCfg({ ...cfg, heroPrimaryCta: e.target.value })} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="cms-hero-title">Home Hub Hero Headline</label>
                <input id="cms-hero-title" className="input" value={cfg.heroHeadline} onChange={(e) => setCfg({ ...cfg, heroHeadline: e.target.value })} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="cms-hero-sub">Home Hub Hero Subtitle</label>
                <textarea id="cms-hero-sub" className="textarea" rows={3} value={cfg.heroSubtitle} onChange={(e) => setCfg({ ...cfg, heroSubtitle: e.target.value })} />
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
                <input id="cms-ann-text" className="input" value={cfg.announcementText} onChange={(e) => setCfg({ ...cfg, announcementText: e.target.value })} />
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

      {/* TAB 2: AI CONTENT STUDIO & AUTOMATIC SITEMAP */}
      {adminTab === 'ai_content' && (
        <div className="two-col">
          <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="surface-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="section-heading">AI Content Creator (SEO &amp; GEO Ready)</h2>
                <p className="section-meta">
                  Generate helpful UK guides, local deals, events, travel ideas, or neighbourhood Q&amp;As with dedicated URLs that auto-sync into <span className="mono">/sitemap.xml</span>
                </p>
              </div>
              <Sparkles size={18} color="var(--brand)" />
            </div>

            {/* Quick Presets */}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {AI_TOPIC_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setAiType(preset.contentType);
                    setAiTopic(preset.topic);
                    setAiPostcode(preset.postcode);
                  }}
                >
                  <Wand2 size={12} /> {preset.label}
                </button>
              ))}
            </div>

            <form className="form-grid" onSubmit={handleGenerateAiContent}>
              <div className="form-field">
                <label className="field-label" htmlFor="ai-content-type">Content Type &amp; Dedicated URL</label>
                <select
                  id="ai-content-type"
                  className="select"
                  value={aiType}
                  onChange={(e) => setAiType(e.target.value as AiContentType)}
                >
                  <option value="guide">SEO &amp; GEO Guide (/guides/slug)</option>
                  <option value="deal">Local Deal &amp; Voucher (/deals/slug)</option>
                  <option value="event">Community / Family Event (/events/slug)</option>
                  <option value="travel">UK Family Travel Idea (/travel/slug)</option>
                  <option value="discussion">Neighbourhood Q&amp;A Thread (/community/slug)</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="ai-tone">Editorial Tone</label>
                <select id="ai-tone" className="select" value={aiTone} onChange={(e) => setAiTone(e.target.value)}>
                  <option value="Practical & Money-Saving">Practical &amp; Money-Saving</option>
                  <option value="Hyper-Local Neighbourhood">Hyper-Local Neighbourhood</option>
                  <option value="Step-by-Step Checklist">Step-by-Step Checklist</option>
                </select>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="ai-topic">Topic / Brief</label>
                <input
                  id="ai-topic"
                  className="input"
                  required
                  placeholder="e.g. Richmond TW9 Solar & Heat Pump Boiler Upgrade Grant Guide"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="ai-region">Target Town / Region (GEO)</label>
                <input id="ai-region" className="input" value={aiRegion} onChange={(e) => setAiRegion(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="ai-postcode">Target Postcode (GEO)</label>
                <input id="ai-postcode" className="input mono" value={aiPostcode} onChange={(e) => setAiPostcode(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="ai-audience">Target Audience</label>
                <input id="ai-audience" className="input" value={aiAudience} onChange={(e) => setAiAudience(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="ai-notes">Optional Local Details / Key Points to Include</label>
                <textarea
                  id="ai-notes"
                  className="textarea"
                  rows={2}
                  placeholder="e.g. Mention 14-day PCN discount, local Gas Safe traders, or half-term railcard savings..."
                  value={aiNotes}
                  onChange={(e) => setAiNotes(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <button id="admin-ai-generate-btn" type="submit" className="btn btn-primary" disabled={aiGenerating}>
                  <Sparkles size={15} /> {aiGenerating ? 'Generating SEO/GEO Draft...' : 'Generate Useful Content with AI'}
                </button>
              </div>
            </form>

            {lastPublishedUrl && (
              <div className="scheme-callout" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--brand-ink)' }}>
                  <CheckCircle2 size={16} color="var(--brand)" />
                  Published &amp; auto-added to XML sitemap: <span className="mono">{lastPublishedUrl}</span>
                </span>
                <a className="btn btn-secondary btn-sm" href={lastPublishedUrl} target="_blank" rel="noopener noreferrer">
                  Open Dedicated URL <ExternalLink size={12} />
                </a>
              </div>
            )}

            {aiDraftRes && (
              <div
                id="admin-ai-draft-preview"
                style={{
                  border: '1px solid var(--brand)',
                  borderRadius: 14,
                  padding: 16,
                  background: 'var(--bg-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span className="badge badge-brand">{aiDraftRes.engineSource}</span>
                  <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)' }}>
                    Dedicated URL: {aiDraftRes.dedicatedPath}
                  </span>
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="ai-draft-title">Editable Title</label>
                  <input id="ai-draft-title" className="input" value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="ai-draft-slug">Dedicated SEO Slug</label>
                  <input id="ai-draft-slug" className="input mono" value={draftSlug} onChange={(e) => setDraftSlug(e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="ai-draft-summary">GEO Quick Answer / Summary</label>
                  <textarea id="ai-draft-summary" className="textarea" rows={3} value={draftSummary} onChange={(e) => setDraftSummary(e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="ai-draft-body">Body Content</label>
                  <textarea id="ai-draft-body" className="textarea" rows={6} value={draftBody} onChange={(e) => setDraftBody(e.target.value)} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAiDraftRes(null)}>
                    Discard Draft
                  </button>
                  <button
                    id="admin-ai-publish-btn"
                    type="button"
                    className="btn btn-primary"
                    disabled={aiPublishing}
                    onClick={handlePublishAiDraft}
                  >
                    <Send size={14} /> {aiPublishing ? 'Publishing...' : 'Publish Live & Index in Sitemap.xml'}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Right Column: Live SEO & Automatic XML Sitemap Monitor */}
          <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="surface-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="section-heading">SEO &amp; Automatic XML Sitemap</h2>
                <p className="section-meta">Every newly created URL is added to <span className="mono">/sitemap.xml</span> automatically</p>
              </div>
              <span className="badge badge-brand mono">{sitemap?.totalUrls || 0} URLs</span>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a id="admin-open-sitemap" className="btn btn-primary btn-sm" href="/sitemap.xml" target="_blank" rel="noopener noreferrer">
                <Globe size={14} /> View Live sitemap.xml
              </a>
              <a className="btn btn-secondary btn-sm" href="/robots.txt" target="_blank" rel="noopener noreferrer">
                View robots.txt
              </a>
            </div>

            {sitemap && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                  {Object.entries(sitemap.bySection).map(([section, count]) => (
                    <div
                      key={section}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 10,
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border-hairline)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: '0.82rem',
                      }}
                    >
                      <span style={{ textTransform: 'capitalize', fontWeight: 600 }}>{section}</span>
                      <span className="badge badge-brand mono">{count}</span>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="field-label" style={{ marginBottom: 6 }}>Live Indexed Dedicated URLs (Sample)</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 320, overflowY: 'auto' }}>
                    {sitemap.recentUrls.map((u) => (
                      <a
                        key={u.path}
                        href={u.path}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '7px 10px',
                          borderRadius: 8,
                          border: '1px solid var(--border-hairline)',
                          textDecoration: 'none',
                          color: 'var(--ink-primary)',
                          fontSize: '0.78rem',
                        }}
                      >
                        <span className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {u.path}
                        </span>
                        <span className="badge badge-neutral" style={{ flexShrink: 0 }}>{u.section}</span>
                      </a>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: STRIPE KEYS & PAYMENTS */}
      {adminTab === 'stripe' && overview && (
        <div className="two-col">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Stripe API Keys Configuration Panel */}
            <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="surface-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="section-heading">Complete Stripe Payment Gateway Setup (API Keys)</h2>
                  <p className="section-meta">
                    Add your Stripe Publishable Key, Secret Key, and Webhook Signing Secret to activate live Stripe Hosted Checkout &amp; real refunds immediately
                  </p>
                </div>
                <KeyRound size={18} color="#635bff" />
              </div>

              <div className="scheme-callout" style={{ flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                    Active Mode: {liveStripe.mode}
                  </span>
                  <span className={`badge ${liveStripe.liveConfigured ? 'badge-brand' : 'badge-warning'}`}>
                    {liveStripe.keyMode === 'live'
                      ? 'LIVE KEYS ACTIVE'
                      : liveStripe.keyMode === 'test'
                      ? 'TEST API KEYS ACTIVE'
                      : 'SANDBOX FALLBACK'}
                  </span>
                </div>
                <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                  Publishable: {liveStripe.publishableKeyMasked || 'Not set'} • Secret: {liveStripe.secretKeyMasked || 'Not set'} • Webhook: {liveStripe.webhookSecretMasked || 'Not set'}
                </div>
              </div>

              <form className="form-grid" onSubmit={handleSaveStripeKeys}>
                <div className="form-field full">
                  <label className="field-label" htmlFor="admin-stripe-pk">Stripe Publishable Key (pk_test_... or pk_live_...)</label>
                  <input
                    id="admin-stripe-pk"
                    className="input mono"
                    placeholder={liveStripe.publishableKeyMasked || 'pk_test_51...'}
                    value={stripePk}
                    onChange={(e) => setStripePk(e.target.value)}
                  />
                </div>
                <div className="form-field full">
                  <label className="field-label" htmlFor="admin-stripe-sk">Stripe Secret Key (sk_test_... or sk_live_...)</label>
                  <input
                    id="admin-stripe-sk"
                    className="input mono"
                    type="password"
                    autoComplete="new-password"
                    placeholder={liveStripe.secretKeyMasked || 'sk_test_51...'}
                    value={stripeSk}
                    onChange={(e) => setStripeSk(e.target.value)}
                  />
                </div>
                <div className="form-field full">
                  <label className="field-label" htmlFor="admin-stripe-whsec">Stripe Webhook Signing Secret (whsec_...)</label>
                  <input
                    id="admin-stripe-whsec"
                    className="input mono"
                    type="password"
                    autoComplete="new-password"
                    placeholder={liveStripe.webhookSecretMasked || 'whsec_...'}
                    value={stripeWhsec}
                    onChange={(e) => setStripeWhsec(e.target.value)}
                  />
                </div>

                <div className="form-field full" style={{ background: 'var(--bg-subtle)', padding: '10px 12px', borderRadius: 10 }}>
                  <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--ink-secondary)', marginBottom: 4 }}>
                    Stripe Webhook Endpoint (listen for <span className="mono">checkout.session.completed</span>):
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      className="input mono"
                      readOnly
                      value={liveStripe.webhookUrl || `${window.location.origin}/api/payments/webhook`}
                      style={{ fontSize: '0.78rem' }}
                    />
                    <button type="button" className="btn btn-secondary btn-sm" onClick={copyWebhookUrl}>
                      <Copy size={13} /> Copy
                    </button>
                  </div>
                </div>

                {stripeTestResult && (
                  <div
                    id="stripe-test-result"
                    className="form-field full"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      fontSize: '0.84rem',
                      background: stripeTestResult.ok ? 'var(--brand-soft)' : 'var(--danger-soft)',
                      color: stripeTestResult.ok ? 'var(--brand-ink)' : 'var(--danger)',
                    }}
                  >
                    {stripeTestResult.message}
                  </div>
                )}

                <div className="form-field full" style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <button id="admin-save-stripe-keys-btn" type="submit" className="btn btn-primary" disabled={stripeSaving}>
                    <Save size={14} /> {stripeSaving ? 'Saving...' : 'Save Stripe Keys'}
                  </button>
                  <button
                    id="admin-test-stripe-btn"
                    type="button"
                    className="btn btn-secondary"
                    disabled={stripeSaving}
                    onClick={handleTestStripeKeys}
                  >
                    <CheckCircle2 size={14} /> Test Stripe Connection
                  </button>
                  {liveStripe.source === 'admin_panel' && (
                    <button
                      id="admin-clear-stripe-keys-btn"
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      disabled={stripeSaving}
                      onClick={handleClearStripeKeys}
                    >
                      Clear Keys
                    </button>
                  )}
                </div>
              </form>
            </section>

            {/* Transactions Ledger */}
            <section className="surface surface-pad">
              <div className="surface-header">
                <div>
                  <h2 className="section-heading">Stripe Transactions Ledger</h2>
                  <p className="section-meta">Payments from Home Members, Car/House Sellers, and Local Traders</p>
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
          </div>

          <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <h2 className="section-heading">Stripe Product &amp; Service Pricing</h2>
              <p className="section-meta">Configure GBP prices for boosts, trader spotlights, and booking deposits</p>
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

      {/* TAB 4: MEMBERSHIP PRICING */}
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

      {/* TAB 5: SIMPLIFIED USERS & MODERATION */}
      {adminTab === 'users' && overview && (
        <div className="two-col">
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">User Directory &amp; Simplified Roles</h2>
                <p className="section-meta">3 clear roles: Home Member, Local Trader, and Admin</p>
              </div>
            </div>
            <div className="ledger-list">
              {overview.users.map((u) => {
                const simpleRole: 'member' | 'local_trader' | 'admin' =
                  u.userType === 'admin' ? 'admin' : u.userType === 'local_trader' ? 'local_trader' : 'member';
                return (
                  <div key={u.id} className="ledger-row" style={{ flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{u.name}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                        {u.email} • {u.postcode} ({u.residencyType === 'tenant' ? 'Tenant' : 'Homeowner'})
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        className="select"
                        style={{ width: 'auto', padding: '5px 8px', fontSize: '0.82rem' }}
                        value={simpleRole}
                        onChange={(e) => updateUserRole(u.id, e.target.value as UserType, u.membershipTier, u.residencyType)}
                      >
                        <option value="member">Home Member</option>
                        <option value="local_trader">Local Trader</option>
                        <option value="admin">Admin</option>
                      </select>
                      <select
                        className="select"
                        style={{ width: 'auto', padding: '5px 8px', fontSize: '0.82rem' }}
                        value={u.membershipTier}
                        onChange={(e) =>
                          updateUserRole(u.id, simpleRole, e.target.value as 'free' | 'plus' | 'family_pro', u.residencyType)
                        }
                      >
                        <option value="free">Free</option>
                        <option value="plus">Plus</option>
                        <option value="family_pro">Family Pro</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Quick Frontend Content Moderation</h2>
                <p className="section-meta">Review and moderate active marketplace listings &amp; guides</p>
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
