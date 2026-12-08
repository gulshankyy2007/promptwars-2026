export function SafetyDisclaimer() {
  return (
    <footer className="safety-footer">
      <h2>Important Scope &amp; Safety Boundaries</h2>
      <p style={{ margin: '0 0 8px' }}>
        AfterClick is an independent deterministic triage assistant built around published official
        Indian advisories (I4C / 1930, RBI Customer Protection Guidelines, NPCI, CERT-In, and DoT
        Sanchar Saathi). All logic runs locally in your browser—no data is sent to any server or AI
        API.
      </p>
      <p style={{ margin: 0 }}>
        <strong>What AfterClick does NOT do:</strong> It cannot scan devices for malware, inspect
        live websites, access bank accounts, freeze or reverse transactions, guarantee recovery of
        funds or accounts, or file complaints with banks or police on your behalf. Always verify
        helpline numbers directly on the back of your bank card, inside your official banking app, or
        on <code>.gov.in</code> portals.
      </p>
    </footer>
  );
}
