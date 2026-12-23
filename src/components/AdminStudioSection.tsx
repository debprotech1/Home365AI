import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Activity,
  BadgeCheck,
  Ban,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Lock,
  Megaphone,
  Palette,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { apiRequest, formatGBP } from '../lib/api';
import type {
  AdminAuditEntry,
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
  adminAuditLog?: AdminAuditEntry[];
  systemHealth?: {
    uptimeSeconds: number;
    nodeVersion: string;
    datastoreBytes: number;
    sitemapUrls: number;
    stripeMode: string;
    whatsappMode: string;
    aiEngineMode: string;
    collections: Record<string, number>;
  };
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
    label: 'Job Loss & Redundancy Support Guide',
    contentType: 'guide',
    topic: 'UK Job Loss Support: New Style JSA, Universal Credit & Mortgage Charter Guide',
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
  const [adminTab, setAdminTab] = useState<'cms' | 'ai_content' | 'stripe' | 'plans' | 'users' | 'ops'>('cms');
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

  // Platform Ops & Broadcast State
  const [bcTitle, setBcTitle] = useState('');
  const [bcMessage, setBcMessage] = useState('');
  const [bcCategory, setBcCategory] = useState('Energy & Bills');
  const [bcUrgency, setBcUrgency] = useState<'action_needed' | 'new_rule' | 'money_saver'>('action_needed');
  const [bcSendUpdates, setBcSendUpdates] = useState(true);
  const [bcUpdateBanner, setBcUpdateBanner] = useState(false);
  const [bcLogWa, setBcLogWa] = useState(true);
  const [bcSending, setBcSending] = useState(false);
  const [bcResult, setBcResult] = useState<{ dedicatedPath?: string; waLink?: string } | null>(null);

  // Moderation collection switcher
  const [modCollection, setModCollection] = useState<'listings' | 'services' | 'deals' | 'contentGuides' | 'latestUpdates' | 'discussions'>('listings');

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

  async function toggleUserSuspend(u: AuthUser) {
    await apiRequest(`/api/admin/users/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ suspended: !u.suspended }),
    });
    await Promise.all([onRefresh(), loadAdmin()]);
    onToast(u.suspended ? `Reactivated ${u.email}.` : `Suspended ${u.email}.`);
  }

  async function toggleTraderVerify(serviceId: string, patch: { warrantyPartner?: boolean; featured?: boolean }, name: string) {
    await apiRequest(`/api/admin/services/${serviceId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await Promise.all([onRefresh(), loadAdmin()]);
    onToast(`Updated trader verification/spotlight for ${name}.`);
  }

  async function toggleListingFlag(listingId: string, patch: { verified?: boolean; featured?: boolean }, title: string) {
    await apiRequest(`/api/admin/listings/${listingId}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    await Promise.all([onRefresh(), loadAdmin()]);
    onToast(`Updated flags on "${title}".`);
  }

  async function handleBroadcast(e: FormEvent) {
    e.preventDefault();
    setBcSending(true);
    setBcResult(null);
    try {
      const res = await apiRequest<{ ok: boolean; dedicatedPath?: string; waLink?: string }>('/api/admin/broadcast', {
        method: 'POST',
        body: JSON.stringify({
          title: bcTitle,
          message: bcMessage,
          category: bcCategory,
          urgency: bcUrgency,
          sendToUpdates: bcSendUpdates,
          updateBanner: bcUpdateBanner,
          logWhatsapp: bcLogWa,
        }),
      });
      setBcResult(res);
      setBcTitle('');
      setBcMessage('');
      await Promise.all([onRefresh(), loadAdmin()]);
      onToast('Platform broadcast published across selected channels!');
    } finally {
      setBcSending(false);
    }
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
          <h1 className="page-title">Admin Studio: CMS, AI Content, Stripe &amp; Platform Ops</h1>
          <p className="page-subtitle">
            Manage live site branding, generate SEO/GEO content with AI, configure Stripe API keys, broadcast UK updates, verify traders, export CSV/JSON backups, and inspect the Admin Audit Log.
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
            <div className="kpi-label">Admin Audit Events</div>
            <div className="kpi-value mono">{(overview.adminAuditLog || []).length}</div>
            <div className="kpi-sub">Tracked security &amp; ops history</div>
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
          AI Content &amp; SEO
        </button>
        <button id="admin-tab-stripe" role="tab" aria-selected={adminTab === 'stripe'} className={`seg-btn ${adminTab === 'stripe' ? 'active' : ''}`} onClick={() => setAdminTab('stripe')}>
          <CreditCard size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Stripe ({overview?.payments.length || 0})
        </button>
        <button id="admin-tab-plans" role="tab" aria-selected={adminTab === 'plans'} className={`seg-btn ${adminTab === 'plans' ? 'active' : ''}`} onClick={() => setAdminTab('plans')}>
          <Crown size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Plans
        </button>
        <button id="admin-tab-users" role="tab" aria-selected={adminTab === 'users'} className={`seg-btn ${adminTab === 'users' ? 'active' : ''}`} onClick={() => setAdminTab('users')}>
          <Users size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Users &amp; Moderation ({overview?.users.length || 0})
        </button>
        <button id="admin-tab-ops" role="tab" aria-selected={adminTab === 'ops'} className={`seg-btn ${adminTab === 'ops' ? 'active' : ''}`} onClick={() => setAdminTab('ops')}>
          <Activity size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Platform Ops &amp; Backups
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

      {/* TAB 5: SIMPLIFIED USERS, TRADER VERIFICATION & MULTI-COLLECTION MODERATION */}
      {adminTab === 'users' && overview && (
        <div className="two-col">
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">User Directory, Roles &amp; Access Control</h2>
                <p className="section-meta">3 clear roles (Home Member, Local Trader, Admin) plus account suspend/reactivate</p>
              </div>
            </div>
            <div className="ledger-list">
              {overview.users.map((u) => {
                const simpleRole: 'member' | 'local_trader' | 'admin' =
                  u.userType === 'admin' ? 'admin' : u.userType === 'local_trader' ? 'local_trader' : 'member';
                const isSelf = u.id === data.currentUser?.id;
                return (
                  <div key={u.id} className="ledger-row" style={{ flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 600 }}>{u.name}</span>
                        {u.suspended && <span className="badge badge-danger">Suspended</span>}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                        {u.email} • {u.postcode} ({u.residencyType === 'tenant' ? 'Tenant' : 'Homeowner'})
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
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
                      {!isSelf && (
                        <button
                          id={`admin-suspend-${u.id}`}
                          type="button"
                          className={`btn btn-sm ${u.suspended ? 'btn-primary' : 'btn-danger-ghost'}`}
                          onClick={() => toggleUserSuspend(u)}
                        >
                          <Ban size={12} /> {u.suspended ? 'Reactivate' : 'Suspend'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="surface-header" style={{ marginBottom: 0 }}>
              <div>
                <h2 className="section-heading">Multi-Collection Moderation &amp; Verification</h2>
                <p className="section-meta">Verify Local Traders, feature listings, or moderate any content hub</p>
              </div>
              <select
                id="admin-mod-collection"
                className="select"
                style={{ width: 'auto', minWidth: 165, fontSize: '0.82rem' }}
                value={modCollection}
                onChange={(e) =>
                  setModCollection(
                    e.target.value as 'listings' | 'services' | 'deals' | 'contentGuides' | 'latestUpdates' | 'discussions'
                  )
                }
              >
                <option value="listings">Marketplace Listings ({data.listings.length})</option>
                <option value="services">Local Traders ({data.services.length})</option>
                <option value="deals">Deals &amp; Vouchers ({(data.deals || []).length})</option>
                <option value="contentGuides">SEO Guides ({(data.contentGuides || []).length})</option>
                <option value="latestUpdates">Latest UK Updates ({(data.latestUpdates || []).length})</option>
                <option value="discussions">Discussion Board ({data.discussions.length})</option>
              </select>
            </div>

            <div className="ledger-list">
              {modCollection === 'listings' &&
                data.listings.map((l) => (
                  <div key={l.id} className="ledger-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{l.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                        {formatGBP(l.price)} • {l.sellerName} {l.featured ? '• Featured ★' : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button
                        className={`btn btn-sm ${l.featured ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => toggleListingFlag(l.id, { featured: !l.featured }, l.title)}
                      >
                        <Star size={12} /> {l.featured ? 'Featured' : 'Feature'}
                      </button>
                      <button className="btn btn-danger-ghost btn-sm" onClick={() => moderateDelete('listings', l.id, l.title)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}

              {modCollection === 'services' &&
                data.services.map((s) => (
                  <div key={s.id} className="ledger-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{s.businessName}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                        {s.category} • {s.coverage} • {s.warrantyPartner ? 'Verified Partner ✓' : 'Standard'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
                      <button
                        id={`admin-verify-trader-${s.id}`}
                        className={`btn btn-sm ${s.warrantyPartner ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => toggleTraderVerify(s.id, { warrantyPartner: !s.warrantyPartner }, s.businessName)}
                      >
                        <BadgeCheck size={12} /> {s.warrantyPartner ? 'Verified' : 'Verify'}
                      </button>
                      <button
                        className={`btn btn-sm ${s.featured ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => toggleTraderVerify(s.id, { featured: !s.featured }, s.businessName)}
                      >
                        <Star size={12} /> {s.featured ? 'Spotlight' : 'Boost'}
                      </button>
                      <button className="btn btn-danger-ghost btn-sm" onClick={() => moderateDelete('services', s.id, s.businessName)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}

              {modCollection === 'deals' &&
                (data.deals || []).map((d) => (
                  <div key={d.id} className="ledger-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{d.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                        {d.brand} • Code {d.voucherCode} • {d.claims} claims
                      </div>
                    </div>
                    <button className="btn btn-danger-ghost btn-sm" onClick={() => moderateDelete('deals', d.id, d.title)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}

              {modCollection === 'contentGuides' &&
                (data.contentGuides || []).map((g) => (
                  <div key={g.id} className="ledger-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{g.title}</div>
                      <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)' }}>
                        /guides/{g.slug}
                      </div>
                    </div>
                    <button className="btn btn-danger-ghost btn-sm" onClick={() => moderateDelete('contentGuides', g.id, g.title)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}

              {modCollection === 'latestUpdates' &&
                (data.latestUpdates || []).map((u) => (
                  <div key={u.id} className="ledger-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{u.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                        {u.source} • {u.effectiveDate}
                      </div>
                    </div>
                    <button className="btn btn-danger-ghost btn-sm" onClick={() => moderateDelete('latestUpdates', u.id, u.title)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}

              {modCollection === 'discussions' &&
                data.discussions.map((p) => (
                  <div key={p.id} className="ledger-row">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{p.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                        {p.author} • {p.postcode} • {p.replies.length} replies
                      </div>
                    </div>
                    <button className="btn btn-danger-ghost btn-sm" onClick={() => moderateDelete('discussions', p.id, p.title)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 6: PLATFORM OPS, BROADCASTS, EXPORTS & AUDIT LOG */}
      {adminTab === 'ops' && overview && (
        <div className="two-col">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Multi-Channel Broadcast Composer */}
            <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="surface-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="section-heading">Multi-Channel Platform Broadcast</h2>
                  <p className="section-meta">
                    Publish urgent UK household updates simultaneously to Latest Updates (auto-indexed in sitemap), Global Banner &amp; WhatsApp
                  </p>
                </div>
                <Megaphone size={18} color="var(--brand)" />
              </div>

              <form id="admin-broadcast-form" className="form-grid" onSubmit={handleBroadcast}>
                <div className="form-field full">
                  <label className="field-label" htmlFor="bc-title">Broadcast Headline</label>
                  <input
                    id="bc-title"
                    className="input"
                    required
                    placeholder="e.g. Winter Energy Support & Job Loss Social Tariff Window Open"
                    value={bcTitle}
                    onChange={(e) => setBcTitle(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="bc-cat">Category</label>
                  <select id="bc-cat" className="select" value={bcCategory} onChange={(e) => setBcCategory(e.target.value)}>
                    <option value="Energy & Bills">Energy &amp; Bills</option>
                    <option value="Tax & Benefits">Tax &amp; Benefits</option>
                    <option value="Housing & Rent">Housing &amp; Rent</option>
                    <option value="Local Safety">Local Safety</option>
                    <option value="Platform & UK Alert">Platform &amp; UK Alert</option>
                  </select>
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="bc-urg">Priority</label>
                  <select
                    id="bc-urg"
                    className="select"
                    value={bcUrgency}
                    onChange={(e) => setBcUrgency(e.target.value as 'action_needed' | 'new_rule' | 'money_saver')}
                  >
                    <option value="action_needed">Action Needed</option>
                    <option value="money_saver">Money Saver</option>
                    <option value="new_rule">New UK Rule</option>
                  </select>
                </div>
                <div className="form-field full">
                  <label className="field-label" htmlFor="bc-msg">Message Details</label>
                  <textarea
                    id="bc-msg"
                    className="textarea"
                    rows={3}
                    required
                    placeholder="Clear, actionable update for all UK households on Home365AI..."
                    value={bcMessage}
                    onChange={(e) => setBcMessage(e.target.value)}
                  />
                </div>
                <div className="form-field full" style={{ gap: 8 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 600 }}>
                    <input type="checkbox" checked={bcSendUpdates} onChange={(e) => setBcSendUpdates(e.target.checked)} />
                    Publish to Latest UK Updates &amp; Auto-Index in /sitemap.xml
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 600 }}>
                    <input type="checkbox" checked={bcUpdateBanner} onChange={(e) => setBcUpdateBanner(e.target.checked)} />
                    Pin to Global Top Announcement Banner
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', fontWeight: 600 }}>
                    <input type="checkbox" checked={bcLogWa} onChange={(e) => setBcLogWa(e.target.checked)} />
                    Log &amp; Generate WhatsApp Broadcast Link
                  </label>
                </div>
                <div className="form-field full">
                  <button id="admin-broadcast-submit-btn" type="submit" className="btn btn-primary" disabled={bcSending}>
                    <Send size={14} /> {bcSending ? 'Broadcasting...' : 'Publish Multi-Channel Broadcast'}
                  </button>
                </div>
              </form>

              {bcResult && (
                <div id="admin-broadcast-result" className="scheme-callout" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <span style={{ fontWeight: 600, color: 'var(--brand-ink)' }}>
                    Broadcast live{bcResult.dedicatedPath ? ` at ${bcResult.dedicatedPath}` : ''}!
                  </span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {bcResult.dedicatedPath && (
                      <a className="btn btn-secondary btn-sm" href={bcResult.dedicatedPath} target="_blank" rel="noopener noreferrer">
                        Open Update <ExternalLink size={12} />
                      </a>
                    )}
                    {bcResult.waLink && (
                      <a className="btn btn-whatsapp btn-sm" href={bcResult.waLink} target="_blank" rel="noopener noreferrer">
                        Share on WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* One-Click Data Exports & Backups */}
            <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="surface-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="section-heading">Platform Backups &amp; Accounting Exports</h2>
                  <p className="section-meta">Download sanitized JSON datastore backups or CSV reports for users &amp; Stripe revenue</p>
                </div>
                <Download size={18} color="var(--brand)" />
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a id="admin-export-backup" className="btn btn-primary btn-sm" href="/api/admin/export/backup" download>
                  <Download size={14} /> Full JSON Backup
                </a>
                <a id="admin-export-users" className="btn btn-secondary btn-sm" href="/api/admin/export/users.csv" download>
                  <Download size={14} /> Users CSV ({overview.users.length})
                </a>
                <a id="admin-export-payments" className="btn btn-secondary btn-sm" href="/api/admin/export/payments.csv" download>
                  <Download size={14} /> Stripe Payments CSV ({overview.payments.length})
                </a>
              </div>
            </section>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Live System Health & Diagnostics */}
            {overview.systemHealth && (
              <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="surface-header" style={{ marginBottom: 0 }}>
                  <div>
                    <h2 className="section-heading">Live System Health &amp; Diagnostics</h2>
                    <p className="section-meta">Runtime status, storage footprint, and active integrations</p>
                  </div>
                  <span className="badge badge-brand">Healthy</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, fontSize: '0.8rem' }}>
                  <div style={{ padding: '9px 11px', borderRadius: 10, background: 'var(--bg-subtle)' }}>
                    <div style={{ color: 'var(--ink-tertiary)' }}>Server Uptime</div>
                    <div className="mono" style={{ fontWeight: 700 }}>{overview.systemHealth.uptimeSeconds}s ({overview.systemHealth.nodeVersion})</div>
                  </div>
                  <div style={{ padding: '9px 11px', borderRadius: 10, background: 'var(--bg-subtle)' }}>
                    <div style={{ color: 'var(--ink-tertiary)' }}>Datastore Footprint</div>
                    <div className="mono" style={{ fontWeight: 700 }}>{(overview.systemHealth.datastoreBytes / 1024).toFixed(1)} KB</div>
                  </div>
                  <div style={{ padding: '9px 11px', borderRadius: 10, background: 'var(--bg-subtle)' }}>
                    <div style={{ color: 'var(--ink-tertiary)' }}>AI Content Engine</div>
                    <div style={{ fontWeight: 600 }}>{overview.systemHealth.aiEngineMode}</div>
                  </div>
                  <div style={{ padding: '9px 11px', borderRadius: 10, background: 'var(--bg-subtle)' }}>
                    <div style={{ color: 'var(--ink-tertiary)' }}>WhatsApp Mode</div>
                    <div style={{ fontWeight: 600 }}>{overview.systemHealth.whatsappMode}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {Object.entries(overview.systemHealth.collections).map(([col, cnt]) => (
                    <span key={col} className="badge badge-neutral mono">
                      {col}: {cnt}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Admin Security & Activity Audit Log */}
            <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="surface-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="section-heading">Admin Activity &amp; Audit Log</h2>
                  <p className="section-meta">Every CMS edit, AI publish, trader verification, refund, and export is logged</p>
                </div>
                <span className="badge badge-neutral mono">{(overview.adminAuditLog || []).length} events</span>
              </div>
              <div id="admin-audit-log-list" style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 340, overflowY: 'auto' }}>
                {(overview.adminAuditLog || []).map((entry) => (
                  <div
                    key={entry.id}
                    style={{
                      padding: '9px 11px',
                      borderRadius: 10,
                      border: '1px solid var(--border-hairline)',
                      background: 'var(--bg-subtle)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="badge badge-brand mono" style={{ fontSize: '0.7rem' }}>{entry.action}</span>
                      <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-tertiary)' }}>
                        {new Date(entry.createdAt).toLocaleString('en-GB')}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-primary)', marginTop: 4 }}>{entry.summary}</div>
                    <div style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)', marginTop: 2 }}>Actor: {entry.actor}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
