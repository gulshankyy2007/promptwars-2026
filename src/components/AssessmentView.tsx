import {
  AlertOctagon,
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  PhoneCall,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { inspectSensitiveData } from '../engine/privacy';
import { generateIncidentSummary } from '../engine/summary';
import type { AssessmentResult, PriorityTier } from '../engine/types';

interface AssessmentViewProps {
  result: AssessmentResult;
  onEditAnswers: () => void;
  onStartOver: () => void;
}

const TIER_META: Record<PriorityTier, { title: string }> = {
  IMMEDIATE: { title: 'Priority 1: Immediate Containment (Do First — 0 to 15 Minutes)' },
  URGENT: { title: 'Priority 2: Urgent Follow-Through (Today / Within 24 Hours)' },
  FOLLOW_UP: { title: 'Priority 3: Formal Bank & Regulatory Steps (Within 3 Working Days)' },
  HARDENING: { title: 'Priority 4: Recovery & Long-Term Hardening' },
};

export function AssessmentView({
  result,
  onEditAnswers,
  onStartOver,
}: AssessmentViewProps) {
  const [completedActions, setCompletedActions] = useState<Set<string>>(() => new Set());
  const [completedEvidence, setCompletedEvidence] = useState<Set<string>>(() => new Set());
  const [optionalNote, setOptionalNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const notePrivacy = useMemo(() => inspectSensitiveData(optionalNote), [optionalNote]);

  const toggleAction = (id: string) => {
    setCompletedActions((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleEvidence = (id: string) => {
    setCompletedEvidence((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const progressPct =
    result.actions.length === 0
      ? 0
      : Math.round((completedActions.size / result.actions.length) * 100);

  const downloadSummary = (format: 'txt' | 'md') => {
    const content = generateIncidentSummary({
      result,
      completedActionIds: completedActions,
      completedEvidenceIds: completedEvidence,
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
  };

  const copySummary = async () => {
    const content = generateIncidentSummary({
      result,
      completedActionIds: completedActions,
      completedEvidenceIds: completedEvidence,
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
        <button type="button" className="btn btn-ghost btn-sm" onClick={onStartOver}>
          Assess Different Incident
        </button>
      </div>

      {/* Classification & Urgency Banner */}
      <section className={`status-banner status-banner-${result.severity}`}>
        <div className="status-badges">
          <span className={`badge badge-${result.severity}`}>Urgency: {result.severity}</span>
          <span className="badge badge-neutral">{result.confirmationLabel}</span>
          <span className="badge badge-neutral">{result.scenarioTitle}</span>
        </div>

        <h1 className="status-headline">{result.headline}</h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
          {result.confirmationExplanation}
        </p>

        {result.timeWindowNotice && (
          <div className={`time-notice time-notice-${result.timeWindowNotice.type}`}>
            <strong>{result.timeWindowNotice.title}:</strong> {result.timeWindowNotice.detail}
          </div>
        )}

        <nav className="jump-pills no-print" aria-label="Jump to section">
          <a className="jump-pill" href="#sec-do-not">
            What NOT To Do
          </a>
          <a className="jump-pill" href="#sec-actions">
            Action Plan ({result.actions.length})
          </a>
          <a className="jump-pill" href="#sec-evidence">
            Evidence ({result.evidenceChecklist.length})
          </a>
          <a className="jump-pill" href="#sec-channels">
            Official Channels ({result.officialChannels.length})
          </a>
          <a className="jump-pill" href="#sec-export">
            Save Report
          </a>
        </nav>
      </section>

      <div className="results-split">
        {/* Main Column: Guardrails + Prioritized Actions + Evidence */}
        <div className="assessment-stack">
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

          <section
            id="sec-actions"
            className="card anchor-section"
            aria-labelledby="actions-heading"
          >
            <div className="progress-row">
              <div>
                <h2 id="actions-heading" className="section-heading">
                  Prioritized Response Checklist
                </h2>
                <p className="section-sub" style={{ marginBottom: 0 }}>
                  Follow in priority order. Each action explains why it matters and what triggered it.
                </p>
              </div>
              <span className="progress-counter">
                {completedActions.size} / {result.actions.length} done ({progressPct}%)
              </span>
            </div>

            <div className="progress-bar-track no-print" aria-hidden="true">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>

            {tiers.map((tier) => {
              const tierActions = result.actions.filter((a) => a.tier === tier);
              if (tierActions.length === 0) return null;

              return (
                <div key={tier} className="tier-group">
                  <h3 className="tier-heading">{TIER_META[tier].title}</h3>
                  {tierActions.map((action) => {
                    const isDone = completedActions.has(action.id);
                    return (
                      <article
                        key={action.id}
                        className={`action-card ${isDone ? 'completed' : ''}`}
                      >
                        <div className="action-top">
                          <input
                            type="checkbox"
                            className="action-checkbox no-print"
                            checked={isDone}
                            onChange={() => toggleAction(action.id)}
                            aria-label={`Mark "${action.title}" complete`}
                          />
                          <div style={{ flex: 1 }}>
                            <h4 className="action-title">{action.title}</h4>
                            <ol className="action-steps">
                              {action.steps.map((step) => (
                                <li key={step}>{step}</li>
                              ))}
                            </ol>
                            <div className="action-meta">
                              <div>
                                <strong>Why this matters:</strong> {action.whyItMatters}
                              </div>
                              <div className="rule-trace">
                                <strong>Source:</strong> {action.officialRef} &bull;{' '}
                                <strong>Triggered by:</strong> {action.triggeredBy.join(' | ')}
                              </div>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              );
            })}
          </section>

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
                const isChecked = completedEvidence.has(ev.id);
                return (
                  <label key={ev.id} className="evidence-item">
                    <input
                      type="checkbox"
                      className="action-checkbox no-print"
                      checked={isChecked}
                      onChange={() => toggleEvidence(ev.id)}
                    />
                    <span>
                      <strong style={{ display: 'block', fontSize: '0.93rem' }}>{ev.label}</strong>
                      <span
                        style={{
                          display: 'block',
                          fontSize: '0.86rem',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {ev.detail}
                      </span>
                      <span
                        style={{
                          display: 'block',
                          fontSize: '0.76rem',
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
          </section>
        </div>

        {/* Right Action Rail: Official Channels + Export + Context */}
        <aside className="sticky-rail">
          <section
            id="sec-channels"
            className="card anchor-section"
            aria-labelledby="channels-heading"
          >
            <h2 id="channels-heading" className="section-heading">
              Official Reporting Channels
            </h2>
            <p className="section-sub">
              Ranked by relevance for your answers so you start in the right place.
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
                      <strong style={{ fontSize: '0.92rem' }}>{ch.name}</strong>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                    {ch.authority} &bull; {ch.categoryHint}
                  </div>
                  <p style={{ margin: '0 0 6px', fontSize: '0.85rem' }}>{ch.actionSummary}</p>
                  <div style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>
                    <strong>Why ranked here:</strong> {ch.relevanceReason}
                  </div>

                  <div className="channel-links">
                    {ch.phone && (
                      <a href={`tel:${ch.phone}`}>
                        <PhoneCall
                          size={13}
                          style={{ verticalAlign: 'text-bottom', marginRight: 4 }}
                        />
                        Call {ch.phone}
                      </a>
                    )}
                    {ch.url && (
                      <a href={ch.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink
                          size={13}
                          style={{ verticalAlign: 'text-bottom', marginRight: 4 }}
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
              <FileText size={17} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Save Incident Summary
            </h2>
            <p className="section-sub">
              Keep a personal copy for reporting. Optional notes stay in memory only and redact
              detected secrets automatically.
            </p>

            <label
              htmlFor="summary-note-input"
              style={{ display: 'block', fontSize: '0.83rem', fontWeight: 600, marginBottom: 6 }}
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
                    <ShieldAlert size={15} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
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
                {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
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
            {copyError && (
              <p
                role="status"
                style={{
                  margin: '8px 0 0',
                  fontSize: '0.82rem',
                  color: 'var(--critical)',
                  fontWeight: 600,
                }}
              >
                Clipboard access was blocked by this browser—use Save .txt or Save .md instead.
              </p>
            )}
          </section>

          <section className="card" aria-labelledby="context-snapshot-heading">
            <h2 id="context-snapshot-heading" className="section-heading" style={{ fontSize: '0.96rem' }}>
              Recorded Assessment Context
            </h2>
            <ul className="context-bullets">
              {result.contextSummaryBullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
