import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  GraduationCap,
  MapPin,
  MessageCircle,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, buildWhatsAppLink, formatShortDate } from '../lib/api';
import type { ChildProfile, HomeTask, PortalEvent } from '../types/portal';

interface FamilyEventsSectionProps {
  childrenList: ChildProfile[];
  tasks: HomeTask[];
  events: PortalEvent[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function FamilyEventsSection({
  childrenList,
  tasks,
  events,
  onRefresh,
  onToast,
}: FamilyEventsSectionProps) {
  const [taskFilter, setTaskFilter] = useState<'All' | 'Home' | 'Child'>('All');
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showChildModal, setShowChildModal] = useState(false);

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('Maya');
  const [taskCategory, setTaskCategory] = useState<'Home' | 'Child'>('Child');
  const [taskDue, setTaskDue] = useState('2026-12-23');
  const [taskStars, setTaskStars] = useState('2');

  // Event form
  const [evtTitle, setEvtTitle] = useState('');
  const [evtDate, setEvtDate] = useState('2027-01-12');
  const [evtTime, setEvtTime] = useState('10:30 – 12:30');
  const [evtLocation, setEvtLocation] = useState('Richmond Green, TW9');
  const [evtScope, setEvtScope] = useState<'Family & Child' | 'Community'>('Community');
  const [evtDesc, setEvtDesc] = useState('');

  // Child form
  const [childName, setChildName] = useState('');
  const [childAge, setChildAge] = useState('8');
  const [childSchool, setChildSchool] = useState('Oakfield Primary School');
  const [childYear, setChildYear] = useState('Year 3');
  const [childAllergies, setChildAllergies] = useState('None recorded');
  const [childClub, setChildClub] = useState('');

  const visibleTasks =
    taskFilter === 'All' ? tasks : tasks.filter((t) => t.category === taskFilter);

  async function toggleTask(task: HomeTask) {
    await apiRequest(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !task.completed }),
    });
    await onRefresh();
    onToast(
      !task.completed && task.stars > 0
        ? `Completed! +${task.stars} reward stars awarded to ${task.assignee}.`
        : `Updated "${task.title}".`
    );
  }

  async function deleteTask(task: HomeTask) {
    await apiRequest(`/api/tasks/${task.id}`, { method: 'DELETE' });
    await onRefresh();
    onToast(`Removed task "${task.title}".`);
  }

  async function handleAddTask(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({
        title: taskTitle,
        assignee: taskAssignee,
        category: taskCategory,
        dueDate: taskDue,
        stars: taskCategory === 'Child' ? Number(taskStars) : 0,
      }),
    });
    setShowTaskModal(false);
    setTaskTitle('');
    await onRefresh();
    onToast('Added new household task.');
  }

  async function handleRsvp(event: PortalEvent, status: 'going' | 'interested' | 'none') {
    await apiRequest(`/api/events/${event.id}/rsvp`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    await onRefresh();
    onToast(`RSVP for "${event.title}" updated to ${status}.`);
  }

  async function handleAddEvent(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        title: evtTitle,
        date: evtDate,
        time: evtTime,
        location: evtLocation,
        scope: evtScope,
        description: evtDesc,
      }),
    });
    setShowEventModal(false);
    setEvtTitle('');
    setEvtDesc('');
    await onRefresh();
    onToast('New event added to calendar.');
  }

  async function handleAddChild(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/children', {
      method: 'POST',
      body: JSON.stringify({
        name: childName,
        age: Number(childAge),
        school: childSchool,
        yearGroup: childYear,
        allergies: childAllergies,
        club: childClub,
      }),
    });
    setShowChildModal(false);
    setChildName('');
    setChildClub('');
    await onRefresh();
    onToast(`Added ${childName}'s profile.`);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Home &amp; Child Management + Events</h1>
          <p className="page-subtitle">
            Keep school schedules, allergies, clubs, kids’ reward chores, household upkeep, and local community events synced in one hub.
          </p>
        </div>
        <div className="header-actions">
          <button id="add-child-btn" className="btn btn-secondary" onClick={() => setShowChildModal(true)}>
            <Plus size={16} /> Add Child Profile
          </button>
          <button id="add-task-btn" className="btn btn-secondary" onClick={() => setShowTaskModal(true)}>
            <Plus size={16} /> Add Task
          </button>
          <button id="add-event-btn" className="btn btn-primary" onClick={() => setShowEventModal(true)}>
            <Calendar size={16} /> Create Event
          </button>
        </div>
      </div>

      {/* Children Profiles */}
      <section className="cards-grid-2">
        {childrenList.map((child) => (
          <article key={child.id} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
              <div>
                <h2 className="section-heading">{child.name}</h2>
                <p className="section-meta">
                  <GraduationCap size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                  Age {child.age} • {child.school} ({child.yearGroup})
                </p>
              </div>
              <span className="badge badge-warm mono">
                <Award size={14} /> {child.rewardStars} stars
              </span>
            </div>

            <div
              style={{
                background: child.allergies.toLowerCase().includes('none') ? 'var(--bg-subtle)' : 'var(--warning-soft)',
                color: child.allergies.toLowerCase().includes('none') ? 'var(--ink-secondary)' : 'var(--warning)',
                padding: '9px 12px',
                borderRadius: 10,
                fontSize: '0.83rem',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <AlertTriangle size={15} />
              <span>
                <strong>Medical / Allergies:</strong> {child.allergies}
              </span>
            </div>

            <div>
              <div className="field-label" style={{ marginBottom: 8 }}>Weekly Clubs &amp; Activities</div>
              {child.clubs.length === 0 ? (
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-tertiary)' }}>No weekly clubs added yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {child.clubs.map((club, idx) => (
                    <div
                      key={`${child.id}-club-${idx}`}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 11px',
                        borderRadius: 9,
                        background: 'var(--bg-subtle)',
                        fontSize: '0.85rem',
                      }}
                    >
                      <span style={{ fontWeight: 600 }}>{club.activity}</span>
                      <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                        {club.day} • {club.time}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)', borderTop: '1px solid var(--border-hairline)', paddingTop: 10 }}>
              Emergency Contact: {child.emergencyContact}
            </div>
          </article>
        ))}
      </section>

      <div className="two-col">
        {/* Events Feed */}
        <section className="surface surface-pad">
          <div className="surface-header">
            <div>
              <h2 className="section-heading">Family &amp; Neighbourhood Events</h2>
              <p className="section-meta">RSVP to local socials, school briefings, and appointments</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {events.map((evt) => {
              const shareWa = buildWhatsAppLink(
                '',
                `Join us at "${evt.title}" on ${formatShortDate(evt.date)} (${evt.time}) at ${evt.location}. Shared via Home365AI!`
              );
              return (
                <article
                  key={evt.id}
                  style={{
                    border: '1px solid var(--border-hairline)',
                    borderRadius: 14,
                    overflow: 'hidden',
                    background: 'var(--bg-surface)',
                  }}
                >
                  {evt.image && (
                    <img
                      src={evt.image}
                      alt={evt.title}
                      style={{ width: '100%', height: 155, objectFit: 'cover' }}
                    />
                  )}
                  <div style={{ padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span className={`badge ${evt.scope === 'Community' ? 'badge-warm' : 'badge-brand'}`}>
                          {evt.scope}
                        </span>
                        <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                          {formatShortDate(evt.date)}
                        </span>
                      </div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Users size={13} /> {evt.attendees} attending
                      </span>
                    </div>

                    <h3 style={{ fontSize: '1.02rem', fontWeight: 600 }}>{evt.title}</h3>
                    <div style={{ display: 'flex', gap: 14, fontSize: '0.82rem', color: 'var(--ink-secondary)', flexWrap: 'wrap' }}>
                      <span><Clock size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />{evt.time}</span>
                      <span><MapPin size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />{evt.location}</span>
                    </div>
                    {evt.description && (
                      <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>{evt.description}</p>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingTop: 6 }}>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className={`btn btn-sm ${evt.rsvpStatus === 'going' ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => handleRsvp(evt, evt.rsvpStatus === 'going' ? 'none' : 'going')}
                        >
                          {evt.rsvpStatus === 'going' ? 'Going ✓' : 'RSVP Going'}
                        </button>
                        <button
                          className={`btn btn-sm ${evt.rsvpStatus === 'interested' ? 'btn-primary' : 'btn-ghost'}`}
                          onClick={() => handleRsvp(evt, evt.rsvpStatus === 'interested' ? 'none' : 'interested')}
                        >
                          Interested
                        </button>
                      </div>
                      <a className="btn btn-whatsapp-soft btn-sm" href={shareWa} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={13} /> Share on WhatsApp
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Home & Child Tasks */}
        <section className="surface surface-pad">
          <div className="surface-header">
            <div>
              <h2 className="section-heading">Home Chores &amp; Kids’ Tasks</h2>
              <p className="section-meta">Completing kids’ tasks awards stars automatically</p>
            </div>
            <div className="segmented">
              {(['All', 'Home', 'Child'] as const).map((tab) => (
                <button
                  key={tab}
                  className={`seg-btn ${taskFilter === tab ? 'active' : ''}`}
                  onClick={() => setTaskFilter(tab)}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="ledger-list">
            {visibleTasks.map((task) => (
              <div key={task.id} className="ledger-row">
                <button
                  type="button"
                  onClick={() => toggleTask(task)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 11,
                    textAlign: 'left',
                    padding: 0,
                    flex: 1,
                  }}
                >
                  {task.completed ? (
                    <CheckCircle2 size={20} color="var(--brand)" style={{ marginTop: 2, flexShrink: 0 }} />
                  ) : (
                    <Circle size={20} color="var(--border-strong)" style={{ marginTop: 2, flexShrink: 0 }} />
                  )}
                  <div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: '0.92rem',
                        textDecoration: task.completed ? 'line-through' : 'none',
                        color: task.completed ? 'var(--ink-tertiary)' : 'var(--ink-primary)',
                      }}
                    >
                      {task.title}
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
                      <span className="badge badge-neutral">{task.assignee}</span>
                      <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-tertiary)' }}>
                        Due {formatShortDate(task.dueDate)}
                      </span>
                      {task.stars > 0 && <span className="badge badge-warm mono">+{task.stars} ★</span>}
                    </div>
                  </div>
                </button>
                <button className="btn btn-danger-ghost" aria-label={`Delete ${task.title}`} onClick={() => deleteTask(task)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {showTaskModal && (
        <div className="modal-backdrop" onClick={() => setShowTaskModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Add Home or Child Task</h2>
                <p className="section-meta">Assign chores, homework, or maintenance reminders</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowTaskModal(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleAddTask}>
              <div className="form-field full">
                <label className="field-label" htmlFor="task-title">Task Description</label>
                <input id="task-title" className="input" required placeholder="e.g. Practise piano for 15 mins" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="task-cat">Category</label>
                <select id="task-cat" className="select" value={taskCategory} onChange={(e) => setTaskCategory(e.target.value as 'Home' | 'Child')}>
                  <option value="Child">Child</option>
                  <option value="Home">Home</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="task-assignee">Assignee</label>
                <input id="task-assignee" className="input" required value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="task-due">Due Date</label>
                <input id="task-due" className="input" type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="task-stars">Reward Stars (Kids)</label>
                <input id="task-stars" className="input" type="number" min="0" max="10" value={taskStars} onChange={(e) => setTaskStars(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowTaskModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Add Task</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEventModal && (
        <div className="modal-backdrop" onClick={() => setShowEventModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Create Family or Community Event</h2>
                <p className="section-meta">Share on the calendar and invite neighbours via WhatsApp</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowEventModal(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleAddEvent}>
              <div className="form-field full">
                <label className="field-label" htmlFor="evt-title">Event Title</label>
                <input id="evt-title" className="input" required value={evtTitle} onChange={(e) => setEvtTitle(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="evt-scope">Audience</label>
                <select id="evt-scope" className="select" value={evtScope} onChange={(e) => setEvtScope(e.target.value as 'Family & Child' | 'Community')}>
                  <option value="Community">Community</option>
                  <option value="Family & Child">Family &amp; Child</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="evt-date">Date</label>
                <input id="evt-date" className="input" type="date" value={evtDate} onChange={(e) => setEvtDate(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="evt-time">Time</label>
                <input id="evt-time" className="input" value={evtTime} onChange={(e) => setEvtTime(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="evt-loc">Location</label>
                <input id="evt-loc" className="input" value={evtLocation} onChange={(e) => setEvtLocation(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="evt-desc">Details</label>
                <textarea id="evt-desc" className="textarea" value={evtDesc} onChange={(e) => setEvtDesc(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowEventModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Event</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showChildModal && (
        <div className="modal-backdrop" onClick={() => setShowChildModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Add Child Profile</h2>
                <p className="section-meta">Track school info, allergies, and weekly clubs</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowChildModal(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleAddChild}>
              <div className="form-field">
                <label className="field-label" htmlFor="ch-name">Child’s Name</label>
                <input id="ch-name" className="input" required value={childName} onChange={(e) => setChildName(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="ch-age">Age</label>
                <input id="ch-age" className="input" type="number" min="0" max="18" value={childAge} onChange={(e) => setChildAge(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="ch-school">School / Nursery</label>
                <input id="ch-school" className="input" value={childSchool} onChange={(e) => setChildSchool(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="ch-year">Year Group</label>
                <input id="ch-year" className="input" value={childYear} onChange={(e) => setChildYear(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="ch-allergy">Allergies / Medical Notes</label>
                <input id="ch-allergy" className="input" value={childAllergies} onChange={(e) => setChildAllergies(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="ch-club">First Weekly Club (Optional)</label>
                <input id="ch-club" className="input" placeholder="e.g. Saturday Football 10:00" value={childClub} onChange={(e) => setChildClub(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowChildModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
