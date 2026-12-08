import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';

describe('AfterClick Interactive UI Flow', () => {
  it('toggles the 1930 emergency drawer and handles clean link click -> LOW urgency flow', () => {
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

    // Pick "Clicked a Suspicious Link" card directly
    fireEvent.click(screen.getByRole('button', { name: /Clicked a Suspicious Link/i }));
    expect(screen.getByText(/Context Assessment/i)).toBeTruthy();

    // Submit with default clean answers (no money lost, no credentials shared, no APK)
    fireEvent.click(screen.getByRole('button', { name: /Generate My Prioritized Response Plan/i }));

    expect(screen.getByText(/Urgency: LOW/i)).toBeTruthy();
    expect(screen.getByText(/Attempted Scam — No Compromise Confirmed/i)).toBeTruthy();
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
    expect(screen.getByText(/Confirmed Financial Incident/i)).toBeTruthy();
    expect(screen.getByText(/Cut Network Access & Uninstall the Suspicious APK/i)).toBeTruthy();
    expect(screen.getByText(/0 \/ .* done \(0%\)/i)).toBeTruthy();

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
});
