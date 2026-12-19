import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCreateLiveSession } from '../hooks/use-live-session';
import type { LiveSessionMode } from '../types/live.types';
import { Modal } from '@/components/ui/Modal/Modal';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';

interface HostLiveModalProps {
  quizId: string;
  quizTitle: string;
  quizVersionId?: string;
  isOpen: boolean;
  onClose: () => void;
}

export const HostLiveModal: React.FC<HostLiveModalProps> = ({
  quizId,
  quizTitle,
  quizVersionId,
  isOpen,
  onClose,
}) => {
  const navigate = useNavigate();
  const createLiveMutation = useCreateLiveSession();

  const [mode, setMode] = useState<LiveSessionMode>('teacher_paced');
  const [questionTimeSeconds, setQuestionTimeSeconds] = useState('30');
  const [speedBonusEnabled, setSpeedBonusEnabled] = useState(true);
  const [showLeaderboard, setShowLeaderboard] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedSeconds = Number(questionTimeSeconds);
    if (!Number.isInteger(parsedSeconds) || parsedSeconds < 10 || parsedSeconds > 300) {
      setError('Question time must be between 10 and 300 seconds.');
      return;
    }

    createLiveMutation.mutate(
      {
        quizId,
        quizVersionId,
        mode,
        questionTimeSeconds: parsedSeconds,
        speedBonusEnabled,
        showLeaderboard,
      },
      {
        onSuccess: (session) => {
          onClose();
          navigate(`/live/host/${session.sessionId}`);
        },
        onError: (err) => {
          setError(
            err instanceof Error ? err.message : 'Unable to launch live classroom session.',
          );
        },
      },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Host Live Classroom Session"
      description={`Launch a real-time 6-digit PIN session for "${quizTitle}".`}
      size="md"
    >
      <form onSubmit={handleLaunch} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {error && <Alert variant="danger">{error}</Alert>}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <button
            type="button"
            onClick={() => setMode('teacher_paced')}
            style={{
              textAlign: 'left',
              padding: '12px',
              borderRadius: '10px',
              border:
                mode === 'teacher_paced'
                  ? '2px solid var(--brand-600, #4f46e5)'
                  : '1px solid var(--color-border)',
              background:
                mode === 'teacher_paced'
                  ? 'var(--brand-50, rgba(79,70,229,0.06))'
                  : 'var(--color-surface)',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--color-text-primary)' }}>
              Teacher-Paced
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
              Advance one question at a time, review class accuracy bars together.
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('classic_live')}
            style={{
              textAlign: 'left',
              padding: '12px',
              borderRadius: '10px',
              border:
                mode === 'classic_live'
                  ? '2px solid var(--brand-600, #4f46e5)'
                  : '1px solid var(--color-border)',
              background:
                mode === 'classic_live'
                  ? 'var(--brand-50, rgba(79,70,229,0.06))'
                  : 'var(--color-surface)',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--color-text-primary)' }}>
              Classic Live
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
              Students answer at their own pace while the live leaderboard races.
            </div>
          </button>
        </div>

        <Input
          label="Speed Bonus Window (seconds per question)"
          id="live-question-seconds"
          type="number"
          min={10}
          max={300}
          value={questionTimeSeconds}
          onChange={(e) => setQuestionTimeSeconds(e.target.value)}
          disabled={createLiveMutation.isPending}
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.875rem', color: 'var(--color-text-primary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={speedBonusEnabled}
              onChange={(e) => setSpeedBonusEnabled(e.target.checked)}
            />
            <span>Award speed & streak bonus points for fast correct answers</span>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.875rem', color: 'var(--color-text-primary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showLeaderboard}
              onChange={(e) => setShowLeaderboard(e.target.checked)}
            />
            <span>Show live leaderboard to students between questions</span>
          </label>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
          <Button type="button" variant="ghost" onClick={onClose} disabled={createLiveMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={createLiveMutation.isPending}>
            Launch Live Lobby
          </Button>
        </div>
      </form>
    </Modal>
  );
};
