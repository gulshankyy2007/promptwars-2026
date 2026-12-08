import type { ActionRecommendation, EvidenceItem, IncidentContext } from './types';

export interface DerivedContextFlags {
  isLostPhone: boolean;
  isScamContactOnly: boolean;
  hasFinancialLoss: boolean;
  isUncertainMoney: boolean;
  hasActiveMalwareOrRemote: boolean;
  hasBankingCredLeak: boolean;
  hasAccountCredLeak: boolean;
  isDigitalArrest: boolean;
  isSimSwap: boolean;
  isCleanLinkClick: boolean;
  isUpiPayment: boolean;
  isGoldenHour: boolean;
  isWithinThreeDays: boolean;
  isWithinFourToSevenDays: boolean;
  isOverSevenDays: boolean;
  isBankAlertTimingUnknown: boolean;
}

export function deriveContextFlags(ctx: IncidentContext): DerivedContextFlags {
  const { scenarioId, answers } = ctx;
  const isLostPhone =
    scenarioId === 'device_lost_or_scam_contact' &&
    answers.lostOrScamMode === 'phone_lost_or_stolen';
  const isScamContactOnly =
    scenarioId === 'device_lost_or_scam_contact' &&
    answers.lostOrScamMode === 'scam_call_or_sms_only';
  const hasFinancialLoss = answers.moneyDeducted === 'yes';
  const isUncertainMoney = answers.moneyDeducted === 'unsure';
  const hasActiveMalwareOrRemote =
    answers.deviceCompromise === 'apk_installed_active' ||
    answers.deviceCompromise === 'remote_app_active';
  const hasBankingCredLeak = answers.credentialsShared === 'banking_otp_pin';
  const hasAccountCredLeak = answers.credentialsShared === 'account_password';
  const isDigitalArrest =
    scenarioId === 'remote_access_extortion' &&
    answers.digitalArrestCall === 'yes_active_or_recent';
  const isSimSwap = scenarioId === 'sim_swap' || answers.simSignalLost === 'yes';
  const isCleanLinkClick =
    scenarioId === 'suspicious_link' &&
    answers.moneyDeducted === 'no' &&
    answers.credentialsShared === 'none' &&
    answers.deviceCompromise === 'none' &&
    !isSimSwap;
  const isUpiPayment =
    answers.paymentMethod === 'upi_qr_or_collect' ||
    answers.paymentMethod === 'upi_unauthorized';
  const isGoldenHour = answers.timeElapsed === 'under_2h';
  const isWithinThreeDays = answers.bankAlertElapsed === 'within_3_working_days';
  const isWithinFourToSevenDays = answers.bankAlertElapsed === 'within_4_to_7_working_days';
  const isOverSevenDays = answers.bankAlertElapsed === 'over_7_working_days';
  const isBankAlertTimingUnknown =
    answers.bankAlertElapsed === 'not_received' || answers.bankAlertElapsed === 'unsure';

  return {
    isLostPhone,
    isScamContactOnly,
    hasFinancialLoss,
    isUncertainMoney,
    hasActiveMalwareOrRemote,
    hasBankingCredLeak,
    hasAccountCredLeak,
    isDigitalArrest,
    isSimSwap,
    isCleanLinkClick,
    isUpiPayment,
    isGoldenHour,
    isWithinThreeDays,
    isWithinFourToSevenDays,
    isOverSevenDays,
    isBankAlertTimingUnknown,
  };
}

export function buildDoNotDoList(ctx: IncidentContext, flags: DerivedContextFlags): string[] {
  const warnings: string[] = [];

  if (flags.hasActiveMalwareOrRemote) {
    warnings.push(
      'Do NOT open banking/UPI apps or change passwords on the affected device while a suspicious APK or remote-access app is installed. Use a separate clean device or call your bank from another phone.'
    );
  }

  if (flags.isDigitalArrest) {
    warnings.push(
      'Do NOT stay on the video call or transfer money to any "RBI/police safe account." Indian law enforcement agencies never conduct "Digital Arrests" or demand bail/verification deposits online.'
    );
  }

  if (flags.hasFinancialLoss || flags.isUncertainMoney || flags.hasBankingCredLeak) {
    warnings.push(
      'Do NOT search Google for bank customer care numbers—fraudsters run fake helpline ads. Only call 1930, the official number printed on the back of your card, or use your verified banking app.'
    );
  }

  if (flags.hasFinancialLoss) {
    warnings.push(
      'Do NOT scan a QR code, enter your UPI PIN, or pay any "processing fee" to callers claiming to be Cyber Cell, Bank, or NPCI refund agents. You never need a UPI PIN to receive money.'
    );
  }

  if (ctx.scenarioId === 'suspicious_link') {
    warnings.push(
      'Do NOT open the suspicious link again to verify or inspect it, and do not forward it to friends without clearly warning them not to click.'
    );
  }

  if (flags.isSimSwap) {
    warnings.push(
      'Sudden "No Service" alone does not prove a SIM swap. Contact your telecom operator promptly from another phone to verify whether a duplicate SIM/eSIM was issued, especially if you also see unexpected bank or account alerts.'
    );
  }

  warnings.push(
    'Never share OTPs, UPI PINs, ATM PINs, passwords, CVVs, or Aadhaar/PAN photos with anyone—including anyone claiming to help reverse a scam.'
  );

  return warnings;
}

export function evaluateActionRules(
  ctx: IncidentContext,
  flags: DerivedContextFlags
): ActionRecommendation[] {
  const { scenarioId, answers } = ctx;
  const actions: ActionRecommendation[] = [];

  // 1. Digital Arrest immediate call break
  if (flags.isDigitalArrest) {
    actions.push({
      id: 'R_DIGITAL_ARREST_STOP',
      title: 'Disconnect the Video Call / Threatening Caller Immediately',
      tier: 'IMMEDIATE',
      steps: [
        'End the WhatsApp, Skype, or phone call right now and block the caller.',
        'Take a screenshot of the caller ID, WhatsApp number, or Skype handle before blocking if safe to do so.',
        'Do not reply to follow-up threats claiming an arrest warrant or customs parcel seizure.',
      ],
      whyItMatters:
        'I4C and MHA explicitly warn that "Digital Arrest" does not exist under Indian law—prolonging the call only gives scammers psychological leverage to coerce transfers.',
      officialRef: 'I4C / Ministry of Home Affairs Advisory',
      triggeredBy: ['Selected Digital Arrest / Police/CBI/RBI video threat'],
    });
  }

  // 2. Malicious APK network isolation & removal BEFORE credential resets
  if (answers.deviceCompromise === 'apk_installed_active') {
    actions.push({
      id: 'R_ISOLATE_AND_REMOVE_APK',
      title: 'Cut Network Access & Uninstall the Suspicious APK Immediately',
      tier: 'IMMEDIATE',
      steps: [
        'Turn ON Airplane Mode (or turn off Wi-Fi and Mobile Data) right now so the malicious app cannot forward incoming SMS OTPs.',
        'Go to Settings -> Apps -> See all apps, locate the suspicious app (e.g., fake e-Challan, electricity, or unnamed blank-icon app), and tap Uninstall.',
        'If Uninstall is greyed out: check Settings -> Security/Privacy -> Device Admin Apps & Accessibility Services, turn off permissions for that app, or boot into Android Safe Mode to uninstall it.',
        'If money is missing, use a DIFFERENT clean phone (family member phone) to dial 1930 and your bank while keeping this phone offline.',
      ],
      whyItMatters:
        'CERT-In warns that malicious APKs hijack SMS/Accessibility permissions to intercept OTPs silently and can watch anything you type while connected.',
      officialRef: 'CERT-In Malicious APK Citizen Advisory',
      triggeredBy: ['Suspicious .apk app currently installed on device'],
    });
  }

  // 3. Active Remote Access App disconnect & removal
  if (answers.deviceCompromise === 'remote_app_active') {
    actions.push({
      id: 'R_REMOVE_REMOTE_ACCESS',
      title: 'Stop Screen Sharing & Remove Remote-Access App Immediately',
      tier: 'IMMEDIATE',
      steps: [
        'Disconnect Wi-Fi and Mobile Data immediately to sever the live remote session.',
        'Force-stop and uninstall AnyDesk, TeamViewer, QuickSupport, or any screen-sharing app the caller asked you to install.',
        'Never read out a new 9-digit session code to anyone calling back.',
      ],
      whyItMatters:
        'RBI warns that screen-sharing apps let fraudsters view OTP notifications, read banking screens, and trigger transactions in real time.',
      officialRef: 'RBI / CERT-In Remote Access Scam Advisory',
      triggeredBy: ['Remote access app (AnyDesk/TeamViewer/QuickSupport) active or installed'],
    });
  }

  // 4. SIM Swap immediate telecom intervention
  if (flags.isSimSwap) {
    actions.push({
      id: 'R_SIM_SWAP_TELECOM',
      title: 'Contact Your Telecom Operator From Another Phone Immediately',
      tier: 'IMMEDIATE',
      steps: [
        'Use a family member or secondary phone to call your telecom operator (Airtel/Jio/Vi/BSNL) official helpline or visit the nearest official store with original ID proof.',
        'Tell them your SIM suddenly lost signal and ask them to verify and immediately deactivate any newly issued duplicate SIM or eSIM.',
        'Temporarily disable SMS-dependent net banking/UPI through your bank fraud desk until your legitimate SIM is restored.',
      ],
      whyItMatters:
        'In a SIM swap attack, the attacker controls your mobile number to receive banking OTPs and reset WhatsApp/email accounts.',
      officialRef: 'RBI / DoT Telecom Fraud Guidance',
      triggeredBy: ['Sudden loss of SIM network ("No Service") or suspected SIM swap'],
    });
  }

  // 5. Lost / Stolen phone immediate containment
  if (flags.isLostPhone) {
    actions.push({
      id: 'R_LOST_PHONE_SIM_AND_LOCK',
      title: 'Block Your SIM, Lock Device Remotely & Pause UPI Apps',
      tier: 'IMMEDIATE',
      steps: [
        'Call your telecom operator from another phone to block the stolen SIM immediately so no one can receive OTPs.',
        'Call your bank(s) official helpline to temporarily suspend UPI, mobile banking, and linked debit/credit cards.',
        'Use Google Find My Device (android.com/find) or Apple Find My (icloud.com/find) from a trusted computer/phone to lock and locate or erase the device.',
      ],
      whyItMatters:
        'Blocking the SIM and banking channels first prevents thieves from using SMS OTP recovery or unlocked UPI apps.',
      officialRef: 'DoT Sanchar Saathi / RBI Mobile Security Guidance',
      triggeredBy: ['Phone lost or stolen with SIM / banking apps'],
    });
  }

  // 6. 1930 Golden Hour / Financial Fraud Helpline
  if (flags.hasFinancialLoss) {
    const tier =
      flags.isGoldenHour || answers.timeElapsed === '2_to_24h' || answers.timeElapsed === 'unsure'
        ? 'IMMEDIATE'
        : 'URGENT';
    actions.push({
      id: 'R_1930_FINANCIAL_FREEZE',
      title: 'Call 1930 Immediately to Report Financial Cyber Fraud (CFCFRMS)',
      tier,
      steps: [
        'Dial 1930 (24x7 toll-free National Cyber Crime Helpline) immediately—from a clean phone if your primary device has a suspicious APK or remote app.',
        'Keep ready: 12-digit UTR / UPI Transaction Ref ID, bank name, exact amount, date/time, and the recipient UPI ID or account/phone number.',
        'Write down the Acknowledgement / Complaint Number given by the operator.',
      ],
      whyItMatters:
        'Prompt reporting through 1930 allows the financial cyber-fraud response system and participating institutions to act quickly. A hold or recovery is not guaranteed, so report even if the incident did not happen within the last two hours.',
      officialRef: 'I4C / Ministry of Home Affairs (1930 CFCFRMS)',
      triggeredBy: [
        'Money deducted / transferred',
        `Elapsed time: ${answers.timeElapsed.replace(/_/g, ' ')}`,
      ],
    });
  }

  // 7. Bank Fraud Desk Freeze (confirmed loss, banking creds shared, SIM swap, or uncertain money)
  if (
    flags.hasFinancialLoss ||
    flags.hasBankingCredLeak ||
    flags.isSimSwap ||
    flags.isUncertainMoney
  ) {
    const tier =
      flags.hasFinancialLoss || flags.hasBankingCredLeak || flags.isSimSwap
        ? 'IMMEDIATE'
        : 'URGENT';
    actions.push({
      id: 'R_BANK_FREEZE_AND_VERIFY',
      title: flags.hasFinancialLoss || flags.hasBankingCredLeak
        ? 'Freeze Compromised Cards, UPI & Net Banking via Official Bank Helpline'
        : 'Verify Bank Statements Safely & Keep Fraud Helpline Ready',
      tier,
      steps: [
        'Call your bank using ONLY the helpline printed on the back of your debit/credit card or inside your official banking app (from a clean phone if your device is compromised).',
        flags.hasFinancialLoss || flags.hasBankingCredLeak
          ? 'Request immediate blocking/hotlisting of exposed cards, net banking login, or UPI handle so no further debits can occur.'
          : 'Check your mini-statement and SMS alerts for any unfamiliar debits; if you spot an unauthorized transaction, dial 1930 immediately.',
        'If your bank confirms an unauthorized debit, ask for a complaint reference number right away.',
      ],
      whyItMatters:
        'Under RBI circular DBR.No.Leg.BC.78/09.07.005/2017-18, once you report a compromise to your bank, any subsequent unauthorized loss after reporting becomes the bank’s liability.',
      officialRef: 'RBI Customer Protection Circular (DBR.No.Leg.BC.78/09.07.005/2017-18)',
      triggeredBy: [
        flags.hasFinancialLoss
          ? 'Money already deducted'
          : flags.hasBankingCredLeak
          ? 'Banking OTP / PIN / password disclosed'
          : flags.isSimSwap
          ? 'Suspected SIM swap'
          : 'Bank balance not yet verified',
      ],
    });
  }

  // 8. Warn Contacts if Hacked Account is Messaging Them
  if (
    scenarioId === 'account_compromise' &&
    (answers.attackerMessagingContacts === 'yes' ||
      answers.attackerMessagingContacts === 'unsure')
  ) {
    actions.push({
      id: 'R_WARN_CONTACTS_SOCIAL',
      title: 'Warn Friends & Family via Phone Call / SMS Immediately',
      tier: 'IMMEDIATE',
      steps: [
        'Call or SMS close family, work groups, and frequent contacts right now telling them your account is compromised and to ignore any urgent money/UPI requests.',
        'Post a warning status on an alternate verified channel if you are locked out of WhatsApp/Instagram.',
      ],
      whyItMatters:
        'Account hijackers routinely message contacts pretending to have a medical emergency to collect fast UPI transfers before the victim regains control.',
      officialRef: 'I4C / Cyber Dost Social Impersonation Guidance',
      triggeredBy: ['Account takeover with suspected/confirmed messages sent to contacts'],
    });
  }

  // 9. Clean Link Click (Zero interaction, Zero loss, Zero APK)
  if (flags.isCleanLinkClick) {
    actions.push({
      id: 'R_CLEAN_LINK_HYGIENE',
      title: 'Close the Tab & Clear Browser Site Data (Low Compromise Risk)',
      tier: 'IMMEDIATE',
      steps: [
        'Close the browser tab immediately without tapping any buttons, pop-ups, or download prompts.',
        'Clear browser history/cookies/site data for that page and verify your phone/browser Downloads folder has no unknown .apk or executable file.',
        'Keep your browser and OS updated; simply tapping a standard webpage link without typing credentials or installing files rarely compromises an updated device.',
      ],
      whyItMatters:
        'Distinguishing a mere click from actual credential entry or malware installation prevents unnecessary panic while ensuring no lingering browser session or accidental download remains.',
      officialRef: 'CERT-In Phishing Citizen Guidance',
      triggeredBy: ['Clicked suspicious link, closed without sharing data or installing apps'],
    });
  }

  // 10. Scam Call/SMS Only (Zero loss, nothing clicked)
  if (flags.isScamContactOnly) {
    actions.push({
      id: 'R_SCAM_CONTACT_CHAKSHU',
      title: 'Block the Sender & Report on Sanchar Saathi Chakshu',
      tier: 'IMMEDIATE',
      steps: [
        'Do NOT call back or reply. Block the phone number / WhatsApp contact on your device.',
        'Capture screenshots of the scam SMS, WhatsApp message, or call log showing the sender number/header.',
        'Submit the suspected fraud communication on Sanchar Saathi -> Chakshu (sancharsaathi.gov.in) so DoT can disconnect the scammer number.',
      ],
      whyItMatters:
        'Chakshu is built specifically for reporting suspected fraud communications when no financial loss has happened yet, sparing 1930 lines for active financial emergencies.',
      officialRef: 'DoT Sanchar Saathi — Chakshu',
      triggeredBy: ['Received scam call/SMS/WhatsApp with zero loss and nothing clicked'],
    });
  }

  // 11. Account Takeover Recovery / Session Revocation
  if (scenarioId === 'account_compromise' || flags.hasAccountCredLeak) {
    actions.push({
      id: 'R_ACCOUNT_TAKEOVER_RECOVERY',
      title:
        answers.accountLockedOut === 'yes'
          ? 'Initiate Official Account Recovery & Freeze Connected Logins'
          : 'Revoke Unknown Devices/Sessions & Lock Down Your Account Now',
      tier: answers.accountLockedOut === 'yes' ? 'IMMEDIATE' : 'URGENT',
      steps:
        answers.accountLockedOut === 'yes'
          ? [
              'Use ONLY the official in-app/website recovery flow (e.g., WhatsApp SMS re-verification after cooldown, Google Account Recovery at accounts.google.com/signin/recovery, Instagram Hacked Help).',
              'Check your linked primary email for "password changed" or "recovery email changed" notices and revert via the official security link if present.',
              'If extortion/blackmail or private imagery is involved, preserve all chat/profile URLs before reporting.',
            ]
          : [
              answers.accountType === 'whatsapp' || answers.accountType === 'multiple'
                ? 'On WhatsApp: open Settings -> Linked Devices and immediately log out all unrecognized web/desktop sessions.'
                : 'Open Account Security -> Active Sessions / Your Devices and sign out every unrecognized device.',
              'Change the account password immediately (using a clean device if malware was present) and enable 2-Step Verification / authenticator-app MFA.',
              'Check forwarding rules/filters in Gmail or email settings so attackers do not quietly receive copies of future OTP emails.',
            ],
      whyItMatters:
        'Attack sessions (like hidden WhatsApp Linked Devices or Gmail mail-forwarding rules) persist even after a basic logout unless explicitly revoked.',
      officialRef: 'CERT-In Account Hardening Guidance',
      triggeredBy: [
        scenarioId === 'account_compromise'
          ? `Account compromise (${answers.accountType}, lockedOut=${answers.accountLockedOut})`
          : 'Email / social password disclosed',
      ],
    });
  }

  // 12. Credential Rotation (Always enforce clean-device rule if device was compromised!)
  if (
    flags.hasBankingCredLeak ||
    flags.hasAccountCredLeak ||
    flags.hasActiveMalwareOrRemote ||
    answers.deviceCompromise === 'uninstalled_already' ||
    flags.isSimSwap
  ) {
    const mustUseCleanDevice = flags.hasActiveMalwareOrRemote;
    const steps: string[] = [];
    if (mustUseCleanDevice) {
      steps.push(
        'ONLY AFTER isolating the affected device (or using a completely separate clean phone/laptop): change your net banking password, UPI PIN, and primary email password.'
      );
    } else {
      steps.push(
        'Immediately change the exposed password, UPI PIN, or ATM PIN using your official banking/UPI app or clean browser.'
      );
    }
    if (answers.passwordReused === 'yes' || answers.passwordReused === 'unsure') {
      steps.push(
        'Because that password was (or might be) reused elsewhere, update passwords on your primary Gmail/Apple ID, banking, and e-commerce accounts with unique passwords.'
      );
    }
    steps.push('Enable 2-Factor Authentication (prefer an authenticator app over SMS where available).');

    actions.push({
      id: 'R_ROTATE_CREDENTIALS',
      title: mustUseCleanDevice
        ? 'Reset Passwords & UPI PINs From a Separate Clean Device'
        : 'Change Exposed Passwords / PINs & Update Reused Accounts',
      tier: 'URGENT',
      steps,
      whyItMatters: mustUseCleanDevice
        ? 'Resetting credentials on an infected device lets active malware or remote access capture the brand-new passwords immediately.'
        : 'Attackers rapidly test leaked passwords across email, banking, and shopping apps (credential stuffing).',
      officialRef: 'CERT-In Credential Hygiene Guidance',
      triggeredBy: [
        mustUseCleanDevice
          ? 'Active APK or remote-access compromise requires clean-device password rotation'
          : 'Credentials / OTP / PIN disclosed or device previously exposed',
      ],
    });
  }

  // 13. UPI / NPCI Multi-Tier Dispute
  if (flags.hasFinancialLoss && flags.isUpiPayment) {
    actions.push({
      id: 'R_NPCI_UPI_DISPUTE',
      title: 'Raise In-App UPI Dispute & Follow NPCI Escalation Ladder',
      tier: 'URGENT',
      steps: [
        'Open the UPI app you used (GPay, PhonePe, Paytm, BHIM), select the exact fraudulent transaction, and tap "Raise Dispute" / "Report Fraud".',
        'Note the app dispute ticket ID alongside your 1930 acknowledgement.',
        'If unresolved by the app (Level 1) and PSP/your bank (Levels 2–3), escalate via NPCI UPI Dispute Redressal (npci.org.in) -> RBI Ombudsman.',
      ],
      whyItMatters:
        'NPCI coordinates inter-bank UPI settlement trails between your remitter bank and the scammer’s beneficiary bank.',
      officialRef: 'NPCI UPI Dispute Redressal Mechanism',
      triggeredBy: ['UPI unauthorized debit or QR/collect scam'],
    });
  }

  // 14. Cybercrime.gov.in Formal Filing
  if (
    flags.hasFinancialLoss ||
    flags.isDigitalArrest ||
    flags.isSimSwap ||
    scenarioId === 'account_compromise' ||
    answers.harassmentOrExtortion === 'yes' ||
    flags.hasActiveMalwareOrRemote ||
    answers.deviceCompromise === 'uninstalled_already'
  ) {
    let category = 'Other Cybercrime';
    if (flags.hasFinancialLoss) {
      category = 'Report Financial Fraud';
    } else if (answers.harassmentOrExtortion === 'yes') {
      category = 'Report Cyber Crimes Against Women and Children (or Other Cybercrime)';
    }

    actions.push({
      id: 'R_CYBERCRIME_PORTAL',
      title: `File Formal Complaint on cybercrime.gov.in (${category})`,
      tier: 'URGENT',
      steps: [
        `Go to https://cybercrime.gov.in and select "${category}".`,
        flags.hasFinancialLoss
          ? 'Complete the formal online filing within 24 hours and link the reference/acknowledgement from your 1930 call.'
          : 'Enter exact date, time, clear factual description (200+ characters), suspect handles/numbers, and attach evidence screenshots.',
        'Download and save the generated Acknowledgement Number for police and bank follow-up.',
      ],
      whyItMatters:
        'Online portal registration creates a formal law enforcement case record tied to local cyber police stations and is required by banks during fraud investigations.',
      officialRef: 'National Cyber Crime Reporting Portal (I4C)',
      triggeredBy: [
        flags.hasFinancialLoss
          ? 'Confirmed financial loss requires formal portal complaint'
          : 'Cybercrime / impersonation / malware / SIM takeover incident',
      ],
    });
  }

  // 15. RBI 3-Working-Day Written Bank Dispute + Liability Explanation
  if (flags.hasFinancialLoss) {
    const customerActionIndicator =
      answers.credentialsShared === 'banking_otp_pin' ||
      answers.paymentMethod === 'upi_qr_or_collect' ||
      answers.paymentMethod === 'bank_transfer_coerced';

    const liabilityGuidance = customerActionIndicator
      ? 'If you entered an OTP/UPI PIN or personally approved a transfer after being deceived, do not assume the third-party-breach zero-liability rule applies. RBI distinguishes customer negligence (including sharing payment credentials) from third-party breaches; the bank must assess the actual transaction and evidence. Ask for its written classification. Where customer negligence applies, the 2017 RBI circular says the customer bears pre-reporting loss, while losses occurring after reporting are borne by the bank.'
      : 'For a qualifying third-party breach where neither the bank nor the customer is at fault, RBI provides zero liability when the customer notifies the bank within 3 working days of receiving the bank\'s communication about the unauthorised transaction. This is not automatic for every case. Where zero or limited liability applies, the circular provides for a shadow reversal within 10 working days.';

    const bankAlertWindowTitle = flags.isWithinThreeDays
      ? 'Notify Your Bank Now — RBI 3-Working-Day Condition May Apply'
      : flags.isWithinFourToSevenDays
        ? 'Notify Your Bank Now — Ask About RBI Limited-Liability Rules'
        : flags.isOverSevenDays
          ? 'Notify Your Bank Now — Ask About the Applicable Liability Policy'
          : 'Notify Your Bank Now — Confirm the Bank-Alert Date';

    actions.push({
      id: 'R_RBI_BANK_DISPUTE',
      title: bankAlertWindowTitle,
      tier: 'FOLLOW_UP',
      steps: [
        'Submit a written dispute to your bank through its official app, grievance channel or branch. Preserve the complaint reference and the date/time the bank receives your report.',
        liabilityGuidance,
        'Under the Reserve Bank - Integrated Ombudsman Scheme, 2026, you may approach RBI if the bank rejects the complaint and you are dissatisfied, or if it gives no response within 30 days of receiving your complaint. Check the Scheme\'s eligibility conditions at https://cms.rbi.org.in.',
      ],
      whyItMatters:
        'The RBI three-working-day condition for certain third-party breaches is counted from the customer\'s receipt of the bank\'s communication about the unauthorised transaction—not simply from the incident date. Notify the bank promptly and retain both timestamps.',
      officialRef: 'RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18 & Reserve Bank - Integrated Ombudsman Scheme, 2026',
      triggeredBy: [
        'Financial transaction reported',
        flags.isWithinThreeDays
          ? 'Bank communication received within 3 working days'
          : flags.isWithinFourToSevenDays
            ? 'Bank communication received 4 to 7 working days ago'
            : flags.isOverSevenDays
              ? 'Bank communication received more than 7 working days ago'
              : 'Bank communication timing not received or unknown',
      ],
    });
  }

  // 16. CEIR Lost/Stolen Phone Network Block
  if (flags.isLostPhone) {
    actions.push({
      id: 'R_CEIR_IMEI_BLOCK',
      title: 'File Police e-FIR & Block Handset IMEI on Sanchar Saathi CEIR',
      tier: 'URGENT',
      steps: [
        'Register a lost-device report / e-FIR with your local or state police portal and save the complaint PDF/number.',
        'Find the 15-digit IMEI on the phone box, purchase invoice, or device documentation if available. If you cannot find it, ask your telecom operator or police for help rather than guessing.',
        'Visit https://www.ceir.gov.in (or Sanchar Saathi -> Block Stolen/Lost Mobile) to lock the IMEI across all Indian telecom networks.',
      ],
      whyItMatters:
        'Even if a thief swaps out your SIM card, CEIR blocks the physical device hardware from working on any Indian mobile network.',
      officialRef: 'DoT Sanchar Saathi — CEIR',
      triggeredBy: ['Phone lost or stolen'],
    });
  }

  // 17. Secondary Chakshu report for link/APK/Digital Arrest/phishing cred call
  if (
    !flags.isScamContactOnly &&
    (scenarioId === 'suspicious_link' ||
      scenarioId === 'malicious_apk' ||
      scenarioId === 'credentials_disclosed' ||
      flags.isDigitalArrest)
  ) {
    actions.push({
      id: 'R_CHAKSHU_REPORT',
      title: 'Report Scam Caller / Phishing SMS / WhatsApp Number on Chakshu',
      tier: flags.isCleanLinkClick ? 'URGENT' : 'FOLLOW_UP',
      steps: [
        'Visit https://sancharsaathi.gov.in and open the "Chakshu (Report Suspected Fraud Communications)" facility.',
        'Upload screenshots and details of the phone number, SMS sender header, or WhatsApp handle that delivered the scam link, APK, or threat.',
      ],
      whyItMatters:
        'Reporting the delivery channel enables DoT to disconnect fraudulent mobile lines and block phishing senders before they target other citizens.',
      officialRef: 'DoT Sanchar Saathi — Chakshu',
      triggeredBy: ['Incident originated via suspicious link, APK delivery, or scam call'],
    });
  }

  // 18. TAFCOP SIM Audit
  if (flags.isSimSwap || answers.credentialsShared === 'basic_info_only') {
    actions.push({
      id: 'R_TAFCOP_AUDIT',
      title: 'Audit All SIM Numbers Linked to Your Name via TAFCOP',
      tier: 'FOLLOW_UP',
      steps: [
        'Visit https://sancharsaathi.gov.in and open "Know Mobile Connections in Your Name (TAFCOP)".',
        'Check the list of mobile numbers linked to your identity; immediately flag any number you do not recognize or no longer use.',
      ],
      whyItMatters:
        'Fraudsters sometimes use leaked ID details to issue extra mobile numbers without your knowledge.',
      officialRef: 'DoT Sanchar Saathi — TAFCOP',
      triggeredBy: [
        flags.isSimSwap ? 'Suspected SIM swap' : 'Basic identity details shared on suspicious site',
      ],
    });
  }

  // 19. CERT-In & Factory Reset check for APK/Malware
  if (scenarioId === 'malicious_apk' || flags.hasActiveMalwareOrRemote) {
    actions.push({
      id: 'R_CERT_IN_AND_RESET_CHECK',
      title: 'Report Malicious APK/Campaign to CERT-In & Assess Factory Reset',
      tier: 'HARDENING',
      steps: [
        'If the APK resisted uninstallation, hid its icon, or requested Device Admin/Accessibility rights, back up only essential personal photos/contacts (never apps) and perform a full Factory Reset.',
        'Optionally email technical details of the phishing URL or APK source (never passwords/OTPs) to incident@cert-in.org.in (or call 1800-11-4949).',
        'Keep "Install unknown apps" disabled for WhatsApp, Chrome, and Telegram in Android settings.',
      ],
      whyItMatters:
        'CERT-In warns that heavily entrenched Android malware can hide background services; disabling sideloading prevents repeat infection.',
      officialRef: 'CERT-In (cert-in.org.in)',
      triggeredBy: ['Malicious APK or remote-access intrusion'],
    });
  }

  // 20. Always include targeted Post-Incident Hardening
  const hardeningSteps: string[] = [
    'Turn on instant SMS & email transaction alerts on all bank accounts and set realistic daily UPI/card limits in your official banking app.',
    'Enable 2-Step Verification (PIN) in WhatsApp (Settings -> Account -> Two-step verification) and MFA on your primary Google/Apple email.',
    'Stay alert for secondary "recovery scams" over the next few weeks—never pay anyone promising to unlock or refund your lost funds.',
  ];
  if (answers.deviceType === 'android') {
    hardeningSteps.push(
      'Verify Google Play Protect is enabled in Play Store -> Profile -> Play Protect.'
    );
  }
  actions.push({
    id: 'R_POST_INCIDENT_HARDENING',
    title: 'Post-Incident Account & Device Hardening',
    tier: 'HARDENING',
    steps: hardeningSteps,
    whyItMatters:
      'Closing notification gaps and enabling two-step verification protects against follow-on attacks once the immediate incident stabilizes.',
    officialRef: 'CERT-In / RBI Digital Safety Best Practices',
    triggeredBy: ['Standard post-incident recovery baseline'],
  });

  return actions;
}

export function buildEvidenceChecklist(
  ctx: IncidentContext,
  flags: DerivedContextFlags
): EvidenceItem[] {
  const items: EvidenceItem[] = [];

  if (flags.hasFinancialLoss || flags.isUncertainMoney) {
    items.push({
      id: 'ev_utr',
      label: '12-digit UTR / UPI Transaction Reference IDs',
      detail: 'Copy exact transaction IDs, deducted amounts, and date/time from your bank SMS or UPI app receipt (never share your UPI PIN).',
      requiredFor: '1930 Helpline & cybercrime.gov.in',
    });
    items.push({
      id: 'ev_beneficiary',
      label: 'Recipient UPI ID, Account Number, or Merchant Name',
      detail: 'Screenshot the payment receipt showing where the money went.',
      requiredFor: 'CFCFRMS Fund Freeze & Bank Dispute',
    });
    items.push({
      id: 'ev_bank_stmt',
      label: 'Bank SMS Alerts & Mini-Statement PDF/Screenshots',
      detail: 'Preserve bank alert timestamps—these prove you reported within RBI’s 3-working-day window.',
      requiredFor: 'Written Bank Dispute & RBI Ombudsman',
    });
  }

  if (
    ctx.scenarioId === 'suspicious_link' ||
    ctx.scenarioId === 'malicious_apk' ||
    flags.isScamContactOnly ||
    flags.isDigitalArrest ||
    ctx.scenarioId === 'account_compromise'
  ) {
    items.push({
      id: 'ev_sender',
      label: 'Scammer Phone Number, SMS Header, or Social Handle',
      detail: 'Screenshot the full chat thread, caller number, Skype/WhatsApp ID, or email sender address before blocking.',
      requiredFor: 'Sanchar Saathi Chakshu & cybercrime.gov.in',
    });
  }

  if (ctx.scenarioId === 'suspicious_link' || ctx.scenarioId === 'malicious_apk') {
    items.push({
      id: 'ev_url_apk',
      label: 'Phishing URL Text or Suspicious APK Filename (Screenshot Only)',
      detail: 'Save a screenshot of the message containing the link or the APK filename/hash if visible—do NOT tap or re-open the link/file.',
      requiredFor: 'CERT-In & Police Complaint',
    });
  }

  if (flags.isLostPhone) {
    items.push({
      id: 'ev_imei',
      label: '15-Digit IMEI Number(s) & Purchase Invoice',
      detail: 'Needed along with your police lost-report/e-FIR number to lock the handset across Indian telecoms.',
      requiredFor: 'Sanchar Saathi CEIR',
    });
  }

  if (flags.isSimSwap) {
    items.push({
      id: 'ev_sim_timeline',
      label: 'Exact Time Mobile Signal Dropped + Any eSIM/SIM Alerts',
      detail: 'Note the timestamp signal stopped and save any unexpected SIM upgrade/eSIM SMS or emails.',
      requiredFor: 'Telecom Store Escalation & cybercrime.gov.in',
    });
  }

  items.push({
    id: 'ev_ack',
    label: 'Complaint Ticket & Acknowledgement Numbers',
    detail: 'Record your 1930 reference, cybercrime.gov.in Acknowledgement Number, and bank complaint ticket ID.',
    requiredFor: 'Case Tracking & Bank/Ombudsman Escalation',
  });

  return items;
}
