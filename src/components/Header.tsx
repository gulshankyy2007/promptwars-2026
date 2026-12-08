import { AlertTriangle, PhoneCall, RotateCcw, ShieldCheck, ShieldAlert } from 'lucide-react';
import { useState } from 'react';

interface HeaderProps {
  hasActiveSession: boolean;
  onReset: () => void;
}

export function Header({ hasActiveSession, onReset }: HeaderProps) {
  const [showEmergency, setShowEmergency] = useState(false);

  return (
    <>
      <header className="site-header no-print">
        <div className="container header-inner">
          <button
            type="button"
            className="brand-btn"
            onClick={onReset}
            title="Return to AfterClick home"
          >
            <span className="brand-icon" aria-hidden="true">
              <ShieldAlert size={20} />
            </span>
            <span>
              <span className="brand-name">AfterClick</span>
              <span className="brand-sub">Cyber Incident Response Assistant (India)</span>
            </span>
          </button>

          <div className="header-actions">
            <span className="privacy-pill" title="Runs strictly in browser memory. Nothing is sent to a server.">
              <ShieldCheck size={14} aria-hidden="true" />
              100% Local • Zero Data Stored
            </span>

            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setShowEmergency((prev) => !prev)}
            >
              <PhoneCall size={15} aria-hidden="true" />
              {showEmergency ? 'Hide 1930 Info' : 'Emergency: 1930'}
            </button>

            {hasActiveSession && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onReset}
                title="Wipe current answers and return to start"
              >
                <RotateCcw size={15} aria-hidden="true" />
                Clear Session
              </button>
            )}
          </div>
        </div>
      </header>

      {showEmergency && (
        <aside className="emergency-drawer no-print" aria-label="1930 Financial Fraud Emergency">
          <div className="container emergency-drawer-grid">
            <div>
              <h2>
                <AlertTriangle size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                Lost Money via UPI, Card, or Net Banking? Call 1930 Immediately
              </h2>
              <p>
                Keep ready: <strong>12-digit UTR / Transaction ID</strong>, bank name, deducted amount,
                and date/time. Report formally on{' '}
                <a href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer">
                  cybercrime.gov.in
                </a>{' '}
                and call your bank&apos;s official fraud desk (number on the back of your card). Never share
                OTPs or UPI PINs.
              </p>
            </div>
            <a className="btn btn-danger" href="tel:1930">
              <PhoneCall size={15} aria-hidden="true" />
              Dial 1930
            </a>
          </div>
        </aside>
      )}
    </>
  );
}
