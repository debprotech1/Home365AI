import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Calendar,
  Landmark,
  MessageCircle,
  ShieldCheck,
  Star,
  Wrench,
} from 'lucide-react';
import { formatGBP } from '../lib/api';
import type { PortalData, PortalTab } from '../types/portal';

interface PublicHomePageProps {
  data: PortalData;
  onNavigate: (tab: PortalTab) => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
  onOpenInviteFriends: () => void;
}

export function PublicHomePage({
  data,
  onNavigate,
  onOpenLogin,
  onOpenRegister,
  onOpenInviteFriends,
}: PublicHomePageProps) {
  const potentialSavings =
    (data.savingAreas || []).reduce(
      (sum, a) => sum + a.checklist.reduce((s, c) => s + c.saving, 0),
      0
    ) + data.savingsTips.reduce((sum, t) => sum + t.estimatedYearlySaving, 0);

  const featuredListings = data.listings.slice(0, 2);
  const topTraders = data.services.slice(0, 3);
  const topBenefits = (data.govtBenefits || []).slice(0, 4);
  const topUpdates = (data.latestUpdates || []).slice(0, 3);

  const pillars: {
    num: string;
    category: string;
    title: string;
    desc: string;
    cta: string;
    target: PortalTab;
  }[] = [
    {
      num: '01',
      category: 'Money & Household Savings',
      title: 'Bills, Savings & Local Vouchers',
      desc: 'Compare UK energy, council tax, mortgage, and tenant savings checklists alongside curated local offers and member discounts.',
      cta: 'Explore Bills & Savings',
      target: 'bills',
    },
    {
      num: '02',
      category: 'UK Entitlements & Protection',
      title: 'Govt. Benefits, Job Loss & Rights',
      desc: 'Check 15+ UK grants, calculate statutory redundancy pay and New Style JSA, and draft statutory UK consumer rights claim letters.',
      cta: 'Open Benefits & Rights',
      target: 'benefits',
    },
    {
      num: '03',
      category: 'Direct Neighbourhood Gallery',
      title: 'Cars & Properties For Sale',
      desc: 'Browse verified local homes and vehicles with multi-photo galleries and direct WhatsApp enquiries — zero agency clutter.',
      cta: 'Browse Marketplace',
      target: 'marketplace',
    },
    {
      num: '04',
      category: 'Vetted Local Specialists',
      title: 'Trusted Local Traders',
      desc: 'Hire Gas Safe engineers, NICEIC electricians, and local tradespeople with transparent pricing, ratings, and instant slot booking.',
      cta: 'View Local Traders',
      target: 'services',
    },
    {
      num: '05',
      category: 'Home Operations & Safety',
      title: 'Warranties, Fines & Security',
      desc: 'Scan appliance warranties with automatic expiry reminders, track UK PCN and MOT deadlines, and follow neighbourhood safety alerts.',
      cta: 'Explore Safety & Calendar',
      target: 'calendar',
    },
    {
      num: '06',
      category: 'Family & Local Living',
      title: 'People Next Door, Kids & Travel',
      desc: 'Connect with verified neighbours, organise kids’ tasks and school rewards, plan UK family trips, and read local SEO guides.',
      cta: 'Explore Community & Family',
      target: 'neighbours',
    },
  ];

  return (
    <>
      {/* Flagship Public Home Hero */}
      <section className="hero-editorial">
        <div className="hero-editorial-copy">
          <div className="hero-kicker">
            <span>UK Household, Benefits &amp; Local Directory</span>
          </div>

          <h1 className="hero-headline">
            {data.frontendConfig?.heroHeadline || 'Private stewardship for home, family, and neighbourhood.'}
          </h1>

          <p className="hero-deck">
            {data.frontendConfig?.heroSubtitle ||
              'Manage monthly bills and tailored UK savings, claim government benefits and consumer rights, commission vetted local tradespeople, and stay connected with neighbours in one considered directory.'}
          </p>

          <div className="hero-actions-row">
            <button id="home-register-cta" type="button" className="btn btn-primary" onClick={onOpenRegister}>
              Create Free Account <ArrowRight size={15} />
            </button>
            <button id="overview-go-benefits" type="button" className="btn btn-secondary" onClick={() => onNavigate('benefits')}>
              <Landmark size={15} /> UK Benefits &amp; Job-Loss Support
            </button>
          </div>

          <div className="hero-quick-links">
            <button id="overview-go-bills" type="button" className="hero-inline-link" onClick={() => onNavigate('bills')}>
              Explore {formatGBP(potentialSavings)} Savings <ArrowUpRight size={13} />
            </button>
            <button id="overview-go-market" type="button" className="hero-inline-link" onClick={() => onNavigate('marketplace')}>
              Cars &amp; Homes Gallery <ArrowUpRight size={13} />
            </button>
            <button id="overview-go-traders" type="button" className="hero-inline-link" onClick={() => onNavigate('services')}>
              Vetted Local Traders <ArrowUpRight size={13} />
            </button>
            <button id="overview-invite-friends" type="button" className="hero-inline-link" onClick={onOpenInviteFriends}>
              <MessageCircle size={13} color="var(--whatsapp)" /> Invite Friends
            </button>
          </div>
        </div>

        <div className="hero-editorial-media">
          <img
            src="/images/hero-british-home.jpg"
            alt="Sunlit Georgian London townhouse garden terrace in Richmond"
          />
          <div className="hero-photo-caption">
            <div>
              <div className="hero-caption-title">{data.frontendConfig?.siteName || 'Home365AI'}</div>
              <div className="hero-caption-meta">Built for UK Homeowners, Tenants &amp; Local Traders</div>
            </div>
            <span className="mono" style={{ fontSize: '0.76rem', color: 'rgba(245, 242, 235, 0.9)' }}>
              Free to join
            </span>
          </div>
        </div>
      </section>

      {/* Platform Highlights — Unified Editorial Metric Strip */}
      <section className="kpi-grid" aria-label="Platform highlights">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Identified UK Savings</span>
            <ArrowUpRight size={14} />
          </div>
          <div className="kpi-value">{formatGBP(potentialSavings)}/yr</div>
          <div className="kpi-sub">Across homeowner, tenant, energy &amp; council tax checklists</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Govt. &amp; Job-Loss Support</span>
            <Landmark size={14} />
          </div>
          <div className="kpi-value">{(data.govtBenefits || []).length} Schemes</div>
          <div className="kpi-sub">Includes Redundancy Pay &amp; New Style JSA calculator</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Vetted Local Directory</span>
            <Wrench size={14} />
          </div>
          <div className="kpi-value">{data.services.length + data.listings.length} Live</div>
          <div className="kpi-sub">
            {data.services.length} local specialists · {data.listings.length} direct homes &amp; vehicles
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>Indexed UK Guides &amp; Offers</span>
            <BookOpen size={14} />
          </div>
          <div className="kpi-value">{data.seoSummary?.totalUrls || (data.contentGuides || []).length} Pages</div>
          <div className="kpi-sub">Auto-synced XML sitemap · {(data.deals || []).length} active local deals</div>
        </div>
      </section>

      {/* 6 Dedicated Landing Page Pillars */}
      <section aria-label="Explore platform services">
        <div className="public-section-head">
          <div>
            <div className="public-section-eyebrow">Platform Directory</div>
            <h2 className="public-section-title">Dedicated spaces for every aspect of British home life.</h2>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenLogin}>
            Member Sign In <ArrowRight size={14} />
          </button>
        </div>

        <div className="public-pillars-grid">
          {pillars.map((p) => (
            <button
              key={p.num}
              type="button"
              id={`home-pillar-${p.target}`}
              className="pillar-card"
              onClick={() => onNavigate(p.target)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <span className="pillar-num">{p.num}</span>
                <span style={{ fontSize: '0.71rem', color: 'var(--ink-tertiary)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  {p.category}
                </span>
              </div>
              <h3 className="pillar-title">{p.title}</h3>
              <p className="pillar-desc">{p.desc}</p>
              <span className="pillar-cta">
                {p.cta} <ArrowRight size={13} />
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Curated Public Previews: Marketplace, Local Traders, Benefits & Updates */}
      <div className="two-col">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Featured Homes &amp; Vehicles</h2>
                <p className="section-meta">Direct local listings with multi-photo galleries and WhatsApp contact</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('marketplace')}>
                View Marketplace <ArrowRight size={14} />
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
                <h2 className="section-heading">Vetted Local Tradespeople</h2>
                <p className="section-meta">Rated local specialists ready to quote or book online</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('services')}>
                All Traders <ArrowRight size={14} />
              </button>
            </div>
            <div className="ledger-list">
              {topTraders.map((srv) => (
                <div key={srv.id} className="ledger-row">
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.94rem' }}>{srv.businessName}</span>
                      {srv.warrantyPartner && (
                        <span className="badge badge-brand">
                          <BadgeCheck size={12} /> Verified
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '0.81rem', color: 'var(--ink-secondary)' }}>
                      {srv.category} · {srv.coverage} · From {formatGBP(srv.startingPrice)} {srv.priceUnit}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                    <span className="mono" style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Star size={12} color="var(--accent-warm)" fill="var(--accent-warm)" /> {srv.rating.toFixed(1)}
                    </span>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onNavigate('services')}>
                      Enquire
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
                <h2 className="section-heading">UK Govt. &amp; Job-Loss Benefits</h2>
                <p className="section-meta">Entitlements, redundancy estimates, and statutory rights</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('benefits')}>
                Explore all <ArrowRight size={14} />
              </button>
            </div>
            <div className="ledger-list">
              {topBenefits.map((b) => (
                <div key={b.id} className="ledger-row" style={{ alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
                      <span className="badge badge-brand">{b.category}</span>
                      <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--accent-warm)', fontWeight: 600 }}>
                        Up to {formatGBP(b.estimatedYearlyValue)}/yr
                      </span>
                    </div>
                    <div style={{ fontWeight: 500, fontSize: '0.92rem' }}>{b.title}</div>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 16 }}>
              <button type="button" className="btn btn-secondary btn-sm" style={{ width: '100%' }} onClick={() => onNavigate('benefits')}>
                <Landmark size={14} /> Open Benefits &amp; Redundancy Estimator
              </button>
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Latest UK Regulatory Updates</h2>
                <p className="section-meta">Energy caps, council tax, and consumer law changes</p>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('benefits')}>
                All updates <ArrowRight size={14} />
              </button>
            </div>
            <div className="ledger-list">
              {topUpdates.map((u) => (
                <div key={u.id} className="ledger-row" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <span className="badge badge-warm">{u.category}</span>
                      <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)' }}>
                        {u.effectiveDate}
                      </span>
                    </div>
                    <div style={{ fontWeight: 500, fontSize: '0.91rem' }}>{u.title}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Member Workspace Unlock Conversion Band */}
      <section className="obsidian-cta-band" aria-label="Member account invitation">
        <div style={{ maxWidth: 660 }}>
          <div className="landing-hero-kicker">
            <ShieldCheck size={12} /> Private Member Workspace
          </div>
          <h2 className="landing-hero-title" style={{ fontSize: 'clamp(1.55rem, 2.3vw, 2.15rem)' }}>
            Sign in to unlock your personal household workspace &amp; left navigation menu.
          </h2>
          <p className="landing-hero-desc">
            Members gain immediate access to the interactive monthly Digital Home Calendar, personal bill &amp; savings trackers, warranty auto-dispatch, kids’ task points, People Next Door networking, and Home Concierge.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button id="home-band-register-btn" type="button" className="btn landing-cta-dark" onClick={onOpenRegister}>
            Create Free Account <ArrowRight size={15} />
          </button>
          <button id="home-band-login-btn" type="button" className="btn landing-cta-ghost" onClick={onOpenLogin}>
            <Calendar size={15} /> Sign In to Workspace
          </button>
        </div>
      </section>
    </>
  );
}
