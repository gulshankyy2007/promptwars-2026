import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';

describe('AfterClick Interactive UI Flow', () => {
  it('toggles the 1930 emergency drawer, expandable scenario examples, and handles clean link click -> LOW urgency flow', () => {
    window.scrollTo = vi.fn();
    render(<App />);

    // Open and close emergency 1930 banner
    fireEvent.click(screen.getByRole('button', { name: /Emergency: 1930/i }));
    expect(
      screen.getByText(/Lost Money via UPI, Card, or Net Banking\? Call 1930 Immediately/i)
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Hide 1930/i }));
    expect(
      screen.queryByText(/Lost Money via UPI, Card, or Net Banking\? Call 1930 Immediately/i)
    ).toBeNull();

    // Expandable scenario examples work cleanly (progressive disclosure)
    const exampleToggles = screen.getAllByRole('button', { name: /Common signs/i });
    fireEvent.click(exampleToggles[0]);
    expect(screen.getByText(/Scanned a QR code to receive money/i)).toBeTruthy();

    // Pick "Clicked a Suspicious Link" start assessment CTA directly
    fireEvent.click(screen.getByRole('button', { name: /Clicked a Suspicious Link/i }));
    expect(screen.getByText(/Context Assessment/i)).toBeTruthy();

    // Submit with default clean answers (no money lost, no credentials shared, no APK)
    fireEvent.click(screen.getByRole('button', { name: /Generate My Prioritized Response Plan/i }));

    expect(screen.getByText(/Urgency: LOW/i)).toBeTruthy();
    expect(screen.getAllByText(/Attempted Scam — No Compromise Confirmed/i).length).toBeGreaterThanOrEqual(1);
    const sancharLink = screen.getByRole('link', { name: /https:\/\/sancharsaathi\.gov\.in/i });
    expect(sancharLink.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('walks through quick-triage privacy alert, conditional questions, and tailored response plan with export redaction', () => {
    window.scrollTo = vi.fn();
    render(<App />);

    expect(
      screen.getByText(/Clicked a suspicious link, installed an app, or lost money\?/i)
    ).toBeTruthy();

    // Privacy guardrail blocks secret patterns in quick helper
    const quickBox = screen.getByLabelText(/Describe what happened without entering passwords/i);
    fireEvent.change(quickBox, { target: { value: 'Installed apk and shared OTP 123456' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/Sensitive Data Detected/i)).toBeTruthy();

    // Redact button cleans input
    fireEvent.click(screen.getByRole('button', { name: /Redact Sensitive Text/i }));
    expect((quickBox as HTMLTextAreaElement).value).toContain('[REDACTED_SECRET_CODE]');

    // Suggests malicious_apk and allows direct navigation
    fireEvent.click(screen.getByRole('button', { name: /Assess This/i }));
    expect(screen.getByText(/Context Assessment/i)).toBeTruthy();

    // Select "Yes — money has already been debited" to trigger conditional paymentMethod question
    fireEvent.click(screen.getByLabelText(/Yes — money has already been debited/i));
    expect(screen.getByText(/How was the money deducted or transferred\?/i)).toBeTruthy();

    // Submit assessment
    fireEvent.click(screen.getByRole('button', { name: /Generate My Prioritized Response Plan/i }));

    // Assessment results verify clean-device + 1930 + checklist interactivity
    expect(screen.getAllByText(/Confirmed Financial Incident/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Cut Network Access & Uninstall the Suspicious APK/i)).toBeTruthy();
    expect(screen.getByText(/0 \/ .* done/i)).toBeTruthy();

    // Check first action checkbox and confirm progress updates
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 \/ .* done/i)).toBeTruthy();

    // Summary note privacy warning triggers on card number
    const noteBox = screen.getByLabelText(/Optional non-sensitive reference note/i);
    fireEvent.change(noteBox, { target: { value: 'Card 4111 1111 1111 1111' } });
    expect(screen.getByText(/Sensitive Secret Detected — Export Will Redact Automatically/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Redact Note Now/i }));
    expect((noteBox as HTMLTextAreaElement).value).toContain('[REDACTED_CARD_NUMBER]');

    // Reset session wipes back to landing
    fireEvent.click(screen.getByRole('button', { name: /Clear Session/i }));
    expect(
      screen.getByText(/Clicked a suspicious link, installed an app, or lost money\?/i)
    ).toBeTruthy();
  });

  it('orchestrates APK + OTP + unsure money loss through Blast-Radius, safety gate, timeline, and draft reports', () => {
    window.scrollTo = vi.fn();
    render(<App />);

    // Select Installed a Suspicious App / APK File
    fireEvent.click(screen.getByRole('button', { name: /Installed a Suspicious App \/ APK File/i }));

    // Choose Unsure for money, Banking OTP/PIN for credentials
    fireEvent.click(screen.getByLabelText(/Unsure — I have not checked my bank statement/i));
    fireEvent.click(screen.getByLabelText(/Yes — Banking password, OTP, UPI PIN, ATM PIN, or Card CVV/i));
    fireEvent.click(screen.getByRole('button', { name: /Generate My Prioritized Response Plan/i }));

    // Incident Exposure Map shows 5 surfaces without over-confirming device/money
    expect(screen.getByText(/Incident Exposure Map \(5 Surfaces\)/i)).toBeTruthy();
    expect(screen.getByText('Money & Payment Rails')).toBeTruthy();
    expect(screen.getByText('Device & SIM')).toBeTruthy();
    expect(screen.getByText('Banking Credentials')).toBeTruthy();

    // Credential reset action is initially LOCKED for safety
    const resetCheckbox = screen.getByLabelText(/Reset Passwords & UPI PINs.*locked/i) as HTMLInputElement;
    expect(resetCheckbox.disabled).toBe(true);
    expect(screen.getByText(/Safety Gate Locked/i)).toBeTruthy();

    // Live inline verification: found debit -> promotes 1930; switched to clean device -> unlocks reset
    fireEvent.click(screen.getByRole('button', { name: /Checked — Found unauthorized debit/i }));
    expect(screen.getAllByText(/Confirmed Financial Incident/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Switched to a separate trusted device/i }));
    const unlockedCheckbox = screen.getByLabelText(/Mark "Reset Passwords & UPI PINs.*" complete/i) as HTMLInputElement;
    expect(unlockedCheckbox.disabled).toBe(false);
    fireEvent.click(unlockedCheckbox);
    expect(unlockedCheckbox.checked).toBe(true);

    // Completed action persists across Adjust Answers -> Generate
    fireEvent.click(screen.getByRole('button', { name: /Adjust Answers/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate My Prioritized Response Plan/i }));
    const persistedCheckbox = screen.getByLabelText(/Mark "Reset Passwords & UPI PINs.*" complete/i) as HTMLInputElement;
    expect(persistedCheckbox.checked).toBe(true);

    // Switch to Timeline & Facts tab
    fireEvent.click(screen.getByRole('tab', { name: /2\. Timeline & Facts/i }));
    expect(screen.getByText(/Chronological Incident Timeline/i)).toBeTruthy();
    expect(screen.getByText(/Missing Information/i)).toBeTruthy();

    // Switch to Draft Reports tab
    fireEvent.click(screen.getByRole('tab', { name: /3\. Draft Reports/i }));
    expect(screen.getByText(/User-Reviewed Drafts Only — Not Submitted/i)).toBeTruthy();
    expect(screen.getByText(/Draft A: Cybercrime Portal Incident Narrative/i)).toBeTruthy();
    expect(screen.getByText(/Draft B: Bank Written Dispute Notice/i)).toBeTruthy();
  });
});
