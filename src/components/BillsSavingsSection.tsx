import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Home,
  Info,
  MessageCircle,
  PiggyBank,
  Plus,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, buildWhatsAppLink, formatGBP, formatShortDate } from '../lib/api';
import type { Bill, HouseholdProfile, SavingArea, SavingsGoal, SavingsTip } from '../types/portal';

interface BillsSavingsSectionProps {
  profile: HouseholdProfile;
  bills: Bill[];
  goals: SavingsGoal[];
  tips: SavingsTip[];
  savingAreas: SavingArea[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

type AudienceView = 'homeowner' | 'tenant' | 'all';

export function BillsSavingsSection({
  profile,
  bills,
  goals,
  tips,
  savingAreas,
  onRefresh,
  onToast,
}: BillsSavingsSectionProps) {
  const [audienceView, setAudienceView] = useState<AudienceView>(profile.residencyType || 'homeowner');
  const [areaCategory, setAreaCategory] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showBillModal, setShowBillModal] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [showAreaModal, setShowAreaModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Add Bill state
  const [provider, setProvider] = useState('');
  const [category, setCategory] = useState('Energy');
  const [monthlyAmount, setMonthlyAmount] = useState('');
  const [dueDate, setDueDate] = useState('2027-01-15');
  const [contractEnds, setContractEnds] = useState('2027-06-30');
  const [potentialSavingYearly, setPotentialSavingYearly] = useState('120');
  const [notes, setNotes] = useState('');

  // Add Goal state
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalCurrent, setGoalCurrent] = useState('0');
  const [goalMonthly, setGoalMonthly] = useState('150');
  const [goalCategory, setGoalCategory] = useState('Home Upgrade');

  // Add Custom Saving Area state
  const [areaTitle, setAreaTitle] = useState('');
  const [areaAudience, setAreaAudience] = useState<'homeowner' | 'tenant' | 'both'>(
    profile.residencyType || 'homeowner'
  );
  const [areaCatInput, setAreaCatInput] = useState('Energy & Utilities');
  const [areaDifficulty, setAreaDifficulty] = useState('15 Mins');
  const [areaSaving, setAreaSaving] = useState('180');
  const [areaSchemeNote, setAreaSchemeNote] = useState('');
  const [areaSummary, setAreaSummary] = useState('');
  const [areaActionLabel, setAreaActionLabel] = useState('');

  // Filter saving areas by Homeowner / Tenant / All
  const audienceAreas = savingAreas.filter((area) => {
    if (audienceView === 'all') return true;
    return area.audience === audienceView || area.audience === 'both';
  });

  const availableAreaCategories = ['All', ...Array.from(new Set(audienceAreas.map((a) => a.category)))];
  const visibleAreas =
    areaCategory === 'All' || !availableAreaCategories.includes(areaCategory)
      ? audienceAreas
      : audienceAreas.filter((a) => a.category === areaCategory);

  const areaTotalPotential = audienceAreas.reduce(
    (sum, a) => sum + a.checklist.reduce((s, c) => s + c.saving, 0),
    0
  );
  const areaUnlocked = audienceAreas.reduce(
    (sum, a) => sum + a.checklist.filter((c) => c.completed).reduce((s, c) => s + c.saving, 0),
    0
  );
  const areaRemaining = Math.max(0, areaTotalPotential - areaUnlocked);

  const categories = ['All', ...Array.from(new Set(bills.map((b) => b.category)))];
  const filteredBills =
    categoryFilter === 'All' ? bills : bills.filter((b) => b.category === categoryFilter);

  const monthlyTotal = bills.reduce((sum, b) => sum + b.monthlyAmount, 0);
  const annualTotal = monthlyTotal * 12;
  const pendingBills = bills.filter((b) => b.status !== 'paid');
  const availableTipSavings = tips
    .filter((t) => !t.applied)
    .reduce((sum, t) => sum + t.estimatedYearlySaving, 0);
  const lockedTipSavings = tips
    .filter((t) => t.applied)
    .reduce((sum, t) => sum + t.estimatedYearlySaving, 0);
  const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);

  async function switchAudience(next: AudienceView) {
    setAudienceView(next);
    setAreaCategory('All');
    if ((next === 'homeowner' || next === 'tenant') && next !== profile.residencyType) {
      await apiRequest('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ residencyType: next }),
      });
      await onRefresh();
      onToast(
        next === 'homeowner'
          ? 'Switched savings profile to Homeowner mode.'
          : 'Switched savings profile to Tenant / Renter mode.'
      );
    }
  }

  async function toggleChecklistItem(areaId: string, itemId: string, label: string, saving: number, wasDone: boolean) {
    await apiRequest(`/api/saving-areas/${areaId}/checklist/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !wasDone }),
    });
    await onRefresh();
    onToast(
      !wasDone
        ? `Unlocked ${formatGBP(saving)}/yr — "${label}".`
        : `Re-opened saving step "${label}".`
    );
  }

  async function handleAddSavingArea(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/saving-areas', {
        method: 'POST',
        body: JSON.stringify({
          title: areaTitle,
          audience: areaAudience,
          category: areaCatInput,
          difficulty: areaDifficulty,
          estimatedYearlySaving: Number(areaSaving) || 120,
          ukSchemeNote: areaSchemeNote,
          summary: areaSummary,
          actionLabel: areaActionLabel,
        }),
      });
      setShowAreaModal(false);
      setAreaTitle('');
      setAreaSchemeNote('');
      setAreaSummary('');
      setAreaActionLabel('');
      await onRefresh();
      onToast(`Added "${areaTitle}" money-saving area.`);
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleBillStatus(bill: Bill) {
    const nextStatus = bill.status === 'paid' ? 'due_soon' : 'paid';
    await apiRequest(`/api/bills/${bill.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await onRefresh();
    onToast(`${bill.provider} marked as ${nextStatus === 'paid' ? 'Paid' : 'Due Soon'}.`);
  }

  async function removeBill(bill: Bill) {
    await apiRequest(`/api/bills/${bill.id}`, { method: 'DELETE' });
    await onRefresh();
    onToast(`Removed ${bill.provider} from bills.`);
  }

  async function handleAddBill(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/bills', {
        method: 'POST',
        body: JSON.stringify({
          provider,
          category,
          monthlyAmount: Number(monthlyAmount),
          dueDate,
          contractEnds,
          potentialSavingYearly: Number(potentialSavingYearly) || 0,
          autoPay: true,
          notes,
        }),
      });
      setShowBillModal(false);
      setProvider('');
      setMonthlyAmount('');
      setNotes('');
      await onRefresh();
      onToast('New household bill added.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleContribute(goal: SavingsGoal, amount: number) {
    await apiRequest(`/api/savings-goals/${goal.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ addAmount: amount }),
    });
    await onRefresh();
    onToast(`Added ${formatGBP(amount)} to "${goal.title}".`);
  }

  async function handleAddGoal(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest('/api/savings-goals', {
        method: 'POST',
        body: JSON.stringify({
          title: goalTitle,
          targetAmount: Number(goalTarget),
          currentAmount: Number(goalCurrent) || 0,
          monthlyContribution: Number(goalMonthly) || 100,
          category: goalCategory,
        }),
      });
      setShowGoalModal(false);
      setGoalTitle('');
      setGoalTarget('');
      setGoalCurrent('0');
      await onRefresh();
      onToast('Savings goal created.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleTip(tip: SavingsTip) {
    await apiRequest(`/api/savings-tips/${tip.id}/apply`, { method: 'POST' });
    await onRefresh();
    onToast(
      tip.applied
        ? `Re-opened "${tip.title}".`
        : `Locked in ${formatGBP(tip.estimatedYearlySaving)}/yr saving with ${tip.provider}!`
    );
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Home Bills &amp; Money-Saving Hub</h1>
          <p className="page-subtitle">
            Tailored UK money-saving areas for homeowners and tenants, recurring bill tracking, contract renewal alerts, and household savings pots.
          </p>
        </div>
        <div className="header-actions">
          <button id="add-area-btn" className="btn btn-secondary" onClick={() => setShowAreaModal(true)}>
            <Sparkles size={16} /> Add Saving Area
          </button>
          <button id="add-goal-btn" className="btn btn-secondary" onClick={() => setShowGoalModal(true)}>
            <PiggyBank size={16} /> New Goal
          </button>
          <button id="add-bill-btn" className="btn btn-primary" onClick={() => setShowBillModal(true)}>
            <Plus size={16} /> Add Bill
          </button>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Monthly Outgoings</div>
          <div className="kpi-value mono">{formatGBP(monthlyTotal, true)}</div>
          <div className="kpi-sub">
            {formatGBP(annualTotal)}/yr • {pendingBills.length} awaiting payment
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">
            <span>
              {audienceView === 'homeowner'
                ? 'Homeowner Savings Left'
                : audienceView === 'tenant'
                ? 'Tenant Savings Left'
                : 'All Savings Remaining'}
            </span>
          </div>
          <div className="kpi-value mono" style={{ color: 'var(--accent-warm)' }}>
            {formatGBP(areaRemaining + availableTipSavings)}/yr
          </div>
          <div className="kpi-sub">
            Across {audienceAreas.length} saving areas + bill switches
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Savings Unlocked</div>
          <div className="kpi-value mono" style={{ color: 'var(--brand)' }}>
            {formatGBP(areaUnlocked + lockedTipSavings)}/yr
          </div>
          <div className="kpi-sub">
            Tick checklist actions below to lock in more
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Household Savings Pots</div>
          <div className="kpi-value mono">{formatGBP(totalSaved)}</div>
          <div className="kpi-sub">
            {totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0}% of {formatGBP(totalTarget)} target
          </div>
        </div>
      </section>

      {/* Dedicated Homeowner & Tenant Money Saving Areas Hub */}
      <section className="surface surface-pad" aria-label="Money saving areas for homeowners and tenants">
        <div className="surface-header" style={{ marginBottom: 14 }}>
          <div>
            <h2 className="section-heading">Money-Saving Areas: Homeowners &amp; Tenants</h2>
            <p className="section-meta">
              Switch between Homeowner and Tenant playbooks — check off steps to track your real annual UK savings
            </p>
          </div>

          <div className="segmented" role="tablist" aria-label="Residency saving mode">
            <button
              id="mode-homeowner"
              role="tab"
              aria-selected={audienceView === 'homeowner'}
              className={`seg-btn ${audienceView === 'homeowner' ? 'active' : ''}`}
              onClick={() => switchAudience('homeowner')}
            >
              <Home size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              Homeowners ({savingAreas.filter((a) => a.audience === 'homeowner' || a.audience === 'both').length})
            </button>
            <button
              id="mode-tenant"
              role="tab"
              aria-selected={audienceView === 'tenant'}
              className={`seg-btn ${audienceView === 'tenant' ? 'active' : ''}`}
              onClick={() => switchAudience('tenant')}
            >
              <Building2 size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              Tenants / Renters ({savingAreas.filter((a) => a.audience === 'tenant' || a.audience === 'both').length})
            </button>
            <button
              id="mode-all-areas"
              role="tab"
              aria-selected={audienceView === 'all'}
              className={`seg-btn ${audienceView === 'all' ? 'active' : ''}`}
              onClick={() => switchAudience('all')}
            >
              <Users size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
              All Areas ({savingAreas.length})
            </button>
          </div>
        </div>

        <div className="filter-bar" style={{ marginBottom: 18 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {availableAreaCategories.map((cat) => (
              <button
                key={cat}
                className={`btn btn-sm ${areaCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setAreaCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="mono" style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
            Unlocked {formatGBP(areaUnlocked)} of {formatGBP(areaTotalPotential)}/yr
          </span>
        </div>

        <div className="cards-grid-2">
          {visibleAreas.map((area) => {
            const areaMax = area.checklist.reduce((s, c) => s + c.saving, 0);
            const areaDone = area.checklist.filter((c) => c.completed).reduce((s, c) => s + c.saving, 0);
            const pct = areaMax > 0 ? Math.round((areaDone / areaMax) * 100) : 0;
            const audienceLabel =
              area.audience === 'homeowner'
                ? 'Homeowner'
                : area.audience === 'tenant'
                ? 'Tenant / Renter'
                : 'Homeowner & Tenant';
            const audienceBadgeClass =
              area.audience === 'homeowner'
                ? 'badge-brand'
                : area.audience === 'tenant'
                ? 'badge-tenant'
                : 'badge-warm';

            const shareLink = buildWhatsAppLink(
              '',
              `Home365AI Money-Saving Tip (${audienceLabel}): ${area.title} — potential saving up to ${formatGBP(areaMax)}/yr. ${area.ukSchemeNote}`
            );

            return (
              <article key={area.id} className="saving-area-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
                      <span className={`badge ${audienceBadgeClass}`}>{audienceLabel}</span>
                      <span className="badge badge-neutral">{area.category}</span>
                      <span className="badge badge-neutral">{area.difficulty}</span>
                    </div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>{area.title}</h3>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div className="mono" style={{ fontWeight: 700, fontSize: '1.06rem', color: 'var(--brand-ink)' }}>
                      {formatGBP(areaMax)}/yr
                    </div>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-tertiary)' }}>
                      {formatGBP(areaDone)} done
                    </div>
                  </div>
                </div>

                <p style={{ fontSize: '0.87rem', color: 'var(--ink-secondary)' }}>{area.summary}</p>

                <div className="scheme-callout">
                  <Info size={15} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{area.ukSchemeNote}</span>
                </div>

                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>

                <div className="checklist-stack">
                  {area.checklist.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`checklist-row ${item.completed ? 'done' : ''}`}
                      onClick={() =>
                        toggleChecklistItem(area.id, item.id, item.label, item.saving, item.completed)
                      }
                    >
                      <span className="checklist-row-left">
                        {item.completed ? (
                          <CheckCircle2 size={17} color="var(--brand)" style={{ flexShrink: 0, marginTop: 1 }} />
                        ) : (
                          <Circle size={17} color="var(--border-strong)" style={{ flexShrink: 0, marginTop: 1 }} />
                        )}
                        <span className="checklist-label">{item.label}</span>
                      </span>
                      <span
                        className="mono"
                        style={{
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          color: item.completed ? 'var(--brand-ink)' : 'var(--accent-warm)',
                          flexShrink: 0,
                        }}
                      >
                        {item.completed ? 'Saved ' : '+'}
                        {formatGBP(item.saving)}
                      </span>
                    </button>
                  ))}
                </div>

                <div
                  style={{
                    marginTop: 'auto',
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-hairline)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <span style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                    {area.checklist.filter((c) => c.completed).length} of {area.checklist.length} actions completed
                  </span>
                  <a
                    className="btn btn-whatsapp-soft btn-sm"
                    href={shareLink}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={13} /> Share Tip
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="two-col">
        <section className="surface surface-pad">
          <div className="surface-header">
            <div>
              <h2 className="section-heading">Monthly Bills Ledger</h2>
              <p className="section-meta">Click a status button to mark paid or track renewals</p>
            </div>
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
          </div>

          <div className="ledger-list">
            {filteredBills.map((bill) => (
              <div key={bill.id} className="ledger-row">
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.96rem' }}>{bill.provider}</span>
                    <span className="badge badge-neutral">{bill.category}</span>
                    {bill.potentialSavingYearly > 0 && (
                      <span className="badge badge-warm mono">Save ~{formatGBP(bill.potentialSavingYearly)}/yr</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                    Due {formatShortDate(bill.dueDate)}
                    {bill.contractEnds ? ` • Contract ends ${formatShortDate(bill.contractEnds)}` : ''}
                    {bill.notes ? ` — ${bill.notes}` : ''}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                  <div className="mono" style={{ fontWeight: 600, fontSize: '1rem', minWidth: 76, textAlign: 'right' }}>
                    {formatGBP(bill.monthlyAmount, true)}
                  </div>
                  <button
                    className={`btn btn-sm ${
                      bill.status === 'paid'
                        ? 'btn-secondary'
                        : bill.status === 'overdue'
                        ? 'btn-primary'
                        : 'btn-secondary'
                    }`}
                    onClick={() => toggleBillStatus(bill)}
                  >
                    {bill.status === 'paid' ? (
                      <>
                        <CheckCircle2 size={14} color="var(--brand)" /> Paid
                      </>
                    ) : bill.status === 'overdue' ? (
                      <>
                        <AlertCircle size={14} /> Overdue
                      </>
                    ) : (
                      <>
                        <Clock size={14} color="var(--warning)" /> Mark Paid
                      </>
                    )}
                  </button>
                  <button
                    className="btn btn-danger-ghost"
                    aria-label={`Delete ${bill.provider}`}
                    onClick={() => removeBill(bill)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Quick Tariff Switches</h2>
                <p className="section-meta">Immediate contract renewals flagged on your active bills</p>
              </div>
              <Sparkles size={18} color="var(--accent-warm)" />
            </div>

            <div className="ledger-list">
              {tips.map((tip) => (
                <div key={tip.id} className="ledger-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{tip.title}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)', marginTop: 2 }}>
                        {tip.provider} • {tip.effort}
                      </div>
                    </div>
                    <span className={`badge mono ${tip.applied ? 'badge-brand' : 'badge-warm'}`}>
                      {tip.applied ? 'Saved ' : '+'}
                      {formatGBP(tip.estimatedYearlySaving)}/yr
                    </span>
                  </div>
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{tip.summary}</p>
                  <div>
                    <button
                      className={`btn btn-sm ${tip.applied ? 'btn-secondary' : 'btn-primary'}`}
                      onClick={() => handleToggleTip(tip)}
                    >
                      <Check size={14} /> {tip.applied ? 'Applied (Undo)' : 'Apply Switch Saving'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Savings Goals</h2>
                <p className="section-meta">Log contributions toward home upgrades and family plans</p>
              </div>
            </div>
            <div className="ledger-list">
              {goals.map((goal) => {
                const pct = Math.min(100, Math.round((goal.currentAmount / Math.max(1, goal.targetAmount)) * 100));
                return (
                  <div key={goal.id} className="ledger-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{goal.title}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                          {goal.category} • {formatGBP(goal.monthlyContribution)}/mo plan
                        </div>
                      </div>
                      <span className="mono" style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                        {pct}%
                      </span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <span className="mono" style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                        {formatGBP(goal.currentAmount)} of {formatGBP(goal.targetAmount)}
                      </span>
                      <button className="btn btn-secondary btn-sm" onClick={() => handleContribute(goal, 100)}>
                        +£100 Top-Up
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {showAreaModal && (
        <div className="modal-backdrop" onClick={() => setShowAreaModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Add Custom Money-Saving Area</h2>
                <p className="section-meta">Track a saving opportunity for homeowners, tenants, or both</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowAreaModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleAddSavingArea}>
              <div className="form-field full">
                <label className="field-label" htmlFor="area-title">Saving Area Title</label>
                <input
                  id="area-title"
                  className="input"
                  required
                  placeholder="e.g. Service Charge & Ground Rent Review"
                  value={areaTitle}
                  onChange={(e) => setAreaTitle(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="area-audience">Applies To</label>
                <select
                  id="area-audience"
                  className="select"
                  value={areaAudience}
                  onChange={(e) => setAreaAudience(e.target.value as 'homeowner' | 'tenant' | 'both')}
                >
                  <option value="homeowner">Homeowners</option>
                  <option value="tenant">Tenants / Renters</option>
                  <option value="both">Both Homeowners &amp; Tenants</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="area-cat">Category</label>
                <select id="area-cat" className="select" value={areaCatInput} onChange={(e) => setAreaCatInput(e.target.value)}>
                  <option>Mortgage &amp; Equity</option>
                  <option>Rent &amp; Tenancy</option>
                  <option>Energy &amp; Grants</option>
                  <option>Water &amp; Utilities</option>
                  <option>Insurance &amp; Cover</option>
                  <option>Broadband &amp; Energy</option>
                  <option>Family &amp; Living</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="area-saving">Est. Yearly Saving (£)</label>
                <input
                  id="area-saving"
                  className="input"
                  type="number"
                  min="10"
                  required
                  value={areaSaving}
                  onChange={(e) => setAreaSaving(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="area-diff">Effort</label>
                <select id="area-diff" className="select" value={areaDifficulty} onChange={(e) => setAreaDifficulty(e.target.value)}>
                  <option>Quick Win</option>
                  <option>15 Mins</option>
                  <option>Annual Review</option>
                </select>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="area-action">First Checklist Step</label>
                <input
                  id="area-action"
                  className="input"
                  required
                  placeholder="e.g. Request itemised annual service charge statement"
                  value={areaActionLabel}
                  onChange={(e) => setAreaActionLabel(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="area-scheme">UK Scheme / Rule Note</label>
                <input
                  id="area-scheme"
                  className="input"
                  placeholder="Optional reference to UK grant, relief, or consumer right"
                  value={areaSchemeNote}
                  onChange={(e) => setAreaSchemeNote(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="area-summary">Summary</label>
                <textarea
                  id="area-summary"
                  className="textarea"
                  placeholder="How does this reduce annual household costs?"
                  value={areaSummary}
                  onChange={(e) => setAreaSummary(e.target.value)}
                />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAreaModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Add Saving Area'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBillModal && (
        <div className="modal-backdrop" onClick={() => setShowBillModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Add Household Bill</h2>
                <p className="section-meta">Track payment dates, contracts, and potential savings</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowBillModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleAddBill}>
              <div className="form-field">
                <label className="field-label" htmlFor="bill-provider">Provider</label>
                <input
                  id="bill-provider"
                  className="input"
                  required
                  placeholder="e.g. British Gas, Sky Fibre"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="bill-category">Category</label>
                <select id="bill-category" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option>Energy</option>
                  <option>Council Tax</option>
                  <option>Broadband</option>
                  <option>Water</option>
                  <option>Insurance</option>
                  <option>Motoring</option>
                  <option>Rent / Mortgage</option>
                  <option>Subscriptions</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="bill-amount">Monthly Amount (£)</label>
                <input
                  id="bill-amount"
                  className="input"
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  placeholder="85.00"
                  value={monthlyAmount}
                  onChange={(e) => setMonthlyAmount(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="bill-saving">Est. Yearly Saving (£)</label>
                <input
                  id="bill-saving"
                  className="input"
                  type="number"
                  min="0"
                  value={potentialSavingYearly}
                  onChange={(e) => setPotentialSavingYearly(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="bill-due">Next Due Date</label>
                <input id="bill-due" className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="bill-contract">Contract Ends</label>
                <input
                  id="bill-contract"
                  className="input"
                  type="date"
                  value={contractEnds}
                  onChange={(e) => setContractEnds(e.target.value)}
                />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="bill-notes">Tariff / Renewal Notes</label>
                <textarea
                  id="bill-notes"
                  className="textarea"
                  placeholder="Optional renewal tips or account details"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowBillModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Bill'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showGoalModal && (
        <div className="modal-backdrop" onClick={() => setShowGoalModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Create Savings Goal</h2>
                <p className="section-meta">Set a target for home improvements, deposits, or family plans</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowGoalModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleAddGoal}>
              <div className="form-field full">
                <label className="field-label" htmlFor="goal-title">Goal Name</label>
                <input
                  id="goal-title"
                  className="input"
                  required
                  placeholder="e.g. First-Home Deposit or Solar Battery"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="goal-target">Target Amount (£)</label>
                <input
                  id="goal-target"
                  className="input"
                  type="number"
                  min="50"
                  required
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="goal-current">Already Saved (£)</label>
                <input
                  id="goal-current"
                  className="input"
                  type="number"
                  min="0"
                  value={goalCurrent}
                  onChange={(e) => setGoalCurrent(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="goal-monthly">Monthly Contribution (£)</label>
                <input
                  id="goal-monthly"
                  className="input"
                  type="number"
                  min="10"
                  value={goalMonthly}
                  onChange={(e) => setGoalMonthly(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="goal-category">Category</label>
                <select id="goal-category" className="select" value={goalCategory} onChange={(e) => setGoalCategory(e.target.value)}>
                  <option>Home Upgrade</option>
                  <option>Home Deposit</option>
                  <option>Family</option>
                  <option>Reserve</option>
                  <option>Motoring</option>
                </select>
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowGoalModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Goal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
