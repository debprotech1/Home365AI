import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  Gift,
  GraduationCap,
  Heart,
  MapPin,
  MessageCircle,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, buildWhatsAppLink, formatGBP, formatShortDate } from '../lib/api';
import type {
  ChildAchievement,
  ChildProfile,
  ChildRewardOption,
  HomeTask,
  PortalEvent,
  TravelIdea,
} from '../types/portal';

interface FamilyEventsSectionProps {
  childrenList: ChildProfile[];
  childRewards: ChildRewardOption[];
  tasks: HomeTask[];
  events: PortalEvent[];
  travelIdeas: TravelIdea[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

export function FamilyEventsSection({
  childrenList,
  childRewards,
  tasks,
  events,
  travelIdeas,
  onRefresh,
  onToast,
}: FamilyEventsSectionProps) {
  const [subTab, setSubTab] = useState<'kids' | 'travel' | 'events'>('kids');
  const [taskFilter, setTaskFilter] = useState<'All' | 'Home' | 'Child'>('All');
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showChildModal, setShowChildModal] = useState(false);
  const [awardChild, setAwardChild] = useState<ChildProfile | null>(null);
  const [showTravelModal, setShowTravelModal] = useState(false);

  // Award Points form
  const [achType, setAchType] = useState<ChildAchievement['type']>('School Result');
  const [achTitle, setAchTitle] = useState('');
  const [achPoints, setAchPoints] = useState('10');

  // Travel Idea form
  const [trvTitle, setTrvTitle] = useState('');
  const [trvDest, setTrvDest] = useState('');
  const [trvBudget, setTrvBudget] = useState('520');
  const [trvSeason, setTrvSeason] = useState('Spring / Half-Term');
  const [trvDuration, setTrvDuration] = useState('3 nights');
  const [trvTip, setTrvTip] = useState('');

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('Maya');
  const [taskCategory, setTaskCategory] = useState<'Home' | 'Child'>('Child');
  const [taskDue, setTaskDue] = useState('2026-12-23');
  const [taskStars, setTaskStars] = useState('3');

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

  async function handleAwardPoints(e: FormEvent) {
    e.preventDefault();
    if (!awardChild) return;
    await apiRequest(`/api/children/${awardChild.id}/achievements`, {
      method: 'POST',
      body: JSON.stringify({
        type: achType,
        title: achTitle,
        points: Number(achPoints) || 5,
      }),
    });
    const who = awardChild.name;
    setAwardChild(null);
    setAchTitle('');
    await onRefresh();
    onToast(`Awarded +${achPoints} pts (${achType}) to ${who}!`);
  }

  async function handleRedeem(child: ChildProfile, reward: ChildRewardOption) {
    try {
      await apiRequest(`/api/children/${child.id}/redeem`, {
        method: 'POST',
        body: JSON.stringify({ rewardId: reward.id }),
      });
      await onRefresh();
      onToast(`${child.name} redeemed "${reward.title}" (-${reward.cost} pts)!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Not enough points yet.');
    }
  }

  async function toggleTravelSave(idea: TravelIdea) {
    await apiRequest(`/api/travel-ideas/${idea.id}/save`, { method: 'PATCH' });
    await onRefresh();
    onToast(idea.saved ? `Removed "${idea.title}" from bucket list.` : `Saved "${idea.title}" to Family Travel list.`);
  }

  async function handleAddTravel(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/travel-ideas', {
      method: 'POST',
      body: JSON.stringify({
        title: trvTitle,
        destination: trvDest,
        estimatedBudget: Number(trvBudget) || 450,
        bestSeason: trvSeason,
        duration: trvDuration,
        moneySavingTip: trvTip,
      }),
    });
    setShowTravelModal(false);
    setTrvTitle('');
    setTrvDest('');
    setTrvTip('');
    await onRefresh();
    onToast('Added new family travel idea.');
  }

  async function toggleTask(task: HomeTask) {
    await apiRequest(`/api/tasks/${task.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: !task.completed }),
    });
    await onRefresh();
    onToast(
      !task.completed && task.stars > 0
        ? `Completed! +${task.stars} reward points awarded to ${task.assignee}.`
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
          <h1 className="page-title">Kids Points, Home Management, Travel &amp; Events</h1>
          <p className="page-subtitle">
            Reward children’s tasks, activities, homework, and great school results with redeemable points — plus family travel ideas and local community events.
          </p>
        </div>
        <div className="header-actions">
          <button id="add-child-btn" className="btn btn-secondary" onClick={() => setShowChildModal(true)}>
            <Plus size={16} /> Add Child
          </button>
          <button id="add-travel-btn" className="btn btn-secondary" onClick={() => setShowTravelModal(true)}>
            <Compass size={16} /> Add Travel Idea
          </button>
          <button id="add-event-btn" className="btn btn-primary" onClick={() => setShowEventModal(true)}>
            <Calendar size={16} /> Create Event
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="segmented" role="tablist">
          <button
            id="subtab-kids-points"
            role="tab"
            aria-selected={subTab === 'kids'}
            className={`seg-btn ${subTab === 'kids' ? 'active' : ''}`}
            onClick={() => setSubTab('kids')}
          >
            <Trophy size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Kids Points, School &amp; Chores
          </button>
          <button
            id="subtab-family-travel"
            role="tab"
            aria-selected={subTab === 'travel'}
            className={`seg-btn ${subTab === 'travel' ? 'active' : ''}`}
            onClick={() => setSubTab('travel')}
          >
            <Compass size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Family Travel Ideas ({travelIdeas.length})
          </button>
          <button
            id="subtab-family-events"
            role="tab"
            aria-selected={subTab === 'events'}
            className={`seg-btn ${subTab === 'events' ? 'active' : ''}`}
            onClick={() => setSubTab('events')}
          >
            <Calendar size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
            Family &amp; Local Events ({events.length})
          </button>
        </div>
      </div>

      {subTab === 'kids' && (
        <>
          <section className="cards-grid-2">
            {childrenList.map((child) => {
              const achievements = child.achievements || [];
              const countByType = (t: ChildAchievement['type']) =>
                achievements.filter((a) => a.type === t).reduce((s, a) => s + a.points, 0);
              return (
                <article key={child.id} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div>
                      <h2 className="section-heading">{child.name}</h2>
                      <p className="section-meta">
                        <GraduationCap size={14} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                        Age {child.age} • {child.school} ({child.yearGroup})
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span className="badge badge-warm mono" style={{ fontSize: '0.84rem' }}>
                        <Award size={14} /> {child.rewardStars} pts
                      </span>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          setAwardChild(child);
                          setAchType('School Result');
                          setAchPoints('10');
                        }}
                      >
                        + Award Points
                      </button>
                    </div>
                  </div>

                  {/* Points Breakdown across 4 Pillars */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                    {(['Task', 'Activity', 'Homework', 'School Result'] as const).map((cat) => (
                      <div
                        key={`${child.id}-${cat}`}
                        style={{
                          background: 'var(--bg-subtle)',
                          borderRadius: 10,
                          padding: '8px 10px',
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--ink-tertiary)', textTransform: 'uppercase' }}>
                          {cat === 'School Result' ? 'School' : cat}
                        </div>
                        <div className="mono" style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--brand-ink)' }}>
                          {countByType(cat)} pts
                        </div>
                      </div>
                    ))}
                  </div>

                  <div
                    style={{
                      background: child.allergies.toLowerCase().includes('none') ? 'var(--bg-subtle)' : 'var(--warning-soft)',
                      color: child.allergies.toLowerCase().includes('none') ? 'var(--ink-secondary)' : 'var(--warning)',
                      padding: '8px 12px',
                      borderRadius: 10,
                      fontSize: '0.82rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <AlertTriangle size={14} />
                    <span><strong>Medical / Allergies:</strong> {child.allergies}</span>
                  </div>

                  <div>
                    <div className="field-label" style={{ marginBottom: 8 }}>Recent Points Earned (Tasks, Activities, Homework &amp; School Results)</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {achievements.slice(0, 4).map((ach) => (
                        <div
                          key={ach.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                            padding: '8px 10px',
                            borderRadius: 9,
                            background: 'var(--bg-subtle)',
                            fontSize: '0.84rem',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <span
                              className={`badge ${
                                ach.type === 'School Result'
                                  ? 'badge-brand'
                                  : ach.type === 'Homework'
                                  ? 'badge-tenant'
                                  : 'badge-neutral'
                              }`}
                            >
                              {ach.type}
                            </span>
                            <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {ach.title}
                            </span>
                          </div>
                          <span className="mono" style={{ fontWeight: 700, color: 'var(--accent-warm)', flexShrink: 0 }}>
                            +{ach.points} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="field-label" style={{ marginBottom: 8 }}>Redeem Points for Family Rewards</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {childRewards.map((rew) => {
                        const canAfford = child.rewardStars >= rew.cost;
                        return (
                          <button
                            key={`${child.id}-${rew.id}`}
                            type="button"
                            className={`btn btn-sm ${canAfford ? 'btn-secondary' : 'btn-ghost'}`}
                            disabled={!canAfford}
                            onClick={() => handleRedeem(child, rew)}
                          >
                            <Gift size={13} /> {rew.title.slice(0, 26)}... ({rew.cost} pts)
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="field-label" style={{ marginBottom: 6 }}>Weekly Clubs</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {child.clubs.map((c, idx) => (
                        <span key={`${child.id}-cl-${idx}`} className="spec-chip">
                          {c.day} {c.time}: {c.activity}
                        </span>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Home Chores &amp; Kids’ Daily Tasks</h2>
                <p className="section-meta">Ticking a child’s task automatically adds reward points to their profile</p>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <div className="segmented">
                  {(['All', 'Home', 'Child'] as const).map((tab) => (
                    <button key={tab} className={`seg-btn ${taskFilter === tab ? 'active' : ''}`} onClick={() => setTaskFilter(tab)}>
                      {tab}
                    </button>
                  ))}
                </div>
                <button id="add-task-btn" className="btn btn-primary btn-sm" onClick={() => setShowTaskModal(true)}>
                  <Plus size={14} /> Add Task
                </button>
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
                        {task.stars > 0 && <span className="badge badge-warm mono">+{task.stars} pts</span>}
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
        </>
      )}

      {subTab === 'travel' && (
        <section className="cards-grid-2">
          {travelIdeas.map((idea) => {
            const waShare = buildWhatsAppLink(
              '',
              `Family Travel Idea from Home365AI: ${idea.title} (${idea.destination}) — Est. budget ${formatGBP(idea.estimatedBudget)} for ${idea.duration}. Tip: ${idea.moneySavingTip}`
            );
            return (
              <article key={idea.id} className="media-card">
                <div className="media-frame">
                  <img src={idea.image} alt={idea.title} />
                  <div className="media-overlay-top">
                    <span className="badge badge-brand">{idea.region} • {idea.duration}</span>
                    <button
                      className={`icon-pill-btn ${idea.saved ? 'saved' : ''}`}
                      aria-label={idea.saved ? 'Remove from saved travel' : 'Save travel idea'}
                      onClick={() => toggleTravelSave(idea)}
                    >
                      <Heart size={16} fill={idea.saved ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                </div>
                <div className="media-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
                    <div className="price-tag mono">~{formatGBP(idea.estimatedBudget)}</div>
                    <span className="badge badge-neutral">{idea.bestSeason}</span>
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.06rem', fontWeight: 600 }}>{idea.title}</h2>
                    <div style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                      <MapPin size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                      {idea.destination} • {idea.travelTime}
                    </div>
                  </div>
                  <div className="spec-row">
                    <span className="spec-chip">{idea.kidAges}</span>
                    {idea.highlights.map((h, i) => (
                      <span key={`${idea.id}-hl-${i}`} className="spec-chip">{h}</span>
                    ))}
                  </div>
                  <div className="scheme-callout">
                    <Sparkles size={14} color="var(--accent-warm)" style={{ flexShrink: 0, marginTop: 2 }} />
                    <span><strong>Money-Saving Tip:</strong> {idea.moneySavingTip}</span>
                  </div>
                  <div className="card-footer-actions">
                    <span style={{ fontSize: '0.8rem', color: 'var(--ink-tertiary)' }}>
                      {idea.saved ? 'Saved to family bucket list' : 'Tap heart to save'}
                    </span>
                    <a className="btn btn-whatsapp-soft btn-sm" href={waShare} target="_blank" rel="noopener noreferrer">
                      <MessageCircle size={13} /> Share with Family
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {subTab === 'events' && (
        <section className="cards-grid-2">
          {events.map((evt) => {
            const shareWa = buildWhatsAppLink(
              '',
              `Join us at "${evt.title}" on ${formatShortDate(evt.date)} (${evt.time}) at ${evt.location}. Shared via Home365AI!`
            );
            return (
              <article key={evt.id} className="media-card">
                {evt.image && (
                  <div className="media-frame" style={{ aspectRatio: '16/9' }}>
                    <img src={evt.image} alt={evt.title} />
                  </div>
                )}
                <div className="media-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className={`badge ${evt.scope === 'Community' ? 'badge-warm' : 'badge-brand'}`}>{evt.scope}</span>
                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                      {formatShortDate(evt.date)}
                    </span>
                  </div>
                  <h2 style={{ fontSize: '1.05rem', fontWeight: 600 }}>{evt.title}</h2>
                  <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                    <Clock size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
                    {evt.time} • {evt.location} • <Users size={13} style={{ display: 'inline', verticalAlign: '-2px' }} /> {evt.attendees} attending
                  </div>
                  {evt.description && <p style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>{evt.description}</p>}
                  <div className="card-footer-actions">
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
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {awardChild && (
        <div className="modal-backdrop" onClick={() => setAwardChild(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Award Points to {awardChild.name}</h2>
                <p className="section-meta">Celebrate completed tasks, club activities, homework streaks, or good school results</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setAwardChild(null)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleAwardPoints}>
              <div className="form-field">
                <label className="field-label" htmlFor="ach-type">Achievement Category</label>
                <select
                  id="ach-type"
                  className="select"
                  value={achType}
                  onChange={(e) => setAchType(e.target.value as ChildAchievement['type'])}
                >
                  <option value="School Result">Good School Result / Certificate</option>
                  <option value="Homework">Homework &amp; Reading</option>
                  <option value="Activity">Club / Sport Activity</option>
                  <option value="Task">Home Task / Helping Out</option>
                </select>
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="ach-pts">Points Awarded</label>
                <input id="ach-pts" className="input mono" type="number" min="1" max="50" value={achPoints} onChange={(e) => setAchPoints(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="ach-title">What did {awardChild.name.split(' ')[0]} achieve?</label>
                <input
                  id="ach-title"
                  className="input"
                  required
                  placeholder="e.g. Full marks in Friday Maths quiz or 25m Swimming certificate"
                  value={achTitle}
                  onChange={(e) => setAchTitle(e.target.value)}
                />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setAwardChild(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">
                  <BookOpen size={15} /> Award +{achPoints} Points
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showTravelModal && (
        <div className="modal-backdrop" onClick={() => setShowTravelModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Add Family Travel Idea</h2>
                <p className="section-meta">Save kid-friendly trips with budget estimates and money-saving tips</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowTravelModal(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleAddTravel}>
              <div className="form-field full">
                <label className="field-label" htmlFor="trv-title">Trip Title</label>
                <input id="trv-title" className="input" required placeholder="e.g. Cotswolds Farm Stay & Steam Railway Weekend" value={trvTitle} onChange={(e) => setTrvTitle(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="trv-dest">Destination</label>
                <input id="trv-dest" className="input" required value={trvDest} onChange={(e) => setTrvDest(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="trv-budget">Est. Family Budget (£)</label>
                <input id="trv-budget" className="input" type="number" min="50" value={trvBudget} onChange={(e) => setTrvBudget(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="trv-dur">Duration</label>
                <input id="trv-dur" className="input" value={trvDuration} onChange={(e) => setTrvDuration(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="trv-season">Best Season</label>
                <input id="trv-season" className="input" value={trvSeason} onChange={(e) => setTrvSeason(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="trv-tip">Money-Saving Travel Tip</label>
                <textarea id="trv-tip" className="textarea" placeholder="Railcard savings, self-catering tips, free museums..." value={trvTip} onChange={(e) => setTrvTip(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowTravelModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Travel Idea</button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                <label className="field-label" htmlFor="task-stars">Reward Points (Kids)</label>
                <input id="task-stars" className="input" type="number" min="0" max="25" value={taskStars} onChange={(e) => setTaskStars(e.target.value)} />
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
                <p className="section-meta">Track school info, allergies, clubs, and reward points</p>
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
