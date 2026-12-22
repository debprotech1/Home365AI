import { useState, type FormEvent } from 'react';
import {
  Check,
  MapPin,
  MessageCircle,
  Search,
  Send,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiRequest, buildWhatsAppLink } from '../lib/api';
import type { HouseholdProfile, NeighbourProfile, UserType } from '../types/portal';

interface NeighboursSectionProps {
  neighbours: NeighbourProfile[];
  profile: HouseholdProfile;
  onRefresh: () => Promise<void>;
  onOpenInviteFriends: () => void;
  onToast: (msg: string) => void;
}

const USER_TYPE_LABELS: Record<UserType, string> = {
  homeowner: 'Homeowner',
  tenant: 'Tenant / Renter',
  local_trader: 'Local Trader',
  community_host: 'Community Host',
  admin: 'Admin',
};

export function NeighboursSection({
  neighbours,
  profile,
  onRefresh,
  onOpenInviteFriends,
  onToast,
}: NeighboursSectionProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'incoming' | 'connected' | 'discover'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | UserType>('all');
  const [query, setQuery] = useState('');
  const [connectingTarget, setConnectingTarget] = useState<NeighbourProfile | null>(null);
  const [connectNote, setConnectNote] = useState('');
  const [showJoinModal, setShowJoinModal] = useState(false);

  // Join directory form
  const [myStreet, setMyStreet] = useState(profile.town);
  const [myRoleLabel, setMyRoleLabel] = useState('Friendly Local Household');
  const [myBio, setMyBio] = useState('');
  const [myInterests, setMyInterests] = useState('Coffee Mornings, School Carpool, Local Tips');

  const incomingRequests = neighbours.filter((n) => n.connectionStatus === 'incoming');
  const connectedList = neighbours.filter((n) => n.connectionStatus === 'connected');

  const filtered = neighbours.filter((n) => {
    if (statusFilter === 'incoming' && n.connectionStatus !== 'incoming' && n.connectionStatus !== 'outgoing') {
      return false;
    }
    if (statusFilter === 'connected' && n.connectionStatus !== 'connected') return false;
    if (statusFilter === 'discover' && n.connectionStatus !== 'none') return false;
    if (roleFilter !== 'all' && n.userType !== roleFilter) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        n.name.toLowerCase().includes(q) ||
        n.street.toLowerCase().includes(q) ||
        n.bio.toLowerCase().includes(q) ||
        n.interests.some((i) => i.toLowerCase().includes(q))
      );
    }
    return true;
  });

  async function respondToInvite(neighbour: NeighbourProfile, action: 'accept' | 'decline' | 'remove') {
    await apiRequest(`/api/neighbours/${neighbour.id}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    await onRefresh();
    if (action === 'accept') {
      onToast(`Connected with ${neighbour.name}! They’ve also been added to your WhatsApp directory.`);
    } else if (action === 'decline') {
      onToast(`Declined connection request from ${neighbour.name}.`);
    } else {
      onToast(`Removed ${neighbour.name} from connections.`);
    }
  }

  async function sendConnectionInvite(e: FormEvent) {
    e.preventDefault();
    if (!connectingTarget) return;
    await apiRequest(`/api/neighbours/${connectingTarget.id}/connect`, {
      method: 'POST',
      body: JSON.stringify({ note: connectNote }),
    });
    const name = connectingTarget.name;
    setConnectingTarget(null);
    setConnectNote('');
    await onRefresh();
    onToast(`Social networking invite sent to ${name}!`);
  }

  async function handleJoinDirectory(e: FormEvent) {
    e.preventDefault();
    await apiRequest('/api/neighbours', {
      method: 'POST',
      body: JSON.stringify({
        name: profile.memberName,
        street: myStreet,
        postcode: profile.postcode,
        userType: profile.userType || 'homeowner',
        roleLabel: myRoleLabel,
        bio: myBio,
        interests: myInterests,
        whatsapp: profile.whatsappNumber,
      }),
    });
    setShowJoinModal(false);
    setMyBio('');
    await onRefresh();
    onToast('Your household card is now live in People Next Door!');
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">People Next Door &amp; Local Networking</h1>
          <p className="page-subtitle">
            Meet verified homeowners, tenants, local traders, and parents near {profile.postcode} — send and accept social invites for school runs, coffee mornings, and local networking.
          </p>
        </div>
        <div className="header-actions">
          <button id="join-neighbours-btn" className="btn btn-secondary" onClick={() => setShowJoinModal(true)}>
            <Users size={16} /> Add My Street Card
          </button>
          <button id="invite-friends-from-neighbours" className="btn btn-primary" onClick={onOpenInviteFriends}>
            <UserPlus size={16} /> Invite a Friend to Home365AI
          </button>
        </div>
      </div>

      {/* Incoming Social & Networking Invites Banner */}
      {incomingRequests.length > 0 && (
        <section className="surface surface-pad" style={{ borderColor: 'var(--brand)', borderWidth: 1.5 }}>
          <div className="surface-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 className="section-heading">Incoming Social &amp; Networking Invites ({incomingRequests.length})</h2>
              <p className="section-meta">Accept neighbours nearby to unlock direct WhatsApp messaging and local group invites</p>
            </div>
          </div>

          <div className="cards-grid-2">
            {incomingRequests.map((req) => (
              <article
                key={`inc-${req.id}`}
                style={{
                  background: 'var(--brand-soft)',
                  border: '1px solid rgba(14, 90, 76, 0.22)',
                  borderRadius: 14,
                  padding: '15px 17px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.98rem' }}>{req.name}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                      <MapPin size={12} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 3 }} />
                      {req.street} • {req.distance}
                    </div>
                  </div>
                  <span className="badge badge-brand">{USER_TYPE_LABELS[req.userType]}</span>
                </div>
                <p style={{ fontSize: '0.86rem', color: 'var(--ink-primary)' }}>“{req.inviteNote}”</p>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    id={`accept-neighbour-${req.id}`}
                    className="btn btn-primary btn-sm"
                    onClick={() => respondToInvite(req, 'accept')}
                  >
                    <Check size={14} /> Accept Invite
                  </button>
                  <button
                    id={`decline-neighbour-${req.id}`}
                    className="btn btn-secondary btn-sm"
                    onClick={() => respondToInvite(req, 'decline')}
                  >
                    <X size={14} /> Decline
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="filter-bar">
        <div className="segmented">
          <button className={`seg-btn ${statusFilter === 'all' ? 'active' : ''}`} onClick={() => setStatusFilter('all')}>
            All Nearby ({neighbours.length})
          </button>
          <button className={`seg-btn ${statusFilter === 'connected' ? 'active' : ''}`} onClick={() => setStatusFilter('connected')}>
            My Network ({connectedList.length})
          </button>
          <button className={`seg-btn ${statusFilter === 'incoming' ? 'active' : ''}`} onClick={() => setStatusFilter('incoming')}>
            Pending ({neighbours.filter((n) => n.connectionStatus === 'incoming' || n.connectionStatus === 'outgoing').length})
          </button>
          <button className={`seg-btn ${statusFilter === 'discover' ? 'active' : ''}`} onClick={() => setStatusFilter('discover')}>
            Discover
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', flex: 1, justifyContent: 'flex-end' }}>
          <select
            className="select"
            style={{ width: 'auto', minWidth: 160 }}
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | UserType)}
          >
            <option value="all">All User Types</option>
            <option value="homeowner">Homeowners</option>
            <option value="tenant">Tenants / Renters</option>
            <option value="local_trader">Local Traders</option>
            <option value="community_host">Community Hosts</option>
          </select>
          <div className="search-input-wrap" style={{ maxWidth: 260 }}>
            <Search size={16} />
            <input
              className="input"
              placeholder="Search street, EV, book club..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="cards-grid-2">
        {filtered.map((nbr) => {
          const waChat = buildWhatsAppLink(
            nbr.whatsapp,
            `Hi ${nbr.name}, great connecting with you via Home365AI People Next Door!`
          );
          const roleBadgeClass =
            nbr.userType === 'local_trader'
              ? 'badge-warm'
              : nbr.userType === 'tenant'
              ? 'badge-tenant'
              : 'badge-brand';
          return (
            <article key={nbr.id} className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <div className="avatar-circle" style={{ width: 42, height: 42 }}>
                    {nbr.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div>
                    <h2 style={{ fontSize: '1.02rem', fontWeight: 600 }}>{nbr.name}</h2>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                      <MapPin size={12} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 3 }} />
                      {nbr.street} • {nbr.distance}
                    </div>
                  </div>
                </div>
                <span className={`badge ${roleBadgeClass}`}>{USER_TYPE_LABELS[nbr.userType]}</span>
              </div>

              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>{nbr.roleLabel}</div>
              <p style={{ fontSize: '0.87rem', color: 'var(--ink-secondary)' }}>{nbr.bio}</p>

              <div className="spec-row">
                {nbr.interests.map((tag, i) => (
                  <span key={`${nbr.id}-int-${i}`} className="spec-chip">
                    {tag}
                  </span>
                ))}
              </div>

              <div className="card-footer-actions">
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                  {nbr.mutualCount} mutual local connections
                </span>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {nbr.connectionStatus === 'connected' && (
                    <>
                      <span className="badge badge-brand">
                        <UserCheck size={12} /> Connected
                      </span>
                      <a className="btn btn-whatsapp btn-sm" href={waChat} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={13} /> WhatsApp
                      </a>
                    </>
                  )}
                  {nbr.connectionStatus === 'incoming' && (
                    <>
                      <button className="btn btn-primary btn-sm" onClick={() => respondToInvite(nbr, 'accept')}>
                        <Check size={13} /> Accept
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => respondToInvite(nbr, 'decline')}>
                        Decline
                      </button>
                    </>
                  )}
                  {nbr.connectionStatus === 'outgoing' && (
                    <span className="badge badge-warning">Invite Sent • Awaiting Accept</span>
                  )}
                  {nbr.connectionStatus === 'none' && (
                    <button
                      id={`connect-neighbour-${nbr.id}`}
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setConnectingTarget(nbr);
                        setConnectNote(
                          `Hi ${nbr.name}! We’re nearby in ${profile.postcode} and would love to connect for local social & networking on Home365AI.`
                        );
                      }}
                    >
                      <UserPlus size={13} /> Invite to Connect
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {connectingTarget && (
        <div className="modal-backdrop" onClick={() => setConnectingTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Send Networking Invite to {connectingTarget.name}</h2>
                <p className="section-meta">{connectingTarget.street} • {connectingTarget.roleLabel}</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setConnectingTarget(null)}><X size={18} /></button>
            </div>
            <form onSubmit={sendConnectionInvite} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-field">
                <label className="field-label" htmlFor="connect-note">Personal Intro Note</label>
                <textarea
                  id="connect-note"
                  className="textarea"
                  rows={3}
                  required
                  value={connectNote}
                  onChange={(e) => setConnectNote(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setConnectingTarget(null)}>Cancel</button>
                <button id="confirm-connect-btn" type="submit" className="btn btn-primary">
                  <Send size={14} /> Send Social Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showJoinModal && (
        <div className="modal-backdrop" onClick={() => setShowJoinModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Add Your Street Card to People Next Door</h2>
                <p className="section-meta">Let neighbours nearby discover your shared interests and connect</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowJoinModal(false)}><X size={18} /></button>
            </div>
            <form className="form-grid" onSubmit={handleJoinDirectory}>
              <div className="form-field">
                <label className="field-label" htmlFor="nbr-street">Street / Road</label>
                <input id="nbr-street" className="input" required value={myStreet} onChange={(e) => setMyStreet(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="nbr-role">Headline</label>
                <input id="nbr-role" className="input" required value={myRoleLabel} onChange={(e) => setMyRoleLabel(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="nbr-int">Interests (comma-separated)</label>
                <input id="nbr-int" className="input" value={myInterests} onChange={(e) => setMyInterests(e.target.value)} />
              </div>
              <div className="form-field full">
                <label className="field-label" htmlFor="nbr-bio">Short Neighbour Bio</label>
                <textarea id="nbr-bio" className="textarea" required value={myBio} onChange={(e) => setMyBio(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowJoinModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Publish Street Card</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
