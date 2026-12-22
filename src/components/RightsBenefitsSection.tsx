import { useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Landmark,
  MessageCircle,
  Plus,
  Scale,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest, formatGBP, formatShortDate } from '../lib/api';
import type {
  ConsumerRight,
  GovtBenefit,
  HouseholdProfile,
  LatestUpdate,
} from '../types/portal';

interface RightsBenefitsSectionProps {
  profile: HouseholdProfile;
  benefits: GovtBenefit[];
  updates: LatestUpdate[];
  rights: ConsumerRight[];
  initialSubTab?: 'benefits' | 'updates' | 'rights';
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function RightsBenefitsSection({
  profile,
  benefits,
  updates,
  rights,
  initialSubTab = 'benefits',
  onRefresh,
  onToast,
}: RightsBenefitsSectionProps) {
  const [subTab, setSubTab] = useState<'benefits' | 'updates' | 'rights'>(initialSubTab);

  // Benefits Eligibility Filters
  const [audienceFilter, setAudienceFilter] = useState<'all' | 'homeowner' | 'tenant' | 'family'>('all');
  const [benefitSearch, setBenefitSearch] = useState('');

  // Latest Updates State
  const [updateCat, setUpdateCat] = useState('All');
  const [showAddUpdate, setShowAddUpdate] = useState(false);
  const [updTitle, setUpdTitle] = useState('');
  const [updCategory, setUpdCategory] = useState('Energy & Bills');
  const [updUrgency, setUpdUrgency] = useState<'action_needed' | 'new_rule' | 'money_saver'>('new_rule');
  const [updSource, setUpdSource] = useState('GOV.UK / Local Council');
  const [updSummary, setUpdSummary] = useState('');
  const [updWhatToDo, setUpdWhatToDo] = useState('');

  // Consumer Rights Claim Drafter State
  const [selectedRightId, setSelectedRightId] = useState<string>(rights[0]?.id || 'cr-cra2015');
  const [companyName, setCompanyName] = useState('');
  const [claimAmount, setClaimAmount] = useState('');
  const [claimRef, setClaimRef] = useState('');
  const [issueDetails, setIssueDetails] = useState('');
  const [drafting, setDrafting] = useState(false);
  const [generatedClaim, setGeneratedClaim] = useState<{
    rightTitle: string;
    lawReference: string;
    escalationBody: string;
    letter: string;
    waLink: string;
  } | null>(null);
  const [copiedLetter, setCopiedLetter] = useState(false);

  const filteredBenefits = useMemo(() => {
    return benefits.filter((b) => {
      if (audienceFilter !== 'all' && b.audience !== 'all' && b.audience !== audienceFilter) {
        return false;
      }
      if (benefitSearch.trim()) {
        const q = benefitSearch.toLowerCase();
        return (
          b.title.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          b.eligibilitySummary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [benefits, audienceFilter, benefitSearch]);

  const totalEligibleValue = benefits
    .filter((b) => b.claimStatus === 'eligible')
    .reduce((sum, b) => sum + b.estimatedYearlyValue, 0);
  const totalClaimedValue = benefits
    .filter((b) => b.claimStatus === 'claimed')
    .reduce((sum, b) => sum + b.estimatedYearlyValue, 0);
  const unreadUpdates = updates.filter((u) => !u.read).length;

  const updateCategories = ['All', ...Array.from(new Set(updates.map((u) => u.category)))];
  const filteredUpdates = updates.filter((u) => updateCat === 'All' || u.category === updateCat);

  async function setBenefitStatus(id: string, claimStatus: GovtBenefit['claimStatus']) {
    await apiRequest(`/api/govt-benefits/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ claimStatus }),
    });
    await onRefresh();
    onToast(
      claimStatus === 'claimed'
        ? 'Marked UK Government benefit as Claimed!'
        : claimStatus === 'eligible'
        ? 'Marked scheme as Eligible to claim.'
        : 'Updated benefit status.'
    );
  }

  async function toggleUpdateRead(upd: LatestUpdate) {
    await apiRequest(`/api/latest-updates/${upd.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ read: !upd.read }),
    });
    await onRefresh();
  }

  async function handleAddUpdate(e: FormEvent) {
    e.preventDefault();
    const res = await apiRequest<{ dedicatedPath: string }>('/api/latest-updates', {
      method: 'POST',
      body: JSON.stringify({
        title: updTitle,
        category: updCategory,
        urgency: updUrgency,
        source: updSource,
        summary: updSummary,
        whatToDo: updWhatToDo,
      }),
    });
    setShowAddUpdate(false);
    setUpdTitle('');
    setUpdSummary('');
    setUpdWhatToDo('');
    await onRefresh();
    onToast(`Published UK update at ${res.dedicatedPath} — automatically added to sitemap.xml!`);
  }

  async function handleDraftClaim(e: FormEvent) {
    e.preventDefault();
    setDrafting(true);
    try {
      const res = await apiRequest<{
        rightTitle: string;
        lawReference: string;
        escalationBody: string;
        letter: string;
        waLink: string;
      }>('/api/consumer-rights/draft-claim', {
        method: 'POST',
        body: JSON.stringify({
          rightId: selectedRightId,
          companyName,
          amount: Number(claimAmount) || 0,
          reference: claimRef,
          issueDetails,
        }),
      });
      setGeneratedClaim(res);
      onToast(`Generated statutory UK notice under ${res.lawReference}.`);
    } finally {
      setDrafting(false);
    }
  }

  function copyClaimLetter() {
    if (!generatedClaim) return;
    if (navigator.clipboard) navigator.clipboard.writeText(generatedClaim.letter).catch(() => {});
    setCopiedLetter(true);
    window.setTimeout(() => setCopiedLetter(false), 2000);
    onToast('Copied UK Consumer Rights statutory letter to clipboard!');
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">UK Govt. Benefits, Latest Updates &amp; Consumer Rights</h1>
          <p className="page-subtitle">
            Check unclaimed UK government grants &amp; benefits for {profile.postcode}, stay ahead of Ofgem/Ofcom/GOV.UK rule changes, and generate statutory UK consumer complaint letters in seconds.
          </p>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Eligible UK Benefits</span>
            <Landmark size={16} color="var(--brand)" />
          </div>
          <div className="kpi-value mono" style={{ color: 'var(--brand)' }}>
            {formatGBP(totalEligibleValue)}/yr
          </div>
          <div className="kpi-sub">
            {formatGBP(totalClaimedValue)}/yr already claimed
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Latest UK Updates</span>
            <Bell size={16} color="var(--accent-warm)" />
          </div>
          <div className="kpi-value mono">{unreadUpdates} unread</div>
          <div className="kpi-sub">{updates.length} verified regulatory &amp; bill updates</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Statutory UK Protections</span>
            <Scale size={16} color="var(--brand)" />
          </div>
          <div className="kpi-value mono">{rights.length} acts</div>
          <div className="kpi-sub">CRA 2015, Section 75, Ofgem, Ofcom &amp; UK261</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Citizens Advice Line</span>
            <Sparkles size={16} color="var(--brand)" />
          </div>
          <div className="kpi-value mono" style={{ fontSize: '1.25rem' }}>
            <a href="tel:08082231133" style={{ color: 'var(--brand)' }}>0808 223 1133</a>
          </div>
          <div className="kpi-sub">Free UK consumer helpline (Mon–Fri)</div>
        </div>
      </section>

      <div className="segmented" role="tablist" aria-label="Benefits, Updates and Consumer Rights tabs">
        <button
          id="rights-tab-benefits"
          role="tab"
          aria-selected={subTab === 'benefits'}
          className={`seg-btn ${subTab === 'benefits' ? 'active' : ''}`}
          onClick={() => setSubTab('benefits')}
        >
          <Landmark size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Govt. Benefits ({benefits.length})
        </button>
        <button
          id="rights-tab-updates"
          role="tab"
          aria-selected={subTab === 'updates'}
          className={`seg-btn ${subTab === 'updates' ? 'active' : ''}`}
          onClick={() => setSubTab('updates')}
        >
          <Bell size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Latest Updates ({unreadUpdates > 0 ? `${unreadUpdates} new` : updates.length})
        </button>
        <button
          id="rights-tab-consumer"
          role="tab"
          aria-selected={subTab === 'rights'}
          className={`seg-btn ${subTab === 'rights' ? 'active' : ''}`}
          onClick={() => setSubTab('rights')}
        >
          <Scale size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Consumer Rights &amp; Claim Drafter
        </button>
      </div>

      {/* TAB 1: UK GOVT. BENEFITS */}
      {subTab === 'benefits' && (
        <>
          <div className="filter-bar">
            <div className="segmented">
              {(
                [
                  ['all', 'All Schemes'],
                  ['family', 'Families & Kids'],
                  ['homeowner', 'Homeowners'],
                  ['tenant', 'Tenants / Renters'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`seg-btn ${audienceFilter === key ? 'active' : ''}`}
                  onClick={() => setAudienceFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="search-input-wrap">
              <Search size={16} />
              <input
                className="input"
                placeholder="Search childcare, heat pump, council tax..."
                value={benefitSearch}
                onChange={(e) => setBenefitSearch(e.target.value)}
              />
            </div>
          </div>

          <section className="cards-grid-2">
            {filteredBenefits.map((ben) => (
              <article
                key={ben.id}
                className="surface surface-pad"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  borderColor: ben.claimStatus === 'claimed' ? 'var(--brand)' : undefined,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className="badge badge-brand">{ben.category}</span>
                    <span className="badge badge-neutral">{ben.department}</span>
                  </div>
                  <span className="mono" style={{ fontWeight: 700, fontSize: '1.08rem', color: 'var(--brand-ink)' }}>
                    Up to {formatGBP(ben.estimatedYearlyValue)}/yr
                  </span>
                </div>

                <div>
                  <h2 className="section-heading">{ben.title}</h2>
                  <p style={{ fontSize: '0.82rem', color: 'var(--accent-warm)', fontWeight: 600, marginTop: 4 }}>
                    {ben.incomeCapNote}
                  </p>
                  <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 6 }}>
                    {ben.eligibilitySummary}
                  </p>
                </div>

                <div className="scheme-callout" style={{ fontSize: '0.82rem' }}>
                  <strong>How to claim:</strong> {ben.howToClaim}
                </div>

                <div className="card-footer-actions">
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      id={`benefit-claim-${ben.id}`}
                      type="button"
                      className={`btn btn-sm ${ben.claimStatus === 'claimed' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setBenefitStatus(ben.id, ben.claimStatus === 'claimed' ? 'eligible' : 'claimed')}
                    >
                      <CheckCircle2 size={13} />
                      {ben.claimStatus === 'claimed' ? 'Claimed ✓' : 'Mark Claimed'}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${ben.claimStatus === 'not_applicable' ? 'btn-secondary' : 'btn-ghost'}`}
                      onClick={() =>
                        setBenefitStatus(ben.id, ben.claimStatus === 'not_applicable' ? 'eligible' : 'not_applicable')
                      }
                    >
                      {ben.claimStatus === 'not_applicable' ? 'Re-enable' : 'N/A'}
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <a
                      href={`/benefits/${ben.slug}`}
                      className="btn btn-ghost btn-sm mono"
                      style={{ fontSize: '0.74rem' }}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      SEO Page
                    </a>
                    <a
                      href={ben.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm"
                    >
                      GOV.UK <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </section>
        </>
      )}

      {/* TAB 2: LATEST UK UPDATES */}
      {subTab === 'updates' && (
        <>
          <div className="filter-bar">
            <div className="segmented">
              {updateCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`seg-btn ${updateCat === cat ? 'active' : ''}`}
                  onClick={() => setUpdateCat(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <button id="post-uk-update-btn" className="btn btn-primary btn-sm" onClick={() => setShowAddUpdate((v) => !v)}>
              {showAddUpdate ? <X size={14} /> : <Plus size={14} />}
              {showAddUpdate ? 'Close' : 'Post UK Update'}
            </button>
          </div>

          {showAddUpdate && (
            <form className="surface surface-pad form-grid" onSubmit={handleAddUpdate}>
              <div className="form-field full">
                <label className="field-label" htmlFor="upd-title">Update Headline</label>
                <input
                  id="upd-title"
                  className="input"
                  required
                  placeholder="e.g. Surrey Borough Council Green Bin & Energy Rebate Update"
                  value={updTitle}
                  onChange={(e) => setUpdTitle(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="upd-cat">Category</label>
                <select id="upd-cat" className="select" value={updCategory} onChange={(e) => setUpdCategory(e.target.value)}>
                  <option value="Energy & Bills">Energy &amp; Bills</option>
                  <option value="Housing & Rent">Housing &amp; Rent</option>
                  <option value="Tax & Benefits">Tax &amp; Benefits</option>
                  <option value="Consumer Law">Consumer Law</option>
                  <option value="Motoring & Fines">Motoring &amp; Fines</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="upd-urg">Priority Badge</label>
                <select
                  id="upd-urg"
                  className="select"
                  value={updUrgency}
                  onChange={(e) => setUpdUrgency(e.target.value as 'action_needed' | 'new_rule' | 'money_saver')}
                >
                  <option value="action_needed">Action Needed</option>
                  <option value="new_rule">New Rule</option>
                  <option value="money_saver">Money Saver</option>
                </select>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="upd-src">Source</label>
                <input id="upd-src" className="input" value={updSource} onChange={(e) => setUpdSource(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="upd-sum">Plain-English Summary</label>
                <textarea id="upd-sum" className="textarea" rows={2} required value={updSummary} onChange={(e) => setUpdSummary(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="upd-todo">What Households Should Do Now</label>
                <input id="upd-todo" className="input" required value={updWhatToDo} onChange={(e) => setUpdWhatToDo(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary">Publish &amp; Add to Sitemap</button>
              </div>
            </form>
          )}

          <section className="cards-grid-2">
            {filteredUpdates.map((upd) => (
              <article
                key={upd.id}
                className="surface surface-pad"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  opacity: upd.read ? 0.8 : 1,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span
                      className={`badge ${
                        upd.urgency === 'action_needed'
                          ? 'badge-danger'
                          : upd.urgency === 'money_saver'
                          ? 'badge-brand'
                          : 'badge-warning'
                      }`}
                    >
                      {upd.urgency === 'action_needed'
                        ? 'Action Needed'
                        : upd.urgency === 'money_saver'
                        ? 'Money Saver'
                        : 'New UK Rule'}
                    </span>
                    <span className="badge badge-neutral">{upd.category}</span>
                  </div>
                  <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)' }}>
                    {formatShortDate(upd.effectiveDate)}
                  </span>
                </div>

                <div>
                  <h2 className="section-heading">{upd.title}</h2>
                  <p style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)', marginTop: 2 }}>
                    Source: {upd.source}
                  </p>
                  <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)', marginTop: 8 }}>
                    {upd.summary}
                  </p>
                </div>

                <div className="scheme-callout" style={{ fontSize: '0.82rem' }}>
                  <strong>What to do:</strong> {upd.whatToDo}
                </div>

                <div className="card-footer-actions">
                  <button
                    type="button"
                    className={`btn btn-sm ${upd.read ? 'btn-ghost' : 'btn-secondary'}`}
                    onClick={() => toggleUpdateRead(upd)}
                  >
                    <Check size={13} /> {upd.read ? 'Read ✓' : 'Mark as Read'}
                  </button>
                  <a
                    href={`/updates/${upd.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-ghost btn-sm mono"
                    style={{ fontSize: '0.74rem' }}
                  >
                    /updates/{upd.slug.slice(0, 22)}... <ExternalLink size={11} />
                  </a>
                </div>
              </article>
            ))}
          </section>
        </>
      )}

      {/* TAB 3: UK CONSUMER RIGHTS & STATUTORY LETTER DRAFTER */}
      {subTab === 'rights' && (
        <div className="two-col">
          <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {rights.map((right) => {
              const isSelected = right.id === selectedRightId;
              return (
                <article
                  key={right.id}
                  className="surface surface-pad"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    borderColor: isSelected ? 'var(--brand)' : undefined,
                    borderWidth: isSelected ? 1.5 : 1,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-brand">{right.category}</span>
                    <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--accent-warm)', fontWeight: 600 }}>
                      {right.deadlineWindow}
                    </span>
                  </div>
                  <div>
                    <h2 className="section-heading">{right.title}</h2>
                    <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--brand-ink)', marginTop: 3 }}>
                      {right.lawReference}
                    </div>
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{right.summary}</p>
                  <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.84rem', color: 'var(--ink-primary)' }}>
                    {right.keyRights.map((kr) => (
                      <li key={kr}>{kr}</li>
                    ))}
                  </ul>
                  <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                    <strong>Escalation path:</strong> {right.escalationBody}
                  </div>
                  <div className="card-footer-actions">
                    <button
                      id={`select-right-${right.id}`}
                      type="button"
                      className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setSelectedRightId(right.id)}
                    >
                      <FileText size={13} /> {isSelected ? 'Selected in Claim Drafter' : 'Draft Statutory Claim'}
                    </button>
                    <a
                      href={`/rights/${right.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-ghost btn-sm mono"
                      style={{ fontSize: '0.74rem' }}
                    >
                      Dedicated URL <ExternalLink size={11} />
                    </a>
                  </div>
                </article>
              );
            })}
          </section>

          <aside className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'sticky', top: 82 }}>
            <div>
              <h2 className="section-heading">UK Statutory Complaint &amp; Claim Drafter</h2>
              <p className="section-meta">
                Generate a formal refund, repair, or Section 75 notice citing the exact UK law
              </p>
            </div>

            <form className="form-grid" onSubmit={handleDraftClaim}>
              <div className="form-field full">
                <label className="field-label" htmlFor="cr-select">UK Consumer Right / Law</label>
                <select
                  id="cr-select"
                  className="select"
                  value={selectedRightId}
                  onChange={(e) => setSelectedRightId(e.target.value)}
                >
                  {rights.map((r) => (
                    <option key={r.id} value={r.id}>{r.title}</option>
                  ))}
                </select>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="cr-company">Retailer / Energy / Trader Name</label>
                <input
                  id="cr-company"
                  className="input"
                  required
                  placeholder="e.g. Currys, British Gas, Virgin Media"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="cr-amount">Disputed Amount (£)</label>
                <input
                  id="cr-amount"
                  className="input mono"
                  type="number"
                  step="0.01"
                  placeholder="249.00"
                  value={claimAmount}
                  onChange={(e) => setClaimAmount(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="cr-ref">Order / Account Ref</label>
                <input
                  id="cr-ref"
                  className="input mono"
                  placeholder="ORD-88412"
                  value={claimRef}
                  onChange={(e) => setClaimRef(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="cr-issue">What Went Wrong?</label>
                <textarea
                  id="cr-issue"
                  className="textarea"
                  rows={3}
                  required
                  placeholder="e.g. Washing machine stopped draining 14 days after delivery and retailer refused a refund."
                  value={issueDetails}
                  onChange={(e) => setIssueDetails(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <button id="cr-generate-btn" type="submit" className="btn btn-primary" disabled={drafting}>
                  <Scale size={15} /> {drafting ? 'Drafting Notice...' : 'Generate Formal UK Notice'}
                </button>
              </div>
            </form>

            {generatedClaim && (
              <div
                id="cr-generated-output"
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--brand)',
                  borderRadius: 12,
                  padding: 14,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="badge badge-brand">{generatedClaim.lawReference}</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={copyClaimLetter}>
                      {copiedLetter ? <Check size={13} /> : <Copy size={13} />} {copiedLetter ? 'Copied' : 'Copy'}
                    </button>
                    <a
                      href={generatedClaim.waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-whatsapp btn-sm"
                    >
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  </div>
                </div>
                <pre
                  style={{
                    margin: 0,
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '0.8rem',
                    lineHeight: 1.5,
                    color: 'var(--ink-primary)',
                    maxHeight: 260,
                    overflowY: 'auto',
                  }}
                >
                  {generatedClaim.letter}
                </pre>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
