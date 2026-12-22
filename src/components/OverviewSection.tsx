import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  MessageCircle,
  MessagesSquare,
  PiggyBank,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { formatGBP, formatShortDate } from '../lib/api';
import { HomeHubCalendar } from './HomeHubCalendar';
import type { PortalData, PortalTab } from '../types/portal';

interface OverviewSectionProps {
  data: PortalData;
  onNavigate: (tab: PortalTab) => void;
  onOpenInviteFriends?: () => void;
  onOpenLogin: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function OverviewSection({
  data,
  onNavigate,
  onOpenInviteFriends,
  onOpenLogin,
  onRefresh,
  onToast,
}: OverviewSectionProps) {
  const monthlyBills = data.bills.reduce((sum, b) => sum + b.monthlyAmount, 0);
  const dueOrOverdue = data.bills.filter((b) => b.status !== 'paid');
  const residency = data.profile.residencyType || 'homeowner';
  const incomingNeighbourInvites = (data.neighbours || []).filter((n) => n.connectionStatus === 'incoming').length;
  const matchingAreas = (data.savingAreas || []).filter(
    (a) => a.audience === residency || a.audience === 'both'
  );
  const areaRemaining = matchingAreas.reduce(
    (sum, a) => sum + a.checklist.filter((c) => !c.completed).reduce((s, c) => s + c.saving, 0),
    0
  );
  const areaUnlocked = matchingAreas.reduce(
    (sum, a) => sum + a.checklist.filter((c) => c.completed).reduce((s, c) => s + c.saving, 0),
    0
  );
  const potentialSavings =
    areaRemaining +
    data.savingsTips.filter((t) => !t.applied).reduce((sum, t) => sum + t.estimatedYearlySaving, 0);
  const unlockedSavings =
    areaUnlocked +
    data.savingsTips.filter((t) => t.applied).reduce((sum, t) => sum + t.estimatedYearlySaving, 0);
  const openTasks = data.tasks.filter((t) => !t.completed);
  const upcomingEvents = data.events.slice(0, 3);
  const featuredListings = data.listings.slice(0, 2);

  return (
    <>
      <section className="hero-editorial">
        <div className="hero-editorial-copy">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-brand">
              {data.profile.householdName} • {data.profile.postcode}
            </span>
            <span className={`badge ${residency === 'tenant' ? 'badge-tenant' : 'badge-warm'}`}>
              {data.profile.userType === 'admin'
                ? 'Admin'
                : data.profile.userType === 'local_trader'
                ? 'Local Trader'
                : residency === 'tenant'
                ? 'Home Member • Tenant'
                : 'Home Member • Homeowner'}
            </span>
          </div>
          <h1 className="page-title">
            {data.frontendConfig?.heroHeadline || 'Everything for home, family, and neighbourhood in one calm place.'}
          </h1>
          <p className="page-subtitle">
            {data.frontendConfig?.heroSubtitle ||
              'Track monthly bills and tailored savings, list or hire vetted local traders, connect with people next door, scan warranties, avoid fines, and invite friends to your local hub.'}
          </p>
          <div className="header-actions" style={{ marginTop: 6 }}>
            <button id="overview-go-agent" className="btn btn-primary" onClick={() => onNavigate('agent')}>
              <Sparkles size={16} />
              {data.frontendConfig?.heroPrimaryCta || 'Launch AI Agent'}
            </button>
            <button id="overview-go-bills" className="btn btn-secondary" onClick={() => onNavigate('bills')}>
              <PiggyBank size={16} />
              {formatGBP(potentialSavings)} Savings
            </button>
            <button id="overview-go-benefits" className="btn btn-secondary" onClick={() => onNavigate('benefits')}>
              Govt. Benefits &amp; Rights
            </button>
            <button id="overview-go-neighbours" className="btn btn-secondary" onClick={() => onNavigate('neighbours')}>
              People Next Door {incomingNeighbourInvites > 0 ? `(${incomingNeighbourInvites} invites)` : ''}
            </button>
            {onOpenInviteFriends && (
              <button id="overview-invite-friends" className="btn btn-whatsapp-soft" onClick={onOpenInviteFriends}>
                <MessageCircle size={16} />
                Invite Friends
              </button>
            )}
          </div>
        </div>
        <div className="hero-editorial-media">
          <img
            src="/images/community-fair.jpg"
            alt="Richmond neighbourhood families gathering at a sunny local garden event"
          />
        </div>
      </section>

      <section className="kpi-grid" aria-label="Household summary">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Monthly Bills</span>
            <PiggyBank size={16} color="var(--brand)" />
          </div>
          <div className="kpi-value mono">{formatGBP(monthlyBills, true)}</div>
          <div className="kpi-sub">
            {dueOrOverdue.length} {dueOrOverdue.length === 1 ? 'bill' : 'bills'} awaiting payment
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{residency === 'tenant' ? 'Tenant Savings' : 'Homeowner Savings'}</span>
            <Sparkles size={16} color="var(--accent-warm)" />
          </div>
          <div className="kpi-value mono">{formatGBP(potentialSavings)}/yr</div>
          <div className="kpi-sub">
            {formatGBP(unlockedSavings)}/yr unlocked across {matchingAreas.length} areas
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Warranties &amp; Fines Watch</span>
            <CheckCircle2 size={16} color="var(--brand)" />
          </div>
          <div className="kpi-value mono">
            {(data.warranties || []).length} / {(data.fines || []).filter((f) => f.status !== 'resolved').length}
          </div>
          <div className="kpi-sub">
            Warranties armed • open fine deadlines
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>SEO Pages &amp; Deals</span>
            <MessageCircle size={16} color="var(--whatsapp)" />
          </div>
          <div className="kpi-value mono">{data.seoSummary?.totalUrls || (data.contentGuides || []).length} URLs</div>
          <div className="kpi-sub">
            Auto-indexed in sitemap • {(data.deals || []).length} deals • {openTasks.length} tasks
          </div>
        </div>
      </section>

      <HomeHubCalendar
        data={data}
        onNavigate={onNavigate}
        onOpenLogin={onOpenLogin}
        onRefresh={onRefresh}
        onToast={onToast}
      />

      <div className="two-col">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Featured Cars &amp; Homes Nearby</h2>
                <p className="section-meta">Direct household listings with instant WhatsApp inquiries</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('marketplace')}>
                View all <ArrowRight size={14} />
              </button>
            </div>
            <div className="cards-grid-2">
              {featuredListings.map((item) => (
                <article key={item.id} className="media-card">
                  <div className="media-frame">
                    <img src={item.image} alt={item.title} />
                    <div className="media-overlay-top">
                      <span className="badge badge-brand">
                        {item.type === 'car' ? 'Car for Sale' : 'House for Sale'}
                      </span>
                    </div>
                  </div>
                  <div className="media-body">
                    <div className="price-tag mono">{formatGBP(item.price)}</div>
                    <h3 style={{ fontSize: '0.96rem', fontWeight: 600 }}>{item.title}</h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{item.location}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Trending on the Discussion Board</h2>
                <p className="section-meta">Real advice from local homeowners and parents</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('discussions')}>
                Open board <ArrowRight size={14} />
              </button>
            </div>
            <div className="ledger-list">
              {data.discussions.slice(0, 3).map((post) => (
                <div key={post.id} className="ledger-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span className="badge badge-neutral">{post.category}</span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                        by {post.author} • {post.postcode}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{post.title}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                    <span className="badge badge-brand mono">
                      {post.replies.length} {post.replies.length === 1 ? 'reply' : 'replies'}
                    </span>
                    <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('discussions')}>
                      <MessagesSquare size={14} /> Join
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Upcoming Family &amp; Local Events</h2>
                <p className="section-meta">School briefings, appointments, and street socials</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('family')}>
                Calendar <ArrowRight size={14} />
              </button>
            </div>
            <div className="ledger-list">
              {upcomingEvents.map((evt) => (
                <div key={evt.id} className="ledger-row" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <span className={`badge ${evt.scope === 'Community' ? 'badge-warm' : 'badge-brand'}`}>
                        {evt.scope}
                      </span>
                      <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)' }}>
                        {formatShortDate(evt.date)}
                      </span>
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{evt.title}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {evt.time} • {evt.location}
                    </div>
                  </div>
                  <span className="badge badge-neutral">{evt.rsvpStatus === 'going' ? 'Going' : `${evt.attendees} going`}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Active Service Bookings</h2>
                <p className="section-meta">Vetted tradespeople scheduled at {data.profile.postcode}</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('services')}>
                Services <ArrowRight size={14} />
              </button>
            </div>
            {data.bookings.length === 0 ? (
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                No upcoming service visits booked yet.
              </p>
            ) : (
              <div className="ledger-list">
                {data.bookings.slice(0, 2).map((booking) => (
                  <div key={booking.id} className="ledger-row">
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{booking.businessName}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                        <Calendar size={12} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }} />
                        {formatShortDate(booking.preferredDate)} • {booking.timeSlot}
                      </div>
                    </div>
                    <span className="badge badge-brand">{booking.status}</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginTop: 14 }}>
              <button className="btn btn-secondary btn-sm" style={{ width: '100%' }} onClick={() => onNavigate('services')}>
                <Wrench size={14} /> Book a Vetted Local Pro
              </button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
