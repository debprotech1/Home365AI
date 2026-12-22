import { AlertTriangle, MessageCircle, Phone, ShieldAlert, X } from 'lucide-react';
import { buildWhatsAppLink } from '../lib/api';
import type { EmergencyNumber, HouseholdProfile } from '../types/portal';

interface EmergencyNumbersModalProps {
  numbers: EmergencyNumber[];
  profile: HouseholdProfile;
  onClose: () => void;
}

export function EmergencyNumbersModal({ numbers, profile, onClose }: EmergencyNumbersModalProps) {
  const familyAlertHref = buildWhatsAppLink(
    '',
    `URGENT CHECK-IN from ${profile.memberName} (${profile.householdName}, ${profile.town} ${profile.postcode}). Please call or reply as soon as possible.`
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span className="badge badge-danger">
                <AlertTriangle size={12} /> UK 24/7 Emergency &amp; Urgent Help
              </span>
            </div>
            <h2 className="section-heading">UK Emergency Numbers ({profile.postcode})</h2>
            <p className="section-meta">
              Tap any number below on mobile to dial immediately. Save your postcode <strong className="mono">{profile.postcode}</strong> for call handlers.
            </p>
          </div>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close emergency numbers">
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {numbers.map((item) => {
            const isCritical = item.priority === 'critical';
            const isUrgent = item.priority === 'urgent';
            return (
              <div
                key={item.id}
                style={{
                  border: `1px solid ${isCritical ? 'rgba(184, 59, 59, 0.45)' : 'var(--border-hairline)'}`,
                  background: isCritical ? 'var(--danger-soft)' : isUrgent ? 'var(--warning-soft)' : 'var(--bg-subtle)',
                  borderRadius: 12,
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.94rem', color: isCritical ? 'var(--danger)' : 'var(--ink-primary)' }}>
                      {item.title}
                    </span>
                    <span className="badge badge-neutral">{item.category}</span>
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                    {item.whenToCall}
                  </p>
                </div>
                <a
                  href={item.dialHref}
                  className={`btn btn-sm ${isCritical ? '' : 'btn-primary'}`}
                  style={
                    isCritical
                      ? { background: '#b83b3b', color: '#ffffff', minWidth: 112 }
                      : { minWidth: 112 }
                  }
                >
                  <Phone size={14} /> <span className="mono">{item.number}</span>
                </a>
              </div>
            );
          })}
        </div>

        <div
          style={{
            borderTop: '1px solid var(--border-hairline)',
            paddingTop: 14,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <ShieldAlert size={14} color="var(--danger)" /> Home Address Postcode: <strong className="mono">{profile.postcode}</strong>
          </span>
          <a
            href={familyAlertHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-whatsapp btn-sm"
          >
            <MessageCircle size={14} /> Alert Family on WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
