export function sanitizePinInput(raw: string): string {
  return (raw || '').replace(/\D/g, '').slice(0, 6);
}

export function formatLivePin(pinCode: string): string {
  const digits = sanitizePinInput(pinCode);
  if (digits.length <= 3) return digits;
  return `${digits.slice(0, 3)} ${digits.slice(3)}`;
}

export interface PodiumRow {
  rank: number;
  participantId: string;
  displayName: string;
  score: number;
  correctCount: number;
  wrongCount: number;
  bestStreak: number;
}

export function getPodiumTopThree<T extends PodiumRow>(leaderboard: T[]): T[] {
  return [...leaderboard]
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 3);
}

export function formatLiveInviteWhatsApp(params: {
  quizTitle: string;
  pinCode: string;
  joinUrl: string;
}): string {
  return [
    `Inquizia AI Live Quiz`,
    `Quiz: ${params.quizTitle}`,
    `Join PIN: ${formatLivePin(params.pinCode)}`,
    `Tap to join: ${params.joinUrl}`,
  ].join('\n');
}

export function formatLiveResultWhatsApp(params: {
  displayName: string;
  quizTitle: string;
  rank: number;
  totalParticipants: number;
  score: number;
  correctCount: number;
  totalQuestions: number;
}): string {
  return [
    `Inquizia AI Live Quiz Score`,
    `Student: ${params.displayName}`,
    `Quiz: ${params.quizTitle}`,
    `Rank: #${params.rank} of ${params.totalParticipants}`,
    `Score: ${params.score.toLocaleString('en-IN')} pts (${params.correctCount}/${params.totalQuestions} correct)`,
  ].join('\n');
}

const LIVE_TOKEN_PREFIX = 'inquizia_live_player_';

export interface StoredLivePlayerSession {
  sessionId: string;
  participantId: string;
  participantToken: string;
  displayName: string;
  pinCode: string;
}

export function saveLivePlayerSession(data: StoredLivePlayerSession): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(
      `${LIVE_TOKEN_PREFIX}${data.sessionId}`,
      JSON.stringify(data),
    );
  } catch {
    // Ignore storage quota issues on private browsing modes
  }
}

export function loadLivePlayerSession(
  sessionId: string,
): StoredLivePlayerSession | null {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(`${LIVE_TOKEN_PREFIX}${sessionId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredLivePlayerSession;
    return parsed?.participantToken ? parsed : null;
  } catch {
    return null;
  }
}
