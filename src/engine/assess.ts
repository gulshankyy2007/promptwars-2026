import { selectOfficialChannels } from './channels';
import {
  buildDoNotDoList,
  buildEvidenceChecklist,
  deriveContextFlags,
  evaluateActionRules,
  type DerivedContextFlags,
} from './rules';
import { getScenarioById } from './scenarios';
import type {
  AssessmentResult,
  IncidentConfirmationStatus,
  IncidentContext,
  PriorityTier,
  SeverityLevel,
} from './types';

const TIER_ORDER: Record<PriorityTier, number> = {
  IMMEDIATE: 0,
  URGENT: 1,
  FOLLOW_UP: 2,
  HARDENING: 3,
};

function classifyStatus(
  ctx: IncidentContext,
  flags: DerivedContextFlags
): {
  status: IncidentConfirmationStatus;
  label: string;
  explanation: string;
} {
  if (flags.hasFinancialLoss) {
    return {
      status: 'CONFIRMED_FINANCIAL_INCIDENT',
      label: 'Confirmed Financial Incident',
      explanation:
        'Money has already been debited or transferred. Immediate financial containment (1930 + bank freeze) takes top priority.',
    };
  }

  if (
    ctx.scenarioId === 'account_compromise' &&
    (ctx.answers.accountLockedOut === 'yes' || ctx.answers.attackerMessagingContacts === 'yes')
  ) {
    return {
      status: 'CONFIRMED_COMPROMISE',
      label: 'Reported Account Takeover',
      explanation:
        'You report loss of account access or messages sent by an unauthorized party. Use the official recovery process and warn affected contacts through another channel.',
    };
  }

  if (flags.hasActiveMalwareOrRemote || flags.isLostPhone || flags.isSimSwap) {
    return {
      status: 'SUSPECTED_HIGH_RISK_EXPOSURE',
      label: 'Suspected Device / SIM Compromise',
      explanation:
        'A suspicious app, remote-access session, lost phone, or unexpected loss of mobile service can expose accounts, but the information provided does not independently prove takeover. Contain the risk and verify with the relevant provider.',
    };
  }

  if (flags.isCleanLinkClick || flags.isScamContactOnly) {
    return {
      status: 'ATTEMPTED_SCAM_NO_COMPROMISE',
      label: 'Attempted Scam — No Compromise Confirmed',
      explanation:
        'You stopped before sharing sensitive secrets, installing apps, or losing money. Focus on clean browser hygiene and reporting the scam sender.',
    };
  }

  return {
    status: 'SUSPECTED_HIGH_RISK_EXPOSURE',
    label: 'Suspected Exposure — Urgent Verification Required',
    explanation:
      'Credentials, personal info, or account access may be exposed, or bank deductions have not been checked yet. Verify statements and lock exposed channels.',
  };
}

function computeSeverity(
  ctx: IncidentContext,
  flags: DerivedContextFlags
): SeverityLevel {
  if (
    (flags.hasFinancialLoss &&
      (ctx.answers.timeElapsed === 'under_2h' ||
        ctx.answers.timeElapsed === '2_to_24h' ||
        ctx.answers.timeElapsed === 'unsure')) ||
    flags.hasActiveMalwareOrRemote ||
    flags.isDigitalArrest ||
    flags.hasBankingCredLeak
  ) {
    return 'CRITICAL';
  }

  if (
    flags.hasFinancialLoss ||
    flags.isLostPhone ||
    ctx.scenarioId === 'account_compromise' ||
    flags.hasAccountCredLeak ||
    flags.isUncertainMoney ||
    flags.isSimSwap
  ) {
    return 'HIGH';
  }

  if (
    ctx.answers.credentialsShared === 'basic_info_only' ||
    (ctx.answers.deviceCompromise === 'uninstalled_already' &&
      !flags.hasFinancialLoss &&
      !flags.hasBankingCredLeak)
  ) {
    return 'MODERATE';
  }

  return 'LOW';
}

function buildTimeWindowNotice(
  flags: DerivedContextFlags
): AssessmentResult['timeWindowNotice'] {
  if (flags.hasFinancialLoss) {
    if (flags.isGoldenHour) {
      return {
        type: 'time_sensitive_reporting',
        title: 'Time-sensitive: Report the Financial Fraud Immediately',
        detail:
          'Call 1930 and notify your bank now. Prompt reporting gives the response system and participating institutions an opportunity to act quickly, but there is no guaranteed recovery window or cutoff. Report even if more than two hours have passed.',
      };
    }
    if (flags.isWithinThreeDays) {
      return {
        type: 'rbi_3_day_window',
        title: 'Bank Alert Received Within 3 Working Days',
        detail:
          'For a qualifying third-party breach where neither the bank nor the customer is at fault, RBI provides zero liability when the customer notifies the bank within 3 working days of receiving the bank\'s communication about the unauthorised transaction. This is not automatic and may not apply where credentials were shared or a payment was authorised.',
      };
    }
    if (flags.isWithinFourToSevenDays) {
      return {
        type: 'rbi_4_to_7_day_window',
        title: 'Bank Alert Received 4–7 Working Days Ago',
        detail:
          'For certain third-party breaches, RBI provides limited-liability treatment for reports made 4–7 working days after the bank\'s communication. The cap and applicability depend on the account category and transaction facts. Notify the bank immediately and request a written assessment.',
      };
    }
    if (flags.isOverSevenDays) {
      return {
        type: 'post_7_day_window',
        title: 'More Than 7 Working Days Since the Bank Alert',
        detail:
          'For third-party breaches reported after 7 working days, RBI refers to the bank\'s Board-approved policy. Do not assume the claim is lost: report immediately, preserve evidence and request a written decision.',
      };
    }
    return {
      type: 'bank_alert_timing_unknown',
      title: 'Confirm When Your Bank First Notified You',
      detail:
        'The RBI three-working-day period for certain third-party breaches is counted from when you receive the bank\'s communication about the unauthorised transaction, not simply from when the incident happened. Check the original bank alert and notify the bank immediately.',
    };
  }

  if (flags.isCleanLinkClick || flags.isScamContactOnly) {
    return {
      type: 'no_loss',
      title: 'No Financial Loss Reported — Avoid Unnecessary Bank Locks',
      detail:
        'Since no money was deducted and no secrets/apps were shared, you do not need to call 1930 or cancel cards—simply report the scam communication on Sanchar Saathi Chakshu.',
    };
  }

  return undefined;
}

function buildHeadline(
  severity: SeverityLevel,
  flags: DerivedContextFlags,
  scenarioTitle: string
): string {
  if (flags.isDigitalArrest && !flags.hasFinancialLoss) {
    return 'End the video call immediately—Indian authorities never conduct "Digital Arrests."';
  }
  if (flags.hasActiveMalwareOrRemote && flags.hasFinancialLoss) {
    return 'Call 1930 from a clean phone NOW and take the affected device offline immediately.';
  }
  if (flags.hasActiveMalwareOrRemote) {
    return 'Isolate the device offline and remove the suspicious app BEFORE touching banking passwords.';
  }
  if (flags.hasFinancialLoss && flags.isGoldenHour) {
    return 'Report the financial cyber fraud to 1930 and your bank immediately; prompt reporting matters.';
  }
  if (flags.hasFinancialLoss) {
    return 'Report the fraudulent debit on 1930, freeze exposed bank channels, and notify your bank in writing.';
  }
  if (flags.isSimSwap) {
    return 'Urgent SIM Swap risk: Contact your telecom operator from another phone and pause bank OTP channels.';
  }
  if (flags.isLostPhone) {
    return 'Block your SIM and UPI apps immediately, then submit your IMEI to Sanchar Saathi CEIR.';
  }
  if (flags.isCleanLinkClick || flags.isScamContactOnly) {
    return 'Low-risk scam attempt: Stay calm, clean browser site data if opened, and report the sender on Chakshu.';
  }
  if (severity === 'CRITICAL' || severity === 'HIGH') {
    return `Immediate containment plan for: ${scenarioTitle}.`;
  }
  return `Guided containment & verification steps for: ${scenarioTitle}.`;
}

function buildContextSummaryBullets(ctx: IncidentContext): string[] {
  const { answers } = ctx;
  const bullets: string[] = [];

  if (
    !(
      ctx.scenarioId === 'device_lost_or_scam_contact' &&
      answers.lostOrScamMode === 'scam_call_or_sms_only'
    )
  ) {
    bullets.push(`Incident elapsed time: ${answers.timeElapsed.replace(/_/g, ' ')}`);
    if (answers.moneyDeducted === 'yes') {
      bullets.push(`Bank alert timing: ${answers.bankAlertElapsed.replace(/_/g, ' ')}`);
    }
    bullets.push(`Money deducted: ${answers.moneyDeducted}`);
    bullets.push(`Credentials shared: ${answers.credentialsShared.replace(/_/g, ' ')}`);
    bullets.push(`Device/app state: ${answers.deviceCompromise.replace(/_/g, ' ')}`);
    bullets.push(`Device platform: ${answers.deviceType}`);
  } else {
    bullets.push('Mode: Scam call / SMS / WhatsApp contact only (no link clicked, no loss)');
  }

  if (answers.simSignalLost === 'yes' || ctx.scenarioId === 'sim_swap') {
    bullets.push('Mobile network state: Sudden SIM signal loss reported');
  }
  if (ctx.scenarioId === 'account_compromise') {
    bullets.push(
      `Account type: ${answers.accountType}, Locked out: ${answers.accountLockedOut}, Contacts targeted: ${answers.attackerMessagingContacts}`
    );
  }
  if (answers.harassmentOrExtortion === 'yes') {
    bullets.push('Extortion / blackmail / harassment indicator: Yes');
  }

  return bullets;
}

/**
 * Deterministic end-to-end assessment engine.
 * Same IncidentContext always yields the exact same AssessmentResult.
 */
export function assessIncident(
  ctx: IncidentContext,
  now: Date = new Date()
): AssessmentResult {
  const scenario = getScenarioById(ctx.scenarioId);
  const flags = deriveContextFlags(ctx);
  const confirmation = classifyStatus(ctx, flags);
  const severity = computeSeverity(ctx, flags);

  const actions = evaluateActionRules(ctx, flags).sort(
    (a, b) => TIER_ORDER[a.tier] - TIER_ORDER[b.tier]
  );

  return {
    scenarioId: ctx.scenarioId,
    scenarioTitle: scenario.title,
    confirmationStatus: confirmation.status,
    confirmationLabel: confirmation.label,
    confirmationExplanation: confirmation.explanation,
    severity,
    headline: buildHeadline(severity, flags, scenario.title),
    timeWindowNotice: buildTimeWindowNotice(flags),
    doNotDo: buildDoNotDoList(ctx, flags),
    actions,
    evidenceChecklist: buildEvidenceChecklist(ctx, flags),
    officialChannels: selectOfficialChannels(ctx),
    contextSummaryBullets: buildContextSummaryBullets(ctx),
    assessedAtIso: now.toISOString(),
  };
}
