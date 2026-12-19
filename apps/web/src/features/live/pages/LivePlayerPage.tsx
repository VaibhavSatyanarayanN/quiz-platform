import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  useLivePlayerState,
  useLiveSocketSync,
  useSubmitLiveAnswer,
} from '../hooks/use-live-session';
import { Badge } from '@/components/ui/Badge/Badge';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { MathText } from '@/components/ui/MathText/MathText';
import {
  formatLivePin,
  formatLiveResultWhatsApp,
  loadLivePlayerSession,
} from '@/lib/utils/live';
import { buildWhatsAppShareUrl } from '@/lib/utils/whatsapp';
import styles from './LivePlayerPage.module.css';

export const LivePlayerPage: React.FC = () => {
  const { sessionId = '' } = useParams<{ sessionId: string }>();
  const queryClient = useQueryClient();

  const storedSession = loadLivePlayerSession(sessionId);
  const participantToken = storedSession?.participantToken || '';

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const questionRenderedAtRef = useRef<number>(Date.now());
  const lastQuestionIdRef = useRef<string | null>(null);

  const handleSync = useCallback(() => {
    if (!sessionId || !participantToken) return;
    void queryClient.invalidateQueries({
      queryKey: ['live-player', sessionId, participantToken],
    });
  }, [queryClient, sessionId, participantToken]);

  const { isConnected } = useLiveSocketSync({
    sessionId,
    role: 'player',
    participantToken,
    onSync: handleSync,
  });

  const { data: state, isLoading, error } = useLivePlayerState(
    sessionId,
    participantToken,
    isConnected,
  );
  const submitAnswerMutation = useSubmitLiveAnswer(sessionId, participantToken);

  const currentQuestionId = state?.currentQuestion?.id ?? null;

  useEffect(() => {
    if (currentQuestionId && currentQuestionId !== lastQuestionIdRef.current) {
      lastQuestionIdRef.current = currentQuestionId;
      questionRenderedAtRef.current = Date.now();
      setSelectedIds([]);
      setSubmitError(null);
    }
  }, [currentQuestionId]);

  if (!participantToken) {
    return (
      <div className={styles.page}>
        <main className={styles.main}>
          <div className={styles.centerCard}>
            <Alert variant="warning">
              Your live session ticket was not found on this device. Re-enter the 6-digit PIN to join.
            </Alert>
            <Link to="/live" style={{ width: '100%' }}>
              <Button variant="primary" className={styles.submitMultiBtn}>
                Enter Live PIN
              </Button>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={styles.page}>
        <main className={styles.main}>
          <LoadingSpinner message="Connecting to live classroom..." />
        </main>
      </div>
    );
  }

  if (error || !state) {
    return (
      <div className={styles.page}>
        <main className={styles.main}>
          <Alert variant="danger">
            {(error as Error)?.message || 'Unable to sync live classroom session.'}
          </Alert>
          <Link to="/live">
            <Button variant="outline">Back to Join Screen</Button>
          </Link>
        </main>
      </div>
    );
  }

  const currentQ = state.currentQuestion;
  const myResponse = state.myResponse;
  const isMultiple = currentQ?.questionType === 'multiple_choice';
  const isLocked =
    Boolean(myResponse) ||
    Boolean(currentQ?.revealed) ||
    submitAnswerMutation.isPending;

  const submitSelection = (optionIds: string[]) => {
    if (!currentQ || optionIds.length === 0 || isLocked) return;
    setSubmitError(null);
    const responseTimeMs = Math.max(0, Date.now() - questionRenderedAtRef.current);

    submitAnswerMutation.mutate(
      {
        questionId: currentQ.id,
        selectedOptionIds: optionIds,
        responseTimeMs,
      },
      {
        onError: (err) => {
          setSubmitError(
            err instanceof Error ? err.message : 'Failed to submit answer. Tap to retry.',
          );
        },
      },
    );
  };

  const handleOptionTap = (optionId: string) => {
    if (isLocked) return;
    if (isMultiple) {
      setSelectedIds((prev) =>
        prev.includes(optionId)
          ? prev.filter((id) => id !== optionId)
          : [...prev, optionId],
      );
      return;
    }
    setSelectedIds([optionId]);
    submitSelection([optionId]);
  };

  const whatsappScoreUrl = buildWhatsAppShareUrl(
    null,
    formatLiveResultWhatsApp({
      displayName: state.player.displayName,
      quizTitle: state.quizTitle,
      rank: state.player.rank,
      totalParticipants: state.player.totalParticipants,
      score: state.player.score,
      correctCount: state.player.correctCount,
      totalQuestions: state.totalQuestions,
    }),
  );

  return (
    <div className={styles.page}>
      <header className={styles.topBar}>
        <div className={styles.playerIdentity}>
          <span className={styles.playerName}>{state.player.displayName}</span>
          <span className={styles.quizSub}>
            {state.quizTitle} · PIN {formatLivePin(state.pinCode)}
          </span>
        </div>

        <div className={styles.statsPills}>
          {state.player.streak > 1 && (
            <Badge variant="warning" size="sm">
              Streak x{state.player.streak}
            </Badge>
          )}
          <span className={styles.scorePill}>
            {state.player.score.toLocaleString('en-IN')} pts
          </span>
        </div>
      </header>

      <main className={styles.main}>
        {/* LOBBY WAITING SCREEN */}
        {state.status === 'lobby' && (
          <div className={styles.centerCard}>
            <Badge variant={isConnected ? 'success' : 'brand'} size="sm">
              {isConnected ? 'Connected to Lobby' : 'Connecting...'}
            </Badge>
            <h1 style={{ margin: 0, fontSize: '1.35rem', color: 'var(--color-text-primary)' }}>
              You&apos;re in, {state.player.displayName}
            </h1>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--color-text-secondary)', maxWidth: '340px' }}>
              Keep this screen open. Question 1 will appear automatically as soon as your teacher starts the session.
            </p>
          </div>
        )}

        {/* ACTIVE QUESTION PLAY SCREEN */}
        {state.status === 'active' && !state.playerCompletedAll && currentQ && (
          <div className={styles.questionCard}>
            <div className={styles.qMetaRow}>
              <Badge variant="brand" size="sm">
                Question {currentQ.index + 1} / {currentQ.totalQuestions}
              </Badge>
              <Badge variant="neutral" size="sm">
                {isMultiple ? 'Select all that apply' : `${currentQ.marks} pt`}
              </Badge>
            </div>

            <h2 className={styles.qText}>
              <MathText text={currentQ.text} />
            </h2>

            {submitError && <Alert variant="danger">{submitError}</Alert>}

            <div className={styles.optionsStack}>
              {currentQ.options.map((opt, idx) => {
                const chosenIds = myResponse?.selectedOptionIds ?? selectedIds;
                const isSelected = chosenIds.includes(opt.id);
                const correctIds = myResponse?.correctOptionIds ?? currentQ.correctOptionIds;
                const isKnownCorrect = Boolean(correctIds && correctIds.includes(opt.id));
                const isKnownWrongPick = Boolean(
                  correctIds && isSelected && !correctIds.includes(opt.id),
                );

                let extraClass = '';
                if (isKnownCorrect) {
                  extraClass = styles.optionCorrect;
                } else if (isKnownWrongPick) {
                  extraClass = styles.optionWrong;
                } else if (isSelected) {
                  extraClass = styles.optionSelected;
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isLocked}
                    onClick={() => handleOptionTap(opt.id)}
                    className={`${styles.optionBtn} ${extraClass}`}
                  >
                    <span className={styles.optLetter}>
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span style={{ flex: 1 }}>
                      <MathText text={opt.text} />
                    </span>
                  </button>
                );
              })}
            </div>

            {isMultiple && !isLocked && (
              <Button
                variant="primary"
                className={styles.submitMultiBtn}
                disabled={selectedIds.length === 0}
                isLoading={submitAnswerMutation.isPending}
                onClick={() => submitSelection(selectedIds)}
              >
                Submit Answer ({selectedIds.length} selected)
              </Button>
            )}

            {myResponse && (
              <div
                className={`${styles.feedbackBanner} ${
                  myResponse.isCorrect ? styles.feedbackCorrect : styles.feedbackWrong
                }`}
              >
                <strong>
                  {myResponse.isCorrect
                    ? `Correct! +${myResponse.pointsAwarded} pts`
                    : 'Not quite right'}
                </strong>
                <span style={{ fontSize: '0.84rem' }}>
                  {state.mode === 'teacher_paced'
                    ? 'Answer locked in. Waiting for your teacher to move to the next question.'
                    : 'Loading next question...'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* CLASSIC LIVE COMPLETED ALL QUESTIONS EARLY */}
        {state.status === 'active' && state.playerCompletedAll && (
          <div className={styles.centerCard}>
            <Badge variant="success" size="sm">
              All {state.totalQuestions} Questions Answered
            </Badge>
            <h2 style={{ margin: 0, fontSize: '1.3rem', color: 'var(--color-text-primary)' }}>
              Great work, {state.player.displayName}
            </h2>
            <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
              Waiting for the rest of the class and your teacher to close the session.
            </p>
            <div className={styles.summaryGrid}>
              <div className={styles.summaryBox}>
                <div className={styles.summaryLabel}>Rank</div>
                <div className={styles.summaryVal}>#{state.player.rank}</div>
              </div>
              <div className={styles.summaryBox}>
                <div className={styles.summaryLabel}>Score</div>
                <div className={styles.summaryVal}>{state.player.score}</div>
              </div>
              <div className={styles.summaryBox}>
                <div className={styles.summaryLabel}>Correct</div>
                <div className={styles.summaryVal}>
                  {state.player.correctCount}/{state.totalQuestions}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FINISHED SESSION SCORECARD */}
        {state.status === 'finished' && (
          <div className={styles.centerCard}>
            <Badge variant="brand" size="sm">
              Live Quiz Complete
            </Badge>
            <h1 style={{ margin: 0, fontSize: '1.5rem', color: 'var(--color-text-primary)' }}>
              Finished #{state.player.rank} of {state.player.totalParticipants}
            </h1>
            <div className={styles.summaryGrid}>
              <div className={styles.summaryBox}>
                <div className={styles.summaryLabel}>Total Score</div>
                <div className={styles.summaryVal}>
                  {state.player.score.toLocaleString('en-IN')}
                </div>
              </div>
              <div className={styles.summaryBox}>
                <div className={styles.summaryLabel}>Accuracy</div>
                <div className={styles.summaryVal}>
                  {state.player.correctCount}/{state.totalQuestions}
                </div>
              </div>
              <div className={styles.summaryBox}>
                <div className={styles.summaryLabel}>Best Streak</div>
                <div className={styles.summaryVal}>x{state.player.bestStreak}</div>
              </div>
            </div>

            <a
              href={whatsappScoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.whatsappBtn}
            >
              Share Score on WhatsApp
            </a>

            <Link to="/live" style={{ width: '100%' }}>
              <Button variant="outline" className={styles.submitMultiBtn}>
                Join Another Live Quiz
              </Button>
            </Link>
          </div>
        )}

        {/* LEADERBOARD WHEN REVEALED OR FINISHED */}
        {state.leaderboard.length > 0 && (
          <section className={styles.leaderboardCard} aria-label="Session Standings">
            <div className={styles.leaderboardHeader}>Top Standings</div>
            {state.leaderboard.map((row) => {
              const isSelf = row.participantId === state.player.participantId;
              return (
                <div
                  key={row.participantId}
                  className={`${styles.leaderboardRow} ${
                    isSelf ? styles.leaderboardRowSelf : ''
                  }`}
                >
                  <span>
                    #{row.rank} {row.displayName}
                    {isSelf ? ' (You)' : ''}
                  </span>
                  <span style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {row.score.toLocaleString('en-IN')} pts
                  </span>
                </div>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
};

export default LivePlayerPage;
