import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  AlertCircle,
  PiggyBank,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, formatGBP, formatShortDate } from '../lib/api';
import type { Bill, SavingsGoal, SavingsTip } from '../types/portal';

interface BillsSavingsSectionProps {
  bills: Bill[];
  goals: SavingsGoal[];
  tips: SavingsTip[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function BillsSavingsSection({
  bills,
  goals,
  tips,
  onRefresh,
  onToast,
}: BillsSavingsSectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showBillModal, setShowBillModal] = useState(false);
  const [showGoalModal, setShowGoalModal] = useState(false);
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

  const categories = ['All', ...Array.from(new Set(bills.map((b) => b.category)))];
  const filteredBills =
    categoryFilter === 'All' ? bills : bills.filter((b) => b.category === categoryFilter);

  const monthlyTotal = bills.reduce((sum, b) => sum + b.monthlyAmount, 0);
  const annualTotal = monthlyTotal * 12;
  const pendingBills = bills.filter((b) => b.status !== 'paid');
  const availableSavings = tips
    .filter((t) => !t.applied)
    .reduce((sum, t) => sum + t.estimatedYearlySaving, 0);
  const lockedSavings = tips
    .filter((t) => t.applied)
    .reduce((sum, t) => sum + t.estimatedYearlySaving, 0);
  const totalSaved = goals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalTarget = goals.reduce((sum, g) => sum + g.targetAmount, 0);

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
          <h1 className="page-title">Home Bills &amp; Savings</h1>
          <p className="page-subtitle">
            Monitor recurring utilities, catch contract renewals before rates jump, and grow household savings pots.
          </p>
        </div>
        <div className="header-actions">
          <button id="add-goal-btn" className="btn btn-secondary" onClick={() => setShowGoalModal(true)}>
            <PiggyBank size={16} /> New Savings Goal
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
          <div className="kpi-sub">{formatGBP(annualTotal)} projected annually</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Awaiting Payment</div>
          <div className="kpi-value mono">{pendingBills.length} bills</div>
          <div className="kpi-sub">
            {formatGBP(pendingBills.reduce((s, b) => s + b.monthlyAmount, 0), true)} remaining this cycle
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Available Switches</div>
          <div className="kpi-value mono" style={{ color: 'var(--accent-warm)' }}>
            {formatGBP(availableSavings)}/yr
          </div>
          <div className="kpi-sub">{formatGBP(lockedSavings)}/yr already captured</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Household Savings Pots</div>
          <div className="kpi-value mono" style={{ color: 'var(--brand)' }}>
            {formatGBP(totalSaved)}
          </div>
          <div className="kpi-sub">
            {totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0}% of {formatGBP(totalTarget)} target
          </div>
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
                <h2 className="section-heading">Smart Bill-Switching Savings</h2>
                <p className="section-meta">Actionable ways to cut annual household bills</p>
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
                <p className="section-meta">Set a target for home improvements, holidays, or emergency funds</p>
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
                  placeholder="e.g. Solar Panels & Battery"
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
                  <option>Family</option>
                  <option>Reserve</option>
                  <option>Motoring</option>
                  <option>Education</option>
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
