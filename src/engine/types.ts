export type ScenarioId =
  | 'suspicious_link'
  | 'credentials_disclosed'
  | 'financial_fraud'
  | 'malicious_apk'
  | 'remote_access_extortion'
  | 'account_compromise'
  | 'sim_swap'
  | 'device_lost_or_scam_contact';

export type SeverityLevel = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';

export type IncidentConfirmationStatus =
  | 'CONFIRMED_FINANCIAL_INCIDENT'
  | 'CONFIRMED_COMPROMISE'
  | 'SUSPECTED_HIGH_RISK_EXPOSURE'
  | 'ATTEMPTED_SCAM_NO_COMPROMISE';

export type PriorityTier = 'IMMEDIATE' | 'URGENT' | 'FOLLOW_UP' | 'HARDENING';

export type TimeElapsedOption =
  | 'under_2h'
  | '2_to_24h'
  | '1_to_3_days'
  | 'over_3_days'
  | 'unsure';

export type BankAlertElapsedOption =
  | 'within_3_working_days'
  | 'within_4_to_7_working_days'
  | 'over_7_working_days'
  | 'not_received'
  | 'unsure';

export type YesNoUnsure = 'yes' | 'no' | 'unsure';

export type CredentialsSharedOption =
  | 'banking_otp_pin'
  | 'account_password'
  | 'basic_info_only'
  | 'none';

export type DeviceCompromiseOption =
  | 'apk_installed_active'
  | 'remote_app_active'
  | 'uninstalled_already'
  | 'none';

export type DeviceTypeOption = 'android' | 'ios' | 'desktop' | 'unknown';

export type PaymentMethodOption =
  | 'upi_qr_or_collect'
  | 'upi_unauthorized'
  | 'card'
  | 'netbanking'
  | 'bank_transfer_coerced'
  | 'na';

export type AccountTypeOption = 'whatsapp' | 'email' | 'social_media' | 'multiple';

export type LostOrScamMode = 'phone_lost_or_stolen' | 'scam_call_or_sms_only';

export interface IncidentAnswers {
  timeElapsed: TimeElapsedOption;
  bankAlertElapsed: BankAlertElapsedOption;
  moneyDeducted: YesNoUnsure;
  credentialsShared: CredentialsSharedOption;
  deviceCompromise: DeviceCompromiseOption;
  deviceType: DeviceTypeOption;
  paymentMethod: PaymentMethodOption;
  digitalArrestCall: 'yes_active_or_recent' | 'no';
  passwordReused: YesNoUnsure;
  accountType: AccountTypeOption;
  accountLockedOut: 'yes' | 'no';
  attackerMessagingContacts: YesNoUnsure;
  harassmentOrExtortion: 'yes' | 'no';
  simSignalLost: 'yes' | 'no';
  lostOrScamMode: LostOrScamMode;
}

export interface IncidentContext {
  scenarioId: ScenarioId;
  answers: IncidentAnswers;
  optionalNote?: string;
}

export interface QuestionOption {
  value: string;
  label: string;
  helper?: string;
}

export interface FollowUpQuestion {
  id: keyof IncidentAnswers;
  prompt: string;
  whyWeAsk: string;
  options: QuestionOption[];
  isVisible: (scenarioId: ScenarioId, answers: IncidentAnswers) => boolean;
}

export interface ScenarioDefinition {
  id: ScenarioId;
  title: string;
  shortLabel: string;
  description: string;
  examples: string[];
  defaultUrgencyHint: SeverityLevel;
  defaultAnswers: Partial<IncidentAnswers>;
}

export interface ActionRecommendation {
  id: string;
  title: string;
  tier: PriorityTier;
  steps: string[];
  whyItMatters: string;
  officialRef: string;
  triggeredBy: string[];
}

export interface OfficialChannel {
  id: string;
  name: string;
  authority: string;
  actionSummary: string;
  phone?: string;
  url?: string;
  email?: string;
  categoryHint: string;
  relevanceReason: string;
  rank: number;
}

export interface EvidenceItem {
  id: string;
  label: string;
  detail: string;
  requiredFor: string;
}

export interface AssessmentResult {
  scenarioId: ScenarioId;
  scenarioTitle: string;
  confirmationStatus: IncidentConfirmationStatus;
  confirmationLabel: string;
  confirmationExplanation: string;
  severity: SeverityLevel;
  headline: string;
  timeWindowNotice?: {
    type:
      | 'time_sensitive_reporting'
      | 'rbi_3_day_window'
      | 'rbi_4_to_7_day_window'
      | 'post_7_day_window'
      | 'bank_alert_timing_unknown'
      | 'no_loss';
    title: string;
    detail: string;
  };
  doNotDo: string[];
  actions: ActionRecommendation[];
  evidenceChecklist: EvidenceItem[];
  officialChannels: OfficialChannel[];
  contextSummaryBullets: string[];
  assessedAtIso: string;
}

export interface PrivacyFinding {
  category: string;
  label: string;
  matchedSnippet: string;
}

export interface PrivacyCheckResult {
  hasSensitiveData: boolean;
  findings: PrivacyFinding[];
  redactedText: string;
}

export interface TriageMatch {
  scenarioId: ScenarioId;
  score: number;
  matchedKeywords: string[];
  reason: string;
}
