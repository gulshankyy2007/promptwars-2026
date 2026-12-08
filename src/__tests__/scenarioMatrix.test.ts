import { describe, expect, it } from 'vitest';
import { buildCaseArtifacts, DEFAULT_CASE_FACT_INPUT } from '../engine/caseBuilder';
import { DEFAULT_VERIFICATION_STATE } from '../engine/exposure';
import { orchestrateWorkspace } from '../engine/orchestrator';
import { buildInitialAnswers } from '../engine/scenarios';
import { generateIncidentSummary } from '../engine/summary';
import type { PriorityTier, VerificationState } from '../engine/types';

const TIER_RANK: Record<PriorityTier, number> = {
  IMMEDIATE: 0,
  URGENT: 1,
  FOLLOW_UP: 2,
  HARDENING: 3,
};

function assertValidWorkspace(ws: ReturnType<typeof orchestrateWorkspace>) {
  expect(ws.surfaces).toHaveLength(5);
  // Check tier ordering never inverts
  for (let i = 1; i < ws.actions.length; i += 1) {
    expect(TIER_RANK[ws.actions[i].tier]).toBeGreaterThanOrEqual(TIER_RANK[ws.actions[i - 1].tier]);
  }
  // Check timeline ordering and provenance tags
  const artifacts = buildCaseArtifacts(ws, DEFAULT_CASE_FACT_INPUT);
  for (let i = 1; i < artifacts.timeline.length; i += 1) {
    expect(artifacts.timeline[i].order).toBeGreaterThan(artifacts.timeline[i - 1].order);
    expect(['user_provided', 'system_generated', 'missing']).toContain(
      artifacts.timeline[i].timestampSource
    );
  }
  // Never promise automatic zero liability or guaranteed recovery in drafts
  expect(artifacts.bankDisputeDraft).not.toMatch(/guarantee.*refund|automatic zero liability/i);
  expect(artifacts.cybercrimeValidation.sanitizedText).not.toMatch(/[@#$^`~|]/);
}

describe('AfterClick 12-Scenario Validation & Boundary Matrix', () => {
  it('Scenario 1: Financial fraud with confirmed unauthorized debit', () => {
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'financial_fraud',
        answers: {
          ...buildInitialAnswers('financial_fraud'),
          moneyDeducted: 'yes',
          paymentMethod: 'upi_unauthorized',
          timeElapsed: 'under_2h',
          bankAlertElapsed: 'within_3_working_days',
        },
      },
      DEFAULT_VERIFICATION_STATE,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.assessment.severity).toBe('CRITICAL');
    expect(ws.assessment.confirmationStatus).toBe('CONFIRMED_FINANCIAL_INCIDENT');
    expect(ws.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(ws.actions[0].id).toBe('R_1930_FINANCIAL_FREEZE');
    expect(ws.assessment.officialChannels[0].id).toBe('helpline_1930');
    expect(ws.hasActiveSafetyLock).toBe(false);
  });

  it('Scenario 2: Suspicious APK installed, with financial loss unverified', () => {
    const ctx = {
      scenarioId: 'malicious_apk' as const,
      answers: {
        ...buildInitialAnswers('malicious_apk'),
        deviceCompromise: 'apk_installed_active' as const,
        moneyDeducted: 'unsure' as const,
      },
    };
    const ws = orchestrateWorkspace(ctx, DEFAULT_VERIFICATION_STATE, new Set());
    assertValidWorkspace(ws);
    expect(ws.assessment.severity).toBe('CRITICAL');
    expect(ws.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.actions[0].id).toBe('R_ISOLATE_AND_REMOVE_APK');
    expect(ws.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!.status).toBe('LOCKED');

    // Negative check: completing APK removal + network_isolated still keeps password reset locked
    const partialWs = orchestrateWorkspace(
      { ...ctx, answers: { ...ctx.answers, deviceCompromise: 'uninstalled_already' } },
      { ...DEFAULT_VERIFICATION_STATE, deviceContainment: 'network_isolated' },
      new Set(['R_ISOLATE_AND_REMOVE_APK'])
    );
    expect(partialWs.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
    expect(partialWs.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!.status).toBe('LOCKED');
  });

  it('Scenario 3: Remote access application installed (with and without Digital Arrest call)', () => {
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'remote_access_extortion',
        answers: {
          ...buildInitialAnswers('remote_access_extortion'),
          deviceCompromise: 'remote_app_active',
          digitalArrestCall: 'yes_active_or_recent',
          moneyDeducted: 'no',
        },
      },
      DEFAULT_VERIFICATION_STATE,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.assessment.severity).toBe('CRITICAL');
    expect(ws.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(ws.actions[0].id).toBe('R_DIGITAL_ARREST_STOP');
    expect(ws.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!.status).toBe('LOCKED');

    // Full factory reset transitions device_sim cleanly without clearing banking unless rotated
    const resetWs = orchestrateWorkspace(
      {
        scenarioId: 'remote_access_extortion',
        answers: {
          ...buildInitialAnswers('remote_access_extortion'),
          deviceCompromise: 'remote_app_active',
          digitalArrestCall: 'no',
          moneyDeducted: 'no',
        },
      },
      { ...DEFAULT_VERIFICATION_STATE, deviceContainment: 'factory_reset_done' },
      new Set(['R_REMOVE_REMOTE_ACCESS'])
    );
    expect(resetWs.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('VERIFIED_CLEAR');
    expect(resetWs.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!.status).toBe('READY');
  });

  it('Scenario 4: OTP or UPI PIN disclosed without confirmed financial loss', () => {
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'credentials_disclosed',
        answers: {
          ...buildInitialAnswers('credentials_disclosed'),
          credentialsShared: 'banking_otp_pin',
          moneyDeducted: 'no',
          deviceCompromise: 'none',
        },
      },
      DEFAULT_VERIFICATION_STATE,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.assessment.severity).toBe('CRITICAL');
    expect(ws.surfaces.find((s) => s.id === 'banking_credentials')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(ws.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.actions.some((a) => a.id === 'R_BANK_FREEZE_AND_VERIFY')).toBe(true);
    expect(ws.actions.some((a) => a.id === 'R_ROTATE_CREDENTIALS')).toBe(true);
    expect(ws.assessment.officialChannels[0].id).toBe('bank_fraud_desk');
  });

  it('Scenario 5: Banking credentials disclosed with reused password across email/banking', () => {
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'credentials_disclosed',
        answers: {
          ...buildInitialAnswers('credentials_disclosed'),
          credentialsShared: 'banking_otp_pin',
          passwordReused: 'yes',
          moneyDeducted: 'no',
        },
      },
      DEFAULT_VERIFICATION_STATE,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.surfaces.find((s) => s.id === 'email_identity')!.state).toBe('UNVERIFIED_RISK');
    const rotate = ws.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!;
    expect(rotate.steps.some((step) => step.includes('reused'))).toBe(true);

    // Completing credential rotation does NOT mark email clear until email sessions check is done
    const afterRotate = orchestrateWorkspace(
      {
        scenarioId: 'credentials_disclosed',
        answers: {
          ...buildInitialAnswers('credentials_disclosed'),
          credentialsShared: 'banking_otp_pin',
          passwordReused: 'yes',
          moneyDeducted: 'no',
        },
      },
      DEFAULT_VERIFICATION_STATE,
      new Set(['R_ROTATE_CREDENTIALS'])
    );
    expect(afterRotate.surfaces.find((s) => s.id === 'email_identity')!.state).toBe('UNVERIFIED_RISK');
  });

  it('Scenario 6: SIM swap or unexplained mobile network loss', () => {
    const ctx = {
      scenarioId: 'sim_swap' as const,
      answers: {
        ...buildInitialAnswers('sim_swap'),
        simSignalLost: 'yes' as const,
        moneyDeducted: 'no' as const,
      },
    };
    const ws = orchestrateWorkspace(ctx, DEFAULT_VERIFICATION_STATE, new Set());
    assertValidWorkspace(ws);
    expect(ws.assessment.severity).toBe('HIGH');
    expect(ws.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.actions[0].id).toBe('R_SIM_SWAP_TELECOM');
    expect(ws.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!.status).toBe('LOCKED');
    expect(ws.assessment.officialChannels[0].id).toBe('telecom_store');

    // Duplicate SIM confirmed -> Device & SIM moves to CONFIRMED_COMPROMISE
    const confirmedSim = orchestrateWorkspace(
      ctx,
      { ...DEFAULT_VERIFICATION_STATE, telecomSimCheck: 'duplicate_sim_confirmed' },
      new Set()
    );
    expect(confirmedSim.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('CONFIRMED_COMPROMISE');

    // Telecom confirmed network issue only -> Device & SIM VERIFIED_CLEAR & unlocks credential reset
    const networkOnly = orchestrateWorkspace(
      ctx,
      { ...DEFAULT_VERIFICATION_STATE, telecomSimCheck: 'legitimate_network_issue' },
      new Set()
    );
    expect(networkOnly.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('VERIFIED_CLEAR');
    expect(networkOnly.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!.status).toBe('READY');

    // Telecom blocked duplicate SIM & restored number -> Device & SIM VERIFIED_CLEAR & unlocks credential reset
    const simSecured = orchestrateWorkspace(
      ctx,
      { ...DEFAULT_VERIFICATION_STATE, telecomSimCheck: 'sim_blocked_and_restored' },
      new Set()
    );
    expect(simSecured.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('VERIFIED_CLEAR');
    expect(simSecured.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!.status).toBe('READY');
    // Verifying telecom alone MUST NOT clear Money & Payment Rails or Email & Identity
    expect(simSecured.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('UNVERIFIED_RISK');
    expect(simSecured.surfaces.find((s) => s.id === 'email_identity')!.state).toBe('UNVERIFIED_RISK');
  });

  it('Scenario 7: Lost or stolen phone', () => {
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'device_lost_or_scam_contact',
        answers: {
          ...buildInitialAnswers('device_lost_or_scam_contact'),
          lostOrScamMode: 'phone_lost_or_stolen',
          moneyDeducted: 'no',
        },
      },
      DEFAULT_VERIFICATION_STATE,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.assessment.severity).toBe('HIGH');
    expect(ws.assessment.confirmationStatus).toBe('SUSPECTED_HIGH_RISK_EXPOSURE');
    expect(ws.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.actions[0].id).toBe('R_LOST_PHONE_SIM_AND_LOCK');
    expect(ws.actions.some((a) => a.id === 'R_CEIR_IMEI_BLOCK')).toBe(true);
    expect(ws.assessment.officialChannels.some((c) => c.id === 'sanchar_ceir')).toBe(true);
  });

  it('Scenario 8: Email account compromise', () => {
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'account_compromise',
        answers: {
          ...buildInitialAnswers('account_compromise'),
          accountType: 'email',
          accountLockedOut: 'yes',
          attackerMessagingContacts: 'no',
        },
      },
      DEFAULT_VERIFICATION_STATE,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.assessment.severity).toBe('HIGH');
    expect(ws.assessment.confirmationStatus).toBe('CONFIRMED_COMPROMISE');
    expect(ws.surfaces.find((s) => s.id === 'email_identity')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(ws.actions.some((a) => a.id === 'R_ACCOUNT_TAKEOVER_RECOVERY')).toBe(true);
    expect(ws.needsEmailCheck).toBe(true);
  });

  it('Scenario 9: Social / WhatsApp account takeover messaging contacts', () => {
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'account_compromise',
        answers: {
          ...buildInitialAnswers('account_compromise'),
          accountType: 'whatsapp',
          accountLockedOut: 'no',
          attackerMessagingContacts: 'yes',
        },
      },
      DEFAULT_VERIFICATION_STATE,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.assessment.confirmationStatus).toBe('CONFIRMED_COMPROMISE');
    expect(ws.surfaces.find((s) => s.id === 'social_contacts')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(ws.actions.find((a) => a.id === 'R_WARN_CONTACTS_SOCIAL')!.tier).toBe('IMMEDIATE');

    const clearedSocial = orchestrateWorkspace(
      {
        scenarioId: 'account_compromise',
        answers: {
          ...buildInitialAnswers('account_compromise'),
          accountType: 'whatsapp',
          accountLockedOut: 'no',
          attackerMessagingContacts: 'unsure',
        },
      },
      { ...DEFAULT_VERIFICATION_STATE, socialSessionsCheck: 'verified_clean' },
      new Set()
    );
    expect(clearedSocial.surfaces.find((s) => s.id === 'social_contacts')!.state).toBe('VERIFIED_CLEAR');
  });

  it('Scenario 10: Suspicious link opened without credential disclosure or APK', () => {
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'suspicious_link',
        answers: buildInitialAnswers('suspicious_link'),
      },
      DEFAULT_VERIFICATION_STATE,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.assessment.severity).toBe('LOW');
    expect(ws.assessment.confirmationStatus).toBe('ATTEMPTED_SCAM_NO_COMPROMISE');
    expect(ws.surfaces.every((s) => s.state === 'NOT_EXPOSED')).toBe(true);
    expect(ws.actions.some((a) => a.id === 'R_CLEAN_LINK_HYGIENE')).toBe(true);
    expect(ws.actions.some((a) => a.id === 'R_1930_FINANCIAL_FREEZE')).toBe(false);
    expect(ws.assessment.officialChannels[0].id).toBe('sanchar_chakshu');
  });

  it('Scenario 11: Multiple simultaneous exposures (APK + UPI debit + OTP + SIM loss + password reuse)', () => {
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'malicious_apk',
        answers: {
          ...buildInitialAnswers('malicious_apk'),
          deviceCompromise: 'apk_installed_active',
          moneyDeducted: 'yes',
          paymentMethod: 'upi_unauthorized',
          credentialsShared: 'banking_otp_pin',
          passwordReused: 'yes',
          simSignalLost: 'yes',
          timeElapsed: 'under_2h',
        },
      },
      DEFAULT_VERIFICATION_STATE,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.assessment.severity).toBe('CRITICAL');
    expect(ws.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(ws.surfaces.find((s) => s.id === 'banking_credentials')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(ws.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.surfaces.find((s) => s.id === 'email_identity')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.surfaces.find((s) => s.id === 'social_contacts')!.state).toBe('UNVERIFIED_RISK');

    const rotate = ws.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!;
    expect(rotate.status).toBe('LOCKED');
    expect(rotate.prerequisites.some((p) => p.id === 'pre_clean_device')).toBe(true);
    expect(rotate.prerequisites.some((p) => p.id === 'pre_sim_block')).toBe(true);

    // Single bank-statement check clears Money ONLY, leaving Device/Email/Social untouched
    const partialVerified = orchestrateWorkspace(
      {
        scenarioId: 'malicious_apk',
        answers: {
          ...buildInitialAnswers('malicious_apk'),
          deviceCompromise: 'apk_installed_active',
          moneyDeducted: 'unsure',
          credentialsShared: 'banking_otp_pin',
          passwordReused: 'yes',
          simSignalLost: 'yes',
        },
      },
      { ...DEFAULT_VERIFICATION_STATE, bankStatementCheck: 'no_debit_found' },
      new Set(['R_ISOLATE_AND_REMOVE_APK'])
    );
    expect(partialVerified.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('VERIFIED_CLEAR');
    expect(partialVerified.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
    expect(partialVerified.surfaces.find((s) => s.id === 'banking_credentials')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(partialVerified.surfaces.find((s) => s.id === 'email_identity')!.state).toBe('UNVERIFIED_RISK');
    expect(partialVerified.surfaces.find((s) => s.id === 'social_contacts')!.state).toBe('UNVERIFIED_RISK');

    const exported = generateIncidentSummary({
      result: partialVerified.assessment,
      completedActionIds: new Set(['R_ISOLATE_AND_REMOVE_APK']),
      completedEvidenceIds: new Set(),
      surfaces: partialVerified.surfaces,
      format: 'md',
    });
    expect(exported).toContain('Exposure Board Snapshot (5 Surfaces)');
    expect(exported).toContain('Money & Payment Rails: VERIFIED CLEAR');
    expect(exported).toContain('Device & SIM: UNVERIFIED RISK');
  });

  it('Scenario 12: User cannot verify compromised account or device state', () => {
    const uncertainVerif: VerificationState = {
      bankStatementCheck: 'cannot_verify',
      deviceContainment: 'cannot_verify',
      telecomSimCheck: 'cannot_verify',
      bankingCredsCheck: 'cannot_verify',
      emailSessionsCheck: 'cannot_verify',
      socialSessionsCheck: 'cannot_verify',
    };
    const ws = orchestrateWorkspace(
      {
        scenarioId: 'malicious_apk',
        answers: {
          ...buildInitialAnswers('malicious_apk'),
          moneyDeducted: 'unsure',
          credentialsShared: 'banking_otp_pin',
          simSignalLost: 'yes',
          harassmentOrExtortion: 'yes',
        },
      },
      uncertainVerif,
      new Set()
    );
    assertValidWorkspace(ws);
    expect(ws.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.surfaces.find((s) => s.id === 'email_identity')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.surfaces.find((s) => s.id === 'social_contacts')!.state).toBe('UNVERIFIED_RISK');

    const rotate = ws.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!;
    expect(rotate.status).toBe('LOCKED');
    expect(rotate.safeAlternative).toContain('card-back helpline');

    const artifacts = buildCaseArtifacts(ws, DEFAULT_CASE_FACT_INPUT);
    expect(artifacts.missingInformation.length).toBeGreaterThanOrEqual(4);
    expect(
      artifacts.timeline.some(
        (t) => t.category === 'unresolved_risk' && t.timestampSource === 'system_generated'
      )
    ).toBe(true);
  });
});
