import React from 'react';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import { Button } from '@/components/ui/Button/Button';

export const PwaInstallBanner: React.FC = () => {
  const { canInstall, promptInstall, dismiss } = usePwaInstall();

  if (!canInstall) return null;

  return (
    <div
      role="region"
      aria-label="Install Inquizia AI App"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap',
        padding: '12px 16px',
        borderRadius: '10px',
        background: 'var(--brand-50, rgba(79, 70, 229, 0.08))',
        border: '1px solid var(--brand-200, #c7d2fe)',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <strong style={{ fontSize: '0.875rem', color: 'var(--color-text-primary)' }}>
          Install Inquizia AI on your phone
        </strong>
        <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
          Faster test loading, full-screen exam mode, and reliable offline answer backup.
        </span>
      </div>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <Button type="button" variant="ghost" size="sm" onClick={dismiss}>
          Not now
        </Button>
        <Button type="button" variant="primary" size="sm" onClick={() => void promptInstall()}>
          Install App
        </Button>
      </div>
    </div>
  );
};
