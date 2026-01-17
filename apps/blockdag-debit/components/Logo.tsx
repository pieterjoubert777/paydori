'use client';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  showTagline?: boolean;
  className?: string;
}

const sizes = {
  sm: { icon: 32, text: '18px', tagline: '10px', gap: '8px' },
  md: { icon: 44, text: '24px', tagline: '12px', gap: '10px' },
  lg: { icon: 56, text: '32px', tagline: '14px', gap: '12px' },
  xl: { icon: 80, text: '42px', tagline: '18px', gap: '16px' },
};

// Brand colors from Original.png
const BRAND_COLORS = {
  cream: '#e8e4d9',
  darkNavy: '#1a2634',
};

export default function Logo({ size = 'md', showText = true, showTagline = true, className = '' }: LogoProps) {
  const { icon, text, tagline, gap } = sizes[size];

  return (
    <div
      className={className}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap,
        textDecoration: 'none'
      }}
    >
      {/* Logo Icon - Three connected circles with cent symbols */}
      <svg
        width={icon}
        height={icon}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ flexShrink: 0 }}
      >
        {/* Top circle with cent symbol */}
        <circle cx="32" cy="14" r="10" stroke={BRAND_COLORS.cream} strokeWidth="2.5" fill="none" />
        <text x="32" y="19" textAnchor="middle" fill={BRAND_COLORS.cream} fontSize="14" fontWeight="600" fontFamily="system-ui, sans-serif">¢</text>

        {/* Bottom-left circle with cent symbol */}
        <circle cx="14" cy="50" r="10" stroke={BRAND_COLORS.cream} strokeWidth="2.5" fill="none" />
        <text x="14" y="55" textAnchor="middle" fill={BRAND_COLORS.cream} fontSize="14" fontWeight="600" fontFamily="system-ui, sans-serif">¢</text>

        {/* Bottom-right circle with cent symbol */}
        <circle cx="50" cy="50" r="10" stroke={BRAND_COLORS.cream} strokeWidth="2.5" fill="none" />
        <text x="50" y="55" textAnchor="middle" fill={BRAND_COLORS.cream} fontSize="14" fontWeight="600" fontFamily="system-ui, sans-serif">¢</text>

        {/* Connecting lines */}
        <line x1="32" y1="24" x2="20" y2="42" stroke={BRAND_COLORS.cream} strokeWidth="2.5" />
        <line x1="32" y1="24" x2="44" y2="42" stroke={BRAND_COLORS.cream} strokeWidth="2.5" />
        <line x1="24" y1="50" x2="40" y2="50" stroke={BRAND_COLORS.cream} strokeWidth="2.5" />
      </svg>

      {/* Text */}
      {showText && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.2 }}>
          <span style={{
            fontSize: text,
            fontWeight: 700,
            color: BRAND_COLORS.cream,
            letterSpacing: '-0.02em',
            fontFamily: 'system-ui, -apple-system, sans-serif'
          }}>
            web3dd.com
          </span>
          {showTagline && size !== 'sm' && (
            <span style={{
              fontSize: tagline,
              color: BRAND_COLORS.cream,
              fontWeight: 400,
              letterSpacing: '0.01em',
              marginTop: '2px',
              opacity: 0.85
            }}>
              Direct Debit for the Decentralized Web
            </span>
          )}
        </div>
      )}
    </div>
  );
}

// Icon-only version for compact spaces (like favicon)
export function LogoIcon({ size = 40, color = BRAND_COLORS.cream }: { size?: number; color?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Top circle with cent symbol */}
      <circle cx="32" cy="14" r="10" stroke={color} strokeWidth="2.5" fill="none" />
      <text x="32" y="19" textAnchor="middle" fill={color} fontSize="14" fontWeight="600" fontFamily="system-ui, sans-serif">¢</text>

      {/* Bottom-left circle with cent symbol */}
      <circle cx="14" cy="50" r="10" stroke={color} strokeWidth="2.5" fill="none" />
      <text x="14" y="55" textAnchor="middle" fill={color} fontSize="14" fontWeight="600" fontFamily="system-ui, sans-serif">¢</text>

      {/* Bottom-right circle with cent symbol */}
      <circle cx="50" cy="50" r="10" stroke={color} strokeWidth="2.5" fill="none" />
      <text x="50" y="55" textAnchor="middle" fill={color} fontSize="14" fontWeight="600" fontFamily="system-ui, sans-serif">¢</text>

      {/* Connecting lines */}
      <line x1="32" y1="24" x2="20" y2="42" stroke={color} strokeWidth="2.5" />
      <line x1="32" y1="24" x2="44" y2="42" stroke={color} strokeWidth="2.5" />
      <line x1="24" y1="50" x2="40" y2="50" stroke={color} strokeWidth="2.5" />
    </svg>
  );
}

// Export brand colors for use in other components
export const brandColors = BRAND_COLORS;
