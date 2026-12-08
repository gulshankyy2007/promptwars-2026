export function SafetyDisclaimer() {
  return (
    <footer className="safety-footer">
      <h3>Important Scope &amp; Safety Boundaries</h3>
      <p style={{ margin: '0 0 8px' }}>
        AfterClick uses a deterministic decision engine built around published official Indian
        guidance (I4C / 1930, RBI Customer Protection Guidelines, NPCI, CERT-In, and DoT Sanchar
        Saathi). All logic executes locally in your browser—no data is uploaded to any server or
        AI API.
      </p>
      <p style={{ margin: 0 }}>
        <strong>What AfterClick does NOT do:</strong> It cannot scan your phone or computer for
        malware, inspect live websites, access your bank account, freeze or reverse transactions,
        guarantee money recovery, or submit complaints to police or banks on your behalf. Always
        confirm official helpline numbers directly from your bank card, official banking app, or{' '}
        <code>.gov.in</code> websites.
      </p>
    </footer>
  );
}
