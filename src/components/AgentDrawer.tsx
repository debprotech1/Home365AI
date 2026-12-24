import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  ExternalLink,
  Send,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AgentRun, HouseholdProfile } from '../types/portal';

interface AgentDrawerProps {
  profile: HouseholdProfile;
  latestRun: AgentRun | null;
  onClose: () => void;
  onOpenFullStudio: () => void;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, link?: { label: string; href: string }) => void;
}

export function AgentDrawer({
  profile,
  latestRun,
  onClose,
  onOpenFullStudio,
  onRefresh,
  onToast,
}: AgentDrawerProps) {
  const [prompt, setPrompt] = useState('');
  const [running, setRunning] = useState(false);

  const quickPrompts =
    profile.userType === 'local_trader'
      ? [
          { label: 'Confirm pending customer jobs', missionId: 'trader_autopilot' },
          { label: 'Accept neighbour networking invites', missionId: 'social_connect' },
          { label: 'Publish local SEO area guide', missionId: 'publish_seo_guide' },
        ]
      : [
          { label: 'Auto-assign expiring boiler warranty', missionId: 'warranty_autopilot' },
          { label: 'Audit bills & apply top saving switch', missionId: 'savings_audit' },
          { label: 'Run UK PCN & MOT Fine Shield', missionId: 'fines_shield' },
          { label: 'Accept People Next Door invites', missionId: 'social_connect' },
        ];

  async function runTask(text: string, missionId?: string) {
    setRunning(true);
    try {
      const res = await apiRequest<{ run: AgentRun }>('/api/agent/run', {
        method: 'POST',
        body: JSON.stringify({ prompt: text, missionId }),
      });
      setPrompt('');
      await onRefresh();
      onToast(
        `Home Concierge completed ${res.run.steps.length} action(s).`,
        res.run.waLink ? { label: 'Open in WhatsApp', href: res.run.waLink } : undefined
      );
    } finally {
      setRunning(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) return;
    await runTask(prompt.trim());
  }

  return (
    <div className="modal-backdrop" style={{ placeItems: 'stretch', justifyItems: 'end', padding: 0 }} onClick={onClose}>
      <aside
        className="surface"
        style={{
          width: '100%',
          maxWidth: 440,
          height: '100vh',
          borderRadius: 0,
          padding: '24px 24px 28px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          overflowY: 'auto',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label="Home Concierge Drawer"
      >
        <div className="modal-header" style={{ paddingBottom: 14, borderBottom: '1px solid var(--border-hairline)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <div className="brand-crest" style={{ width: 34, height: 34 }}>
              <Compass size={16} />
            </div>
            <div>
              <h2 className="section-heading" style={{ fontSize: '1.14rem' }}>Home Concierge</h2>
              <p className="section-meta">Direct household task automation &amp; WhatsApp dispatch</p>
            </div>
          </div>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close Home Concierge">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <textarea
            id="drawer-agent-input"
            className="textarea"
            rows={3}
            placeholder='Instruct your concierge... e.g. "Award Maya 10 points for spelling test" or "Add broadband bill £29/mo"'
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <button id="drawer-agent-submit" type="submit" className="btn btn-primary" disabled={running}>
            <Send size={14} /> {running ? 'Processing Request...' : 'Run Concierge Task'}
          </button>
        </form>

        <div>
          <div className="field-label" style={{ marginBottom: 8 }}>Recommended Household Actions</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {quickPrompts.map((q) => (
              <button
                key={q.missionId}
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: 'space-between' }}
                disabled={running}
                onClick={() => runTask(q.label, q.missionId)}
              >
                <span>{q.label}</span>
                <ArrowRight size={13} color="var(--ink-tertiary)" />
              </button>
            ))}
          </div>
        </div>

        {latestRun && (
          <div
            style={{
              border: '1px solid var(--border-hairline)',
              borderRadius: 8,
              padding: '15px 16px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              background: 'var(--bg-subtle)',
            }}
          >
            <div style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--accent-warm)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              Latest Concierge Activity
            </div>
            <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>“{latestRun.prompt}”</div>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{latestRun.summary}</p>
            {latestRun.steps.map((s) => (
              <div key={s.id} style={{ display: 'flex', gap: 7, fontSize: '0.8rem', alignItems: 'flex-start' }}>
                <CheckCircle2 size={14} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
                <span><strong>{s.title}</strong> — {s.detail}</span>
              </div>
            ))}
            {latestRun.waLink && (
              <a className="btn btn-whatsapp-soft btn-sm" href={latestRun.waLink} target="_blank" rel="noopener noreferrer">
                Open WhatsApp Message <ExternalLink size={12} />
              </a>
            )}
          </div>
        )}

        <div style={{ marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--border-hairline)' }}>
          <button
            id="drawer-open-studio-btn"
            className="btn btn-secondary"
            style={{ width: '100%' }}
            onClick={() => {
              onClose();
              onOpenFullStudio();
            }}
          >
            Open Concierge &amp; Automation Studio <ArrowRight size={15} />
          </button>
        </div>
      </aside>
    </div>
  );
}
