import React, { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  useLiveHostActions,
  useLiveHostState,
  useLiveSocketSync,
} from '../hooks/use-live-session';
import { Badge } from '@/components/ui/Badge/Badge';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { MathText } from '@/components/ui/MathText/MathText';
import {
  formatLiveInviteWhatsApp,
  formatLivePin,
  getPodiumTopThree,
} from '@/lib/utils/live';
import { buildWhatsAppShareUrl } from '@/lib/utils/whatsapp';
import styles from './LiveHostConsolePage.module.css';

export const LiveHostConsolePage: React.FC = () => {
  const { sessionId = '' } = useParams<{ sessionId: string }>();
  const queryClient = useQueryClient();

  const [showLeaderboardPanel, setShowLeaderboardPanel] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleSync = useCallback(() => {
    if (!sessionId) return;
    void queryClient.invalidateQueries({ queryKey: ['live-host', sessionId] });
  }, [queryClient, sessionId]);

  const { isConnected } = useLiveSocketSync({
    sessionId,
    role: 'host',
    onSync: handleSync,
  });

  const { data: state, isLoading, error, refetch } = useLiveHostState(sessionId, isConnected);
  const actions = useLiveHostActions(sessionId);

  if (isLoading) {
    return <LoadingSpinner message="Opening live classroom console..." />;
  }

  if (error || !state) {
    return (
      <div className={styles.page}>
        <Alert variant="danger">
          {(error as Error)?.message || 'Live classroom session could not be loaded.'}
        </Alert>
        <div>
          <Link to="/quizzes">
            <Button variant="outline">Back to Quizzes</Button>
          </Link>
        </div>
      </div>
    );
  }

  const joinUrl = `${window.location.origin}/live?pin=${state.pinCode}`;
  const whatsappInviteUrl = buildWhatsAppShareUrl(
    null,
    formatLiveInviteWhatsApp({
      quizTitle: state.quizTitle,
      pinCode: state.pinCode,
      joinUrl,
    }),
  );

  const copyJoinLink = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const podium = getPodiumTopThree(state.leaderboard);
  const isLastQuestion =
    state.currentQuestion !== null &&
    state.currentQuestion.index + 1 >= state.totalQuestions;

  return (
    <div className={styles.page}>
      {/* Top Bar */}
      <header className={styles.topBar}>
        <div className={styles.titleGroup}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{state.quizTitle}</h1>
            <Badge
              variant={
                state.status === 'active'
                  ? 'success'
                  : state.status === 'lobby'
                    ? 'brand'
                    : 'neutral'
              }
              size="sm"
            >
              {state.status === 'lobby'
                ? 'Lobby Open'
                : state.status === 'active'
                  ? 'Live Now'
                  : 'Finished'}
            </Badge>
            <Badge variant="neutral" size="sm">
              {state.mode === 'classic_live' ? 'Classic Live' : 'Teacher-Paced'}
            </Badge>
            <Badge variant={isConnected ? 'success' : 'warning'} size="sm">
              {isConnected ? 'Real-Time Connected' : 'Syncing...'}
            </Badge>
          </div>
        </div>

        <div className={styles.topActions}>
          {state.status === 'active' && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowLeaderboardPanel((prev) => !prev)}
              >
                {showLeaderboardPanel ? 'Hide Leaderboard' : 'Show Leaderboard'}
              </Button>
              <Button
                variant="danger"
                size="sm"
                isLoading={actions.end.isPending}
                onClick={() => {
                  if (!window.confirm('End this live session now and display the final podium?')) {
                    return;
                  }
                  actions.end.mutate();
                }}
              >
                End Session
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" onClick={() => void refetch()}>
            Refresh
          </Button>
          <Link to={`/quizzes/${state.quizId}`}>
            <Button variant="ghost" size="sm">
              Quiz Studio
            </Button>
          </Link>
        </div>
      </header>

      {/* PIN Join Banner (Visible in Lobby & Active for Late Joiners) */}
      {state.status !== 'finished' && (
        <section className={styles.pinBanner} aria-label="Student Join Instructions">
          <div>
            <div className={styles.pinLabel}>Students Join at {window.location.host}/live</div>
            <div className={styles.pinBig}>{formatLivePin(state.pinCode)}</div>
            <div className={styles.joinUrlText}>{joinUrl}</div>
          </div>

          <div className={styles.pinActions}>
            <Button variant="outline" size="sm" onClick={() => void copyJoinLink()}>
              {copiedLink ? 'Join Link Copied' : 'Copy Join Link'}
            </Button>
            <a
              href={whatsappInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.whatsappLink}
            >
              Share PIN on WhatsApp
            </a>
            {state.status === 'lobby' && (
              <Button
                variant="primary"
                isLoading={actions.start.isPending}
                onClick={() => actions.start.mutate()}
              >
                Start Live Quiz ({state.participantCount})
              </Button>
            )}
          </div>
        </section>
      )}

      {/* LOBBY VIEW */}
      {state.status === 'lobby' && (
        <section className={styles.lobbyCard} aria-labelledby="lobby-students-title">
          <div className={styles.lobbyHeader}>
            <h2 id="lobby-students-title" className={styles.sectionTitle}>
              Waiting Room ({state.participantCount} joined · {state.connectedCount} online)
            </h2>
            <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
              {state.totalQuestions} questions ready
            </span>
          </div>

          {state.participants.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
              Waiting for students to join with PIN <strong>{formatLivePin(state.pinCode)}</strong>. Share the link above in your classroom or batch WhatsApp group.
            </p>
          ) : (
            <div className={styles.chipsGrid}>
              {state.participants.map((p) => (
                <div key={p.participantId} className={styles.participantChip}>
                  <span
                    className={p.isConnected ? styles.dotOnline : styles.dotOffline}
                    aria-hidden="true"
                  />
                  <span>{p.displayName}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ACTIVE GAMEPLAY VIEW */}
      {state.status === 'active' && (
        <div className={styles.activeGrid}>
          {/* Left: Current Question & Option Accuracy Bars (Teacher-Paced) or Live Progress (Classic Live) */}
          <div className={styles.questionStage}>
            {state.mode === 'teacher_paced' && state.currentQuestion ? (
              <>
                <div className={styles.stageMeta}>
                  <Badge variant="brand" size="sm">
                    Question {state.currentQuestion.index + 1} of {state.currentQuestion.totalQuestions}
                  </Badge>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <Badge variant="neutral" size="sm">
                      {state.currentQuestion.totalResponses} / {state.participantCount} Answered
                    </Badge>
                    <Badge
                      variant={
                        state.currentQuestion.accuracyPct >= 70
                          ? 'success'
                          : state.currentQuestion.accuracyPct >= 40
                            ? 'warning'
                            : 'danger'
                      }
                      size="sm"
                    >
                      {state.currentQuestion.accuracyPct}% Class Accuracy
                    </Badge>
                  </div>
                </div>

                <h2 className={styles.questionText}>
                  <MathText text={state.currentQuestion.text} />
                </h2>

                <div className={styles.optionBars}>
                  {state.currentQuestion.options.map((opt, idx) => {
                    const denom = Math.max(1, state.currentQuestion!.totalResponses);
                    const pct = Math.round((opt.responseCount / denom) * 100);
                    const highlightCorrect =
                      state.currentQuestion!.revealed && opt.isCorrect;

                    return (
                      <div
                        key={opt.id}
                        className={`${styles.optionBarRow} ${
                          highlightCorrect ? styles.optionBarCorrect : ''
                        }`}
                      >
                        <div className={styles.optionBarTop}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong>{String.fromCharCode(65 + idx)}.</strong>
                            <MathText text={opt.text} />
                            {highlightCorrect && (
                              <Badge variant="success" size="sm">
                                Correct Answer
                              </Badge>
                            )}
                          </div>
                          <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                            {opt.responseCount} ({pct}%)
                          </span>
                        </div>
                        <div className={styles.optionTrack}>
                          <div
                            className={
                              highlightCorrect
                                ? styles.optionFillCorrect
                                : styles.optionFill
                            }
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className={styles.controlFooter}>
                  <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)' }}>
                    {state.currentQuestion.revealed
                      ? 'Answer revealed to class. Advance when ready.'
                      : 'Students are answering on their devices.'}
                  </span>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    {!state.currentQuestion.revealed && (
                      <Button
                        variant="outline"
                        isLoading={actions.reveal.isPending}
                        onClick={() => actions.reveal.mutate()}
                      >
                        Reveal Answer
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      isLoading={actions.next.isPending}
                      onClick={() => actions.next.mutate()}
                    >
                      {isLastQuestion ? 'Finish & Show Podium' : 'Next Question'}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className={styles.stageMeta}>
                  <h2 className={styles.sectionTitle}>Classic Live — Question Accuracy Matrix</h2>
                  <Badge variant="brand" size="sm">
                    {state.participantCount} Active Students
                  </Badge>
                </div>
                <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                  Students are moving through all {state.totalQuestions} questions at their own pace. End the session once the class wraps up.
                </p>
                <div style={{ overflowX: 'auto' }}>
                  <table className={styles.breakdownTable}>
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Question</th>
                        <th>Responses</th>
                        <th>Accuracy</th>
                      </tr>
                    </thead>
                    <tbody>
                      {state.questionBreakdown.map((q) => (
                        <tr key={q.questionId}>
                          <td>Q{q.index + 1}</td>
                          <td>
                            <MathText text={q.text} />
                          </td>
                          <td>{q.totalResponses}</td>
                          <td>
                            <Badge
                              size="sm"
                              variant={
                                q.accuracyPct >= 70
                                  ? 'success'
                                  : q.accuracyPct >= 40
                                    ? 'warning'
                                    : 'danger'
                              }
                            >
                              {q.accuracyPct}%
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Right: Live Leaderboard */}
          {showLeaderboardPanel && (
            <aside className={styles.leaderboardCard} aria-label="Live Leaderboard">
              <div className={styles.leaderboardHeader}>
                <h2 className={styles.sectionTitle}>Live Leaderboard</h2>
                <Badge variant="neutral" size="sm">
                  Top {Math.min(15, state.leaderboard.length)}
                </Badge>
              </div>
              {state.leaderboard.length === 0 ? (
                <p style={{ padding: '18px', margin: 0, fontSize: '0.84rem', color: 'var(--color-text-muted)' }}>
                  Scores will appear as students answer.
                </p>
              ) : (
                <div className={styles.leaderboardList}>
                  {state.leaderboard.slice(0, 15).map((row) => (
                    <div key={row.participantId} className={styles.leaderboardRow}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                        <span className={styles.rankBadge}>{row.rank}</span>
                        <div>
                          <div style={{ fontWeight: 650, color: 'var(--color-text-primary)' }}>
                            {row.displayName}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                            {row.correctCount} correct{row.streak > 1 ? ` · Streak x${row.streak}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className={styles.scoreVal}>
                        {row.score.toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          )}
        </div>
      )}

      {/* FINISHED VIEW: Podium + Full Standings + Per-Question Accuracy */}
      {state.status === 'finished' && (
        <>
          {podium.length > 0 && (
            <section className={styles.podiumGrid} aria-label="Top 3 Podium">
              {podium.map((entry) => (
                <div
                  key={entry.participantId}
                  className={`${styles.podiumCard} ${
                    entry.rank === 1 ? styles.podiumFirst : ''
                  }`}
                >
                  <span className={styles.podiumRank}>
                    {entry.rank === 1 ? '1st Place' : entry.rank === 2 ? '2nd Place' : '3rd Place'}
                  </span>
                  <span className={styles.podiumName}>{entry.displayName}</span>
                  <span className={styles.podiumScore}>
                    {entry.score.toLocaleString('en-IN')} pts
                  </span>
                  <span style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                    {entry.correctCount} / {state.totalQuestions} correct · Best streak x{entry.bestStreak}
                  </span>
                </div>
              ))}
            </section>
          )}

          <div className={styles.activeGrid}>
            <section className={styles.leaderboardCard}>
              <div className={styles.leaderboardHeader}>
                <h2 className={styles.sectionTitle}>Question-by-Question Class Accuracy</h2>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className={styles.breakdownTable}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Question</th>
                      <th>Answered</th>
                      <th>Correct</th>
                      <th>Accuracy</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.questionBreakdown.map((q) => (
                      <tr key={q.questionId}>
                        <td>Q{q.index + 1}</td>
                        <td>
                          <MathText text={q.text} />
                        </td>
                        <td>{q.totalResponses}</td>
                        <td>{q.correctResponses}</td>
                        <td>
                          <Badge
                            size="sm"
                            variant={
                              q.accuracyPct >= 70
                                ? 'success'
                                : q.accuracyPct >= 40
                                  ? 'warning'
                                  : 'danger'
                            }
                          >
                            {q.accuracyPct}%
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={styles.leaderboardCard}>
              <div className={styles.leaderboardHeader}>
                <h2 className={styles.sectionTitle}>
                  Final Standings ({state.leaderboard.length})
                </h2>
              </div>
              <div className={styles.leaderboardList}>
                {state.leaderboard.map((row) => (
                  <div key={row.participantId} className={styles.leaderboardRow}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span className={styles.rankBadge}>{row.rank}</span>
                      <div>
                        <div style={{ fontWeight: 650 }}>{row.displayName}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                          {row.correctCount} correct · {row.wrongCount} wrong
                        </div>
                      </div>
                    </div>
                    <span className={styles.scoreVal}>{row.score.toLocaleString('en-IN')} pts</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default LiveHostConsolePage;
