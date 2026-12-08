import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileCheck2,
  FileText,
  FileWarning,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { buildCaseArtifacts } from '../engine/caseBuilder';
import { inspectSensitiveData } from '../engine/privacy';
import type {
  CaseFactInput,
  OrchestratedWorkspace,
  TimelineCategory,
  TimestampSource,
} from '../engine/types';

interface CaseBuilderPanelProps {
  workspace: OrchestratedWorkspace;
  facts: CaseFactInput;
  onChangeFact: <K extends keyof CaseFactInput>(field: K, value: CaseFactInput[K]) => void;
  onRedactAllFacts: () => void;
  onNavigateTab: (tab: 'actions' | 'timeline' | 'drafts') => void;
  mode: 'timeline' | 'drafts';
}

const CATEGORY_META: Record<
  TimelineCategory,
  { label: string; icon: ReactNode; nodeClass: string }
> = {
  reported_event: {
    label: 'Reported Event',
    icon: <Clock size={14} aria-hidden="true" />,
    nodeClass: 'tl-node-reported',
  },
  confirmed_event: {
    label: 'Confirmed Event',
    icon: <AlertOctagon size={14} aria-hidden="true" />,
    nodeClass: 'tl-node-confirmed',
  },
  suspected_event: {
    label: 'Suspected Event',
    icon: <AlertTriangle size={14} aria-hidden="true" />,
    nodeClass: 'tl-node-suspected',
  },
  user_action: {
    label: 'User Action',
    icon: <UserCheck size={14} aria-hidden="true" />,
    nodeClass: 'tl-node-action',
  },
  containment_step: {
    label: 'Containment Step',
    icon: <ShieldCheck size={14} aria-hidden="true" />,
    nodeClass: 'tl-node-contained',
  },
  unresolved_risk: {
    label: 'Remaining Risk / Gap',
    icon: <Activity size={14} aria-hidden="true" />,
    nodeClass: 'tl-node-risk',
  },
};

const TIMESTAMP_SOURCE_LABEL: Record<TimestampSource, string> = {
  user_provided: 'User-provided timestamp',
  system_generated: 'System-derived from triage/session',
  missing: 'Timestamp missing — add if known',
};

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to textarea selection
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function CaseBuilderPanel({
  workspace,
  facts,
  onChangeFact,
  onRedactAllFacts,
  onNavigateTab,
  mode,
}: CaseBuilderPanelProps) {
  const [copiedId, setCopiedId] = useState<'cyber' | 'bank' | null>(null);
  const [downloadedId, setDownloadedId] = useState<'cyber' | 'bank' | null>(null);
  const [copyBlocked, setCopyBlocked] = useState(false);

  const artifacts = useMemo(
    () => buildCaseArtifacts(workspace, facts),
    [workspace, facts]
  );

  const combinedInputCheck = useMemo(() => {
    const joined = Object.values(facts).join(' ');
    return inspectSensitiveData(joined);
  }, [facts]);

  const hasFinancialDebit =
    workspace.surfaces.find((s) => s.id === 'money_rails')?.state === 'CONFIRMED_COMPROMISE';

  const handleCopy = async (id: 'cyber' | 'bank', content: string) => {
    setCopyBlocked(false);
    const ok = await copyText(content);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 2500);
    } else {
      setCopyBlocked(true);
    }
  };

  const handleDownload = (id: 'cyber' | 'bank', filename: string, content: string) => {
    downloadTextFile(filename, content);
    setDownloadedId(id);
    window.setTimeout(() => setDownloadedId(null), 2500);
  };

  return (
    <div className="assessment-stack">
      {/* Compact Non-Sensitive Case Fact Input Ribbon */}
      <section className="utility-input-ribbon no-print" aria-labelledby="case-facts-heading">
        <div className="facts-ribbon-header">
          <div>
            <h2 id="case-facts-heading" className="section-heading">
              {mode === 'timeline'
                ? 'Incident Facts & Timeline Details (Optional)'
                : 'Non-Sensitive Details for Your Draft Reports'}
            </h2>
            <p className="section-sub" style={{ marginBottom: 0 }}>
              Leave blank anything unknown—AfterClick never invents amounts or UTRs.{' '}
              <strong>Never enter OTPs, PINs, passwords, card numbers, or Aadhaar.</strong>
            </p>
          </div>
          <span className="badge badge-neutral">
            {artifacts.missingInformation.length} gaps noted
          </span>
        </div>

        {combinedInputCheck.hasSensitiveData && (
          <div className="privacy-alert" role="alert" style={{ margin: '12px 0' }}>
            <div className="privacy-alert-header">
              <span>
                <ShieldAlert
                  size={15}
                  style={{ verticalAlign: 'text-bottom', marginRight: 5 }}
                  aria-hidden="true"
                />
                Sensitive Data Detected — Automatically Redacted in Drafts
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onRedactAllFacts}
              >
                Redact Sensitive Inputs Now
              </button>
            </div>
            <div>
              Detected: {combinedInputCheck.findings.map((f) => f.label).join(', ')}. Remove
              credentials before exporting or copying.
            </div>
          </div>
        )}

        <div className="fact-form-grid" style={{ marginTop: 14 }}>
          <div className="fact-field">
            <label htmlFor="cf-incident-time">Incident date &amp; time</label>
            <input
              id="cf-incident-time"
              className="text-input text-input-compact"
              type="text"
              value={facts.incidentDateTime}
              onChange={(e) => onChangeFact('incidentDateTime', e.target.value)}
              placeholder="e.g., 08 Dec 2026, 1:15 PM"
            />
          </div>

          <div className="fact-field">
            <label htmlFor="cf-bank-alert-time">Date &amp; time bank notified you (if any)</label>
            <input
              id="cf-bank-alert-time"
              className="text-input text-input-compact"
              type="text"
              value={facts.bankAlertDateTime}
              onChange={(e) => onChangeFact('bankAlertDateTime', e.target.value)}
              placeholder="e.g., 08 Dec 2026, 1:18 PM SMS"
            />
          </div>

          <div className="fact-field">
            <label htmlFor="cf-bank-name">Bank / UPI app name</label>
            <input
              id="cf-bank-name"
              className="text-input text-input-compact"
              type="text"
              value={facts.bankOrAppName}
              onChange={(e) => onChangeFact('bankOrAppName', e.target.value)}
              placeholder="e.g., SBI / PhonePe"
            />
          </div>

          <div className="fact-field">
            <label htmlFor="cf-amount">Disputed amount (INR)</label>
            <input
              id="cf-amount"
              className="text-input text-input-compact"
              type="text"
              value={facts.amountInr}
              onChange={(e) => onChangeFact('amountInr', e.target.value)}
              placeholder="e.g., 5000 (blank if no debit)"
            />
          </div>

          <div className="fact-field">
            <label htmlFor="cf-utr">12-digit UTR / Ref ID (not UPI app order ID)</label>
            <input
              id="cf-utr"
              className="text-input text-input-compact"
              type="text"
              value={facts.utrOrRefId}
              onChange={(e) => onChangeFact('utrOrRefId', e.target.value)}
              placeholder="e.g., 412345678901"
            />
          </div>

          <div className="fact-field">
            <label htmlFor="cf-1930-ack">1930 / Cybercrime reference (if obtained)</label>
            <input
              id="cf-1930-ack"
              className="text-input text-input-compact"
              type="text"
              value={facts.helpline1930Ack}
              onChange={(e) => onChangeFact('helpline1930Ack', e.target.value)}
              placeholder="e.g., Ack No. from 1930 call"
            />
          </div>

          <div className="fact-field fact-field-full">
            <label htmlFor="cf-suspect">Suspect phone, SMS header, UPI ID, or URL</label>
            <input
              id="cf-suspect"
              className="text-input text-input-compact"
              type="text"
              value={facts.suspectContactOrHandle}
              onChange={(e) => onChangeFact('suspectContactOrHandle', e.target.value)}
              placeholder="e.g., unknown number +91-98..., fake-kyc.example"
            />
          </div>

          <div className="fact-field">
            <label htmlFor="cf-contact-desc">How initial contact happened (factual)</label>
            <textarea
              id="cf-contact-desc"
              className="text-input text-input-compact"
              rows={2}
              value={facts.contactDescription}
              onChange={(e) => onChangeFact('contactDescription', e.target.value)}
              placeholder="e.g., WhatsApp message with e-Challan .apk file."
            />
          </div>

          <div className="fact-field">
            <label htmlFor="cf-user-actions">What you observed / actions you took (factual)</label>
            <textarea
              id="cf-user-actions"
              className="text-input text-input-compact"
              rows={2}
              value={facts.userActionsTaken}
              onChange={(e) => onChangeFact('userActionsTaken', e.target.value)}
              placeholder="e.g., Disconnected Wi-Fi and called bank from clean phone."
            />
          </div>
        </div>
      </section>

      {mode === 'timeline' && (
        <>
          <section className="card" aria-labelledby="timeline-heading">
            <div className="timeline-header-row">
              <div>
                <h2 id="timeline-heading" className="section-heading">
                  Chronological Incident Timeline
                </h2>
                <p className="section-sub" style={{ marginBottom: 0 }}>
                  Events distinguish confirmed versus suspected status and exact timestamp
                  provenance. Unknown times remain reported windows rather than fabricated times.
                </p>
              </div>
              <div className="timeline-legend" aria-label="Timeline category legend">
                <span className="legend-item">
                  <span className="legend-dot tl-node-reported" aria-hidden="true" /> Reported
                </span>
                <span className="legend-item">
                  <span className="legend-dot tl-node-confirmed" aria-hidden="true" /> Confirmed
                </span>
                <span className="legend-item">
                  <span className="legend-dot tl-node-suspected" aria-hidden="true" /> Suspected
                </span>
                <span className="legend-item">
                  <span className="legend-dot tl-node-action" aria-hidden="true" /> User Action
                </span>
                <span className="legend-item">
                  <span className="legend-dot tl-node-contained" aria-hidden="true" /> Contained
                </span>
                <span className="legend-item">
                  <span className="legend-dot tl-node-risk" aria-hidden="true" /> Open Risk / Gap
                </span>
              </div>
            </div>

            <ol className="timeline-track">
              {artifacts.timeline.map((item) => {
                const catMeta = CATEGORY_META[item.category];
                return (
                  <li key={item.id} className={`timeline-step timeline-${item.certainty}`}>
                    <span className={`timeline-node ${catMeta.nodeClass}`} aria-hidden="true">
                      {catMeta.icon}
                    </span>
                    <div className="timeline-card">
                      <div className="timeline-top">
                        <div className="timeline-meta-left">
                          <span className="timeline-time">{item.timeLabel}</span>
                          <span className={`timestamp-source ts-${item.timestampSource}`}>
                            {TIMESTAMP_SOURCE_LABEL[item.timestampSource]}
                          </span>
                        </div>
                        <div className="timeline-meta-right">
                          <span className="badge badge-neutral timeline-cat-badge">
                            {catMeta.label}
                          </span>
                          <span
                            className={`badge ${
                              item.certainty === 'CONFIRMED'
                                ? 'badge-LOW'
                                : item.certainty === 'SUSPECTED'
                                  ? 'badge-HIGH'
                                  : 'badge-MODERATE'
                            }`}
                          >
                            {item.certainty}
                          </span>
                        </div>
                      </div>
                      <strong className="timeline-title">{item.title}</strong>
                      <p className="timeline-detail">{item.detail}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Compact Situation Summary Grid */}
          <section
            className="facts-breakdown-grid"
            aria-label="Facts, suspicions, missing info, and remaining risks"
          >
            <div className="card">
              <h3 className="section-heading-sm">Confirmed Facts ({artifacts.confirmedFacts.length})</h3>
              <ul className="context-bullets">
                {artifacts.confirmedFacts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>

            <div className="card">
              <h3 className="section-heading-sm">Suspected Events ({artifacts.suspectedEvents.length})</h3>
              {artifacts.suspectedEvents.length > 0 ? (
                <ul className="context-bullets">
                  {artifacts.suspectedEvents.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              ) : (
                <p className="section-sub" style={{ margin: 0 }}>
                  No additional unconfirmed suspicions recorded.
                </p>
              )}
            </div>

            <div className="card">
              <h3 className="section-heading-sm">
                Missing Information ({artifacts.missingInformation.length})
              </h3>
              {artifacts.missingInformation.length > 0 ? (
                <ul className="context-bullets">
                  {artifacts.missingInformation.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              ) : (
                <p className="section-sub" style={{ margin: 0 }}>
                  Key reference timestamps and details are filled in.
                </p>
              )}
            </div>

            <div className="card">
              <h3 className="section-heading-sm">
                Remaining Open Risks ({artifacts.remainingRisks.length})
              </h3>
              {artifacts.remainingRisks.length > 0 ? (
                <ul className="context-bullets">
                  {artifacts.remainingRisks.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="section-sub" style={{ margin: 0 }}>
                  All checked surfaces are verified clear or not exposed.
                </p>
              )}
            </div>
          </section>

          <div className="stage-bridge no-print">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigateTab('actions')}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back to Action &amp; Verify
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onNavigateTab('drafts')}
            >
              Continue to Draft Reports
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </>
      )}

      {mode === 'drafts' && (
        <>
          <div className="draft-notice-banner" role="note">
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong>User-Reviewed Drafts Only — Not Submitted:</strong> AfterClick does not file
              complaints or bank disputes on your behalf. Replace placeholders like{' '}
              <code>[INSERT ...]</code>, verify facts, and submit directly on official portals or
              your bank&apos;s official channel.
            </div>
          </div>

          {/* Compact Executive Readiness Dossier Summary before Official Document Previews */}
          <section className="card dossier-strip" aria-label="Report fact readiness summary">
            <div className="dossier-stat">
              <span>Confirmed Facts</span>
              <strong>{artifacts.confirmedFacts.length} recorded</strong>
            </div>
            <div className="dossier-stat">
              <span>Suspected Events</span>
              <strong>{artifacts.suspectedEvents.length} flagged</strong>
            </div>
            <div className="dossier-stat">
              <span>Missing Fields</span>
              <strong>{artifacts.missingInformation.length} placeholders</strong>
            </div>
            <div className="dossier-stat">
              <span>Privacy Filter</span>
              <strong className="dossier-privacy-ok">Active (Redacting Secrets)</strong>
            </div>
          </section>

          <div aria-live="polite" className="draft-live-status">
            {copiedId === 'cyber' && (
              <span className="status-toast-ok">
                <CheckCircle2 size={14} aria-hidden="true" /> Draft A narrative copied to
                clipboard.
              </span>
            )}
            {copiedId === 'bank' && (
              <span className="status-toast-ok">
                <CheckCircle2 size={14} aria-hidden="true" /> Draft B bank dispute copied to
                clipboard.
              </span>
            )}
            {downloadedId === 'cyber' && (
              <span className="status-toast-ok">
                <CheckCircle2 size={14} aria-hidden="true" /> Downloaded{' '}
                <code>afterclick-cybercrime-draft.txt</code>.
              </span>
            )}
            {downloadedId === 'bank' && (
              <span className="status-toast-ok">
                <CheckCircle2 size={14} aria-hidden="true" /> Downloaded{' '}
                <code>afterclick-bank-dispute-draft.txt</code>.
              </span>
            )}
            {copyBlocked && (
              <div className="privacy-alert" role="status">
                Clipboard access was blocked by this browser—use the Download .txt buttons below.
              </div>
            )}
          </div>

          {/* Document A: Official Document Sheet Presentation */}
          <section className="doc-sheet" aria-labelledby="draft-cyber-heading">
            <div className="doc-sheet-head">
              <div>
                <div className="doc-sheet-kicker">
                  <FileText size={13} aria-hidden="true" />
                  Document A &bull; National Cyber Crime Reporting Portal
                </div>
                <h2 id="draft-cyber-heading" className="doc-sheet-title">
                  Draft A: Cybercrime Portal Incident Narrative (<code>cybercrime.gov.in</code>)
                </h2>
              </div>

              <div className="draft-btn-row no-print">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    handleCopy('cyber', artifacts.cybercrimeValidation.sanitizedText)
                  }
                >
                  {copiedId === 'cyber' ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {copiedId === 'cyber' ? 'Copied Draft A!' : 'Copy Narrative Draft'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    handleDownload(
                      'cyber',
                      'afterclick-cybercrime-draft.txt',
                      artifacts.cybercrimeValidation.sanitizedText
                    )
                  }
                >
                  <Download size={14} aria-hidden="true" />
                  Download Draft A (.txt)
                </button>
              </div>
            </div>

            <div className="doc-sheet-meta">
              <span
                className={`badge ${
                  artifacts.cybercrimeValidation.meetsMinLength200 ? 'badge-LOW' : 'badge-MODERATE'
                }`}
              >
                {artifacts.cybercrimeValidation.meetsMinLength200 ? (
                  <CheckCircle2 size={12} aria-hidden="true" />
                ) : (
                  <FileWarning size={12} aria-hidden="true" />
                )}
                Length: {artifacts.cybercrimeValidation.charCount} chars (200+ min check)
              </span>

              <span
                className={`badge ${
                  artifacts.cybercrimeValidation.forbiddenCharsFound.length === 0
                    ? 'badge-LOW'
                    : 'badge-HIGH'
                }`}
              >
                {artifacts.cybercrimeValidation.forbiddenCharsFound.length === 0
                  ? 'Portal-safe characters (sanitized)'
                  : `Sanitized symbols: ${artifacts.cybercrimeValidation.forbiddenCharsFound.join(' ')}`}
              </span>

              <span className="badge badge-LOW">Privacy redaction active</span>
            </div>

            <pre className="doc-paper draft-preview">
              {artifacts.cybercrimeValidation.sanitizedText}
            </pre>

            <details className="doc-guidance-details">
              <summary>Portal filing guidance &amp; upload limits (advisory)</summary>
              <p style={{ margin: '8px 0 0', fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                Advisory guideline only (not connected to live portal validation): portal
                submissions typically enforce 200+ narrative characters, disallow symbols such as{' '}
                <code>@ # $ ^ ~ |</code>, and accept JPG, PNG, or PDF screenshots under 5–10 MB.
              </p>
            </details>
          </section>

          {/* Document B: Official Bank Dispute Document Sheet */}
          <section className="doc-sheet" aria-labelledby="draft-bank-heading">
            <div className="doc-sheet-head">
              <div>
                <div className="doc-sheet-kicker">
                  <FileCheck2 size={13} aria-hidden="true" />
                  Document B &bull; Bank Written Grievance Notice
                </div>
                <div className="draft-header-split">
                  <h2 id="draft-bank-heading" className="doc-sheet-title">
                    Draft B: Bank Written Dispute Notice (RBI Guidelines)
                  </h2>
                </div>
              </div>

              <div className="draft-btn-row no-print">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleCopy('bank', artifacts.bankDisputeDraft)}
                >
                  {copiedId === 'bank' ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Copy size={14} aria-hidden="true" />
                  )}
                  {copiedId === 'bank' ? 'Copied Draft B!' : 'Copy Bank Dispute Draft'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    handleDownload(
                      'bank',
                      'afterclick-bank-dispute-draft.txt',
                      artifacts.bankDisputeDraft
                    )
                  }
                >
                  <Download size={14} aria-hidden="true" />
                  Download Draft B (.txt)
                </button>
              </div>
            </div>

            <div className="doc-sheet-meta">
              <span className={`badge ${hasFinancialDebit ? 'badge-CRITICAL' : 'badge-neutral'}`}>
                {hasFinancialDebit
                  ? 'Recommended now — unauthorized debit confirmed'
                  : 'Optional template — no debit confirmed yet'}
              </span>
              <span className="badge badge-neutral">
                Conditional RBI Circular framing (no guaranteed refund claims)
              </span>
            </div>

            <pre className="doc-paper draft-preview">{artifacts.bankDisputeDraft}</pre>
          </section>

          <div className="stage-bridge no-print">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigateTab('timeline')}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back to Timeline &amp; Facts
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onNavigateTab('actions')}
            >
              Return to Action &amp; Verify
            </button>
          </div>
        </>
      )}
    </div>
  );
}
