import { describe, expect, it } from 'vitest';
import { matchScenariosFromText } from '../engine/matcher';

describe('Local deterministic keyword scenario matcher', () => {
  it('matches common Indian cyber incident descriptions accurately', () => {
    expect(matchScenariosFromText('I installed e-Challan.apk from WhatsApp')[0].scenarioId).toBe(
      'malicious_apk'
    );
    expect(
      matchScenariosFromText('Someone on Skype threatened digital arrest and CBI case')[0]
        .scenarioId
    ).toBe('remote_access_extortion');
    expect(
      matchScenariosFromText('My phone shows No Service suddenly, suspect SIM swap')[0].scenarioId
    ).toBe('sim_swap');
    expect(
      matchScenariosFromText('Scanned a QR code to receive refund and money debited')[0].scenarioId
    ).toBe('financial_fraud');
    expect(
      matchScenariosFromText('My WhatsApp hacked and messaging friends for money')[0].scenarioId
    ).toBe('account_compromise');
    expect(matchScenariosFromText('My mobile phone was stolen in metro')[0].scenarioId).toBe(
      'device_lost_or_scam_contact'
    );
  });

  it('returns empty array for empty input', () => {
    expect(matchScenariosFromText('   ')).toEqual([]);
  });
});
