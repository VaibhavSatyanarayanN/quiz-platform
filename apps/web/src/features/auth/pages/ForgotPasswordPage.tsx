import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { authApi } from '../api/auth.api';
import { AuthShowcase } from '../components/AuthShowcase';
import { ThemeToggle } from '@/components/ui/ThemeToggle/ThemeToggle';
import { InquiziaLogo } from '@/components/brand/InquiziaLogo';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import { extractErrorMessage } from '@/lib/api/errors';
import styles from '../styles/Auth.module.css';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setSuccessMessage(res.message);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.pageContainer}>
      <AuthShowcase
        headline="Recover access to your assessment workspace."
        subtext="We will send a single-use password reset link valid for 30 minutes to your registered email address."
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
            <h2 className={styles.formTitle}>Forgot Password</h2>
            <p className={styles.formDescription}>
              Enter the email linked to your account and we will send reset instructions.
            </p>
          </div>

          {error && <Alert variant="danger">{error}</Alert>}
          {successMessage && (
            <Alert variant="success" title="Check your inbox">
              {successMessage}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className={styles.authForm}>
            <Input
              id="forgot-email"
              type="email"
              label="Email Address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isSubmitting}
              placeholder="ananya@nalandaacademy.in"
              autoComplete="email"
            />

            <div className={styles.formActions}>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                isLoading={isSubmitting}
                className={styles.submitBtn}
              >
                Send Reset Link
              </Button>
            </div>
          </form>

          <p className={styles.switchAuthPrompt}>
            Remembered your password?{' '}
            <Link to="/login" className={styles.switchAuthLink}>
              Back to Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
