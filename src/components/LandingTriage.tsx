import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileWarning,
  Info,
  KeyRound,
  Link2Off,
  PhoneCall,
  Search,
  ShieldAlert,
  ShieldCheck,
  SignalZero,
  Smartphone,
  UserX,
  VideoOff,
  Wallet,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { matchScenariosFromText } from '../engine/matcher';
import { inspectSensitiveData } from '../engine/privacy';
import { SCENARIOS, getScenarioById } from '../engine/scenarios';
import type { ScenarioDefinition, ScenarioId, SeverityLevel } from '../engine/types';

interface LandingTriageProps {
  onSelectScenario: (scenarioId: ScenarioId) => void;
}

const SCENARIO_ICONS: Record<ScenarioId, ReactNode> = {
  financial_fraud: <Wallet size={20} aria-hidden="true" />,
  malicious_apk: <FileWarning size={20} aria-hidden="true" />,
  remote_access_extortion: <VideoOff size={20} aria-hidden="true" />,
  credentials_disclosed: <KeyRound size={20} aria-hidden="true" />,
  suspicious_link: <Link2Off size={20} aria-hidden="true" />,
  account_compromise: <UserX size={20} aria-hidden="true" />,
  sim_swap: <SignalZero size={20} aria-hidden="true" />,
  device_lost_or_scam_contact: <Smartphone size={20} aria-hidden="true" />,
};

const URGENCY_ICONS: Record<SeverityLevel, ReactNode> = {
  CRITICAL: <AlertOctagon size={14} aria-hidden="true" />,
  HIGH: <AlertTriangle size={14} aria-hidden="true" />,
  MODERATE: <Info size={14} aria-hidden="true" />,
  LOW: <CheckCircle2 size={14} aria-hidden="true" />,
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

function ScenarioCard({
  scenario,
  onSelect,
}: {
  scenario: ScenarioDefinition;
  onSelect: (id: ScenarioId) => void;
}) {
  return (
    <button
      type="button"
      className="scenario-card"
      onClick={() => onSelect(scenario.id)}
    >
      <div>
        <div className="scenario-card-top">
          <span className="scenario-icon-box" aria-hidden="true">
            {SCENARIO_ICONS[scenario.id]}
          </span>
          <div>
            <h3>{scenario.title}</h3>
            <p>{scenario.description}</p>
          </div>
        </div>
      </div>

      <div className="scenario-tags">
        {scenario.examples.slice(0, 2).map((ex) => (
          <span key={ex} className="scenario-tag">
            {ex}
          </span>
        ))}
      </div>

      <div className="scenario-footer">
        <span className="urgency-label">
          <span className={`urgency-icon-${scenario.defaultUrgencyHint}`}>
            {URGENCY_ICONS[scenario.defaultUrgencyHint]}
          </span>
          Typical urgency: {scenario.defaultUrgencyHint}
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          Start assessment
          <ArrowRight size={15} aria-hidden="true" />
        </span>
      </div>
    </button>
  );
}

export function LandingTriage({ onSelectScenario }: LandingTriageProps) {
  const [quickText, setQuickText] = useState('');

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

  return (
    <div className="landing-stack">
      <section className="hero-shell" aria-labelledby="hero-heading">
        <div className="hero-grid">
          <div>
            <div className="eyebrow-row">
              <span className="eyebrow-pill">
                <ShieldCheck size={14} aria-hidden="true" />
                For Indian Digital Citizens • Browser-Only Triage
              </span>
            </div>

            <h1 id="hero-heading" className="hero-title">
              Clicked a suspicious link, installed an app, or lost money?{' '}
              <span className="hero-title-accent">Know your exact next steps.</span>
            </h1>

            <p className="hero-lead">
              Different incidents need completely different action sequences. Clicking a phishing
              link requires calm cleanup, whereas a sideloaded <code>.apk</code> or UPI debit
              requires device isolation or bank reporting first. Get a structured response plan
              without sharing passwords, OTPs, or ID documents.
            </p>

            <div className="how-strip" aria-label="How AfterClick works">
              <div className="how-step">
                <div className="how-num">Step 01</div>
                <div className="how-label">Pick or describe what happened</div>
              </div>
              <div className="how-step">
                <div className="how-num">Step 02</div>
                <div className="how-label">Answer quick context questions</div>
              </div>
              <div className="how-step">
                <div className="how-num">Step 03</div>
                <div className="how-label">Follow ranked steps &amp; portals</div>
              </div>
            </div>
          </div>

          <aside className="hero-aside" aria-label="Immediate financial fraud and trust references">
            <div className="urgent-callout-card">
              <h2>
                <AlertCircle size={18} aria-hidden="true" />
                Money already deducted?
              </h2>
              <p>
                Prompt reporting to <strong>1930</strong> helps banks and I4C CFCFRMS attempt a hold
                on funds before they move further—though freezing or recovery cannot be guaranteed.
                Keep your 12-digit UTR ready.
              </p>
              <div className="urgent-callout-actions">
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => onSelectScenario('financial_fraud')}
                >
                  Money Deducted — Start Now
                  <ArrowRight size={14} aria-hidden="true" />
                </button>
                <a className="btn btn-secondary btn-sm" href="tel:1930">
                  <PhoneCall size={14} aria-hidden="true" />
                  Dial 1930
                </a>
              </div>
            </div>

            <div className="trust-sources-card">
              <div className="trust-sources-title">Guidance mapped to published Indian sources</div>
              <div className="trust-chips">
                <span className="trust-chip">I4C / 1930</span>
                <span className="trust-chip">cybercrime.gov.in</span>
                <span className="trust-chip">RBI Liability Rules</span>
                <span className="trust-chip">NPCI UPI</span>
                <span className="trust-chip">CERT-In</span>
                <span className="trust-chip">Sanchar Saathi</span>
              </div>
              <p className="trust-footnote">
                Independent guidance tool—not an official portal; does not file reports on your
                behalf.
              </p>
            </div>
          </aside>
        </div>
      </section>

      <section className="card" aria-labelledby="quick-triage-heading">
        <h2 id="quick-triage-heading" className="section-heading">
          <Search size={18} style={{ verticalAlign: 'text-bottom', marginRight: 7 }} aria-hidden="true" />
          Not sure which category fits? Describe what happened (Optional)
        </h2>
        <p className="section-sub">
          Runs a deterministic keyword matcher locally inside your browser (no AI server call).{' '}
          <strong>Never type OTPs, UPI PINs, passwords, card numbers, or Aadhaar numbers.</strong>
        </p>

        <div className="example-chips" aria-label="Sample incident descriptions">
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
          placeholder="Describe briefly in your own words (e.g., Installed e-Challan apk from WhatsApp 30 minutes ago)..."
          aria-label="Describe what happened without entering passwords or OTPs"
        />

        {privacyCheck.hasSensitiveData && (
          <div className="privacy-alert" role="alert">
            <div className="privacy-alert-header">
              <span>
                <ShieldAlert size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} aria-hidden="true" />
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
          {matches.length > 0 && (
            <div className="match-suggestions">
              {matches.map((match) => {
                const sc = getScenarioById(match.scenarioId);
                return (
                  <div key={match.scenarioId} className="match-item">
                    <div>
                      <strong>Suggested: {sc.title}</strong>
                      <div className="match-reason">{match.reason}</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-accent btn-sm"
                      onClick={() => onSelectScenario(sc.id)}
                    >
                      Assess This
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section aria-label="Incident categories">
        <div className="scenario-group">
          <div className="scenario-group-header">
            <h2>Financial Debits, Suspicious Apps &amp; Credential Exposure</h2>
            <span>Highest time sensitivity — select if money, apps, or OTPs are involved</span>
          </div>
          <div className="scenario-grid">
            {urgentScenarios.map((scenario) => (
              <ScenarioCard
                key={scenario.id}
                scenario={scenario}
                onSelect={onSelectScenario}
              />
            ))}
          </div>
        </div>

        <div className="scenario-group">
          <div className="scenario-group-header">
            <h2>Links, Account Takeover, SIM &amp; Scam Communications</h2>
            <span>Select for clicked links, hacked accounts, signal loss, or stolen devices</span>
          </div>
          <div className="scenario-grid">
            {accountScenarios.map((scenario) => (
              <ScenarioCard
                key={scenario.id}
                scenario={scenario}
                onSelect={onSelectScenario}
              />
            ))}
            {fallbackExtras.map((scenario) => (
              <ScenarioCard
                key={scenario.id}
                scenario={scenario}
                onSelect={onSelectScenario}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
