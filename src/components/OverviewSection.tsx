import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Compass,
  Landmark,
  MessageCircle,
  MessagesSquare,
  PiggyBank,
  Users,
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

  const roleDescriptor =
    data.profile.userType === 'admin'
      ? 'Platform Administrator'
      : data.profile.userType === 'local_trader'
      ? 'Vetted Local Trader'
      : residency === 'tenant'
      ? 'Tenant Edition'
      : 'Homeowner Edition';

  const heroPrimaryLabel =
    data.frontendConfig?.heroPrimaryCta && data.frontendConfig.heroPrimaryCta !== 'Launch AI Agent'
      ? data.frontendConfig.heroPrimaryCta
      : `Explore ${formatGBP(potentialSavings)} Savings`;

  return (
    <>
      <section className="hero-editorial">
        <div className="hero-editorial-copy">
          <div className="hero-kicker">
            <span>
              {data.profile.postcode} · {data.profile.town} — {roleDescriptor}
            </span>
          </div>

          <h1 className="hero-headline">
            {data.frontendConfig?.heroHeadline || 'Private stewardship for home, family, and neighbourhood.'}
          </h1>

          <p className="hero-deck">
            {data.frontendConfig?.heroSubtitle ||
              'Manage household bills and tailored UK savings, claim government benefits and consumer rights, commission vetted local tradespeople, and stay connected with neighbours in one considered directory.'}
          </p>

          <div className="hero-actions-row">
            <button id="overview-go-bills" className="btn btn-primary" onClick={() => onNavigate('bills')}>
              {heroPrimaryLabel} <ArrowRight size={15} />
            </button>
            <button id="overview-go-benefits" className="btn btn-secondary" onClick={() => onNavigate('benefits')}>
              <Landmark size={15} /> Govt. Benefits &amp; Rights
            </button>
          </div>

          <div className="hero-quick-links">
            <button id="overview-go-agent" type="button" className="hero-inline-link" onClick={() => onNavigate('agent')}>
              <Compass size={14} color="var(--brand)" /> Home Concierge <ArrowUpRight size={13} />
            </button>
            <button id="overview-go-neighbours" type="button" className="hero-inline-link" onClick={() => onNavigate('neighbours')}>
              <Users size={14} color="var(--brand)" /> People Next Door
              {incomingNeighbourInvites > 0 ? ` (${incomingNeighbourInvites})` : ''}
            </button>
            {onOpenInviteFriends && (
              <button id="overview-invite-friends" type="button" className="hero-inline-link" onClick={onOpenInviteFriends}>
                <MessageCircle size={14} color="var(--whatsapp)" /> Invite Friends
              </button>
            )}
          </div>
        </div>

        <div className="hero-editorial-media">
          <img
            src="/images/hero-british-home.jpg"
            alt="Sunlit Georgian London townhouse garden terrace in Richmond"
          />
          <div className="hero-photo-caption">
            <div>
              <div className="hero-caption-title">{data.profile.householdName}</div>
              <div className="hero-caption-meta">
                {data.profile.town} · {data.profile.postcode}
              </div>
            </div>
            <span className="mono" style={{ fontSize: '0.76rem', color: 'rgba(245, 242, 235, 0.88)' }}>
              {formatGBP(potentialSavings)}/yr potential
            </span>
          </div>
        </div>
      </section>

      <section className="kpi-grid" aria-label="Household summary">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Monthly Outgoings</span>
            <PiggyBank size={14} />
          </div>
          <div className="kpi-value">{formatGBP(monthlyBills, true)}</div>
          <div className="kpi-sub">
            {dueOrOverdue.length} {dueOrOverdue.length === 1 ? 'bill' : 'bills'} awaiting payment
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>{residency === 'tenant' ? 'Tenant Savings' : 'Annual Savings Opportunity'}</span>
            <ArrowUpRight size={14} />
          </div>
          <div className="kpi-value">{formatGBP(potentialSavings)}/yr</div>
          <div className="kpi-sub">
            {formatGBP(unlockedSavings)}/yr already unlocked across {matchingAreas.length} areas
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Warranties &amp; Fines Watch</span>
            <Calendar size={14} />
          </div>
          <div className="kpi-value">
            {(data.warranties || []).length} / {(data.fines || []).filter((f) => f.status !== 'resolved').length}
          </div>
          <div className="kpi-sub">Active policies tracked · open UK deadlines</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Directory &amp; Local Offers</span>
            <Landmark size={14} />
          </div>
          <div className="kpi-value">{data.seoSummary?.totalUrls || (data.contentGuides || []).length} Pages</div>
          <div className="kpi-sub">
            {(data.deals || []).length} local offers · {openTasks.length} open household tasks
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Featured Homes &amp; Vehicles Nearby</h2>
                <p className="section-meta">Direct neighbourhood listings with private WhatsApp enquiries</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('marketplace')}>
                View gallery <ArrowRight size={14} />
              </button>
            </div>
            <div className="cards-grid-2">
              {featuredListings.map((item) => (
                <article key={item.id} className="media-card">
                  <div className="media-frame">
                    <img src={item.image} alt={item.title} />
                    <div className="media-overlay-top">
                      <span className="badge badge-brand">
                        {item.type === 'car' ? 'Vehicle' : 'Property'}
                      </span>
                    </div>
                  </div>
                  <div className="media-body">
                    <div className="price-tag">{formatGBP(item.price)}</div>
                    <h3 style={{ fontSize: '0.96rem', fontWeight: 600, lineHeight: 1.35 }}>{item.title}</h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>{item.location}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Neighbourhood Discussions</h2>
                <p className="section-meta">First-hand recommendations from local homeowners and families</p>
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
                        {post.author} · {post.postcode}
                      </span>
                    </div>
                    <div style={{ fontWeight: 500, fontSize: '0.95rem' }}>{post.title}</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                    <span className="badge badge-brand mono">
                      {post.replies.length} {post.replies.length === 1 ? 'reply' : 'replies'}
                    </span>
                    <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('discussions')}>
                      <MessagesSquare size={14} /> Read
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Upcoming Family &amp; Local Diary</h2>
                <p className="section-meta">School dates, appointments, and neighbourhood gatherings</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('family')}>
                Full diary <ArrowRight size={14} />
              </button>
            </div>
            <div className="ledger-list">
              {upcomingEvents.map((evt) => (
                <div key={evt.id} className="ledger-row" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span className={`badge ${evt.scope === 'Community' ? 'badge-warm' : 'badge-brand'}`}>
                        {evt.scope}
                      </span>
                      <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-tertiary)' }}>
                        {formatShortDate(evt.date)}
                      </span>
                    </div>
                    <div style={{ fontWeight: 500, fontSize: '0.93rem' }}>{evt.title}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {evt.time} · {evt.location}
                    </div>
                  </div>
                  <span className="badge badge-neutral">
                    {evt.rsvpStatus === 'going' ? 'Attending' : `${evt.attendees} attending`}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Scheduled Tradespeople</h2>
                <p className="section-meta">Vetted specialists booked for {data.profile.postcode}</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('services')}>
                Directory <ArrowRight size={14} />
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
                      <div style={{ fontWeight: 500, fontSize: '0.93rem' }}>{booking.businessName}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                        <Calendar size={12} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 4 }} />
                        {formatShortDate(booking.preferredDate)} · {booking.timeSlot}
                      </div>
                    </div>
                    <span className="badge badge-brand">{booking.status}</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ marginTop: 16 }}>
              <button className="btn btn-secondary btn-sm" style={{ width: '100%' }} onClick={() => onNavigate('services')}>
                <Wrench size={14} /> Commission a Vetted Local Specialist
              </button>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
