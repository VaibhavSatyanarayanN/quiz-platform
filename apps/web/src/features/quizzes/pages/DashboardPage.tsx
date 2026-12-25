import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { UserRole } from '@/features/auth/types/auth.types';
import { useCreatorQuizzes, usePublishedQuizzes } from '@/features/quizzes/hooks/use-quizzes';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { PwaInstallBanner } from '@/components/pwa/PwaInstallBanner';
import styles from './DashboardPage.module.css';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isCreatorOrAdmin =
    user?.role === UserRole.CREATOR || user?.role === UserRole.ADMIN;

  const [learnerSearch, setLearnerSearch] = useState('');
  const [learnerTiming, setLearnerTiming] = useState<'all' | 'timed' | 'untimed'>('all');
  const [learnerPage, setLearnerPage] = useState(1);

  const { data: creatorQuizzes } = useCreatorQuizzes(undefined, { enabled: isCreatorOrAdmin });
  const {
    data: publishedQuizzesData,
    isLoading: isPublishedLoading,
    isError: isPublishedError,
    error: publishedError,
    refetch: refetchPublished,
  } = usePublishedQuizzes(
    {
      search: learnerSearch.trim() || undefined,
      timing: learnerTiming !== 'all' ? learnerTiming : undefined,
      page: learnerPage,
      limit: 10,
    },
    { enabled: !isCreatorOrAdmin },
  );

  const [quizInput, setQuizInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const handleJoinQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    setInputError(null);

    const input = quizInput.trim();
    if (!input) {
      setInputError('Please enter a Quiz link or Quiz ID / Version ID.');
      return;
    }

    const publicShareMatch = input.match(/(?:^|\/)q\/([a-zA-Z0-9_-]+)/);
    if (publicShareMatch) {
      navigate(`/q/${publicShareMatch[1]}`);
      return;
    }

    const match = input.match(/quizzes\/([a-zA-Z0-9-]+)\/versions\/([a-zA-Z0-9-]+)/);
    if (match) {
      const [, qId, vId] = match;
      navigate(`/quizzes/${qId}/versions/${vId}`);
      return;
    }

    const singleQuizMatch = input.match(/quizzes\/([a-zA-Z0-9-]+)(?:\/take|\/published)?$/);
    if (singleQuizMatch) {
      navigate(`/quizzes/${singleQuizMatch[1]}/take`);
      return;
    }

    const parts = input.split(/[/,\s]+/).filter(Boolean);
    if (parts.length === 2) {
      navigate(`/quizzes/${parts[0]}/versions/${parts[1]}`);
      return;
    }

    if (parts.length === 1 && parts[0].length >= 8) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(parts[0]);
      navigate(isUuid ? `/quizzes/${parts[0]}/take` : `/q/${parts[0]}`);
      return;
    }

    setInputError('Expected format: Paste full quiz taker link, quizId, or "quizId / versionId"');
  };

  const totalQuizzes = creatorQuizzes?.items?.length || 0;
  const publishedQuizzes =
    creatorQuizzes?.items?.filter((q) => q.status === 'published').length || 0;
  const draftQuizzes =
    creatorQuizzes?.items?.filter((q) => q.status === 'draft').length || 0;

  return (
    <div className={styles.pageContainer}>
      {/* Dashboard Page Header Bar */}
      <div className={styles.headerBar}>
        <div className={styles.titleArea}>
          <h1 className={styles.pageTitle}>Dashboard</h1>
          <p className={styles.pageSubtitle}>
            {isCreatorOrAdmin
              ? 'Assessment studio, version staging, and classroom evaluations.'
              : 'Explore published quizzes, launch assessment sessions, and track your history.'}
          </p>
        </div>

        <div className={styles.headerActions}>
          {isCreatorOrAdmin ? (
            <Link to="/quizzes/new">
              <Button variant="primary">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ marginRight: 6 }}
                  aria-hidden="true"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Create Quiz
              </Button>
            </Link>
          ) : (
            <Link to="/attempts">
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
                  <path d="M12 8v4l3 3M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
                Past Attempts
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Primary KPI Metrics Band (references/app-screens.md §5) */}
      {isCreatorOrAdmin ? (
        <div className={styles.kpiStrip}>
          <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Total Quizzes</span>
            <span className={styles.kpiValue}>{totalQuizzes}</span>
            <span className={styles.kpiSubtext}>Assessments in your workspace</span>
          </div>

          <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Published</span>
            <span className={`${styles.kpiValue} ${styles.kpiValuePublished}`}>
              {publishedQuizzes}
            </span>
            <span className={styles.kpiSubtext}>Live & active for learners</span>
          </div>

          <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Active Drafts</span>
            <span className={`${styles.kpiValue} ${styles.kpiValueDraft}`}>
              {draftQuizzes}
            </span>
            <span className={styles.kpiSubtext}>Unpublished staging versions</span>
          </div>
        </div>
      ) : (
        <div className={styles.kpiStrip}>
          <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Available Assessments</span>
            <span className={`${styles.kpiValue} ${styles.kpiValueDraft}`}>
              {publishedQuizzesData?.total ?? 0}
            </span>
            <span className={styles.kpiSubtext}>Published quizzes in current catalog</span>
          </div>

          <div className={styles.kpiCard}>
            <span className={styles.kpiLabel}>Evaluation Center</span>
            <div style={{ marginTop: 6 }}>
              <Link to="/attempts">
                <Button variant="outline" size="sm">
                  View Assessment History
                </Button>
              </Link>
            </div>
            <span className={styles.kpiSubtext} style={{ marginTop: 4 }}>
              Inspect your score reports and past attempts
            </span>
          </div>
        </div>
      )}

      <PwaInstallBanner />

      {/* Join Quiz / Quick Access Box */}
      <div className={styles.joinCard}>
        <div className={styles.joinHeader}>
          <h2 className={styles.joinTitle}>Join Assessment Session</h2>
          <p className={styles.joinSubtitle}>
            Paste a shared taker link, Quiz ID, or Version ID to access an assessment directly.
          </p>
        </div>

        <form onSubmit={handleJoinQuiz} className={styles.joinForm}>
          <div className={styles.joinInputRow}>
            <div className={styles.joinInputWrapper}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={styles.joinInputIcon}
                aria-hidden="true"
              >
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
              <input
                id="quiz-link-input"
                className={styles.joinInput}
                placeholder="e.g., /q/shareCode, /quizzes/quizId/versions/versionId, or share code"
                value={quizInput}
                onChange={(e) => {
                  setQuizInput(e.target.value);
                  if (inputError) setInputError(null);
                }}
              />
            </div>
            <Button type="submit" variant="primary" className={styles.joinButton}>
              Open Quiz
            </Button>
          </div>

          {inputError && (
            <span className={styles.joinErrorText} role="alert">
              {inputError}
            </span>
          )}
        </form>
      </div>

      {/* Structured Content Area: Creator Quizzes vs Learner Catalog */}
      {isCreatorOrAdmin ? (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleBlock}>
              <h2 className={styles.sectionTitle}>Recent Assessments</h2>
              <p className={styles.sectionSubtitle}>
                Recently updated quizzes created in your workspace
              </p>
            </div>
            <Link to="/quizzes">
              <Button variant="outline" size="sm">
                <span>View all quizzes</span>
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

          {creatorQuizzes?.items && creatorQuizzes.items.length > 0 ? (
            <div className={styles.tableWrapper}>
              <table className={styles.dataTable}>
                <thead>
                  <tr>
                    <th>Assessment</th>
                    <th>Status</th>
                    <th>Versions</th>
                    <th className={styles.thRight}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {creatorQuizzes.items.slice(0, 5).map((quiz) => (
                    <tr key={quiz.id} className={styles.tableRow}>
                      <td className={styles.assessmentCol}>
                        <Link to={`/quizzes/${quiz.id}`} className={styles.assessmentTitleLink}>
                          {quiz.title}
                        </Link>
                        <div className={styles.assessmentDescription}>
                          {quiz.description || 'No description provided'}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`${styles.statusPill} ${
                            quiz.status === 'published'
                              ? styles.badgeSuccess
                              : styles.badgeNeutral
                          }`}
                        >
                          {quiz.status === 'published' ? 'Published' : 'Draft'}
                        </span>
                      </td>

                      <td>
                        <span className={styles.formatText}>
                          {quiz.publishedVersionsCount ?? 0} published version
                          {(quiz.publishedVersionsCount ?? 0) !== 1 ? 's' : ''}
                        </span>
                      </td>

                      <td className={styles.actionsCol}>
                        <Link to={`/quizzes/${quiz.id}`}>
                          <Button variant="outline" size="sm">
                            Manage
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={styles.emptyBlock}>
              <h3 className={styles.emptyTitle}>No quizzes yet</h3>
              <p className={styles.emptySubtitle}>
                Create your first quiz to start building your assessment and question bank.
              </p>
              <Link to="/quizzes/new">
                <Button variant="primary" size="sm">
                  Create Quiz
                </Button>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleBlock}>
              <h2 className={styles.sectionTitle}>Published Assessment Catalog</h2>
              <p className={styles.sectionSubtitle}>
                Browse available assessments, inspect requirements, and start your attempt.
              </p>
            </div>
            <Link to="/attempts">
              <Button variant="outline" size="sm">
                View Past Attempts
              </Button>
            </Link>
          </div>

          {/* Catalog Filter and Search Toolbar */}
          <div className={styles.catalogToolbar}>
            <div className={styles.searchBox}>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={styles.searchIcon}
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                id="learner-search-input"
                className={styles.searchInput}
                placeholder="Search by quiz title or description..."
                value={learnerSearch}
                onChange={(e) => {
                  setLearnerSearch(e.target.value);
                  setLearnerPage(1);
                }}
              />
              {learnerSearch && (
                <button
                  type="button"
                  className={styles.clearSearchButton}
                  onClick={() => {
                    setLearnerSearch('');
                    setLearnerPage(1);
                  }}
                  aria-label="Clear search query"
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              )}
            </div>

            {/* Timing filter segmented control */}
            <div className={styles.timingTrack}>
              <span className={styles.timingLabel}>Timing:</span>
              <button
                type="button"
                className={`${styles.timingTab} ${
                  learnerTiming === 'all' ? styles.timingTabActive : ''
                }`}
                onClick={() => {
                  setLearnerTiming('all');
                  setLearnerPage(1);
                }}
              >
                All
              </button>
              <button
                type="button"
                className={`${styles.timingTab} ${
                  learnerTiming === 'timed' ? styles.timingTabActive : ''
                }`}
                onClick={() => {
                  setLearnerTiming('timed');
                  setLearnerPage(1);
                }}
              >
                Timed
              </button>
              <button
                type="button"
                className={`${styles.timingTab} ${
                  learnerTiming === 'untimed' ? styles.timingTabActive : ''
                }`}
                onClick={() => {
                  setLearnerTiming('untimed');
                  setLearnerPage(1);
                }}
              >
                Untimed
              </button>
            </div>
          </div>

          {/* Published Catalog Table or Feedback States */}
          {isPublishedLoading ? (
            <div style={{ padding: '48px 24px', display: 'flex', justifyContent: 'center' }}>
              <LoadingSpinner message="Loading available assessments..." />
            </div>
          ) : isPublishedError ? (
            <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Alert variant="danger" title="Unable to Load Assessments">
                {publishedError instanceof Error
                  ? publishedError.message
                  : 'An error occurred while loading the quiz catalog.'}
              </Alert>
              <div>
                <Button variant="outline" size="sm" onClick={() => refetchPublished()}>
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ marginRight: 6 }}
                    aria-hidden="true"
                  >
                    <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
                  </svg>
                  Retry Loading
                </Button>
              </div>
            </div>
          ) : publishedQuizzesData?.items && publishedQuizzesData.items.length > 0 ? (
            <>
              <div className={styles.tableWrapper}>
                <table className={styles.dataTable}>
                  <thead>
                    <tr>
                      <th>Assessment Title & Details</th>
                      <th>Questions & Marks</th>
                      <th>Duration</th>
                      <th className={styles.thRight}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {publishedQuizzesData.items.map((quiz) => (
                      <tr key={quiz.id} className={styles.tableRow}>
                        <td className={styles.assessmentCol}>
                          <div className={styles.assessmentTitleRow}>
                            <span className={styles.assessmentTitleLink}>{quiz.title}</span>
                            <span className={`${styles.statusPill} ${styles.badgeBrand}`}>
                              v{quiz.latestPublishedVersionNumber}
                            </span>
                          </div>
                          <div className={styles.assessmentDescription}>
                            {quiz.description || 'No description provided.'}
                          </div>
                        </td>

                        <td>
                          <div className={styles.formatText}>
                            {quiz.totalQuestions} question{quiz.totalQuestions !== 1 ? 's' : ''}
                          </div>
                          <div className={styles.formatMarksSub}>
                            {quiz.totalMarks} total mark{quiz.totalMarks !== 1 ? 's' : ''}
                          </div>
                        </td>

                        <td>
                          {quiz.timeLimitSeconds ? (
                            <span className={`${styles.statusPill} ${styles.badgeBrand}`}>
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
                              <span>{Math.floor(quiz.timeLimitSeconds / 60)} mins</span>
                            </span>
                          ) : (
                            <span className={`${styles.statusPill} ${styles.badgeNeutral}`}>
                              Untimed
                            </span>
                          )}
                        </td>

                        <td className={styles.actionsCol}>
                          <Link to={`/quizzes/${quiz.id}/take`}>
                            <Button variant="primary" size="sm">
                              Start Assessment
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination Bar */}
              <div className={styles.paginationBar}>
                <div className={styles.paginationRange}>
                  Showing{' '}
                  <strong>
                    {(publishedQuizzesData.page - 1) * publishedQuizzesData.limit + 1}
                  </strong>{' '}
                  to{' '}
                  <strong>
                    {Math.min(
                      publishedQuizzesData.page * publishedQuizzesData.limit,
                      publishedQuizzesData.total,
                    )}
                  </strong>{' '}
                  of <strong>{publishedQuizzesData.total}</strong> assessments
                </div>

                <div className={styles.paginationControls}>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setLearnerPage((p) => Math.max(1, p - 1))}
                    disabled={publishedQuizzesData.page <= 1}
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{ marginRight: 4 }}
                      aria-hidden="true"
                    >
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                    Previous
                  </Button>

                  <span className={styles.pageIndicator}>
                    Page {publishedQuizzesData.page} of{' '}
                    {publishedQuizzesData.totalPages || 1}
                  </span>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setLearnerPage((p) => p + 1)}
                    disabled={publishedQuizzesData.page >= (publishedQuizzesData.totalPages || 1)}
                  >
                    Next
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
                </div>
              </div>
            </>
          ) : (
            <div className={styles.emptyBlock}>
              {learnerSearch || learnerTiming !== 'all' ? (
                <>
                  <h3 className={styles.emptyTitle}>No matching assessments found</h3>
                  <p className={styles.emptySubtitle}>
                    No assessments match your current search query or timing filter. Try
                    clearing filters to view the full catalog.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLearnerSearch('');
                      setLearnerTiming('all');
                      setLearnerPage(1);
                    }}
                  >
                    Clear Search & Filters
                  </Button>
                </>
              ) : (
                <>
                  <h3 className={styles.emptyTitle}>No published assessments</h3>
                  <p className={styles.emptySubtitle}>
                    There are no published quizzes available in the catalog yet.
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
