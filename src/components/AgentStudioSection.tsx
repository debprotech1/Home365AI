import { useState, type FormEvent } from 'react';
import {
  Bot,
  CheckCircle2,
  ExternalLink,
  Play,
  Send,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AgentRule, AgentRun, HouseholdProfile, UserType } from '../types/portal';

interface AgentStudioSectionProps {
  profile: HouseholdProfile;
  rules: AgentRule[];
  runs: AgentRun[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string, link?: { label: string; href: string }) => void;
}

interface QuickMission {
  id: string;
  label: string;
  prompt: string;
  roleTag: string;
}

const MISSIONS_BY_ROLE: Record<UserType, QuickMission[]> = {
  member: [
    {
      id: 'warranty_autopilot',
      label: 'Auto-Assign Expiring Warranty to Local Trader',
      prompt: 'Scan expiring home warranties, auto-assign the matched local trader, book the calendar slot, and draft WhatsApp.',
      roleTag: 'Home Member',
    },
    {
      id: 'savings_audit',
      label: 'Audit Bills, Apply Best Switch & Claim Voucher',
      prompt: 'Audit my household bills, apply the top yearly saving switch, and claim the best eligible voucher.',
      roleTag: 'Savings',
    },
    {
      id: 'fines_shield',
      label: 'Run UK Fines & 14-Day PCN Shield',
      prompt: 'Check urgent PCN, Dartford Crossing, MOT & compliance deadlines and queue WhatsApp reminders.',
      roleTag: 'Fines Shield',
    },
    {
      id: 'social_connect',
      label: 'Accept People Next Door Networking Invites',
      prompt: 'Accept my incoming People Next Door neighbour invites and sync them to WhatsApp.',
      roleTag: 'Social',
    },
    {
      id: 'travel_plan',
      label: 'Plan Budget UK Family Getaway + Railcard Tip',
      prompt: 'Plan our next kid-friendly UK family holiday stacked with active vouchers.',
      roleTag: 'Family Travel',
    },
  ],
  homeowner: [
    {
      id: 'warranty_autopilot',
      label: 'Auto-Assign Expiring Warranty to Local Trader',
      prompt: 'Scan expiring home warranties, auto-assign the matched local trader, book the calendar slot, and draft WhatsApp.',
      roleTag: 'Homeowner',
    },
    {
      id: 'savings_audit',
      label: 'Audit Bills, Apply Best Switch & Claim Voucher',
      prompt: 'Audit my Homeowner bills, apply the top yearly saving switch, and claim the best eligible voucher.',
      roleTag: 'Savings',
    },
    {
      id: 'fines_shield',
      label: 'Run UK Fines & 14-Day PCN Shield',
      prompt: 'Check urgent PCN, Dartford Crossing, MOT & compliance deadlines and queue WhatsApp reminders.',
      roleTag: 'Fines Shield',
    },
    {
      id: 'social_connect',
      label: 'Accept People Next Door Networking Invites',
      prompt: 'Accept my incoming People Next Door neighbour invites and sync them to WhatsApp.',
      roleTag: 'Social',
    },
    {
      id: 'travel_plan',
      label: 'Plan Budget UK Family Getaway + Railcard Tip',
      prompt: 'Plan our next kid-friendly UK family holiday stacked with active vouchers.',
      roleTag: 'Family Travel',
    },
  ],
  tenant: [
    {
      id: 'savings_audit',
      label: 'Run Tenant Savings Audit & Claim Free Vouchers',
      prompt: 'Audit my Tenant bills, water meter & broadband options, and claim top free vouchers.',
      roleTag: 'Tenant',
    },
    {
      id: 'fines_shield',
      label: 'Check PCN, ULEZ & MOT Fine Deadlines',
      prompt: 'Check my active fines and compliance deadlines and create urgent reminders.',
      roleTag: 'Fines Shield',
    },
    {
      id: 'social_connect',
      label: 'Accept & Connect with People Next Door',
      prompt: 'Accept incoming neighbour invites and grow my local TW9 network.',
      roleTag: 'Social',
    },
    {
      id: 'book_service_action',
      label: 'Book Eco Deep Clean or Vetted Local Pro',
      prompt: 'Book SparkleHome Eco Cleaning for an apartment refresh next week.',
      roleTag: 'Services',
    },
  ],
  local_trader: [
    {
      id: 'trader_autopilot',
      label: 'Confirm Pending Customer & Warranty Jobs',
      prompt: 'Confirm all pending homeowner & pre-expiry warranty bookings and verify my trade listings are active.',
      roleTag: 'Local Trader',
    },
    {
      id: 'social_connect',
      label: 'Accept Neighbour Networking Requests',
      prompt: 'Accept incoming local neighbour networking invites to grow referrals.',
      roleTag: 'Networking',
    },
    {
      id: 'publish_seo_guide',
      label: 'Publish Local SEO/GEO Area Briefing',
      prompt: 'Publish a fresh SEO/GEO local home maintenance & savings briefing for my postcode.',
      roleTag: 'SEO Growth',
    },
    {
      id: 'whatsapp_dispatch',
      label: 'Prepare Customer Availability WhatsApp Update',
      prompt: 'Draft a polite weekly trade availability and winter boiler service check-in for WhatsApp.',
      roleTag: 'WhatsApp',
    },
  ],
  community_host: [
    {
      id: 'publish_seo_guide',
      label: 'Publish Weekly SEO/GEO Local Briefing',
      prompt: 'Generate and publish an indexable weekly local safety, events & savings guide.',
      roleTag: 'Community Host',
    },
    {
      id: 'family_planner',
      label: 'Compile Family Schedule & Kids Points Digest',
      prompt: 'Compile kids points, open chores, and upcoming community events into a WhatsApp digest.',
      roleTag: 'Family & Events',
    },
    {
      id: 'social_connect',
      label: 'Accept People Next Door Invites',
      prompt: 'Accept all incoming neighbour invites and add them to our local directory.',
      roleTag: 'Social',
    },
    {
      id: 'fines_shield',
      label: 'Check Household & School Run Fine Deadlines',
      prompt: 'Scan PCN, MOT, and local compliance deadlines and queue reminders.',
      roleTag: 'Safety',
    },
  ],
  admin: [
    {
      id: 'publish_seo_guide',
      label: 'Publish Weekly SEO/GEO Portal Briefing',
      prompt: 'Generate and publish an indexable weekly local safety, events & savings guide.',
      roleTag: 'Admin CMS',
    },
    {
      id: 'trader_autopilot',
      label: 'Audit & Confirm Pending Trader Bookings',
      prompt: 'Confirm all pending homeowner & pre-expiry warranty bookings across the platform.',
      roleTag: 'Operations',
    },
    {
      id: 'fines_shield',
      label: 'Run Platform Compliance & Safety Check',
      prompt: 'Audit active local alerts and compliance deadlines.',
      roleTag: 'Safety',
    },
  ],
};

const ROLE_LABELS: Record<UserType, string> = {
  member: 'Home Member',
  homeowner: 'Home Member',
  tenant: 'Home Member',
  local_trader: 'Local Trader',
  community_host: 'Home Member',
  admin: 'Admin',
};

export function AgentStudioSection({
  profile,
  rules,
  runs,
  onRefresh,
  onToast,
}: AgentStudioSectionProps) {
  const [prompt, setPrompt] = useState('');
  const [running, setRunning] = useState(false);
  const [autopilotRunning, setAutopilotRunning] = useState(false);

  const role: UserType = profile.userType || profile.residencyType || 'homeowner';
  const missions = MISSIONS_BY_ROLE[role] || MISSIONS_BY_ROLE.homeowner;
  const activeRoleRules = rules.filter((r) => r.audience === 'all' || r.audience === role);

  async function executeMission(text: string, missionId?: string) {
    setRunning(true);
    try {
      const res = await apiRequest<{ run: AgentRun }>('/api/agent/run', {
        method: 'POST',
        body: JSON.stringify({ prompt: text, missionId }),
      });
      setPrompt('');
      await onRefresh();
      onToast(
        `AI Agent completed ${res.run.steps.length} tool step(s).`,
        res.run.waLink ? { label: 'Open in WhatsApp', href: res.run.waLink } : undefined
      );
    } finally {
      setRunning(false);
    }
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (!prompt.trim()) return;
    await executeMission(prompt.trim());
  }

  async function toggleRule(rule: AgentRule) {
    await apiRequest(`/api/agent/rules/${rule.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled: !rule.enabled }),
    });
    await onRefresh();
    onToast(`${rule.name} ${rule.enabled ? 'paused' : 'enabled'}.`);
  }

  async function runAutopilotNow() {
    setAutopilotRunning(true);
    try {
      const res = await apiRequest<{ executedCount: number }>('/api/agent/autopilot', {
        method: 'POST',
      });
      await onRefresh();
      onToast(`Autopilot ran ${res.executedCount} active automation(s) for ${ROLE_LABELS[role]}!`);
    } finally {
      setAutopilotRunning(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            <span className="badge badge-brand">
              <Bot size={13} /> Role-Aware AI Agent ({ROLE_LABELS[role]})
            </span>
            <span className="badge badge-neutral">Real Multi-Tool Execution</span>
          </div>
          <h1 className="page-title">Home365 AI Agent Command Centre</h1>
          <p className="page-subtitle">
            Delegate real tasks to your AI Agent — it reads your live bills, warranties, fines, bookings, kids’ points, and People Next Door invites, executes actions directly in the portal, and logs every step.
          </p>
        </div>
        <div className="header-actions">
          <button
            id="run-autopilot-btn"
            className="btn btn-primary"
            disabled={autopilotRunning}
            onClick={runAutopilotNow}
          >
            <Zap size={16} /> {autopilotRunning ? 'Running Autopilot...' : 'Run All Active Automations'}
          </button>
        </div>
      </div>

      {/* Natural Language Command Bar */}
      <section className="surface surface-pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <form onSubmit={handleFormSubmit} style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            id="agent-command-input"
            className="input"
            style={{ flex: 1, minWidth: 260, fontSize: '0.96rem', padding: '11px 14px' }}
            placeholder='Tell the AI Agent what to do... e.g. "Award Maya 10 points for her 10/10 Maths test" or "Book an EV electrician"'
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <button id="agent-run-btn" type="submit" className="btn btn-primary" disabled={running}>
            <Send size={15} /> {running ? 'Executing Tools...' : 'Run AI Agent'}
          </button>
        </form>

        <div>
          <div className="field-label" style={{ marginBottom: 8 }}>
            1-Click Missions Tailored for {ROLE_LABELS[role]}s
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {missions.map((m) => (
              <button
                key={m.id}
                id={`mission-${m.id}`}
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={running}
                onClick={() => executeMission(m.prompt, m.id)}
              >
                <Sparkles size={13} color="var(--brand)" /> {m.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="two-col">
        {/* Live Agent Execution Trace & History */}
        <section className="surface surface-pad">
          <div className="surface-header">
            <div>
              <h2 className="section-heading">Agent Execution Trace &amp; Activity Log</h2>
              <p className="section-meta">Every tool executed on your behalf with transparent outcomes</p>
            </div>
            <span className="badge badge-neutral mono">{runs.length} runs</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {runs.map((run) => (
              <article
                key={run.id}
                style={{
                  border: '1px solid var(--border-hairline)',
                  borderRadius: 14,
                  padding: '16px 18px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 11,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="badge badge-brand">{ROLE_LABELS[run.userType] || run.userType}</span>
                    {run.mutated && <span className="badge badge-whatsapp">Portal Updated ✓</span>}
                  </div>
                  <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-tertiary)' }}>
                    {new Date(run.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                  </span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>“{run.prompt}”</div>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>{run.summary}</p>

                <div className="checklist-stack">
                  {run.steps.map((step) => (
                    <div
                      key={step.id}
                      style={{
                        background: 'var(--bg-subtle)',
                        borderRadius: 10,
                        padding: '9px 12px',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 9,
                        fontSize: '0.83rem',
                      }}
                    >
                      <CheckCircle2 size={15} color="var(--brand)" style={{ flexShrink: 0, marginTop: 2 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600 }}>{step.title}</span>
                          <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-tertiary)' }}>
                            <Terminal size={11} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 3 }} />
                            {step.tool}
                          </span>
                        </div>
                        <div style={{ color: 'var(--ink-secondary)', marginTop: 2 }}>{step.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>

                {run.waLink && (
                  <div>
                    <a
                      className="btn btn-whatsapp-soft btn-sm"
                      href={run.waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open Agent WhatsApp Message <ExternalLink size={12} />
                    </a>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* Autonomous Standing Rules */}
        <section className="surface surface-pad">
          <div className="surface-header">
            <div>
              <h2 className="section-heading">Autonomous Agent Rules</h2>
              <p className="section-meta">Toggle what your AI Agent executes automatically for your role</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {activeRoleRules.map((rule) => (
              <div
                key={rule.id}
                style={{
                  border: `1px solid ${rule.enabled ? 'rgba(14, 90, 76, 0.25)' : 'var(--border-hairline)'}`,
                  background: rule.enabled ? 'var(--brand-soft)' : 'var(--bg-surface)',
                  borderRadius: 14,
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 9,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{rule.name}</div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--ink-tertiary)', marginTop: 2 }}>
                      Scope: {rule.audience === 'all' ? 'All Users' : ROLE_LABELS[rule.audience]}
                      {rule.lastRunAt
                        ? ` • Last ran ${new Date(rule.lastRunAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
                        : ''}
                    </div>
                  </div>
                  <button
                    id={`toggle-rule-${rule.id}`}
                    className={`btn btn-sm ${rule.enabled ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => toggleRule(rule)}
                  >
                    {rule.enabled ? 'Active' : 'Paused'}
                  </button>
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{rule.description}</p>
                <div>
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={running}
                    onClick={() => executeMission(`[Rule] ${rule.name}`, rule.missionId)}
                  >
                    <Play size={12} /> Run Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
