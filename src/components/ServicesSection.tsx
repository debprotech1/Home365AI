import { useState, type FormEvent } from 'react';
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  MapPin,
  MessageCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
  X,
} from 'lucide-react';
import { apiRequest, buildWhatsAppLink, formatGBP, formatShortDate } from '../lib/api';
import type { HouseholdProfile, ServiceBooking, ServiceProvider } from '../types/portal';
import type { StripeCheckoutIntent } from './StripeCheckoutModal';

interface ServicesSectionProps {
  profile: HouseholdProfile;
  services: ServiceProvider[];
  bookings: ServiceBooking[];
  postcode: string;
  spotlightPrice?: number;
  depositPrice?: number;
  onStartCheckout?: (intent: StripeCheckoutIntent) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, link?: { label: string; href: string }) => void;
}

export function ServicesSection({
  profile,
  services,
  bookings,
  postcode,
  spotlightPrice = 29.99,
  depositPrice = 25.0,
  onStartCheckout,
  onRefresh,
  onToast,
}: ServicesSectionProps) {
  const [viewMode, setViewMode] = useState<'browse' | 'trader_portal'>(
    profile.userType === 'local_trader' ? 'trader_portal' : 'browse'
  );
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [bookingService, setBookingService] = useState<ServiceProvider | null>(null);
  const [reviewService, setReviewService] = useState<ServiceProvider | null>(null);
  const [showAddProvider, setShowAddProvider] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Booking form
  const [preferredDate, setPreferredDate] = useState('2026-12-29');
  const [timeSlot, setTimeSlot] = useState('09:00 – 11:00');
  const [bookingNotes, setBookingNotes] = useState('');

  // Review form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // New Trader Service Listing form
  const [businessName, setBusinessName] = useState('');
  const [providerName, setProviderName] = useState(profile.memberName || '');
  const [providerCategory, setProviderCategory] = useState('Plumbing & Heating');
  const [startingPrice, setStartingPrice] = useState('65');
  const [coverage, setCoverage] = useState('TW1, TW9, TW10');
  const [accreditation, setAccreditation] = useState('Gas Safe / NICEIC / Fully Insured');
  const [providerWa, setProviderWa] = useState(profile.whatsappNumber || '+447700900810');
  const [warrantyPartner, setWarrantyPartner] = useState(true);
  const [summary, setSummary] = useState('');

  const categories = ['All', ...Array.from(new Set(services.map((s) => s.category)))];
  const filtered =
    categoryFilter === 'All' ? services : services.filter((s) => s.category === categoryFilter);

  async function handleBook(e: FormEvent) {
    e.preventDefault();
    if (!bookingService) return;
    setSubmitting(true);
    try {
      const res = await apiRequest<{ waLink: string }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: bookingService.id,
          preferredDate,
          timeSlot,
          notes: bookingNotes,
        }),
      });
      setBookingService(null);
      setBookingNotes('');
      await onRefresh();
      onToast(`Booking requested with ${bookingService.businessName}.`, {
        label: 'Confirm on WhatsApp',
        href: res.waLink,
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddReview(e: FormEvent) {
    e.preventDefault();
    if (!reviewService) return;
    setSubmitting(true);
    try {
      await apiRequest(`/api/services/${reviewService.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      setReviewService(null);
      setReviewComment('');
      await onRefresh();
      onToast(`Review published for ${reviewService.businessName}.`);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddProvider(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/services', {
        method: 'POST',
        body: JSON.stringify({
          businessName,
          providerName,
          category: providerCategory,
          startingPrice: Number(startingPrice),
          coverage,
          accreditation,
          whatsapp: providerWa,
          warrantyPartner,
          summary,
        }),
      });
      setShowAddProvider(false);
      setBusinessName('');
      setSummary('');
      await onRefresh();
      onToast(`Published "${businessName}" to Local Traders & Home Services!`);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleTraderFlag(srv: ServiceProvider, field: 'acceptingJobs' | 'warrantyPartner') {
    const nextVal = field === 'acceptingJobs' ? srv.acceptingJobs === false : !srv.warrantyPartner;
    await apiRequest(`/api/services/${srv.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ [field]: nextVal }),
    });
    await onRefresh();
    onToast(
      field === 'acceptingJobs'
        ? `${srv.businessName} is now ${nextVal ? 'accepting new local jobs' : 'paused for new bookings'}.`
        : `${srv.businessName} ${nextVal ? 'opted into' : 'opted out of'} Auto-Warranty Partner dispatches.`
    );
  }

  async function updateBookingStatus(booking: ServiceBooking, status: ServiceBooking['status']) {
    await apiRequest(`/api/bookings/${booking.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await onRefresh();
    onToast(`Booking marked ${status}.`);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Local Traders &amp; Home Services</h1>
          <p className="page-subtitle">
            Hire accredited local tradespeople around {postcode} — or switch to the Local Trader Portal to list your trade, toggle Auto-Warranty dispatches, and manage customer jobs.
          </p>
        </div>
        <div className="header-actions">
          <button id="add-provider-btn" className="btn btn-primary" onClick={() => setShowAddProvider(true)}>
            <Plus size={16} /> List Your Trade Service
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="segmented" role="tablist">
          <button
            id="services-tab-browse"
            role="tab"
            aria-selected={viewMode === 'browse'}
            className={`seg-btn ${viewMode === 'browse' ? 'active' : ''}`}
            onClick={() => setViewMode('browse')}
          >
            <Wrench size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Browse Local Pros ({services.length})
          </button>
          <button
            id="services-tab-trader-portal"
            role="tab"
            aria-selected={viewMode === 'trader_portal'}
            className={`seg-btn ${viewMode === 'trader_portal' ? 'active' : ''}`}
            onClick={() => setViewMode('trader_portal')}
          >
            <Briefcase size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Local Trader Studio ({bookings.length} {bookings.length === 1 ? 'job' : 'jobs'})
          </button>
        </div>

        {viewMode === 'browse' && (
          <div className="segmented">
            {categories.map((cat) => (
              <button
                key={cat}
                className={`seg-btn ${categoryFilter === cat ? 'active' : ''}`}
                onClick={() => setCategoryFilter(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {viewMode === 'trader_portal' ? (
        <div className="two-col">
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Manage Local Trader Service Listings</h2>
                <p className="section-meta">
                  Control availability, Auto-Warranty Partner status, and publish new trade services for neighbours
                </p>
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => setShowAddProvider(true)}>
                <Plus size={14} /> New Trade Listing
              </button>
            </div>

            <div className="ledger-list">
              {services.map((srv) => {
                const accepting = srv.acceptingJobs !== false;
                return (
                  <div key={srv.id} className="ledger-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.98rem' }}>{srv.businessName}</span>
                          <span className="badge badge-brand">{srv.category}</span>
                          {srv.featured && (
                            <span className="badge badge-warm">
                              <Sparkles size={12} /> Spotlight Pro
                            </span>
                          )}
                          <span className={`badge ${accepting ? 'badge-whatsapp' : 'badge-neutral'}`}>
                            {accepting ? 'Accepting Jobs' : 'Paused'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                          {srv.providerName} • {srv.coverage} • {srv.priceUnit}
                        </div>
                      </div>
                      <span className="mono" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                        ★ {srv.rating.toFixed(1)} ({srv.reviewCount})
                      </span>
                    </div>

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        className={`btn btn-sm ${accepting ? 'btn-secondary' : 'btn-primary'}`}
                        onClick={() => toggleTraderFlag(srv, 'acceptingJobs')}
                      >
                        <CheckCircle2 size={13} /> {accepting ? 'Pause New Bookings' : 'Accept New Jobs'}
                      </button>
                      <button
                        className={`btn btn-sm ${srv.warrantyPartner ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => toggleTraderFlag(srv, 'warrantyPartner')}
                      >
                        <ShieldCheck size={13} /> {srv.warrantyPartner ? 'Auto-Warranty Partner ✓' : 'Enable Auto-Warranty'}
                      </button>
                      {!srv.featured && onStartCheckout && (
                        <button
                          id={`spotlight-trader-${srv.id}`}
                          className="btn btn-sm"
                          style={{ background: '#635bff', color: '#ffffff' }}
                          onClick={() =>
                            onStartCheckout({
                              paymentType: 'trader_spotlight',
                              referenceId: srv.id,
                              title: `Local Trader Verified Spotlight — ${srv.businessName}`,
                              subtitle: '30-day priority placement + Auto-Warranty Partner badge via Stripe',
                              amount: spotlightPrice,
                            })
                          }
                        >
                          <CreditCard size={13} /> Spotlight {formatGBP(spotlightPrice, true)}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Incoming Customer &amp; Warranty Jobs</h2>
                <p className="section-meta">Accept, confirm, or complete homeowner bookings &amp; pre-expiry warranty dispatches</p>
              </div>
              <span className="badge badge-brand mono">{bookings.length}</span>
            </div>
            <div className="ledger-list">
              {bookings.map((b) => (
                <div key={b.id} className="ledger-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: '0.94rem' }}>{b.customerName} → {b.businessName}</span>
                    <span className={`badge ${b.status === 'completed' ? 'badge-brand' : b.status === 'confirmed' ? 'badge-whatsapp' : 'badge-warning'}`}>
                      {b.status}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                    {formatShortDate(b.preferredDate)} • {b.timeSlot}
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{b.notes}</p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {b.status === 'requested' && (
                      <button className="btn btn-primary btn-sm" onClick={() => updateBookingStatus(b, 'confirmed')}>
                        Accept &amp; Confirm Job
                      </button>
                    )}
                    {b.status !== 'completed' && (
                      <button className="btn btn-secondary btn-sm" onClick={() => updateBookingStatus(b, 'completed')}>
                        Mark Completed
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="two-col">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {filtered.map((srv) => {
              const accepting = srv.acceptingJobs !== false;
              const directWa = buildWhatsAppLink(
                srv.whatsapp,
                `Hi ${srv.providerName} (${srv.businessName}), I found you on Home365AI and would like a quote for a job near ${postcode}.`
              );
              return (
                <article key={srv.id} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 16, alignItems: 'center', minWidth: 0 }}>
                      <img
                        src={srv.image}
                        alt={srv.businessName}
                        style={{ width: 76, height: 76, borderRadius: 14, objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <h2 style={{ fontSize: '1.08rem', fontWeight: 600 }}>{srv.businessName}</h2>
                          <span className="badge badge-brand">{srv.category}</span>
                          {srv.warrantyPartner && (
                            <span className="badge badge-warm">Auto-Warranty Partner</span>
                          )}
                          {!accepting && <span className="badge badge-neutral">Fully Booked</span>}
                        </div>
                        <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                          Led by {srv.providerName} • <ShieldCheck size={14} style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--brand)' }} /> {srv.accreditation}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 6, fontSize: '0.82rem', color: 'var(--ink-secondary)', flexWrap: 'wrap' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600, color: 'var(--ink-primary)' }}>
                            <Star size={14} fill="#D97706" color="#D97706" /> {srv.rating.toFixed(1)} ({srv.reviewCount} reviews)
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={13} /> {srv.responseTime}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <MapPin size={13} /> {srv.coverage}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="mono" style={{ fontWeight: 600, fontSize: '0.96rem', color: 'var(--brand-ink)' }}>
                      {srv.priceUnit}
                    </div>
                  </div>

                  <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>{srv.summary}</p>

                  {srv.reviews.length > 0 && (
                    <div style={{ background: 'var(--bg-subtle)', padding: '10px 14px', borderRadius: 10, fontSize: '0.84rem' }}>
                      <span style={{ fontWeight: 600 }}>{srv.reviews[0].author}</span>{' '}
                      <span style={{ color: 'var(--ink-tertiary)' }}>({formatShortDate(srv.reviews[0].date)}):</span>{' '}
                      “{srv.reviews[0].comment}”
                    </div>
                  )}

                  <div className="card-footer-actions" style={{ marginTop: 0 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => setReviewService(srv)}>
                      <Star size={14} /> Write Review
                    </button>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <a className="btn btn-whatsapp-soft btn-sm" href={directWa} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={14} /> WhatsApp Quote
                      </a>
                      <button
                        className="btn btn-primary btn-sm"
                        disabled={!accepting}
                        onClick={() => setBookingService(srv)}
                      >
                        <Wrench size={14} /> {accepting ? 'Book Visit' : 'Paused'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Your Service Bookings</h2>
                <p className="section-meta">Track upcoming visits and quote requests</p>
              </div>
              <span className="badge badge-neutral mono">{bookings.length}</span>
            </div>

            {bookings.length === 0 ? (
              <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                No bookings yet. Select a tradesperson to request a visit.
              </p>
            ) : (
              <div className="ledger-list">
                {bookings.map((b) => (
                  <div key={b.id} className="ledger-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontSize: '0.94rem' }}>{b.businessName}</span>
                      <span className={`badge ${b.status === 'completed' ? 'badge-brand' : b.status === 'confirmed' ? 'badge-whatsapp' : 'badge-warning'}`}>
                        {b.status}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                      <Calendar size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                      {formatShortDate(b.preferredDate)} • {b.timeSlot}
                    </div>
                    <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{b.notes}</p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {b.depositPaid ? (
                        <span className="badge badge-brand">Deposit Paid ✓</span>
                      ) : (
                        onStartCheckout && (
                          <button
                            id={`pay-deposit-${b.id}`}
                            className="btn btn-sm"
                            style={{ background: '#635bff', color: '#ffffff' }}
                            onClick={() =>
                              onStartCheckout({
                                paymentType: 'service_deposit',
                                referenceId: b.id,
                                title: `Refundable Booking Deposit — ${b.businessName}`,
                                subtitle: `Secures ${formatShortDate(b.preferredDate)} (${b.timeSlot}) via Stripe`,
                                amount: depositPrice,
                              })
                            }
                          >
                            <CreditCard size={13} /> Pay {formatGBP(depositPrice)} Deposit
                          </button>
                        )
                      )}
                      {b.status === 'requested' && (
                        <button className="btn btn-secondary btn-sm" onClick={() => updateBookingStatus(b, 'confirmed')}>
                          Mark Confirmed
                        </button>
                      )}
                      {b.status !== 'completed' && (
                        <button className="btn btn-ghost btn-sm" onClick={() => updateBookingStatus(b, 'completed')}>
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {bookingService && (
        <div className="modal-backdrop" onClick={() => setBookingService(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Book {bookingService.businessName}</h2>
                <p className="section-meta">{bookingService.priceUnit} • {bookingService.accreditation}</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setBookingService(null)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleBook}>
              <div className="form-field">
                <label className="field-label" htmlFor="book-date">Preferred Date</label>
                <input id="book-date" className="input" type="date" required value={preferredDate} onChange={(e) => setPreferredDate(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="book-slot">Arrival Window</label>
                <select id="book-slot" className="select" value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)}>
                  <option>09:00 – 11:00</option>
                  <option>11:00 – 13:00</option>
                  <option>14:00 – 16:00</option>
                  <option>16:00 – 18:00</option>
                </select>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="book-notes">Job Brief</label>
                <textarea id="book-notes" className="textarea" required value={bookingNotes} onChange={(e) => setBookingNotes(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setBookingService(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Booking...' : 'Request Booking & Prep WhatsApp'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reviewService && (
        <div className="modal-backdrop" onClick={() => setReviewService(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Review {reviewService.businessName}</h2>
                <p className="section-meta">Share honest feedback with neighbours</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setReviewService(null)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleAddReview}>
              <div className="form-field full">
                <label className="field-label" htmlFor="rev-rating">Rating</label>
                <select id="rev-rating" className="select" value={reviewRating} onChange={(e) => setReviewRating(Number(e.target.value))}>
                  <option value={5}>5 — Outstanding</option>
                  <option value={4}>4 — Very Good</option>
                  <option value={3}>3 — Good</option>
                  <option value={2}>2 — Fair</option>
                  <option value={1}>1 — Needs Improvement</option>
                </select>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="rev-comment">Your Review</label>
                <textarea id="rev-comment" className="textarea" required value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setReviewService(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>Publish Review</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddProvider && (
        <div className="modal-backdrop" onClick={() => setShowAddProvider(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">List Your Local Trade Service</h2>
                <p className="section-meta">Reach local homeowners &amp; tenants and receive direct WhatsApp quotes and pre-expiry warranty bookings</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowAddProvider(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleAddProvider}>
              <div className="form-field">
                <label className="field-label" htmlFor="srv-biz">Business / Trade Name</label>
                <input id="srv-biz" className="input" required placeholder="e.g. Richmond Plumbing & Boilers" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="srv-lead">Lead Trader Name</label>
                <input id="srv-lead" className="input" required value={providerName} onChange={(e) => setProviderName(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="srv-cat">Trade Category</label>
                <select id="srv-cat" className="select" value={providerCategory} onChange={(e) => setProviderCategory(e.target.value)}>
                  <option>Plumbing &amp; Heating</option>
                  <option>Electrical &amp; EV</option>
                  <option>Appliance &amp; Warranty Repairs</option>
                  <option>Gardening &amp; Exterior</option>
                  <option>Cleaning &amp; Housekeeping</option>
                  <option>Roofing, Carpentry &amp; Locksmith</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="srv-price">Starting Rate (£)</label>
                <input id="srv-price" className="input" type="number" min="15" value={startingPrice} onChange={(e) => setStartingPrice(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="srv-cov">Coverage Postcodes</label>
                <input id="srv-cov" className="input" value={coverage} onChange={(e) => setCoverage(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="srv-wa">WhatsApp Number</label>
                <input id="srv-wa" className="input mono" value={providerWa} onChange={(e) => setProviderWa(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="srv-acc">Accreditation / Insurance</label>
                <input id="srv-acc" className="input" value={accreditation} onChange={(e) => setAccreditation(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <input
                  id="srv-war-partner"
                  type="checkbox"
                  checked={warrantyPartner}
                  onChange={(e) => setWarrantyPartner(e.target.checked)}
                />
                <label htmlFor="srv-war-partner" style={{ fontSize: '0.86rem' }}>
                  Opt in as an <strong>Auto-Warranty Partner</strong> (receive auto-assigned pre-expiry inspections from local homes)
                </label>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="srv-sum">Services Summary</label>
                <textarea id="srv-sum" className="textarea" required value={summary} onChange={(e) => setSummary(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddProvider(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>Publish Trade Service</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
