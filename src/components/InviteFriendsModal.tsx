import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Gift,
  MessageCircle,
  Send,
  Share2,
  UserPlus,
  X,
} from 'lucide-react';
import { apiRequest, buildWhatsAppLink, formatShortDate } from '../lib/api';
import type { FriendInvite, HouseholdProfile, UserType } from '../types/portal';

interface InviteFriendsModalProps {
  profile: HouseholdProfile;
  invites: FriendInvite[];
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, link?: { label: string; href: string }) => void;
}

export function InviteFriendsModal({
  profile,
  invites,
  onClose,
  onRefresh,
  onToast,
}: InviteFriendsModalProps) {
  const [friendName, setFriendName] = useState('');
  const [contact, setContact] = useState('');
  const [suggestedRole, setSuggestedRole] = useState<UserType>('homeowner');
  const [note, setNote] = useState(
    `Join me on Home365AI (${profile.town}) — great for UK bill savings, trusted local traders, deals, and connecting with neighbours!`
  );
  const [copied, setCopied] = useState(false);
  const [sending, setSending] = useState(false);

  const referralCode = `${profile.memberName.split(' ')[0].toUpperCase()}-${profile.postcode.split(' ')[0] || 'UK'}`;
  const referralUrl = `${window.location.origin}/?ref=${encodeURIComponent(referralCode)}`;
  const joinedCount = invites.filter((i) => i.status === 'joined').length;
  const pct = Math.min(100, Math.round((joinedCount / 3) * 100));

  function copyReferral() {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(referralUrl).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
    onToast('Personal Home365AI invite link copied!');
  }

  async function handleSendInvite(e: FormEvent) {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiRequest<{ invite: FriendInvite; waLink: string }>('/api/invites', {
        method: 'POST',
        body: JSON.stringify({
          friendName,
          contact,
          suggestedRole,
          note: `${note} Sign up free: ${referralUrl}`,
        }),
      });
      setFriendName('');
      setContact('');
      await onRefresh();
      onToast(`Invite sent to ${res.invite.friendName}!`, {
        label: 'Send via WhatsApp',
        href: res.waLink,
      });
    } finally {
      setSending(false);
    }
  }

  const genericWaShare = buildWhatsAppLink(
    '',
    `Hey! I’m using Home365AI for household bill savings, local tradespeople, family travel & our street network. Join free with my invite link: ${referralUrl}`
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="section-heading">Invite Friends &amp; Neighbours to Home365AI</h2>
            <p className="section-meta">Share your personal invite link or invite a friend directly via WhatsApp or email</p>
          </div>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {/* Referral Perk Progress */}
        <div className="scheme-callout" style={{ flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 600, color: 'var(--ink-primary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Gift size={15} color="var(--brand)" />
              Invite 3 friends to unlock 1 month of Home365 Plus free
            </span>
            <span className="mono badge badge-brand">{joinedCount}/3 joined</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        {/* Copy Referral Link */}
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <input className="input mono" readOnly value={referralUrl} style={{ flex: 1, fontSize: '0.82rem' }} />
          <button type="button" className="btn btn-secondary btn-sm" onClick={copyReferral}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy Link'}
          </button>
          <a className="btn btn-whatsapp btn-sm" href={genericWaShare} target="_blank" rel="noopener noreferrer">
            <Share2 size={14} /> Share on WhatsApp
          </a>
        </div>

        <form className="form-grid" onSubmit={handleSendInvite}>
          <div className="form-field">
            <label className="field-label" htmlFor="inv-name">Friend’s Name</label>
            <input
              id="inv-name"
              className="input"
              required
              placeholder="e.g. Liam Patel"
              value={friendName}
              onChange={(e) => setFriendName(e.target.value)}
            />
          </div>
          <div className="form-field">
            <label className="field-label" htmlFor="inv-contact">WhatsApp Number or Email</label>
            <input
              id="inv-contact"
              className="input"
              required
              placeholder="+447700... or email"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
            />
          </div>
          <div className="form-field full">
            <label className="field-label" htmlFor="inv-role">Suggested Account Type</label>
            <select
              id="inv-role"
              className="select"
              value={suggestedRole}
              onChange={(e) => setSuggestedRole(e.target.value as UserType)}
            >
              <option value="homeowner">Homeowner</option>
              <option value="tenant">Tenant / Renter</option>
              <option value="local_trader">Local Trader / Service Provider</option>
              <option value="community_host">Community Organiser / Parent</option>
            </select>
          </div>
          <div className="form-field full">
            <label className="field-label" htmlFor="inv-note">Personal Message</label>
            <textarea id="inv-note" className="textarea" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
            <button id="send-friend-invite-btn" type="submit" className="btn btn-primary" disabled={sending}>
              <Send size={14} /> {sending ? 'Sending...' : 'Send Invite'}
            </button>
          </div>
        </form>

        {invites.length > 0 && (
          <div style={{ borderTop: '1px solid var(--border-hairline)', paddingTop: 14 }}>
            <div className="field-label" style={{ marginBottom: 8 }}>Recent Invitations ({invites.length})</div>
            <div className="ledger-list">
              {invites.slice(0, 4).map((inv) => {
                const wa = buildWhatsAppLink(inv.contact.includes('@') ? '' : inv.contact, inv.note);
                return (
                  <div key={inv.id} className="ledger-row" style={{ padding: '10px 0' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                        <UserPlus size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                        {inv.friendName}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                        {inv.contact} • {formatShortDate(inv.sentAt)}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span className={`badge ${inv.status === 'joined' ? 'badge-brand' : 'badge-neutral'}`}>
                        {inv.status === 'joined' ? 'Joined ✓' : 'Invited'}
                      </span>
                      <a className="btn btn-whatsapp-soft btn-sm" href={wa} target="_blank" rel="noopener noreferrer">
                        <MessageCircle size={12} /> WhatsApp
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
