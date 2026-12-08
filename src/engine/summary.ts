import { inspectSensitiveData } from './privacy';
import type { AssessmentResult, PriorityTier, SurfaceAssessment } from './types';

const TIER_LABEL: Record<PriorityTier, string> = {
  IMMEDIATE: 'IMMEDIATE (Do First — 0 to 15 Minutes)',
  URGENT: 'URGENT (Today / Within 24 Hours)',
  FOLLOW_UP: 'FOLLOW-UP (Formal Bank & Regulatory)',
  HARDENING: 'RECOVERY & HARDENING',
};

export interface SummaryExportOptions {
  result: AssessmentResult;
  completedActionIds: Set<string>;
  completedEvidenceIds: Set<string>;
  surfaces?: SurfaceAssessment[];
  optionalNote?: string;
  format: 'txt' | 'md';
}

export function generateIncidentSummary({
  result,
  completedActionIds,
  completedEvidenceIds,
  surfaces,
  optionalNote,
  format,
}: SummaryExportOptions): string {
  const isMd = format === 'md';
  const h1 = isMd ? '# ' : '';
  const h2 = isMd ? '## ' : '';
  const h3 = isMd ? '### ' : '';

  const lines: string[] = [];
  lines.push(`${h1}AfterClick — Personal Cyber Incident Response Summary`);
  lines.push(`Generated (UTC): ${result.assessedAtIso}`);
  lines.push(`Scenario: ${result.scenarioTitle}`);
  lines.push(`Classification: ${result.confirmationLabel}`);
  lines.push(`Urgency Level: ${result.severity}`);
  lines.push(`Primary Guidance: ${result.headline}`);
  lines.push('');

  if (surfaces && surfaces.length > 0) {
    lines.push(`${h2}Exposure Board Snapshot (5 Surfaces)`);
    for (const s of surfaces) {
      lines.push(`- ${s.title}: ${s.state.replace(/_/g, ' ')} — ${s.summary}`);
    }
    lines.push('');
  }

  lines.push(`${h2}Context Recorded`);
  for (const item of result.contextSummaryBullets) {
    lines.push(`- ${item}`);
  }
  lines.push('');

  if (optionalNote && optionalNote.trim()) {
    const privacy = inspectSensitiveData(optionalNote);
    const safeNote = privacy.hasSensitiveData ? privacy.redactedText : optionalNote.trim();
    lines.push(`${h2}Reference Note (Sanitized)`);
    lines.push(safeNote);
    if (privacy.hasSensitiveData) {
      lines.push('[Note: Sensitive credential patterns detected and automatically redacted.]');
    }
    lines.push('');
  }

  lines.push(`${h2}What NOT To Do`);
  for (const warning of result.doNotDo) {
    lines.push(`- [!] ${warning}`);
  }
  lines.push('');

  lines.push(`${h2}Prioritized Action Plan`);
  const tiers: PriorityTier[] = ['IMMEDIATE', 'URGENT', 'FOLLOW_UP', 'HARDENING'];
  for (const tier of tiers) {
    const tierActions = result.actions.filter((a) => a.tier === tier);
    if (tierActions.length === 0) continue;
    lines.push(`${h3}${TIER_LABEL[tier]}`);
    for (const action of tierActions) {
      const done = completedActionIds.has(action.id) ? '[x]' : '[ ]';
      lines.push(`${done} ${action.title} (${action.officialRef})`);
      for (const step of action.steps) {
        lines.push(`    - ${step}`);
      }
      lines.push(`    Why it matters: ${action.whyItMatters}`);
      lines.push(`    Rule triggered by: ${action.triggeredBy.join('; ')}`);
    }
    lines.push('');
  }

  lines.push(`${h2}Evidence Preservation Checklist`);
  for (const ev of result.evidenceChecklist) {
    const done = completedEvidenceIds.has(ev.id) ? '[x]' : '[ ]';
    lines.push(`${done} ${ev.label} (For: ${ev.requiredFor}) — ${ev.detail}`);
  }
  lines.push('');

  lines.push(`${h2}Official Reporting Channels (Ranked)`);
  for (const ch of result.officialChannels) {
    const contactParts = [
      ch.phone ? `Phone: ${ch.phone}` : '',
      ch.url ? `URL: ${ch.url}` : '',
      ch.email ? `Email: ${ch.email}` : '',
    ].filter(Boolean);
    lines.push(
      `${ch.rank}. ${ch.name} (${ch.authority}) — ${contactParts.join(' | ') || 'Official app/card helpline'}`
    );
    lines.push(`   When: ${ch.relevanceReason}`);
  }
  lines.push('');
  lines.push(
    'Disclaimer: AfterClick provides structured educational guidance based on Indian official advisories (I4C, RBI, NPCI, CERT-In, DoT Sanchar Saathi). It does not scan devices, access bank accounts, reverse transactions, or file complaints on your behalf. Never store passwords, OTPs, PINs, or card numbers here.'
  );

  return lines.join('\n');
}
