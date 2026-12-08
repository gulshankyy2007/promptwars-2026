import { describe, expect, it } from 'vitest';
import { assessIncident } from '../engine/assess';
import { buildInitialAnswers, getVisibleQuestions } from '../engine/scenarios';
import { generateIncidentSummary } from '../engine/summary';

describe('AfterClick deterministic decision engine — realistic Indian scenarios', () => {
  it('Scenario 1: Clean suspicious link click without data entry yields LOW risk and avoids 1930', () => {
    const answers = buildInitialAnswers('suspicious_link');
    const result = assessIncident({ scenarioId: 'suspicious_link', answers });

    expect(result.severity).toBe('LOW');
    expect(result.confirmationStatus).toBe('ATTEMPTED_SCAM_NO_COMPROMISE');
    expect(result.timeWindowNotice?.type).toBe('no_loss');
    expect(result.actions.some((a) => a.id === 'R_CLEAN_LINK_HYGIENE')).toBe(true);
    expect(result.actions.some((a) => a.id === 'R_1930_FINANCIAL_FREEZE')).toBe(false);
    expect(result.officialChannels[0].id).toBe('sanchar_chakshu');
  });

  it('Scenario 2: Same suspicious link scenario WITH banking OTP entered escalates to CRITICAL', () => {
    const answers = {
      ...buildInitialAnswers('suspicious_link'),
      credentialsShared: 'banking_otp_pin' as const,
      moneyDeducted: 'unsure' as const,
      passwordReused: 'yes' as const,
    };
    const result = assessIncident({ scenarioId: 'suspicious_link', answers });

    expect(result.severity).toBe('CRITICAL');
    expect(result.confirmationStatus).toBe('SUSPECTED_HIGH_RISK_EXPOSURE');
    expect(result.actions.some((a) => a.id === 'R_BANK_FREEZE_AND_VERIFY')).toBe(true);
    expect(result.actions.some((a) => a.id === 'R_ROTATE_CREDENTIALS')).toBe(true);
    expect(result.officialChannels[0].id).toBe('bank_fraud_desk');
  });

  it('Scenario 3: UPI QR fraud within Golden Hour (<2h) prioritizes 1930 #1, NPCI dispute, and RBI 3-day rule', () => {
    const answers = {
      ...buildInitialAnswers('financial_fraud'),
      timeElapsed: 'under_2h' as const,
      moneyDeducted: 'yes' as const,
      paymentMethod: 'upi_qr_or_collect' as const,
      credentialsShared: 'banking_otp_pin' as const,
    };
    const result = assessIncident({ scenarioId: 'financial_fraud', answers });

    expect(result.severity).toBe('CRITICAL');
    expect(result.confirmationStatus).toBe('CONFIRMED_FINANCIAL_INCIDENT');
    expect(result.timeWindowNotice?.type).toBe('time_sensitive_reporting');
    expect(result.actions[0].id).toBe('R_1930_FINANCIAL_FREEZE');
    expect(result.actions[0].tier).toBe('IMMEDIATE');
    expect(result.actions.some((a) => a.id === 'R_NPCI_UPI_DISPUTE')).toBe(true);
    expect(result.actions.some((a) => a.id === 'R_RBI_BANK_DISPUTE')).toBe(true);
    expect(result.officialChannels[0].id).toBe('helpline_1930');
    expect(result.doNotDo.some((d) => d.includes('scan a QR code'))).toBe(true);
  });

  it('Scenario 4: Financial fraud > 3 working days ago shifts notice to post-3-day Ombudsman guidance', () => {
    const answers = {
      ...buildInitialAnswers('financial_fraud'),
      timeElapsed: 'over_3_days' as const,
      bankAlertElapsed: 'over_7_working_days' as const,
      moneyDeducted: 'yes' as const,
      paymentMethod: 'card' as const,
    };
    const result = assessIncident({ scenarioId: 'financial_fraud', answers });

    expect(result.severity).toBe('HIGH');
    expect(result.timeWindowNotice?.type).toBe('post_7_day_window');
    expect(result.officialChannels.some((c) => c.id === 'rbi_ombudsman')).toBe(true);
  });

  it('Scenario 5: Active malicious APK + money debited places isolation BEFORE password resets and enforces clean-device rule', () => {
    const answers = {
      ...buildInitialAnswers('malicious_apk'),
      deviceCompromise: 'apk_installed_active' as const,
      moneyDeducted: 'yes' as const,
      timeElapsed: 'under_2h' as const,
      paymentMethod: 'upi_unauthorized' as const,
    };
    const result = assessIncident({ scenarioId: 'malicious_apk', answers });

    expect(result.severity).toBe('CRITICAL');
    expect(result.confirmationStatus).toBe('CONFIRMED_FINANCIAL_INCIDENT');
    expect(result.actions[0].id).toBe('R_ISOLATE_AND_REMOVE_APK');
    expect(result.doNotDo.some((d) => d.includes('separate clean device'))).toBe(true);
    const rotateAction = result.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS');
    expect(rotateAction?.title).toContain('Clean Device');
    expect(result.officialChannels.some((c) => c.id === 'cert_in')).toBe(true);
  });

  it('Scenario 6: Digital Arrest video call (no money sent yet) ranks disconnect call #1 and reassures user', () => {
    const answers = {
      ...buildInitialAnswers('remote_access_extortion'),
      digitalArrestCall: 'yes_active_or_recent' as const,
      deviceCompromise: 'none' as const,
      moneyDeducted: 'no' as const,
    };
    const result = assessIncident({ scenarioId: 'remote_access_extortion', answers });

    expect(result.severity).toBe('CRITICAL');
    expect(result.actions[0].id).toBe('R_DIGITAL_ARREST_STOP');
    expect(result.doNotDo.some((d) => d.includes('Digital Arrests'))).toBe(true);
    expect(result.officialChannels.some((c) => c.id === 'cybercrime_portal')).toBe(true);
  });

  it('Scenario 7: WhatsApp takeover messaging contacts triggers IMMEDIATE contact warning', () => {
    const answers = {
      ...buildInitialAnswers('account_compromise'),
      accountType: 'whatsapp' as const,
      accountLockedOut: 'yes' as const,
      attackerMessagingContacts: 'yes' as const,
    };
    const result = assessIncident({ scenarioId: 'account_compromise', answers });

    expect(result.severity).toBe('HIGH');
    expect(result.confirmationStatus).toBe('CONFIRMED_COMPROMISE');
    const warnAction = result.actions.find((a) => a.id === 'R_WARN_CONTACTS_SOCIAL');
    expect(warnAction?.tier).toBe('IMMEDIATE');
  });

  it('Scenario 8: Suspected SIM Swap ranks telecom operator #1 and includes TAFCOP audit', () => {
    const answers = {
      ...buildInitialAnswers('sim_swap'),
      simSignalLost: 'yes' as const,
      moneyDeducted: 'no' as const,
    };
    const result = assessIncident({ scenarioId: 'sim_swap', answers });

    expect(result.severity).toBe('HIGH');
    expect(result.confirmationStatus).toBe('SUSPECTED_HIGH_RISK_EXPOSURE');
    expect(result.actions[0].id).toBe('R_SIM_SWAP_TELECOM');
    expect(result.officialChannels[0].id).toBe('telecom_store');
    expect(result.actions.some((a) => a.id === 'R_TAFCOP_AUDIT')).toBe(true);
  });

  it('Scenario 9: Lost phone vs Scam SMS only produce totally different conditional questions & channels', () => {
    const scamAnswers = buildInitialAnswers('device_lost_or_scam_contact');
    expect(getVisibleQuestions('device_lost_or_scam_contact', scamAnswers).length).toBe(2);
    const scamResult = assessIncident({
      scenarioId: 'device_lost_or_scam_contact',
      answers: scamAnswers,
    });
    expect(scamResult.severity).toBe('LOW');
    expect(scamResult.officialChannels[0].id).toBe('sanchar_chakshu');
    expect(scamResult.officialChannels.some((c) => c.id === 'sanchar_ceir')).toBe(false);

    const lostAnswers = {
      ...scamAnswers,
      lostOrScamMode: 'phone_lost_or_stolen' as const,
    };
    expect(getVisibleQuestions('device_lost_or_scam_contact', lostAnswers).length).toBe(4);
    const lostResult = assessIncident({
      scenarioId: 'device_lost_or_scam_contact',
      answers: lostAnswers,
    });
    expect(lostResult.severity).toBe('HIGH');
    expect(lostResult.officialChannels[0].id).toBe('telecom_store');
    expect(lostResult.officialChannels.some((c) => c.id === 'sanchar_ceir')).toBe(true);
  });


  it('A lost phone is treated as a serious risk, not proof that an account was compromised', () => {
    const answers = {
      ...buildInitialAnswers('device_lost_or_scam_contact'),
      lostOrScamMode: 'phone_lost_or_stolen' as const,
      moneyDeducted: 'no' as const,
    };
    const result = assessIncident({ scenarioId: 'device_lost_or_scam_contact', answers });
    expect(result.severity).toBe('HIGH');
    expect(result.confirmationStatus).toBe('SUSPECTED_HIGH_RISK_EXPOSURE');
    expect(result.officialChannels[0].id).toBe('telecom_store');
  });

  it('An incident older than three days can still be inside the RBI bank-notification window', () => {
    const answers = {
      ...buildInitialAnswers('financial_fraud'),
      timeElapsed: 'over_3_days' as const,
      bankAlertElapsed: 'within_3_working_days' as const,
      moneyDeducted: 'yes' as const,
    };
    const result = assessIncident({ scenarioId: 'financial_fraud', answers });
    expect(result.timeWindowNotice?.type).toBe('rbi_3_day_window');
    expect(result.actions.find((a) => a.id === 'R_RBI_BANK_DISPUTE')?.title)
      .toContain('3-Working-Day Condition May Apply');
  });

  it('Does not infer that the RBI three-day bank-notification period has expired when timing is unknown', () => {
    const answers = {
      ...buildInitialAnswers('financial_fraud'),
      timeElapsed: 'over_3_days' as const,
      bankAlertElapsed: 'unsure' as const,
      moneyDeducted: 'yes' as const,
    };
    const result = assessIncident({ scenarioId: 'financial_fraud', answers });
    expect(result.timeWindowNotice?.type).toBe('bank_alert_timing_unknown');
    expect(result.timeWindowNotice?.detail).toContain('not simply from when the incident happened');
  });

  it('Incident Summary export redacts accidentally entered secrets and preserves context', () => {
    const answers = {
      ...buildInitialAnswers('financial_fraud'),
      moneyDeducted: 'yes' as const,
      timeElapsed: 'under_2h' as const,
      paymentMethod: 'upi_unauthorized' as const,
    };
    const result = assessIncident({ scenarioId: 'financial_fraud', answers });
    const summary = generateIncidentSummary({
      result,
      completedActionIds: new Set(['R_1930_FINANCIAL_FREEZE']),
      completedEvidenceIds: new Set(['ev_utr']),
      optionalNote: 'UTR 432198765432, accidentally typed OTP 998877 here',
      format: 'md',
    });

    expect(summary).toContain('# AfterClick');
    expect(summary).toContain('[x] Call 1930 Immediately to Report Financial Cyber Fraud');
    expect(summary).toContain('432198765432');
    expect(summary).not.toContain('998877');
    expect(summary).toContain('[REDACTED_SECRET_CODE]');
  });
});
