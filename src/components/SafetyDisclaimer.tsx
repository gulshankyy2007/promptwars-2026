import { ExternalLink, Lock, PhoneCall, ShieldAlert } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

const OFFICIAL_RESOURCES = [
  {
    label: 'National Cyber Crime Portal (I4C)',
    href: 'https://cybercrime.gov.in',
  },
  {
    label: 'DoT Sanchar Saathi (Chakshu / TAFCOP)',
    href: 'https://sancharsaathi.gov.in',
  },
  {
    label: 'CEIR Lost / Stolen Mobile Block',
    href: 'https://www.ceir.gov.in',
  },
  {
    label: 'CERT-In Advisories & Reporting',
    href: 'https://www.cert-in.org.in',
  },
  {
    label: 'NPCI UPI Dispute Redressal',
    href: 'https://www.npci.org.in',
  },
  {
    label: 'RBI CMS Ombudsman Portal',
    href: 'https://cms.rbi.org.in',
  },
];

export function SafetyDisclaimer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="site-footer" aria-label="About AfterClick and official resources">
      <div className="container footer-inner">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <BrandLogo variant="on-dark" size="md" showTagline={false} />
            <p className="footer-desc">
              A structured, deterministic cyber-incident response workspace helping ordinary
              internet users verify exposure, sequence urgent containment steps, and prepare
              factual complaint drafts.
            </p>
            <div className="footer-privacy-box">
              <Lock size={15} aria-hidden="true" />
              <span>
                <strong>Client-side only:</strong> All assessment logic and redaction run in
                browser memory with <code>connect-src &apos;none&apos;</code>—zero accounts, zero
                tracking, zero server storage.
              </span>
            </div>
          </div>

          <div className="footer-links-col">
            <h2 className="footer-heading">Verified Indian Official Portals</h2>
            <ul className="footer-links-list">
              <li>
                <a href="tel:1930" className="footer-link-emergency">
                  <PhoneCall size={14} aria-hidden="true" />
                  <span>1930 National Financial Cyber Fraud Helpline (24x7)</span>
                </a>
              </li>
              {OFFICIAL_RESOURCES.map((res) => (
                <li key={res.href}>
                  <a
                    href={res.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-link"
                  >
                    <span>{res.label}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-scope-col">
            <h2 className="footer-heading">
              <ShieldAlert size={15} aria-hidden="true" />
              Important Scope &amp; Non-Endorsement Notice
            </h2>
            <p className="footer-scope-text">
              AfterClick provides structured informational guidance mapped to published public
              advisories (I4C, RBI, NPCI, CERT-In, DoT). It is an independent project and is{' '}
              <strong>not</strong> affiliated with, certified by, or endorsed by the Government of
              India, RBI, NPCI, police, or any bank.
            </p>
            <p className="footer-scope-text">
              <strong>Does not replace authorities:</strong> AfterClick cannot scan devices for
              malware, inspect external links, freeze accounts, reverse payments, guarantee
              recovery, or submit complaints on your behalf. Always confirm numbers from the back of
              your bank card or official <code>.gov.in</code> / banking apps.
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            &copy; {currentYear} AfterClick. Independent citizen cyber-incident triage guidance
            tool.
          </span>
          <span>Zero backend &bull; Zero telemetry &bull; User-reviewed drafts only</span>
        </div>
      </div>
    </footer>
  );
}
