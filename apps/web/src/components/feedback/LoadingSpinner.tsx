import React from 'react';

export const LoadingSpinner: React.FC<{ message?: string }> = ({
  message = 'Loading...',
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '200px',
        padding: '32px',
        gap: '14px',
        color: 'var(--color-text-secondary)',
      }}
    >
      <div
        style={{
          width: '28px',
          height: '28px',
          border: '2.5px solid var(--color-border)',
          borderTopColor: 'var(--accent)',
          borderRadius: '50%',
          animation: 'spin 0.7s linear infinite',
        }}
      />
      {message && <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>{message}</span>}
    </div>
  );
};
