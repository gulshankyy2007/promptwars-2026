import { describe, expect, it } from 'vitest';
import { buildCaseArtifacts, DEFAULT_CASE_FACT_INPUT, validateCybercrimeNarrative } from '../engine/caseBuilder';
import { DEFAULT_VERIFICATION_STATE } from '../engine/exposure';
import { orchestrateWorkspace } from '../engine/orchestrator';
import { buildInitialAnswers } from '../engine/scenarios';
import type { VerificationState } from '../engine/types';

describe('Stateful Blast-Radius Board & Adaptive Orchestration', () => {
  it('never marks device or money as CONFIRMED_COMPROMISE merely because a scenario was selected', () => {
    const ctx = {
      scenarioId: 'malicious_apk' as const,
      answers: {
        ...buildInitialAnswers('malicious_apk'),
        moneyDeducted: 'no' as const,
      },
    };
    const ws = orchestrateWorkspace(ctx, DEFAULT_VERIFICATION_STATE, new Set());
    const money = ws.surfaces.find((s) => s.id === 'money_rails')!;
    const device = ws.surfaces.find((s) => s.id === 'device_sim')!;

    expect(money.state).toBe('UNVERIFIED_RISK');
    expect(device.state).toBe('UNVERIFIED_RISK');
    expect(device.confirmedFacts.join(' ')).toContain('installed');
    expect(device.unknowns.length).toBeGreaterThan(0);
  });

  it('transitions exposure states and dynamically updates channels & 1930 actions on bank statement checks', () => {
    const ctx = {
      scenarioId: 'malicious_apk' as const,
      answers: {
        ...buildInitialAnswers('malicious_apk'),
        moneyDeducted: 'unsure' as const,
      },
    };

    // Unchecked -> 1930 not #1 yet, money is UNVERIFIED_RISK
    const initialWs = orchestrateWorkspace(ctx, DEFAULT_VERIFICATION_STATE, new Set());
    expect(initialWs.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('UNVERIFIED_RISK');

    // Verified no debit -> VERIFIED_CLEAR, no 1930 freeze action, Chakshu promoted above 1930
    const clearedState: VerificationState = {
      ...DEFAULT_VERIFICATION_STATE,
      bankStatementCheck: 'no_debit_found',
    };
    const clearedWs = orchestrateWorkspace(ctx, clearedState, new Set());
    expect(clearedWs.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('VERIFIED_CLEAR');
    expect(clearedWs.actions.some((a) => a.id === 'R_1930_FINANCIAL_FREEZE')).toBe(false);
    expect(clearedWs.assessment.officialChannels.some((c) => c.id === 'sanchar_chakshu')).toBe(true);

    // Found unauthorised debit -> CONFIRMED_COMPROMISE, 1930 #1, RBI dispute added
    const debitState: VerificationState = {
      ...DEFAULT_VERIFICATION_STATE,
      bankStatementCheck: 'unauthorized_debit_found',
    };
    const debitWs = orchestrateWorkspace(ctx, debitState, new Set());
    expect(debitWs.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(debitWs.actions.some((a) => a.id === 'R_1930_FINANCIAL_FREEZE')).toBe(true);
    expect(debitWs.actions.some((a) => a.id === 'R_RBI_BANK_DISPUTE')).toBe(true);
    expect(debitWs.assessment.officialChannels[0].id).toBe('helpline_1930');
  });

  it('handles compound incident scenarios across all five exposure surfaces', () => {
    const ctx = {
      scenarioId: 'malicious_apk' as const,
      answers: {
        ...buildInitialAnswers('malicious_apk'),
        moneyDeducted: 'yes' as const,
        paymentMethod: 'upi_unauthorized' as const,
        credentialsShared: 'banking_otp_pin' as const,
        passwordReused: 'yes' as const,
      },
    };
    const ws = orchestrateWorkspace(ctx, DEFAULT_VERIFICATION_STATE, new Set());

    expect(ws.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(ws.surfaces.find((s) => s.id === 'banking_credentials')!.state).toBe('CONFIRMED_COMPROMISE');
    expect(ws.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.surfaces.find((s) => s.id === 'email_identity')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.surfaces.find((s) => s.id === 'social_contacts')!.state).toBe('NOT_EXPOSED');
  });

  it('keeps credential-reset LOCKED even if APK was uninstalled, unlocking only on clean device or factory reset', () => {
    const ctx = {
      scenarioId: 'malicious_apk' as const,
      answers: {
        ...buildInitialAnswers('malicious_apk'),
        deviceCompromise: 'uninstalled_already' as const,
        credentialsShared: 'banking_otp_pin' as const,
      },
    };

    // Uninstalled alone + network_isolated -> STILL LOCKED
    const isolatedWs = orchestrateWorkspace(
      ctx,
      { ...DEFAULT_VERIFICATION_STATE, deviceContainment: 'network_isolated' },
      new Set(['R_ISOLATE_AND_REMOVE_APK'])
    );
    const lockedAction = isolatedWs.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!;
    expect(lockedAction.status).toBe('LOCKED');
    expect(lockedAction.lockReason).toContain('Uninstalling a suspicious app');
    expect(lockedAction.safeAlternative).toContain('card-back helpline');

    // Using separate clean device -> UNLOCKED (READY)
    const cleanWs = orchestrateWorkspace(
      ctx,
      { ...DEFAULT_VERIFICATION_STATE, deviceContainment: 'using_clean_device' },
      new Set(['R_ISOLATE_AND_REMOVE_APK'])
    );
    const readyAction = cleanWs.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!;
    expect(readyAction.status).toBe('READY');

    // Checking R_ROTATE_CREDENTIALS checkbox alone does NOT mark Banking Credentials clear
    const checkedOnlyWs = orchestrateWorkspace(
      ctx,
      { ...DEFAULT_VERIFICATION_STATE, deviceContainment: 'using_clean_device' },
      new Set(['R_ROTATE_CREDENTIALS'])
    );
    expect(checkedOnlyWs.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!.status).toBe('COMPLETED');
    expect(checkedOnlyWs.surfaces.find((s) => s.id === 'banking_credentials')!.state).toBe('CONFIRMED_COMPROMISE');

    // Confirming bankingCredsCheck while device is still uncontained MUST NOT mark Banking Credentials clear
    const unsafeConfirmWs = orchestrateWorkspace(
      ctx,
      { ...DEFAULT_VERIFICATION_STATE, bankingCredsCheck: 'blocked_and_rotated' },
      new Set(['R_ROTATE_CREDENTIALS'])
    );
    expect(unsafeConfirmWs.surfaces.find((s) => s.id === 'banking_credentials')!.state).toBe('CONFIRMED_COMPROMISE');

    // Explicit verification on a clean device clears Banking Credentials without clearing Device & SIM
    const doneWs = orchestrateWorkspace(
      ctx,
      {
        ...DEFAULT_VERIFICATION_STATE,
        deviceContainment: 'using_clean_device',
        bankingCredsCheck: 'blocked_and_rotated',
      },
      new Set(['R_ROTATE_CREDENTIALS'])
    );
    expect(doneWs.surfaces.find((s) => s.id === 'banking_credentials')!.state).toBe('VERIFIED_CLEAR');
    expect(doneWs.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
  });

  it('retains uncertainty and provides safe alternatives when user selects cannot_verify', () => {
    const ctx = {
      scenarioId: 'malicious_apk' as const,
      answers: {
        ...buildInitialAnswers('malicious_apk'),
        moneyDeducted: 'unsure' as const,
        credentialsShared: 'banking_otp_pin' as const,
      },
    };
    const uncertainState: VerificationState = {
      ...DEFAULT_VERIFICATION_STATE,
      bankStatementCheck: 'cannot_verify',
      deviceContainment: 'cannot_verify',
    };
    const ws = orchestrateWorkspace(ctx, uncertainState, new Set());
    expect(ws.surfaces.find((s) => s.id === 'money_rails')!.state).toBe('UNVERIFIED_RISK');
    expect(ws.surfaces.find((s) => s.id === 'device_sim')!.state).toBe('UNVERIFIED_RISK');
    const resetAction = ws.actions.find((a) => a.id === 'R_ROTATE_CREDENTIALS')!;
    expect(resetAction.status).toBe('LOCKED');
    expect(resetAction.safeAlternative).toBeTruthy();

    const artifacts = buildCaseArtifacts(ws, DEFAULT_CASE_FACT_INPUT);
    expect(artifacts.missingInformation.some((m) => m.includes('Unable to verify account balance'))).toBe(true);
  });

  it('generates factual Case Builder drafts with privacy redaction, portal validation, and non-promissory RBI copy', () => {
    const ctx = {
      scenarioId: 'financial_fraud' as const,
      answers: {
        ...buildInitialAnswers('financial_fraud'),
        moneyDeducted: 'yes' as const,
        timeElapsed: 'over_3_days' as const,
        bankAlertElapsed: 'within_3_working_days' as const,
        credentialsShared: 'banking_otp_pin' as const,
      },
    };
    const ws = orchestrateWorkspace(ctx, DEFAULT_VERIFICATION_STATE, new Set(['R_1930_FINANCIAL_FREEZE']));
    const artifacts = buildCaseArtifacts(ws, {
      ...DEFAULT_CASE_FACT_INPUT,
      incidentDateTime: '04 Dec 2026, 2:00 PM',
      bankAlertDateTime: '07 Dec 2026, 10:15 AM',
      bankOrAppName: 'SBI',
      amountInr: '12500',
      utrOrRefId: '412345678901',
      suspectContactOrHandle: 'scammer@okaxis #12',
      contactDescription: 'Received fake KYC link and shared OTP 482910 and card 4111 1111 1111 1111',
    });

    // Privacy redaction applied across both drafts
    expect(artifacts.cybercrimeValidation.sanitizedText).not.toContain('482910');
    expect(artifacts.cybercrimeValidation.sanitizedText).not.toContain('4111 1111 1111 1111');
    expect(artifacts.bankDisputeDraft).not.toContain('482910');

    // Portal forbidden chars detected and sanitized without inventing facts
    expect(artifacts.cybercrimeValidation.forbiddenCharsFound).toContain('@');
    expect(artifacts.cybercrimeValidation.forbiddenCharsFound).toContain('#');
    expect(artifacts.cybercrimeValidation.sanitizedText).not.toMatch(/[@#$^`~|]/);
    expect(artifacts.cybercrimeValidation.meetsMinLength200).toBe(true);

    // Distinct timestamps & non-promissory RBI bank draft
    expect(artifacts.bankDisputeDraft).toContain('USER-REVIEWED DRAFT — NOT A SUBMITTED DISPUTE');
    expect(artifacts.bankDisputeDraft).toContain('04 Dec 2026, 2:00 PM');
    expect(artifacts.bankDisputeDraft).toContain('07 Dec 2026, 10:15 AM');
    expect(artifacts.bankDisputeDraft).toContain('412345678901');
    expect(artifacts.bankDisputeDraft).not.toMatch(/guarantee.*refund|automatic zero liability/i);
  });

  it('does not invent transaction amounts or UTRs when omitted in Case Builder', () => {
    const ctx = {
      scenarioId: 'financial_fraud' as const,
      answers: {
        ...buildInitialAnswers('financial_fraud'),
        moneyDeducted: 'yes' as const,
      },
    };
    const ws = orchestrateWorkspace(ctx, DEFAULT_VERIFICATION_STATE, new Set());
    const artifacts = buildCaseArtifacts(ws, DEFAULT_CASE_FACT_INPUT);

    expect(artifacts.cybercrimeValidation.sanitizedText).toContain('[INSERT BANK NAME, AMOUNT IN INR, AND 12-DIGIT UTR]');
    expect(artifacts.bankDisputeDraft).toContain('[INSERT 12-DIGIT UTR / REF ID]');
    expect(artifacts.missingInformation.some((m) => m.includes('12-digit UTR'))).toBe(true);
    expect(artifacts.missingInformation.some((m) => m.includes('Exact disputed transaction amount'))).toBe(true);
  });

  it('validates short narratives honestly below 200 characters', () => {
    const shortCheck = validateCybercrimeNarrative('Short test @scam #1');
    expect(shortCheck.meetsMinLength200).toBe(false);
    expect(shortCheck.forbiddenCharsFound).toEqual(['@', '#']);
    expect(shortCheck.sanitizedText).toBe('Short test at scam No 1');
  });
});
