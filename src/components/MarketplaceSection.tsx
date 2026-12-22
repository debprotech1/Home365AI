import { useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Heart,
  Home,
  Images,
  MapPin,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest, formatGBP, formatShortDate } from '../lib/api';
import type { MarketplaceListing } from '../types/portal';
import type { StripeCheckoutIntent } from './StripeCheckoutModal';

interface MarketplaceSectionProps {
  listings: MarketplaceListing[];
  boostPrice?: number;
  onStartCheckout?: (intent: StripeCheckoutIntent) => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, link?: { label: string; href: string }) => void;
}

export function MarketplaceSection({
  listings,
  boostPrice = 19.99,
  onStartCheckout,
  onRefresh,
  onToast,
}: MarketplaceSectionProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | 'car' | 'house' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<MarketplaceListing | null>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [cardSlideIndex, setCardSlideIndex] = useState<Record<string, number>>({});
  const [inquiryNote, setInquiryNote] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Create listing form state
  const [newType, setNewType] = useState<'car' | 'house'>('car');
  const [newTitle, setNewTitle] = useState('');
  const [newPrice, setNewPrice] = useState('');
  const [newLocation, setNewLocation] = useState('Richmond, TW9');
  const [newWhatsapp, setNewWhatsapp] = useState('+447700900412');
  const [newDescription, setNewDescription] = useState('');
  const [specA, setSpecA] = useState('');
  const [specB, setSpecB] = useState('');
  const [specC, setSpecC] = useState('');

  const filtered = listings.filter((item) => {
    if (typeFilter === 'car' && item.type !== 'car') return false;
    if (typeFilter === 'house' && item.type !== 'house') return false;
    if (typeFilter === 'saved' && !item.saved) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  function getPhotos(item: MarketplaceListing) {
    return item.gallery && item.gallery.length > 0
      ? item.gallery
      : [{ url: item.image, caption: item.title }];
  }

  function openGalleryModal(item: MarketplaceListing, startIndex = 0) {
    setSelected(item);
    setGalleryIndex(startIndex);
    setInquiryNote(
      `Hi ${item.sellerName}, I saw your "${item.title}" (${formatGBP(item.price)}) on Home365AI. Could we arrange a viewing?`
    );
  }

  async function toggleSaved(item: MarketplaceListing) {
    await apiRequest(`/api/listings/${item.id}/save`, { method: 'PATCH' });
    await onRefresh();
    onToast(item.saved ? `Removed "${item.title}" from saved.` : `Saved "${item.title}".`);
  }

  async function sendWhatsAppInquiry(item: MarketplaceListing, customMessage?: string) {
    const res = await apiRequest<{ waLink: string }>(`/api/listings/${item.id}/inquiries`, {
      method: 'POST',
      body: JSON.stringify({ message: customMessage }),
    });
    await onRefresh();
    setSelected(null);
    setInquiryNote('');
    onToast(`WhatsApp inquiry logged for ${item.sellerName}.`, {
      label: 'Open WhatsApp',
      href: res.waLink,
    });
  }

  async function handleCreateListing(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const specs =
        newType === 'car'
          ? {
              year: specA || '2024',
              mileage: specB || '18,000 mi',
              fuel: specC || 'Hybrid',
              transmission: 'Automatic',
            }
          : {
              bedrooms: specA || '3 Beds',
              sqft: specB || '1,450 sq ft',
              tenure: specC || 'Freehold',
              epc: 'EPC B',
            };
      await apiRequest('/api/listings', {
        method: 'POST',
        body: JSON.stringify({
          type: newType,
          transaction: 'sale',
          title: newTitle,
          price: Number(newPrice),
          location: newLocation,
          sellerWhatsapp: newWhatsapp,
          description: newDescription,
          specs,
        }),
      });
      setShowCreate(false);
      setNewTitle('');
      setNewPrice('');
      setNewDescription('');
      setSpecA('');
      setSpecB('');
      setSpecC('');
      await onRefresh();
      onToast(`Listed "${newTitle}" with photo gallery on the marketplace.`);
    } finally {
      setSubmitting(false);
    }
  }

  const selectedPhotos = selected ? getPhotos(selected) : [];

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Cars &amp; Properties Photo Gallery</h1>
          <p className="page-subtitle">
            Explore multi-photo galleries for local family cars and homes — browse exterior, cabin, kitchen, and neighbourhood views, then message verified sellers on WhatsApp.
          </p>
        </div>
        <div className="header-actions">
          <button id="post-listing-btn" className="btn btn-primary" onClick={() => setShowCreate(true)}>
            <Plus size={16} /> Sell a Car or House
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="segmented">
          <button className={`seg-btn ${typeFilter === 'all' ? 'active' : ''}`} onClick={() => setTypeFilter('all')}>
            All ({listings.length})
          </button>
          <button className={`seg-btn ${typeFilter === 'car' ? 'active' : ''}`} onClick={() => setTypeFilter('car')}>
            <Car size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Cars ({listings.filter((l) => l.type === 'car').length})
          </button>
          <button className={`seg-btn ${typeFilter === 'house' ? 'active' : ''}`} onClick={() => setTypeFilter('house')}>
            <Home size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Houses ({listings.filter((l) => l.type === 'house').length})
          </button>
          <button className={`seg-btn ${typeFilter === 'saved' ? 'active' : ''}`} onClick={() => setTypeFilter('saved')}>
            Saved ({listings.filter((l) => l.saved).length})
          </button>
        </div>

        <div className="search-input-wrap">
          <Search size={16} />
          <input
            id="marketplace-search"
            className="input"
            placeholder="Search EV, Victorian, kitchen, postcode..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="cards-grid-2">
        {filtered.map((item) => {
          const photos = getPhotos(item);
          const idx = cardSlideIndex[item.id] || 0;
          const activePhoto = photos[idx] || photos[0];
          return (
            <article key={item.id} className="media-card">
              <div className="media-frame">
                <img
                  src={activePhoto.url}
                  alt={`${item.title} — ${activePhoto.caption}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => openGalleryModal(item, idx)}
                />
                <div className="media-overlay-top">
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span className="badge badge-brand">
                      {item.type === 'car' ? 'Car for Sale' : 'House for Sale'}
                    </span>
                    {item.featured && (
                      <span className="badge badge-warm">
                        <Sparkles size={12} /> Featured
                      </span>
                    )}
                    {item.verified && (
                      <span className="badge" style={{ background: 'rgba(255,255,255,0.92)', color: 'var(--brand-ink)' }}>
                        <BadgeCheck size={13} /> Verified
                      </span>
                    )}
                  </div>
                  <button
                    className={`icon-pill-btn ${item.saved ? 'saved' : ''}`}
                    aria-label={item.saved ? 'Unsave listing' : 'Save listing'}
                    onClick={() => toggleSaved(item)}
                  >
                    <Heart size={16} fill={item.saved ? 'currentColor' : 'none'} />
                  </button>
                </div>

                {photos.length > 1 && (
                  <div className="gallery-overlay-bottom">
                    <span className="gallery-caption-pill">
                      <Images size={12} /> {idx + 1}/{photos.length} • {activePhoto.caption}
                    </span>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <button
                        type="button"
                        className="icon-pill-btn"
                        style={{ width: 28, height: 28 }}
                        aria-label="Previous photo"
                        onClick={() =>
                          setCardSlideIndex((prev) => ({
                            ...prev,
                            [item.id]: (idx - 1 + photos.length) % photos.length,
                          }))
                        }
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-pill-btn"
                        style={{ width: 28, height: 28 }}
                        aria-label="Next photo"
                        onClick={() =>
                          setCardSlideIndex((prev) => ({
                            ...prev,
                            [item.id]: (idx + 1) % photos.length,
                          }))
                        }
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {photos.length > 1 && (
                <div className="gallery-thumb-strip">
                  {photos.map((p, pIdx) => (
                    <button
                      key={`${item.id}-th-${pIdx}`}
                      type="button"
                      className={`gallery-thumb ${pIdx === idx ? 'active' : ''}`}
                      onClick={() => setCardSlideIndex((prev) => ({ ...prev, [item.id]: pIdx }))}
                      aria-label={`View ${p.caption}`}
                    >
                      <img src={p.url} alt={p.caption} />
                    </button>
                  ))}
                </div>
              )}

              <div className="media-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                  <div className="price-tag mono">{formatGBP(item.price)}</div>
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                    Posted {formatShortDate(item.postedAt)}
                  </span>
                </div>

                <div>
                  <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>{item.title}</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                    <MapPin size={14} /> {item.location} • Seller: {item.sellerName}
                  </div>
                </div>

                <div className="spec-row">
                  {Object.values(item.specs).map((val, i) => (
                    <span key={`${item.id}-spec-${i}`} className="spec-chip">
                      {val}
                    </span>
                  ))}
                </div>

                <p style={{ fontSize: '0.87rem', color: 'var(--ink-secondary)' }}>{item.description}</p>

                <div className="card-footer-actions">
                  <span style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
                    {item.inquiries} {item.inquiries === 1 ? 'inquiry' : 'inquiries'}
                  </span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {!item.featured && onStartCheckout && (
                      <button
                        id={`boost-listing-${item.id}`}
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          onStartCheckout({
                            paymentType: 'listing_boost',
                            referenceId: item.id,
                            title: `Featured Gallery Boost — ${item.title}`,
                            subtitle: '30-day Featured placement across Home365AI Cars & Homes Gallery',
                            amount: boostPrice,
                          })
                        }
                      >
                        <CreditCard size={13} /> Boost {formatGBP(boostPrice, true)}
                      </button>
                    )}
                    <button className="btn btn-secondary btn-sm" onClick={() => openGalleryModal(item, idx)}>
                      <Images size={14} /> Gallery
                    </button>
                    <button className="btn btn-whatsapp btn-sm" onClick={() => sendWhatsAppInquiry(item)}>
                      <MessageCircle size={14} /> WhatsApp
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="badge badge-brand">{selected.type === 'car' ? 'Car Gallery' : 'Property Gallery'}</span>
                <h2 className="section-heading" style={{ marginTop: 8 }}>{selected.title}</h2>
                <p className="section-meta">
                  {formatGBP(selected.price)} • {selected.location} • Seller: {selected.sellerName}
                </p>
              </div>
              <button className="btn btn-ghost" onClick={() => setSelected(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', background: 'var(--bg-muted)' }}>
              <img
                src={selectedPhotos[galleryIndex]?.url || selected.image}
                alt={selectedPhotos[galleryIndex]?.caption || selected.title}
                style={{ width: '100%', maxHeight: 320, objectFit: 'cover' }}
              />
              {selectedPhotos.length > 1 && (
                <div className="gallery-overlay-bottom">
                  <span className="gallery-caption-pill">
                    {galleryIndex + 1}/{selectedPhotos.length} • {selectedPhotos[galleryIndex]?.caption}
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="icon-pill-btn"
                      onClick={() => setGalleryIndex((i) => (i - 1 + selectedPhotos.length) % selectedPhotos.length)}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-pill-btn"
                      onClick={() => setGalleryIndex((i) => (i + 1) % selectedPhotos.length)}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {selectedPhotos.length > 1 && (
              <div className="gallery-thumb-strip" style={{ padding: 0, border: 'none' }}>
                {selectedPhotos.map((p, idx) => (
                  <button
                    key={`modal-th-${idx}`}
                    type="button"
                    className={`gallery-thumb ${idx === galleryIndex ? 'active' : ''}`}
                    onClick={() => setGalleryIndex(idx)}
                  >
                    <img src={p.url} alt={p.caption} />
                  </button>
                ))}
              </div>
            )}

            <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>{selected.description}</p>
            <div className="form-field">
              <label className="field-label" htmlFor="inquiry-msg">WhatsApp Inquiry to {selected.sellerName}</label>
              <textarea
                id="inquiry-msg"
                className="textarea"
                value={inquiryNote}
                onChange={(e) => setInquiryNote(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button className="btn btn-secondary" onClick={() => setSelected(null)}>Close</button>
              <button className="btn btn-whatsapp" onClick={() => sendWhatsAppInquiry(selected, inquiryNote)}>
                <MessageCircle size={16} /> Send via WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">List a Car or House</h2>
                <p className="section-meta">Publish directly to local buyers with photo gallery &amp; WhatsApp inquiries</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowCreate(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleCreateListing}>
              <div className="form-field">
                <label className="field-label" htmlFor="list-type">Category</label>
                <select
                  id="list-type"
                  className="select"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as 'car' | 'house')}
                >
                  <option value="car">Car for Sale</option>
                  <option value="house">House / Property for Sale</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="list-price">Asking Price (£)</label>
                <input
                  id="list-price"
                  className="input"
                  type="number"
                  min="500"
                  required
                  placeholder={newType === 'car' ? '18500' : '650000'}
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="list-title">Listing Title</label>
                <input
                  id="list-title"
                  className="input"
                  required
                  placeholder={newType === 'car' ? '2022 VW ID.4 Pro Performance' : '3-Bed Semi-Detached with South Garden'}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="list-location">Area &amp; Postcode</label>
                <input id="list-location" className="input" required value={newLocation} onChange={(e) => setNewLocation(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="list-wa">Seller WhatsApp</label>
                <input id="list-wa" className="input" required value={newWhatsapp} onChange={(e) => setNewWhatsapp(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="list-spec-a">{newType === 'car' ? 'Model Year' : 'Bedrooms'}</label>
                <input id="list-spec-a" className="input" placeholder={newType === 'car' ? '2024' : '3 Beds'} value={specA} onChange={(e) => setSpecA(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="list-spec-b">{newType === 'car' ? 'Mileage' : 'Floor Area'}</label>
                <input id="list-spec-b" className="input" placeholder={newType === 'car' ? '16,500 mi' : '1,450 sq ft'} value={specB} onChange={(e) => setSpecB(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="list-spec-c">{newType === 'car' ? 'Fuel Type' : 'Tenure'}</label>
                <input id="list-spec-c" className="input" placeholder={newType === 'car' ? 'Electric / Hybrid / Petrol' : 'Freehold / Share of Freehold'} value={specC} onChange={(e) => setSpecC(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="list-desc">Description</label>
                <textarea id="list-desc" className="textarea" required value={newDescription} onChange={(e) => setNewDescription(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Publishing...' : 'Publish Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
