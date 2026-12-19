import { randomInt } from 'node:crypto';

export interface LiveScoreInput {
  isCorrect: boolean;
  marks: number;
  responseTimeMs: number;
  questionTimeSeconds: number;
  speedBonusEnabled: boolean;
  newStreak: number;
}

export interface LiveLeaderboardRow {
  rank: number;
  participantId: string;
  displayName: string;
  score: number;
  correctCount: number;
  wrongCount: number;
  streak: number;
  bestStreak: number;
  isConnected: boolean;
}

export function generateLivePinCode(): string {
  return String(randomInt(100000, 1000000));
}

export function areSelectedOptionsCorrect(
  selectedOptionIds: string[],
  correctOptionIds: string[],
): boolean {
  const uniqueSelected = Array.from(new Set(selectedOptionIds.filter(Boolean)));
  const uniqueCorrect = Array.from(new Set(correctOptionIds.filter(Boolean)));
  if (uniqueSelected.length === 0 || uniqueSelected.length !== uniqueCorrect.length) {
    return false;
  }
  const correctSet = new Set(uniqueCorrect);
  return uniqueSelected.every((id) => correctSet.has(id));
}

/**
 * Deterministic server-side live quiz scoring:
 * - Wrong answer: 0 points
 * - Correct answer: base points (marks * 100, min 100) + optional speed bonus (up to +50%) + streak bonus (up to +125)
 */
export function calculateLivePoints(input: LiveScoreInput): number {
  if (!input.isCorrect) {
    return 0;
  }

  const safeMarks = Number.isFinite(input.marks) && input.marks > 0 ? input.marks : 1;
  const basePoints = Math.max(100, Math.round(safeMarks * 100));

  let speedBonus = 0;
  if (input.speedBonusEnabled && input.questionTimeSeconds > 0) {
    const maxWindowMs = input.questionTimeSeconds * 1000;
    const clampedMs = Math.max(0, Math.min(maxWindowMs, input.responseTimeMs));
    const speedRatio = 1 - clampedMs / maxWindowMs;
    speedBonus = Math.round(basePoints * 0.5 * speedRatio);
  }

  const streakBonus =
    input.newStreak > 1 ? Math.min(input.newStreak - 1, 5) * 25 : 0;

  return basePoints + speedBonus + streakBonus;
}

export function buildLiveLeaderboard(
  participants: Array<{
    id: string;
    displayName: string;
    score: number;
    correctCount: number;
    wrongCount: number;
    streak: number;
    bestStreak: number;
    isConnected: boolean;
    joinedAt?: Date;
  }>,
  limit?: number,
): LiveLeaderboardRow[] {
  const sorted = [...participants].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    if (b.bestStreak !== a.bestStreak) return b.bestStreak - a.bestStreak;
    const timeA = a.joinedAt ? new Date(a.joinedAt).getTime() : 0;
    const timeB = b.joinedAt ? new Date(b.joinedAt).getTime() : 0;
    return timeA - timeB;
  });

  const sliced = typeof limit === 'number' ? sorted.slice(0, limit) : sorted;

  return sliced.map((p, idx) => ({
    rank: idx + 1,
    participantId: p.id,
    displayName: p.displayName,
    score: Number(p.score ?? 0),
    correctCount: Number(p.correctCount ?? 0),
    wrongCount: Number(p.wrongCount ?? 0),
    streak: Number(p.streak ?? 0),
    bestStreak: Number(p.bestStreak ?? 0),
    isConnected: Boolean(p.isConnected),
  }));
}
