import { describe, expect, it } from 'vitest';
import { inspectSensitiveData } from '../engine/privacy';

describe('Privacy & Sensitive Data Guardrail', () => {
  it('flags OTP, UPI PIN, password, payment card, Aadhaar, and PAN patterns', () => {
    const otpCheck = inspectSensitiveData('I told them my OTP 482910 on phone');
    expect(otpCheck.hasSensitiveData).toBe(true);
    expect(otpCheck.redactedText).toContain('[REDACTED_SECRET_CODE]');
    expect(otpCheck.redactedText).not.toContain('482910');

    const pinCheck = inspectSensitiveData('UPI PIN: 4321');
    expect(pinCheck.hasSensitiveData).toBe(true);
    expect(pinCheck.redactedText).not.toContain('4321');

    const pwdCheck = inspectSensitiveData('My password is SuperSecret99!');
    expect(pwdCheck.hasSensitiveData).toBe(true);
    expect(pwdCheck.redactedText).toContain('[REDACTED_PASSWORD]');

    const cardCheck = inspectSensitiveData('Card 4111 1111 1111 1111 charged');
    expect(cardCheck.hasSensitiveData).toBe(true);
    expect(cardCheck.redactedText).toContain('[REDACTED_CARD_NUMBER]');

    const aadhaarCheck = inspectSensitiveData('Shared Aadhaar 2345 6789 0123');
    expect(aadhaarCheck.hasSensitiveData).toBe(true);
    expect(aadhaarCheck.redactedText).toContain('[REDACTED_AADHAAR]');

    const panCheck = inspectSensitiveData('Submitted PAN ABCDE1234F');
    expect(panCheck.hasSensitiveData).toBe(true);
    expect(panCheck.redactedText).toContain('[REDACTED_PAN]');
  });

  it('does NOT falsely flag normal incident descriptions or 12-digit UTR reference numbers', () => {
    const clean = inspectSensitiveData(
      'Money Rs 5000 debited via PhonePe 30 mins ago. UTR 412345678901'
    );
    expect(clean.hasSensitiveData).toBe(false);
    expect(clean.findings).toHaveLength(0);
  });
});
