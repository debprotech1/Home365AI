import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  Send,
  Sparkles,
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
        `AI Agent executed ${res.run.steps.length} tool(s).`,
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
          padding: '22px 22px 26px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          overflowY: 'auto',
          boxShadow: 'var(--shadow-lg)',
        }}
        onClick={(e) => e.stopPropagation()}
        aria-label="Quick AI Agent Drawer"
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-mark" style={{ width: 34, height: 34 }}>
              <Bot size={18} />
            </div>
            <div>
              <h2 className="section-heading" style={{ fontSize: '1.08rem' }}>Home365 AI Agent</h2>
              <p className="section-meta">Executes real tasks across your portal</p>
            </div>
          </div>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Close AI Agent">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <textarea
            id="drawer-agent-input"
            className="textarea"
            rows={3}
            placeholder='Ask the agent to act... e.g. "Award Maya 10 points for spelling test" or "Add broadband bill £29/mo"'
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <button id="drawer-agent-submit" type="submit" className="btn btn-primary" disabled={running}>
            <Send size={14} /> {running ? 'Running Tools...' : 'Execute Task with AI Agent'}
          </button>
        </form>

        <div>
          <div className="field-label" style={{ marginBottom: 8 }}>Quick Actions for Your Role</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
            {quickPrompts.map((q) => (
              <button
                key={q.missionId}
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ justifyContent: 'flex-start' }}
                disabled={running}
                onClick={() => runTask(q.label, q.missionId)}
              >
                <Sparkles size={13} color="var(--brand)" /> {q.label}
              </button>
            ))}
          </div>
        </div>

        {latestRun && (
          <div
            style={{
              border: '1px solid var(--border-hairline)',
              borderRadius: 14,
              padding: '14px 15px',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              background: 'var(--bg-subtle)',
            }}
          >
            <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--brand-ink)', textTransform: 'uppercase' }}>
              Latest Agent Action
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

        <div style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border-hairline)' }}>
          <button
            id="drawer-open-studio-btn"
            className="btn btn-secondary"
            style={{ width: '100%' }}
            onClick={() => {
              onClose();
              onOpenFullStudio();
            }}
          >
            Open Full AI Agent Command Centre <ArrowRight size={15} />
          </button>
        </div>
      </aside>
    </div>
  );
}
