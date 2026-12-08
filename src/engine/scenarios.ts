import type {
  FollowUpQuestion,
  IncidentAnswers,
  ScenarioDefinition,
  ScenarioId,
} from './types';

export const DEFAULT_ANSWERS: IncidentAnswers = {
  timeElapsed: 'under_2h',
  bankAlertElapsed: 'unsure',
  moneyDeducted: 'no',
  credentialsShared: 'none',
  deviceCompromise: 'none',
  deviceType: 'android',
  paymentMethod: 'na',
  digitalArrestCall: 'no',
  passwordReused: 'no',
  accountType: 'whatsapp',
  accountLockedOut: 'no',
  attackerMessagingContacts: 'no',
  harassmentOrExtortion: 'no',
  simSignalLost: 'no',
  lostOrScamMode: 'scam_call_or_sms_only',
};

export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'financial_fraud',
    title: 'Unauthorized Money / UPI / Card Debit',
    shortLabel: 'Money Lost / Fraudulent Debit',
    description:
      'Money was debited from your bank account, UPI app, or card via a QR scam, fake refund, or unauthorized transaction.',
    examples: ['Scanned a QR code to receive money', 'Unauthorized UPI/card debit alert', 'Fake merchant refund deduction'],
    defaultUrgencyHint: 'CRITICAL',
    defaultAnswers: {
      moneyDeducted: 'yes',
      paymentMethod: 'upi_unauthorized',
    },
  },
  {
    id: 'malicious_apk',
    title: 'Installed a Suspicious App / APK File',
    shortLabel: 'Suspicious App / APK',
    description:
      'Downloaded an .apk file from WhatsApp, SMS, or a link (like fake e-Challan, electricity bill, bank support, or scheme app).',
    examples: ['Installed e-Challan.apk from WhatsApp', 'Electricity update APK asked SMS permissions', 'App disappeared from home screen'],
    defaultUrgencyHint: 'CRITICAL',
    defaultAnswers: {
      deviceCompromise: 'apk_installed_active',
      deviceType: 'android',
    },
  },
  {
    id: 'remote_access_extortion',
    title: 'Remote Access App or "Digital Arrest" Call',
    shortLabel: 'AnyDesk / Digital Arrest',
    description:
      'Installed AnyDesk / TeamViewer / QuickSupport for a caller, OR someone claiming to be Police/CBI/RBI threatened you over video call.',
    examples: ['Shared 9-digit AnyDesk code', 'Video call claiming "Digital Arrest" or parcel/drugs case', 'Caller demanded transfer to "RBI safe account"'],
    defaultUrgencyHint: 'CRITICAL',
    defaultAnswers: {
      deviceCompromise: 'remote_app_active',
      digitalArrestCall: 'yes_active_or_recent',
    },
  },
  {
    id: 'credentials_disclosed',
    title: 'Shared OTP, UPI PIN, Password, or Card Details',
    shortLabel: 'Shared OTP / PIN / Password',
    description:
      'Entered your bank password, OTP, CVV, or UPI PIN on a fake page or read it out to a caller pretending to be bank/KYC support.',
    examples: ['Typed net banking login & OTP on fake KYC page', 'Told caller an OTP for card/KYC verification', 'Entered card details on fake courier link'],
    defaultUrgencyHint: 'HIGH',
    defaultAnswers: {
      credentialsShared: 'banking_otp_pin',
    },
  },
  {
    id: 'suspicious_link',
    title: 'Clicked a Suspicious Link (SMS / WhatsApp / Email)',
    shortLabel: 'Clicked Suspicious Link',
    description:
      'Tapped a link claiming urgent KYC expiry, parcel hold, electricity disconnection, lottery, or job offer.',
    examples: ['Tapped link and closed immediately', 'Link opened a fake bank or courier page', 'Unsure if clicking the link infected my phone'],
    defaultUrgencyHint: 'LOW',
    defaultAnswers: {
      credentialsShared: 'none',
      moneyDeducted: 'no',
      deviceCompromise: 'none',
    },
  },
  {
    id: 'account_compromise',
    title: 'WhatsApp, Email, or Social Account Hacked',
    shortLabel: 'Account Hacked / Takeover',
    description:
      'Lost access to WhatsApp, Gmail, or Instagram/Facebook, noticed unknown logins, or the hacker is asking your contacts for money.',
    examples: ['WhatsApp logged out & messaging friends for money', 'Unknown login alert on Gmail', 'Instagram hacked or blackmail/extortion threat'],
    defaultUrgencyHint: 'HIGH',
    defaultAnswers: {
      accountType: 'whatsapp',
    },
  },
  {
    id: 'sim_swap',
    title: 'Sudden "No Service" / Suspected SIM Swap',
    shortLabel: 'SIM Swap / Sudden No Signal',
    description:
      'Your mobile SIM suddenly lost network signal ("No Service") while you suspect someone activated a duplicate SIM or intercepted OTPs.',
    examples: ['Phone suddenly shows No Service', 'Received eSIM activation message I did not request', 'Email alerts show bank activity while SIM is dead'],
    defaultUrgencyHint: 'HIGH',
    defaultAnswers: {
      simSignalLost: 'yes',
    },
  },
  {
    id: 'device_lost_or_scam_contact',
    title: 'Lost/Stolen Phone OR Scam Call/SMS (No Loss)',
    shortLabel: 'Lost Phone / Scam Call-SMS',
    description:
      'Your phone with UPI/banking apps was lost or stolen, OR you received a suspicious scam call/SMS without clicking or losing money.',
    examples: ['Phone stolen with SIM & UPI apps inside', 'Got fake KYC/police scam call and hung up', 'Want to report scam WhatsApp/SMS number'],
    defaultUrgencyHint: 'MODERATE',
    defaultAnswers: {
      lostOrScamMode: 'scam_call_or_sms_only',
    },
  },
];

export const FOLLOW_UP_QUESTIONS: FollowUpQuestion[] = [
  {
    id: 'lostOrScamMode',
    prompt: 'Which situation applies right now?',
    whyWeAsk: 'Lost/stolen phones require SIM blocking and CEIR IMEI locking, while scam calls without loss go to Sanchar Saathi Chakshu.',
    isVisible: (s) => s === 'device_lost_or_scam_contact',
    options: [
      {
        value: 'phone_lost_or_stolen',
        label: 'My phone was lost or stolen (with SIM / banking apps)',
        helper: 'Triggers immediate SIM block, bank temporary freeze, and CEIR IMEI blocking.',
      },
      {
        value: 'scam_call_or_sms_only',
        label: 'I only received a scam call, SMS, or WhatsApp message (no loss, nothing clicked)',
        helper: 'Triggers calm evidence logging and Chakshu reporting without blocking your bank.',
      },
    ],
  },
  {
    id: 'digitalArrestCall',
    prompt: 'Are you dealing with a video call or threat claiming "Digital Arrest", Police, CBI, Customs, or RBI?',
    whyWeAsk: 'Active intimidation requires immediate call disconnection and clear assurance that Indian authorities never conduct digital arrests.',
    isVisible: (s) => s === 'remote_access_extortion',
    options: [
      {
        value: 'yes_active_or_recent',
        label: 'Yes — they threatened arrest, parcel/drug case, or demanded money on call/video',
      },
      {
        value: 'no',
        label: 'No — it was tech/bank/merchant support asking me to install a screen-sharing app',
      },
    ],
  },
  {
    id: 'timeElapsed',
    prompt: 'How long ago did the incident or suspicious activity happen?',
    whyWeAsk: 'This helps prioritize prompt containment and reporting. Report suspected financial fraud immediately; do not wait for a particular time window.',
    isVisible: (s, a) =>
      !(s === 'device_lost_or_scam_contact' && a.lostOrScamMode === 'scam_call_or_sms_only'),
    options: [
      { value: 'under_2h', label: 'Within the last 2 hours' },
      { value: '2_to_24h', label: 'Between 2 and 24 hours ago' },
      { value: '1_to_3_days', label: '1 to 3 days ago' },
      { value: 'over_3_days', label: 'More than 3 days ago' },
      { value: 'unsure', label: 'Not sure when it started' },
    ],
  },
  {
    id: 'moneyDeducted',
    prompt: 'Has any money been deducted or transferred without your genuine consent?',
    whyWeAsk: 'Separates confirmed financial fraud (requiring 1930 + bank freeze immediately) from preventive exposure.',
    isVisible: (s, a) =>
      s !== 'financial_fraud' &&
      !(s === 'device_lost_or_scam_contact' && a.lostOrScamMode === 'scam_call_or_sms_only'),
    options: [
      { value: 'yes', label: 'Yes — money has already been debited' },
      { value: 'unsure', label: 'Unsure — I have not checked my bank statement / SMS alerts yet' },
      { value: 'no', label: 'No — no money has been deducted so far' },
    ],
  },
  {
    id: 'paymentMethod',
    prompt: 'How was the money deducted or transferred?',
    whyWeAsk: 'UPI QR/collect scams, unauthorized UPI/card debits, and coerced transfers follow different bank and NPCI dispute steps.',
    isVisible: (s, a) => s === 'financial_fraud' || a.moneyDeducted === 'yes',
    options: [
      {
        value: 'upi_qr_or_collect',
        label: 'I scanned a QR code or approved a UPI request / entered UPI PIN',
      },
      {
        value: 'upi_unauthorized',
        label: 'Unauthorized UPI debit I never approved',
      },
      {
        value: 'card',
        label: 'Debit or Credit Card transaction',
      },
      {
        value: 'netbanking',
        label: 'Net Banking / IMPS / NEFT transfer',
      },
      {
        value: 'bank_transfer_coerced',
        label: 'Transferred under pressure/threat (e.g., Digital Arrest / fake job / investment)',
      },
      {
        value: 'na',
        label: 'Other / not sure yet',
      },
    ],
  },
  {
    id: 'bankAlertElapsed',
    prompt: 'When did your bank first notify you about this unauthorised transaction?',
    whyWeAsk:
      'For certain third-party breaches, the RBI three-working-day period is counted from when you receive the bank\'s communication about the unauthorised transaction, not simply from when the incident happened.',
    isVisible: (_s, a) => a.moneyDeducted === 'yes',
    options: [
      { value: 'within_3_working_days', label: 'Within the last 3 working days' },
      { value: 'within_4_to_7_working_days', label: '4 to 7 working days ago' },
      { value: 'over_7_working_days', label: 'More than 7 working days ago' },
      { value: 'not_received', label: 'I have not received a bank alert / notification' },
      { value: 'unsure', label: 'I am not sure' },
    ],
  },
  {
    id: 'credentialsShared',
    prompt: 'Did you type or share any sensitive information?',
    whyWeAsk: 'Tapping a link without entering credentials carries dramatically lower risk than sharing an OTP, UPI PIN, or password.',
    isVisible: (s, a) =>
      s !== 'sim_swap' &&
      !(s === 'device_lost_or_scam_contact' && a.lostOrScamMode === 'scam_call_or_sms_only') &&
      !(s === 'device_lost_or_scam_contact' && a.lostOrScamMode === 'phone_lost_or_stolen'),
    options: [
      {
        value: 'banking_otp_pin',
        label: 'Yes — Banking password, OTP, UPI PIN, ATM PIN, or Card CVV',
      },
      {
        value: 'account_password',
        label: 'Yes — Email, WhatsApp verification code, or social media password',
      },
      {
        value: 'basic_info_only',
        label: 'Only basic info (name, phone number, email address, or address)',
      },
      {
        value: 'none',
        label: 'No — I did not enter or share anything',
      },
    ],
  },
  {
    id: 'deviceCompromise',
    prompt: 'Is any suspicious app (.apk) or remote-access app (AnyDesk, TeamViewer, QuickSupport) on your device?',
    whyWeAsk: 'CRITICAL SAFETY CHECK: If malware or screen-sharing is still active, resetting passwords on that same device can expose your new passwords.',
    isVisible: (s, a) =>
      s !== 'sim_swap' &&
      !(s === 'device_lost_or_scam_contact' && a.lostOrScamMode === 'scam_call_or_sms_only') &&
      !(s === 'device_lost_or_scam_contact' && a.lostOrScamMode === 'phone_lost_or_stolen'),
    options: [
      {
        value: 'apk_installed_active',
        label: 'Yes — a suspicious app / .apk is currently installed (or may be hidden)',
      },
      {
        value: 'remote_app_active',
        label: 'Yes — AnyDesk / TeamViewer / QuickSupport was installed or used',
      },
      {
        value: 'uninstalled_already',
        label: 'I installed one earlier, but I already uninstalled it',
      },
      {
        value: 'none',
        label: 'No suspicious app or remote-access tool was installed',
      },
    ],
  },
  {
    id: 'deviceType',
    prompt: 'Which device were you using?',
    whyWeAsk: 'OS steps differ—especially Android APK/Accessibility permission removal vs desktop browser cleanup.',
    isVisible: (s, a) =>
      !(s === 'device_lost_or_scam_contact' && a.lostOrScamMode === 'scam_call_or_sms_only') &&
      !(s === 'device_lost_or_scam_contact' && a.lostOrScamMode === 'phone_lost_or_stolen') &&
      s !== 'sim_swap',
    options: [
      { value: 'android', label: 'Android Smartphone' },
      { value: 'ios', label: 'iPhone / iPad' },
      { value: 'desktop', label: 'Windows / Mac Computer' },
      { value: 'unknown', label: 'Other / Shared Device' },
    ],
  },
  {
    id: 'passwordReused',
    prompt: 'Do you use that same password on other accounts (banking, Gmail, UPI, shopping)?',
    whyWeAsk: 'Credential stuffing means one leaked password puts reused accounts at immediate takeover risk.',
    isVisible: (_s, a) =>
      a.credentialsShared === 'banking_otp_pin' || a.credentialsShared === 'account_password',
    options: [
      { value: 'yes', label: 'Yes — I reuse the same or a very similar password elsewhere' },
      { value: 'unsure', label: 'Not sure' },
      { value: 'no', label: 'No — that password is unique' },
    ],
  },
  {
    id: 'accountType',
    prompt: 'Which account was compromised or targeted?',
    whyWeAsk: 'WhatsApp Linked-Device takeovers require different recovery steps than Gmail or Instagram lockouts.',
    isVisible: (s) => s === 'account_compromise',
    options: [
      { value: 'whatsapp', label: 'WhatsApp' },
      { value: 'email', label: 'Email (Gmail / Outlook / Yahoo)' },
      { value: 'social_media', label: 'Instagram / Facebook / X / Telegram' },
      { value: 'multiple', label: 'Multiple accounts' },
    ],
  },
  {
    id: 'accountLockedOut',
    prompt: 'Have you been locked out (password, phone, or recovery email changed)?',
    whyWeAsk: 'Determines whether you can self-revoke sessions immediately or must use official account recovery.',
    isVisible: (s) => s === 'account_compromise',
    options: [
      { value: 'yes', label: 'Yes — I cannot log in anymore' },
      { value: 'no', label: 'No — I still have access to the account' },
    ],
  },
  {
    id: 'attackerMessagingContacts',
    prompt: 'Is the attacker messaging your friends/family (e.g., asking for urgent UPI money)?',
    whyWeAsk: 'Secondary impersonation fraud spreads fast—warning contacts immediately stops others from losing money.',
    isVisible: (s) => s === 'account_compromise',
    options: [
      { value: 'yes', label: 'Yes — friends/family received fake messages from my account' },
      { value: 'unsure', label: 'Unsure' },
      { value: 'no', label: 'No signs of that' },
    ],
  },
  {
    id: 'harassmentOrExtortion',
    prompt: 'Does this involve blackmail, sextortion, non-consensual photos, or harassment?',
    whyWeAsk: 'Routes directly to the Women/Children & extortion-sensitive workflow on cybercrime.gov.in alongside evidence preservation.',
    isVisible: (s) =>
      s === 'account_compromise' || s === 'remote_access_extortion' || s === 'device_lost_or_scam_contact',
    options: [
      { value: 'yes', label: 'Yes — threats, blackmail, or private photo misuse are involved' },
      { value: 'no', label: 'No' },
    ],
  },
  {
    id: 'simSignalLost',
    prompt: 'Did your phone suddenly show "No Service" or lose mobile network unexpectedly?',
    whyWeAsk:
      'A sudden loss of signal alone does not prove a SIM swap. It is a reason to verify with your telecom operator, especially if paired with unexpected SIM or bank-account alerts.',
    isVisible: (s) => s !== 'sim_swap' && s !== 'device_lost_or_scam_contact',
    options: [
      { value: 'yes', label: 'Yes — my SIM suddenly lost signal unexpectedly' },
      { value: 'no', label: 'No — my mobile network is working normally' },
    ],
  },
];

export function getScenarioById(id: ScenarioId): ScenarioDefinition {
  const found = SCENARIOS.find((s) => s.id === id);
  if (!found) {
    throw new Error(`Unknown scenario: ${id}`);
  }
  return found;
}

export function buildInitialAnswers(scenarioId: ScenarioId): IncidentAnswers {
  const scenario = getScenarioById(scenarioId);
  return {
    ...DEFAULT_ANSWERS,
    ...scenario.defaultAnswers,
  };
}

export function getVisibleQuestions(
  scenarioId: ScenarioId,
  answers: IncidentAnswers
): FollowUpQuestion[] {
  return FOLLOW_UP_QUESTIONS.filter((q) => q.isVisible(scenarioId, answers));
}
