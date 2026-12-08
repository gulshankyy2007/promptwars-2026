import { AlertCircle, ArrowRight, Search, ShieldAlert } from 'lucide-react';
import { useMemo, useState } from 'react';
import { matchScenariosFromText } from '../engine/matcher';
import { inspectSensitiveData } from '../engine/privacy';
import { SCENARIOS, getScenarioById } from '../engine/scenarios';
import type { ScenarioId } from '../engine/types';

interface LandingTriageProps {
  onSelectScenario: (scenarioId: ScenarioId) => void;
}

export function LandingTriage({ onSelectScenario }: LandingTriageProps) {
  const [quickText, setQuickText] = useState('');

  const privacyCheck = useMemo(() => inspectSensitiveData(quickText), [quickText]);
  const matches = useMemo(() => matchScenariosFromText(quickText), [quickText]);

  return (
    <div>
      <section className="card hero-card">
        <h1>What happened? Get clear, prioritized steps in under 60 seconds.</h1>
        <p className="hero-lead">
          Clicking a link, installing a suspicious <code>.apk</code>, and losing money through UPI
          each require a completely different response order. Pick your situation below to get a
          tailored Indian cyber incident response plan—without sharing passwords, OTPs, or personal
          documents.
        </p>

        <div className="fast-alert-strip">
          <div className="fast-alert-copy">
            <AlertCircle size={20} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong>Money was just deducted?</strong> The first 1–2 hours (&ldquo;Golden
              Hour&rdquo;) are critical for <strong>1930</strong> to place a hold on funds. Start the
              guided financial fraud plan right away.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => onSelectScenario('financial_fraud')}
          >
            Money Deducted — Start Now
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      <section className="card triage-helper-card">
        <h2 className="section-title">
          <Search size={18} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          Not sure which option fits? Describe what happened (Optional)
        </h2>
        <p className="section-subtitle">
          Uses a local keyword matcher inside your browser (no AI server call).{' '}
          <strong>Never type OTPs, UPI PINs, passwords, card numbers, or Aadhaar numbers.</strong>
        </p>

        <textarea
          className="text-input"
          rows={2}
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
          placeholder="Example: Installed e-Challan apk from WhatsApp 30 minutes ago, or clicked fake KYC link..."
          aria-label="Describe what happened without entering passwords or OTPs"
        />

        {privacyCheck.hasSensitiveData && (
          <div className="privacy-alert" role="alert">
            <div className="privacy-alert-header">
              <span>
                <ShieldAlert size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                Sensitive Data Detected — Please Remove Immediately
              </span>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.8rem' }}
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
                    className="btn btn-primary"
                    onClick={() => onSelectScenario(sc.id)}
                  >
                    Assess This
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section aria-labelledby="scenario-heading">
        <h2 id="scenario-heading" className="section-title" style={{ marginBottom: 12 }}>
          Or choose the incident that best matches your situation
        </h2>
        <div className="scenario-grid">
          {SCENARIOS.map((scenario) => (
            <button
              key={scenario.id}
              type="button"
              className="scenario-card"
              onClick={() => onSelectScenario(scenario.id)}
            >
              <div>
                <div style={{ marginBottom: 8 }}>
                  <span className={`badge badge-${scenario.defaultUrgencyHint}`}>
                    Typical urgency: {scenario.defaultUrgencyHint}
                  </span>
                </div>
                <h3>{scenario.title}</h3>
                <p>{scenario.description}</p>
                <ul className="scenario-examples">
                  {scenario.examples.map((ex) => (
                    <li key={ex}>{ex}</li>
                  ))}
                </ul>
              </div>
              <div className="scenario-footer">
                <span>Answer quick follow-up questions</span>
                <ArrowRight size={16} aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
