import React from 'react';
import styles from './InquiziaLogo.module.css';

export interface InquiziaLogoProps {
  /** Dimension in pixels (default: 28) */
  size?: number;
  /** Presentation variant: 'mark' (pure floating glyph), 'tile' (glyph in surface carrier), or 'full' */
  variant?: 'mark' | 'tile' | 'full';
  /** Whether to render the 'Inquizia' typographic wordmark */
  showWordmark?: boolean;
  /** Whether to display the styled 'AI' pill badge next to the wordmark */
  showBadge?: boolean;
  /** Optional subtitle or scope label below the wordmark (e.g. current organization) */
  subtitle?: string;
  /** Custom wrapper CSS class */
  className?: string;
  /** Custom accessible label */
  ariaLabel?: string;
}

/**
 * InquiziaMark — The Neural Nova:
 * An 8-pointed geometric neural starburst crafted from dual interlocking ray facets
 * around an acute white nucleus. Symbolizes generative intelligence, clarity, and precision inquiry.
 */
export const InquiziaMark: React.FC<{
  size?: number;
  className?: string;
}> = ({ size = 28, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${styles.markSvg} ${className}`}
      aria-hidden="true"
    >
      {/* Primary Cardinal Ray Facets */}
      <path
        d="M16 2L18.8 13.2L30 16L18.8 18.8L16 30L13.2 18.8L2 16L13.2 13.2L16 2Z"
        className={styles.primaryRay}
      />
      {/* Secondary Diagonal Ray Facets */}
      <path
        d="M16 13.8L22.7 9.3L18.2 16L22.7 22.7L16 18.2L9.3 22.7L13.8 16L9.3 9.3L16 13.8Z"
        className={styles.secondaryRay}
      />
      {/* Focal Aperture Nucleus */}
      <circle cx="16" cy="16" r="2.2" className={styles.coreSpark} />
    </svg>
  );
};

export const InquiziaLogo: React.FC<InquiziaLogoProps> = ({
  size = 28,
  variant = 'mark',
  showWordmark = false,
  showBadge = true,
  subtitle,
  className = '',
  ariaLabel = 'Inquizia AI',
}) => {
  const isWordmarkVisible = showWordmark || variant === 'full';
  const glyphSize = variant === 'tile' ? Math.max(16, Math.round(size * 0.72)) : size;
  const wordmarkFontSize = Math.max(0.875, (size / 28) * 0.95);

  const iconElement =
    variant === 'tile' ? (
      <div
        className={styles.logoTile}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <InquiziaMark size={glyphSize} />
      </div>
    ) : (
      <InquiziaMark size={glyphSize} />
    );

  if (!isWordmarkVisible) {
    return (
      <div className={`${styles.logoContainer} ${className}`} aria-label={ariaLabel}>
        {iconElement}
      </div>
    );
  }

  return (
    <div className={`${styles.logoContainer} ${className}`} aria-label={ariaLabel}>
      {iconElement}
      <div className={styles.textGroup}>
        <div className={styles.wordmarkRow}>
          <span className={styles.brandName} style={{ fontSize: `${wordmarkFontSize}rem` }}>
            Inquizia
          </span>
          {showBadge && <span className={styles.aiBadge}>AI</span>}
        </div>
        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
      </div>
    </div>
  );
};
