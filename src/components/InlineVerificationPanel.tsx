import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import type {
  BankStatementCheck,
  BankingCredsCheck,
  DeviceContainmentStatus,
  OrchestratedWorkspace,
  SessionCheckStatus,
  TelecomSimCheck,
  VerificationState,
} from '../engine/types';

interface InlineVerificationPanelProps {
  workspace: OrchestratedWorkspace;
  verification: VerificationState;
  onUpdate: <K extends keyof VerificationState>(field: K, value: VerificationState[K]) => void;
}

export function InlineVerificationPanel({
  workspace,
  verification,
  onUpdate,
}: InlineVerificationPanelProps) {
  const [lastUpdateNote, setLastUpdateNote] = useState<string>('');
  const {
    needsBankCheck,
    needsDeviceGate,
    needsTelecomCheck,
    needsBankingCredCheck,
    needsEmailCheck,
    needsSocialCheck,
  } = workspace;

  const hasAnyCheck =
    needsBankCheck ||
    needsDeviceGate ||
    needsTelecomCheck ||
    needsBankingCredCheck ||
    needsEmailCheck ||
    needsSocialCheck;

  if (!hasAnyCheck) {
    return null;
  }

  const handleSelect = <K extends keyof VerificationState>(
    field: K,
    value: VerificationState[K],
    label: string
  ) => {
    onUpdate(field, value);
    setLastUpdateNote(`Updated verification: ${label}`);
  };

  return (
    <section
      id="sec-verify"
      className="card verify-panel no-print anchor-section"
      aria-labelledby="verify-panel-heading"
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <ShieldCheck size={19} style={{ color: 'var(--accent)' }} aria-hidden="true" />
        <h2 id="verify-panel-heading" className="section-heading" style={{ margin: 0 }}>
          Verify &amp; Update Your Plan
        </h2>
      </div>
      <p className="section-sub">
        Recording these verification results updates the exposure board, safety locks, and official
        channel ranking automatically.
      </p>

      <div aria-live="polite" className="verify-live-note">
        {lastUpdateNote && (
          <span>
            <CheckCircle2 size={13} aria-hidden="true" />
            {lastUpdateNote}
          </span>
        )}
      </div>

      <div className="verify-grid">
        {needsBankCheck && (
          <div className="verify-group" role="group" aria-labelledby="vg-bank">
            <h3 id="vg-bank" className="verify-label">
              Bank Statement &amp; SMS Alert Check (on a safe device or by phone)
            </h3>
            <div className="verify-options">
              {(
                [
                  ['unchecked', 'Not checked yet'],
                  ['no_debit_found', 'Checked — No unauthorized debit'],
                  ['unauthorized_debit_found', 'Checked — Found unauthorized debit'],
                  ['cannot_verify', 'Cannot check right now'],
                ] as Array<[BankStatementCheck, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={verification.bankStatementCheck === val}
                  className={`verify-pill ${verification.bankStatementCheck === val ? 'active' : ''}`}
                  onClick={() => handleSelect('bankStatementCheck', val, label)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {needsDeviceGate && (
          <div
            id="verify-device-gate"
            className="verify-group anchor-section"
            role="group"
            aria-labelledby="vg-device"
          >
            <h3 id="vg-device" className="verify-label">
              Device Containment Gate (Required before resetting passwords)
            </h3>
            <div className="verify-options">
              {(
                [
                  ['uncontained', 'Still using suspect device normally'],
                  ['network_isolated', 'Disconnected Wi-Fi / Airplane Mode'],
                  ['using_clean_device', 'Switched to a separate trusted device'],
                  ['factory_reset_done', 'Completed full Factory Reset'],
                  ['cannot_verify', 'Cannot verify / no second device'],
                ] as Array<[DeviceContainmentStatus, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={verification.deviceContainment === val}
                  className={`verify-pill ${verification.deviceContainment === val ? 'active' : ''}`}
                  onClick={() => handleSelect('deviceContainment', val, label)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {needsTelecomCheck && (
          <div
            id="verify-telecom-gate"
            className="verify-group anchor-section"
            role="group"
            aria-labelledby="vg-sim"
          >
            <h3 id="vg-sim" className="verify-label">
              Telecom Operator SIM Verification (Call from another phone)
            </h3>
            <div className="verify-options">
              {(
                [
                  ['unchecked', 'Not checked with telecom yet'],
                  ['duplicate_sim_confirmed', 'Confirmed unauthorized duplicate SIM/eSIM'],
                  ['sim_blocked_and_restored', 'Telecom blocked duplicate SIM / secured number'],
                  ['legitimate_network_issue', 'Confirmed tower/SIM-tray issue only'],
                  ['cannot_verify', 'Cannot reach telecom yet'],
                ] as Array<[TelecomSimCheck, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={verification.telecomSimCheck === val}
                  className={`verify-pill ${verification.telecomSimCheck === val ? 'active' : ''}`}
                  onClick={() => handleSelect('telecomSimCheck', val, label)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {needsBankingCredCheck && (
          <div className="verify-group" role="group" aria-labelledby="vg-bankcreds">
            <h3 id="vg-bankcreds" className="verify-label">
              Banking Credentials &amp; Card/UPI Channel Lock Check
            </h3>
            <div className="verify-options">
              {(
                [
                  ['unchecked', 'Not verified yet'],
                  [
                    'blocked_and_rotated',
                    'Confirmed exposed cards/UPI frozen & PINs/passwords rotated safely',
                  ],
                  ['cannot_verify', 'Unable to verify / reach bank yet'],
                ] as Array<[BankingCredsCheck, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={verification.bankingCredsCheck === val}
                  className={`verify-pill ${verification.bankingCredsCheck === val ? 'active' : ''}`}
                  onClick={() => handleSelect('bankingCredsCheck', val, label)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {needsEmailCheck && (
          <div className="verify-group" role="group" aria-labelledby="vg-email">
            <h3 id="vg-email" className="verify-label">
              Email Active Logins &amp; Forwarding Audit
            </h3>
            <div className="verify-options">
              {(
                [
                  ['unchecked', 'Not checked yet'],
                  ['verified_clean', 'Verified sessions & rules clean'],
                  ['suspicious_activity_found', 'Found unknown device or rule'],
                  ['cannot_verify', 'Locked out / cannot verify'],
                ] as Array<[SessionCheckStatus, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={verification.emailSessionsCheck === val}
                  className={`verify-pill ${verification.emailSessionsCheck === val ? 'active' : ''}`}
                  onClick={() => handleSelect('emailSessionsCheck', val, label)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {needsSocialCheck && (
          <div className="verify-group" role="group" aria-labelledby="vg-social">
            <h3 id="vg-social" className="verify-label">
              WhatsApp Linked Devices / Social Sessions Check
            </h3>
            <div className="verify-options">
              {(
                [
                  ['unchecked', 'Not checked yet'],
                  ['verified_clean', 'No unknown devices / 2FA enabled'],
                  ['suspicious_activity_found', 'Found unknown session / messages'],
                  ['cannot_verify', 'Locked out / cannot verify'],
                ] as Array<[SessionCheckStatus, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={verification.socialSessionsCheck === val}
                  className={`verify-pill ${verification.socialSessionsCheck === val ? 'active' : ''}`}
                  onClick={() => handleSelect('socialSessionsCheck', val, label)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
