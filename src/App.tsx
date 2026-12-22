import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Bot,
  CalendarClock,
  CalendarHeart,
  Car,
  Crown,
  Gift,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageCircle,
  MessagesSquare,
  PiggyBank,
  Settings,
  ShieldAlert,
  Store,
  Tag,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { apiRequest } from './lib/api';
import { OverviewSection } from './components/OverviewSection';
import { AgentStudioSection } from './components/AgentStudioSection';
import { AgentDrawer } from './components/AgentDrawer';
import { BillsSavingsSection } from './components/BillsSavingsSection';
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
import type { PortalData, PortalTab, UserType } from './types/portal';

interface ToastState {
  message: string;
  link?: { label: string; href: string };
}

type HubId = 'overview' | 'money' | 'home_ops' | 'market' | 'family' | 'community';

const USER_TYPE_LABELS: Record<UserType, string> = {
  homeowner: 'Homeowner',
  tenant: 'Tenant / Renter',
  local_trader: 'Local Trader',
  community_host: 'Community Host',
};

function getInitialRoute(): { hub: HubId; sub: string; guideSlug: string | null } {
  const path = window.location.pathname || '/';
  if (path.startsWith('/guides/')) {
    const slug = decodeURIComponent(path.replace(/^\/guides\//, '').replace(/\/$/, ''));
    return { hub: 'community', sub: 'content', guideSlug: slug || null };
  }
  return { hub: 'overview', sub: 'overview', guideSlug: null };
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [data, setData] = useState<PortalData | null>(null);
  const [activeHub, setActiveHub] = useState<HubId>(initialRoute.hub);
  const [homeSub, setHomeSub] = useState<'overview' | 'agent'>('overview');
  const [moneySub, setMoneySub] = useState<'bills' | 'deals' | 'membership'>('bills');
  const [opsSub, setOpsSub] = useState<'calendar' | 'alerts'>('calendar');
  const [marketSub, setMarketSub] = useState<'marketplace' | 'services'>('marketplace');
  const [communitySub, setCommunitySub] = useState<'neighbours' | 'whatsapp' | 'discussions' | 'content'>(
    initialRoute.sub === 'content' ? 'content' : 'neighbours'
  );
  const [initialGuideSlug, setInitialGuideSlug] = useState<string | null>(initialRoute.guideSlug);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showAgentDrawer, setShowAgentDrawer] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);

  // Profile editor fields
  const [householdName, setHouseholdName] = useState('');
  const [memberName, setMemberName] = useState('');
  const [userType, setUserType] = useState<UserType>('homeowner');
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
      setUserType(payload.profile.userType || payload.profile.residencyType || 'homeowner');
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

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        householdName,
        memberName,
        userType,
        residencyType: userType === 'tenant' ? 'tenant' : 'homeowner',
        postcode,
        town,
        whatsappNumber,
      }),
    });
    setShowProfileModal(false);
    await loadPortal();
    showToast(`Profile updated (${USER_TYPE_LABELS[userType]}).`);
  }

  async function handleLogout() {
    await apiRequest('/api/auth/logout', { method: 'POST' });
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
    } else if (target === 'money' || target === 'bills') {
      setActiveHub('money');
      setMoneySub('bills');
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

  const incomingNeighbours = (data.neighbours || []).filter((n) => n.connectionStatus === 'incoming').length;
  const openFines = (data.fines || []).filter((f) => f.status !== 'resolved').length;
  const activeRole: UserType = data.profile.userType || data.profile.residencyType || 'homeowner';

  // Simplified 6-item primary navigation
  const primaryNav: {
    id: HubId;
    label: string;
    subtitle: string;
    icon: typeof LayoutGrid;
    badge?: string | number;
  }[] = [
    {
      id: 'overview',
      label: 'Home Hub',
      subtitle: 'Overview & quick actions',
      icon: LayoutGrid,
    },
    {
      id: 'money',
      label: 'Bills, Savings & Deals',
      subtitle: 'Savings, vouchers & plans',
      icon: PiggyBank,
      badge: (data.deals || []).length,
    },
    {
      id: 'home_ops',
      label: 'Calendar & Safety',
      subtitle: 'Warranties, fines & alerts',
      icon: CalendarClock,
      badge: openFines,
    },
    {
      id: 'market',
      label: 'Marketplace & Traders',
      subtitle: 'Cars, homes & local pros',
      icon: Store,
      badge: data.listings.length + data.services.length,
    },
    {
      id: 'family',
      label: 'Family, Kids & Travel',
      subtitle: 'Points, trips & events',
      icon: CalendarHeart,
      badge: data.children.length,
    },
    {
      id: 'community',
      label: 'Neighbours & Social',
      subtitle: 'Next door, WhatsApp & guides',
      icon: Users,
      badge: incomingNeighbours > 0 ? `${incomingNeighbours} new` : (data.neighbours || []).length,
    },
  ];

  const initials = data.profile.memberName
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

  return (
    <div className="app-shell">
      {sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} />}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Primary navigation">
        <div className="brand-lockup">
          <div className="brand-mark">
            <Home size={20} />
          </div>
          <div>
            <div className="brand-name">Home365AI</div>
            <div className="brand-tagline">Home, Traders &amp; Neighbours</div>
          </div>
        </div>

        <nav className="nav-list" style={{ gap: 6 }}>
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const isActive = activeHub === item.id;
            return (
              <button
                key={item.id}
                id={`nav-${item.id}`}
                className={`nav-item ${isActive ? 'active' : ''}`}
                style={{ padding: '11px 12px', alignItems: 'center' }}
                onClick={() => navigateTo(item.id)}
              >
                <span className="nav-item-left" style={{ alignItems: 'flex-start' }}>
                  <Icon size={18} style={{ marginTop: 2, flexShrink: 0 }} />
                  <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.25 }}>
                    <span>{item.label}</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 400, color: 'var(--ink-tertiary)', marginTop: 2 }}>
                      {item.subtitle}
                    </span>
                  </span>
                </span>
                {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            id="sidebar-invite-friends-btn"
            className="btn btn-whatsapp-soft btn-sm"
            style={{ width: '100%' }}
            onClick={() => setShowInviteModal(true)}
          >
            <Gift size={14} /> Invite Friends to Home365AI
          </button>

          <button
            id="edit-household-btn"
            className="household-card"
            onClick={() => setShowProfileModal(true)}
          >
            <div className="avatar-circle">{initials}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="household-title">{data.profile.memberName}</div>
              <div className="household-meta">
                {USER_TYPE_LABELS[activeRole]} • {tierLabel}
              </div>
            </div>
            <Settings size={15} color="var(--ink-tertiary)" />
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-btn"
              aria-label="Toggle navigation menu"
              onClick={() => setSidebarOpen((o) => !o)}
            >
              <Menu size={19} />
            </button>
            <div className="topbar-location">
              <MapPin size={15} color="var(--brand)" />
              <span>
                {data.profile.householdName} • {data.profile.postcode}
              </span>
              <span className="badge badge-neutral">{USER_TYPE_LABELS[activeRole]}</span>
            </div>
          </div>
          <div className="topbar-actions">
            <button id="topbar-agent-btn" className="btn btn-primary btn-sm" onClick={() => setShowAgentDrawer(true)}>
              <Bot size={14} /> AI Agent
            </button>
            <button id="topbar-invite-btn" className="btn btn-whatsapp-soft btn-sm" onClick={() => setShowInviteModal(true)}>
              <UserPlus size={14} /> Invite Friends
            </button>
            {data.currentUser ? (
              <>
                <span className="badge badge-brand">{data.currentUser.name}</span>
                <button id="logout-btn" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                  <LogOut size={14} /> Sign Out
                </button>
              </>
            ) : (
              <>
                <button id="open-login-btn" className="btn btn-secondary btn-sm" onClick={() => setAuthModalMode('login')}>
                  <LogIn size={14} /> Sign In
                </button>
                <button id="open-register-btn" className="btn btn-secondary btn-sm" onClick={() => setAuthModalMode('register')}>
                  <UserPlus size={14} /> Register
                </button>
              </>
            )}
          </div>
        </header>

        <main className="page-content">
          {activeHub === 'overview' && (
            <>
              <div className="segmented" role="tablist" aria-label="Home Hub views" style={{ width: 'fit-content' }}>
                <button
                  id="sub-home-overview"
                  role="tab"
                  aria-selected={homeSub === 'overview'}
                  className={`seg-btn ${homeSub === 'overview' ? 'active' : ''}`}
                  onClick={() => setHomeSub('overview')}
                >
                  <LayoutGrid size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Overview
                </button>
                <button
                  id="sub-home-agent"
                  role="tab"
                  aria-selected={homeSub === 'agent'}
                  className={`seg-btn ${homeSub === 'agent' ? 'active' : ''}`}
                  onClick={() => setHomeSub('agent')}
                >
                  <Bot size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  AI Agent Command Centre ({(data.agentRuns || []).length})
                </button>
              </div>

              {homeSub === 'overview' ? (
                <OverviewSection
                  data={data}
                  onNavigate={navigateTo}
                  onOpenInviteFriends={() => setShowInviteModal(true)}
                />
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
          )}

          {activeHub === 'money' && (
            <>
              <div className="segmented" role="tablist" aria-label="Money & Savings sections" style={{ width: 'fit-content' }}>
                <button
                  id="sub-money-bills"
                  role="tab"
                  aria-selected={moneySub === 'bills'}
                  className={`seg-btn ${moneySub === 'bills' ? 'active' : ''}`}
                  onClick={() => setMoneySub('bills')}
                >
                  <PiggyBank size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Bills &amp; Money Savings
                </button>
                <button
                  id="sub-money-deals"
                  role="tab"
                  aria-selected={moneySub === 'deals'}
                  className={`seg-btn ${moneySub === 'deals' ? 'active' : ''}`}
                  onClick={() => setMoneySub('deals')}
                >
                  <Tag size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Deals &amp; Vouchers ({(data.deals || []).length})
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
                  onRefresh={loadPortal}
                  onToast={(m) => showToast(m)}
                />
              )}
            </>
          )}

          {activeHub === 'home_ops' && (
            <>
              <div className="segmented" role="tablist" aria-label="Calendar and Safety sections" style={{ width: 'fit-content' }}>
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
              <div className="segmented" role="tablist" aria-label="Marketplace and Traders sections" style={{ width: 'fit-content' }}>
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
              <div className="segmented" role="tablist" aria-label="Neighbours and Community sections" style={{ width: 'fit-content' }}>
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
                  initialSlug={initialGuideSlug}
                  onRefresh={loadPortal}
                  onToast={(m) => showToast(m)}
                />
              )}
            </>
          )}
        </main>
      </div>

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
                <h2 className="section-heading">Account &amp; User Type Settings</h2>
                <p className="section-meta">Switch your user type, household details, postcode, and WhatsApp number</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowProfileModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={saveProfile}>
              <div className="form-field full">
                <label className="field-label" htmlFor="prof-usertype">User Type / Role</label>
                <select
                  id="prof-usertype"
                  className="select"
                  value={userType}
                  onChange={(e) => setUserType(e.target.value as UserType)}
                >
                  <option value="homeowner">Homeowner</option>
                  <option value="tenant">Tenant / Renter</option>
                  <option value="local_trader">Local Trader / Service Provider</option>
                  <option value="community_host">Community Organiser / Parent</option>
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
