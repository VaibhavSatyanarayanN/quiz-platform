import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { authApi } from '../api/auth.api';
import { AuthShowcase } from '../components/AuthShowcase';
import { ThemeToggle } from '@/components/ui/ThemeToggle/ThemeToggle';
import { InquiziaLogo } from '@/components/brand/InquiziaLogo';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import { extractErrorMessage } from '@/lib/api/errors';
import styles from '../styles/Auth.module.css';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = (searchParams.get('token') ?? '').trim();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError('Missing password reset token. Please use the full link from your email.');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await authApi.resetPassword({ token, newPassword });
      navigate('/login', {
        replace: true,
        state: { passwordReset: true },
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <AuthShowcase
        headline="Choose a strong new password."
        subtext="Once updated, all previous sessions are signed out automatically to keep your organization secure."
      />

      <div className={styles.formColumn}>
        <div className={styles.topBarActions}>
          <ThemeToggle />
        </div>

        <div className={styles.mobileBrandBar}>
          <InquiziaLogo size={24} showWordmark />
          <ThemeToggle />
        </div>

        <div className={styles.formWrapper}>
          <div className={styles.formHeader}>
            <h2 className={styles.formTitle}>Reset Password</h2>
            <p className={styles.formDescription}>
              Enter and confirm your new password below.
            </p>
          </div>

          {!token && (
            <Alert variant="warning" title="Invalid Reset Link">
              No reset token was found in this URL.{' '}
              <Link to="/forgot-password" className={styles.switchAuthLink}>
                Request a new password reset link
              </Link>
              .
            </Alert>
          )}

          {error && <Alert variant="danger">{error}</Alert>}

          <form onSubmit={handleSubmit} className={styles.authForm}>
            <Input
              id="reset-new-password"
              type="password"
              label="New Password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              disabled={isSubmitting || !token}
              placeholder="At least 8 characters"
              autoComplete="new-password"
            />

            <Input
              id="reset-confirm-password"
              type="password"
              label="Confirm New Password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              minLength={8}
              disabled={isSubmitting || !token}
              placeholder="Re-enter your new password"
              autoComplete="new-password"
            />

            <div className={styles.formActions}>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSubmitting}
                disabled={!token}
                className={styles.submitBtn}
              >
                Update Password
              </Button>
            </div>
          </form>

          <p className={styles.switchAuthPrompt}>
            <Link to="/login" className={styles.switchAuthLink}>
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
