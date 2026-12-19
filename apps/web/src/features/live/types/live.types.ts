export type LiveSessionMode = 'teacher_paced' | 'classic_live';
export type LiveSessionStatus = 'lobby' | 'active' | 'finished';

export interface LiveLeaderboardEntry {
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

export interface LiveHostOption {
  id: string;
  text: string;
  order: number;
  isCorrect: boolean;
  responseCount: number;
}

export interface LiveHostQuestion {
  id: string;
  index: number;
  totalQuestions: number;
  text: string;
  questionType: string;
  marks: number;
  revealed: boolean;
  totalResponses: number;
  correctResponses: number;
  accuracyPct: number;
  options: LiveHostOption[];
}

export interface LiveQuestionBreakdown {
  questionId: string;
  index: number;
  text: string;
  totalResponses: number;
  correctResponses: number;
  accuracyPct: number;
}

export interface LiveHostState {
  sessionId: string;
  pinCode: string;
  quizId: string;
  quizVersionId: string;
  quizTitle: string;
  mode: LiveSessionMode;
  status: LiveSessionStatus;
  currentQuestionIndex: number;
  totalQuestions: number;
  questionStartedAt: string | null;
  questionRevealed: boolean;
  settings: {
    questionTimeSeconds?: number;
    speedBonusEnabled?: boolean;
    showLeaderboard?: boolean;
  };
  startedAt: string | null;
  endedAt: string | null;
  participantCount: number;
  connectedCount: number;
  participants: Array<{
    participantId: string;
    displayName: string;
    score: number;
    correctCount: number;
    wrongCount: number;
    streak: number;
    isConnected: boolean;
  }>;
  leaderboard: LiveLeaderboardEntry[];
  currentQuestion: LiveHostQuestion | null;
  questionBreakdown: LiveQuestionBreakdown[];
}

export interface LivePinLookupResponse {
  sessionId: string;
  pinCode: string;
  quizTitle: string;
  mode: LiveSessionMode;
  status: LiveSessionStatus;
  participantCount: number;
}

export interface LiveJoinResponse {
  sessionId: string;
  pinCode: string;
  quizTitle: string;
  mode: LiveSessionMode;
  status: LiveSessionStatus;
  participantId: string;
  participantToken: string;
  displayName: string;
}

export interface LivePlayerOption {
  id: string;
  text: string;
  order: number;
}

export interface LivePlayerQuestion {
  id: string;
  index: number;
  totalQuestions: number;
  text: string;
  questionType: string;
  marks: number;
  options: LivePlayerOption[];
  revealed: boolean;
  correctOptionIds: string[] | null;
}

export interface LivePlayerState {
  sessionId: string;
  pinCode: string;
  quizTitle: string;
  mode: LiveSessionMode;
  status: LiveSessionStatus;
  questionStartedAt: string | null;
  questionTimeSeconds: number;
  totalQuestions: number;
  playerCompletedAll: boolean;
  player: {
    participantId: string;
    displayName: string;
    score: number;
    correctCount: number;
    wrongCount: number;
    streak: number;
    bestStreak: number;
    rank: number;
    totalParticipants: number;
  };
  currentQuestion: LivePlayerQuestion | null;
  myResponse: {
    selectedOptionIds: string[];
    isCorrect: boolean;
    pointsAwarded: number;
    correctOptionIds: string[];
  } | null;
  leaderboard: LiveLeaderboardEntry[];
}

export interface CreateLiveSessionRequest {
  quizId: string;
  quizVersionId?: string;
  mode?: LiveSessionMode;
  questionTimeSeconds?: number;
  speedBonusEnabled?: boolean;
  showLeaderboard?: boolean;
}

export interface SubmitLiveAnswerResponse {
  alreadyAnswered: boolean;
  isCorrect: boolean;
  pointsAwarded: number;
  newScore: number;
  streak: number;
  correctOptionIds: string[];
  nextQuestionIndex: number;
}
