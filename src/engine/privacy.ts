import type { PrivacyCheckResult, PrivacyFinding } from './types';

interface SensitiveRule {
  category: string;
  label: string;
  regex: RegExp;
  replacement: string;
  validator?: (match: string, fullText: string, index: number) => boolean;
}

/**
 * Basic Luhn validation so we avoid false positives on random 13-19 digit tracking/UTR IDs
 * while catching actual debit/credit card numbers reliably.
 */
function passesLuhnOrSpacedCardFormat(digitsOnly: string, rawMatch: string): boolean {
  if (digitsOnly.length < 13 || digitsOnly.length > 19) return false;
  // Explicit grouped 4-digit card pattern (e.g., 4111 1111 1111 1111 or 4111-1111-1111-1111)
  if (/^\d{4}(?:[\s-]\d{4}){2,3}(?:[\s-]\d{1,4})?$/.test(rawMatch.trim())) {
    return true;
  }
  // Contiguous 15-16 digit sequence passing Luhn
  let sum = 0;
  let shouldDouble = false;
  for (let i = digitsOnly.length - 1; i >= 0; i -= 1) {
    let digit = Number(digitsOnly[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

const SENSITIVE_RULES: SensitiveRule[] = [
  {
    category: 'credential_code',
    label: 'OTP / PIN / CVV / MPIN value',
    regex:
      /\b(?:otp|upi[\s-]?pin|atm[\s-]?pin|mpin|tpin|cvv|cvc|pin|passcode)\b\s*(?:is|was|:|=|-)?\s*["']?(\d{3,8})["']?/gi,
    replacement: '[REDACTED_SECRET_CODE]',
  },
  {
    category: 'password_value',
    label: 'Password or login secret',
    regex:
      /\b(?:password|passwd|pwd)\b\s*(?:is|was|:|=|-)\s*["']?([^\s,;]{3,40})["']?/gi,
    replacement: '[REDACTED_PASSWORD]',
  },
  {
    category: 'payment_card',
    label: 'Debit / Credit Card number',
    regex: /\b(?:\d[\s-]?){13,19}\b/g,
    replacement: '[REDACTED_CARD_NUMBER]',
    validator: (match: string, fullText: string, index: number) => {
      const prefixWindow = fullText.slice(Math.max(0, index - 24), index).toLowerCase();
      if (/\b(?:utr|rrn|ref|ack|acknowledg|ticket)\b/.test(prefixWindow)) {
        return false;
      }
      const digitsOnly = match.replace(/[\s-]/g, '');
      return passesLuhnOrSpacedCardFormat(digitsOnly, match);
    },
  },
  {
    category: 'aadhaar_number',
    label: 'Aadhaar number',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_AADHAAR]',
    validator: (match: string, fullText: string, index: number) => {
      const contextWindow = fullText
        .slice(Math.max(0, index - 25), Math.min(fullText.length, index + match.length + 15))
        .toLowerCase();
      // Do not falsely flag 12-digit UPI UTR / RRN reference numbers
      if (/\b(?:utr|rrn|upi|txn|transaction|ref|reference)\b/.test(contextWindow)) {
        return false;
      }
      // Flag if explicitly formatted 4-4-4 or paired with Aadhaar/UID keywords
      if (/\b(?:aadhaar|aadhar|uid|uidai)\b/.test(contextWindow)) {
        return true;
      }
      return /^\d{4}[\s-]\d{4}[\s-]\d{4}$/.test(match.trim());
    },
  },
  {
    category: 'pan_number',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED_PAN]',
  },
];

/**
 * Inspects user-entered text for credentials, OTPs, PINs, card numbers, or ID documents.
 * Runs synchronously and locally in the browser.
 */
export function inspectSensitiveData(input: string): PrivacyCheckResult {
  if (!input || !input.trim()) {
    return {
      hasSensitiveData: false,
      findings: [],
      redactedText: input,
    };
  }

  const findings: PrivacyFinding[] = [];
  let redactedText = input;

  for (const rule of SENSITIVE_RULES) {
    const regex = new RegExp(rule.regex.source, rule.regex.flags);
    const matchesToRedact: Array<{ raw: string }> = [];

    let match: RegExpExecArray | null;
    while ((match = regex.exec(input)) !== null) {
      const raw = match[0];
      const idx = match.index;
      if (rule.validator && !rule.validator(raw, input, idx)) {
        continue;
      }
      const maskedPreview =
        raw.length <= 4 ? '****' : `${raw.slice(0, 2)}***${raw.slice(-2)}`;
      findings.push({
        category: rule.category,
        label: rule.label,
        matchedSnippet: maskedPreview,
      });
      matchesToRedact.push({ raw });
    }

    for (const item of matchesToRedact) {
      redactedText = redactedText.split(item.raw).join(rule.replacement);
    }
  }

  // Deduplicate identical category+snippet entries
  const uniqueFindings = findings.filter(
    (item, idx, arr) =>
      arr.findIndex(
        (other) => other.category === item.category && other.matchedSnippet === item.matchedSnippet
      ) === idx
  );

  return {
    hasSensitiveData: uniqueFindings.length > 0,
    findings: uniqueFindings,
    redactedText,
  };
}
