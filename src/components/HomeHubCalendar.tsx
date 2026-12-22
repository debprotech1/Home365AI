import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Lock,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { apiRequest, formatGBP } from '../lib/api';
import type { PortalData, PortalTab } from '../types/portal';

interface HomeHubCalendarProps {
  data: PortalData;
  onNavigate: (tab: PortalTab) => void;
  onOpenLogin: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

type CalendarCategory = 'all' | 'bill' | 'task' | 'event' | 'service' | 'safety';

interface DigitalCalendarItem {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  subtitle: string;
  category: Exclude<CalendarCategory, 'all'>;
  badgeLabel: string;
  completed?: boolean;
  toggleEndpoint?: string;
  targetTab: PortalTab;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const CATEGORY_COLORS: Record<Exclude<CalendarCategory, 'all'>, { dot: string; bg: string; fg: string; label: string }> = {
  bill: { dot: '#c25e28', bg: '#fdf2ec', fg: '#9a4316', label: 'Bills' },
  task: { dot: '#0e5a4c', bg: '#e7f3ef', fg: '#0a463b', label: 'Tasks & Works' },
  event: { dot: '#635bff', bg: '#efeeff', fg: '#4338ca', label: 'Key Events' },
  service: { dot: '#1d4ed8', bg: '#eaf0fa', fg: '#1e40af', label: 'Service Visits' },
  safety: { dot: '#b91c1c', bg: '#fdecec', fg: '#991b1b', label: 'Warranties & Fines' },
};

function toIsoDate(year: number, monthIndex: number, day: number) {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function isIsoDate(val: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(val);
}

export function HomeHubCalendar({
  data,
  onNavigate,
  onOpenLogin,
  onRefresh,
  onToast,
}: HomeHubCalendarProps) {
  const isSignedIn = Boolean(data.currentUser);

  const allItems = useMemo<DigitalCalendarItem[]>(() => {
    const items: DigitalCalendarItem[] = [];

    for (const b of data.bills || []) {
      if (isIsoDate(b.dueDate)) {
        items.push({
          id: `bill-${b.id}`,
          date: b.dueDate,
          title: `${b.provider} (${formatGBP(b.monthlyAmount, true)})`,
          subtitle: `${b.category} • ${b.status === 'paid' ? 'Paid' : 'Due'}`,
          category: 'bill',
          badgeLabel: 'Bill',
          completed: b.status === 'paid',
          targetTab: 'bills',
        });
      }
    }
    for (const t of data.tasks || []) {
      if (isIsoDate(t.dueDate)) {
        items.push({
          id: `task-${t.id}`,
          date: t.dueDate,
          title: t.title,
          subtitle: `${t.category} Task • ${t.assignee}${t.stars ? ` • +${t.stars} pts` : ''}`,
          category: 'task',
          badgeLabel: t.category === 'Child' ? 'Kids Task' : 'Home Task',
          completed: t.completed,
          toggleEndpoint: `/api/tasks/${t.id}`,
          targetTab: 'family',
        });
      }
    }
    for (const hw of data.houseWorks || []) {
      if (isIsoDate(hw.dueDate)) {
        items.push({
          id: `hw-${hw.id}`,
          date: hw.dueDate,
          title: hw.title,
          subtitle: `House Work • ${hw.assignedTo} (${hw.frequency})`,
          category: 'task',
          badgeLabel: 'House Work',
          completed: hw.completed,
          toggleEndpoint: `/api/house-works/${hw.id}`,
          targetTab: 'calendar',
        });
      }
    }
    for (const evt of data.events || []) {
      if (isIsoDate(evt.date)) {
        items.push({
          id: `evt-${evt.id}`,
          date: evt.date,
          title: evt.title,
          subtitle: `${evt.time} • ${evt.location}`,
          category: 'event',
          badgeLabel: evt.scope === 'Community' ? 'Local Event' : 'Family Event',
          targetTab: 'family',
        });
      }
    }
    for (const bk of data.bookings || []) {
      if (isIsoDate(bk.preferredDate)) {
        items.push({
          id: `bk-${bk.id}`,
          date: bk.preferredDate,
          title: `${bk.businessName} Visit`,
          subtitle: `${bk.timeSlot} • ${bk.status}${bk.depositPaid ? ' • Deposit Paid' : ''}`,
          category: 'service',
          badgeLabel: 'Trader Visit',
          completed: bk.status === 'completed',
          targetTab: 'services',
        });
      }
    }
    for (const w of data.warranties || []) {
      if (isIsoDate(w.expiryDate)) {
        items.push({
          id: `war-${w.id}`,
          date: w.expiryDate,
          title: `Warranty Expiry: ${w.itemName}`,
          subtitle: `${w.brand} • Auto-assign: ${w.assignedBusinessName}`,
          category: 'safety',
          badgeLabel: 'Warranty',
          targetTab: 'calendar',
        });
      }
    }
    for (const f of data.fines || []) {
      if (isIsoDate(f.dueDate)) {
        items.push({
          id: `fine-${f.id}`,
          date: f.dueDate,
          title: f.title,
          subtitle: `${f.authority} • ${f.status === 'resolved' ? 'Resolved' : `£${f.amountAtRisk} at risk`}`,
          category: 'safety',
          badgeLabel: 'Fine Alert',
          completed: f.status === 'resolved',
          targetTab: 'alerts',
        });
      }
    }

    return items.sort((a, b) => a.date.localeCompare(b.date));
  }, [data]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const initialDate = useMemo(() => {
    const upcoming = allItems.find((i) => i.date >= todayIso);
    const ref = upcoming?.date || todayIso;
    const [y, m] = ref.split('-').map(Number);
    return { year: y || 2026, month: (m || 12) - 1, selected: ref };
  }, [allItems, todayIso]);

  const [viewYear, setViewYear] = useState(initialDate.year);
  const [viewMonth, setViewMonth] = useState(initialDate.month);
  const [selectedDate, setSelectedDate] = useState(initialDate.selected);
  const [categoryFilter, setCategoryFilter] = useState<CalendarCategory>('all');
  const [showAddForm, setShowAddForm] = useState(false);

  // Quick Add Task / Event Form
  const [newEntryType, setNewEntryType] = useState<'task' | 'house_work' | 'event'>('task');
  const [newTitle, setNewTitle] = useState('');
  const [newTimeOrAssignee, setNewTimeOrAssignee] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredItems = useMemo(
    () => (categoryFilter === 'all' ? allItems : allItems.filter((i) => i.category === categoryFilter)),
    [allItems, categoryFilter]
  );

  const itemsByDate = useMemo(() => {
    const map: Record<string, DigitalCalendarItem[]> = {};
    for (const item of filteredItems) {
      if (!map[item.date]) map[item.date] = [];
      map[item.date].push(item);
    }
    return map;
  }, [filteredItems]);

  // Build 42-cell (6-week) Mon-Sun grid
  const gridDays = useMemo(() => {
    const firstOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1));
    const jsDay = firstOfMonth.getUTCDay(); // 0=Sun..6=Sat
    const mondayOffset = (jsDay + 6) % 7;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const prevMonthDays = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();

    const cells: { iso: string; dayNum: number; inMonth: boolean }[] = [];
    for (let i = mondayOffset - 1; i >= 0; i -= 1) {
      const d = prevMonthDays - i;
      const dt = new Date(Date.UTC(viewYear, viewMonth - 1, d));
      cells.push({
        iso: toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()),
        dayNum: d,
        inMonth: false,
      });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ iso: toIsoDate(viewYear, viewMonth, d), dayNum: d, inMonth: true });
    }
    let nextDay = 1;
    while (cells.length < 42) {
      const dt = new Date(Date.UTC(viewYear, viewMonth + 1, nextDay));
      cells.push({
        iso: toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()),
        dayNum: nextDay,
        inMonth: false,
      });
      nextDay += 1;
    }
    return cells;
  }, [viewYear, viewMonth]);

  function stepMonth(delta: number) {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth());
  }

  function jumpToToday() {
    const [y, m] = todayIso.split('-').map(Number);
    setViewYear(y);
    setViewMonth(m - 1);
    setSelectedDate(todayIso);
  }

  async function toggleCompletion(item: DigitalCalendarItem) {
    if (!item.toggleEndpoint) return;
    await apiRequest(item.toggleEndpoint, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !item.completed }),
    });
    await onRefresh();
    onToast(item.completed ? `Re-opened "${item.title}".` : `Completed "${item.title}"!`);
  }

  async function handleQuickAdd(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setSaving(true);
    try {
      if (newEntryType === 'event') {
        await apiRequest('/api/events', {
          method: 'POST',
          body: JSON.stringify({
            title: newTitle.trim(),
            date: selectedDate,
            time: newTimeOrAssignee.trim() || '10:00 – 11:30',
            location: data.profile.town,
            scope: 'Family & Child',
          }),
        });
        onToast(`Added key event "${newTitle.trim()}" on ${selectedDate} (auto-indexed in sitemap.xml).`);
      } else if (newEntryType === 'house_work') {
        await apiRequest('/api/house-works', {
          method: 'POST',
          body: JSON.stringify({
            title: newTitle.trim(),
            category: 'Maintenance',
            dueDate: selectedDate,
            assignedTo: newTimeOrAssignee.trim() || data.profile.memberName,
            frequency: 'One-off',
          }),
        });
        onToast(`Scheduled house work "${newTitle.trim()}" for ${selectedDate}.`);
      } else {
        await apiRequest('/api/tasks', {
          method: 'POST',
          body: JSON.stringify({
            title: newTitle.trim(),
            assignee: newTimeOrAssignee.trim() || data.profile.memberName,
            category: 'Home',
            dueDate: selectedDate,
            stars: 5,
          }),
        });
        onToast(`Added task "${newTitle.trim()}" on ${selectedDate}.`);
      }
      setNewTitle('');
      setNewTimeOrAssignee('');
      setShowAddForm(false);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  }

  // Signed-out locked preview card (Digital Calendar activates after user login)
  if (!isSignedIn) {
    return (
      <section
        id="home-digital-calendar-gate"
        className="surface surface-pad"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 18,
          flexWrap: 'wrap',
          background: 'linear-gradient(135deg, var(--bg-surface) 0%, var(--brand-soft) 100%)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, maxWidth: 680 }}>
          <div className="brand-mark" style={{ flexShrink: 0 }}>
            <CalendarIcon size={20} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
              <h2 className="section-heading">Personal Digital Home Calendar</h2>
              <span className="badge badge-brand">
                <Lock size={11} /> Unlocks After Sign In
              </span>
            </div>
            <p className="section-meta" style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
              Sign in to view your live interactive monthly Digital Calendar combining all bills, home &amp; kids tasks, house works, vetted trader visits, warranty expiries, UK fine deadlines, and key family/local events in one grid.
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button id="overview-calendar-login-btn" className="btn btn-primary" onClick={onOpenLogin}>
            <Sparkles size={15} /> Sign In to Open Digital Calendar
          </button>
        </div>
      </section>
    );
  }

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const selectedDayItems = itemsByDate[selectedDate] || [];
  const monthItems = filteredItems.filter((i) => i.date.startsWith(monthPrefix));

  return (
    <section id="home-digital-calendar" className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="surface-header" style={{ marginBottom: 0 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 className="section-heading">Digital Home Calendar — Tasks &amp; Key Events</h2>
            <span className="badge badge-brand mono">{allItems.length} scheduled</span>
          </div>
          <p className="section-meta">
            All household bills, chores, kids tasks, trader visits, warranty expiries, fine deadlines, and key events for {data.currentUser?.name}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button id="dcal-add-btn" className="btn btn-primary btn-sm" onClick={() => setShowAddForm((v) => !v)}>
            {showAddForm ? <X size={14} /> : <Plus size={14} />}
            {showAddForm ? 'Close' : 'Add Task / Event'}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('calendar')}>
            Full Schedule <ArrowRight size={14} />
          </button>
        </div>
      </div>

      {/* Category filter pills + month switcher */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {(
            [
              ['all', 'All Items'],
              ['task', 'Tasks & Works'],
              ['event', 'Key Events'],
              ['bill', 'Bills'],
              ['service', 'Traders'],
              ['safety', 'Warranties & Fines'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`seg-btn ${categoryFilter === key ? 'active' : ''}`}
              style={{
                border: '1px solid var(--border-hairline)',
                background: categoryFilter === key ? 'var(--brand)' : 'var(--bg-subtle)',
                color: categoryFilter === key ? '#ffffff' : 'var(--ink-secondary)',
                padding: '5px 11px',
                borderRadius: 999,
                fontSize: '0.78rem',
              }}
              onClick={() => setCategoryFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button type="button" id="dcal-prev-month" className="btn btn-secondary btn-sm" onClick={() => stepMonth(-1)} aria-label="Previous month">
            <ChevronLeft size={15} />
          </button>
          <span className="mono" style={{ fontWeight: 700, fontSize: '0.92rem', minWidth: 136, textAlign: 'center' }}>
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
          <button type="button" id="dcal-next-month" className="btn btn-secondary btn-sm" onClick={() => stepMonth(1)} aria-label="Next month">
            <ChevronRight size={15} />
          </button>
          <button type="button" id="dcal-today-btn" className="btn btn-ghost btn-sm" onClick={jumpToToday}>
            Today
          </button>
        </div>
      </div>

      {/* Inline Quick Add Form */}
      {showAddForm && (
        <form
          onSubmit={handleQuickAdd}
          style={{
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-strong)',
            borderRadius: 12,
            padding: 14,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 10,
            alignItems: 'end',
          }}
        >
          <div className="form-field">
            <label className="field-label" htmlFor="dcal-type">Item Type</label>
            <select
              id="dcal-type"
              className="select"
              value={newEntryType}
              onChange={(e) => setNewEntryType(e.target.value as 'task' | 'house_work' | 'event')}
            >
              <option value="task">Home / Family Task</option>
              <option value="house_work">House Maintenance Work</option>
              <option value="event">Key Family / Local Event</option>
            </select>
          </div>
          <div className="form-field">
            <label className="field-label" htmlFor="dcal-title">Title</label>
            <input
              id="dcal-title"
              className="input"
              required
              placeholder={newEntryType === 'event' ? 'e.g. School Parents Evening' : 'e.g. Meter Reading & Loft Check'}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label className="field-label" htmlFor="dcal-meta">
              {newEntryType === 'event' ? 'Time Slot' : 'Assigned To'}
            </label>
            <input
              id="dcal-meta"
              className="input"
              placeholder={newEntryType === 'event' ? '18:00 – 19:30' : data.profile.memberName}
              value={newTimeOrAssignee}
              onChange={(e) => setNewTimeOrAssignee(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label className="field-label" htmlFor="dcal-date">Date</label>
            <input
              id="dcal-date"
              className="input mono"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
          <button id="dcal-save-btn" type="submit" className="btn btn-primary" disabled={saving}>
            <Plus size={15} /> {saving ? 'Saving...' : 'Add to Calendar'}
          </button>
        </form>
      )}

      {/* Digital Monthly Grid + Selected Day Agenda */}
      <div className="dcal-layout">
        <div>
          <div className="dcal-weekdays">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="dcal-weekday">{wd}</div>
            ))}
          </div>
          <div className="dcal-grid">
            {gridDays.map((cell) => {
              const dayItems = itemsByDate[cell.iso] || [];
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === todayIso;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={`dcal-cell ${cell.inMonth ? '' : 'outside'} ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
                  onClick={() => setSelectedDate(cell.iso)}
                >
                  <div className="dcal-day-head">
                    <span className="dcal-day-num mono">{cell.dayNum}</span>
                    {dayItems.length > 0 && (
                      <span className="dcal-count mono">{dayItems.length}</span>
                    )}
                  </div>
                  <div className="dcal-dots">
                    {dayItems.slice(0, 3).map((ev) => (
                      <span
                        key={ev.id}
                        className="dcal-pill"
                        style={{
                          background: CATEGORY_COLORS[ev.category].bg,
                          color: CATEGORY_COLORS[ev.category].fg,
                        }}
                        title={ev.title}
                      >
                        {ev.title}
                      </span>
                    ))}
                    {dayItems.length > 3 && (
                      <span className="dcal-more">+{dayItems.length - 3} more</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day & Month Agenda Panel */}
        <aside className="dcal-agenda" style={{ minWidth: 0, width: '100%' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--ink-tertiary)', fontWeight: 700 }}>
                Selected Day
              </div>
              <div className="mono" style={{ fontWeight: 700, fontSize: '1.05rem', marginTop: 2 }}>
                {selectedDate}
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowAddForm(true)}
            >
              <Plus size={13} /> Add Here
            </button>
          </div>

          {selectedDayItems.length === 0 ? (
            <div style={{ padding: '14px 12px', borderRadius: 10, background: 'var(--bg-surface)', border: '1px dashed var(--border-strong)', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              No tasks or events on <span className="mono">{selectedDate}</span>. Click <strong>Add Here</strong> to schedule one, or pick a highlighted date.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {selectedDayItems.map((ev) => {
                const palette = CATEGORY_COLORS[ev.category];
                return (
                  <div key={ev.id} className="dcal-agenda-card">
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, minWidth: 0, flex: '1 1 160px' }}>
                        {ev.toggleEndpoint ? (
                          <button
                            type="button"
                            onClick={() => toggleCompletion(ev)}
                            style={{ background: 'none', border: 'none', padding: 0, marginTop: 2, cursor: 'pointer', color: ev.completed ? 'var(--brand)' : 'var(--ink-tertiary)' }}
                            aria-label={`Toggle ${ev.title}`}
                          >
                            {ev.completed ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                          </button>
                        ) : (
                          <span style={{ width: 9, height: 9, borderRadius: 999, background: palette.dot, marginTop: 6, flexShrink: 0 }} />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', textDecoration: ev.completed ? 'line-through' : 'none', opacity: ev.completed ? 0.65 : 1, wordBreak: 'break-word' }}>
                            {ev.title}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                            {ev.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className="badge"
                        style={{ background: palette.bg, color: palette.fg, fontSize: '0.7rem', flexShrink: 0 }}
                      >
                        {ev.badgeLabel}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Month Highlights */}
          <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 12, marginTop: 4 }}>
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 8 }}>
              {MONTH_NAMES[viewMonth]} Highlights ({monthItems.length})
            </div>
            {monthItems.length === 0 ? (
              <p style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>No items scheduled in {MONTH_NAMES[viewMonth]}.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 190, overflowY: 'auto' }}>
                {monthItems.slice(0, 8).map((ev) => (
                  <button
                    key={`m-${ev.id}`}
                    type="button"
                    onClick={() => setSelectedDate(ev.date)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '7px 9px',
                      borderRadius: 8,
                      border: '1px solid var(--border-hairline)',
                      background: ev.date === selectedDate ? 'var(--brand-soft)' : 'var(--bg-surface)',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {ev.title}
                    </span>
                    <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-tertiary)', flexShrink: 0 }}>
                      {ev.date.slice(5)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
