import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  CalendarClock,
  CalendarHeart,
  Car,
  Crown,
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
  Tag,
  UserPlus,
  Wrench,
  X,
} from 'lucide-react';
import { apiRequest } from './lib/api';
import { OverviewSection } from './components/OverviewSection';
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
import { AuthModal } from './components/AuthModal';
import type { PortalData, PortalTab } from './types/portal';

interface ToastState {
  message: string;
  link?: { label: string; href: string };
}

function getInitialRoute(): { tab: PortalTab; guideSlug: string | null } {
  const path = window.location.pathname || '/';
  if (path.startsWith('/guides/')) {
    const slug = decodeURIComponent(path.replace(/^\/guides\//, '').replace(/\/$/, ''));
    return { tab: 'content', guideSlug: slug || null };
  }
  return { tab: 'overview', guideSlug: null };
}

export default function App() {
  const initialRoute = getInitialRoute();
  const [data, setData] = useState<PortalData | null>(null);
  const [activeTab, setActiveTab] = useState<PortalTab>(initialRoute.tab);
  const [initialGuideSlug, setInitialGuideSlug] = useState<string | null>(initialRoute.guideSlug);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);

  // Profile editor fields
  const [householdName, setHouseholdName] = useState('');
  const [memberName, setMemberName] = useState('');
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

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify({ householdName, memberName, residencyType, postcode, town, whatsappNumber }),
    });
    setShowProfileModal(false);
    await loadPortal();
    showToast('Household profile updated.');
  }

  async function handleLogout() {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    await loadPortal();
    showToast('Signed out of your account.');
  }

  function navigateTo(tab: PortalTab) {
    setActiveTab(tab);
    setSidebarOpen(false);
    if (tab !== 'content' && window.location.pathname.startsWith('/guides/') && window.history?.replaceState) {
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

  const navGroups: {
    groupLabel: string;
    items: { id: PortalTab; label: string; icon: typeof LayoutGrid; badge?: string | number }[];
  }[] = [
    {
      groupLabel: 'My Home & Savings',
      items: [
        { id: 'overview', label: 'Home Hub', icon: LayoutGrid },
        {
          id: 'bills',
          label: 'Bills & Money Savings',
          icon: PiggyBank,
          badge: data.savingAreas?.length || 0,
        },
        {
          id: 'calendar',
          label: 'Calendar & Warranties',
          icon: CalendarClock,
          badge: data.warranties?.length || 0,
        },
        {
          id: 'alerts',
          label: 'Safety & Fines Alerts',
          icon: ShieldAlert,
          badge: (data.fines || []).filter((f) => f.status !== 'resolved').length,
        },
      ],
    },
    {
      groupLabel: 'Marketplace & Perks',
      items: [
        {
          id: 'marketplace',
          label: 'Cars & Homes Gallery',
          icon: Car,
          badge: data.listings.length,
        },
        {
          id: 'services',
          label: 'Home Services',
          icon: Wrench,
          badge: data.services.length,
        },
        {
          id: 'deals',
          label: 'Deals & Vouchers',
          icon: Tag,
          badge: data.deals?.length || 0,
        },
        {
          id: 'membership',
          label: 'Membership Plans',
          icon: Crown,
          badge:
            data.profile.membershipTier === 'family_pro'
              ? 'Pro'
              : data.profile.membershipTier === 'plus'
              ? 'Plus'
              : 'Free',
        },
      ],
    },
    {
      groupLabel: 'Family, Guides & Community',
      items: [
        {
          id: 'family',
          label: 'Kids, Travel & Events',
          icon: CalendarHeart,
          badge: data.children.length,
        },
        {
          id: 'content',
          label: 'Guides Hub (SEO/GEO)',
          icon: BookOpen,
          badge: data.contentGuides?.length || 0,
        },
        {
          id: 'whatsapp',
          label: 'WhatsApp Hub',
          icon: MessageCircle,
          badge: data.whatsappMessages.length,
        },
        {
          id: 'discussions',
          label: 'Discussion Board',
          icon: MessagesSquare,
          badge: data.discussions.length,
        },
      ],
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
      ? 'Plus Member'
      : 'Free Plan';

  return (
    <div className="app-shell">
      {sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} />}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Portal navigation">
        <div className="brand-lockup">
          <div className="brand-mark">
            <Home size={20} />
          </div>
          <div>
            <div className="brand-name">Home365AI</div>
            <div className="brand-tagline">Household &amp; Community</div>
          </div>
        </div>

        {navGroups.map((group) => (
          <div key={group.groupLabel}>
            <div className="nav-group-label">{group.groupLabel}</div>
            <nav className="nav-list">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    id={`nav-${item.id}`}
                    className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                    onClick={() => navigateTo(item.id)}
                  >
                    <span className="nav-item-left">
                      <Icon size={17} />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
                  </button>
                );
              })}
            </nav>
          </div>
        ))}

        <div className="sidebar-footer">
          <button
            id="edit-household-btn"
            className="household-card"
            onClick={() => setShowProfileModal(true)}
          >
            <div className="avatar-circle">{initials}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="household-title">{data.profile.memberName}</div>
              <div className="household-meta">
                {tierLabel} • {data.profile.postcode}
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
                {data.profile.householdName} • {data.profile.town} ({data.profile.postcode})
              </span>
            </div>
          </div>
          <div className="topbar-actions">
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => navigateTo('membership')}
              title="Manage Membership Plan"
            >
              <Crown size={14} color="var(--accent-warm)" /> {tierLabel}
            </button>
            <button className="btn btn-whatsapp-soft btn-sm" onClick={() => navigateTo('whatsapp')}>
              <MessageCircle size={15} /> WhatsApp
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
                <button id="open-register-btn" className="btn btn-primary btn-sm" onClick={() => setAuthModalMode('register')}>
                  <UserPlus size={14} /> Register
                </button>
              </>
            )}
          </div>
        </header>

        <main className="page-content">
          {activeTab === 'overview' && <OverviewSection data={data} onNavigate={navigateTo} />}
          {activeTab === 'bills' && (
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
          {activeTab === 'calendar' && (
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
          {activeTab === 'alerts' && (
            <AlertsFinesSection
              securityAlerts={data.securityAlerts || []}
              fines={data.fines || []}
              postcode={data.profile.postcode}
              onRefresh={loadPortal}
              onToast={(m) => showToast(m)}
            />
          )}
          {activeTab === 'marketplace' && (
            <MarketplaceSection
              listings={data.listings}
              onRefresh={loadPortal}
              onToast={showToast}
            />
          )}
          {activeTab === 'services' && (
            <ServicesSection
              services={data.services}
              bookings={data.bookings}
              postcode={data.profile.postcode}
              onRefresh={loadPortal}
              onToast={showToast}
            />
          )}
          {activeTab === 'deals' && (
            <DealsSection
              deals={data.deals || []}
              profile={data.profile}
              onRefresh={loadPortal}
              onNavigate={navigateTo}
              onToast={(m) => showToast(m)}
            />
          )}
          {activeTab === 'membership' && (
            <MembershipSection
              profile={data.profile}
              plans={data.membershipPlans || []}
              onRefresh={loadPortal}
              onToast={(m) => showToast(m)}
            />
          )}
          {activeTab === 'family' && (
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
          {activeTab === 'content' && (
            <ContentHubSection
              guides={data.contentGuides || []}
              initialSlug={initialGuideSlug}
              onRefresh={loadPortal}
              onToast={(m) => showToast(m)}
            />
          )}
          {activeTab === 'whatsapp' && (
            <WhatsAppHubSection
              contacts={data.whatsappContacts}
              templates={data.whatsappTemplates}
              messages={data.whatsappMessages}
              modeLabel={data.whatsappConfig.mode}
              onRefresh={loadPortal}
              onToast={showToast}
            />
          )}
          {activeTab === 'discussions' && (
            <DiscussionSection
              discussions={data.discussions}
              onRefresh={loadPortal}
              onToast={(m) => showToast(m)}
            />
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

      {showProfileModal && (
        <div className="modal-backdrop" onClick={() => setShowProfileModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Household Profile</h2>
                <p className="section-meta">Personalise your residency mode, postcode, and default WhatsApp number</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowProfileModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={saveProfile}>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-house">Household Name</label>
                <input id="prof-house" className="input" required value={householdName} onChange={(e) => setHouseholdName(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-residency">Residency Type</label>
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
                <label className="field-label" htmlFor="prof-member">Active Member Name</label>
                <input id="prof-member" className="input" required value={memberName} onChange={(e) => setMemberName(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-wa">WhatsApp Number</label>
                <input id="prof-wa" className="input mono" required value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-town">Town / City</label>
                <input id="prof-town" className="input" required value={town} onChange={(e) => setTown(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="prof-postcode">Postcode</label>
                <input id="prof-postcode" className="input mono" required value={postcode} onChange={(e) => setPostcode(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowProfileModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Profile</button>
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
