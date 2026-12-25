import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CalendarHeart,
  Car,
  Compass,
  Crown,
  Gift,
  Landmark,
  LayoutGrid,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  MessagesSquare,
  Phone,
  PiggyBank,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Tag,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { apiRequest } from './lib/api';
import { OverviewSection } from './components/OverviewSection';
import { PublicHomePage } from './components/PublicHomePage';
import { LandingHeroBanner, type LandingHubKey } from './components/LandingHeroBanner';
import { AgentStudioSection } from './components/AgentStudioSection';
import { AgentDrawer } from './components/AgentDrawer';
import { AdminStudioSection } from './components/AdminStudioSection';
import { BillsSavingsSection } from './components/BillsSavingsSection';
import { RightsBenefitsSection } from './components/RightsBenefitsSection';
import { CalendarWarrantiesSection } from './components/CalendarWarrantiesSection';
import { AlertsFinesSection } from './components/AlertsFinesSection';
import { MarketplaceSection } from './components/MarketplaceSection';
import { ServicesSection } from './components/ServicesSection';
import { DealsSection } from './components/DealsSection';
import { MembershipSection } from './components/MembershipSection';
import { FamilyEventsSection } from './components/FamilyEventsSection';
import { ContentHubSection } from './components/ContentHubSection';
import { WhatsAppHubSection } from './components/WhatsAppHubSection';
import { DiscussionSection } from './components/DiscussionSection';
import { NeighboursSection } from './components/NeighboursSection';
import { AuthModal } from './components/AuthModal';
import { InviteFriendsModal } from './components/InviteFriendsModal';
import { EmergencyNumbersModal } from './components/EmergencyNumbersModal';
import { StripeCheckoutModal, type StripeCheckoutIntent } from './components/StripeCheckoutModal';
import type { FrontendConfig, PortalData, PortalTab, UserType } from './types/portal';

interface ToastState {
  message: string;
  link?: { label: string; href: string };
}

type HubId = 'overview' | 'money' | 'home_ops' | 'market' | 'family' | 'community' | 'admin';

const USER_TYPE_LABELS: Record<UserType, string> = {
  member: 'Home Member',
  homeowner: 'Home Member',
  tenant: 'Home Member',
  local_trader: 'Local Trader',
  community_host: 'Home Member',
  admin: 'Admin',
};

const THEME_PRESETS: Record<
  FrontendConfig['themePreset'],
  { brand: string; hover: string; soft: string; ink: string }
> = {
  forest: { brand: '#123c33', hover: '#0c2b24', soft: '#ecf3f0', ink: '#0f332b' },
  navy: { brand: '#162640', hover: '#0f1b2e', soft: '#edf1f7', ink: '#122036' },
  terracotta: { brand: '#7d3822', hover: '#612a18', soft: '#f8eee9', ink: '#692d1a' },
  emerald: { brand: '#0e473a', hover: '#09342a', soft: '#eaf4f1', ink: '#0b3c31' },
};

function getInitialRoute(): {
  hub: HubId;
  sub: string;
  guideSlug: string | null;
  areaSlug: string | null;
  benefitsSub: 'benefits' | 'updates' | 'rights';
} {
  const path = window.location.pathname || '/';
  if (path.startsWith('/guides/')) {
    const slug = decodeURIComponent(path.replace(/^\/guides\//, '').replace(/\/$/, ''));
    return { hub: 'community', sub: 'content', guideSlug: slug || null, areaSlug: null, benefitsSub: 'benefits' };
  }
  if (path.startsWith('/areas/')) {
    const slug = decodeURIComponent(path.replace(/^\/areas\//, '').replace(/\/$/, ''));
    return { hub: 'overview', sub: 'overview', guideSlug: null, areaSlug: slug || null, benefitsSub: 'benefits' };
  }
  if (path.startsWith('/benefits/')) {
    return { hub: 'money', sub: 'benefits', guideSlug: null, areaSlug: null, benefitsSub: 'benefits' };
  }
  if (path.startsWith('/updates/')) {
    return { hub: 'money', sub: 'benefits', guideSlug: null, areaSlug: null, benefitsSub: 'updates' };
  }
  if (path.startsWith('/rights/')) {
    return { hub: 'money', sub: 'benefits', guideSlug: null, areaSlug: null, benefitsSub: 'rights' };
  }
  if (path.startsWith('/marketplace/')) {
    return { hub: 'market', sub: 'marketplace', guideSlug: null, areaSlug: null, benefitsSub: 'benefits' };
  }
  if (path.startsWith('/traders/')) {
    return { hub: 'market', sub: 'services', guideSlug: null, areaSlug: null, benefitsSub: 'benefits' };
  }
  if (path.startsWith('/deals/')) {
    return { hub: 'money', sub: 'deals', guideSlug: null, areaSlug: null, benefitsSub: 'benefits' };
  }
  if (path.startsWith('/events/') || path.startsWith('/travel/')) {
    return { hub: 'family', sub: 'family', guideSlug: null, areaSlug: null, benefitsSub: 'benefits' };
  }
  if (path.startsWith('/community/')) {
    return { hub: 'community', sub: 'discussions', guideSlug: null, areaSlug: null, benefitsSub: 'benefits' };
  }
  return { hub: 'overview', sub: 'overview', guideSlug: null, areaSlug: null, benefitsSub: 'benefits' };
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [data, setData] = useState<PortalData | null>(null);
  const [activeHub, setActiveHub] = useState<HubId>(initialRoute.hub);
  const [homeSub, setHomeSub] = useState<'overview' | 'agent'>('overview');
  const [moneySub, setMoneySub] = useState<'bills' | 'benefits' | 'deals' | 'membership'>(
    initialRoute.sub === 'deals'
      ? 'deals'
      : initialRoute.sub === 'benefits'
      ? 'benefits'
      : 'bills'
  );
  const [benefitsInitialSub] = useState<'benefits' | 'updates' | 'rights'>(initialRoute.benefitsSub);
  const [opsSub, setOpsSub] = useState<'calendar' | 'alerts'>('calendar');
  const [marketSub, setMarketSub] = useState<'marketplace' | 'services'>(
    initialRoute.sub === 'services' ? 'services' : 'marketplace'
  );
  const [communitySub, setCommunitySub] = useState<'neighbours' | 'whatsapp' | 'discussions' | 'content'>(
    initialRoute.sub === 'content'
      ? 'content'
      : initialRoute.sub === 'discussions'
      ? 'discussions'
      : 'neighbours'
  );
  const [initialGuideSlug, setInitialGuideSlug] = useState<string | null>(initialRoute.guideSlug);
  const [activeAreaSlug, setActiveAreaSlug] = useState<string | null>(initialRoute.areaSlug);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showAgentDrawer, setShowAgentDrawer] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [checkoutIntent, setCheckoutIntent] = useState<StripeCheckoutIntent | null>(null);

  // Profile editor fields
  const [householdName, setHouseholdName] = useState('');
  const [memberName, setMemberName] = useState('');
  const [userType, setUserType] = useState<UserType>('member');
  const [residencyType, setResidencyType] = useState<'homeowner' | 'tenant'>('homeowner');
  const [postcode, setPostcode] = useState('');
  const [town, setTown] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');

  const showToast = useCallback((message: string, link?: { label: string; href: string }) => {
    setToast({ message, link });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 5500);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadPortal = useCallback(async () => {
    try {
      const payload = await apiRequest<PortalData>('/api/bootstrap');
      setData(payload);
      setHouseholdName(payload.profile.householdName);
      setMemberName(payload.profile.memberName);
      setUserType(payload.profile.userType || 'member');
      setResidencyType(payload.profile.residencyType || 'homeowner');
      setPostcode(payload.profile.postcode);
      setTown(payload.profile.town);
      setWhatsappNumber(payload.profile.whatsappNumber);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load portal data.');
    }
  }, []);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  // Apply live Admin CMS theme preset to root CSS variables
  useEffect(() => {
    const presetKey = data?.frontendConfig?.themePreset || 'forest';
    const colors = THEME_PRESETS[presetKey] || THEME_PRESETS.forest;
    const root = document.documentElement;
    root.style.setProperty('--brand', colors.brand);
    root.style.setProperty('--brand-hover', colors.hover);
    root.style.setProperty('--brand-soft', colors.soft);
    root.style.setProperty('--brand-ink', colors.ink);
    if (data?.frontendConfig?.siteName) {
      document.title = `${data.frontendConfig.siteName} — ${data.frontendConfig.tagline}`;
    }
  }, [data?.frontendConfig]);

  // Handle return from hosted Stripe Checkout (?payment_status=success&session_id=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('payment_status');
    const sessionId = params.get('session_id');
    if (status === 'success' && sessionId) {
      apiRequest('/api/payments/verify-session', {
        method: 'POST',
        body: JSON.stringify({ sessionId }),
      })
        .then(async () => {
          await loadPortal();
          showToast('Stripe payment verified and activated on your account!');
          window.history.replaceState(null, '', window.location.pathname);
        })
        .catch(() => {});
    } else if (status === 'cancelled') {
      showToast('Stripe checkout was cancelled — no charge was made.');
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [loadPortal, showToast]);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        householdName,
        memberName,
        userType: userType === 'local_trader' ? 'local_trader' : 'member',
        residencyType,
        postcode,
        town,
        whatsappNumber,
      }),
    });
    setShowProfileModal(false);
    await loadPortal();
    showToast(`Profile updated (${userType === 'local_trader' ? 'Local Trader' : 'Home Member'}).`);
  }

  async function handleLogout() {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    if (activeHub === 'admin') {
      setActiveHub('overview');
    }
    await loadPortal();
    showToast('Signed out of your account.');
  }

  function navigateTo(target: PortalTab) {
    setSidebarOpen(false);
    if (target === 'overview') {
      setActiveHub('overview');
      setHomeSub('overview');
    } else if (target === 'agent') {
      setActiveHub('overview');
      setHomeSub('agent');
    } else if (target === 'admin') {
      setActiveHub('admin');
    } else if (target === 'money' || target === 'bills') {
      setActiveHub('money');
      setMoneySub('bills');
    } else if (target === 'benefits') {
      setActiveHub('money');
      setMoneySub('benefits');
    } else if (target === 'deals') {
      setActiveHub('money');
      setMoneySub('deals');
    } else if (target === 'membership') {
      setActiveHub('money');
      setMoneySub('membership');
    } else if (target === 'home_ops' || target === 'calendar') {
      setActiveHub('home_ops');
      setOpsSub('calendar');
    } else if (target === 'alerts') {
      setActiveHub('home_ops');
      setOpsSub('alerts');
    } else if (target === 'market' || target === 'marketplace') {
      setActiveHub('market');
      setMarketSub('marketplace');
    } else if (target === 'services') {
      setActiveHub('market');
      setMarketSub('services');
    } else if (target === 'family') {
      setActiveHub('family');
    } else if (target === 'community' || target === 'neighbours') {
      setActiveHub('community');
      setCommunitySub('neighbours');
    } else if (target === 'whatsapp') {
      setActiveHub('community');
      setCommunitySub('whatsapp');
    } else if (target === 'discussions') {
      setActiveHub('community');
      setCommunitySub('discussions');
    } else if (target === 'content') {
      setActiveHub('community');
      setCommunitySub('content');
    }

    if (target !== 'content' && window.location.pathname.startsWith('/guides/') && window.history?.replaceState) {
      window.history.replaceState(null, '', '/');
      setInitialGuideSlug(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  if (error) {
    return (
      <div style={{ padding: 40, maxWidth: 520, margin: '60px auto' }} className="surface">
        <h1 className="section-heading">Unable to connect to Home365AI</h1>
        <p style={{ marginTop: 8, color: 'var(--ink-secondary)' }}>{error}</p>
        <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={loadPortal}>
          Retry Connection
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="brand-name">Home365AI</div>
          <p style={{ color: 'var(--ink-tertiary)', marginTop: 6 }}>Loading your household portal...</p>
        </div>
      </div>
    );
  }

  const cfg = data.frontendConfig;
  const enabledMods = cfg?.enabledModules || {
    money: true,
    home_ops: true,
    market: true,
    family: true,
    community: true,
    aiAgent: true,
    deals: true,
    neighbours: true,
  };
  const isAdmin = data.currentUser?.userType === 'admin';
  const incomingNeighbours = (data.neighbours || []).filter((n) => n.connectionStatus === 'incoming').length;
  const openFines = (data.fines || []).filter((f) => f.status !== 'resolved').length;
  const unreadUpdates = (data.latestUpdates || []).filter((u) => !u.read).length;
  const activeRole: UserType = data.profile.userType || data.profile.residencyType || 'member';

  const primaryNav: {
    id: HubId;
    label: string;
    shortLabel: string;
    subtitle: string;
    icon: typeof LayoutGrid;
    badge?: string | number;
    visible: boolean;
  }[] = [
    {
      id: 'overview',
      label: 'Home Hub',
      shortLabel: 'Home',
      subtitle: 'Overview, Calendar & Concierge',
      icon: LayoutGrid,
      visible: true,
    },
    {
      id: 'money',
      label: 'Bills, Benefits & Rights',
      shortLabel: 'Bills & Benefits',
      subtitle: 'Savings, Govt. grants & law',
      icon: PiggyBank,
      badge: unreadUpdates > 0 ? `${unreadUpdates} new` : undefined,
      visible: enabledMods.money !== false,
    },
    {
      id: 'home_ops',
      label: 'Calendar & Safety',
      shortLabel: 'Calendar',
      subtitle: 'Warranties, fines & alerts',
      icon: CalendarClock,
      badge: openFines > 0 ? openFines : undefined,
      visible: enabledMods.home_ops !== false,
    },
    {
      id: 'market',
      label: 'Marketplace & Traders',
      shortLabel: 'Marketplace',
      subtitle: 'Cars, homes & local pros',
      icon: Store,
      visible: enabledMods.market !== false,
    },
    {
      id: 'family',
      label: 'Family, Kids & Travel',
      shortLabel: 'Family',
      subtitle: 'Points, trips & events',
      icon: CalendarHeart,
      visible: enabledMods.family !== false,
    },
    {
      id: 'community',
      label: 'Neighbours & Social',
      shortLabel: 'Neighbours',
      subtitle: 'Next door, WhatsApp & guides',
      icon: Users,
      badge: incomingNeighbours > 0 ? `${incomingNeighbours}` : undefined,
      visible: enabledMods.community !== false,
    },
    {
      id: 'admin',
      label: 'Admin Studio',
      shortLabel: 'Admin',
      subtitle: 'Platform CMS, ops & Stripe',
      icon: ShieldCheck,
      visible: isAdmin,
    },
  ];

  const isLoggedIn = Boolean(data.currentUser);
  const displayMemberName = data.currentUser?.name || data.profile.memberName;

  const initials = displayMemberName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const tierLabel =
    data.profile.membershipTier === 'family_pro'
      ? 'Family Pro'
      : data.profile.membershipTier === 'plus'
      ? 'Plus'
      : 'Free';

  const brandMonogram = (cfg?.siteName || 'Home365AI').slice(0, 1).toUpperCase();
  const visiblePrimaryNav = primaryNav.filter((item) => item.visible);

  const mainInner = (
    <>
      {cfg?.announcementEnabled && cfg?.announcementText && (
        <div id="portal-announcement-bar" className="announcement-bar">
          <div className="announcement-bar-inner">
            <span>
              <span className="announcement-kicker">Notice</span>
              {cfg.announcementText}
            </span>
            {cfg.announcementCtaLabel && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--brand)', fontWeight: 600, padding: '4px 8px' }}
                onClick={() => navigateTo((cfg.announcementCtaTab as PortalTab) || 'deals')}
              >
                {cfg.announcementCtaLabel} →
              </button>
            )}
          </div>
        </div>
      )}

      <main className={`page-content ${!isLoggedIn && activeHub !== 'overview' && activeHub !== 'admin' ? 'is-landing-view' : ''}`}>
        {/* Logged-out visitors see a dedicated Landing Page Hero on all non-Home routes */}
        {!isLoggedIn &&
          activeHub !== 'overview' &&
          activeHub !== 'admin' && (
            <LandingHeroBanner
              hub={activeHub as LandingHubKey}
              onBackHome={() => navigateTo('overview')}
              onOpenLogin={() => setAuthModalMode('login')}
              onOpenRegister={() => setAuthModalMode('register')}
            />
          )}

        {activeHub === 'overview' && (
          !isLoggedIn ? (
            <>
              {activeAreaSlug && (data.geoAreas || []).find((a) => a.slug === activeAreaSlug) && (
                <section
                  className="scheme-callout"
                  style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                      {(data.geoAreas || []).find((a) => a.slug === activeAreaSlug)?.headline}
                    </div>
                    <div style={{ fontSize: '0.84rem', marginTop: 2 }}>
                      {(data.geoAreas || []).find((a) => a.slug === activeAreaSlug)?.summary}
                    </div>
                  </div>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setActiveAreaSlug(null);
                      window.history.replaceState(null, '', '/');
                    }}
                  >
                    Back to All UK
                  </button>
                </section>
              )}
              <PublicHomePage
                data={data}
                onNavigate={navigateTo}
                onOpenLogin={() => setAuthModalMode('login')}
                onOpenRegister={() => setAuthModalMode('register')}
                onOpenInviteFriends={() => setShowInviteModal(true)}
              />
            </>
          ) : (
            <>
              <div className="segmented" role="tablist" aria-label="Home Hub views" style={{ width: '100%' }}>
                <button
                  id="sub-home-overview"
                  role="tab"
                  aria-selected={homeSub === 'overview'}
                  className={`seg-btn ${homeSub === 'overview' ? 'active' : ''}`}
                  onClick={() => setHomeSub('overview')}
                >
                  Household Overview
                </button>
                {enabledMods.aiAgent !== false && (
                  <button
                    id="sub-home-agent"
                    role="tab"
                    aria-selected={homeSub === 'agent'}
                    className={`seg-btn ${homeSub === 'agent' ? 'active' : ''}`}
                    onClick={() => setHomeSub('agent')}
                  >
                    Home Concierge ({(data.agentRuns || []).length})
                  </button>
                )}
              </div>

              {homeSub === 'overview' ? (
                <>
                  {activeAreaSlug && (data.geoAreas || []).find((a) => a.slug === activeAreaSlug) && (
                    <section
                      className="scheme-callout"
                      style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
                          {(data.geoAreas || []).find((a) => a.slug === activeAreaSlug)?.headline}
                        </div>
                        <div style={{ fontSize: '0.84rem', marginTop: 2 }}>
                          {(data.geoAreas || []).find((a) => a.slug === activeAreaSlug)?.summary}
                        </div>
                      </div>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setActiveAreaSlug(null);
                          window.history.replaceState(null, '', '/');
                        }}
                      >
                        Back to All UK
                      </button>
                    </section>
                  )}
                  <OverviewSection
                    data={data}
                    onNavigate={navigateTo}
                    onOpenInviteFriends={() => setShowInviteModal(true)}
                    onOpenLogin={() => setAuthModalMode('login')}
                    onRefresh={loadPortal}
                    onToast={(m) => showToast(m)}
                  />
                </>
              ) : (
                <AgentStudioSection
                  profile={data.profile}
                  rules={data.agentRules || []}
                  runs={data.agentRuns || []}
                  onRefresh={loadPortal}
                  onToast={showToast}
                />
              )}
            </>
          )
        )}

        {activeHub === 'admin' && (
          <AdminStudioSection
            data={data}
            stripeGateway={data.stripeGateway}
            onRefresh={loadPortal}
            onOpenAdminLogin={() => setAuthModalMode('login')}
            onToast={(m) => showToast(m)}
          />
        )}

          {activeHub === 'money' && (
            <>
              <div className="segmented" role="tablist" aria-label="Money, Benefits and Rights sections" style={{ width: '100%' }}>
                <button
                  id="sub-money-bills"
                  role="tab"
                  aria-selected={moneySub === 'bills'}
                  className={`seg-btn ${moneySub === 'bills' ? 'active' : ''}`}
                  onClick={() => setMoneySub('bills')}
                >
                  <PiggyBank size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Bills &amp; Savings
                </button>
                <button
                  id="sub-money-benefits"
                  role="tab"
                  aria-selected={moneySub === 'benefits'}
                  className={`seg-btn ${moneySub === 'benefits' ? 'active' : ''}`}
                  onClick={() => setMoneySub('benefits')}
                >
                  <Landmark size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Govt. Benefits &amp; Rights {unreadUpdates > 0 ? `(${unreadUpdates} new)` : ''}
                </button>
                <button
                  id="sub-money-deals"
                  role="tab"
                  aria-selected={moneySub === 'deals'}
                  className={`seg-btn ${moneySub === 'deals' ? 'active' : ''}`}
                  onClick={() => setMoneySub('deals')}
                >
                  <Tag size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Deals ({(data.deals || []).length})
                </button>
                <button
                  id="sub-money-membership"
                  role="tab"
                  aria-selected={moneySub === 'membership'}
                  className={`seg-btn ${moneySub === 'membership' ? 'active' : ''}`}
                  onClick={() => setMoneySub('membership')}
                >
                  <Crown size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Membership ({tierLabel})
                </button>
              </div>

              {moneySub === 'bills' && (
                <BillsSavingsSection
                  profile={data.profile}
                  bills={data.bills}
                  goals={data.savingsGoals}
                  tips={data.savingsTips}
                  savingAreas={data.savingAreas || []}
                  onRefresh={loadPortal}
                  onToast={(m) => showToast(m)}
                />
              )}
              {moneySub === 'benefits' && (
                <RightsBenefitsSection
                  profile={data.profile}
                  benefits={data.govtBenefits || []}
                  jobLossChecklist={data.jobLossChecklist || []}
                  updates={data.latestUpdates || []}
                  rights={data.consumerRights || []}
                  initialSubTab={benefitsInitialSub}
                  onRefresh={loadPortal}
                  onToast={(m) => showToast(m)}
                />
              )}
              {moneySub === 'deals' && (
                <DealsSection
                  deals={data.deals || []}
                  profile={data.profile}
                  onRefresh={loadPortal}
                  onNavigate={navigateTo}
                  onToast={(m) => showToast(m)}
                />
              )}
              {moneySub === 'membership' && (
                <MembershipSection
                  profile={data.profile}
                  plans={data.membershipPlans || []}
                  payments={data.payments || []}
                  stripeGateway={data.stripeGateway}
                  onStartCheckout={(intent) => setCheckoutIntent(intent)}
                  onRefresh={loadPortal}
                  onToast={(m) => showToast(m)}
                />
              )}
            </>
          )}

          {activeHub === 'home_ops' && (
            <>
              <div className="segmented" role="tablist" aria-label="Calendar and Safety sections" style={{ width: '100%' }}>
                <button
                  id="sub-ops-calendar"
                  role="tab"
                  aria-selected={opsSub === 'calendar'}
                  className={`seg-btn ${opsSub === 'calendar' ? 'active' : ''}`}
                  onClick={() => setOpsSub('calendar')}
                >
                  <CalendarClock size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Calendar &amp; Warranties ({(data.warranties || []).length})
                </button>
                <button
                  id="sub-ops-alerts"
                  role="tab"
                  aria-selected={opsSub === 'alerts'}
                  className={`seg-btn ${opsSub === 'alerts' ? 'active' : ''}`}
                  onClick={() => setOpsSub('alerts')}
                >
                  <ShieldAlert size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Local Security &amp; Fines ({openFines})
                </button>
              </div>

              {opsSub === 'calendar' && (
                <CalendarWarrantiesSection
                  bills={data.bills}
                  houseWorks={data.houseWorks || []}
                  bookings={data.bookings}
                  warranties={data.warranties || []}
                  fines={data.fines || []}
                  events={data.events}
                  services={data.services}
                  onRefresh={loadPortal}
                  onToast={showToast}
                />
              )}
              {opsSub === 'alerts' && (
                <AlertsFinesSection
                  securityAlerts={data.securityAlerts || []}
                  fines={data.fines || []}
                  postcode={data.profile.postcode}
                  onRefresh={loadPortal}
                  onToast={(m) => showToast(m)}
                />
              )}
            </>
          )}

          {activeHub === 'market' && (
            <>
              <div className="segmented" role="tablist" aria-label="Marketplace and Traders sections" style={{ width: '100%' }}>
                <button
                  id="sub-market-gallery"
                  role="tab"
                  aria-selected={marketSub === 'marketplace'}
                  className={`seg-btn ${marketSub === 'marketplace' ? 'active' : ''}`}
                  onClick={() => setMarketSub('marketplace')}
                >
                  <Car size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Cars &amp; Homes Gallery ({data.listings.length})
                </button>
                <button
                  id="sub-market-services"
                  role="tab"
                  aria-selected={marketSub === 'services'}
                  className={`seg-btn ${marketSub === 'services' ? 'active' : ''}`}
                  onClick={() => setMarketSub('services')}
                >
                  <Wrench size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Local Traders &amp; Services ({data.services.length})
                </button>
              </div>

              {marketSub === 'marketplace' && (
                <MarketplaceSection
                  listings={data.listings}
                  boostPrice={cfg?.stripeConfig?.listingBoostPrice || 19.99}
                  onStartCheckout={(intent) => setCheckoutIntent(intent)}
                  onRefresh={loadPortal}
                  onToast={showToast}
                />
              )}
              {marketSub === 'services' && (
                <ServicesSection
                  profile={data.profile}
                  services={data.services}
                  bookings={data.bookings}
                  postcode={data.profile.postcode}
                  spotlightPrice={cfg?.stripeConfig?.traderSpotlightPrice || 29.99}
                  depositPrice={cfg?.stripeConfig?.serviceDepositPrice || 25.0}
                  onStartCheckout={(intent) => setCheckoutIntent(intent)}
                  onRefresh={loadPortal}
                  onToast={showToast}
                />
              )}
            </>
          )}

          {activeHub === 'family' && (
            <FamilyEventsSection
              childrenList={data.children}
              childRewards={data.childRewards || []}
              tasks={data.tasks}
              events={data.events}
              travelIdeas={data.travelIdeas || []}
              onRefresh={loadPortal}
              onToast={(m) => showToast(m)}
            />
          )}

          {activeHub === 'community' && (
            <>
              <div className="segmented" role="tablist" aria-label="Neighbours and Community sections" style={{ width: '100%' }}>
                <button
                  id="sub-comm-neighbours"
                  role="tab"
                  aria-selected={communitySub === 'neighbours'}
                  className={`seg-btn ${communitySub === 'neighbours' ? 'active' : ''}`}
                  onClick={() => setCommunitySub('neighbours')}
                >
                  <Users size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  People Next Door{' '}
                  {incomingNeighbours > 0
                    ? `(${incomingNeighbours} ${incomingNeighbours === 1 ? 'invite' : 'invites'})`
                    : ''}
                </button>
                <button
                  id="sub-comm-whatsapp"
                  role="tab"
                  aria-selected={communitySub === 'whatsapp'}
                  className={`seg-btn ${communitySub === 'whatsapp' ? 'active' : ''}`}
                  onClick={() => setCommunitySub('whatsapp')}
                >
                  <MessageCircle size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  WhatsApp Hub
                </button>
                <button
                  id="sub-comm-discussions"
                  role="tab"
                  aria-selected={communitySub === 'discussions'}
                  className={`seg-btn ${communitySub === 'discussions' ? 'active' : ''}`}
                  onClick={() => setCommunitySub('discussions')}
                >
                  <MessagesSquare size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Discussion Board ({data.discussions.length})
                </button>
                <button
                  id="sub-comm-guides"
                  role="tab"
                  aria-selected={communitySub === 'content'}
                  className={`seg-btn ${communitySub === 'content' ? 'active' : ''}`}
                  onClick={() => setCommunitySub('content')}
                >
                  <BookOpen size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  SEO Guides ({(data.contentGuides || []).length})
                </button>
              </div>

              {communitySub === 'neighbours' && (
                <NeighboursSection
                  neighbours={data.neighbours || []}
                  profile={data.profile}
                  onRefresh={loadPortal}
                  onOpenInviteFriends={() => setShowInviteModal(true)}
                  onToast={(m) => showToast(m)}
                />
              )}
              {communitySub === 'whatsapp' && (
                <WhatsAppHubSection
                  contacts={data.whatsappContacts}
                  templates={data.whatsappTemplates}
                  messages={data.whatsappMessages}
                  modeLabel={data.whatsappConfig.mode}
                  onRefresh={loadPortal}
                  onToast={showToast}
                />
              )}
              {communitySub === 'discussions' && (
                <DiscussionSection
                  discussions={data.discussions}
                  onRefresh={loadPortal}
                  onToast={(m) => showToast(m)}
                />
              )}
              {communitySub === 'content' && (
                <ContentHubSection
                  guides={data.contentGuides || []}
                  geoAreas={data.geoAreas || []}
                  seoSummary={data.seoSummary}
                  initialSlug={initialGuideSlug}
                  onRefresh={loadPortal}
                  onToast={(m) => showToast(m)}
                />
              )}
            </>
          )}
        </main>

        <footer className="portal-footer">
          <div className="portal-footer-inner">
            <div>
              <div className="footer-brand">{cfg?.siteName || 'Home365AI'}</div>
              <div style={{ fontSize: '0.78rem', marginTop: 4, opacity: 0.72 }}>
                {data.profile.householdName} · {data.profile.postcode}, {data.profile.town} · Private Household &amp; Local Directory
              </div>
            </div>
            <div className="footer-links">
              <button type="button" className="footer-link-btn" onClick={() => navigateTo('benefits')}>
                Govt. Benefits &amp; Rights
              </button>
              <button type="button" className="footer-link-btn" onClick={() => navigateTo('services')}>
                Vetted Local Traders
              </button>
              <button type="button" className="footer-link-btn" onClick={() => navigateTo('content')}>
                UK Guides
              </button>
              <a className="footer-link-btn" href="/sitemap.xml" target="_blank" rel="noopener noreferrer">
                XML Sitemap ({data.seoSummary?.totalUrls || 0})
              </a>
              <button type="button" className="footer-link-btn" style={{ color: '#f3b3b3' }} onClick={() => setShowEmergencyModal(true)}>
                UK Emergency Numbers
              </button>
            </div>
          </div>
        </footer>
    </>
  );

  const emergencyBarEl = (
    <div id="mobile-emergency-bar" className="mobile-emergency-bar" role="region" aria-label="UK Emergency Numbers">
      <div className="mobile-emergency-pills">
        <a id="mob-emg-999" href="tel:999" className="emg-pill emg-critical">
          <Phone size={12} /> 999 Emergency
        </a>
        <a id="mob-emg-111" href="tel:111" className="emg-pill">
          <Phone size={12} /> 111 NHS
        </a>
        <a id="mob-emg-gas" href="tel:0800111999" className="emg-pill">
          Gas 0800 111 999
        </a>
        <a id="mob-emg-105" href="tel:105" className="emg-pill">
          105 Power
        </a>
        <button
          id="mob-emg-all-btn"
          type="button"
          className="emg-pill emg-more"
          onClick={() => setShowEmergencyModal(true)}
        >
          <AlertTriangle size={12} /> All UK
        </button>
      </div>
    </div>
  );

  return (
    <div className={`app-shell ${isLoggedIn ? 'authenticated-shell' : 'public-shell'}`}>
      {isLoggedIn ? (
        <>
          {sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} />}

          {/* Left Workspace Menu — Visible ONLY After User Login */}
          <aside
            id="member-left-menu"
            className={`member-left-menu ${sidebarOpen ? 'open' : ''}`}
            aria-label="Member navigation"
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingBottom: 14, borderBottom: '1px solid var(--border-hairline)' }}>
              <button
                type="button"
                className="brand-lockup"
                onClick={() => navigateTo('overview')}
                aria-label="Return to Home Hub"
              >
                <div className="brand-crest">{brandMonogram}</div>
                <div>
                  <div className="brand-name">{cfg?.siteName || 'Home365AI'}</div>
                  <div className="brand-tagline">Member Workspace</div>
                </div>
              </button>
              <button
                type="button"
                className="mobile-menu-btn"
                style={{ width: 30, height: 30 }}
                aria-label="Close left menu"
                onClick={() => setSidebarOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <nav style={{ display: 'flex', flexDirection: 'column', gap: 14 }} aria-label="Workspace navigation">
              <div className="left-menu-section">
                <div className="left-menu-label">Workspace</div>
                <button
                  id="nav-overview"
                  type="button"
                  className={`nav-item ${activeHub === 'overview' && homeSub === 'overview' ? 'active' : ''}`}
                  onClick={() => navigateTo('overview')}
                >
                  <span className="nav-item-left">
                    <LayoutGrid size={16} />
                    <span>Home Hub &amp; Calendar</span>
                  </span>
                </button>
                {enabledMods.aiAgent !== false && (
                  <button
                    id="nav-agent"
                    type="button"
                    className={`nav-item ${activeHub === 'overview' && homeSub === 'agent' ? 'active' : ''}`}
                    onClick={() => navigateTo('agent')}
                  >
                    <span className="nav-item-left">
                      <Compass size={16} />
                      <span>Home Concierge</span>
                    </span>
                    <span className="nav-badge">{(data.agentRuns || []).length}</span>
                  </button>
                )}
              </div>

              <div className="left-menu-section">
                <div className="left-menu-label">Household &amp; Rights</div>
                {visiblePrimaryNav
                  .filter((item) => item.id === 'money' || item.id === 'home_ops')
                  .map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        id={`nav-${item.id}`}
                        type="button"
                        className={`nav-item ${activeHub === item.id ? 'active' : ''}`}
                        onClick={() => navigateTo(item.id)}
                      >
                        <span className="nav-item-left">
                          <Icon size={16} />
                          <span>{item.shortLabel}</span>
                        </span>
                        {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
                      </button>
                    );
                  })}
              </div>

              <div className="left-menu-section">
                <div className="left-menu-label">Local Directory</div>
                {visiblePrimaryNav
                  .filter((item) => item.id === 'market' || item.id === 'family' || item.id === 'community')
                  .map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        id={`nav-${item.id}`}
                        type="button"
                        className={`nav-item ${activeHub === item.id ? 'active' : ''}`}
                        onClick={() => navigateTo(item.id)}
                      >
                        <span className="nav-item-left">
                          <Icon size={16} />
                          <span>{item.label}</span>
                        </span>
                        {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
                      </button>
                    );
                  })}
              </div>

              {isAdmin && (
                <div className="left-menu-section">
                  <div className="left-menu-label">Administration</div>
                  <button
                    id="nav-admin"
                    type="button"
                    className={`nav-item ${activeHub === 'admin' ? 'active' : ''}`}
                    onClick={() => navigateTo('admin')}
                  >
                    <span className="nav-item-left">
                      <ShieldCheck size={16} />
                      <span>Admin Studio</span>
                    </span>
                    <span className="nav-badge">CMS</span>
                  </button>
                </div>
              )}
            </nav>

            <div className="sidebar-footer" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                id="sidebar-invite-friends-btn"
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ width: '100%' }}
                onClick={() => {
                  setSidebarOpen(false);
                  setShowInviteModal(true);
                }}
              >
                <Gift size={14} /> Invite Friends
              </button>

              <button
                id="edit-household-btn"
                type="button"
                className="household-card"
                onClick={() => {
                  setSidebarOpen(false);
                  setShowProfileModal(true);
                }}
              >
                <div className="avatar-circle">{initials}</div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="household-title">{displayMemberName}</div>
                  <div className="household-meta">
                    {USER_TYPE_LABELS[activeRole]} · {tierLabel}
                  </div>
                </div>
                <Settings size={15} color="var(--ink-tertiary)" />
              </button>
            </div>
          </aside>

          {/* Authenticated Right Workspace Column */}
          <div className="member-workspace-col">
            {emergencyBarEl}

            <header className="member-workspace-bar">
              <div className="topbar-left">
                <button
                  type="button"
                  className="mobile-menu-btn"
                  aria-label="Open member left menu"
                  onClick={() => setSidebarOpen((o) => !o)}
                >
                  <Menu size={18} />
                </button>
                <span className="member-brand-mobile">{cfg?.siteName || 'Home365AI'}</span>
                <div className="member-context-meta">
                  <MapPin size={14} color="var(--brand)" />
                  <strong style={{ color: 'var(--ink-primary)', fontWeight: 600 }}>
                    {data.profile.householdName}
                  </strong>
                  <span>·</span>
                  <span className="mono" style={{ fontSize: '0.78rem' }}>{data.profile.postcode}</span>
                  <span className="badge badge-brand">{USER_TYPE_LABELS[activeRole]}</span>
                </div>
              </div>

              <div className="topbar-actions">
                <button
                  id="topbar-emergency-btn"
                  type="button"
                  className="btn btn-sm topbar-desktop-only"
                  style={{ background: 'var(--danger-soft)', color: 'var(--danger)', borderColor: 'rgba(159, 41, 41, 0.2)' }}
                  onClick={() => setShowEmergencyModal(true)}
                >
                  <Phone size={13} /> 999 / Helplines
                </button>
                {enabledMods.aiAgent !== false && (
                  <button
                    id="topbar-agent-btn"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowAgentDrawer(true)}
                  >
                    <Compass size={14} /> <span className="hide-xs">Concierge</span>
                  </button>
                )}
                <button id="logout-btn" type="button" className="btn btn-primary btn-sm" onClick={handleLogout}>
                  <LogOut size={14} /> <span className="hide-xs">Sign Out</span>
                </button>
              </div>
            </header>

            <div className="main-area">{mainInner}</div>
          </div>
        </>
      ) : (
        <>
          {/* Public Website Mode (NO Left Menu before login) */}
          <div className="utility-bar">
            <div className="utility-bar-inner">
              <div className="utility-left">
                <span>UK Household, Benefits, Property &amp; Local Trader Directory</span>
                <span className="utility-dot">|</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <MapPin size={11} /> {data.profile.town} · {data.profile.postcode}
                </span>
              </div>
              <div className="utility-right">
                <button
                  id="topbar-emergency-btn"
                  type="button"
                  className="utility-link utility-emergency"
                  onClick={() => setShowEmergencyModal(true)}
                >
                  <Phone size={12} /> 999 / UK Emergency Helplines
                </button>
                <button
                  id="topbar-invite-btn"
                  type="button"
                  className="utility-link"
                  onClick={() => setShowInviteModal(true)}
                >
                  <UserPlus size={12} /> Invite Friends
                </button>
              </div>
            </div>
          </div>

          {emergencyBarEl}

          <header className="topbar">
            <div className="masthead-inner">
              <div className="topbar-left">
                <button
                  type="button"
                  className="brand-lockup"
                  onClick={() => navigateTo('overview')}
                  aria-label="Return to Home Page"
                >
                  <div className="brand-crest">{brandMonogram}</div>
                  <div>
                    <div className="brand-name">{cfg?.siteName || 'Home365AI'}</div>
                    <div className="brand-tagline">{cfg?.tagline || 'Home, Traders & Neighbours'}</div>
                  </div>
                </button>
              </div>

              <nav className="masthead-nav" aria-label="Public website navigation">
                {visiblePrimaryNav.map((item) => {
                  const isActive = activeHub === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`nav-${item.id}`}
                      type="button"
                      className={`masthead-link ${isActive ? 'active' : ''}`}
                      onClick={() => navigateTo(item.id)}
                    >
                      <span>{item.shortLabel}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="topbar-actions">
                <button
                  id="open-login-btn"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setAuthModalMode('login')}
                >
                  <LogIn size={14} /> Sign In
                </button>
                <button
                  id="open-register-btn"
                  type="button"
                  className="btn btn-primary btn-sm topbar-desktop-only"
                  onClick={() => setAuthModalMode('register')}
                >
                  Create Account
                </button>
              </div>
            </div>

            {/* Clean horizontal Landing Page links on mobile when logged out (no left menu) */}
            <nav className="mobile-public-links" aria-label="Explore landing pages">
              {visiblePrimaryNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`mobile-public-link ${activeHub === item.id ? 'active' : ''}`}
                  onClick={() => navigateTo(item.id)}
                >
                  {item.shortLabel}
                </button>
              ))}
            </nav>
          </header>

          <div className="main-area">{mainInner}</div>
        </>
      )}

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onSuccess={async (msg) => {
            await loadPortal();
            showToast(msg);
          }}
        />
      )}

      {showAgentDrawer && (
        <AgentDrawer
          profile={data.profile}
          latestRun={(data.agentRuns || [])[0] || null}
          onClose={() => setShowAgentDrawer(false)}
          onOpenFullStudio={() => navigateTo('agent')}
          onRefresh={loadPortal}
          onToast={showToast}
        />
      )}

      {checkoutIntent && (
        <StripeCheckoutModal
          intent={checkoutIntent}
          defaultName={data.currentUser?.name || data.profile.memberName}
          defaultEmail={data.currentUser?.email || 'priya@home365.uk'}
          defaultPostcode={data.profile.postcode}
          gatewayMode={data.stripeGateway?.mode || 'Stripe Test Sandbox'}
          onClose={() => setCheckoutIntent(null)}
          onCompleted={async (pay) => {
            await loadPortal();
            showToast(`Stripe payment succeeded: ${pay.itemTitle}!`);
          }}
        />
      )}

      {showInviteModal && (
        <InviteFriendsModal
          profile={data.profile}
          invites={data.friendInvites || []}
          onClose={() => setShowInviteModal(false)}
          onRefresh={loadPortal}
          onToast={showToast}
        />
      )}

      {showProfileModal && (
        <div className="modal-backdrop" onClick={() => setShowProfileModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Account &amp; Role Settings</h2>
                <p className="section-meta">Simple user types: switch between Home Member (Own/Rent) and Local Trader</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowProfileModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={saveProfile}>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-usertype">Account Type</label>
                <select
                  id="prof-usertype"
                  className="select"
                  value={userType === 'local_trader' ? 'local_trader' : 'member'}
                  onChange={(e) => setUserType(e.target.value as UserType)}
                >
                  <option value="member">Home Member (Household)</option>
                  <option value="local_trader">Local Trader / Service Provider</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-residency">Home Status (Savings)</label>
                <select
                  id="prof-residency"
                  className="select"
                  value={residencyType}
                  onChange={(e) => setResidencyType(e.target.value as 'homeowner' | 'tenant')}
                >
                  <option value="homeowner">Homeowner</option>
                  <option value="tenant">Tenant / Renter</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-house">Household / Business Name</label>
                <input id="prof-house" className="input" required value={householdName} onChange={(e) => setHouseholdName(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-member">Active Member Name</label>
                <input id="prof-member" className="input" required value={memberName} onChange={(e) => setMemberName(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-wa">WhatsApp Number</label>
                <input id="prof-wa" className="input mono" required value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-postcode">Postcode</label>
                <input id="prof-postcode" className="input mono" required value={postcode} onChange={(e) => setPostcode(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="prof-town">Town / City</label>
                <input id="prof-town" className="input" required value={town} onChange={(e) => setTown(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowProfileModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Settings</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEmergencyModal && (
        <EmergencyNumbersModal
          numbers={data.emergencyNumbers || []}
          profile={data.profile}
          onClose={() => setShowEmergencyModal(false)}
        />
      )}

      {/* Thumb-friendly Fixed Bottom Navigation Bar for Mobile View */}
      <nav id="mobile-bottom-nav" className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <button
          type="button"
          className={`mob-nav-btn ${activeHub === 'overview' ? 'active' : ''}`}
          onClick={() => navigateTo('overview')}
        >
          <LayoutGrid size={19} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`mob-nav-btn ${activeHub === 'money' ? 'active' : ''}`}
          onClick={() => navigateTo('benefits')}
        >
          <Landmark size={19} />
          <span>Benefits</span>
        </button>
        <button
          type="button"
          className={`mob-nav-btn ${activeHub === 'home_ops' ? 'active' : ''}`}
          onClick={() => navigateTo('calendar')}
        >
          <CalendarClock size={19} />
          <span>Calendar</span>
        </button>
        <button
          type="button"
          className={`mob-nav-btn ${activeHub === 'market' ? 'active' : ''}`}
          onClick={() => navigateTo('marketplace')}
        >
          <Store size={19} />
          <span>Market</span>
        </button>
        {isLoggedIn ? (
          <button
            type="button"
            className={`mob-nav-btn ${sidebarOpen ? 'active' : ''}`}
            onClick={() => setSidebarOpen((o) => !o)}
          >
            <Menu size={19} />
            <span>Menu</span>
          </button>
        ) : (
          <button
            type="button"
            className="mob-nav-btn"
            onClick={() => setAuthModalMode('login')}
          >
            <LogIn size={19} />
            <span>Sign In</span>
          </button>
        )}
      </nav>

      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.link && (
            <a
              className="toast-link"
              href={toast.link.href}
              target="_blank"
              rel="noopener noreferrer"
            >
              {toast.link.label}
            </a>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            style={{ background: 'transparent', border: 'none', color: '#a5adb4', padding: 2 }}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
