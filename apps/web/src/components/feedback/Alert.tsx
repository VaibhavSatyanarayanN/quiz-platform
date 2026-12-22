import React from 'react';

export interface AlertProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: React.ReactNode;
  onClose?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  onClose,
  className = '',
  style: customStyle,
}) => {
  const stylesMap = {
    info: {
      bg: 'var(--info-bg)',
      border: 'var(--info-border)',
      text: 'var(--info-text)',
    },
    success: {
      bg: 'var(--success-bg)',
      border: 'var(--success-border)',
      text: 'var(--success-text)',
    },
    warning: {
      bg: 'var(--warning-bg)',
      border: 'var(--warning-border)',
      text: 'var(--warning-text)',
    },
    danger: {
      bg: 'var(--danger-bg)',
      border: 'var(--danger-border)',
      text: 'var(--danger-text)',
    },
  };

  const currentVariantStyle = stylesMap[variant];

  return (
    <div
      role="alert"
      className={className}
      style={{
        padding: '12px 16px',
        borderRadius: '8px',
        backgroundColor: currentVariantStyle.bg,
        border: `1px solid ${currentVariantStyle.border}`,
        color: currentVariantStyle.text,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: '12px',
        fontSize: '0.875rem',
        lineHeight: '1.45',
        ...customStyle,
      }}
    >
      <div>
        {title && <div style={{ fontWeight: 600, marginBottom: '4px' }}>{title}</div>}
        <div>{children}</div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss alert"
          style={{
            background: 'none',
            border: 'none',
            color: 'currentColor',
            cursor: 'pointer',
            padding: '2px',
            opacity: 0.8,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      )}
    </div>
  );
};
