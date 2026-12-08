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
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard permissions restricted
    }
  };

  const tiers: PriorityTier[] = ['IMMEDIATE', 'URGENT', 'FOLLOW_UP', 'HARDENING'];

  return (
    <div className="assessment-stack">
      <div className="flow-header no-print" style={{ marginBottom: 0 }}>
        <button type="button" className="btn btn-secondary" onClick={onEditAnswers}>
          <ArrowLeft size={16} aria-hidden="true" />
          Adjust Answers
        </button>
        <button type="button" className="btn btn-ghost" onClick={onStartOver}>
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
      </section>

      {/* Critical Anti-Patterns */}
      <section className="do-not-box" aria-labelledby="do-not-heading">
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

      {/* Prioritized Action Plan */}
      <section className="card" aria-labelledby="actions-heading">
        <div className="progress-row">
          <div>
            <h2 id="actions-heading" className="section-title" style={{ margin: 0 }}>
              Prioritized Response Checklist
            </h2>
            <p className="section-subtitle" style={{ margin: '4px 0 0' }}>
              Follow these steps in order. Every recommendation shows why it matters and which
              context rules triggered it.
            </p>
          </div>
          <strong style={{ fontSize: '0.92rem', whiteSpace: 'nowrap' }}>
            {completedActions.size} / {result.actions.length} done ({progressPct}%)
          </strong>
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

      {/* Evidence Preservation Checklist */}
      <section className="card" aria-labelledby="evidence-heading">
        <h2 id="evidence-heading" className="section-title">
          Evidence to Preserve
        </h2>
        <p className="section-subtitle">
          Collect these details safely before deleting messages or uninstalling apps. Never share
          your PINs or OTPs when preserving evidence.
        </p>

        <div className="evidence-list">
          {result.evidenceChecklist.map((ev) => {
            const isChecked = completedEvidence.has(ev.id);
            return (
              <label key={ev.id} className="evidence-item" style={{ cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  className="action-checkbox no-print"
                  checked={isChecked}
                  onChange={() => toggleEvidence(ev.id)}
                />
                <span>
                  <strong style={{ display: 'block', fontSize: '0.95rem' }}>{ev.label}</strong>
                  <span style={{ display: 'block', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    {ev.detail}
                  </span>
                  <span style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    Needed for: {ev.requiredFor}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Official Reporting Channels */}
      <section className="card" aria-labelledby="channels-heading">
        <h2 id="channels-heading" className="section-title">
          Relevant Official Reporting Channels (Ranked for Your Situation)
        </h2>
        <p className="section-subtitle">
          Ordered by urgency for your specific context so you do not waste time on the wrong portal.
        </p>

        <div className="channel-list">
          {result.officialChannels.map((ch) => (
            <div key={ch.id} className="channel-card">
              <div className="channel-top">
                <div>
                  <span className="channel-rank">#{ch.rank}</span>
                  <strong>{ch.name}</strong>
                </div>
                <span className="badge badge-neutral">{ch.categoryHint}</span>
              </div>
              <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                {ch.authority}
              </div>
              <p style={{ margin: '0 0 6px', fontSize: '0.9rem' }}>{ch.actionSummary}</p>
              <div style={{ fontSize: '0.86rem', color: 'var(--primary)' }}>
                <strong>Why ranked here:</strong> {ch.relevanceReason}
              </div>

              <div className="channel-links">
                {ch.phone && (
                  <a href={`tel:${ch.phone}`}>
                    <PhoneCall size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
                    Call {ch.phone}
                  </a>
                )}
                {ch.url && (
                  <a href={ch.url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={14} style={{ verticalAlign: 'text-bottom', marginRight: 4 }} />
                    {ch.url}
                  </a>
                )}
                {ch.email && (
                  <a href={`mailto:${ch.email}`}>Email: {ch.email}</a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Save / Print Incident Summary */}
      <section className="card no-print" aria-labelledby="export-heading">
        <h2 id="export-heading" className="section-title">
          <FileText size={18} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Save Your Personal Incident Summary
        </h2>
        <p className="section-subtitle">
          Save this action plan &amp; checklist for reporting or printing. Optional notes stay purely
          in memory and are checked automatically against accidental OTP/PIN/card input.
        </p>

        <label
          htmlFor="summary-note-input"
          style={{ display: 'block', fontSize: '0.88rem', fontWeight: 600, marginBottom: 6 }}
        >
          Optional non-sensitive reference note (e.g., Bank name, time observed, 1930 Ticket ID):
        </label>
        <textarea
          id="summary-note-input"
          className="text-input"
          rows={2}
          value={optionalNote}
          onChange={(e) => setOptionalNote(e.target.value)}
          placeholder="Example: SBI savings alert at 1:15 PM, called 1930 at 1:40 PM, Acknowledgement #..."
        />

        {notePrivacy.hasSensitiveData && (
          <div className="privacy-alert" role="alert">
            <div className="privacy-alert-header">
              <span>
                <ShieldAlert size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                Sensitive Secret Detected — Export Will Redact Automatically
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.8rem' }}
                onClick={() => setOptionalNote(notePrivacy.redactedText)}
              >
                Redact Note Now
              </button>
            </div>
            <div>
              Detected: {notePrivacy.findings.map((f) => f.label).join(', ')}. Never record OTPs,
              PINs, passwords, or full card/Aadhaar numbers in notes.
            </div>
          </div>
        )}

        <div className="export-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => downloadSummary('txt')}
          >
            <Download size={16} aria-hidden="true" />
            Download Summary (.txt)
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => downloadSummary('md')}
          >
            <Download size={16} aria-hidden="true" />
            Download Markdown (.md)
          </button>
          <button type="button" className="btn btn-secondary" onClick={copySummary}>
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            {copied ? 'Copied!' : 'Copy Summary'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" />
            Print / Save as PDF
          </button>
        </div>
      </section>
    </div>
  );
}
