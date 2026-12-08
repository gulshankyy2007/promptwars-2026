import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';

describe('AfterClick Stress, Boundary, Navigation Preservation & Privacy Suite', () => {
  it('preserves progress during non-destructive navigation across Scenarios <-> Questions <-> Workspace and protects against accidental scenario overwrite', () => {
    window.scrollTo = vi.fn();
    render(<App />);

    // 1. Start APK scenario and complete action setup
    fireEvent.click(screen.getByRole('button', { name: /Installed a Suspicious App \/ APK File/i }));
    fireEvent.click(screen.getByLabelText(/Unsure — I have not checked my bank statement/i));
    fireEvent.click(screen.getByRole('button', { name: /Generate My Prioritized Response Plan/i }));

    // Check first available action (Isolate & Uninstall APK)
    const firstCheckbox = screen.getByLabelText(/Mark "Cut Network Access & Uninstall the Suspicious APK Immediately" complete/i) as HTMLInputElement;
    fireEvent.click(firstCheckbox);
    expect(firstCheckbox.checked).toBe(true);

    // 2. Navigate via Header "Scenarios" (or Brand button) -> DOES NOT wipe active session!
    fireEvent.click(screen.getByRole('button', { name: /^Scenarios$/i }));
    expect(screen.getByText(/Session Saved in Browser Memory:/i)).toBeTruthy();

    // Clicking another scenario shows non-destructive confirmation dialog instead of wiping
    fireEvent.click(screen.getByRole('button', { name: /Clicked a Suspicious Link/i }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Cancel & Keep Current Session/i }));

    // Resume Workspace directly from banner -> checked action is still preserved!
    fireEvent.click(screen.getByRole('button', { name: /Return to Workspace/i }));
    const resumedCheckbox = screen.getByLabelText(/Mark "Cut Network Access & Uninstall the Suspicious APK Immediately" complete/i) as HTMLInputElement;
    expect(resumedCheckbox.checked).toBe(true);
  });

  it('survives rapid repeated verification toggles, tab switching (including keyboard arrows), and redaction across CaseFacts', () => {
    window.scrollTo = vi.fn();
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: /Installed a Suspicious App \/ APK File/i }));
    fireEvent.click(screen.getByLabelText(/Yes — Banking password, OTP, UPI PIN, ATM PIN, or Card CVV/i));
    fireEvent.click(screen.getByRole('button', { name: /Generate My Prioritized Response Plan/i }));

    // Stress toggle bank checks and device containment checks rapidly
    const noDebitBtn = screen.getByRole('button', { name: /Checked — No unauthorized debit/i });
    const debitBtn = screen.getByRole('button', { name: /Checked — Found unauthorized debit/i });
    const isolatedBtn = screen.getByRole('button', { name: /Disconnected Wi-Fi \/ Airplane Mode/i });
    const cleanBtn = screen.getByRole('button', { name: /Switched to a separate trusted device/i });

    for (let i = 0; i < 6; i += 1) {
      fireEvent.click(noDebitBtn);
      fireEvent.click(debitBtn);
    }
    fireEvent.click(isolatedBtn);
    // Network isolated alone MUST NOT unlock credential reset
    expect(
      (screen.getByLabelText(/Reset Passwords & UPI PINs.*locked/i) as HTMLInputElement).disabled
    ).toBe(true);

    // Confirming clean device unlocks credential reset
    fireEvent.click(cleanBtn);
    expect(
      (screen.getByLabelText(/Mark "Reset Passwords & UPI PINs.*" complete/i) as HTMLInputElement)
        .disabled
    ).toBe(false);

    // Keyboard tab navigation: Actions -> ArrowRight -> Timeline -> ArrowRight -> Drafts -> Home -> Actions
    const tabActions = screen.getByRole('tab', { name: /1\. Action & Verify/i });
    fireEvent.keyDown(tabActions, { key: 'ArrowRight' });
    expect(screen.getByText(/Chronological Incident Timeline/i)).toBeTruthy();

    const tabTimeline = screen.getByRole('tab', { name: /2\. Timeline & Facts/i });
    fireEvent.keyDown(tabTimeline, { key: 'ArrowRight' });
    expect(screen.getByText(/Draft A: Cybercrime Portal Incident Narrative/i)).toBeTruthy();

    // Enter user-provided facts + synthetic sensitive strings + large ~3,500-char narrative + forbidden symbols
    const hugeContactText = `${'Fake @bank #1 $test ^link | '.repeat(80)} with dummy OTP 654321, Aadhaar 9876 5432 1098, PAN ABCDE1234F, UTR 412345678901`;
    fireEvent.change(screen.getByLabelText(/Incident date & time/i), {
      target: { value: '08 Dec 2026, 2:00 PM' },
    });
    fireEvent.change(screen.getByLabelText(/How initial contact happened/i), {
      target: { value: hugeContactText },
    });
    fireEvent.change(screen.getByLabelText(/What you observed \/ actions you took/i), {
      target: { value: 'Disconnected Wi-Fi and checked from family phone.' },
    });
    fireEvent.change(screen.getByLabelText(/12-digit UTR \/ Ref ID/i), {
      target: { value: '412345678901' },
    });

    // CaseBuilder alert detects synthetic OTP/Aadhaar/PAN and offers one-click input redaction
    expect(screen.getByText(/Sensitive Data Detected — Automatically Redacted in Drafts/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Redact Sensitive Inputs Now/i }));

    // Synthetic secrets removed from form field while UTR 412345678901 remains intact
    const cleanedDesc = (screen.getByLabelText(/How initial contact happened/i) as HTMLTextAreaElement).value;
    expect(cleanedDesc).not.toContain('654321');
    expect(cleanedDesc).not.toContain('9876 5432 1098');
    expect(cleanedDesc).not.toContain('ABCDE1234F');
    expect(cleanedDesc).toContain('412345678901');

    // Draft A passes 200+ chars check and strips forbidden portal characters
    expect(screen.getByText(/200\+ min check/i)).toBeTruthy();
    const draftAPre = document.querySelectorAll('.draft-preview')[0].textContent ?? '';
    expect(draftAPre).not.toMatch(/[@#$^`~|]/);

    // Switch back to Timeline via bridge button and confirm timestamp provenance distinguishes User-provided vs System-derived
    fireEvent.click(screen.getByRole('button', { name: /Back to Timeline & Facts/i }));
    expect(screen.getAllByText('User-provided timestamp').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('System-derived from triage/session').length).toBeGreaterThanOrEqual(1);
  });

  it('handles copy feedback and download actions cleanly in Draft Reports', async () => {
    window.scrollTo = vi.fn();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });
    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    URL.revokeObjectURL = vi.fn();

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Unauthorized Money \/ UPI \/ Card Debit/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate My Prioritized Response Plan/i }));
    fireEvent.click(screen.getByRole('tab', { name: /3\. Draft Reports/i }));

    fireEvent.click(screen.getByRole('button', { name: /Copy Narrative Draft/i }));
    await screen.findByText(/Draft A narrative copied to clipboard/i);
    expect(writeTextMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Download Draft A \(\.txt\)/i }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Downloaded/i)).toBeTruthy();

    clickSpy.mockRestore();
    URL.createObjectURL = origCreateObjectUrl;
    URL.revokeObjectURL = origRevokeObjectUrl;
  });
});
