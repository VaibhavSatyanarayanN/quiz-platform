import { Link } from 'react-router';
import { Button } from '../ui/Button/Button';

export default function NotFoundPage() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '80vh',
        padding: '32px',
        textAlign: 'center',
      }}
    >
      <h1
        style={{
          fontSize: '2.5rem',
          fontWeight: 600,
          color: 'var(--accent)',
          margin: 0,
          lineHeight: 1,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        404
      </h1>
      <h2 style={{ fontSize: '1.25rem', fontWeight: 600, margin: '14px 0 8px 0', color: 'var(--color-text-primary)' }}>
        Page not found
      </h2>
      <p
        style={{
          color: 'var(--color-text-secondary)',
          maxWidth: '420px',
          margin: '0 0 24px 0',
          lineHeight: 1.5,
          fontSize: '0.875rem',
        }}
      >
        The page or resource you requested could not be found. It may have been moved, deleted, or does not exist.
      </p>
      <Link to="/dashboard">
        <Button variant="primary">Return to Dashboard</Button>
      </Link>
    </div>
  );
}
