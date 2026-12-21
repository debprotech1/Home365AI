import { useState, type FormEvent } from 'react';
import {
  CheckCheck,
  ExternalLink,
  MessageCircle,
  Plus,
  Send,
  Users,
  User,
  X,
} from 'lucide-react';
import { apiRequest, buildWhatsAppLink } from '../lib/api';
import type { WhatsAppContact, WhatsAppMessage, WhatsAppTemplate } from '../types/portal';

interface WhatsAppHubSectionProps {
  contacts: WhatsAppContact[];
  templates: WhatsAppTemplate[];
  messages: WhatsAppMessage[];
  modeLabel: string;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, link?: { label: string; href: string }) => void;
}

export function WhatsAppHubSection({
  contacts,
  templates,
  messages,
  modeLabel,
  onRefresh,
  onToast,
}: WhatsAppHubSectionProps) {
  const [selectedContactId, setSelectedContactId] = useState(contacts[0]?.id || '');
  const [customPhone, setCustomPhone] = useState(contacts[0]?.phone || '+447700900412');
  const [recipientName, setRecipientName] = useState(contacts[0]?.name || 'Patel-Morgan Family Group');
  const [category, setCategory] = useState('Family & Child');
  const [messageText, setMessageText] = useState(templates[0]?.body || '');
  const [sending, setSending] = useState(false);

  const [showContactModal, setShowContactModal] = useState(false);
  const [newContactName, setNewContactName] = useState('');
  const [newContactRole, setNewContactRole] = useState('Household Contact');
  const [newContactPhone, setNewContactPhone] = useState('+447700');
  const [newContactGroup, setNewContactGroup] = useState(false);

  function selectContact(contact: WhatsAppContact) {
    setSelectedContactId(contact.id);
    setRecipientName(contact.name);
    setCustomPhone(contact.phone);
  }

  function applyTemplate(tpl: WhatsAppTemplate) {
    setCategory(tpl.category);
    setMessageText(tpl.body);
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!messageText.trim() || !customPhone.trim()) return;
    setSending(true);
    try {
      const sent = await apiRequest<WhatsAppMessage>('/api/whatsapp/send', {
        method: 'POST',
        body: JSON.stringify({
          contactName: recipientName || customPhone,
          phone: customPhone,
          category,
          body: messageText,
        }),
      });
      await onRefresh();
      onToast(`WhatsApp message logged for ${sent.contactName}.`, {
        label: 'Launch WhatsApp',
        href: sent.waLink,
      });
    } finally {
      setSending(false);
    }
  }

  async function handleAddContact(e: FormEvent) {
    e.preventDefault();
    const created = await apiRequest<WhatsAppContact>('/api/whatsapp/contacts', {
      method: 'POST',
      body: JSON.stringify({
        name: newContactName,
        role: newContactRole,
        phone: newContactPhone,
        group: newContactGroup,
        tags: [newContactGroup ? 'Group' : 'Direct'],
      }),
    });
    setShowContactModal(false);
    setNewContactName('');
    setNewContactPhone('+447700');
    await onRefresh();
    selectContact(created);
    onToast(`Added ${created.name} to WhatsApp directory.`);
  }

  const liveWaUrl = buildWhatsAppLink(customPhone, messageText || 'Hello from Home365AI');

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">WhatsApp Communication Hub</h1>
          <p className="page-subtitle">
            Coordinate school runs, bill splits, car and house inquiries, tradesperson quotes, and neighbourhood alerts directly via WhatsApp.
          </p>
        </div>
        <div className="header-actions">
          <span className="badge badge-whatsapp">
            <MessageCircle size={14} /> {modeLabel}
          </span>
          <button id="add-wa-contact-btn" className="btn btn-secondary" onClick={() => setShowContactModal(true)}>
            <Plus size={16} /> Add Contact / Group
          </button>
        </div>
      </div>

      <div className="two-col">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Compose &amp; Dispatch</h2>
                <p className="section-meta">Pick a contact and template, preview the bubble, then log &amp; launch in WhatsApp</p>
              </div>
            </div>

            <form onSubmit={handleSend} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-grid">
                <div className="form-field">
                  <label className="field-label" htmlFor="wa-recipient-name">Recipient / Group Name</label>
                  <input
                    id="wa-recipient-name"
                    className="input"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label className="field-label" htmlFor="wa-recipient-phone">WhatsApp Number (+44...)</label>
                  <input
                    id="wa-recipient-phone"
                    className="input mono"
                    required
                    value={customPhone}
                    onChange={(e) => setCustomPhone(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <div className="field-label" style={{ marginBottom: 8 }}>Quick Message Templates</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {templates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => applyTemplate(tpl)}
                    >
                      {tpl.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-field">
                <label className="field-label" htmlFor="wa-body">Message Body</label>
                <textarea
                  id="wa-body"
                  className="textarea"
                  rows={4}
                  required
                  placeholder="Write your WhatsApp message..."
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                />
              </div>

              <div>
                <div className="field-label" style={{ marginBottom: 8 }}>Live WhatsApp Preview</div>
                <div className="wa-preview-canvas">
                  <div className="wa-bubble">
                    {messageText.trim() || 'Your WhatsApp message preview will appear here...'}
                    <div className="wa-bubble-meta">
                      <span>Just now</span>
                      <CheckCheck size={14} color="#53bdeb" />
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <a className="btn btn-whatsapp-soft" href={liveWaUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={15} /> Open Directly in WhatsApp
                </a>
                <button id="wa-send-btn" type="submit" className="btn btn-whatsapp" disabled={sending}>
                  <Send size={15} /> {sending ? 'Logging...' : 'Log Dispatch & Ready Link'}
                </button>
              </div>
            </form>
          </section>

          <section className="surface surface-pad">
            <div className="surface-header">
              <div>
                <h2 className="section-heading">Recent WhatsApp Dispatch Log</h2>
                <p className="section-meta">Every marketplace inquiry, tradesperson quote, and family alert in one timeline</p>
              </div>
              <span className="badge badge-neutral mono">{messages.length}</span>
            </div>

            <div className="ledger-list">
              {messages.map((msg) => (
                <div key={msg.id} className="ledger-row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600 }}>{msg.contactName}</span>
                      <span className="badge badge-neutral">{msg.category}</span>
                    </div>
                    <span className="badge badge-whatsapp">{msg.status}</span>
                  </div>
                  <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{msg.body}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--ink-tertiary)' }}>
                    <span className="mono">{msg.phone} • {new Date(msg.sentAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                    <a
                      href={msg.waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ color: 'var(--whatsapp)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      Open in WhatsApp <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="surface surface-pad">
          <div className="surface-header">
            <div>
              <h2 className="section-heading">Household &amp; Local Directory</h2>
              <p className="section-meta">Select a contact or group to pre-fill the composer</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {contacts.map((contact) => {
              const active = selectedContactId === contact.id;
              return (
                <button
                  key={contact.id}
                  type="button"
                  onClick={() => selectContact(contact)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    padding: '13px 14px',
                    borderRadius: 12,
                    border: `1px solid ${active ? 'var(--whatsapp)' : 'var(--border-hairline)'}`,
                    background: active ? 'var(--whatsapp-soft)' : 'var(--bg-surface)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      background: active ? 'var(--whatsapp)' : 'var(--bg-subtle)',
                      color: active ? '#fff' : 'var(--ink-secondary)',
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {contact.group ? <Users size={17} /> : <User size={17} />}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>{contact.name}</div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>{contact.role}</div>
                    <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)', marginTop: 4 }}>
                      {contact.phone}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {showContactModal && (
        <div className="modal-backdrop" onClick={() => setShowContactModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h2 className="section-heading">Add WhatsApp Contact or Group</h2>
                <p className="section-meta">Save family members, school groups, or trusted contractors</p>
              </div>
              <button className="btn btn-ghost" onClick={() => setShowContactModal(false)}>
                <X size={18} />
              </button>
            </div>
            <form className="form-grid" onSubmit={handleAddContact}>
              <div className="form-field full">
                <label className="field-label" htmlFor="wa-new-name">Name</label>
                <input id="wa-new-name" className="input" required value={newContactName} onChange={(e) => setNewContactName(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="wa-new-role">Role</label>
                <input id="wa-new-role" className="input" value={newContactRole} onChange={(e) => setNewContactRole(e.target.value)} />
              </div>
              <div className="form-field">
                <label className="field-label" htmlFor="wa-new-phone">WhatsApp Number</label>
                <input id="wa-new-phone" className="input mono" required value={newContactPhone} onChange={(e) => setNewContactPhone(e.target.value)} />
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <input
                  id="wa-new-group"
                  type="checkbox"
                  checked={newContactGroup}
                  onChange={(e) => setNewContactGroup(e.target.checked)}
                />
                <label htmlFor="wa-new-group" style={{ fontSize: '0.88rem' }}>This is a household or community group</label>
              </div>
              <div className="form-field full" style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowContactModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-whatsapp">Save Contact</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
