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
    flags.hasActiveMalwareOrRemote ||
    flags.isLostPhone ||
    flags.isSimSwap ||
    (ctx.scenarioId === 'account_compromise' && ctx.answers.accountLockedOut === 'yes')
  ) {
    return {
      status: 'CONFIRMED_COMPROMISE',
      label: 'Confirmed Compromise / Active Intrusion Risk',
      explanation:
        'Active device/SIM/account control risk is present even if money has not yet been deducted. Isolate and lock down access before resetting credentials.',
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
    flags.isSimSwap ||
    flags.hasBankingCredLeak
  ) {
    return 'CRITICAL';
  }

  if (
    flags.hasFinancialLoss ||
    flags.isLostPhone ||
    ctx.scenarioId === 'account_compromise' ||
    flags.hasAccountCredLeak ||
    flags.isUncertainMoney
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
        type: 'golden_hour',
        title: 'Recent Financial Debit (< 2 Hours) — Call 1930 Right Away',
        detail:
          'Prompt reporting to 1930 (CFCFRMS) gives banks an earlier opportunity to attempt a hold on receiving accounts before funds move further. There is no cutoff window or guarantee of recovery—report immediately regardless of time elapsed.',
      };
    }
    if (flags.isWithinThreeDays) {
      return {
        type: 'rbi_3_day_window',
        title: 'Inside RBI 3-Working-Day Reporting Window',
        detail:
          'Report in writing to your bank within 3 working days of receiving the alert to preserve applicable zero or limited liability protections under RBI guidelines (DBR.No.Leg.BC.78/09.07.005/2017-18).',
      };
    }
    return {
      type: 'post_3_day_window',
      title: 'Over 3 Working Days Elapsed — File Formal Claim & Track Escalation',
      detail:
        'Even after 3 working days, log the incident on 1930 / cybercrime.gov.in and file a formal written bank dispute. If unresolved after 30 days, escalate to cms.rbi.org.in.',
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
    return 'Report immediately: Dial 1930 and freeze exposed bank or UPI channels right away.';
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
    bullets.push(`Elapsed time: ${answers.timeElapsed.replace(/_/g, ' ')}`);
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
