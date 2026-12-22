import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BellRing,
  Calendar,
  Camera,
  CheckCircle2,
  Circle,
  MessageCircle,
  Plus,
  ScanLine,
  ShieldCheck,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { apiRequest, formatGBP, formatShortDate } from '../lib/api';
import type {
  Bill,
  FineAlert,
  HouseWorkItem,
  PortalEvent,
  ServiceBooking,
  ServiceProvider,
  WarrantyRecord,
} from '../types/portal';

interface CalendarWarrantiesSectionProps {
  bills: Bill[];
  houseWorks: HouseWorkItem[];
  bookings: ServiceBooking[];
  warranties: WarrantyRecord[];
  fines: FineAlert[];
  events: PortalEvent[];
  services: ServiceProvider[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, link?: { label: string; href: string }) => void;
}

interface UnifiedCalItem {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  kind: 'Bill' | 'House Work' | 'Home Service' | 'Warranty' | 'Fine' | 'Event';
  badgeClass: string;
}

const SCAN_PRESETS = [
  {
    label: 'Scan Boiler Warranty Sticker',
    itemName: 'Vaillant ecoTEC Plus 832 Combi Boiler',
    brand: 'Vaillant',
    model: 'ecoTEC Plus 832',
    serialNumber: 'VAI-2025-519044',
    category: 'Plumbing & Heating',
    purchaseDate: '2025-02-01',
    expiryDate: '2027-02-01',
    warrantyYears: '2',
    notes: 'Extracted via mobile barcode scan — schedule Gas Safe check 30 days pre-expiry.',
  },
  {
    label: 'Scan EV Charger Receipt',
    itemName: 'Ohme Home Pro 7.4kW Smart EV Charger',
    brand: 'Ohme',
    model: 'HOME-PRO-5M',
    serialNumber: 'OHM-882411-GB',
    category: 'Electrical & EV',
    purchaseDate: '2024-03-10',
    expiryDate: '2027-03-10',
    warrantyYears: '3',
    notes: 'Extracted via mobile receipt OCR — NICEIC electrical safety check prior to expiry.',
  },
  {
    label: 'Scan Dryer / Appliance Invoice',
    itemName: 'Miele T1 Heat-Pump Tumble Dryer',
    brand: 'Miele',
    model: 'TWB140 WP',
    serialNumber: 'MIE-441098-UK',
    category: 'Plumbing & Heating',
    purchaseDate: '2025-01-25',
    expiryDate: '2027-01-25',
    warrantyYears: '2',
    notes: 'Extracted via mobile camera scan — condenser & seal check before 2-year cover ends.',
  },
];

export function CalendarWarrantiesSection({
  bills,
  houseWorks,
  bookings,
  warranties,
  fines,
  events,
  services,
  onRefresh,
  onToast,
}: CalendarWarrantiesSectionProps) {
  const [subView, setSubView] = useState<'calendar' | 'warranties'>('calendar');
  const [kindFilter, setKindFilter] = useState<'All' | UnifiedCalItem['kind']>('All');
  const [showWorkModal, setShowWorkModal] = useState(false);
  const [showScanModal, setShowScanModal] = useState(false);
  const [scanStatus, setScanStatus] = useState<string>('');
  const [assigningId, setAssigningId] = useState<string | null>(null);

  // Add House Work state
  const [hwTitle, setHwTitle] = useState('');
  const [hwCategory, setHwCategory] = useState('Maintenance');
  const [hwDate, setHwDate] = useState('2027-01-14');
  const [hwFreq, setHwFreq] = useState('Every 6 months');
  const [hwAssigned, setHwAssigned] = useState('Sam Morgan');
  const [hwCost, setHwCost] = useState('40');

  // Mobile Warranty Scan form state
  const [wName, setWName] = useState('');
  const [wBrand, setWBrand] = useState('');
  const [wModel, setWModel] = useState('');
  const [wSerial, setWSerial] = useState('');
  const [wCategory, setWCategory] = useState('Plumbing & Heating');
  const [wPurchase, setWPurchase] = useState('2025-01-15');
  const [wExpiry, setWExpiry] = useState('2027-01-15');
  const [wYears, setWYears] = useState('2');
  const [wDaysBefore, setWDaysBefore] = useState('30');
  const [wServiceId, setWServiceId] = useState(services[0]?.id || 'srv-1');
  const [wNotes, setWNotes] = useState('');

  const allCalItems = useMemo<UnifiedCalItem[]>(() => {
    const list: UnifiedCalItem[] = [];
    for (const b of bills) {
      list.push({
        id: `cal-${b.id}`,
        date: b.dueDate,
        title: `${b.provider} (${formatGBP(b.monthlyAmount, true)})`,
        subtitle: `${b.category} • Status: ${b.status.replace('_', ' ')}`,
        kind: 'Bill',
        badgeClass: 'badge-brand',
      });
    }
    for (const hw of houseWorks) {
      list.push({
        id: `cal-${hw.id}`,
        date: hw.dueDate,
        title: hw.title,
        subtitle: `${hw.category} • ${hw.frequency} • Assigned: ${hw.assignedTo}`,
        kind: 'House Work',
        badgeClass: 'badge-warm',
      });
    }
    for (const bk of bookings) {
      list.push({
        id: `cal-${bk.id}`,
        date: bk.preferredDate,
        title: `${bk.businessName} Visit`,
        subtitle: `${bk.timeSlot} • ${bk.notes}`,
        kind: 'Home Service',
        badgeClass: 'badge-whatsapp',
      });
    }
    for (const w of warranties) {
      list.push({
        id: `cal-${w.id}`,
        date: w.expiryDate,
        title: `Warranty Expiry: ${w.itemName}`,
        subtitle: `Auto-assign ${w.autoAssignDaysBefore}d before to ${w.assignedBusinessName} (${w.autoAssignStatus})`,
        kind: 'Warranty',
        badgeClass: 'badge-warning',
      });
    }
    for (const f of fines.filter((x) => x.status !== 'resolved')) {
      list.push({
        id: `cal-${f.id}`,
        date: f.dueDate,
        title: `Fine Deadline: ${f.title}`,
        subtitle: `${f.fineType} • Up to ${formatGBP(f.amountAtRisk)} at risk`,
        kind: 'Fine',
        badgeClass: 'badge-danger',
      });
    }
    for (const ev of events) {
      list.push({
        id: `cal-${ev.id}`,
        date: ev.date,
        title: ev.title,
        subtitle: `${ev.time} • ${ev.location}`,
        kind: 'Event',
        badgeClass: 'badge-tenant',
      });
    }
    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [bills, houseWorks, bookings, warranties, fines, events]);

  const filteredCal =
    kindFilter === 'All' ? allCalItems : allCalItems.filter((item) => item.kind === kindFilter);

  function applyScanPreset(preset: (typeof SCAN_PRESETS)[number]) {
    setWName(preset.itemName);
    setWBrand(preset.brand);
    setWModel(preset.model);
    setWSerial(preset.serialNumber);
    setWCategory(preset.category);
    setWPurchase(preset.purchaseDate);
    setWExpiry(preset.expiryDate);
    setWYears(preset.warrantyYears);
    setWNotes(preset.notes);
    const matched = services.find((s) => s.category === preset.category) || services[0];
    if (matched) setWServiceId(matched.id);
    setScanStatus(`OCR Extracted: ${preset.brand} ${preset.model} (Serial ${preset.serialNumber})`);
  }

  function handleMobileFilePick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const base = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
    setWName(base ? `${base} (Scanned Warranty)` : 'Scanned Home Appliance');
    setWBrand('Detected from Receipt');
    setWModel('AUTO-OCR-2026');
    setWSerial(`SCN-${Math.floor(100000 + Math.random() * 900000)}`);
    setScanStatus(`Scanned "${file.name}" — review extracted serial & expiry date below.`);
  }

  async function handleSaveWarranty(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/warranties', {
      method: 'POST',
      body: JSON.stringify({
        itemName: wName,
        brand: wBrand,
        model: wModel,
        serialNumber: wSerial,
        category: wCategory,
        purchaseDate: wPurchase,
        expiryDate: wExpiry,
        warrantyYears: Number(wYears) || 2,
        autoAssignEnabled: true,
        autoAssignDaysBefore: Number(wDaysBefore) || 30,
        assignedServiceId: wServiceId,
        scanSource: scanStatus ? 'Mobile Camera / OCR Scan' : 'Manual Entry',
        notes: wNotes,
      }),
    });
    setShowScanModal(false);
    setScanStatus('');
    setWName('');
    setWBrand('');
    setWModel('');
    setWSerial('');
    setWNotes('');
    await onRefresh();
    onToast('Warranty scanned, added to unified calendar, and armed for trader auto-assign.');
  }

  async function handleAutoAssignNow(w: WarrantyRecord) {
    setAssigningId(w.id);
    try {
      const res = await apiRequest<{ waLink: string }>(`/api/warranties/${w.id}/auto-assign`, {
        method: 'POST',
      });
      await onRefresh();
      onToast(`Auto-assigned ${w.itemName} to ${w.assignedBusinessName} & added to calendar!`, {
        label: 'Notify Trader on WhatsApp',
        href: res.waLink,
      });
    } finally {
      setAssigningId(null);
    }
  }

  async function toggleAutoAssign(w: WarrantyRecord) {
    await apiRequest(`/api/warranties/${w.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ autoAssignEnabled: !w.autoAssignEnabled }),
    });
    await onRefresh();
    onToast(
      !w.autoAssignEnabled
        ? `Armed auto-assign ${w.autoAssignDaysBefore} days before expiry.`
        : `Paused auto-assign for ${w.itemName}.`
    );
  }

  async function changeAssignedTrader(w: WarrantyRecord, serviceId: string) {
    await apiRequest(`/api/warranties/${w.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ assignedServiceId: serviceId }),
    });
    await onRefresh();
    onToast('Updated assigned local trader for pre-expiry inspection.');
  }

  async function removeWarranty(w: WarrantyRecord) {
    await apiRequest(`/api/warranties/${w.id}`, { method: 'DELETE' });
    await onRefresh();
    onToast(`Removed ${w.itemName} warranty record.`);
  }

  async function handleAddHouseWork(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/house-works', {
      method: 'POST',
      body: JSON.stringify({
        title: hwTitle,
        category: hwCategory,
        dueDate: hwDate,
        frequency: hwFreq,
        assignedTo: hwAssigned,
        estimatedCost: Number(hwCost) || 0,
      }),
    });
    setShowWorkModal(false);
    setHwTitle('');
    await onRefresh();
    onToast('Added house work item to the unified calendar.');
  }

  async function toggleHouseWork(hw: HouseWorkItem) {
    await apiRequest(`/api/house-works/${hw.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !hw.completed }),
    });
    await onRefresh();
    onToast(hw.completed ? `Re-opened "${hw.title}".` : `Completed house work "${hw.title}".`);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Master Home Calendar &amp; Warranty Auto-Assign</h1>
          <p className="page-subtitle">
            Every house work, bill payment, home service due, fine deadline, and warranty expiry in one timeline — plus mobile warranty scanning that auto-assigns vetted traders before cover runs out.
          </p>
        </div>
        <div className="header-actions">
          <button id="add-housework-btn" className="btn btn-secondary" onClick={() => setShowWorkModal(true)}>
            <Plus size={16} /> Add House Work
          </button>
          <button
            id="scan-warranty-btn"
            className="btn btn-primary"
            onClick={() => {
              setSubView('warranties');
              setShowScanModal(true);
            }}
          >
            <Camera size={16} /> Mobile Scan Warranty
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="segmented" role="tablist">
          <button
            id="tab-unified-calendar"
            role="tab"
            aria-selected={subView === 'calendar'}
            className={`seg-btn ${subView === 'calendar' ? 'active' : ''}`}
            onClick={() => setSubView('calendar')}
          >
            <Calendar size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Unified Calendar ({allCalItems.length})
          </button>
          <button
            id="tab-warranty-scanner"
            role="tab"
            aria-selected={subView === 'warranties'}
            className={`seg-btn ${subView === 'warranties' ? 'active' : ''}`}
            onClick={() => setSubView('warranties')}
          >
            <ScanLine size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Warranties &amp; Trader Auto-Assign ({warranties.length})
          </button>
        </div>
      </div>

      {subView === 'calendar' ? (
        <div className="two-col">
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Unified Schedule &amp; Due Dates</h2>
                <p className="section-meta">Bills, house works, home services, warranties, fines, and family events merged chronologically</p>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {(['All', 'Bill', 'House Work', 'Home Service', 'Warranty', 'Fine', 'Event'] as const).map((k) => (
                <button
                  key={k}
                  className={`btn btn-sm ${kindFilter === k ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setKindFilter(k)}
                >
                  {k}
                </button>
              ))}
            </div>

            <div className="ledger-list">
              {filteredCal.map((item) => (
                <div key={item.id} className="ledger-row" style={{ alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', minWidth: 0 }}>
                    <div
                      className="mono"
                      style={{
                        minWidth: 96,
                        padding: '6px 9px',
                        borderRadius: 9,
                        background: 'var(--bg-subtle)',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        textAlign: 'center',
                      }}
                    >
                      {formatShortDate(item.date)}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className={`badge ${item.badgeClass}`}>{item.kind}</span>
                        <span style={{ fontWeight: 600, fontSize: '0.94rem' }}>{item.title}</span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Scheduled House Works</h2>
                <p className="section-meta">Recurring home maintenance &amp; seasonal checks</p>
              </div>
            </div>
            <div className="ledger-list">
              {houseWorks.map((hw) => (
                <div key={hw.id} className="ledger-row">
                  <button
                    type="button"
                    onClick={() => toggleHouseWork(hw)}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      textAlign: 'left',
                      padding: 0,
                      flex: 1,
                    }}
                  >
                    {hw.completed ? (
                      <CheckCircle2 size={19} color="var(--brand)" style={{ marginTop: 2, flexShrink: 0 }} />
                    ) : (
                      <Circle size={19} color="var(--border-strong)" style={{ marginTop: 2, flexShrink: 0 }} />
                    )}
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: '0.92rem',
                          textDecoration: hw.completed ? 'line-through' : 'none',
                          color: hw.completed ? 'var(--ink-tertiary)' : 'var(--ink-primary)',
                        }}
                      >
                        {hw.title}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                        Due {formatShortDate(hw.dueDate)} • {hw.frequency} • {hw.assignedTo}
                      </div>
                    </div>
                  </button>
                  {hw.estimatedCost > 0 && (
                    <span className="badge badge-neutral mono">{formatGBP(hw.estimatedCost)}</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <>
          <section className="surface surface-pad" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <h2 className="section-heading">Mobile Warranty Scanner &amp; Pre-Expiry Trader Auto-Assign</h2>
              <p className="section-meta">
                Snap a receipt or appliance barcode on mobile — Home365AI extracts serial numbers, tracks expiry dates on your calendar, and auto-assigns a vetted local tradesperson 30 days before expiry.
              </p>
            </div>
            <button className="btn btn-primary" onClick={() => setShowScanModal(true)}>
              <Camera size={16} /> Scan Receipt / Barcode
            </button>
          </section>

          <div className="cards-grid-2">
            {warranties.map((w) => {
              const daysLeft = Math.ceil(
                (new Date(`${w.expiryDate}T12:00:00Z`).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
              );
              return (
                <article key={w.id} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                        <span className="badge badge-brand">{w.category}</span>
                        <span className={`badge mono ${daysLeft <= 45 ? 'badge-danger' : 'badge-warning'}`}>
                          {daysLeft > 0 ? `${daysLeft} days left` : 'Expired'}
                        </span>
                        <span className="badge badge-neutral">{w.scanSource}</span>
                      </div>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>{w.itemName}</h3>
                      <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)', marginTop: 3 }}>
                        Model: {w.model} • Serial: {w.serialNumber}
                      </div>
                    </div>
                    <button className="btn btn-danger-ghost" aria-label={`Delete ${w.itemName}`} onClick={() => removeWarranty(w)}>
                      <Trash2 size={15} />
                    </button>
                  </div>

                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>{w.notes}</p>

                  <div className="scheme-callout" style={{ flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', gap: 8 }}>
                      <span style={{ fontWeight: 600, color: 'var(--ink-primary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <BellRing size={14} color="var(--brand)" />
                        Auto-Assign {w.autoAssignDaysBefore}d before {formatShortDate(w.expiryDate)}
                      </span>
                      <span className={`badge ${w.autoAssignStatus === 'assigned' ? 'badge-whatsapp' : w.autoAssignEnabled ? 'badge-brand' : 'badge-neutral'}`}>
                        {w.autoAssignStatus === 'assigned' ? 'Trader Assigned ✓' : w.autoAssignEnabled ? 'Armed' : 'Paused'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                      <label style={{ fontSize: '0.78rem', fontWeight: 600, whiteSpace: 'nowrap' }} htmlFor={`trader-${w.id}`}>
                        Assigned Trader:
                      </label>
                      <select
                        id={`trader-${w.id}`}
                        className="select"
                        style={{ padding: '5px 8px', fontSize: '0.82rem' }}
                        value={w.assignedServiceId}
                        onChange={(e) => changeAssignedTrader(w, e.target.value)}
                      >
                        {services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.businessName} ({s.category})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="card-footer-actions">
                    <button className="btn btn-secondary btn-sm" onClick={() => toggleAutoAssign(w)}>
                      <ShieldCheck size={14} /> {w.autoAssignEnabled ? 'Pause Auto-Assign' : 'Arm Auto-Assign'}
                    </button>
                    <button
                      id={`auto-assign-now-${w.id}`}
                      className="btn btn-whatsapp btn-sm"
                      disabled={assigningId === w.id}
                      onClick={() => handleAutoAssignNow(w)}
                    >
                      <Wrench size={14} />
                      {assigningId === w.id
                        ? 'Dispatching...'
                        : w.autoAssignStatus === 'assigned'
                        ? 'Re-Dispatch Trader'
                        : 'Auto-Assign Trader Now'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {showScanModal && (
        <div className="modal-backdrop" onClick={() => setShowScanModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Mobile Warranty Scanner</h2>
                <p className="section-meta">Use your phone camera or receipt photo — or test an instant OCR scan preset</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowScanModal(false)}><X size={18} /></button>
            </div>

            <div
              style={{
                border: '1.5px dashed var(--brand)',
                background: 'var(--brand-soft)',
                borderRadius: 14,
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <label
                htmlFor="mobile-warranty-camera"
                className="btn btn-primary"
                style={{ width: 'fit-content', cursor: 'pointer' }}
              >
                <Camera size={16} /> Open Mobile Camera / Upload Receipt
              </label>
              <input
                id="mobile-warranty-camera"
                type="file"
                accept="image/*,.pdf"
                capture="environment"
                style={{ display: 'none' }}
                onChange={handleMobileFilePick}
              />
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                Or simulate a mobile scan right now:
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SCAN_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => applyScanPreset(p)}
                  >
                    <ScanLine size={13} /> {p.label}
                  </button>
                ))}
              </div>
              {scanStatus && (
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--brand-ink)' }}>
                  ✓ {scanStatus}
                </div>
              )}
            </div>

            <form className="form-grid" onSubmit={handleSaveWarranty}>
              <div className="form-field full">
                <label className="field-label" htmlFor="w-name">Appliance / Asset Name</label>
                <input id="w-name" className="input" required value={wName} onChange={(e) => setWName(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="w-brand">Brand</label>
                <input id="w-brand" className="input" value={wBrand} onChange={(e) => setWBrand(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="w-model">Model Number</label>
                <input id="w-model" className="input mono" value={wModel} onChange={(e) => setWModel(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="w-serial">Serial Number</label>
                <input id="w-serial" className="input mono" value={wSerial} onChange={(e) => setWSerial(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="w-exp">Warranty Expiry Date</label>
                <input id="w-exp" className="input" type="date" required value={wExpiry} onChange={(e) => setWExpiry(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="w-days">Auto-Assign Days Before Expiry</label>
                <input id="w-days" className="input" type="number" min="7" max="90" value={wDaysBefore} onChange={(e) => setWDaysBefore(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="w-srv">Auto-Assign Local Trader</label>
                <select id="w-srv" className="select" value={wServiceId} onChange={(e) => setWServiceId(e.target.value)}>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>{s.businessName}</option>
                  ))}
                </select>
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="w-notes">Notes</label>
                <textarea id="w-notes" className="textarea" value={wNotes} onChange={(e) => setWNotes(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowScanModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save &amp; Arm Auto-Assign</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showWorkModal && (
        <div className="modal-backdrop" onClick={() => setShowWorkModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Schedule House Work / Maintenance</h2>
                <p className="section-meta">Adds directly to your unified household calendar</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowWorkModal(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleAddHouseWork}>
              <div className="form-field full">
                <label className="field-label" htmlFor="hw-title">Task / Maintenance Work</label>
                <input id="hw-title" className="input" required placeholder="e.g. Chimney Sweep & Roof Flashing Check" value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="hw-cat">Area</label>
                <select id="hw-cat" className="select" value={hwCategory} onChange={(e) => setHwCategory(e.target.value)}>
                  <option>Maintenance</option>
                  <option>Heating</option>
                  <option>Exterior</option>
                  <option>Safety</option>
                  <option>Appliances</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="hw-date">Due Date</label>
                <input id="hw-date" className="input" type="date" value={hwDate} onChange={(e) => setHwDate(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="hw-freq">Recurrence</label>
                <input id="hw-freq" className="input" value={hwFreq} onChange={(e) => setHwFreq(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="hw-cost">Est. Cost (£)</label>
                <input id="hw-cost" className="input" type="number" min="0" value={hwCost} onChange={(e) => setHwCost(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="hw-assign">Assigned Household Member / Trader</label>
                <input id="hw-assign" className="input" value={hwAssigned} onChange={(e) => setHwAssigned(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowWorkModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Add to Calendar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
