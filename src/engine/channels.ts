import type { IncidentContext, OfficialChannel } from './types';

interface ChannelTemplate {
  id: string;
  name: string;
  authority: string;
  actionSummary: string;
  phone?: string;
  url?: string;
  email?: string;
  categoryHint: string;
}

const CHANNEL_CATALOG: Record<string, ChannelTemplate> = {
  helpline_1930: {
    id: 'helpline_1930',
    name: 'National Cyber Fraud Helpline (1930)',
    authority: 'I4C — Ministry of Home Affairs (Govt. of India)',
    actionSummary:
      '24x7 toll-free helpline that logs financial cyber fraud directly into CFCFRMS to alert banks and freeze/put a lien on stolen funds.',
    phone: '1930',
    categoryHint: 'Financial Fraud (Golden Hour Emergency)',
  },
  bank_fraud_desk: {
    id: 'bank_fraud_desk',
    name: 'Your Bank Fraud Helpline & UPI App Dispute',
    authority: 'Your Issuing Bank / TPAP (GPay, PhonePe, Paytm, BHIM)',
    actionSummary:
      'Call the official helpline printed on the back of your debit/credit card or inside your official banking app to freeze cards, UPI, or net banking, and raise a written dispute.',
    categoryHint: 'Card / UPI / Net Banking Freeze + RBI 3-Day Notice',
  },
  cybercrime_portal: {
    id: 'cybercrime_portal',
    name: 'National Cyber Crime Reporting Portal',
    authority: 'Ministry of Home Affairs (I4C)',
    actionSummary:
      'File a formal cybercrime complaint online (Financial Fraud, Cyber Crimes Against Women/Children, or Other Cybercrime) and save your Acknowledgement Number.',
    url: 'https://cybercrime.gov.in',
    categoryHint: 'Formal Law Enforcement Complaint',
  },
  sanchar_chakshu: {
    id: 'sanchar_chakshu',
    name: 'Sanchar Saathi — Chakshu',
    authority: 'Department of Telecommunications (DoT, Govt. of India)',
    actionSummary:
      'Report suspected fraud calls, phishing SMS, or WhatsApp scam messages—even when no money was lost—so telecoms can block scammer numbers.',
    url: 'https://sancharsaathi.gov.in',
    categoryHint: 'Suspected Scam Calls / SMS / WhatsApp',
  },
  sanchar_ceir: {
    id: 'sanchar_ceir',
    name: 'Sanchar Saathi — CEIR (Lost / Stolen Phone Block)',
    authority: 'Department of Telecommunications (DoT, Govt. of India)',
    actionSummary:
      'Block a lost or stolen smartphone across all Indian mobile networks using its IMEI number and police report/e-FIR reference.',
    url: 'https://www.ceir.gov.in',
    categoryHint: 'IMEI Network Blocking',
  },
  sanchar_tafcop: {
    id: 'sanchar_tafcop',
    name: 'Sanchar Saathi — TAFCOP (SIM Audit)',
    authority: 'Department of Telecommunications (DoT, Govt. of India)',
    actionSummary:
      'Check all mobile numbers issued in your name/identity and report unrecognized or unauthorized SIM cards immediately.',
    url: 'https://sancharsaathi.gov.in',
    categoryHint: 'SIM Swap / Unauthorized Mobile Connections',
  },
  telecom_store: {
    id: 'telecom_store',
    name: 'Official Telecom Operator Helpline / Store',
    authority: 'Airtel / Jio / Vi / BSNL Official Store',
    actionSummary:
      'Contact customer care from an alternate phone or visit an official store with ID proof to block a swapped or stolen SIM immediately.',
    categoryHint: 'SIM Deactivation & Recovery',
  },
  cert_in: {
    id: 'cert_in',
    name: 'CERT-In Incident Reporting Desk',
    authority: 'Indian Computer Emergency Response Team (MeitY)',
    actionSummary:
      'Report phishing domains, malicious Android APKs, malware campaigns, or technical security incidents.',
    phone: '1800-11-4949',
    email: 'incident@cert-in.org.in',
    url: 'https://www.cert-in.org.in',
    categoryHint: 'Phishing / Malware / Technical Incident Reporting',
  },
  npci_upi: {
    id: 'npci_upi',
    name: 'NPCI UPI Dispute Redressal',
    authority: 'National Payments Corporation of India',
    actionSummary:
      'Escalate unresolved UPI transaction disputes if your UPI app and bank do not resolve the complaint within prescribed timelines.',
    url: 'https://www.npci.org.in',
    categoryHint: 'UPI Multi-Tier Dispute Escalation',
  },
  rbi_ombudsman: {
    id: 'rbi_ombudsman',
    name: 'RBI Integrated Ombudsman (CMS Portal)',
    authority: 'Reserve Bank of India',
    actionSummary:
      'File a free escalation if your bank rejects your unauthorized transaction claim unfairly or fails to respond within 30 days.',
    url: 'https://cms.rbi.org.in',
    categoryHint: 'Banking Grievance Escalation (After 30 Days / Rejection)',
  },
};

/**
 * Ranks and filters official reporting channels based strictly on incident context.
 * Avoids dumping irrelevant channels like 1930 onto zero-loss phishing/spam checks.
 */
export function selectOfficialChannels(ctx: IncidentContext): OfficialChannel[] {
  const { scenarioId, answers } = ctx;
  const picks: Array<{ key: keyof typeof CHANNEL_CATALOG; reason: string; score: number }> = [];

  const add = (key: keyof typeof CHANNEL_CATALOG, score: number, reason: string) => {
    const existing = picks.find((p) => p.key === key);
    if (existing) {
      if (score > existing.score) {
        existing.score = score;
        existing.reason = reason;
      }
      return;
    }
    picks.push({ key, score, reason });
  };

  const hasFinancialLoss = answers.moneyDeducted === 'yes';
  const uncertainMoney = answers.moneyDeducted === 'unsure';
  const isLostPhone =
    scenarioId === 'device_lost_or_scam_contact' &&
    answers.lostOrScamMode === 'phone_lost_or_stolen';
  const isScamContactOnly =
    scenarioId === 'device_lost_or_scam_contact' &&
    answers.lostOrScamMode === 'scam_call_or_sms_only';
  const isCleanLinkClick =
    scenarioId === 'suspicious_link' &&
    answers.moneyDeducted === 'no' &&
    answers.credentialsShared === 'none' &&
    answers.deviceCompromise === 'none';

  // Financial loss or acute financial risk paths
  if (hasFinancialLoss) {
    add(
      'helpline_1930',
      100,
      'Money was deducted—call 1930 immediately to trigger CFCFRMS account-freeze alerts.'
    );
    add(
      'bank_fraud_desk',
      95,
      'Notify your bank immediately in writing; any RBI reporting window depends on when the bank first communicated the unauthorised transaction and on the facts of the case.'
    );
    add(
      'cybercrime_portal',
      90,
      'Log the formal Financial Fraud report on cybercrime.gov.in and obtain your Acknowledgement Number.'
    );
    if (
      answers.paymentMethod === 'upi_qr_or_collect' ||
      answers.paymentMethod === 'upi_unauthorized' ||
      scenarioId === 'financial_fraud'
    ) {
      add(
        'npci_upi',
        65,
        'Escalate via UPI app -> PSP Bank -> Account Bank -> NPCI if your UPI dispute stalls.'
      );
    }
    add(
      'rbi_ombudsman',
      55,
      'Escalate here if your bank denies liability unfairly or does not resolve within 30 days.'
    );
  } else if (
    uncertainMoney ||
    answers.credentialsShared === 'banking_otp_pin' ||
    answers.deviceCompromise === 'apk_installed_active' ||
    answers.deviceCompromise === 'remote_app_active' ||
    scenarioId === 'sim_swap'
  ) {
    add(
      'bank_fraud_desk',
      92,
      'Proactively block cards, net banking, or UPI before any unauthorized debit occurs (and verify your balance).'
    );
    add(
      'helpline_1930',
      80,
      'Keep ready and call immediately if you discover any unauthorized debit when checking your bank statement.'
    );
  }

  // SIM Swap & Lost Phone
  if (scenarioId === 'sim_swap' || answers.simSignalLost === 'yes') {
    add(
      'telecom_store',
      98,
      'Urgent: Verify whether a duplicate SIM/eSIM was issued and block the attacker SIM immediately.'
    );
    add(
      'sanchar_tafcop',
      82,
      'Check if unrecognized mobile numbers have been registered using your identity.'
    );
    add(
      'cybercrime_portal',
      75,
      'Report unauthorized SIM takeover and identity misuse under Other Cybercrime / Financial Fraud.'
    );
  }

  if (isLostPhone) {
    add(
      'telecom_store',
      98,
      'Block the active SIM immediately so thieves cannot receive banking OTPs.'
    );
    add(
      'bank_fraud_desk',
      94,
      'Temporarily disable UPI / mobile banking linked to the stolen device.'
    );
    add(
      'sanchar_ceir',
      88,
      'Submit your device IMEI and police report/e-FIR to block the handset across all Indian networks.'
    );
    add(
      'cybercrime_portal',
      70,
      'Report if any unauthorized digital activity or extortion occurs from your stolen phone.'
    );
  }

  // Non-financial cybercrime, Digital Arrest, Account Takeover, Malware/Phishing
  if (
    scenarioId === 'remote_access_extortion' ||
    scenarioId === 'account_compromise' ||
    answers.harassmentOrExtortion === 'yes'
  ) {
    add(
      'cybercrime_portal',
      88,
      answers.harassmentOrExtortion === 'yes'
        ? 'Use Women/Children Related Crime or Other Cybercrime on cybercrime.gov.in for blackmail, impersonation, or harassment.'
        : 'Report impersonation, Digital Arrest coercion, or account takeover on cybercrime.gov.in.'
    );
  }

  if (
    scenarioId === 'suspicious_link' ||
    scenarioId === 'malicious_apk' ||
    scenarioId === 'credentials_disclosed' ||
    isScamContactOnly ||
    answers.digitalArrestCall === 'yes_active_or_recent'
  ) {
    add(
      'sanchar_chakshu',
      isCleanLinkClick || isScamContactOnly ? 98 : 72,
      'Report the caller number, SMS header, or WhatsApp account that sent the scam message/link.'
    );
  }

  if (
    scenarioId === 'malicious_apk' ||
    scenarioId === 'suspicious_link' ||
    answers.deviceCompromise === 'apk_installed_active'
  ) {
    add(
      'cert_in',
      isCleanLinkClick ? 78 : 68,
      'Share the phishing URL or suspicious APK metadata (never passwords/OTPs) to help CERT-In track active campaigns.'
    );
  }

  if (picks.length === 0) {
    add(
      'sanchar_chakshu',
      90,
      'Report suspected scam communication channels on Sanchar Saathi Chakshu.'
    );
    add(
      'cybercrime_portal',
      70,
      'File a formal report if compromise or fraud is later discovered.'
    );
  }

  return picks
    .sort((a, b) => b.score - a.score)
    .map((pick, index) => {
      const tpl = CHANNEL_CATALOG[pick.key];
      return {
        ...tpl,
        relevanceReason: pick.reason,
        rank: index + 1,
      };
    });
}
