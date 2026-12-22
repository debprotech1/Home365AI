import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Crown,
  MessageCircle,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { apiRequest, buildWhatsAppLink, formatGBP, formatShortDate } from '../lib/api';
import type { DealOffer, HouseholdProfile, PortalTab } from '../types/portal';

interface DealsSectionProps {
  deals: DealOffer[];
  profile: HouseholdProfile;
  onRefresh: () => Promise<void>;
  onNavigate: (tab: PortalTab) => void;
  onToast: (msg: string) => void;
}

export function DealsSection({ deals, profile, onRefresh, onNavigate, onToast }: DealsSectionProps) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [newCat, setNewCat] = useState('Home & Garden');
  const [discountBadge, setDiscountBadge] = useState('20% OFF');
  const [voucherCode, setVoucherCode] = useState('');
  const [estimatedSaving, setEstimatedSaving] = useState('45');
  const [summary, setSummary] = useState('');

  const isPaidMember = profile.membershipTier === 'plus' || profile.membershipTier === 'family_pro';
  const categories = ['All', ...Array.from(new Set(deals.map((d) => d.category)))];

  const filtered = deals.filter((d) => {
    if (category !== 'All' && d.category !== category) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        d.title.toLowerCase().includes(q) ||
        d.brand.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalDealSavings = deals.reduce((sum, d) => sum + d.estimatedSaving, 0);

  async function handleClaim(deal: DealOffer) {
    if (deal.memberTier === 'plus' && !isPaidMember) {
      onToast(`"${deal.title}" is a Home365 Plus voucher — upgrade in Membership to unlock!`);
      onNavigate('membership');
      return;
    }
    await apiRequest(`/api/deals/${deal.id}/claim`, { method: 'POST' });
    if (navigator.clipboard) {
      navigator.clipboard.writeText(deal.voucherCode).catch(() => {});
    }
    setCopiedId(deal.id);
    window.setTimeout(() => setCopiedId(null), 2500);
    await onRefresh();
    onToast(`Voucher ${deal.voucherCode} copied & claimed (saves ~${formatGBP(deal.estimatedSaving)}).`);
  }

  async function handleCreateDeal(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/deals', {
      method: 'POST',
      body: JSON.stringify({
        title,
        brand,
        category: newCat,
        discountBadge,
        voucherCode,
        estimatedSaving: Number(estimatedSaving) || 25,
        summary,
        memberTier: 'free',
      }),
    });
    setShowCreate(false);
    setTitle('');
    setBrand('');
    setVoucherCode('');
    setSummary('');
    await onRefresh();
    onToast('New deal voucher published to the community.');
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Deals, Discounts &amp; Vouchers</h1>
          <p className="page-subtitle">
            Verified UK household vouchers across energy, broadband, local trades, EV charging, groceries, and family days out — worth {formatGBP(totalDealSavings)}+ in instant savings.
          </p>
        </div>
        <div className="header-actions">
          <button id="add-deal-btn" className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Submit Deal / Voucher
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="segmented">
          {categories.map((cat) => (
            <button
              key={cat}
              className={`seg-btn ${category === cat ? 'active' : ''}`}
              onClick={() => setCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="search-input-wrap">
          <Search size={16} />
          <input
            className="input"
            placeholder="Search boiler, EV, broadband, travel..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="cards-grid-2">
        {filtered.map((deal) => {
          const locked = deal.memberTier === 'plus' && !isPaidMember;
          const shareWa = buildWhatsAppLink(
            '',
            `Home365AI Deal (${deal.discountBadge}): ${deal.title} from ${deal.brand} — Code: ${locked ? 'Plus Member Exclusive' : deal.voucherCode}`
          );
          return (
            <article key={deal.id} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <span className="badge badge-warm mono">
                    <Tag size={12} /> {deal.discountBadge}
                  </span>
                  <span className="badge badge-neutral">{deal.category}</span>
                  {deal.memberTier === 'plus' ? (
                    <span className="badge badge-brand">
                      <Crown size={12} /> Plus Exclusive
                    </span>
                  ) : (
                    <span className="badge badge-neutral">Free Member</span>
                  )}
                </div>
                <span className="mono" style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--brand-ink)' }}>
                  Save ~{formatGBP(deal.estimatedSaving)}
                </span>
              </div>

              <div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>{deal.title}</h2>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-tertiary)', marginTop: 2 }}>
                  {deal.brand} • Valid until {formatShortDate(deal.expiresAt)} • {deal.claims} claimed
                </div>
              </div>

              <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{deal.summary}</p>
              <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>{deal.terms}</div>

              <div className="card-footer-actions">
                <div
                  className="mono"
                  style={{
                    background: 'var(--bg-subtle)',
                    border: '1px dashed var(--border-strong)',
                    padding: '6px 12px',
                    borderRadius: 8,
                    fontSize: '0.85rem',
                    fontWeight: 600,
                  }}
                >
                  {locked ? 'PLUS-ONLY CODE' : deal.voucherCode}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <a className="btn btn-whatsapp-soft btn-sm" href={shareWa} target="_blank" rel="noopener noreferrer">
                    <MessageCircle size={13} /> Share
                  </a>
                  <button
                    className={`btn btn-sm ${locked ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={() => handleClaim(deal)}
                  >
                    {locked ? (
                      <>
                        <Crown size={13} /> Unlock Plus
                      </>
                    ) : copiedId === deal.id ? (
                      <>
                        <Check size={13} /> Copied!
                      </>
                    ) : (
                      <>
                        <Copy size={13} /> Copy &amp; Claim
                      </>
                    )}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Submit a Deal or Voucher</h2>
                <p className="section-meta">Share a verified local discount with Home365AI households</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowCreate(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleCreateDeal}>
              <div className="form-field full">
                <label className="field-label" htmlFor="deal-title">Deal Headline</label>
                <input id="deal-title" className="input" required value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="deal-brand">Brand / Provider</label>
                <input id="deal-brand" className="input" required value={brand} onChange={(e) => setBrand(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="deal-cat">Category</label>
                <select id="deal-cat" className="select" value={newCat} onChange={(e) => setNewCat(e.target.value)}>
                  <option>Energy &amp; Broadband</option>
                  <option>Local Trades</option>
                  <option>Home &amp; Garden</option>
                  <option>Motoring &amp; EV</option>
                  <option>Groceries &amp; Family</option>
                  <option>Travel &amp; Days Out</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="deal-badge">Discount Label</label>
                <input id="deal-badge" className="input" value={discountBadge} onChange={(e) => setDiscountBadge(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="deal-code">Voucher Code</label>
                <input id="deal-code" className="input mono" required placeholder="SAVE20UK" value={voucherCode} onChange={(e) => setVoucherCode(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="deal-save">Estimated Saving (£)</label>
                <input id="deal-save" className="input" type="number" min="5" value={estimatedSaving} onChange={(e) => setEstimatedSaving(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="deal-summary">Details</label>
                <textarea id="deal-summary" className="textarea" required value={summary} onChange={(e) => setSummary(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Publish Voucher</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
