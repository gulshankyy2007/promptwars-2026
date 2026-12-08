import {
  AlertTriangle,
  ClipboardList,
  Compass,
  HelpCircle,
  PhoneCall,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { BrandLogo } from './BrandLogo';

export type AppStep = 'landing' | 'questions' | 'results';

interface HeaderProps {
  currentStep: AppStep;
  hasActiveSession: boolean;
  hasGeneratedResults: boolean;
  onNavigate: (target: AppStep) => void;
  onReset: () => void;
}

export function Header({
  currentStep,
  hasActiveSession,
  hasGeneratedResults,
  onNavigate,
  onReset,
}: HeaderProps) {
  const [showEmergency, setShowEmergency] = useState(false);

  return (
    <header className="site-header no-print">
      <div className="container header-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => onNavigate('landing')}
          title={
            hasActiveSession
              ? 'View scenarios overview (keeps your active session safe)'
              : 'AfterClick home'
          }
        >
          <BrandLogo variant="on-dark" size="md" showTagline />
        </button>

        <nav className="header-nav" aria-label="Primary application navigation">
          <button
            type="button"
            className={`header-nav-link ${currentStep === 'landing' ? 'active' : ''}`}
            aria-current={currentStep === 'landing' ? 'page' : undefined}
            onClick={() => onNavigate('landing')}
          >
            <Compass size={14} aria-hidden="true" />
            <span>Scenarios</span>
          </button>

          {hasActiveSession && (
            <>
              <button
                type="button"
                className={`header-nav-link ${currentStep === 'questions' ? 'active' : ''}`}
                aria-current={currentStep === 'questions' ? 'page' : undefined}
                onClick={() => onNavigate('questions')}
              >
                <HelpCircle size={14} aria-hidden="true" />
                <span>Questions</span>
              </button>

              <button
                type="button"
                className={`header-nav-link ${currentStep === 'results' ? 'active' : ''}`}
                aria-current={currentStep === 'results' ? 'page' : undefined}
                onClick={() => onNavigate('results')}
                title={
                  hasGeneratedResults
                    ? 'Open your prioritized workspace'
                    : 'Generate & open your prioritized workspace'
                }
              >
                <ClipboardList size={14} aria-hidden="true" />
                <span>Workspace</span>
              </button>
            </>
          )}
        </nav>

        <div className="header-actions">
          <span
            className="header-privacy-pill"
            title="Runs strictly in browser memory. Nothing is sent to any server."
          >
            <ShieldCheck size={14} aria-hidden="true" />
            <span>100% Local • Zero Data Stored</span>
          </span>

          <button
            type="button"
            className="btn btn-danger btn-sm"
            aria-expanded={showEmergency}
            aria-controls="emergency-1930-drawer"
            onClick={() => setShowEmergency((prev) => !prev)}
          >
            <PhoneCall size={14} aria-hidden="true" />
            <span>
              {showEmergency ? (
                'Hide 1930'
              ) : (
                <>
                  <span className="hide-xs">Emergency: </span>1930
                </>
              )}
            </span>
          </button>

          {hasActiveSession && (
            <button
              type="button"
              className="btn btn-header-ghost btn-sm"
              onClick={onReset}
              title="Wipe all session answers and return to start"
              aria-label="Clear Session"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>
                Clear<span className="hide-xs"> Session</span>
              </span>
            </button>
          )}
        </div>
      </div>

      {showEmergency && (
        <aside
          id="emergency-1930-drawer"
          className="emergency-drawer"
          aria-label="1930 Financial Fraud Emergency"
        >
          <div className="container emergency-drawer-grid">
            <div className="emergency-drawer-copy">
              <p className="emergency-drawer-title">
                <AlertTriangle size={16} aria-hidden="true" />
                Lost Money via UPI, Card, or Net Banking? Call 1930 Immediately
              </p>
              <p>
                Keep ready: <strong>12-digit UTR / Transaction ID</strong>, bank name, deducted
                amount, and timestamp. Also report on{' '}
                <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer">
                  cybercrime.gov.in
                </a>{' '}
                and call your bank&apos;s official number printed on your card. Never share OTPs or
                UPI PINs.
              </p>
            </div>
            <div className="emergency-drawer-btns">
              <a className="btn btn-danger btn-sm" href="tel:1930">
                <PhoneCall size={14} aria-hidden="true" />
                Dial 1930
              </a>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowEmergency(false)}
                aria-label="Close 1930 emergency drawer"
              >
                <X size={14} aria-hidden="true" />
                Close
              </button>
            </div>
          </div>
        </aside>
      )}
    </header>
  );
}
