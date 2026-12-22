import { useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Globe,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest, formatShortDate } from '../lib/api';
import type { ContentGuide, GeoArea, SeoSitemapSummary } from '../types/portal';

interface ContentHubSectionProps {
  guides: ContentGuide[];
  geoAreas?: GeoArea[];
  seoSummary?: SeoSitemapSummary;
  initialSlug?: string | null;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function ContentHubSection({
  guides,
  geoAreas = [],
  seoSummary,
  initialSlug,
  onRefresh,
  onToast,
}: ContentHubSectionProps) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [selectedSlug, setSelectedSlug] = useState<string>(initialSlug || guides[0]?.slug || '');
  const [showPublish, setShowPublish] = useState(false);

  // Publish guide form
  const [title, setTitle] = useState('');
  const [newCat, setNewCat] = useState('Home Bills & Energy');
  const [audience, setAudience] = useState('Home Members (Homeowners & Tenants)');
  const [region, setRegion] = useState('United Kingdom');
  const [quickAnswer, setQuickAnswer] = useState('');
  const [body, setBody] = useState('');
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');

  useEffect(() => {
    if (initialSlug && guides.some((g) => g.slug === initialSlug)) {
      setSelectedSlug(initialSlug);
    }
  }, [initialSlug, guides]);

  const categories = ['All', ...Array.from(new Set(guides.map((g) => g.category)))];
  const filtered = guides.filter((g) => {
    if (category !== 'All' && g.category !== category) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        g.title.toLowerCase().includes(q) ||
        g.quickAnswer.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeGuide = guides.find((g) => g.slug === selectedSlug) || filtered[0] || guides[0];

  function openGuide(slug: string) {
    setSelectedSlug(slug);
    if (window.history?.replaceState) {
      window.history.replaceState(null, '', `/guides/${slug}`);
    }
  }

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    const created = await apiRequest<ContentGuide>('/api/guides', {
      method: 'POST',
      body: JSON.stringify({
        title,
        category: newCat,
        audience,
        region,
        quickAnswer,
        metaDescription: quickAnswer,
        body,
        faqQuestion: faqQ,
        faqAnswer: faqA,
      }),
    });
    setShowPublish(false);
    setTitle('');
    setQuickAnswer('');
    setBody('');
    setFaqQ('');
    setFaqA('');
    await onRefresh();
    openGuide(created.slug);
    onToast(`Published indexable SEO/GEO guide at /guides/${created.slug} — automatically added to sitemap.xml!`);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Guides &amp; Content Hub (SEO &amp; GEO Indexable)</h1>
          <p className="page-subtitle">
            Every guide, local area, listing, local trader, deal, event, travel idea, and Q&amp;A thread gets a dedicated canonical URL with JSON-LD schema and is added automatically to <span className="mono">/sitemap.xml</span>.
          </p>
        </div>
        <div className="header-actions">
          <a className="btn btn-secondary btn-sm" href="/sitemap.xml" target="_blank" rel="noopener noreferrer">
            <Globe size={14} /> sitemap.xml ({seoSummary?.totalUrls || guides.length + 1} URLs)
          </a>
          <a className="btn btn-secondary btn-sm" href="/robots.txt" target="_blank" rel="noopener noreferrer">
            robots.txt
          </a>
          <button id="publish-guide-btn" className="btn btn-primary" onClick={() => setShowPublish(true)}>
            <Plus size={16} /> Publish Guide
          </button>
        </div>
      </div>

      {geoAreas.length > 0 && (
        <section className="surface surface-pad" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--ink-primary)' }}>
            Dedicated GEO Location Pages (Auto-Indexed in XML Sitemap):
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {geoAreas.map((area) => (
              <a
                key={area.id}
                href={`/areas/${area.slug}`}
                className="btn btn-secondary btn-sm mono"
                style={{ fontSize: '0.76rem' }}
              >
                /areas/{area.slug} <ExternalLink size={11} />
              </a>
            ))}
          </div>
        </section>
      )}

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
            placeholder="Search energy, rent, ULEZ, warranties..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="two-col">
        {/* Article Reader */}
        {activeGuide && (
          <article className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className="badge badge-brand">{activeGuide.category}</span>
                <span className="badge badge-neutral">{activeGuide.audience}</span>
                <span className="badge badge-neutral">{activeGuide.region}</span>
              </div>
              <a
                href={`/guides/${activeGuide.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm mono"
                style={{ fontSize: '0.76rem' }}
              >
                /guides/{activeGuide.slug} <ExternalLink size={12} />
              </a>
            </div>

            <div>
              <h2 className="page-title" style={{ fontSize: '1.65rem' }}>{activeGuide.title}</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-tertiary)', marginTop: 6 }}>
                By {activeGuide.author} • Updated {formatShortDate(activeGuide.updatedAt)} • {activeGuide.readTime}
              </p>
            </div>

            {/* GEO Quick Answer Box */}
            <div
              style={{
                background: 'var(--brand-soft)',
                border: '1px solid rgba(14, 90, 76, 0.2)',
                borderRadius: 14,
                padding: '16px 18px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.82rem', color: 'var(--brand-ink)', marginBottom: 6 }}>
                <Sparkles size={15} /> KEY TAKEAWAY / DIRECT ANSWER (GEO SUMMARY)
              </div>
              <p style={{ fontSize: '0.92rem', color: 'var(--ink-primary)' }}>{activeGuide.quickAnswer}</p>
            </div>

            {activeGuide.keyFacts.length > 0 && (
              <div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: 8 }}>Verified UK Facts</h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {activeGuide.keyFacts.map((fact, idx) => (
                    <div key={`${activeGuide.id}-kf-${idx}`} style={{ display: 'flex', gap: 8, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                      <CheckCircle2 size={16} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{fact}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeGuide.sections.map((sec, idx) => (
              <section key={`${activeGuide.id}-sec-${idx}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <h3 className="section-heading" style={{ fontSize: '1.1rem' }}>{sec.heading}</h3>
                <p style={{ fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.65 }}>{sec.body}</p>
              </section>
            ))}

            {activeGuide.faqs.length > 0 && (
              <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 16 }}>
                <h3 className="section-heading" style={{ fontSize: '1.05rem', marginBottom: 10 }}>
                  Frequently Asked Questions (FAQPage Schema)
                </h3>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {activeGuide.faqs.map((faq, idx) => (
                    <div key={`${activeGuide.id}-faq-${idx}`} style={{ background: 'var(--bg-subtle)', padding: '12px 14px', borderRadius: 11 }}>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{faq.question}</div>
                      <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{faq.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="scheme-callout">
              <Globe size={15} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>SEO &amp; GEO Ready:</strong> Direct indexable route <span className="mono">/guides/{activeGuide.slug}</span> serves canonical meta tags, OpenGraph tags, <span className="mono">Article</span>, <span className="mono">BreadcrumbList</span>, and <span className="mono">FAQPage</span> JSON-LD schema automatically.
              </span>
            </div>
          </article>
        )}

        {/* Categorised Guide Directory */}
        <aside className="surface surface-pad">
          <div className="surface-header">
            <div>
              <h2 className="section-heading">All Guides ({filtered.length})</h2>
              <p className="section-meta">Browse by UK household category</p>
            </div>
            <BookOpen size={17} color="var(--brand)" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map((g) => {
              const isSelected = activeGuide?.slug === g.slug;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => openGuide(g.slug)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '13px 14px',
                    borderRadius: 12,
                    border: `1px solid ${isSelected ? 'var(--brand)' : 'var(--border-hairline)'}`,
                    background: isSelected ? 'var(--brand-soft)' : 'var(--bg-surface)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'center' }}>
                    <span className="badge badge-neutral">{g.category}</span>
                    <span style={{ fontSize: '0.75rem', color: 'var(--ink-tertiary)' }}>{g.readTime}</span>
                  </div>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem', lineHeight: 1.35 }}>{g.title}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>{g.audience} • {formatShortDate(g.updatedAt)}</div>
                </button>
              );
            })}
          </div>
        </aside>
      </div>

      {showPublish && (
        <div className="modal-backdrop" onClick={() => setShowPublish(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Publish SEO &amp; GEO Guide</h2>
                <p className="section-meta">Automatically generates an indexable URL, sitemap entry, and JSON-LD schema</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowPublish(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handlePublish}>
              <div className="form-field full">
                <label className="field-label" htmlFor="g-title">Article Headline</label>
                <input id="g-title" className="input" required placeholder="e.g. Complete Guide to UK Council Tax Reductions in 2027" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="g-cat">Category</label>
                <select id="g-cat" className="select" value={newCat} onChange={(e) => setNewCat(e.target.value)}>
                  <option>Home Bills &amp; Energy</option>
                  <option>Homeowners &amp; Mortgages</option>
                  <option>Tenants &amp; Renting</option>
                  <option>Motoring &amp; EV</option>
                  <option>Home Maintenance &amp; Warranties</option>
                  <option>Family, Kids &amp; Education</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="g-aud">Audience</label>
                <input id="g-aud" className="input" value={audience} onChange={(e) => setAudience(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="g-region">GEO Region / Location</label>
                <input id="g-region" className="input" value={region} onChange={(e) => setRegion(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="g-quick">GEO Quick Answer (2-sentence direct answer)</label>
                <textarea id="g-quick" className="textarea" required value={quickAnswer} onChange={(e) => setQuickAnswer(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="g-body">Full Article Body</label>
                <textarea id="g-body" className="textarea" rows={4} required value={body} onChange={(e) => setBody(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="g-faqq">FAQ Question (Optional)</label>
                <input id="g-faqq" className="input" value={faqQ} onChange={(e) => setFaqQ(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="g-faqa">FAQ Answer (Optional)</label>
                <input id="g-faqa" className="input" value={faqA} onChange={(e) => setFaqA(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowPublish(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Publish &amp; Index</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
