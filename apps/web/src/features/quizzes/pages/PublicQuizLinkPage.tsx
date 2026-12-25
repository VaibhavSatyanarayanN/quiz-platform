import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useJoinPublicQuiz, usePublicQuizByShareCode } from '../hooks/use-quizzes';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { authKeys } from '@/features/auth/context/auth-context';
import { InquiziaLogo } from '@/components/brand/InquiziaLogo';
import { ThemeToggle } from '@/components/ui/ThemeToggle/ThemeToggle';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { extractErrorMessage } from '@/lib/api/errors';
import styles from './PublicQuizLinkPage.module.css';

function formatDuration(seconds: number | null): string {
  if (!seconds || seconds <= 0) return 'Untimed';
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export default function PublicQuizLinkPage() {
  const { shareCode = '' } = useParams<{ shareCode: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();

  const {
    data: quiz,
    isLoading: isQuizLoading,
    error: quizError,
  } = usePublicQuizByShareCode(shareCode);
  const joinMutation = useJoinPublicQuiz();
  const [joinError, setJoinError] = useState<string | null>(null);

  if (isQuizLoading || isAuthLoading) {
    return (
      <div className={styles.page}>
        <LoadingSpinner message="Loading shared assessment..." />
      </div>
    );
  }

  if (quizError || !quiz) {
    return (
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.header}>
            <div className={styles.topRow}>
              <InquiziaLogo size={24} showWordmark />
              <ThemeToggle />
            </div>
            <h1 className={styles.title}>Assessment Link Unavailable</h1>
            <p className={styles.description}>
              {quizError
                ? extractErrorMessage(quizError)
                : 'This public assessment link is invalid, unpublished, or has been turned off by the organizer.'}
            </p>
          </div>
          <div className={styles.body}>
            <Link to={isAuthenticated ? '/dashboard' : '/'}>
              <Button variant="primary" className={styles.primaryBtn}>
                {isAuthenticated ? 'Go to Dashboard' : 'Back to Inquizia AI'}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const alreadyOrgMember = Boolean(
    quiz.organizationId &&
      user?.organizations?.some((org) => org.organizationId === quiz.organizationId),
  );

  const currentPath = `/q/${encodeURIComponent(shareCode)}`;
  const loginUrl = `/login?redirect=${encodeURIComponent(currentPath)}&quiz=${encodeURIComponent(shareCode)}`;
  const registerUrl = `/register?redirect=${encodeURIComponent(currentPath)}&quiz=${encodeURIComponent(shareCode)}`;

  const handleJoinAndStart = async () => {
    setJoinError(null);
    try {
      const result = await joinMutation.mutateAsync(shareCode);
      if (result.joinedOrganization) {
        await queryClient.invalidateQueries({ queryKey: authKeys.me() });
      }
      navigate(`/quizzes/${result.quizId}/versions/${result.quizVersionId}`);
    } catch (err) {
      setJoinError(extractErrorMessage(err));
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.topRow}>
            <InquiziaLogo size={24} showWordmark />
            <ThemeToggle />
          </div>

          {quiz.organizationName && (
            <span className={styles.orgBadge}>{quiz.organizationName}</span>
          )}

          <h1 className={styles.title}>{quiz.title}</h1>

          {quiz.description && (
            <p className={styles.description}>{quiz.description}</p>
          )}
        </div>

        <div className={styles.body}>
          <div className={styles.statsGrid}>
            <div className={styles.statItem}>
              <span className={styles.statLabel}>Questions</span>
              <span className={styles.statValue}>{quiz.totalQuestions}</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statLabel}>Total Marks</span>
              <span className={styles.statValue}>{quiz.totalMarks}</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statLabel}>Duration</span>
              <span className={styles.statValue}>{formatDuration(quiz.timeLimitSeconds)}</span>
            </div>
            {quiz.defaultNegativeMarks > 0 && (
              <div className={styles.statItem}>
                <span className={styles.statLabel}>Negative Marking</span>
                <span className={styles.statValue}>-{quiz.defaultNegativeMarks} / wrong</span>
              </div>
            )}
          </div>

          {joinError && <Alert variant="danger">{joinError}</Alert>}

          {isAuthenticated && user ? (
            <>
              <div className={styles.identityNotice}>
                Signed in as <strong>{user.username || user.email}</strong>.{' '}
                {alreadyOrgMember ? (
                  <>
                    You already have access to{' '}
                    <strong>{quiz.organizationName || 'this workspace'}</strong>.
                  </>
                ) : (
                  <>
                    Clicking continue will add you to{' '}
                    <strong>{quiz.organizationName || 'the organizer workspace'}</strong> so your
                    attempt and score are tracked cleanly.
                  </>
                )}
              </div>

              <div className={styles.actionsStack}>
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  isLoading={joinMutation.isPending}
                  onClick={handleJoinAndStart}
                  className={styles.primaryBtn}
                >
                  {alreadyOrgMember ? 'Continue to Assessment' : 'Join Workspace & Start Assessment'}
                </Button>
                <p className={styles.footerNote}>
                  Want to return later?{' '}
                  <Link to="/dashboard" className={styles.footerLink}>
                    Go to Dashboard
                  </Link>
                </p>
              </div>
            </>
          ) : (
            <div className={styles.actionsStack}>
              <Link to={registerUrl}>
                <Button type="button" variant="primary" size="lg" className={styles.primaryBtn}>
                  Create Free Account &amp; Start
                </Button>
              </Link>
              <Link to={loginUrl}>
                <Button type="button" variant="outline" size="lg" className={styles.secondaryBtn}>
                  Sign In with Existing Account
                </Button>
              </Link>
              <p className={styles.footerNote}>
                Signing up or signing in automatically enrolls you in{' '}
                {quiz.organizationName || 'this workspace'} so your results are saved and visible
                to the organizer.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
