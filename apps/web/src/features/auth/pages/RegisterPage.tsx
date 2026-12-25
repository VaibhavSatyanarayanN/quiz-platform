import { useNavigate, useSearchParams, Link } from 'react-router';
import { useLogin, useRegister } from '../hooks/use-auth';
import { RegisterForm } from '../components/RegisterForm';
import { AuthShowcase } from '../components/AuthShowcase';
import { ThemeToggle } from '@/components/ui/ThemeToggle/ThemeToggle';
import { InquiziaLogo } from '@/components/brand/InquiziaLogo';
import { Alert } from '@/components/feedback/Alert';
import { extractErrorMessage } from '@/lib/api/errors';
import type { RegisterRequest } from '../types/auth.types';
import styles from '../styles/Auth.module.css';

function getSafeRedirectPath(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) {
    return '/dashboard';
  }
  if (raw.startsWith('/login') || raw.startsWith('/register')) {
    return '/dashboard';
  }
  return raw;
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const registerMutation = useRegister();
  const loginMutation = useLogin();

  const rawRedirect = searchParams.get('redirect');
  const quizShareCode = searchParams.get('quiz')?.trim() || undefined;
  const redirectTarget = getSafeRedirectPath(rawRedirect);

  const loginParams = new URLSearchParams();
  if (rawRedirect) loginParams.set('redirect', rawRedirect);
  if (quizShareCode) loginParams.set('quiz', quizShareCode);
  const loginLink = loginParams.toString()
    ? `/login?${loginParams.toString()}`
    : '/login';

  const handleRegister = async (data: RegisterRequest) => {
    const payload: RegisterRequest = {
      ...data,
      ...(quizShareCode ? { joinQuizShareCode: quizShareCode } : {}),
    };

    try {
      await registerMutation.mutateAsync(payload);
      try {
        await loginMutation.mutateAsync({
          email: payload.email.trim().toLowerCase(),
          password: payload.password,
        });
        navigate(redirectTarget, { replace: true });
      } catch {
        navigate(loginLink, {
          state: { registered: true, registeredEmail: data.email },
          replace: true,
        });
      }
    } catch {
      // Handled via registerMutation.error
    }
  };

  const errorMessage = registerMutation.error
    ? extractErrorMessage(registerMutation.error)
    : null;

  const isSubmitting = registerMutation.isPending || loginMutation.isPending;

  return (
    <div className={styles.pageContainer}>
      {/* Left: Product & Assessment Showcase */}
      <AuthShowcase
        headline="Create, deliver, and evaluate assessments with precision."
        subtext="Start your own workspace as Principal Admin with AI quiz authoring, shareable public links, and built-in billing — or join a shared assessment in seconds."
      />

      {/* Right: Auth Form Panel */}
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
            <h2 className={styles.formTitle}>
              {quizShareCode ? 'Create Free Taker Account' : 'Create Your Workspace'}
            </h2>
            <p className={styles.formDescription}>
              {quizShareCode
                ? 'Sign up to attempt this shared assessment and track your results'
                : 'Build and take quizzes, share public links, and manage billing for your workspace'}
            </p>
          </div>

          {quizShareCode && (
            <Alert variant="info" title="Joining Shared Assessment">
              Your account will be added to the organizer&apos;s workspace so your attempt and score are recorded automatically.
            </Alert>
          )}

          <RegisterForm
            onSubmit={handleRegister}
            isLoading={isSubmitting}
            error={errorMessage}
            isPublicQuizJoin={Boolean(quizShareCode)}
          />

          <p className={styles.switchAuthPrompt}>
            Already have an account?{' '}
            <Link to={loginLink} className={styles.switchAuthLink}>
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
