import type { ScenarioId, TriageMatch } from './types';

interface KeywordRule {
  scenarioId: ScenarioId;
  terms: Array<{ phrase: string; weight: number }>;
}

const KEYWORD_RULES: KeywordRule[] = [
  {
    scenarioId: 'financial_fraud',
    terms: [
      { phrase: 'money debited', weight: 4 },
      { phrase: 'money deducted', weight: 4 },
      { phrase: 'lost money', weight: 4 },
      { phrase: 'money gone', weight: 4 },
      { phrase: 'upi fraud', weight: 4 },
      { phrase: 'qr code', weight: 3 },
      { phrase: 'collect request', weight: 3 },
      { phrase: 'unauthorized transaction', weight: 4 },
      { phrase: 'card charged', weight: 3 },
      { phrase: 'debited', weight: 2 },
      { phrase: 'deducted', weight: 2 },
      { phrase: 'rupees', weight: 2 },
      { phrase: 'rs ', weight: 2 },
      { phrase: '₹', weight: 2 },
      { phrase: 'refund scam', weight: 3 },
      { phrase: 'upi', weight: 2 },
    ],
  },
  {
    scenarioId: 'malicious_apk',
    terms: [
      { phrase: '.apk', weight: 5 },
      { phrase: 'apk', weight: 4 },
      { phrase: 'echallan', weight: 4 },
      { phrase: 'e-challan', weight: 4 },
      { phrase: 'challan', weight: 3 },
      { phrase: 'electricity bill app', weight: 4 },
      { phrase: 'installed app', weight: 3 },
      { phrase: 'sideload', weight: 4 },
      { phrase: 'unknown sources', weight: 3 },
      { phrase: 'accessibility permission', weight: 4 },
      { phrase: 'app from whatsapp', weight: 4 },
    ],
  },
  {
    scenarioId: 'remote_access_extortion',
    terms: [
      { phrase: 'digital arrest', weight: 5 },
      { phrase: 'anydesk', weight: 5 },
      { phrase: 'teamviewer', weight: 5 },
      { phrase: 'quicksupport', weight: 5 },
      { phrase: 'rustdesk', weight: 4 },
      { phrase: 'screen share', weight: 4 },
      { phrase: 'remote access', weight: 4 },
      { phrase: 'cbi', weight: 3 },
      { phrase: 'customs', weight: 3 },
      { phrase: 'police video call', weight: 4 },
      { phrase: 'skype call', weight: 3 },
      { phrase: 'parcel drugs', weight: 4 },
    ],
  },
  {
    scenarioId: 'credentials_disclosed',
    terms: [
      { phrase: 'shared otp', weight: 5 },
      { phrase: 'gave otp', weight: 5 },
      { phrase: 'entered otp', weight: 4 },
      { phrase: 'upi pin', weight: 4 },
      { phrase: 'cvv', weight: 4 },
      { phrase: 'password', weight: 3 },
      { phrase: 'net banking login', weight: 4 },
      { phrase: 'kyc form', weight: 3 },
      { phrase: 'otp', weight: 3 },
      { phrase: 'pin', weight: 2 },
    ],
  },
  {
    scenarioId: 'suspicious_link',
    terms: [
      { phrase: 'clicked link', weight: 5 },
      { phrase: 'clicked a link', weight: 5 },
      { phrase: 'suspicious link', weight: 5 },
      { phrase: 'phishing link', weight: 5 },
      { phrase: 'tapped link', weight: 4 },
      { phrase: 'fake website', weight: 3 },
      { phrase: 'kyc link', weight: 3 },
      { phrase: 'parcel link', weight: 3 },
      { phrase: 'link', weight: 2 },
    ],
  },
  {
    scenarioId: 'account_compromise',
    terms: [
      { phrase: 'whatsapp hacked', weight: 5 },
      { phrase: 'instagram hacked', weight: 5 },
      { phrase: 'gmail hacked', weight: 5 },
      { phrase: 'account hacked', weight: 5 },
      { phrase: 'hacked', weight: 3 },
      { phrase: 'messaging my friends', weight: 4 },
      { phrase: 'asking friends for money', weight: 4 },
      { phrase: 'locked out', weight: 3 },
      { phrase: 'blackmail', weight: 3 },
      { phrase: 'sextortion', weight: 4 },
      { phrase: 'unknown login', weight: 3 },
    ],
  },
  {
    scenarioId: 'sim_swap',
    terms: [
      { phrase: 'sim swap', weight: 5 },
      { phrase: 'no service', weight: 4 },
      { phrase: 'lost signal', weight: 4 },
      { phrase: 'duplicate sim', weight: 5 },
      { phrase: 'esim', weight: 3 },
      { phrase: 'sim stopped working', weight: 4 },
      { phrase: 'network gone', weight: 3 },
    ],
  },
  {
    scenarioId: 'device_lost_or_scam_contact',
    terms: [
      { phrase: 'phone stolen', weight: 5 },
      { phrase: 'lost my phone', weight: 5 },
      { phrase: 'lost phone', weight: 5 },
      { phrase: 'phone lost', weight: 5 },
      { phrase: 'mobile stolen', weight: 5 },
      { phrase: 'phone stolen', weight: 5 },
      { phrase: 'stolen', weight: 4 },
      { phrase: 'scam call', weight: 4 },
      { phrase: 'fraud call', weight: 4 },
      { phrase: 'spam sms', weight: 3 },
      { phrase: 'got a call', weight: 2 },
      { phrase: 'fraud message', weight: 3 },
      { phrase: 'did not click', weight: 4 },
    ],
  },
];

/**
 * Pure deterministic local keyword/phrase recommender.
 * Never makes external AI calls and always exposes exact matched keywords.
 */
export function matchScenariosFromText(text: string): TriageMatch[] {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return [];

  const results: TriageMatch[] = [];

  for (const rule of KEYWORD_RULES) {
    let score = 0;
    const matchedKeywords: string[] = [];

    for (const term of rule.terms) {
      if (normalized.includes(term.phrase)) {
        score += term.weight;
        matchedKeywords.push(term.phrase);
      }
    }

    if (score > 0) {
      results.push({
        scenarioId: rule.scenarioId,
        score,
        matchedKeywords,
        reason: `Matched keywords: ${matchedKeywords.slice(0, 4).join(', ')}`,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 3);
}
