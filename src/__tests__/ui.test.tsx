import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';

describe('AfterClick Interactive UI Flow', () => {
  it('walks through quick-triage privacy alert, conditional questions, and tailored response plan', () => {
    window.scrollTo = vi.fn();
    render(<App />);

    // Landing renders calm title and 1930 quick drawer toggle
    expect(screen.getByText(/What happened\? Get clear, prioritized steps/i)).toBeTruthy();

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
    expect(screen.getByText(/Step 2 of 2/i)).toBeTruthy();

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

    // Reset session wipes back to landing
    fireEvent.click(screen.getByRole('button', { name: /Clear Session/i }));
    expect(screen.getByText(/What happened\? Get clear, prioritized steps/i)).toBeTruthy();
  });
});
