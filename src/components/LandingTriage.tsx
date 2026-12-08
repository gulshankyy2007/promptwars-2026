import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileWarning,
  Info,
  KeyRound,
  Link2Off,
  Lock,
  PhoneCall,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Terminal,
  UserX,
  VideoOff,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { matchScenariosFromText } from '../engine/matcher';
import { inspectSensitiveData } from '../engine/privacy';
import { SCENARIOS, getScenarioById } from '../engine/scenarios';
import type { ScenarioDefinition, ScenarioId, SeverityLevel } from '../engine/types';

interface LandingTriageProps {
  activeScenarioId: ScenarioId | null;
  hasGeneratedResults: boolean;
  onSelectScenario: (scenarioId: ScenarioId) => void;
  onResumeSession: (target: 'questions' | 'results') => void;
  onClearSession: () => void;
}

const SCENARIO_ICONS: Record<ScenarioId, ReactNode> = {
  financial_fraud: <Wallet size={20} aria-hidden="true" />,
  malicious_apk: <FileWarning size={20} aria-hidden="true" />,
  remote_access_extortion: <VideoOff size={20} aria-hidden="true" />,
  credentials_disclosed: <KeyRound size={20} aria-hidden="true" />,
  suspicious_link: <Link2Off size={20} aria-hidden="true" />,
  account_compromise: <UserX size={20} aria-hidden="true" />,
  sim_swap: (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 20h.01" />
      <path d="M7 20v-4" />
      <path d="M12 20v-8" />
      <path d="M17 20V8" />
      <path d="M22 4 12 14" />
      <path d="M16 4h6v6" />
    </svg>
  ),
  device_lost_or_scam_contact: <Smartphone size={20} aria-hidden="true" />,
};

const URGENCY_ICONS: Record<SeverityLevel, ReactNode> = {
  CRITICAL: <AlertOctagon size={13} aria-hidden="true" />,
  HIGH: <AlertTriangle size={13} aria-hidden="true" />,
  MODERATE: <Info size={13} aria-hidden="true" />,
  LOW: <CheckCircle2 size={13} aria-hidden="true" />,
};

const QUICK_EXAMPLES = [
  'Installed e-Challan.apk from WhatsApp',
  'Scanned QR code and money debited via UPI',
  'Video call threatening Digital Arrest',
  'Phone suddenly shows No Service (SIM swap)',
];

const GROUP_URGENT_IDS: ScenarioId[] = [
  'financial_fraud',
  'malicious_apk',
  'remote_access_extortion',
  'credentials_disclosed',
];

const GROUP_ACCOUNT_IDS: ScenarioId[] = [
  'suspicious_link',
  'account_compromise',
  'sim_swap',
  'device_lost_or_scam_contact',
];

function ScenarioModule({
  scenario,
  isActive,
  onSelect,
}: {
  scenario: ScenarioDefinition;
  isActive: boolean;
  onSelect: (id: ScenarioId) => void;
}) {
  const [showExamples, setShowExamples] = useState(false);
  const examplesPanelId = `examples-${scenario.id}`;

  return (
    <article
      className={`scenario-card scenario-mod-${scenario.defaultUrgencyHint} ${
        isActive ? 'scenario-card-active' : ''
      }`}
    >
      <div>
        <div className="scenario-card-top">
          <span className="scenario-icon-box" aria-hidden="true">
            {SCENARIO_ICONS[scenario.id]}
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="scenario-title-line">
              <h3>{scenario.title}</h3>
              {isActive && <span className="active-pill-inline">Active</span>}
            </div>
            <p>{scenario.description}</p>
          </div>
        </div>

        <div className="scenario-examples-wrap">
          <button
            type="button"
            className="scenario-examples-toggle"
            aria-expanded={showExamples}
            aria-controls={examplesPanelId}
            onClick={() => setShowExamples((prev) => !prev)}
          >
            <span>{showExamples ? 'Hide common signs' : 'Common signs'}</span>
            {showExamples ? (
              <ChevronUp size={14} aria-hidden="true" />
            ) : (
              <ChevronDown size={14} aria-hidden="true" />
            )}
          </button>

          {showExamples && (
            <ul id={examplesPanelId} className="scenario-tags-list">
              {scenario.examples.map((ex) => (
                <li key={ex} className="scenario-tag">
                  {ex}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="scenario-footer">
        <span className={`urgency-label badge badge-${scenario.defaultUrgencyHint}`}>
          {URGENCY_ICONS[scenario.defaultUrgencyHint]}
          {scenario.defaultUrgencyHint}
        </span>

        <button
          type="button"
          className={`btn btn-sm scenario-start-btn ${isActive ? 'btn-primary' : 'btn-accent'}`}
          aria-label={`${isActive ? 'Resume assessment' : 'Start assessment'}: ${scenario.title}`}
          onClick={() => onSelect(scenario.id)}
        >
          {isActive ? 'Resume' : 'Start assessment'}
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export function LandingTriage({
  activeScenarioId,
  hasGeneratedResults,
  onSelectScenario,
  onResumeSession,
  onClearSession,
}: LandingTriageProps) {
  const [quickText, setQuickText] = useState('');
  const [pendingSwitchScenarioId, setPendingSwitchScenarioId] = useState<ScenarioId | null>(null);

  const privacyCheck = useMemo(() => inspectSensitiveData(quickText), [quickText]);
  const matches = useMemo(() => matchScenariosFromText(quickText), [quickText]);

  const urgentScenarios = GROUP_URGENT_IDS.map((id) => getScenarioById(id));
  const accountScenarios = GROUP_ACCOUNT_IDS.map((id) => getScenarioById(id));

  const groupedCount = urgentScenarios.length + accountScenarios.length;
  const fallbackExtras =
    groupedCount === SCENARIOS.length
      ? []
      : SCENARIOS.filter(
          (s) => !GROUP_URGENT_IDS.includes(s.id) && !GROUP_ACCOUNT_IDS.includes(s.id)
        );

  const handleRequestSelect = (scenarioId: ScenarioId) => {
    if (!activeScenarioId) {
      onSelectScenario(scenarioId);
      return;
    }
    if (scenarioId === activeScenarioId) {
      onResumeSession(hasGeneratedResults ? 'results' : 'questions');
      return;
    }
    setPendingSwitchScenarioId(scenarioId);
  };

  const activeScenario = activeScenarioId ? getScenarioById(activeScenarioId) : null;
  const pendingScenario = pendingSwitchScenarioId
    ? getScenarioById(pendingSwitchScenarioId)
    : null;

  return (
    <div className="landing-stack">
      {activeScenario && (
        <aside className="session-resume-banner" aria-label="Active incident session">
          <div className="session-resume-copy">
            <strong>Session Saved in Browser Memory:</strong> {activeScenario.title}
            <span>
              Your questions, exposure verifications, checklist steps, and report facts remain intact.
            </span>
          </div>
          <div className="session-resume-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onResumeSession(hasGeneratedResults ? 'results' : 'questions')}
            >
              {hasGeneratedResults ? 'Return to Workspace' : 'Resume Questions'}
              <ArrowRight size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onResumeSession('questions')}
            >
              Edit Answers
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setPendingSwitchScenarioId(null);
                onClearSession();
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Discard Session
            </button>
          </div>
        </aside>
      )}

      {pendingScenario && activeScenario && (
        <div className="switch-confirm-box" role="alertdialog" aria-labelledby="switch-confirm-title">
          <div id="switch-confirm-title" style={{ fontWeight: 700, marginBottom: 4 }}>
            Switch from &ldquo;{activeScenario.shortLabel}&rdquo; to &ldquo;{pendingScenario.shortLabel}&rdquo;?
          </div>
          <p style={{ margin: '0 0 10px', fontSize: 'var(--text-sm)' }}>
            Starting a new category replaces your current session&apos;s answers, verification
            checks, and draft inputs in browser memory.
          </p>
          <div className="session-resume-actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                const target = pendingScenario.id;
                setPendingSwitchScenarioId(null);
                onSelectScenario(target);
              }}
            >
              Yes, Start {pendingScenario.shortLabel}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPendingSwitchScenarioId(null)}
            >
              Cancel &amp; Keep Current Session
            </button>
          </div>
        </div>
      )}

      {/* Cyber Incident Command Centre Dark Hero */}
      <section className="hero-command" aria-labelledby="hero-heading">
        <div className="hero-command-grid">
          <div className="hero-command-main">
            <div className="hero-telemetry-row">
              <span className="cmd-status-pill">
                <ShieldCheck size={14} aria-hidden="true" />
                Client-Side Triage • Browser Memory Only
              </span>
              <span className="cmd-csp-pill">
                <Lock size={12} aria-hidden="true" />
                Zero Servers • CSP Isolated
              </span>
            </div>

            <h1 id="hero-heading" className="hero-command-title">
              Clicked a suspicious link, installed an app, or lost money?{' '}
              <span className="hero-command-accent">Know your exact next steps.</span>
            </h1>

            <p className="hero-command-lead">
              A deterministic cyber-incident workspace for Indian users: map five exposure domains,
              unlock safe credential recovery, and build factual reports without external AI or
              data sharing.
            </p>

            {/* Compact 3-Stage Command Workflow Visualization */}
            <div className="workflow-pipeline" aria-label="Three-stage workflow">
              <div className="workflow-stage">
                <span className="workflow-num">01</span>
                <div>
                  <strong>Identify Incident</strong>
                  <span>Pick or describe trigger</span>
                </div>
              </div>
              <ArrowRight className="workflow-arrow" size={16} aria-hidden="true" />
              <div className="workflow-stage">
                <span className="workflow-num">02</span>
                <div>
                  <strong>Verify Context</strong>
                  <span>Isolate facts vs unknowns</span>
                </div>
              </div>
              <ArrowRight className="workflow-arrow" size={16} aria-hidden="true" />
              <div className="workflow-stage">
                <span className="workflow-num">03</span>
                <div>
                  <strong>Exposure Map &amp; Drafts</strong>
                  <span>Gated steps &amp; filings</span>
                </div>
              </div>
            </div>
          </div>

          <aside className="hero-command-aside" aria-label="Immediate financial fraud and authority references">
            <div className="cmd-emergency-panel">
              <div className="cmd-emergency-header">
                <AlertCircle size={18} aria-hidden="true" />
                <h2>Money already deducted?</h2>
              </div>
              <p>
                Call <strong>1930</strong> right now with your 12-digit UTR so banks and I4C
                CFCFRMS can attempt a hold before funds move onward. Reporting quickly is vital,
                though recovery is not guaranteed.
              </p>
              <div className="cmd-emergency-actions">
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleRequestSelect('financial_fraud')}
                >
                  Money Deducted — Start Now
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
                <a className="btn btn-header-ghost btn-sm" href="tel:1930">
                  <PhoneCall size={14} aria-hidden="true" />
                  Dial 1930
                </a>
              </div>
            </div>

            <div className="cmd-trust-panel">
              <div className="cmd-trust-label">
                <Terminal size={13} aria-hidden="true" />
                Advisory Alignment (India)
              </div>
              <div className="cmd-trust-tags">
                <span>I4C / 1930</span>
                <span>cybercrime.gov.in</span>
                <span>RBI Circulars</span>
                <span>NPCI UPI</span>
                <span>CERT-In</span>
                <span>Sanchar Saathi</span>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* Incident Entry Console */}
      <section className="card cmd-triage-console" aria-labelledby="quick-triage-heading">
        <div className="quick-triage-head">
          <div>
            <h2 id="quick-triage-heading" className="section-heading">
              <Search
                size={18}
                style={{ verticalAlign: 'text-bottom', marginRight: 7, color: 'var(--accent)' }}
                aria-hidden="true"
              />
              Incident Finder — Describe What Happened (Optional)
            </h2>
            <p className="section-sub" style={{ marginBottom: 0 }}>
              Local keyword matching (no server calls).{' '}
              <strong>Never type OTPs, UPI PINs, passwords, card numbers, or Aadhaar.</strong>
            </p>
          </div>
          {quickText.trim().length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setQuickText('')}
            >
              <X size={14} aria-hidden="true" />
              Clear text
            </button>
          )}
        </div>

        <div className="example-chips" style={{ marginTop: 12 }} aria-label="Sample incident descriptions">
          {QUICK_EXAMPLES.map((sample) => (
            <button
              key={sample}
              type="button"
              className="example-chip"
              onClick={() => setQuickText(sample)}
            >
              {sample}
            </button>
          ))}
        </div>

        <label htmlFor="quick-triage-input" className="sr-only">
          Describe what happened without entering passwords or OTPs
        </label>
        <textarea
          id="quick-triage-input"
          className="text-input"
          rows={2}
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
          placeholder="Example: Installed e-Challan apk from WhatsApp 30 minutes ago..."
          aria-label="Describe what happened without entering passwords or OTPs"
        />

        {privacyCheck.hasSensitiveData && (
          <div className="privacy-alert" role="alert">
            <div className="privacy-alert-header">
              <span>
                <ShieldAlert
                  size={16}
                  style={{ verticalAlign: 'text-bottom', marginRight: 6 }}
                  aria-hidden="true"
                />
                Sensitive Data Detected — Please Remove Immediately
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setQuickText(privacyCheck.redactedText)}
              >
                Redact Sensitive Text
              </button>
            </div>
            <div>
              Detected: {privacyCheck.findings.map((f) => f.label).join(', ')}. AfterClick never
              needs OTPs, PINs, card numbers, passwords, or ID numbers.
            </div>
          </div>
        )}

        <div aria-live="polite">
          {matches.length > 0 ? (
            <div className="match-suggestions">
              {matches.map((match) => {
                const sc = getScenarioById(match.scenarioId);
                return (
                  <div key={match.scenarioId} className="match-item">
                    <div>
                      <strong>Suggested Module: {sc.title}</strong>
                      <div className="match-reason">{match.reason}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-accent btn-sm"
                      onClick={() => handleRequestSelect(sc.id)}
                    >
                      Assess This
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            quickText.trim().length >= 10 && (
              <p className="empty-match-hint">
                No automatic keyword match found—choose the closest incident module below.
              </p>
            )
          )}
        </div>
      </section>

      {/* Selectable Incident Modules */}
      <section aria-label="Incident categories">
        <div className="scenario-group">
          <div className="scenario-group-header">
            <h2>High-Priority Modules: Money, Sideloaded Apps &amp; Credential Exposure</h2>
            <span>Select if unauthorized debits, APKs, screen sharing, or OTP leaks occurred</span>
          </div>
          <div className="scenario-grid">
            {urgentScenarios.map((scenario) => (
              <ScenarioModule
                key={scenario.id}
                scenario={scenario}
                isActive={activeScenarioId === scenario.id}
                onSelect={handleRequestSelect}
              />
            ))}
          </div>
        </div>

        <div className="scenario-group">
          <div className="scenario-group-header">
            <h2>Access &amp; Channel Modules: Links, Account Takeover, SIM &amp; Scam Contact</h2>
            <span>Select for phishing links, hacked accounts, signal loss, or stolen devices</span>
          </div>
          <div className="scenario-grid">
            {accountScenarios.map((scenario) => (
              <ScenarioModule
                key={scenario.id}
                scenario={scenario}
                isActive={activeScenarioId === scenario.id}
                onSelect={handleRequestSelect}
              />
            ))}
            {fallbackExtras.map((scenario) => (
              <ScenarioModule
                key={scenario.id}
                scenario={scenario}
                isActive={activeScenarioId === scenario.id}
                onSelect={handleRequestSelect}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
