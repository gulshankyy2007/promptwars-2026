import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Info,
  Lock,
  PhoneCall,
  Printer,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { inspectSensitiveData } from '../engine/privacy';
import { generateIncidentSummary } from '../engine/summary';
import type {
  CaseFactInput,
  OrchestratedWorkspace,
  PriorityTier,
  SeverityLevel,
  VerificationState,
} from '../engine/types';
import { BlastRadiusBoard } from './BlastRadiusBoard';
import { CaseBuilderPanel } from './CaseBuilderPanel';
import { InlineVerificationPanel } from './InlineVerificationPanel';

interface AssessmentViewProps {
  workspace: OrchestratedWorkspace;
  verification: VerificationState;
  completedActionIds: Set<string>;
  completedEvidenceIds: Set<string>;
  caseFacts: CaseFactInput;
  onUpdateVerification: <K extends keyof VerificationState>(
    field: K,
    value: VerificationState[K]
  ) => void;
  onToggleAction: (id: string) => void;
  onToggleEvidence: (id: string) => void;
  onChangeFact: <K extends keyof CaseFactInput>(field: K, value: CaseFactInput[K]) => void;
  onRedactAllFacts: () => void;
  onEditAnswers: () => void;
  onBrowseScenarios: () => void;
}

type WorkspaceTab = 'actions' | 'timeline' | 'drafts';

const TAB_ORDER: WorkspaceTab[] = ['actions', 'timeline', 'drafts'];

const TIER_META: Record<
  PriorityTier,
  { laneLabel: string; laneClass: string; title: string }
> = {
  IMMEDIATE: {
    laneLabel: 'Critical Now (0–15 min)',
    laneClass: 'lane-critical',
    title: 'Priority 1: Immediate Containment (Do First — 0 to 15 Minutes)',
  },
  URGENT: {
    laneLabel: 'Recommended Today',
    laneClass: 'lane-recommended',
    title: 'Priority 2: Urgent Follow-Through (Today / Within 24 Hours)',
  },
  FOLLOW_UP: {
    laneLabel: 'Formal Disputes',
    laneClass: 'lane-recommended',
    title: 'Priority 3: Formal Bank & Regulatory Follow-Up',
  },
  HARDENING: {
    laneLabel: 'Later Recovery',
    laneClass: 'lane-later',
    title: 'Priority 4: Recovery & Long-Term Hardening',
  },
};

const SEVERITY_ICONS: Record<SeverityLevel, ReactNode> = {
  CRITICAL: <AlertOctagon size={14} aria-hidden="true" />,
  HIGH: <AlertTriangle size={14} aria-hidden="true" />,
  MODERATE: <Info size={14} aria-hidden="true" />,
  LOW: <CheckCircle2 size={14} aria-hidden="true" />,
};

export function AssessmentView({
  workspace,
  verification,
  completedActionIds,
  completedEvidenceIds,
  caseFacts,
  onUpdateVerification,
  onToggleAction,
  onToggleEvidence,
  onChangeFact,
  onRedactAllFacts,
  onEditAnswers,
  onBrowseScenarios,
}: AssessmentViewProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('actions');
  const [optionalNote, setOptionalNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [downloadedFormat, setDownloadedFormat] = useState<'txt' | 'md' | null>(null);
  const [copyError, setCopyError] = useState(false);

  const tabRefs = useRef<Record<WorkspaceTab, HTMLButtonElement | null>>({
    actions: null,
    timeline: null,
    drafts: null,
  });

  const { assessment: result, surfaces, actions } = workspace;

  const notePrivacy = useMemo(() => inspectSensitiveData(optionalNote), [optionalNote]);

  const completedCount = actions.filter((a) => a.status === 'COMPLETED').length;
  const lockedCount = actions.filter((a) => a.status === 'LOCKED').length;
  const readyCount = actions.filter((a) => a.status === 'READY').length;
  const immediateActions = actions.filter((a) => a.tier === 'IMMEDIATE');
  const immediatePendingCount = immediateActions.filter((a) => a.status !== 'COMPLETED').length;

  const totalActions = actions.length;
  const donePct = totalActions === 0 ? 0 : Math.round((completedCount / totalActions) * 100);
  const readyPct = totalActions === 0 ? 0 : Math.round((readyCount / totalActions) * 100);
  const lockedPct = Math.max(0, 100 - donePct - readyPct);

  const confirmedSurfacesCount = surfaces.filter(
    (s) => s.state === 'CONFIRMED_COMPROMISE'
  ).length;
  const unverifiedSurfacesCount = surfaces.filter(
    (s) => s.state === 'UNVERIFIED_RISK'
  ).length;
  const topChannel = result.officialChannels[0];
  const lockedActions = actions.filter((a) => a.status === 'LOCKED');

  const switchTab = (next: WorkspaceTab, focusTabBtn = false) => {
    setActiveTab(next);
    if (focusTabBtn) {
      window.requestAnimationFrame(() => tabRefs.current[next]?.focus());
    }
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, current: WorkspaceTab) => {
    const idx = TAB_ORDER.indexOf(current);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      switchTab(TAB_ORDER[(idx + 1) % TAB_ORDER.length], true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      switchTab(TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length], true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      switchTab('actions', true);
    } else if (e.key === 'End') {
      e.preventDefault();
      switchTab('drafts', true);
    }
  };

  const jumpToVerification = (actionId: string) => {
    const targetId =
      actionId === 'R_ROTATE_CREDENTIALS' || actionId === 'R_ACCOUNT_TAKEOVER_RECOVERY'
        ? 'verify-device-gate'
        : 'sec-verify';
    const el = document.getElementById(targetId) ?? document.getElementById('sec-verify');
    if (el) {
      if (typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      const firstBtn = el.querySelector('button');
      if (firstBtn instanceof HTMLElement) {
        firstBtn.focus({ preventScroll: true });
      }
    }
  };

  const downloadSummary = (format: 'txt' | 'md') => {
    const content = generateIncidentSummary({
      result,
      completedActionIds,
      completedEvidenceIds,
      surfaces,
      optionalNote: notePrivacy.hasSensitiveData ? notePrivacy.redactedText : optionalNote,
      format,
    });
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `afterclick-incident-summary.${format}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadedFormat(format);
    window.setTimeout(() => setDownloadedFormat(null), 2500);
  };

  const copySummary = async () => {
    const content = generateIncidentSummary({
      result,
      completedActionIds,
      completedEvidenceIds,
      surfaces,
      optionalNote: notePrivacy.hasSensitiveData ? notePrivacy.redactedText : optionalNote,
      format: 'txt',
    });
    setCopyError(false);

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(content);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
        return;
      }
    } catch {
      // Fall through to legacy textarea copy fallback
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = content;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2500);
        return;
      }
    } catch {
      // Both clipboard paths blocked
    }

    setCopyError(true);
  };

  const tiers: PriorityTier[] = ['IMMEDIATE', 'URGENT', 'FOLLOW_UP', 'HARDENING'];

  return (
    <div className="assessment-stack">
      <div className="flow-topbar no-print">
        <button type="button" className="btn btn-secondary btn-sm" onClick={onEditAnswers}>
          <ArrowLeft size={15} aria-hidden="true" />
          Adjust Answers
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onBrowseScenarios}
          title="Return to all incident categories without losing your current progress"
        >
          Assess Different Incident
        </button>
      </div>

      {/* Command Assessment Banner + Deterministic Priority Summary */}
      <section
        className={`status-banner status-banner-${result.severity}`}
        aria-labelledby="status-headline"
      >
        <div className="status-badges">
          <span className={`badge badge-${result.severity}`}>
            {SEVERITY_ICONS[result.severity]}
            Urgency: {result.severity}
          </span>
          <span className="badge badge-neutral">{result.confirmationLabel}</span>
          <span className="badge badge-neutral">{result.scenarioTitle}</span>
        </div>

        <h1 id="status-headline" className="status-headline">
          {result.headline}
        </h1>
        <p className="status-explanation">
          {result.confirmationExplanation}
        </p>

        {/* Engine-Derived Priority & Risk Telemetry Strip */}
        <div className="priority-summary-strip" aria-label="Risk and priority overview">
          <div className="summary-metric">
            <span className="summary-metric-label">Immediate Priority Steps</span>
            <strong className={`summary-metric-val sev-text-${result.severity}`}>
              {immediatePendingCount} remaining ({immediateActions.length} total)
            </strong>
            <span className="summary-metric-sub">
              {lockedCount > 0 ? `${lockedCount} action safety-gated` : 'Zero actions blocked'}
            </span>
          </div>

          <div className="summary-metric">
            <span className="summary-metric-label">Confirmed Compromise</span>
            <strong className="summary-metric-val">
              {confirmedSurfacesCount} / {surfaces.length} surfaces
            </strong>
            <span className="summary-metric-sub">Confirmed from reported facts</span>
          </div>

          <div className="summary-metric">
            <span className="summary-metric-label">Unverified Risk</span>
            <strong className="summary-metric-val">
              {unverifiedSurfacesCount} / {surfaces.length} surfaces
            </strong>
            <span className="summary-metric-sub">Audit via verification checks</span>
          </div>

          <div className="summary-metric">
            <span className="summary-metric-label">Primary Authority</span>
            <strong className="summary-metric-val">
              {topChannel ? topChannel.name : 'Official Desk'}
            </strong>
            <span className="summary-metric-sub">
              {topChannel?.phone
                ? `Helpline ${topChannel.phone}`
                : topChannel?.url ?? topChannel?.authority ?? ''}
            </span>
          </div>
        </div>

        {result.timeWindowNotice && (
          <div className={`time-notice time-notice-${result.timeWindowNotice.type}`}>
            <strong>{result.timeWindowNotice.title}:</strong> {result.timeWindowNotice.detail}
          </div>
        )}
      </section>

      {/* Signature Visual Centerpiece: Interactive Five-Surface Incident Topology */}
      <BlastRadiusBoard
        surfaces={surfaces}
        assessment={result}
        onJumpToVerify={() => {
          switchTab('actions');
          window.requestAnimationFrame(() => jumpToVerification('verify'));
        }}
      />

      {/* Architectural Stage Switcher Tabs */}
      <div className="workspace-nav-bar no-print">
        <div
          className="workspace-tabs"
          role="tablist"
          aria-label="Incident workspace sections"
        >
          <button
            ref={(el) => {
              tabRefs.current.actions = el;
            }}
            id="tab-btn-actions"
            type="button"
            role="tab"
            aria-selected={activeTab === 'actions'}
            aria-controls="panel-actions"
            tabIndex={activeTab === 'actions' ? 0 : -1}
            className={`workspace-tab ${activeTab === 'actions' ? 'active' : ''}`}
            onClick={() => switchTab('actions')}
            onKeyDown={(e) => handleTabKeyDown(e, 'actions')}
          >
            <ClipboardList size={16} aria-hidden="true" />
            <span className="tab-label-full">1. Action &amp; Verify</span>
            <span className="tab-label-compact">1. Actions</span>
            {workspace.hasActiveSafetyLock ? (
              <span className="tab-badge-lock">Safety Gate</span>
            ) : (
              <span className="tab-badge-count">
                {completedCount}/{totalActions}
              </span>
            )}
          </button>

          <button
            ref={(el) => {
              tabRefs.current.timeline = el;
            }}
            id="tab-btn-timeline"
            type="button"
            role="tab"
            aria-selected={activeTab === 'timeline'}
            aria-controls="panel-timeline"
            tabIndex={activeTab === 'timeline' ? 0 : -1}
            className={`workspace-tab ${activeTab === 'timeline' ? 'active' : ''}`}
            onClick={() => switchTab('timeline')}
            onKeyDown={(e) => handleTabKeyDown(e, 'timeline')}
          >
            <Clock size={16} aria-hidden="true" />
            <span className="tab-label-full">2. Timeline &amp; Facts</span>
            <span className="tab-label-compact">2. Timeline</span>
          </button>

          <button
            ref={(el) => {
              tabRefs.current.drafts = el;
            }}
            id="tab-btn-drafts"
            type="button"
            role="tab"
            aria-selected={activeTab === 'drafts'}
            aria-controls="panel-drafts"
            tabIndex={activeTab === 'drafts' ? 0 : -1}
            className={`workspace-tab ${activeTab === 'drafts' ? 'active' : ''}`}
            onClick={() => switchTab('drafts')}
            onKeyDown={(e) => handleTabKeyDown(e, 'drafts')}
          >
            <FileText size={16} aria-hidden="true" />
            <span className="tab-label-full">3. Draft Reports</span>
            <span className="tab-label-compact">3. Drafts</span>
          </button>
        </div>
      </div>

      {activeTab === 'actions' && (
        <div
          id="panel-actions"
          role="tabpanel"
          aria-labelledby="tab-btn-actions"
          className="results-split"
        >
          <div className="assessment-stack">
            {/* Dynamic Inline Verification Gates */}
            <InlineVerificationPanel
              workspace={workspace}
              verification={verification}
              onUpdate={onUpdateVerification}
            />

            <section
              id="sec-do-not"
              className="do-not-box anchor-section"
              aria-labelledby="do-not-heading"
            >
              <h2 id="do-not-heading">
                <AlertOctagon size={18} aria-hidden="true" />
                What NOT To Do Right Now
              </h2>
              <ul>
                {result.doNotDo.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>

            {/* Stateful Orchestrated Action Plan + Dependency Chain + Segmented Progress */}
            <section
              id="sec-actions"
              className="card anchor-section"
              aria-labelledby="actions-heading"
            >
              <div className="progress-row">
                <div>
                  <h2 id="actions-heading" className="section-heading">
                    Prioritized Response Workflow
                  </h2>
                  <p className="section-sub" style={{ marginBottom: 0 }}>
                    Sequenced by immediacy, prerequisite safety gates, and post-incident recovery.
                  </p>
                </div>
                <span className="progress-counter" aria-live="polite">
                  {completedCount} / {totalActions} done
                </span>
              </div>

              {/* Response Readiness Visualization */}
              <div className="response-viz-box no-print">
                <div
                  className="multi-progress-track"
                  role="img"
                  aria-label={`Action readiness: ${completedCount} completed, ${readyCount} available now, ${lockedCount} blocked by safety prerequisites, ${immediatePendingCount} critical immediate actions remaining.`}
                >
                  {donePct > 0 && (
                    <div
                      className="multi-seg seg-done"
                      style={{ width: `${donePct}%` }}
                      title={`Completed: ${completedCount}`}
                    />
                  )}
                  {readyPct > 0 && (
                    <div
                      className="multi-seg seg-ready"
                      style={{ width: `${readyPct}%` }}
                      title={`Available now: ${readyCount}`}
                    />
                  )}
                  {lockedPct > 0 && (
                    <div
                      className="multi-seg seg-locked"
                      style={{ width: `${lockedPct}%` }}
                      title={`Blocked by prerequisite: ${lockedCount}`}
                    />
                  )}
                </div>

                <div className="response-legend">
                  <span className="legend-item">
                    <span className="legend-dot seg-done" aria-hidden="true" />
                    Completed: <strong>{completedCount}</strong>
                  </span>
                  <span className="legend-item">
                    <span className="legend-dot seg-ready" aria-hidden="true" />
                    Available now: <strong>{readyCount}</strong>
                  </span>
                  <span className="legend-item">
                    <span className="legend-dot seg-locked" aria-hidden="true" />
                    Blocked by gate: <strong>{lockedCount}</strong>
                  </span>
                  <span className="legend-item">
                    Critical left: <strong>{immediatePendingCount}</strong>
                  </span>
                </div>

                <p className="response-caveat">
                  Checking off a step logs actions you took—exposure areas stay Unverified Risk
                  until explicitly confirmed in Verify &amp; Update Your Plan.
                </p>
              </div>

              {/* Visual Prerequisite Dependency Pipeline when Safety Gates are active */}
              {lockedActions.length > 0 && (
                <div className="dependency-flow-banner" role="region" aria-label="Active safety dependency chain">
                  <div className="dep-flow-title">
                    <Lock size={14} aria-hidden="true" />
                    <span>Safety Gate Prerequisite Chain ({lockedActions.length} action locked)</span>
                  </div>
                  <div className="dep-chain">
                    <div className="dep-node dep-node-warn">
                      <span className="dep-node-kicker">Step A • Blocked State</span>
                      <strong>Device or SIM Unverified</strong>
                    </div>
                    <ArrowRight className="dep-arrow" size={16} aria-hidden="true" />
                    <div className="dep-node dep-node-gate">
                      <span className="dep-node-kicker">Step B • Verify Above</span>
                      <strong>Confirm Clean Device / Factory Reset / SIM Block</strong>
                    </div>
                    <ArrowRight className="dep-arrow" size={16} aria-hidden="true" />
                    <div className="dep-node dep-node-target">
                      <span className="dep-node-kicker">Step C • Unlocks Safely</span>
                      <strong>Credential &amp; Password Reset</strong>
                    </div>
                  </div>
                </div>
              )}

              {tiers.map((tier) => {
                const tierActions = actions.filter((a) => a.tier === tier);
                if (tierActions.length === 0) return null;
                const meta = TIER_META[tier];

                return (
                  <div key={tier} className={`tier-group ${meta.laneClass}`}>
                    <div className="tier-lane-header">
                      <span className="tier-lane-tag">{meta.laneLabel}</span>
                      <h3 className="tier-heading">{meta.title}</h3>
                    </div>
                    {tierActions.map((action) => {
                      const isDone = action.status === 'COMPLETED';
                      const isLocked = action.status === 'LOCKED';

                      return (
                        <article
                          key={action.id}
                          className={`action-card ${isDone ? 'completed' : ''} ${
                            isLocked ? 'action-card-locked' : 'action-card-ready'
                          }`}
                        >
                          <div className="action-top">
                            <label className="check-hit no-print">
                              <input
                                type="checkbox"
                                className="action-checkbox"
                                checked={isDone}
                                disabled={isLocked}
                                onChange={() => onToggleAction(action.id)}
                                aria-label={
                                  isLocked
                                    ? `${action.title} (locked until safety prerequisite met)`
                                    : `Mark "${action.title}" complete`
                                }
                              />
                            </label>
                            <div className="action-body">
                              <div className="action-title-row">
                                <h4 className="action-title">{action.title}</h4>
                                {isLocked && (
                                  <span className="badge badge-HIGH">
                                    <Lock size={12} aria-hidden="true" />
                                    Safety Gate Locked
                                  </span>
                                )}
                                {isDone && (
                                  <span className="badge badge-LOW">
                                    <CheckCircle2 size={12} aria-hidden="true" />
                                    Action Logged
                                  </span>
                                )}
                              </div>

                              {isLocked && action.lockReason && (
                                <div className="lock-box" role="note">
                                  <p style={{ margin: '0 0 6px', fontWeight: 700 }}>
                                    {action.lockReason}
                                  </p>
                                  {action.prerequisites.length > 0 && (
                                    <ul className="prereq-list">
                                      {action.prerequisites.map((pre) => (
                                        <li key={pre.id}>
                                          <strong>{pre.met ? '[Met]' : '[Required]'}:</strong>{' '}
                                          {pre.label}
                                        </li>
                                      ))}
                                    </ul>
                                  )}
                                  {action.safeAlternative && (
                                    <p style={{ margin: '6px 0 8px' }}>
                                      <strong>{action.safeAlternative}</strong>
                                    </p>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-secondary btn-sm no-print"
                                    onClick={() => jumpToVerification(action.id)}
                                  >
                                    Go to Safety Gate Verification
                                  </button>
                                </div>
                              )}

                              <ol className="action-steps">
                                {action.steps.map((step) => (
                                  <li key={step}>{step}</li>
                                ))}
                              </ol>

                              {/* Progressive disclosure for rationale & source metadata */}
                              <details className="action-why-details">
                                <summary className="action-why-summary">
                                  Why this matters &amp; source rule
                                </summary>
                                <div className="action-meta">
                                  <div>
                                    <strong>Why this matters:</strong> {action.whyItMatters}
                                  </div>
                                  {action.stateEffect && (
                                    <div>
                                      <strong>Workflow impact:</strong> {action.stateEffect}
                                    </div>
                                  )}
                                  <div className="rule-trace">
                                    <strong>Source:</strong> {action.officialRef} &bull;{' '}
                                    <strong>Triggered by:</strong> {action.triggeredBy.join(' | ')}
                                  </div>
                                </div>
                              </details>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })}
            </section>

            {/* Evidence Preservation Checklist */}
            <section
              id="sec-evidence"
              className="card anchor-section"
              aria-labelledby="evidence-heading"
            >
              <h2 id="evidence-heading" className="section-heading">
                Evidence to Preserve
              </h2>
              <p className="section-sub">
                Gather these safely before deleting chats or uninstalling apps. Never share OTPs or
                PINs as evidence.
              </p>

              <div className="evidence-list">
                {result.evidenceChecklist.map((ev) => {
                  const isChecked = completedEvidenceIds.has(ev.id);
                  return (
                    <label key={ev.id} className="evidence-item">
                      <span className="check-hit no-print" style={{ marginTop: '-8px' }}>
                        <input
                          type="checkbox"
                          className="action-checkbox"
                          checked={isChecked}
                          onChange={() => onToggleEvidence(ev.id)}
                        />
                      </span>
                      <span>
                        <strong style={{ display: 'block', fontSize: 'var(--text-sm)' }}>
                          {ev.label}
                        </strong>
                        <span
                          style={{
                            display: 'block',
                            fontSize: 'var(--text-sm)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {ev.detail}
                        </span>
                        <span
                          style={{
                            display: 'block',
                            fontSize: 'var(--text-xs)',
                            color: 'var(--text-muted)',
                            marginTop: 2,
                          }}
                        >
                          Needed for: {ev.requiredFor}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>

              <div className="stage-bridge no-print" style={{ marginTop: 16 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => switchTab('timeline')}
                >
                  Review Incident Timeline &amp; Facts
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-accent btn-sm"
                  onClick={() => switchTab('drafts')}
                >
                  Prepare Complaint &amp; Bank Drafts
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>
            </section>
          </div>

          {/* Right Command Rail */}
          <aside className="sticky-rail" aria-label="Official channels, export and recorded context">
            <section
              id="sec-channels"
              className="card anchor-section"
              aria-labelledby="channels-heading"
            >
              <h2 id="channels-heading" className="section-heading">
                Official Reporting Channels
              </h2>
              <p className="section-sub">
                Ranked dynamically from your reported debit, device, and SIM status.
              </p>

              <div className="channel-list">
                {result.officialChannels.map((ch) => (
                  <div
                    key={ch.id}
                    className={`channel-card ${ch.rank === 1 ? 'channel-card-top' : ''}`}
                  >
                    <div className="channel-top">
                      <div>
                        <span className="channel-rank">#{ch.rank}</span>
                        <strong style={{ fontSize: 'var(--text-sm)' }}>{ch.name}</strong>
                      </div>
                    </div>
                    <div
                      style={{
                        fontSize: 'var(--text-xs)',
                        color: 'var(--text-muted)',
                        marginBottom: 4,
                      }}
                    >
                      {ch.authority} &bull; {ch.categoryHint}
                    </div>
                    <p style={{ margin: '0 0 6px', fontSize: 'var(--text-sm)' }}>
                      {ch.actionSummary}
                    </p>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-hover)' }}>
                      <strong>Why ranked here:</strong> {ch.relevanceReason}
                    </div>

                    <div className="channel-links">
                      {ch.phone && (
                        <a href={`tel:${ch.phone}`}>
                          <PhoneCall
                            size={13}
                            style={{ verticalAlign: 'text-bottom', marginRight: 4 }}
                            aria-hidden="true"
                          />
                          Call {ch.phone}
                        </a>
                      )}
                      {ch.url && (
                        <a href={ch.url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink
                            size={13}
                            style={{ verticalAlign: 'text-bottom', marginRight: 4 }}
                            aria-hidden="true"
                          />
                          {ch.url}
                        </a>
                      )}
                      {ch.email && <a href={`mailto:${ch.email}`}>Email: {ch.email}</a>}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section
              id="sec-export"
              className="card no-print anchor-section"
              aria-labelledby="export-heading"
            >
              <h2 id="export-heading" className="section-heading">
                <FileText
                  size={18}
                  style={{ verticalAlign: 'text-bottom', marginRight: 7 }}
                  aria-hidden="true"
                />
                Save Incident Summary
              </h2>
              <p className="section-sub">
                Exports current exposure snapshot, actions, and channels. Optional notes redact
                secrets automatically.
              </p>

              <label
                htmlFor="summary-note-input"
                style={{
                  display: 'block',
                  fontSize: 'var(--text-sm)',
                  fontWeight: 600,
                  marginBottom: 6,
                }}
              >
                Optional non-sensitive reference note (e.g., Bank name, time, 1930 Ticket ID):
              </label>
              <textarea
                id="summary-note-input"
                className="text-input"
                rows={2}
                value={optionalNote}
                onChange={(e) => setOptionalNote(e.target.value)}
                placeholder="Example: SBI alert at 1:15 PM, called 1930, Ack #..."
              />

              {notePrivacy.hasSensitiveData && (
                <div className="privacy-alert" role="alert">
                  <div className="privacy-alert-header">
                    <span>
                      <ShieldAlert
                        size={15}
                        style={{ verticalAlign: 'text-bottom', marginRight: 5 }}
                        aria-hidden="true"
                      />
                      Sensitive Secret Detected — Export Will Redact Automatically
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setOptionalNote(notePrivacy.redactedText)}
                    >
                      Redact Note Now
                    </button>
                  </div>
                  <div>
                    Detected: {notePrivacy.findings.map((f) => f.label).join(', ')}. Never record
                    OTPs, PINs, passwords, or full card/Aadhaar numbers.
                  </div>
                </div>
              )}

              <div className="export-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => downloadSummary('txt')}
                >
                  <Download size={14} aria-hidden="true" />
                  Save .txt
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => downloadSummary('md')}
                >
                  <Download size={14} aria-hidden="true" />
                  Save .md
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={copySummary}>
                  {copied ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {copied ? 'Copied!' : 'Copy Plan'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => window.print()}
                >
                  <Printer size={14} aria-hidden="true" />
                  Print / PDF
                </button>
              </div>

              <div aria-live="polite" style={{ minHeight: 1 }}>
                {copied && (
                  <p className="export-status-ok">Incident summary copied to clipboard.</p>
                )}
                {downloadedFormat && (
                  <p className="export-status-ok">
                    Downloaded <code>afterclick-incident-summary.{downloadedFormat}</code>.
                  </p>
                )}
                {copyError && (
                  <p className="export-status-err">
                    Clipboard access was blocked by this browser—use Save .txt or Save .md instead.
                  </p>
                )}
              </div>
            </section>

            <details className="card context-details-card">
              <summary className="section-heading-sm" style={{ cursor: 'pointer' }}>
                <ShieldCheck
                  size={16}
                  style={{ verticalAlign: 'text-bottom', marginRight: 6, color: 'var(--accent)' }}
                  aria-hidden="true"
                />
                Recorded Assessment Context ({result.contextSummaryBullets.length} facts)
              </summary>
              <ul className="context-bullets" style={{ marginTop: 10 }}>
                {result.contextSummaryBullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </details>
          </aside>
        </div>
      )}

      {activeTab === 'timeline' && (
        <div
          id="panel-timeline"
          role="tabpanel"
          aria-labelledby="tab-btn-timeline"
        >
          <CaseBuilderPanel
            workspace={workspace}
            facts={caseFacts}
            onChangeFact={onChangeFact}
            onRedactAllFacts={onRedactAllFacts}
            onNavigateTab={(t) => switchTab(t)}
            mode="timeline"
          />
        </div>
      )}

      {activeTab === 'drafts' && (
        <div
          id="panel-drafts"
          role="tabpanel"
          aria-labelledby="tab-btn-drafts"
        >
          <CaseBuilderPanel
            workspace={workspace}
            facts={caseFacts}
            onChangeFact={onChangeFact}
            onRedactAllFacts={onRedactAllFacts}
            onNavigateTab={(t) => switchTab(t)}
            mode="drafts"
          />
        </div>
      )}
    </div>
  );
}
