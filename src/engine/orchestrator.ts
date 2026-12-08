import { assessIncident } from './assess';
import { assessExposureBoard } from './exposure';
import type {
  ActionPrerequisite,
  IncidentContext,
  OrchestratedAction,
  OrchestratedWorkspace,
  VerificationState,
} from './types';

/**
 * Applies inline verification facts onto a derived effective IncidentContext
 * without overwriting the user's original intake answers.
 */
export function deriveEffectiveContext(
  baseCtx: IncidentContext,
  v: VerificationState
): IncidentContext {
  const nextAnswers = { ...baseCtx.answers };

  if (v.bankStatementCheck === 'unauthorized_debit_found') {
    nextAnswers.moneyDeducted = 'yes';
    if (nextAnswers.paymentMethod === 'na') {
      nextAnswers.paymentMethod = 'upi_unauthorized';
    }
  } else if (v.bankStatementCheck === 'no_debit_found' && baseCtx.answers.moneyDeducted !== 'yes') {
    nextAnswers.moneyDeducted = 'no';
  }

  if (v.deviceContainment === 'factory_reset_done' && nextAnswers.deviceCompromise === 'apk_installed_active') {
    nextAnswers.deviceCompromise = 'uninstalled_already';
  }

  if (v.telecomSimCheck === 'legitimate_network_issue' && baseCtx.scenarioId !== 'sim_swap') {
    nextAnswers.simSignalLost = 'no';
  }

  if (v.socialSessionsCheck === 'suspicious_activity_found' && baseCtx.scenarioId === 'account_compromise') {
    nextAnswers.attackerMessagingContacts = 'yes';
  }

  return {
    ...baseCtx,
    answers: nextAnswers,
  };
}

function isDeviceSafeForCredentialEntry(
  ctx: IncidentContext,
  v: VerificationState
): boolean {
  const hadDeviceRisk =
    ctx.answers.deviceCompromise === 'apk_installed_active' ||
    ctx.answers.deviceCompromise === 'remote_app_active' ||
    ctx.answers.deviceCompromise === 'uninstalled_already';

  if (!hadDeviceRisk) {
    return true;
  }

  // Uninstalling an APK alone does NOT unlock credential entry.
  // Requires explicit separate clean device or verified factory reset.
  return (
    v.deviceContainment === 'using_clean_device' ||
    v.deviceContainment === 'factory_reset_done'
  );
}

function buildPrerequisitesAndLock(
  actionId: string,
  baseCtx: IncidentContext,
  v: VerificationState,
  completedActionIds: Set<string>
): {
  status: 'LOCKED' | 'READY' | 'COMPLETED';
  lockReason?: string;
  safeAlternative?: string;
  prerequisites: ActionPrerequisite[];
  stateEffect?: string;
} {
  if (completedActionIds.has(actionId)) {
    return {
      status: 'COMPLETED',
      prerequisites: [],
      stateEffect: 'Recorded as completed in this session.',
    };
  }

  const deviceHadMalwareOrRemote =
    baseCtx.answers.deviceCompromise === 'apk_installed_active' ||
    baseCtx.answers.deviceCompromise === 'remote_app_active' ||
    baseCtx.answers.deviceCompromise === 'uninstalled_already';

  const deviceCleanForSecrets = isDeviceSafeForCredentialEntry(baseCtx, v);
  const hasUnresolvedSimRisk =
    (baseCtx.scenarioId === 'sim_swap' || baseCtx.answers.simSignalLost === 'yes') &&
    v.telecomSimCheck !== 'legitimate_network_issue' &&
    v.telecomSimCheck !== 'sim_blocked_and_restored';

  // Critical Safety Gate: Credential resets must stay LOCKED until clean device/reset (or SIM block for SIM swap)
  if (actionId === 'R_ROTATE_CREDENTIALS') {
    const prereqs: ActionPrerequisite[] = [];
    if (baseCtx.answers.deviceCompromise === 'apk_installed_active') {
      prereqs.push({
        id: 'pre_isolate',
        label: 'Cut network access on infected phone or complete app isolation',
        met:
          completedActionIds.has('R_ISOLATE_AND_REMOVE_APK') ||
          v.deviceContainment === 'network_isolated' ||
          v.deviceContainment === 'using_clean_device' ||
          v.deviceContainment === 'factory_reset_done',
      });
    }
    if (baseCtx.answers.deviceCompromise === 'remote_app_active') {
      prereqs.push({
        id: 'pre_remote',
        label: 'Disconnect network & remove remote-access app',
        met:
          completedActionIds.has('R_REMOVE_REMOTE_ACCESS') ||
          v.deviceContainment === 'network_isolated' ||
          v.deviceContainment === 'using_clean_device' ||
          v.deviceContainment === 'factory_reset_done',
      });
    }
    if (deviceHadMalwareOrRemote) {
      prereqs.push({
        id: 'pre_clean_device',
        label:
          'Confirm using a separate trusted device OR completed Factory Reset (uninstalling an app alone does not prove device is clean)',
        met: deviceCleanForSecrets,
      });
    }
    if (hasUnresolvedSimRisk) {
      prereqs.push({
        id: 'pre_sim_block',
        label: 'Contact telecom operator to block duplicate SIM or confirm network outage',
        met: false,
      });
    }

    if (!deviceCleanForSecrets) {
      return {
        status: 'LOCKED',
        lockReason:
          v.deviceContainment === 'cannot_verify'
            ? 'Locked for your safety: Device cleanliness is unverified. Typing new banking/email passwords on a potentially compromised device risks exposing them immediately.'
            : 'Locked for your safety: Uninstalling a suspicious app or disconnecting Wi-Fi alone does not prove your phone is clean. Confirm above that you switched to a separate trusted device or completed a Factory Reset.',
        safeAlternative:
          'Safe alternative if you cannot switch devices right now: Do NOT log into banking apps on this phone. Call your bank’s official card-back helpline from a family member’s phone or visit your branch with ID to freeze net banking, cards, and UPI.',
        prerequisites: prereqs,
        stateEffect: 'Completing on a verified clean device updates Banking Credentials toward Verified Clear.',
      };
    }

    if (hasUnresolvedSimRisk) {
      return {
        status: 'LOCKED',
        lockReason:
          'Locked for your safety: While your SIM signal loss is unresolved, password resets triggered via SMS OTP could reach an attacker SIM.',
        safeAlternative:
          'Safe alternative: Contact your telecom operator from another phone first, and call your bank’s card-back helpline directly to freeze OTP-dependent channels.',
        prerequisites: prereqs,
        stateEffect: 'Unlocks safe credential rotation once SIM status is verified/blocked.',
      };
    }

    return {
      status: 'READY',
      prerequisites: prereqs,
      stateEffect: 'Updates Banking Credentials exposure once exposed passwords/PINs are changed.',
    };
  }

  // Account recovery also enforces clean-device safety gate when device malware/remote was present
  if (actionId === 'R_ACCOUNT_TAKEOVER_RECOVERY' && deviceHadMalwareOrRemote && !deviceCleanForSecrets) {
    return {
      status: 'LOCKED',
      lockReason:
        'Locked for your safety: Recovering email/social passwords on a device with unverified malware/remote-access exposure can immediately hand over the new password.',
      safeAlternative:
        'Safe alternative: Use a separate trusted phone/computer to recover your account, or warn contacts via SMS/phone call first while keeping the suspect phone offline.',
      prerequisites: [
        {
          id: 'pre_clean_device_acct',
          label: 'Confirm using a separate trusted device OR completed Factory Reset',
          met: false,
        },
      ],
      stateEffect: 'Unlocks safe session revocation & password recovery.',
    };
  }

  // Bank freeze step remains READY even if device is unsafe because calling via card-back phone is safe!
  if (actionId === 'R_BANK_FREEZE_AND_VERIFY') {
    return {
      status: 'READY',
      prerequisites: [],
      stateEffect: 'Use inline verification above once you confirm debit status.',
    };
  }

  if (actionId === 'R_1930_FINANCIAL_FREEZE') {
    return {
      status: 'READY',
      prerequisites: [],
      stateEffect: 'Records your 1930 call so Case Builder can reference it.',
    };
  }

  if (actionId === 'R_ISOLATE_AND_REMOVE_APK' || actionId === 'R_REMOVE_REMOTE_ACCESS') {
    return {
      status: 'READY',
      prerequisites: [],
      stateEffect: 'Helps contain active interception; still confirm a clean device before password resets.',
    };
  }

  return {
    status: 'READY',
    prerequisites: [],
  };
}

/**
 * Orchestrates the full stateful incident workspace from base intake context,
 * live verification checks, and completed action IDs.
 */
export function orchestrateWorkspace(
  baseCtx: IncidentContext,
  verification: VerificationState,
  completedActionIds: Set<string>
): OrchestratedWorkspace {
  const effectiveContext = deriveEffectiveContext(baseCtx, verification);
  const assessment = assessIncident(effectiveContext);
  const surfaces = assessExposureBoard(effectiveContext, verification, completedActionIds);

  const moneySurface = surfaces.find((s) => s.id === 'money_rails')!;
  const deviceSurface = surfaces.find((s) => s.id === 'device_sim')!;
  const bankingCredsSurface = surfaces.find((s) => s.id === 'banking_credentials')!;
  const emailSurface = surfaces.find((s) => s.id === 'email_identity')!;
  const socialSurface = surfaces.find((s) => s.id === 'social_contacts')!;

  const actions: OrchestratedAction[] = assessment.actions.map((action) => {
    const gate = buildPrerequisitesAndLock(
      action.id,
      effectiveContext,
      verification,
      completedActionIds
    );
    return {
      ...action,
      ...gate,
    };
  });

  const hasActiveSafetyLock = actions.some((a) => a.status === 'LOCKED');

  const needsBankCheck =
    baseCtx.answers.moneyDeducted !== 'yes' &&
    (moneySurface.state === 'UNVERIFIED_RISK' || verification.bankStatementCheck !== 'unchecked');

  const needsDeviceGate =
    baseCtx.answers.deviceCompromise === 'apk_installed_active' ||
    baseCtx.answers.deviceCompromise === 'remote_app_active' ||
    baseCtx.answers.deviceCompromise === 'uninstalled_already' ||
    deviceSurface.state === 'UNVERIFIED_RISK' ||
    deviceSurface.state === 'CONFIRMED_COMPROMISE';

  const needsTelecomCheck =
    baseCtx.scenarioId === 'sim_swap' || baseCtx.answers.simSignalLost === 'yes';

  const needsBankingCredCheck =
    bankingCredsSurface.state === 'CONFIRMED_COMPROMISE' ||
    bankingCredsSurface.state === 'UNVERIFIED_RISK' ||
    verification.bankingCredsCheck !== 'unchecked';

  const needsEmailCheck =
    emailSurface.state === 'UNVERIFIED_RISK' || emailSurface.state === 'CONFIRMED_COMPROMISE';

  const needsSocialCheck =
    socialSurface.state === 'UNVERIFIED_RISK' || socialSurface.state === 'CONFIRMED_COMPROMISE';

  return {
    effectiveContext,
    assessment,
    surfaces,
    actions,
    hasActiveSafetyLock,
    needsBankCheck,
    needsDeviceGate,
    needsTelecomCheck,
    needsBankingCredCheck,
    needsEmailCheck,
    needsSocialCheck,
  };
}
