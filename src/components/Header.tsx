import { AlertTriangle, PhoneCall, RotateCcw, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';

interface HeaderProps {
  hasActiveSession: boolean;
  onReset: () => void;
}

export function Header({ hasActiveSession, onReset }: HeaderProps) {
  const [showEmergency, setShowEmergency] = useState(false);

  return (
    <header className="site-header no-print">
      <div className="container header-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={onReset}
          title="Return to AfterClick home"
        >
          <span className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2.5L4.5 5.8V11.6C4.5 16.5 7.7 20.9 12 22.3C16.3 20.9 19.5 16.5 19.5 11.6V5.8L12 2.5Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path
                d="M9.5 12.2L11.4 14.1L15.2 9.8"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="brand-text">
            <span className="brand-name">AfterClick</span>
            <span className="brand-sub">Cyber Incident Response Assistant • India</span>
          </span>
        </button>

        <div className="header-actions">
          <span
            className="privacy-pill"
            title="Runs strictly in browser memory. Nothing is sent to any server."
          >
            <ShieldCheck size={14} aria-hidden="true" />
            <span>
              100% Local<span className="privacy-pill-text-long"> • Zero Data Stored</span>
            </span>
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
              className="btn btn-ghost btn-sm"
              onClick={onReset}
              title="Wipe current answers and return to start"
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
              <h2>
                <AlertTriangle size={16} aria-hidden="true" />
                Lost Money via UPI, Card, or Net Banking? Call 1930 Immediately
              </h2>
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
