import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { useJoinLiveSession, useLivePinLookup } from '../hooks/use-live-session';
import { InquiziaLogo } from '@/components/brand/InquiziaLogo';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import {
  formatLivePin,
  sanitizePinInput,
  saveLivePlayerSession,
} from '@/lib/utils/live';
import styles from './LiveJoinPage.module.css';

export const LiveJoinPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [pinCode, setPinCode] = useState(() =>
    sanitizePinInput(searchParams.get('pin') || ''),
  );
  const [displayName, setDisplayName] = useState(() => user?.username || '');
  const [formError, setFormError] = useState<string | null>(null);

  const {
    data: sessionPreview,
    isLoading: isLookingUp,
    error: lookupError,
  } = useLivePinLookup(pinCode);
  const joinMutation = useJoinLiveSession();

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (pinCode.length !== 6) {
      setFormError('Enter the 6-digit Live PIN shown on your teacher screen.');
      return;
    }

    const cleanName = displayName.trim();
    if (!cleanName) {
      setFormError('Enter your name so your teacher can recognize you on the leaderboard.');
      return;
    }

    try {
      const joined = await joinMutation.mutateAsync({
        pinCode,
        displayName: cleanName,
        userId: user?.userId,
      });

      saveLivePlayerSession({
        sessionId: joined.sessionId,
        participantId: joined.participantId,
        participantToken: joined.participantToken,
        displayName: joined.displayName,
        pinCode: joined.pinCode,
      });

      navigate(`/live/play/${joined.sessionId}`, { replace: true });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to join live classroom. Check your PIN.',
      );
    }
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.brandRow}>
            <InquiziaLogo size={24} showWordmark />
            <span className={styles.livePill}>
              <span className={styles.liveDot} aria-hidden="true" />
              Live Classroom
            </span>
          </div>
          <h1 className={styles.title}>Join a Live Quiz</h1>
          <p className={styles.subtitle}>
            Enter the 6-digit PIN from your teacher&apos;s screen to answer live from your phone.
          </p>
        </div>

        <div className={styles.body}>
          <form onSubmit={handleJoin} className={styles.form}>
            {formError && <Alert variant="danger">{formError}</Alert>}

            <div>
              <label htmlFor="live-pin-input" className={styles.pinLabel}>
                6-digit session PIN
              </label>
              <input
                id="live-pin-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                className={styles.pinInput}
                placeholder="000 000"
                value={formatLivePin(pinCode)}
                onChange={(e) => {
                  setPinCode(sanitizePinInput(e.target.value));
                  setFormError(null);
                }}
                disabled={joinMutation.isPending}
                autoFocus
              />
            </div>

            {pinCode.length === 6 && isLookingUp && (
              <div className={styles.footerRow}>Checking live session...</div>
            )}

            {pinCode.length === 6 && lookupError && (
              <Alert variant="warning">
                No active live session found for PIN {formatLivePin(pinCode)}. Double-check with your teacher.
              </Alert>
            )}

            {sessionPreview && (
              <div className={styles.previewBox}>
                <span className={styles.previewTitle}>{sessionPreview.quizTitle}</span>
                <span className={styles.previewMeta}>
                  {sessionPreview.mode === 'classic_live' ? 'Classic Live' : 'Teacher-Paced'} ·{' '}
                  {sessionPreview.participantCount}{' '}
                  {sessionPreview.participantCount === 1 ? 'student' : 'students'} joined ·{' '}
                  {sessionPreview.status === 'active' ? 'In Progress' : 'Lobby Open'}
                </span>
              </div>
            )}

            <Input
              label="Your Name *"
              id="live-display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              maxLength={80}
              required
              disabled={joinMutation.isPending}
            />

            <Button
              type="submit"
              variant="primary"
              className={styles.submitBtn}
              isLoading={joinMutation.isPending}
              disabled={pinCode.length !== 6 || Boolean(lookupError)}
            >
              Join Live Classroom
            </Button>
          </form>

          <div className={styles.footerRow}>
            {user ? (
              <Link to="/dashboard" className={styles.footerLink}>
                Back to Dashboard
              </Link>
            ) : (
              <>
                Teacher or student with an account?{' '}
                <Link to="/login" className={styles.footerLink}>
                  Sign in
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveJoinPage;
