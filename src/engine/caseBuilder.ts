import { inspectSensitiveData } from './privacy';
import type {
  CaseArtifacts,
  CaseFactInput,
  NarrativeValidation,
  OrchestratedWorkspace,
  TimelineEntry,
} from './types';

export const DEFAULT_CASE_FACT_INPUT: CaseFactInput = {
  incidentDateTime: '',
  bankAlertDateTime: '',
  bankOrAppName: '',
  amountInr: '',
  utrOrRefId: '',
  suspectContactOrHandle: '',
  helpline1930Ack: '',
  contactDescription: '',
  userActionsTaken: '',
};

const PORTAL_FORBIDDEN_SYMBOLS_REGEX = /[@#$^`~|]/g;

function cleanInput(val: string): string {
  const trimmed = val.trim();
  if (!trimmed) return '';
  const privacy = inspectSensitiveData(trimmed);
  return privacy.hasSensitiveData ? privacy.redactedText : trimmed;
}

export function validateCybercrimeNarrative(rawText: string): NarrativeValidation {
  const privacy = inspectSensitiveData(rawText);
  const privacySafe = privacy.hasSensitiveData ? privacy.redactedText : rawText;

  const forbiddenMatches = privacySafe.match(PORTAL_FORBIDDEN_SYMBOLS_REGEX) ?? [];
  const forbiddenCharsFound = Array.from(new Set(forbiddenMatches));

  const sanitizedText = privacySafe
    .replace(/@/g, ' at ')
    .replace(/#/g, ' No ')
    .replace(/\$/g, ' USD ')
    .replace(/[\^`~|]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return {
    charCount: sanitizedText.length,
    meetsMinLength200: sanitizedText.length >= 200,
    forbiddenCharsFound,
    sanitizedText,
    privacyFindings: privacy.findings,
  };
}

export function buildCaseArtifacts(
  workspace: OrchestratedWorkspace,
  facts: CaseFactInput
): CaseArtifacts {
  const { effectiveContext, assessment, surfaces, actions } = workspace;
  const { answers } = effectiveContext;

  const safeIncidentTime = cleanInput(facts.incidentDateTime);
  const safeBankAlertTime = cleanInput(facts.bankAlertDateTime);
  const safeBankName = cleanInput(facts.bankOrAppName);
  const safeAmount = cleanInput(facts.amountInr);
  const safeUtr = cleanInput(facts.utrOrRefId);
  const safeSuspect = cleanInput(facts.suspectContactOrHandle);
  const safeAck1930 = cleanInput(facts.helpline1930Ack);
  const safeContactDesc = cleanInput(facts.contactDescription);
  const safeActionsDesc = cleanInput(facts.userActionsTaken);

  const moneySurface = surfaces.find((s) => s.id === 'money_rails')!;
  const hasFinancialCompromise = moneySurface.state === 'CONFIRMED_COMPROMISE';

  // 1. Chronological Timeline
  const timeline: TimelineEntry[] = [];
  let order = 1;

  const hasConfirmedContact = Boolean(safeContactDesc || safeIncidentTime);
  timeline.push({
    id: 'tl_contact',
    order: order++,
    timeLabel: safeIncidentTime || `Reported elapsed window: ${answers.timeElapsed.replace(/_/g, ' ')}`,
    title: 'Initial Incident / Suspicious Trigger',
    detail:
      safeContactDesc ||
      `Primary scenario reported: ${assessment.scenarioTitle}.`,
    certainty: hasConfirmedContact ? 'CONFIRMED' : 'SUSPECTED',
    category: hasConfirmedContact ? 'reported_event' : 'suspected_event',
    timestampSource: safeIncidentTime ? 'user_provided' : 'system_generated',
  });

  if (
    answers.credentialsShared !== 'none' ||
    answers.deviceCompromise !== 'none' ||
    answers.digitalArrestCall === 'yes_active_or_recent' ||
    Boolean(safeActionsDesc)
  ) {
    const parts: string[] = [];
    if (answers.deviceCompromise !== 'none') {
      parts.push(`Device/app state: ${answers.deviceCompromise.replace(/_/g, ' ')}`);
    }
    if (answers.credentialsShared !== 'none') {
      parts.push(`Disclosed info: ${answers.credentialsShared.replace(/_/g, ' ')}`);
    }
    if (answers.digitalArrestCall === 'yes_active_or_recent') {
      parts.push('Video/call coercion ("Digital Arrest" style threat) reported');
    }
    timeline.push({
      id: 'tl_exposure',
      order: order++,
      timeLabel: safeIncidentTime || 'During / shortly after initial contact',
      title: 'Interaction & Reported User Activity',
      detail: safeActionsDesc || parts.join('; '),
      certainty: 'CONFIRMED',
      category: safeActionsDesc ? 'user_action' : 'confirmed_event',
      timestampSource: safeIncidentTime ? 'user_provided' : 'system_generated',
    });
  }

  const totalSuspicions = surfaces.reduce((acc, s) => acc + s.suspicions.length, 0);
  if (totalSuspicions > 0 && !hasFinancialCompromise) {
    timeline.push({
      id: 'tl_suspected_vectors',
      order: order++,
      timeLabel: 'Unverified risk window (needs confirmation)',
      title: 'Suspected / Unconfirmed Risk Signals',
      detail: surfaces
        .flatMap((s) => s.suspicions)
        .slice(0, 2)
        .join(' '),
      certainty: 'SUSPECTED',
      category: 'suspected_event',
      timestampSource: 'system_generated',
    });
  }

  if (hasFinancialCompromise || answers.moneyDeducted === 'unsure') {
    timeline.push({
      id: 'tl_bank_alert',
      order: order++,
      timeLabel:
        safeBankAlertTime ||
        (answers.bankAlertElapsed === 'not_received'
          ? 'Bank alert status: Not received'
          : `Reported bank alert timing: ${answers.bankAlertElapsed.replace(/_/g, ' ')}`),
      title: hasFinancialCompromise
        ? 'Bank Communication / Unauthorised Debit Alert'
        : 'Payment Rail Statement Check Pending',
      detail: hasFinancialCompromise
        ? [
            safeBankName ? `Institution/App: ${safeBankName}` : 'Bank/UPI app not yet specified',
            safeAmount ? `Amount reported: INR ${safeAmount}` : 'Exact amount not yet entered',
            safeUtr ? `UTR/Ref: ${safeUtr}` : '12-digit UTR not yet entered',
          ].join(' | ')
        : 'You have not yet confirmed whether a debit appeared on your bank statement or SMS alerts.',
      certainty: hasFinancialCompromise ? 'CONFIRMED' : 'MISSING',
      category: hasFinancialCompromise ? 'confirmed_event' : 'unresolved_risk',
      timestampSource: safeBankAlertTime
        ? 'user_provided'
        : hasFinancialCompromise
          ? 'missing'
          : 'system_generated',
    });
  }

  const completedList = actions.filter((a) => a.status === 'COMPLETED');
  if (completedList.length > 0 || safeAck1930) {
    timeline.push({
      id: 'tl_response',
      order: order++,
      timeLabel: 'This browser session (recorded actions)',
      title: 'Containment & Reporting Steps Completed',
      detail: [
        ...completedList.map((a) => a.title),
        safeAck1930 ? `1930 Reference noted: ${safeAck1930}` : '',
      ]
        .filter(Boolean)
        .join('; '),
      certainty: 'CONFIRMED',
      category: 'containment_step',
      timestampSource: 'system_generated',
    });
  } else {
    timeline.push({
      id: 'tl_response_pending',
      order: order++,
      timeLabel: 'Pending',
      title: 'Containment / Official Reporting Not Yet Completed',
      detail: 'Complete immediate actions in the Action & Verify tab before finalizing submission.',
      certainty: 'MISSING',
      category: 'unresolved_risk',
      timestampSource: 'missing',
    });
  }

  const openSurfaces = surfaces.filter(
    (s) => s.state === 'CONFIRMED_COMPROMISE' || s.state === 'UNVERIFIED_RISK'
  );
  if (openSurfaces.length > 0) {
    timeline.push({
      id: 'tl_remaining_risk',
      order: order++,
      timeLabel: 'Current assessment state (unresolved)',
      title: `${openSurfaces.length} Unresolved Exposure Area${openSurfaces.length > 1 ? 's' : ''} Remaining`,
      detail: openSurfaces
        .map((s) => `${s.title}: ${s.state === 'CONFIRMED_COMPROMISE' ? 'Confirmed compromise' : 'Unverified risk'}`)
        .join(' • '),
      certainty: 'SUSPECTED',
      category: 'unresolved_risk',
      timestampSource: 'system_generated',
    });
  }

  // 2. Confirmed Facts, Suspected Events, Missing Information, Remaining Risks
  const confirmedFacts: string[] = [];
  const suspectedEvents: string[] = [];
  const missingInformation: string[] = [];
  const remainingRisks: string[] = [];

  for (const s of surfaces) {
    for (const f of s.confirmedFacts) {
      confirmedFacts.push(`${s.title}: ${f}`);
    }
    for (const susp of s.suspicions) {
      suspectedEvents.push(`${s.title}: ${susp}`);
    }
    for (const unk of s.unknowns) {
      missingInformation.push(`${s.title}: ${unk}`);
    }
    if (s.state === 'CONFIRMED_COMPROMISE' || s.state === 'UNVERIFIED_RISK') {
      remainingRisks.push(`${s.title} (${s.state.replace(/_/g, ' ')}): ${s.nextStepHint}`);
    }
  }

  if (!safeIncidentTime) {
    missingInformation.push('Exact incident date and time (needed for formal reporting).');
  }
  if (hasFinancialCompromise && !safeBankAlertTime) {
    missingInformation.push(
      'Exact date/time bank first communicated the debit (distinct from incident time for RBI assessment).'
    );
  }
  if (hasFinancialCompromise && !safeUtr) {
    missingInformation.push(
      '12-digit UTR / Transaction Reference Number (note: use the bank UTR, not only the UPI app Order ID).'
    );
  }
  if (hasFinancialCompromise && !safeAmount) {
    missingInformation.push('Exact disputed transaction amount in INR.');
  }
  if (hasFinancialCompromise && !safeAck1930) {
    missingInformation.push('1930 Helpline Acknowledgement / Ticket Number (if called).');
  }
  if (!safeSuspect) {
    missingInformation.push('Suspect phone number, SMS header, UPI ID, URL, or handle (if available).');
  }

  // 3. Artifact A: Cybercrime Complaint Narrative Draft (Factual only, no invented info)
  const narrativeSegments: string[] = [];
  narrativeSegments.push(
    `USER-REVIEWED DRAFT (NOT SUBMITTED): Factual summary prepared for cybercrime.gov.in review.`
  );
  narrativeSegments.push(
    `On ${safeIncidentTime || '[INSERT EXACT DATE AND TIME OF INCIDENT]'}, I experienced a suspected cyber incident involving ${assessment.scenarioTitle}.`
  );
  if (safeContactDesc) {
    narrativeSegments.push(`How contact occurred: ${safeContactDesc}.`);
  } else {
    narrativeSegments.push(
      `How contact occurred: [DESCRIBE HOW THE CALL, SMS, WHATSAPP MESSAGE, OR LINK REACHED YOU].`
    );
  }
  if (safeSuspect) {
    narrativeSegments.push(`Observed suspect identifier or source: ${safeSuspect}.`);
  }
  if (safeActionsDesc) {
    narrativeSegments.push(`Observed actions and events: ${safeActionsDesc}.`);
  }
  if (hasFinancialCompromise) {
    const txParts: string[] = [];
    if (safeBankName) txParts.push(`Bank or payment app: ${safeBankName}`);
    if (safeAmount) txParts.push(`Amount: INR ${safeAmount}`);
    if (safeUtr) txParts.push(`UTR or transaction reference: ${safeUtr}`);
    narrativeSegments.push(
      txParts.length > 0
        ? `Financial transaction details reported: ${txParts.join(', ')}.`
        : `Financial transaction details reported: [INSERT BANK NAME, AMOUNT IN INR, AND 12-DIGIT UTR].`
    );
    if (safeBankAlertTime) {
      narrativeSegments.push(
        `Date and time bank notified me of the transaction: ${safeBankAlertTime}.`
      );
    }
    if (safeAck1930) {
      narrativeSegments.push(`National helpline 1930 reference number: ${safeAck1930}.`);
    }
  } else {
    narrativeSegments.push(
      `At the time of preparing this draft, no unauthorised debit has been confirmed by me.`
    );
  }
  if (completedList.length > 0) {
    narrativeSegments.push(
      `Immediate steps already taken: ${completedList.map((a) => a.title).join(', ')}.`
    );
  }
  narrativeSegments.push(
    `I request registration and examination of this complaint under the appropriate category and am attaching supporting screenshots without sensitive PINs or passwords.`
  );

  const cybercrimeDraftRaw = narrativeSegments.join(' ');
  const cybercrimeValidation = validateCybercrimeNarrative(cybercrimeDraftRaw);

  // 4. Artifact B: Bank Dispute Draft (Conditional RBI framing, zero false liability guarantees)
  const customerInvolvedCredentials =
    answers.credentialsShared === 'banking_otp_pin' ||
    answers.paymentMethod === 'upi_qr_or_collect' ||
    answers.paymentMethod === 'bank_transfer_coerced';

  const bankLines: string[] = [
    'USER-REVIEWED DRAFT — NOT A SUBMITTED DISPUTE (Verify bank grievance email / branch form before sending)',
    '',
    `To: Customer Care / Fraud Grievance Redressal Desk, ${safeBankName || '[INSERT BANK NAME & BRANCH]'}`,
    'Subject: Urgent Report of Unauthorised / Disputed Electronic Banking Transaction',
    '',
    'Dear Sir/Madam,',
    '',
    `I am writing to formally report a disputed electronic transaction from my account/card maintained with ${safeBankName || '[INSERT BANK NAME]'}.`,
    '',
    '1. Incident and Bank Communication Timestamps:',
    `- Date/time when the underlying scam/incident occurred: ${safeIncidentTime || '[INSERT INCIDENT DATE & TIME]'}`,
    `- Date/time I first received the bank SMS/email communication for the transaction: ${safeBankAlertTime || `[INSERT BANK ALERT DATE & TIME — Reported status: ${answers.bankAlertElapsed.replace(/_/g, ' ')}]`}`,
    '',
    '2. Transaction Details (User-Supplied Only):',
    `- Disputed Amount: ${safeAmount ? `INR ${safeAmount}` : '[INSERT EXACT AMOUNT IN INR]'}`,
    `- 12-Digit UTR / Transaction Reference ID: ${safeUtr || '[INSERT 12-DIGIT UTR / REF ID]'}`,
    `- Payment Mode: ${answers.paymentMethod !== 'na' ? answers.paymentMethod.replace(/_/g, ' ') : '[INSERT UPI / CARD / NET BANKING]'}`,
    `- 1930 / Cybercrime Portal Reference (if available): ${safeAck1930 || '[INSERT 1930 / CYBERCRIME.GOV.IN ACK NO IF FILED]'}`,
    '',
    '3. Factual Context & Request for Review:',
    safeActionsDesc
      ? `- Context: ${safeActionsDesc}`
      : `- Context: ${assessment.scenarioTitle}.`,
    customerInvolvedCredentials
      ? '- Note on context: Payment credentials, OTP, or transfer confirmation may have been involved under deception during the incident. I am reporting this immediately so that no further post-reporting debits occur and request that you record this report timestamp, investigate the transaction trail, and provide a written assessment of applicability under RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18.'
      : '- Request under RBI Customer Protection Guidelines (DBR.No.Leg.BC.78/09.07.005/2017-18): Please classify this transaction based on your technical investigation, record the exact date/time this report is received relative to your alert communication, prevent any further debits, and provide a written complaint reference number.',
    '',
    'Please acknowledge receipt of this written notice with the complaint reference number and timeline for resolution (including escalation rights under the Reserve Bank - Integrated Ombudsman Scheme, 2026 if unresolved within 30 days or if dissatisfied with the decision).',
    '',
    'Sincerely,',
    '[YOUR FULL NAME]',
    '[REGISTERED MOBILE NUMBER — DO NOT WRITE PIN, OTP, PASSWORD, OR CVV]',
  ];

  const rawBankDraft = bankLines.join('\n');
  const bankDisputePrivacy = inspectSensitiveData(rawBankDraft);
  const bankDisputeDraft = bankDisputePrivacy.hasSensitiveData
    ? bankDisputePrivacy.redactedText
    : rawBankDraft;

  return {
    timeline,
    confirmedFacts,
    suspectedEvents,
    missingInformation,
    remainingRisks,
    cybercrimeDraftRaw,
    cybercrimeValidation,
    bankDisputeDraft,
    bankDisputePrivacy,
  };
}
