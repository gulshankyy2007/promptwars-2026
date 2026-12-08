import { deriveContextFlags } from './rules';
import type {
  ExposureState,
  IncidentContext,
  SurfaceAssessment,
  VerificationState,
} from './types';

export const DEFAULT_VERIFICATION_STATE: VerificationState = {
  bankStatementCheck: 'unchecked',
  deviceContainment: 'uncontained',
  telecomSimCheck: 'unchecked',
  bankingCredsCheck: 'unchecked',
  emailSessionsCheck: 'unchecked',
  socialSessionsCheck: 'unchecked',
};

function assessMoneyRails(
  ctx: IncidentContext,
  v: VerificationState
): SurfaceAssessment {
  const { answers } = ctx;
  const confirmedFacts: string[] = [];
  const suspicions: string[] = [];
  const unknowns: string[] = [];
  let state: ExposureState = 'NOT_EXPOSED';

  const hasInitialLoss = answers.moneyDeducted === 'yes';
  const foundDebitInCheck = v.bankStatementCheck === 'unauthorized_debit_found';
  const clearedInCheck = v.bankStatementCheck === 'no_debit_found';

  if (hasInitialLoss || foundDebitInCheck) {
    state = 'CONFIRMED_COMPROMISE';
    confirmedFacts.push(
      hasInitialLoss
        ? 'You reported an unauthorised or coerced debit from your bank/UPI/card.'
        : 'Inline bank statement check confirmed an unauthorised debit.'
    );
    if (answers.paymentMethod !== 'na') {
      confirmedFacts.push(`Reported payment rail: ${answers.paymentMethod.replace(/_/g, ' ')}.`);
    }
    if (answers.bankAlertElapsed === 'not_received' || answers.bankAlertElapsed === 'unsure') {
      unknowns.push('Exact date/time when the bank first notified you is unconfirmed.');
    }
  } else if (clearedInCheck) {
    state = 'VERIFIED_CLEAR';
    confirmedFacts.push('You checked your bank statement/SMS alerts and found no unauthorised debit.');
    if (
      answers.credentialsShared === 'banking_otp_pin' ||
      answers.deviceCompromise === 'apk_installed_active' ||
      answers.deviceCompromise === 'remote_app_active' ||
      answers.deviceCompromise === 'uninstalled_already'
    ) {
      suspicions.push('Underlying device or credential exposure still requires blocking/rotation to keep money clear.');
    }
  } else {
    const potentialRisk =
      answers.moneyDeducted === 'unsure' ||
      answers.credentialsShared === 'banking_otp_pin' ||
      answers.deviceCompromise === 'apk_installed_active' ||
      answers.deviceCompromise === 'remote_app_active' ||
      answers.deviceCompromise === 'uninstalled_already' ||
      ctx.scenarioId === 'sim_swap' ||
      answers.simSignalLost === 'yes' ||
      (ctx.scenarioId === 'device_lost_or_scam_contact' &&
        answers.lostOrScamMode === 'phone_lost_or_stolen') ||
      (ctx.scenarioId === 'remote_access_extortion' &&
        answers.digitalArrestCall === 'yes_active_or_recent');

    if (potentialRisk) {
      state = 'UNVERIFIED_RISK';
      if (answers.moneyDeducted === 'unsure') {
        unknowns.push('Bank mini-statement and SMS alerts have not been checked yet.');
      } else {
        suspicions.push(
          'No debit reported so far, but active credential, APK, SIM, or lost-phone exposure puts payment rails at risk.'
        );
      }
      if (v.bankStatementCheck === 'cannot_verify') {
        unknowns.push('Unable to verify account balance right now—treat payment rails as unverified.');
      }
    } else {
      state = 'NOT_EXPOSED';
      confirmedFacts.push('No payment action, banking credential entry, or financial deduction reported.');
    }
  }

  const nextStepHint =
    state === 'CONFIRMED_COMPROMISE'
      ? 'Call 1930, freeze affected payment channels via your card-back helpline, and file on cybercrime.gov.in.'
      : state === 'UNVERIFIED_RISK'
        ? 'Check your bank balance/SMS alerts from an unaffected device or call your bank directly.'
        : state === 'VERIFIED_CLEAR'
          ? 'Keep monitoring SMS/email alerts and ensure exposed cards/passwords are secured.'
          : 'No immediate financial freeze needed unless an unfamiliar debit appears later.';

  return {
    id: 'money_rails',
    title: 'Money & Payment Rails',
    state,
    summary:
      state === 'CONFIRMED_COMPROMISE'
        ? 'Debit confirmed — immediate 1930 & bank freeze required.'
        : state === 'UNVERIFIED_RISK'
          ? 'At risk until bank statement is verified & channels secured.'
          : state === 'VERIFIED_CLEAR'
            ? 'No unauthorised debit found during check.'
            : 'No payment-rail exposure indicated.',
    confirmedFacts,
    suspicions,
    unknowns,
    nextStepHint,
  };
}

function assessDeviceAndSim(
  ctx: IncidentContext,
  v: VerificationState
): SurfaceAssessment {
  const { scenarioId, answers } = ctx;
  const flags = deriveContextFlags(ctx);
  const confirmedFacts: string[] = [];
  const suspicions: string[] = [];
  const unknowns: string[] = [];
  let state: ExposureState = 'NOT_EXPOSED';

  const hasApkOrUninstalled =
    answers.deviceCompromise === 'apk_installed_active' ||
    answers.deviceCompromise === 'uninstalled_already';
  const hasRemoteActive = answers.deviceCompromise === 'remote_app_active';

  if (
    v.telecomSimCheck === 'duplicate_sim_confirmed' ||
    (hasRemoteActive && v.deviceContainment !== 'factory_reset_done')
  ) {
    state = 'CONFIRMED_COMPROMISE';
    if (hasRemoteActive) {
      confirmedFacts.push(
        'A remote screen-sharing app (AnyDesk/TeamViewer/QuickSupport) was installed or active.'
      );
    }
    if (v.telecomSimCheck === 'duplicate_sim_confirmed') {
      confirmedFacts.push('Telecom operator confirmed an unauthorised duplicate SIM/eSIM event.');
    }
    if (v.deviceContainment !== 'using_clean_device') {
      unknowns.push('Whether attacker captured screens or installed secondary tools is unknown.');
    }
  } else if (hasRemoteActive && v.deviceContainment === 'factory_reset_done') {
    state = 'VERIFIED_CLEAR';
    confirmedFacts.push(
      'A remote screen-sharing app was present earlier, and a full Factory Reset has since been completed.'
    );
    suspicions.push('Do not restore old device backups that include untrusted apps.');
  } else if (flags.isLostPhone) {
    state = 'UNVERIFIED_RISK';
    confirmedFacts.push('Phone containing SIM/apps is lost or stolen.');
    suspicions.push('Physical possession could expose unlocked apps or SMS OTPs until blocked.');
    unknowns.push('Whether anyone accessed the device before SIM/CEIR blocking is unknown.');
  } else if (hasApkOrUninstalled) {
    if (v.deviceContainment === 'factory_reset_done') {
      state = 'VERIFIED_CLEAR';
      confirmedFacts.push(
        'Suspicious APK was present earlier, and a full Factory Reset has since been completed.'
      );
    } else {
      state = 'UNVERIFIED_RISK';
      confirmedFacts.push(
        answers.deviceCompromise === 'apk_installed_active'
          ? 'A suspicious .apk application is installed on the device.'
          : 'A suspicious .apk was installed and uninstalled, which does NOT prove the device is clean.'
      );
      suspicions.push(
        'Malicious Android APKs can retain Accessibility, Device Admin, or hidden background services.'
      );
      unknowns.push(
        'Browser tools cannot scan OS packages—device integrity remains unverified until isolated/reset or using a separate clean device.'
      );
    }
  } else if (flags.isSimSwap) {
    if (v.telecomSimCheck === 'legitimate_network_issue') {
      state = 'VERIFIED_CLEAR';
      confirmedFacts.push('Telecom operator verified signal loss was a normal network/SIM-tray issue.');
    } else if (v.telecomSimCheck === 'sim_blocked_and_restored') {
      state = 'VERIFIED_CLEAR';
      confirmedFacts.push('Telecom operator blocked any unauthorised SIM and restored control of your number.');
    } else {
      state = 'UNVERIFIED_RISK';
      confirmedFacts.push('Phone lost mobile signal ("No Service").');
      suspicions.push('Unexpected signal loss can indicate a SIM swap, though signal loss alone does not prove it.');
      unknowns.push('Telecom operator has not yet confirmed whether a duplicate SIM/eSIM was issued.');
    }
  } else if (scenarioId === 'suspicious_link' && answers.deviceCompromise === 'none') {
    state = 'NOT_EXPOSED';
    confirmedFacts.push('No app or remote-access software was installed.');
  } else {
    state = 'NOT_EXPOSED';
    confirmedFacts.push('No malicious app, remote access, lost device, or SIM loss reported.');
  }

  return {
    id: 'device_sim',
    title: 'Device & SIM',
    state,
    summary:
      state === 'CONFIRMED_COMPROMISE'
        ? 'Active remote session or confirmed duplicate SIM.'
        : state === 'UNVERIFIED_RISK'
          ? 'Device/SIM state unverified — do not reset passwords on suspect phone.'
          : state === 'VERIFIED_CLEAR'
            ? 'Device reset or telecom SIM check verified.'
            : 'No device or SIM compromise reported.',
    confirmedFacts,
    suspicions,
    unknowns,
    nextStepHint:
      state === 'UNVERIFIED_RISK' || state === 'CONFIRMED_COMPROMISE'
        ? 'Isolate network / verify with telecom, or switch to a separate trusted device.'
        : 'Keep Play Protect / OS updates active and disable unknown-app installs.',
  };
}

function assessBankingCredentials(
  ctx: IncidentContext,
  v: VerificationState,
  completedActionIds: Set<string>,
  deviceSurface: SurfaceAssessment
): SurfaceAssessment {
  const { answers } = ctx;
  const flags = deriveContextFlags(ctx);
  const confirmedFacts: string[] = [];
  const suspicions: string[] = [];
  const unknowns: string[] = [];
  let state: ExposureState = 'NOT_EXPOSED';

  const safeCleanForReset =
    deviceSurface.state === 'NOT_EXPOSED' ||
    deviceSurface.state === 'VERIFIED_CLEAR' ||
    v.deviceContainment === 'using_clean_device' ||
    v.deviceContainment === 'factory_reset_done';

  const unresolvedSimBlock =
    flags.isSimSwap &&
    v.telecomSimCheck !== 'legitimate_network_issue' &&
    v.telecomSimCheck !== 'sim_blocked_and_restored';

  const verifiedBlockedAndRotated =
    v.bankingCredsCheck === 'blocked_and_rotated' &&
    safeCleanForReset &&
    !unresolvedSimBlock;

  const actionCheckedWithoutVerification =
    (completedActionIds.has('R_ROTATE_CREDENTIALS') ||
      completedActionIds.has('R_BANK_FREEZE_AND_VERIFY')) &&
    v.bankingCredsCheck !== 'blocked_and_rotated';

  if (answers.credentialsShared === 'banking_otp_pin') {
    if (verifiedBlockedAndRotated) {
      state = 'VERIFIED_CLEAR';
      confirmedFacts.push(
        'Exposed banking passwords/PINs/cards were explicitly verified blocked and rotated from a safe environment.'
      );
    } else {
      state = 'CONFIRMED_COMPROMISE';
      confirmedFacts.push('Banking password, OTP, UPI PIN, ATM PIN, or CVV was entered or shared.');
      if (!safeCleanForReset) {
        unknowns.push('Credentials cannot be rotated safely until clean-device containment is confirmed.');
      }
      if (unresolvedSimBlock) {
        unknowns.push('SIM signal loss remains unresolved—SMS OTP resets could still be intercepted.');
      }
      if (actionCheckedWithoutVerification) {
        unknowns.push(
          'Checklist step logged, but explicit confirmation in Verify & Update is still required before marking credentials clear.'
        );
      }
    }
  } else if (
    answers.moneyDeducted === 'yes' ||
    v.bankStatementCheck === 'unauthorized_debit_found' ||
    answers.deviceCompromise === 'apk_installed_active' ||
    answers.deviceCompromise === 'remote_app_active' ||
    answers.deviceCompromise === 'uninstalled_already' ||
    flags.isSimSwap ||
    flags.isLostPhone
  ) {
    if (verifiedBlockedAndRotated) {
      state = 'VERIFIED_CLEAR';
      confirmedFacts.push(
        'Banking cards/channels were explicitly verified blocked and credentials rotated from a safe environment.'
      );
    } else {
      state = 'UNVERIFIED_RISK';
      suspicions.push(
        'Device, SIM, or payment compromise may have exposed saved banking sessions or SMS OTPs.'
      );
      unknowns.push('Uncertain whether banking PINs or net-banking logins were captured.');
      if (actionCheckedWithoutVerification) {
        unknowns.push(
          'Checklist item marked—explicitly confirm card freeze & password/PIN rotation in Verify & Update.'
        );
      }
    }
  } else {
    state = 'NOT_EXPOSED';
    confirmedFacts.push('No banking credentials, OTPs, PINs, or card CVVs were shared.');
  }

  return {
    id: 'banking_credentials',
    title: 'Banking Credentials',
    state,
    summary:
      state === 'CONFIRMED_COMPROMISE'
        ? 'Payment credentials disclosed — block/rotate immediately.'
        : state === 'UNVERIFIED_RISK'
          ? 'Potential exposure via device/SIM — verify & rotate safely.'
          : state === 'VERIFIED_CLEAR'
            ? 'Exposed channels blocked or rotated safely.'
            : 'No banking credentials exposed.',
    confirmedFacts,
    suspicions,
    unknowns,
    nextStepHint:
      state === 'CONFIRMED_COMPROMISE' || state === 'UNVERIFIED_RISK'
        ? safeCleanForReset
          ? 'Freeze exposed cards/net banking and update PINs/passwords.'
          : 'Confirm clean device or call bank card-back helpline from another phone first.'
        : 'Keep transaction SMS alerts enabled.',
  };
}

function assessEmailAndIdentity(
  ctx: IncidentContext,
  v: VerificationState,
  completedActionIds: Set<string>
): SurfaceAssessment {
  const { scenarioId, answers } = ctx;
  const confirmedFacts: string[] = [];
  const suspicions: string[] = [];
  const unknowns: string[] = [];
  let state: ExposureState = 'NOT_EXPOSED';

  const isEmailTakeover =
    scenarioId === 'account_compromise' &&
    (answers.accountType === 'email' || answers.accountType === 'multiple');

  if (
    (isEmailTakeover && answers.accountLockedOut === 'yes') ||
    v.emailSessionsCheck === 'suspicious_activity_found'
  ) {
    state = 'CONFIRMED_COMPROMISE';
    confirmedFacts.push('Primary email lockout or unauthorised session/forwarding activity reported.');
  } else if (
    answers.credentialsShared === 'account_password' ||
    answers.credentialsShared === 'basic_info_only' ||
    answers.passwordReused === 'yes' ||
    answers.passwordReused === 'unsure' ||
    isEmailTakeover ||
    answers.deviceCompromise === 'apk_installed_active' ||
    answers.deviceCompromise === 'remote_app_active' ||
    answers.deviceCompromise === 'uninstalled_already' ||
    ctx.scenarioId === 'sim_swap' ||
    answers.simSignalLost === 'yes' ||
    (scenarioId === 'device_lost_or_scam_contact' &&
      answers.lostOrScamMode === 'phone_lost_or_stolen')
  ) {
    if (
      v.emailSessionsCheck === 'verified_clean' &&
      completedActionIds.has('R_ACCOUNT_TAKEOVER_RECOVERY')
    ) {
      state = 'VERIFIED_CLEAR';
      confirmedFacts.push('Active email sessions, recovery details, and forwarding rules verified clean.');
    } else if (v.emailSessionsCheck === 'verified_clean') {
      state = 'VERIFIED_CLEAR';
      confirmedFacts.push('Email login history, recovery options, and forwarding rules checked clean.');
    } else {
      state = 'UNVERIFIED_RISK';
      if (answers.passwordReused === 'yes' || answers.passwordReused === 'unsure') {
        suspicions.push('Password reuse puts your primary Google/Apple email at credential-stuffing risk.');
      }
      if (answers.credentialsShared === 'basic_info_only') {
        suspicions.push('Shared personal details could be used for targeted impersonation or SIM checks.');
      }
      unknowns.push('Email active sessions, recovery phone/email, and mail-forwarding rules not yet audited.');
    }
  } else {
    state = 'NOT_EXPOSED';
    confirmedFacts.push('No email password, recovery access, or identity document exposure reported.');
  }

  return {
    id: 'email_identity',
    title: 'Email & Identity',
    state,
    summary:
      state === 'CONFIRMED_COMPROMISE'
        ? 'Primary email compromise detected — recover & check mail rules.'
        : state === 'UNVERIFIED_RISK'
          ? 'Verify active email sessions, forwarding rules & TAFCOP.'
          : state === 'VERIFIED_CLEAR'
            ? 'Email sessions & recovery controls verified.'
            : 'No email or identity exposure indicated.',
    confirmedFacts,
    suspicions,
    unknowns,
    nextStepHint:
      state === 'CONFIRMED_COMPROMISE' || state === 'UNVERIFIED_RISK'
        ? 'Check Google/Apple active devices, mail forwarding rules, and TAFCOP SIM registry.'
        : 'Enable authenticator-app MFA on primary email.',
  };
}

function assessSocialAndContacts(
  ctx: IncidentContext,
  v: VerificationState
): SurfaceAssessment {
  const { scenarioId, answers } = ctx;
  const confirmedFacts: string[] = [];
  const suspicions: string[] = [];
  const unknowns: string[] = [];
  let state: ExposureState = 'NOT_EXPOSED';

  const isSocialScenario =
    scenarioId === 'account_compromise' &&
    (answers.accountType === 'whatsapp' ||
      answers.accountType === 'social_media' ||
      answers.accountType === 'multiple');

  if (
    (scenarioId === 'account_compromise' &&
      (answers.attackerMessagingContacts === 'yes' || answers.accountLockedOut === 'yes')) ||
    v.socialSessionsCheck === 'suspicious_activity_found'
  ) {
    state = 'CONFIRMED_COMPROMISE';
    if (answers.attackerMessagingContacts === 'yes') {
      confirmedFacts.push('Attacker is reportedly messaging your contacts (impersonation / money scam risk).');
    }
    if (answers.accountLockedOut === 'yes') {
      confirmedFacts.push('You are locked out of the compromised messaging/social account.');
    }
    if (v.socialSessionsCheck === 'suspicious_activity_found') {
      confirmedFacts.push('Unknown linked device or active social session was observed.');
    }
  } else if (
    isSocialScenario ||
    answers.attackerMessagingContacts === 'unsure' ||
    answers.harassmentOrExtortion === 'yes' ||
    (scenarioId === 'device_lost_or_scam_contact' &&
      answers.lostOrScamMode === 'phone_lost_or_stolen') ||
    ctx.scenarioId === 'sim_swap' ||
    answers.simSignalLost === 'yes'
  ) {
    if (v.socialSessionsCheck === 'verified_clean') {
      state = 'VERIFIED_CLEAR';
      confirmedFacts.push('WhatsApp Linked Devices / social sessions verified clean with 2-Step Verification active.');
    } else {
      state = 'UNVERIFIED_RISK';
      suspicions.push('Messaging/social account or contact list may be targeted if SIM or session access was gained.');
      unknowns.push('WhatsApp Linked Devices / active social sessions not yet inspected.');
    }
  } else {
    state = 'NOT_EXPOSED';
    confirmedFacts.push('No social/WhatsApp account compromise or contact targeting reported.');
  }

  return {
    id: 'social_contacts',
    title: 'Social Accounts & Contacts',
    state,
    summary:
      state === 'CONFIRMED_COMPROMISE'
        ? 'Account hijacked or contacts being targeted — warn family/friends.'
        : state === 'UNVERIFIED_RISK'
          ? 'Audit WhatsApp Linked Devices / active social logins.'
          : state === 'VERIFIED_CLEAR'
            ? 'Linked devices and sessions checked clean.'
            : 'No social or contact exposure reported.',
    confirmedFacts,
    suspicions,
    unknowns,
    nextStepHint:
      state === 'CONFIRMED_COMPROMISE'
        ? 'Warn contacts via phone call/SMS immediately and initiate official account recovery.'
        : state === 'UNVERIFIED_RISK'
          ? 'Check WhatsApp -> Linked Devices and enable Two-Step Verification.'
          : 'Enable WhatsApp Two-Step Verification PIN.',
  };
}

export function assessExposureBoard(
  ctx: IncidentContext,
  verification: VerificationState,
  completedActionIds: Set<string>
): SurfaceAssessment[] {
  const money = assessMoneyRails(ctx, verification);
  const device = assessDeviceAndSim(ctx, verification);
  const bankingCreds = assessBankingCredentials(
    ctx,
    verification,
    completedActionIds,
    device
  );
  const emailIdentity = assessEmailAndIdentity(ctx, verification, completedActionIds);
  const socialContacts = assessSocialAndContacts(ctx, verification);

  return [money, device, bankingCreds, emailIdentity, socialContacts];
}
