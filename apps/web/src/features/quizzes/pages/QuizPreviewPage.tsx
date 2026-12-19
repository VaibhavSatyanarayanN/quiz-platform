import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router';
import { usePublishedQuizVersion, useLatestPublishedQuizVersion } from '@/features/quizzes/hooks/use-quizzes';
import { useStartAttempt, useAttemptHistory } from '@/features/attempts/hooks/use-attempts';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Button } from '@/components/ui/Button/Button';
import { formatDurationSeconds } from '@/lib/utils/formatters';
import styles from './QuizPreviewPage.module.css';

interface HttpErrorWithStatus {
  response?: {
    status?: number;
  };
}

export default function QuizPreviewPage() {
  const { quizId, quizVersionId } = useParams<{ quizId: string; quizVersionId?: string }>();
  const navigate = useNavigate();

  const [currentTime, setCurrentTime] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const specificVersionQuery = usePublishedQuizVersion(
    quizId ?? '',
    quizVersionId ?? '',
  );

  const latestVersionQuery = useLatestPublishedQuizVersion(
    quizId ?? '',
    { enabled: !quizVersionId && !!quizId },
  );

  const { data: quizVersion, isLoading, error } = quizVersionId
    ? specificVersionQuery
    : latestVersionQuery;

  const { data: attemptHistory } = useAttemptHistory(quizId);
  const startAttemptMutation = useStartAttempt();

  if (isLoading) {
    return <LoadingSpinner message="Loading assessment briefing..." />;
  }

  const isForbidden =
    (error as HttpErrorWithStatus)?.response?.status === 403 ||
    (error instanceof Error &&
      (error.message.toLowerCase().includes('not assigned') ||
        error.message.toLowerCase().includes('forbidden')));

  if (isForbidden) {
    return (
      <div className={styles.stateContainer}>
        <div className={`${styles.stateIconWrapper} ${styles.stateIconForbidden}`} aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h1 className={styles.stateTitle}>Assessment Restricted</h1>
        <p className={styles.stateMessage}>
          You are not currently assigned to take this quiz. Please contact your organization administrator or course instructor to be assigned to this assessment.
        </p>
        <div className={styles.stateActionRow}>
          <Link to="/dashboard">
            <Button variant="outline">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: 6 }}
                aria-hidden="true"
              >
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              Return to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (error || !quizVersion) {
    return (
      <div className={styles.stateContainer}>
        <div className={styles.stateIconWrapper} aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <h1 className={styles.stateTitle}>Assessment Unavailable</h1>
        <p className={styles.stateMessage}>
          {error instanceof Error ? error.message : 'This assessment version could not be found or is no longer published.'}
        </p>
        <div className={styles.stateActionRow}>
          <Link to="/dashboard">
            <Button variant="outline">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: 6 }}
                aria-hidden="true"
              >
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              Return to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const displayTitle = quizVersion.quizTitle || quizVersion.title;
  const displayDescription = quizVersion.quizDescription ?? quizVersion.description;
  const totalQuestions = quizVersion.questions.length;
  const totalMarks =
    quizVersion.totalMarks ??
    quizVersion.questions.reduce((sum, q) => sum + (q.marks || 0), 0);

  // Detect active in-progress attempt
  const inProgressAttempt = attemptHistory?.items?.find((a) => a.status === 'in_progress');
  const isExpiredOnClient = Boolean(
    inProgressAttempt?.expiresAt && new Date(inProgressAttempt.expiresAt).getTime() <= currentTime,
  );

  // Past completed or expired attempts
  const pastAttempts = attemptHistory?.items?.filter((a) => a.status !== 'in_progress') ?? [];

  const handleStartQuiz = () => {
    if (inProgressAttempt && !isExpiredOnClient) {
      navigate(`/attempts/${inProgressAttempt.attemptId}`);
      return;
    }

    const targetVersionId = quizVersionId || quizVersion.quizVersionId;
    if (!quizId || !targetVersionId || totalQuestions === 0) return;
    startAttemptMutation.mutate(
      { quizId, versionId: targetVersionId },
      {
        onSuccess: (data) => {
          const attemptId = data.attemptId || data.id;
          navigate(`/attempts/${attemptId}`);
        },
      },
    );
  };

  return (
    <div className={styles.pageContainer}>
      {/* 1. Navigation / Breadcrumbs */}
      <nav className={styles.navBar} aria-label="Assessment Navigation">
        <div className={styles.breadcrumbRow}>
          <Link to="/dashboard" className={styles.backLink}>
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
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            <span>Dashboard</span>
          </Link>
          <span className={styles.breadcrumbDivider} aria-hidden="true">/</span>
          <span className={styles.breadcrumbCurrent}>Assessment Launchpad</span>
        </div>
      </nav>

      {/* 2. In-Progress Attempt Recovery Banner */}
      {inProgressAttempt && !isExpiredOnClient && (
        <section className={styles.activeSessionCard} aria-labelledby="active-session-title">
          <div className={styles.activeSessionLeft}>
            <div className={styles.pulseIndicator} aria-hidden="true">
              <span className={styles.pulseDot} />
              <span className={styles.pulseRing} />
            </div>
            <div className={styles.activeSessionText}>
              <div className={styles.activeSessionTitleRow}>
                <span className={styles.activeSessionBadge}>Active Session</span>
                <h2 id="active-session-title" className={styles.activeSessionTitle}>
                  You have an in-progress attempt for this assessment
                </h2>
              </div>
              <p className={styles.activeSessionSubtitle}>
                Started {new Date(inProgressAttempt.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}. Your answers and timer are continuously preserved on the server.
              </p>
            </div>
          </div>
          <div className={styles.activeSessionAction}>
            <Button
              variant="primary"
              size="md"
              onClick={() => navigate(`/attempts/${inProgressAttempt.attemptId}`)}
            >
              <span>Resume Attempt</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginLeft: 6 }}
                aria-hidden="true"
              >
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Button>
          </div>
        </section>
      )}

      {/* 3. Expired Session Notice Banner */}
      {inProgressAttempt && isExpiredOnClient && (
        <section className={styles.expiredNoticeCard} aria-labelledby="expired-notice-title">
          <div className={styles.expiredNoticeContent}>
            <div className={styles.noticeIcon} aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <div>
              <h3 id="expired-notice-title" className={styles.expiredNoticeTitle}>Previous Attempt Reached Deadline</h3>
              <p className={styles.expiredNoticeDesc}>
                Your active session reached its deadline and has expired. You can view your completed evaluation result or begin a new attempt.
              </p>
            </div>
          </div>
          <div>
            <Link to={`/attempts/${inProgressAttempt.attemptId}/result`}>
              <Button variant="outline" size="sm">
                <span>View Expired Result</span>
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ marginLeft: 4 }}
                  aria-hidden="true"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </Button>
            </Link>
          </div>
        </section>
      )}

      {/* 4. Assessment Briefing Card */}
      <article className={styles.briefingCard}>
        <header className={styles.cardHeaderBlock}>
          <div className={styles.chipRow}>
            <span className={styles.versionChip}>v{quizVersion.version}</span>
            <span className={styles.statusChip}>{quizVersion.status ?? 'published'}</span>
            <span className={styles.timingChip}>
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              {formatDurationSeconds(quizVersion.timeLimitSeconds)}
            </span>
            {quizVersion.defaultNegativeMarks !== undefined && quizVersion.defaultNegativeMarks > 0 && (
              <span className={styles.versionChip}>
                -{quizVersion.defaultNegativeMarks} Negative Marking
              </span>
            )}
            {quizVersion.strictProctoringEnabled && (
              <span className={styles.versionChip}>
                {quizVersion.maxTabSwitches
                  ? `Proctored (Max ${quizVersion.maxTabSwitches} Tab Switches)`
                  : 'Proctored Session'}
              </span>
            )}
          </div>

          <h1 className={styles.assessmentTitle}>{displayTitle}</h1>

          <p className={styles.assessmentDescription}>
            {displayDescription || 'No description provided for this assessment version.'}
          </p>
        </header>

        {/* 5. Specifications Matrix */}
        <section className={styles.specsGrid} aria-label="Assessment Specifications">
          <div className={styles.specItem}>
            <span className={styles.specLabel}>Questions</span>
            <span className={styles.specValue}>{totalQuestions}</span>
            <span className={styles.specSubtext}>Evaluation units</span>
          </div>

          <div className={styles.specItem}>
            <span className={styles.specLabel}>Total Marks</span>
            <span className={styles.specValue}>{totalMarks}</span>
            <span className={styles.specSubtext}>Maximum score</span>
          </div>

          <div className={styles.specItem}>
            <span className={styles.specLabel}>Time Limit</span>
            <span className={`${styles.specValue} ${quizVersion.timeLimitSeconds ? styles.specValueHighlight : ''}`}>
              {formatDurationSeconds(quizVersion.timeLimitSeconds)}
            </span>
            <span className={styles.specSubtext}>
              {quizVersion.timeLimitSeconds ? 'Server-enforced countdown' : 'Untimed self-paced'}
            </span>
          </div>
        </section>

        {totalQuestions === 0 && (
          <div className={styles.emptyWarningAlert} role="alert">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>This published quiz version currently has no questions available for evaluation.</span>
          </div>
        )}

        {startAttemptMutation.isError && (
          <div className={styles.errorAlert} role="alert">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <div>
              <div className={styles.errorTitle}>Unable to Start Attempt</div>
              <div>
                {startAttemptMutation.error instanceof Error
                  ? startAttemptMutation.error.message
                  : 'You are not authorized or eligible to start this quiz attempt.'}
              </div>
            </div>
          </div>
        )}

        {/* 6. Action Launch Bar */}
        <footer className={styles.launchFooter}>
          <div className={styles.launchFooterLeft}>
            <Link to="/dashboard">
              <Button variant="outline">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ marginRight: 6 }}
                  aria-hidden="true"
                >
                  <line x1="19" y1="12" x2="5" y2="12" />
                  <polyline points="12 19 5 12 12 5" />
                </svg>
                Back to Dashboard
              </Button>
            </Link>
          </div>

          <div className={styles.launchFooterRight}>
            <Button
              variant="primary"
              size="md"
              onClick={handleStartQuiz}
              disabled={totalQuestions === 0 || startAttemptMutation.isPending}
              isLoading={startAttemptMutation.isPending}
            >
              {inProgressAttempt && !isExpiredOnClient ? (
                <>
                  <span>Resume Attempt</span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ marginLeft: 6 }}
                    aria-hidden="true"
                  >
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </>
              ) : (
                <>
                  <span>Start Assessment</span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ marginLeft: 6 }}
                    aria-hidden="true"
                  >
                    <polygon points="5 3 19 12 5 21 5 3" />
                  </svg>
                </>
              )}
            </Button>
          </div>
        </footer>
      </article>

      {/* 7. Assessment Protocols & Environment Rules */}
      <section className={styles.protocolsCard} aria-labelledby="protocols-heading">
        <header className={styles.protocolsHeader}>
          <h2 id="protocols-heading" className={styles.protocolsTitle}>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            Assessment Protocols & Security Rules
          </h2>
          <p className={styles.protocolsSubtitle}>
            Please review these conditions before starting. All attempts are monitored and recorded server-side.
          </p>
        </header>

        <div className={styles.protocolsList}>
          <div className={styles.protocolItem}>
            <div className={styles.protocolIconWrapper} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div className={styles.protocolContent}>
              <span className={styles.protocolItemStrong}>Server-Authoritative Timer</span>
              <span className={styles.protocolItemDesc}>
                For timed assessments, countdown starts immediately upon launch. The timer continues running on the server and will not pause if you close the tab, sleep your machine, or refresh.
              </span>
            </div>
          </div>

          <div className={styles.protocolItem}>
            <div className={styles.protocolIconWrapper} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" />
                <polyline points="7 3 7 8 15 8" />
              </svg>
            </div>
            <div className={styles.protocolContent}>
              <span className={styles.protocolItemStrong}>Automatic Checkpoints & Free Navigation</span>
              <span className={styles.protocolItemDesc}>
                Each answer selection is immediately saved to the server. You can move back and forth between questions freely to review and update your responses before submission.
              </span>
            </div>
          </div>

          <div className={styles.protocolItem}>
            <div className={styles.protocolIconWrapper} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <div className={styles.protocolContent}>
              <span className={styles.protocolItemStrong}>Strict Deadline Enforcement</span>
              <span className={styles.protocolItemDesc}>
                Once the time limit expires, the attempt is finalized immediately. Answers cannot be submitted after the server deadline has passed.
              </span>
            </div>
          </div>

          <div className={styles.protocolItem}>
            <div className={styles.protocolIconWrapper} aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
            <div className={styles.protocolContent}>
              <span className={styles.protocolItemStrong}>Deterministic Evaluation & Submission Finality</span>
              <span className={styles.protocolItemDesc}>
                Objective questions are evaluated instantly upon submission according to configured mark weighting. Once submitted, answers cannot be edited or reopened.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Attempt History Log */}
      {pastAttempts.length > 0 && (
        <section className={styles.historyCard} aria-labelledby="history-heading">
          <header className={styles.historyHeader}>
            <div className={styles.historyTitleRow}>
              <h2 id="history-heading" className={styles.historyTitle}>Prior Attempts</h2>
              <span className={styles.historyCountBadge}>{pastAttempts.length}</span>
            </div>
            <p className={styles.historySubtitle}>
              Historical records of your previous submissions for this assessment
            </p>
          </header>

          <div className={styles.tableWrapper}>
            <table className={styles.dataTable}>
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Version</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th className={styles.thRight}>Report</th>
                </tr>
              </thead>
              <tbody>
                {pastAttempts.map((attempt) => (
                  <tr key={attempt.attemptId}>
                    <td>
                      <span className={styles.timestampMain}>
                        {new Date(attempt.startedAt).toLocaleDateString()}
                      </span>
                      <span className={styles.timestampSub}>
                        {new Date(attempt.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </td>
                    <td>
                      <span className={styles.versionTag}>v{attempt.version}</span>
                    </td>
                    <td>
                      <span className={attempt.status === 'submitted' ? styles.statusSubmitted : styles.statusExpired}>
                        {attempt.status === 'submitted' ? 'Submitted' : 'Expired'}
                      </span>
                    </td>
                    <td>
                      {attempt.score !== null ? (
                        <>
                          <span className={styles.scoreValue}>{attempt.score}</span> / {attempt.totalMarks ?? totalMarks}
                          <span className={styles.scorePct}>({attempt.percentage ?? 0}%)</span>
                        </>
                      ) : (
                        <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                      )}
                    </td>
                    <td className={styles.tdRight}>
                      <Link to={`/attempts/${attempt.attemptId}/result`}>
                        <Button variant="outline" size="sm">
                          <span>View Result</span>
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            style={{ marginLeft: 4 }}
                            aria-hidden="true"
                          >
                            <polyline points="9 18 15 12 9 6" />
                          </svg>
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
