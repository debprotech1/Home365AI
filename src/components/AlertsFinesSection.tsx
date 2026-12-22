import { useState, type FormEvent } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Bell,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Plus,
  ShieldAlert,
  ThumbsUp,
  X,
} from 'lucide-react';
import { apiRequest, buildWhatsAppLink, formatGBP, formatShortDate } from '../lib/api';
import type { FineAlert, SecurityAlert } from '../types/portal';

interface AlertsFinesSectionProps {
  securityAlerts: SecurityAlert[];
  fines: FineAlert[];
  postcode: string;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function AlertsFinesSection({
  securityAlerts,
  fines,
  postcode,
  onRefresh,
  onToast,
}: AlertsFinesSectionProps) {
  const [fineFilter, setFineFilter] = useState<'all' | 'active' | 'resolved'>('all');
  const [showSecModal, setShowSecModal] = useState(false);
  const [showFineModal, setShowFineModal] = useState(false);

  // Report security alert form
  const [secTitle, setSecTitle] = useState('');
  const [secCategory, setSecCategory] = useState('Neighbourhood Crime');
  const [secSeverity, setSecSeverity] = useState<'high' | 'advisory'>('advisory');
  const [secLocation, setSecLocation] = useState(`Near ${postcode}`);
  const [secAdvice, setSecAdvice] = useState('');

  // Add fine alert form
  const [fineTitle, setFineTitle] = useState('');
  const [fineType, setFineType] = useState('Parking / Bus Lane PCN');
  const [fineAuth, setFineAuth] = useState('Local Council / TfL');
  const [fineRef, setFineRef] = useState('');
  const [fineRisk, setFineRisk] = useState('130');
  const [fineDiscount, setFineDiscount] = useState('65');
  const [fineDue, setFineDue] = useState('2027-01-05');
  const [fineNotes, setFineNotes] = useState('');

  const activeFines = fines.filter((f) => f.status !== 'resolved');
  const totalAtRisk = activeFines.reduce((sum, f) => sum + f.amountAtRisk, 0);
  const filteredFines = fines.filter((f) => {
    if (fineFilter === 'active') return f.status !== 'resolved';
    if (fineFilter === 'resolved') return f.status === 'resolved';
    return true;
  });

  async function confirmSecurityAlert(alert: SecurityAlert) {
    await apiRequest(`/api/security-alerts/${alert.id}/confirm`, { method: 'POST' });
    await onRefresh();
  }

  async function handleCreateSecurity(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/security-alerts', {
      method: 'POST',
      body: JSON.stringify({
        title: secTitle,
        category: secCategory,
        severity: secSeverity,
        location: secLocation,
        advice: secAdvice,
      }),
    });
    setShowSecModal(false);
    setSecTitle('');
    setSecAdvice('');
    await onRefresh();
    onToast('Local security alert posted to neighbours.');
  }

  async function updateFineStatus(fine: FineAlert, status: FineAlert['status']) {
    await apiRequest(`/api/fines/${fine.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await onRefresh();
    onToast(`"${fine.title}" marked ${status.replace('_', ' ')}.`);
  }

  async function handleCreateFine(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/fines', {
      method: 'POST',
      body: JSON.stringify({
        title: fineTitle,
        fineType,
        authority: fineAuth,
        reference: fineRef,
        amountAtRisk: Number(fineRisk) || 100,
        discountedAmount: Number(fineDiscount) || 0,
        dueDate: fineDue,
        notes: fineNotes,
      }),
    });
    setShowFineModal(false);
    setFineTitle('');
    setFineRef('');
    setFineNotes('');
    await onRefresh();
    onToast('Fine / compliance alert added with calendar & WhatsApp tracking.');
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Local Security, Neighbourhood Alerts &amp; Fines</h1>
          <p className="page-subtitle">
            Stay ahead of local doorstep safety alerts around {postcode} and never miss a 14-day PCN discount, ULEZ/Dartford midnight window, MOT, or compliance fine deadline.
          </p>
        </div>
        <div className="header-actions">
          <button id="add-fine-btn" className="btn btn-secondary" onClick={() => setShowFineModal(true)}>
            <Plus size={16} /> Log Fine / Compliance Alert
          </button>
          <button id="add-security-alert-btn" className="btn btn-primary" onClick={() => setShowSecModal(true)}>
            <ShieldAlert size={16} /> Report Local Alert
          </button>
        </div>
      </div>

      <section className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Active Local Alerts</div>
          <div className="kpi-value mono">{securityAlerts.length}</div>
          <div className="kpi-sub">{securityAlerts.filter((a) => a.severity === 'high').length} high priority near {postcode}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Open Fines / Deadlines</div>
          <div className="kpi-value mono">{activeFines.length}</div>
          <div className="kpi-sub">PCN, tolls, MOT &amp; compliance watches</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Penalty Exposure Protected</div>
          <div className="kpi-value mono" style={{ color: 'var(--danger)' }}>{formatGBP(totalAtRisk)}</div>
          <div className="kpi-sub">Avoidable fines tracked with alerts</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">WhatsApp Fine Alerts</div>
          <div className="kpi-value mono" style={{ color: 'var(--whatsapp)' }}>
            {activeFines.filter((f) => f.whatsappAlert).length} active
          </div>
          <div className="kpi-sub">Pre-deadline nudges enabled</div>
        </div>
      </section>

      <div className="two-col">
        {/* Fines & Penalty Protection */}
        <section className="surface surface-pad">
          <div className="surface-header">
            <div>
              <h2 className="section-heading">UK Fines &amp; Compliance Alerts</h2>
              <p className="section-meta">PCNs, ULEZ/Dartford, MOT, Road Tax, Council Tax &amp; Gas Safety deadlines</p>
            </div>
            <div className="segmented">
              {(['all', 'active', 'resolved'] as const).map((f) => (
                <button key={f} className={`seg-btn ${fineFilter === f ? 'active' : ''}`} onClick={() => setFineFilter(f)}>
                  {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Resolved'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {filteredFines.map((fine) => {
              const waReminder = buildWhatsAppLink(
                '',
                `Home365AI Fine Alert: ${fine.title} (${fine.fineType}, Ref: ${fine.reference}) due ${formatShortDate(fine.dueDate)}. Up to £${fine.amountAtRisk} at risk. ${fine.notes}`
              );
              return (
                <article
                  key={fine.id}
                  style={{
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 14,
                    padding: '15px 17px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 5 }}>
                        <span
                          className={`badge ${
                            fine.status === 'resolved'
                              ? 'badge-brand'
                              : fine.status === 'action_needed'
                              ? 'badge-danger'
                              : fine.status === 'appealing'
                              ? 'badge-tenant'
                              : 'badge-warning'
                          }`}
                        >
                          {fine.status === 'action_needed'
                            ? 'Action Needed'
                            : fine.status === 'resolved'
                            ? 'Resolved ✓'
                            : fine.status === 'appealing'
                            ? 'Appealing'
                            : 'Upcoming'}
                        </span>
                        <span className="badge badge-neutral">{fine.fineType}</span>
                      </div>
                      <h3 style={{ fontSize: '0.98rem', fontWeight: 600 }}>{fine.title}</h3>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)', marginTop: 2 }}>
                        {fine.authority} • Ref: <span className="mono">{fine.reference}</span> • Due{' '}
                        <strong className="mono">{formatShortDate(fine.dueDate)}</strong>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="mono" style={{ fontWeight: 700, color: fine.status === 'resolved' ? 'var(--brand-ink)' : 'var(--danger)' }}>
                        Up to {formatGBP(fine.amountAtRisk)}
                      </div>
                      {fine.discountedAmount > 0 && fine.status !== 'resolved' && (
                        <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--brand-ink)' }}>
                          50% window: {formatGBP(fine.discountedAmount)}
                        </div>
                      )}
                    </div>
                  </div>

                  {fine.notes && <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>{fine.notes}</p>}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingTop: 4 }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {fine.status !== 'resolved' && (
                        <>
                          <button className="btn btn-primary btn-sm" onClick={() => updateFineStatus(fine, 'resolved')}>
                            <CheckCircle2 size={13} /> Mark Resolved
                          </button>
                          <button className="btn btn-secondary btn-sm" onClick={() => updateFineStatus(fine, 'appealing')}>
                            Log Appeal
                          </button>
                        </>
                      )}
                      {fine.status === 'resolved' && (
                        <button className="btn btn-ghost btn-sm" onClick={() => updateFineStatus(fine, 'action_needed')}>
                          Re-open
                        </button>
                      )}
                    </div>
                    <a className="btn btn-whatsapp-soft btn-sm" href={waReminder} target="_blank" rel="noopener noreferrer">
                      <Bell size={13} /> Send WhatsApp Alert
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Local Security & Safety Alerts */}
        <section className="surface surface-pad">
          <div className="surface-header">
            <div>
              <h2 className="section-heading">Local Security &amp; Safety Feed</h2>
              <p className="section-meta">Verified watch notices &amp; resident advisories near {postcode}</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {securityAlerts.map((alert) => {
              const waBroadcast = buildWhatsAppLink(
                '',
                `⚠️ Local Security Alert (${alert.location}): ${alert.title}. ${alert.advice} — Shared via Home365AI`
              );
              return (
                <article
                  key={alert.id}
                  style={{
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 14,
                    padding: '15px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 9,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className={`badge ${alert.severity === 'high' ? 'badge-danger' : 'badge-warning'}`}>
                      {alert.severity === 'high' ? <AlertOctagon size={12} /> : <AlertTriangle size={12} />}
                      {alert.severity === 'high' ? 'High Priority' : 'Local Advisory'}
                    </span>
                    <span className="badge badge-neutral">{alert.category}</span>
                  </div>

                  <h3 style={{ fontSize: '0.96rem', fontWeight: 600 }}>{alert.title}</h3>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span><MapPin size={12} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 3 }} />{alert.location}</span>
                    <span>• {alert.reportedBy}</span>
                  </div>
                  <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>{alert.advice}</p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 4 }}>
                    <button
                      className={`btn btn-sm ${alert.confirmed ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => confirmSecurityAlert(alert)}
                    >
                      <ThumbsUp size={13} /> Confirm ({alert.confirmations})
                    </button>
                    <a className="btn btn-whatsapp-soft btn-sm" href={waBroadcast} target="_blank" rel="noopener noreferrer">
                      <MessageCircle size={13} /> Warn Neighbours
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {showSecModal && (
        <div className="modal-backdrop" onClick={() => setShowSecModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Report a Local Security or Safety Alert</h2>
                <p className="section-meta">Keep neighbours informed about doorstep scams, theft, storms, or roadworks</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowSecModal(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleCreateSecurity}>
              <div className="form-field full">
                <label className="field-label" htmlFor="sec-title">Alert Headline</label>
                <input id="sec-title" className="input" required value={secTitle} onChange={(e) => setSecTitle(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="sec-cat">Category</label>
                <select id="sec-cat" className="select" value={secCategory} onChange={(e) => setSecCategory(e.target.value)}>
                  <option>Neighbourhood Crime</option>
                  <option>Scam &amp; Doorstep Safety</option>
                  <option>Weather &amp; Safety</option>
                  <option>Utilities &amp; Roads</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="sec-sev">Severity</label>
                <select id="sec-sev" className="select" value={secSeverity} onChange={(e) => setSecSeverity(e.target.value as 'high' | 'advisory')}>
                  <option value="high">High Priority</option>
                  <option value="advisory">Local Advisory</option>
                </select>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="sec-loc">Street / Area</label>
                <input id="sec-loc" className="input" value={secLocation} onChange={(e) => setSecLocation(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="sec-adv">Safety Advice / Details</label>
                <textarea id="sec-adv" className="textarea" required value={secAdvice} onChange={(e) => setSecAdvice(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowSecModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Publish Alert</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showFineModal && (
        <div className="modal-backdrop" onClick={() => setShowFineModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Log Fine or Compliance Deadline</h2>
                <p className="section-meta">Track 14-day discounts, appeals, MOT, ULEZ, or licensing renewals</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowFineModal(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleCreateFine}>
              <div className="form-field full">
                <label className="field-label" htmlFor="fn-title">Alert Title</label>
                <input id="fn-title" className="input" required placeholder="e.g. ULEZ Auto-Pay Card Update or Parking PCN" value={fineTitle} onChange={(e) => setFineTitle(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="fn-type">Fine / Penalty Type</label>
                <select id="fn-type" className="select" value={fineType} onChange={(e) => setFineType(e.target.value)}>
                  <option>Parking / Bus Lane PCN</option>
                  <option>ULEZ / Congestion / Tolls</option>
                  <option>MOT &amp; Road Tax (VED)</option>
                  <option>Council Tax &amp; Licensing</option>
                  <option>Home &amp; Landlord Compliance</option>
                  <option>School / Library / Local Notice</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="fn-due">Deadline Date</label>
                <input id="fn-due" className="input" type="date" value={fineDue} onChange={(e) => setFineDue(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="fn-auth">Issuing Authority</label>
                <input id="fn-auth" className="input" value={fineAuth} onChange={(e) => setFineAuth(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="fn-ref">Reference / Reg Plate</label>
                <input id="fn-ref" className="input mono" value={fineRef} onChange={(e) => setFineRef(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="fn-risk">Full Fine At Risk (£)</label>
                <input id="fn-risk" className="input" type="number" min="0" value={fineRisk} onChange={(e) => setFineRisk(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="fn-disc">Discounted 14-Day Amount (£)</label>
                <input id="fn-disc" className="input" type="number" min="0" value={fineDiscount} onChange={(e) => setFineDiscount(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="fn-notes">Notes / Appeal Details</label>
                <textarea id="fn-notes" className="textarea" value={fineNotes} onChange={(e) => setFineNotes(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowFineModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Fine Alert</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
