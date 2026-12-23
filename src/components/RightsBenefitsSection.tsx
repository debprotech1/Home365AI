import { useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  Briefcase,
  Calculator,
  Check,
  CheckCircle2,
  Circle,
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
import { apiRequest, buildWhatsAppLink, formatGBP, formatShortDate } from '../lib/api';
import type {
  ConsumerRight,
  GovtBenefit,
  HouseholdProfile,
  JobLossChecklistItem,
  LatestUpdate,
} from '../types/portal';

interface RightsBenefitsSectionProps {
  profile: HouseholdProfile;
  benefits: GovtBenefit[];
  jobLossChecklist: JobLossChecklistItem[];
  updates: LatestUpdate[];
  rights: ConsumerRight[];
  initialSubTab?: 'benefits' | 'job_loss' | 'updates' | 'rights';
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const UK_STATUTORY_WEEKLY_CAP = 719;

function computeUkRedundancyPay(age: number, yearsWorked: number, weeklyPay: number) {
  const cappedYears = Math.max(0, Math.min(20, Math.floor(yearsWorked)));
  if (cappedYears < 2) return 0;
  const cappedWeekly = Math.max(0, Math.min(UK_STATUTORY_WEEKLY_CAP, weeklyPay));
  let totalWeeks = 0;
  for (let i = 0; i < cappedYears; i += 1) {
    const ageInYear = age - i;
    if (ageInYear >= 41) totalWeeks += 1.5;
    else if (ageInYear >= 22) totalWeeks += 1.0;
    else totalWeeks += 0.5;
  }
  return Math.round(totalWeeks * cappedWeekly);
}

export function RightsBenefitsSection({
  profile,
  benefits,
  jobLossChecklist,
  updates,
  rights,
  initialSubTab = 'benefits',
  onRefresh,
  onToast,
}: RightsBenefitsSectionProps) {
  const [subTab, setSubTab] = useState<'benefits' | 'job_loss' | 'updates' | 'rights'>(initialSubTab);

  // Benefits Eligibility Filters
  const [audienceFilter, setAudienceFilter] = useState<'all' | 'job_loss' | 'homeowner' | 'tenant' | 'family'>('all');
  const [benefitSearch, setBenefitSearch] = useState('');

  // Job Loss Redundancy & JSA Estimator
  const [estAge, setEstAge] = useState(36);
  const [estYears, setEstYears] = useState(5);
  const [estWeeklyPay, setEstWeeklyPay] = useState(680);
  const [estSavingsUnder16k, setEstSavingsUnder16k] = useState<'yes' | 'no'>('yes');
  const [estHousing, setEstHousing] = useState<'rent' | 'mortgage'>(
    profile.residencyType === 'tenant' ? 'rent' : 'mortgage'
  );
  const [copiedHardship, setCopiedHardship] = useState(false);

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

  const jobLossBenefits = useMemo(
    () => benefits.filter((b) => b.audience === 'job_loss'),
    [benefits]
  );

  const filteredBenefits = useMemo(() => {
    return benefits.filter((b) => {
      if (audienceFilter === 'job_loss') {
        if (b.audience !== 'job_loss') return false;
      } else if (audienceFilter !== 'all' && b.audience !== 'all' && b.audience !== audienceFilter) {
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

  const estimatedRedundancy = computeUkRedundancyPay(estAge, estYears, estWeeklyPay);
  const jsaWeekly = estAge >= 25 ? 92.05 : 72.9;
  const jsaSixMonths = Math.round(jsaWeekly * 26);
  const completedChecklistCount = jobLossChecklist.filter((i) => i.completed).length;
  const checklistPct = jobLossChecklist.length
    ? Math.round((completedChecklistCount / jobLossChecklist.length) * 100)
    : 0;

  const hardshipNoticeText = `Hello, my name is ${profile.memberName} (${profile.postcode}). I have recently experienced a loss of employment and am temporarily out of work. I am proactively reaching out to request temporary breathing space, a Social Tariff (£12–£20/mo broadband/water), or an affordable payment arrangement while my DWP New Style JSA / Universal Credit support is processed. Please confirm what support options are available without affecting my credit record. Thank you.`;
  const hardshipWaLink = buildWhatsAppLink('', hardshipNoticeText);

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

  async function toggleJobChecklist(item: JobLossChecklistItem) {
    await apiRequest(`/api/job-loss-checklist/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !item.completed }),
    });
    await onRefresh();
    onToast(item.completed ? `Re-opened "${item.step}" step.` : `Completed ${item.step} Job Loss step!`);
  }

  function copyHardshipText() {
    if (navigator.clipboard) navigator.clipboard.writeText(hardshipNoticeText).catch(() => {});
    setCopiedHardship(true);
    window.setTimeout(() => setCopiedHardship(false), 2000);
    onToast('Copied Bill Breathing Space / Social Tariff request message!');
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

  function renderBenefitCard(ben: GovtBenefit) {
    return (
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
            <span className={`badge ${ben.audience === 'job_loss' ? 'badge-warm' : 'badge-brand'}`}>
              {ben.category}
            </span>
            <span className="badge badge-neutral">{ben.department}</span>
          </div>
          <span className="mono" style={{ fontWeight: 700, fontSize: '1.06rem', color: 'var(--brand-ink)' }}>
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
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">UK Govt. Benefits, Job Loss Support &amp; Consumer Rights</h1>
          <p className="page-subtitle">
            Check unclaimed UK grants, get immediate Job Loss &amp; Out-of-Work support (Universal Credit, New Style JSA, Statutory Redundancy &amp; Social Tariffs), follow latest UK updates, and draft statutory consumer letters.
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
            {formatGBP(totalClaimedValue)}/yr claimed across {benefits.length} schemes
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Job Loss &amp; Out-of-Work</span>
            <Briefcase size={16} color="var(--accent-warm)" />
          </div>
          <div className="kpi-value mono">{jobLossBenefits.length} schemes</div>
          <div className="kpi-sub">JSA (non-means-tested), UC, Redundancy &amp; ESA</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Latest UK Updates</span>
            <Bell size={16} color="var(--brand)" />
          </div>
          <div className="kpi-value mono">{unreadUpdates} unread</div>
          <div className="kpi-sub">{updates.length} verified regulatory &amp; bill updates</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>Citizens Advice Line</span>
            <Sparkles size={16} color="var(--brand)" />
          </div>
          <div className="kpi-value mono" style={{ fontSize: '1.25rem' }}>
            <a href="tel:08082231133" style={{ color: 'var(--brand)' }}>0808 223 1133</a>
          </div>
          <div className="kpi-sub">Free UK consumer &amp; redundancy guidance</div>
        </div>
      </section>

      <div className="segmented" role="tablist" aria-label="Benefits, Job Loss, Updates and Consumer Rights tabs">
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
          id="rights-tab-jobloss"
          role="tab"
          aria-selected={subTab === 'job_loss'}
          className={`seg-btn ${subTab === 'job_loss' ? 'active' : ''}`}
          onClick={() => setSubTab('job_loss')}
        >
          <Briefcase size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
          Job Loss &amp; Not Working ({jobLossBenefits.length})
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
          Consumer Rights &amp; Claims
        </button>
      </div>

      {/* TAB 1: ALL UK GOVT. BENEFITS */}
      {subTab === 'benefits' && (
        <>
          <div className="filter-bar">
            <div className="segmented">
              {(
                [
                  ['all', 'All Schemes'],
                  ['job_loss', 'Job Loss / Not Working'],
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
                placeholder="Search Universal Credit, JSA, redundancy, childcare..."
                value={benefitSearch}
                onChange={(e) => setBenefitSearch(e.target.value)}
              />
            </div>
          </div>

          <section className="cards-grid-2">
            {filteredBenefits.map((ben) => renderBenefitCard(ben))}
          </section>
        </>
      )}

      {/* TAB 2: DEDICATED JOB LOSS & NOT WORKING SUPPORT HUB */}
      {subTab === 'job_loss' && (
        <>
          <div className="two-col">
            {/* UK Statutory Redundancy & Out-of-Work Benefit Estimator */}
            <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="surface-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="section-heading">UK Redundancy &amp; Out-of-Work Estimator</h2>
                  <p className="section-meta">
                    Calculate tax-free Statutory Redundancy Pay + New Style JSA &amp; priority benefits when you lose a job or stop working
                  </p>
                </div>
                <Calculator size={18} color="var(--brand)" />
              </div>

              <div className="form-grid">
                <div className="form-field">
                  <label className="field-label" htmlFor="jl-age">Your Age</label>
                  <input
                    id="jl-age"
                    className="input mono"
                    type="number"
                    min={18}
                    max={75}
                    value={estAge}
                    onChange={(e) => setEstAge(Number(e.target.value) || 18)}
                  />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="jl-years">Full Years Employed</label>
                  <input
                    id="jl-years"
                    className="input mono"
                    type="number"
                    min={0}
                    max={40}
                    value={estYears}
                    onChange={(e) => setEstYears(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="jl-weekly">Gross Weekly Pay (£, cap £{UK_STATUTORY_WEEKLY_CAP})</label>
                  <input
                    id="jl-weekly"
                    className="input mono"
                    type="number"
                    min={0}
                    value={estWeeklyPay}
                    onChange={(e) => setEstWeeklyPay(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="jl-savings">Household Savings Under £16,000?</label>
                  <select
                    id="jl-savings"
                    className="select"
                    value={estSavingsUnder16k}
                    onChange={(e) => setEstSavingsUnder16k(e.target.value as 'yes' | 'no')}
                  >
                    <option value="yes">Yes — Under £16,000 (Universal Credit eligible)</option>
                    <option value="no">No — £16,000+ (Claim New Style JSA / ESA first)</option>
                  </select>
                </div>
                <div className="form-field full">
                  <label className="field-label" htmlFor="jl-housing">Housing Situation</label>
                  <select
                    id="jl-housing"
                    className="select"
                    value={estHousing}
                    onChange={(e) => setEstHousing(e.target.value as 'rent' | 'mortgage')}
                  >
                    <option value="mortgage">Paying a Mortgage (Mortgage Charter &amp; SMI)</option>
                    <option value="rent">Renting (UC Housing Element &amp; Council Tax Reduction)</option>
                  </select>
                </div>
              </div>

              <div
                id="job-loss-estimate-result"
                style={{
                  background: 'var(--brand-soft)',
                  border: '1px solid rgba(14, 90, 76, 0.25)',
                  borderRadius: 14,
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div className="two-col-equal" style={{ gap: 12 }}>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--brand-ink)' }}>
                      Est. Tax-Free Statutory Redundancy
                    </div>
                    <div className="mono" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--brand-ink)' }}>
                      {formatGBP(estimatedRedundancy)}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                      {estYears < 2 ? 'Requires 2+ full years with same employer' : '100% tax-free (under £30,000 limit)'}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--brand-ink)' }}>
                      New Style JSA (Not Savings Tested)
                    </div>
                    <div className="mono" style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--brand-ink)' }}>
                      £{jsaWeekly.toFixed(2)}/wk
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                      Up to {formatGBP(jsaSixMonths)} over 26 weeks + NI credits
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: '0.83rem', color: 'var(--ink-primary)', borderTop: '1px solid rgba(14, 90, 76, 0.16)', paddingTop: 10 }}>
                  <strong>Recommended Priority Order:</strong>{' '}
                  {estSavingsUnder16k === 'yes'
                    ? 'Apply for BOTH New Style JSA and Universal Credit on Day 1 (UC covers Housing Element if renting + Social Tariffs + Free School Meals).'
                    : 'Claim New Style JSA (or New Style ESA if unwell) on Day 1 — it ignores your partner’s income and savings above £16,000.'}{' '}
                  {estHousing === 'mortgage'
                    ? 'Contact your lender immediately to activate the UK Mortgage Charter 6-month interest-only option with zero credit-score penalty.'
                    : 'Notify your local borough council immediately for Council Tax Reduction and switch broadband to a £12–£20/mo Social Tariff.'}
                </div>
              </div>
            </section>

            {/* Day-1 to Week-4 Action Checklist & Hardship Message */}
            <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="surface-header" style={{ marginBottom: 0 }}>
                <div>
                  <h2 className="section-heading">Day-1 to Week-4 Job Loss Action Plan</h2>
                  <p className="section-meta">Tick off each step to protect your income, bills, and credit score</p>
                </div>
                <span className="badge badge-brand mono">
                  {completedChecklistCount}/{jobLossChecklist.length} ({checklistPct}%)
                </span>
              </div>

              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${checklistPct}%` }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {jobLossChecklist.map((step) => (
                  <button
                    key={step.id}
                    id={`jl-step-${step.id}`}
                    type="button"
                    onClick={() => toggleJobChecklist(step)}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: '11px 12px',
                      borderRadius: 11,
                      border: `1px solid ${step.completed ? 'var(--brand)' : 'var(--border-hairline)'}`,
                      background: step.completed ? 'var(--brand-soft)' : 'var(--bg-subtle)',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ marginTop: 2, color: step.completed ? 'var(--brand)' : 'var(--ink-tertiary)', flexShrink: 0 }}>
                      {step.completed ? <CheckCircle2 size={17} /> : <Circle size={17} />}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <span className="badge badge-neutral mono" style={{ fontSize: '0.68rem' }}>{step.step}</span>
                        <span style={{ fontWeight: 600, fontSize: '0.86rem', textDecoration: step.completed ? 'line-through' : 'none' }}>
                          {step.title}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                        {step.detail}
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {/* Instant Hardship / Breathing Space Request */}
              <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontWeight: 600, fontSize: '0.86rem' }}>
                  Need Breathing Space on Bills or Broadband Social Tariff?
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                  Send a ready-made hardship &amp; social tariff notice to your provider or landlord:
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={copyHardshipText}>
                    {copiedHardship ? <Check size={13} /> : <Copy size={13} />} {copiedHardship ? 'Copied Notice' : 'Copy Request Notice'}
                  </button>
                  <a href={hardshipWaLink} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp btn-sm">
                    <MessageCircle size={13} /> Send via WhatsApp
                  </a>
                </div>
              </div>
            </section>
          </div>

          <section>
            <h2 className="section-heading" style={{ marginBottom: 12 }}>
              All UK Benefits &amp; Grants When Unemployed or Not Working ({jobLossBenefits.length})
            </h2>
            <div className="cards-grid-2">
              {jobLossBenefits.map((ben) => renderBenefitCard(ben))}
            </div>
          </section>
        </>
      )}

      {/* TAB 3: LATEST UK UPDATES */}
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

      {/* TAB 4: UK CONSUMER RIGHTS & STATUTORY LETTER DRAFTER */}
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
