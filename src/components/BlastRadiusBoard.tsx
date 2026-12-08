import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownRight,
  CheckCircle2,
  HelpCircle,
  KeyRound,
  Landmark,
  MailWarning,
  MinusCircle,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import type {
  AssessmentResult,
  ExposureState,
  ExposureSurfaceId,
  SurfaceAssessment,
} from '../engine/types';

interface BlastRadiusBoardProps {
  surfaces: SurfaceAssessment[];
  assessment?: AssessmentResult;
  onJumpToVerify?: () => void;
}

const SURFACE_ICONS: Record<ExposureSurfaceId, ReactNode> = {
  money_rails: <Landmark size={24} aria-hidden="true" />,
  device_sim: <Smartphone size={24} aria-hidden="true" />,
  banking_credentials: <KeyRound size={24} aria-hidden="true" />,
  email_identity: <MailWarning size={24} aria-hidden="true" />,
  social_contacts: <Users size={24} aria-hidden="true" />,
};

const SURFACE_SHORT_TAG: Record<ExposureSurfaceId, string> = {
  money_rails: 'UPI · Bank · Card',
  device_sim: 'Phone · APK · SIM',
  banking_credentials: 'OTP · PIN · Passwords',
  email_identity: 'Inbox · Recovery ID',
  social_contacts: 'WhatsApp · Contacts',
};

/**
 * Percentages in the 600x500 SVG coordinate grid (center hub at 50%, 50% -> 300, 250).
 * Keeps generous radial distance so nodes never crowd the central incident core.
 */
const NODE_POS: Record<ExposureSurfaceId, { leftPct: number; topPct: number; x: number; y: number }> =
  {
    money_rails: { leftPct: 19, topPct: 17, x: 114, y: 85 },
    device_sim: { leftPct: 81, topPct: 17, x: 486, y: 85 },
    banking_credentials: { leftPct: 17, topPct: 57, x: 102, y: 285 },
    email_identity: { leftPct: 83, topPct: 57, x: 498, y: 285 },
    social_contacts: { leftPct: 50, topPct: 85, x: 300, y: 425 },
  };

type VisualTier = 'CONFIRMED' | 'SUSPECTED' | 'UNVERIFIED' | 'CLEAR' | 'UNAFFECTED';

function getVisualTier(surface: SurfaceAssessment): VisualTier {
  if (surface.state === 'CONFIRMED_COMPROMISE') return 'CONFIRMED';
  if (surface.state === 'VERIFIED_CLEAR') return 'CLEAR';
  if (surface.state === 'NOT_EXPOSED') return 'UNAFFECTED';
  return surface.suspicions.length > 0 ? 'SUSPECTED' : 'UNVERIFIED';
}

const TIER_META: Record<
  VisualTier,
  {
    stateLabel: string;
    tierTag: string;
    shortEdgeLabel: string;
    stroke: string;
    dash?: string;
    strokeWidth: number;
    badgeClass: string;
    icon: ReactNode;
  }
> = {
  CONFIRMED: {
    stateLabel: 'Confirmed Compromise',
    tierTag: 'Confirmed Fact',
    shortEdgeLabel: 'Confirmed',
    stroke: '#f87171',
    strokeWidth: 2.6,
    badgeClass: 'badge-CRITICAL',
    icon: <AlertOctagon size={13} aria-hidden="true" />,
  },
  SUSPECTED: {
    stateLabel: 'Unverified Risk',
    tierTag: 'Suspected Vector',
    shortEdgeLabel: 'Suspected',
    stroke: '#fbbf24',
    dash: '7 5',
    strokeWidth: 2.2,
    badgeClass: 'badge-HIGH',
    icon: <AlertTriangle size={13} aria-hidden="true" />,
  },
  UNVERIFIED: {
    stateLabel: 'Unverified Risk',
    tierTag: 'Needs Verification',
    shortEdgeLabel: 'Check Needed',
    stroke: '#94a3b8',
    dash: '2 5',
    strokeWidth: 1.7,
    badgeClass: 'badge-MODERATE',
    icon: <HelpCircle size={13} aria-hidden="true" />,
  },
  CLEAR: {
    stateLabel: 'Verified Clear',
    tierTag: 'Verified Safe',
    shortEdgeLabel: 'Cleared',
    stroke: '#34d399',
    strokeWidth: 2,
    badgeClass: 'badge-LOW',
    icon: <CheckCircle2 size={13} aria-hidden="true" />,
  },
  UNAFFECTED: {
    stateLabel: 'Not Exposed',
    tierTag: 'Unaffected',
    shortEdgeLabel: 'Disconnected',
    stroke: '#475569',
    strokeWidth: 1,
    badgeClass: 'badge-neutral',
    icon: <MinusCircle size={13} aria-hidden="true" />,
  },
};

export function BlastRadiusBoard({
  surfaces,
  assessment,
  onJumpToVerify,
}: BlastRadiusBoardProps) {
  const defaultSelectedId = useMemo<ExposureSurfaceId>(() => {
    const confirmed = surfaces.find((s) => s.state === 'CONFIRMED_COMPROMISE');
    if (confirmed) return confirmed.id;
    const suspected = surfaces.find(
      (s) => s.state === 'UNVERIFIED_RISK' && s.suspicions.length > 0
    );
    if (suspected) return suspected.id;
    const unverified = surfaces.find((s) => s.state === 'UNVERIFIED_RISK');
    if (unverified) return unverified.id;
    return surfaces[0]?.id ?? 'money_rails';
  }, [surfaces]);

  const [manualSelection, setManualSelection] = useState<ExposureSurfaceId | null>(null);
  const selectedId =
    manualSelection && surfaces.some((s) => s.id === manualSelection)
      ? manualSelection
      : defaultSelectedId;

  const selectedSurface = useMemo(
    () => surfaces.find((s) => s.id === selectedId) ?? surfaces[0],
    [surfaces, selectedId]
  );

  const tierCounts = useMemo(() => {
    const counts: Record<VisualTier, number> = {
      CONFIRMED: 0,
      SUSPECTED: 0,
      UNVERIFIED: 0,
      CLEAR: 0,
      UNAFFECTED: 0,
    };
    for (const s of surfaces) {
      counts[getVisualTier(s)] += 1;
    }
    return counts;
  }, [surfaces]);

  const stateOrderForRatio: Array<{ state: ExposureState; tier: VisualTier; css: string; label: string }> = [
    { state: 'CONFIRMED_COMPROMISE', tier: 'CONFIRMED', css: 'seg-confirmed', label: 'Confirmed' },
    { state: 'UNVERIFIED_RISK', tier: 'SUSPECTED', css: 'seg-suspected', label: 'Suspected' },
    { state: 'UNVERIFIED_RISK', tier: 'UNVERIFIED', css: 'seg-unverified', label: 'Unverified' },
    { state: 'VERIFIED_CLEAR', tier: 'CLEAR', css: 'seg-clear', label: 'Clear' },
    { state: 'NOT_EXPOSED', tier: 'UNAFFECTED', css: 'seg-none', label: 'Not Exposed' },
  ];

  const severityClass = assessment ? `hub-sev-${assessment.severity}` : 'hub-sev-MODERATE';

  const selectedTier = selectedSurface ? getVisualTier(selectedSurface) : 'UNAFFECTED';
  const selectedMeta = TIER_META[selectedTier];

  return (
    <section className="topology-command-section" aria-labelledby="blast-radius-heading">
      {/* Dark Command Header + Exposure Ratio Distribution */}
      <header className="topo-header">
        <div className="topo-header-main">
          <div className="cmd-kicker-dark">
            <Radar size={14} aria-hidden="true" />
            Five-Surface Incident Topology
          </div>
          <h2 id="blast-radius-heading" className="topo-title">
            Incident Exposure Map (5 Surfaces)
          </h2>
          <p className="topo-subtitle">
            Connectors exist only where your reported facts or verification actions implicate a
            surface. Select any surface node to inspect evidence versus unknowns.
          </p>
        </div>

        <div
          className="topo-telemetry-box"
          role="region"
          aria-label="Exposure breakdown across five surfaces"
        >
          <div className="topo-chip-row" aria-live="polite">
            <span className="topo-chip chip-tier-CONFIRMED">
              <AlertOctagon size={12} aria-hidden="true" />
              <strong>{tierCounts.CONFIRMED}</strong> Confirmed
            </span>
            <span className="topo-chip chip-tier-SUSPECTED">
              <AlertTriangle size={12} aria-hidden="true" />
              <strong>{tierCounts.SUSPECTED}</strong> Suspected
            </span>
            <span className="topo-chip chip-tier-UNVERIFIED">
              <HelpCircle size={12} aria-hidden="true" />
              <strong>{tierCounts.UNVERIFIED}</strong> Unverified
            </span>
            <span className="topo-chip chip-tier-CLEAR">
              <CheckCircle2 size={12} aria-hidden="true" />
              <strong>{tierCounts.CLEAR}</strong> Verified Clear
            </span>
            <span className="topo-chip chip-tier-UNAFFECTED">
              <MinusCircle size={12} aria-hidden="true" />
              <strong>{tierCounts.UNAFFECTED}</strong> Not Exposed
            </span>
          </div>

          <div
            className="topo-ratio-track"
            role="img"
            aria-label={`Surface state breakdown: ${tierCounts.CONFIRMED} Confirmed, ${tierCounts.SUSPECTED} Suspected, ${tierCounts.UNVERIFIED} Unverified, ${tierCounts.CLEAR} Verified Clear, ${tierCounts.UNAFFECTED} Not Exposed.`}
          >
            {stateOrderForRatio.map((item) => {
              const count = tierCounts[item.tier];
              if (count === 0) return null;
              return (
                <div
                  key={item.tier}
                  className={`topo-ratio-seg ${item.css}`}
                  style={{ width: `${(count / surfaces.length) * 100}%` }}
                  title={`${item.label}: ${count} of ${surfaces.length}`}
                />
              );
            })}
          </div>
        </div>
      </header>

      {/* Signature Desktop Spatial Radar (Left) + Interactive Evidence Inspector (Right)
          Mobile transforms seamlessly into Vertical Conduit Selector + Evidence Drawer below */}
      <div className="topo-workbench">
        <div className="topo-canvas-col">
          <div className="topo-stage">
            {/* Desktop SVG Spatial Connectors & Radar Telemetry (Hidden cleanly on < 960px mobile view) */}
            <svg
              className="exposure-spokes-svg"
              viewBox="0 0 600 500"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {/* Concentric tactical telemetry rings centered on Incident Core (300, 235) */}
              <ellipse
                cx="300"
                cy="235"
                rx="135"
                ry="112"
                fill="none"
                stroke="rgba(148, 163, 184, 0.14)"
                strokeDasharray="3 5"
              />
              <ellipse
                cx="300"
                cy="235"
                rx="225"
                ry="188"
                fill="none"
                stroke="rgba(94, 234, 212, 0.12)"
                strokeWidth="1"
              />

              {/* Fact-grounded vector conduits — drawn ONLY for exposed/suspected/verified surfaces */}
              {surfaces.map((surface) => {
                const tier = getVisualTier(surface);
                if (tier === 'UNAFFECTED') {
                  return null;
                }
                const pos = NODE_POS[surface.id];
                const meta = TIER_META[tier];
                const isSelected = surface.id === selectedId;
                const midX = (300 + pos.x) / 2;
                const midY = (235 + pos.y) / 2;

                return (
                  <g
                    key={surface.id}
                    data-surface={surface.id}
                    data-tier={tier}
                  >
                    {tier === 'CONFIRMED' && (
                      <line
                        x1="300"
                        y1="235"
                        x2={pos.x}
                        y2={pos.y}
                        stroke="rgba(248, 113, 113, 0.24)"
                        strokeWidth={isSelected ? 9 : 6}
                      />
                    )}
                    <line
                      className={`exposure-spoke-line ${isSelected ? 'spoke-active' : ''}`}
                      x1="300"
                      y1="235"
                      x2={pos.x}
                      y2={pos.y}
                      stroke={meta.stroke}
                      strokeWidth={isSelected ? meta.strokeWidth + 1.1 : meta.strokeWidth}
                      strokeDasharray={meta.dash}
                      strokeOpacity={isSelected ? 0.95 : 0.78}
                    />
                    <circle
                      cx={midX}
                      cy={midY}
                      r={isSelected ? 5 : 3.5}
                      fill={meta.stroke}
                      stroke="#071122"
                      strokeWidth="1.5"
                    />
                  </g>
                );
              })}
            </svg>

            {/* Prominent Central Incident Context Hub */}
            <div
              className={`exposure-hub-core ${severityClass}`}
              role="region"
              aria-label="Central incident context core"
            >
              <div className="hub-pulse-ring" aria-hidden="true" />
              <div className="hub-core-badge-row">
                <span className="hub-core-emblem" aria-hidden="true">
                  <ShieldAlert size={20} />
                </span>
                <span className="hub-core-kicker">Active Incident Core</span>
              </div>

              <div className="hub-core-title">
                {assessment ? assessment.scenarioTitle : 'Active Incident Context'}
              </div>

              {assessment && (
                <div className="hub-core-meta">
                  <span className={`badge badge-${assessment.severity}`}>
                    {assessment.confirmationLabel}
                  </span>
                </div>
              )}

              <div className="hub-mini-radar" aria-hidden="true">
                {surfaces.map((s) => {
                  const t = getVisualTier(s);
                  return (
                    <span
                      key={s.id}
                      className={`hub-dot hub-dot-tier-${t}`}
                      title={`${s.title}: ${TIER_META[t].stateLabel}`}
                    />
                  );
                })}
              </div>

              <div className="hub-core-truth">
                Fact-derived state model &bull; Not a live network scan
              </div>
            </div>

            {/* Interactive Surface Medallion Nodes */}
            {surfaces.map((surface) => {
              const tier = getVisualTier(surface);
              const meta = TIER_META[tier];
              const isSelected = surface.id === selectedId;
              const pos = NODE_POS[surface.id];

              return (
                <button
                  key={surface.id}
                  type="button"
                  aria-pressed={isSelected}
                  data-surface={surface.id}
                  data-tier={tier}
                  data-state={surface.state}
                  className={`topo-node topo-tier-${tier} topo-pos-${surface.id} ${
                    isSelected ? 'topo-node-selected' : ''
                  }`}
                  style={
                    {
                      '--node-left': `${pos.leftPct}%`,
                      '--node-top': `${pos.topPct}%`,
                    } as React.CSSProperties
                  }
                  onClick={() => setManualSelection(surface.id)}
                >
                  <span className={`topo-node-medallion tier-ring-${tier}`} aria-hidden="true">
                    {SURFACE_ICONS[surface.id]}
                  </span>
                  <span className="topo-node-copy">
                    <span className="topo-node-title">{surface.title}</span>
                    <span className="topo-node-domain">{SURFACE_SHORT_TAG[surface.id]}</span>
                    <span className={`topo-state-pill pill-tier-${tier}`}>
                      {meta.icon}
                      <span>
                        {tier === 'SUSPECTED'
                          ? 'Unverified · Suspected'
                          : meta.stateLabel}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Legend cleanly docked outside the radar stage (zero node overlap) */}
          <div className="topo-canvas-legend" aria-hidden="true">
            <span className="topo-leg-item">
              <span className="leg-line leg-confirmed" />
              Confirmed compromise
            </span>
            <span className="topo-leg-item">
              <span className="leg-line leg-suspected" />
              Suspected / fact-backed
            </span>
            <span className="topo-leg-item">
              <span className="leg-line leg-unverified" />
              Unverified (needs check)
            </span>
            <span className="topo-leg-item">
              <span className="leg-line leg-clear" />
              Verified clear
            </span>
            <span className="topo-leg-item">
              <span className="leg-line leg-none" />
              Not exposed (no link)
            </span>
          </div>
        </div>

        {/* Dedicated Right-Side (or Mobile Below) Interactive Surface Inspector */}
        {selectedSurface && (
          <aside
            className={`topo-inspector inspector-tier-${selectedTier}`}
            aria-label="Selected exposure surface evidence inspector"
            aria-live="polite"
          >
            <div className="inspector-head">
              <div className="inspector-title-wrap">
                <span className={`inspector-medallion tier-ring-${selectedTier}`} aria-hidden="true">
                  {SURFACE_ICONS[selectedSurface.id]}
                </span>
                <div>
                  <div className="inspector-kicker">
                    Surface Inspector &bull; {selectedMeta.tierTag}
                  </div>
                  <h3 className="inspector-title">Details: {selectedSurface.title}</h3>
                </div>
              </div>

              <span className={`badge ${selectedMeta.badgeClass}`}>
                {selectedMeta.icon}
                {selectedMeta.stateLabel}
              </span>
            </div>

            <p className="inspector-summary">{selectedSurface.summary}</p>

            <div className="inspector-evidence-stack">
              {selectedSurface.confirmedFacts.length > 0 && (
                <div className="evidence-group evidence-confirmed">
                  <div className="evidence-heading">
                    <ShieldCheck size={14} aria-hidden="true" />
                    Confirmed Facts ({selectedSurface.confirmedFacts.length})
                  </div>
                  <ul>
                    {selectedSurface.confirmedFacts.map((fact) => (
                      <li key={fact}>{fact}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedSurface.suspicions.length > 0 && (
                <div className="evidence-group evidence-suspected">
                  <div className="evidence-heading">
                    <AlertTriangle size={14} aria-hidden="true" />
                    Suspected Risks Supported by Context ({selectedSurface.suspicions.length})
                  </div>
                  <ul>
                    {selectedSurface.suspicions.map((susp) => (
                      <li key={susp}>{susp}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedSurface.unknowns.length > 0 && (
                <div className="evidence-group evidence-unknown">
                  <div className="evidence-heading">
                    <HelpCircle size={14} aria-hidden="true" />
                    Unknown / Unverified ({selectedSurface.unknowns.length})
                  </div>
                  <ul>
                    {selectedSurface.unknowns.map((unk) => (
                      <li key={unk}>{unk}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="inspector-next-box">
              <div>
                <strong>Recommended Next Step:</strong>
                <p>{selectedSurface.nextStepHint}</p>
              </div>
              {onJumpToVerify &&
                (selectedSurface.state === 'CONFIRMED_COMPROMISE' ||
                  selectedSurface.state === 'UNVERIFIED_RISK') && (
                  <button
                    type="button"
                    className="btn btn-accent btn-sm inspector-verify-jump no-print"
                    onClick={onJumpToVerify}
                  >
                    Go to Verify Controls
                    <ArrowDownRight size={14} aria-hidden="true" />
                  </button>
                )}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
