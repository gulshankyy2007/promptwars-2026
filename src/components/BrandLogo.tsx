interface BrandLogoProps {
  variant?: 'on-dark' | 'on-light';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

const SIZE_MAP = {
  sm: 28,
  md: 36,
  lg: 42,
};

/**
 * Original AfterClick geometric emblem ("Interrupted Click & Containment Arc"):
 * depicts a post-click focal node intercepted by opposing containment brackets
 * and an active recovery loop.
 */
export function BrandMark({
  variant = 'on-dark',
  size = 36,
}: {
  variant?: 'on-dark' | 'on-light';
  size?: number;
}) {
  const bg = variant === 'on-dark' ? '#162B4D' : '#0F1F38';
  const bracketStroke = '#FFFFFF';
  const arcStroke = '#5EEAD4';
  const alertNode = '#F59E0B';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx="8"
        fill={bg}
        stroke={variant === 'on-dark' ? 'rgba(94, 234, 212, 0.35)' : '#1E3A5F'}
        strokeWidth="1.5"
      />
      {/* Left & Right geometric containment jaws */}
      <path
        d="M9.5 8.5L6.5 11.5V20.5L9.5 23.5"
        stroke={bracketStroke}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22.5 8.5L25.5 11.5V20.5L22.5 23.5"
        stroke={bracketStroke}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Open containment / recovery arc */}
      <path
        d="M16 9.25A6.75 6.75 0 1 1 10.65 20.1"
        stroke={arcStroke}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Pointer vector break + central click node */}
      <path
        d="M16 16L20.5 11.5M18 11.5H20.5V14"
        stroke={arcStroke}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="2.6" fill={alertNode} stroke={bg} strokeWidth="0.9" />
    </svg>
  );
}

export function BrandLogo({
  variant = 'on-dark',
  size = 'md',
  showTagline = true,
}: BrandLogoProps) {
  const px = SIZE_MAP[size];

  return (
    <span className={`brand-lockup brand-lockup-${variant}`}>
      <BrandMark variant={variant} size={px} />
      <span className="brand-text">
        <span className="brand-wordmark">
          <span className="sr-only">AfterClick</span>
          <span aria-hidden="true">
            <span className="brand-word-after">After</span>
            <span className="brand-word-click">Click</span>
          </span>
        </span>
        {showTagline && (
          <span className="brand-sub">Incident Response • India</span>
        )}
      </span>
    </span>
  );
}
