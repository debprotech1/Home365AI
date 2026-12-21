import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CalendarHeart,
  Car,
  Home,
  LayoutGrid,
  MapPin,
  Menu,
  MessageCircle,
  MessagesSquare,
  PiggyBank,
  Settings,
  Wrench,
  X,
} from 'lucide-react';
import { apiRequest } from './lib/api';
import { OverviewSection } from './components/OverviewSection';
import { BillsSavingsSection } from './components/BillsSavingsSection';
import { MarketplaceSection } from './components/MarketplaceSection';
import { ServicesSection } from './components/ServicesSection';
import { WhatsAppHubSection } from './components/WhatsAppHubSection';
import { FamilyEventsSection } from './components/FamilyEventsSection';
import { DiscussionSection } from './components/DiscussionSection';
import type { PortalData, PortalTab } from './types/portal';

interface ToastState {
  message: string;
  link?: { label: string; href: string };
}

export default function App() {
  const [data, setData] = useState<PortalData | null>(null);
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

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

  function navigateTo(tab: PortalTab) {
    setActiveTab(tab);
    setSidebarOpen(false);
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

  const navItems: {
    id: PortalTab;
    label: string;
    icon: typeof LayoutGrid;
    badge?: string | number;
  }[] = [
    { id: 'overview', label: 'Home Hub', icon: LayoutGrid },
    {
      id: 'bills',
      label: 'Bills & Savings',
      icon: PiggyBank,
      badge: data.bills.filter((b) => b.status !== 'paid').length,
    },
    {
      id: 'marketplace',
      label: 'Cars & Homes',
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
      id: 'whatsapp',
      label: 'WhatsApp Hub',
      icon: MessageCircle,
      badge: data.whatsappMessages.length,
    },
    {
      id: 'family',
      label: 'Home, Kids & Events',
      icon: CalendarHeart,
      badge: data.tasks.filter((t) => !t.completed).length,
    },
    {
      id: 'discussions',
      label: 'Discussion Board',
      icon: MessagesSquare,
      badge: data.discussions.length,
    },
  ];

  const initials = data.profile.memberName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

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

        <div>
          <div className="nav-group-label">Portal Modules</div>
          <nav className="nav-list">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  id={`nav-${item.id}`}
                  className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                  onClick={() => navigateTo(item.id)}
                >
                  <span className="nav-item-left">
                    <Icon size={18} />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && <span className="nav-badge">{item.badge}</span>}
                </button>
              );
            })}
          </nav>
        </div>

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
                {data.profile.postcode} • {data.profile.town}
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
            <button className="btn btn-whatsapp-soft btn-sm" onClick={() => navigateTo('whatsapp')}>
              <MessageCircle size={15} /> WhatsApp
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => setShowProfileModal(true)}>
              Household Profile
            </button>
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
          {activeTab === 'family' && (
            <FamilyEventsSection
              childrenList={data.children}
              tasks={data.tasks}
              events={data.events}
              onRefresh={loadPortal}
              onToast={(m) => showToast(m)}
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
