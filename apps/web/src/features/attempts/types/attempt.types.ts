import type { QuestionType } from '../../quizzes/types/quiz.types.ts';
import type {
  AnswerResponsePayload,
  RichQuestionConfig,
} from '../../../lib/utils/rich-questions.ts';

export const AttemptStatus = {
  IN_PROGRESS: 'in_progress',
  SUBMITTED: 'submitted',
  EXPIRED: 'expired',
} as const;

export type AttemptStatus = (typeof AttemptStatus)[keyof typeof AttemptStatus];

export const IntegrityEventType = {
  TAB_HIDDEN: 'tab_hidden',
  WINDOW_BLUR: 'window_blur',
  FULLSCREEN_EXIT: 'fullscreen_exit',
  COPY_ATTEMPT: 'copy_attempt',
  PASTE_ATTEMPT: 'paste_attempt',
  CONTEXT_MENU: 'context_menu',
} as const;

export type IntegrityEventType =
  (typeof IntegrityEventType)[keyof typeof IntegrityEventType];

export interface RecordIntegrityEventRequest {
  eventType: IntegrityEventType;
  metadata?: Record<string, unknown>;
  occurredAt?: string;
}

export interface RecordIntegrityEventResponse {
  attemptId: string;
  status: AttemptStatus;
  tabSwitchCount: number;
  fullscreenExitCount: number;
  integrityFlagged: boolean;
  maxTabSwitches: number | null;
  autoSubmitted: boolean;
}

export type QuestionSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface QuestionPersistenceState {
  status: QuestionSaveStatus;
  selectedOptionIds: string[];
  persistedOptionIds: string[];
  requestSeq: number;
  errorMessage: string | null;
  errorCode: number | null;
  lastSavedAt: string | null;
}

export interface SaveAnswerRequest {
  optionIds?: string[];
  responsePayload?: AnswerResponsePayload | null;
}

export interface SaveAnswerResponse {
  answerId: string | null;
  attemptId: string;
  questionId: string;
  optionIds: string[];
  responsePayload?: AnswerResponsePayload | null;
  answeredAt: string | null;
}

export interface AttemptOptionResponse {
  id: string;
  text: string;
  order: number;
}

export interface AttemptQuestionResponse {
  id: string;
  text: string;
  questionType: QuestionType;
  order: number;
  marks: number;
  negativeMarks?: number;
  questionConfig?: RichQuestionConfig | null;
  passageId?: string | null;
  options: AttemptOptionResponse[];
  selectedOptionIds: string[];
  responsePayload?: AnswerResponsePayload | null;
  isAnswered?: boolean;
}

export interface StartAttemptResponse {
  id: string;
  attemptId: string;
  quizId: string;
  quizVersionId: string;
  version?: number;
  quizTitle?: string;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string | null;
  remainingTimeSeconds?: number | null;
  totalQuestions?: number;
  totalMarks?: number;
  resumed?: boolean;
}

export interface AttemptResponse {
  id?: string;
  attemptId: string;
  quizId: string;
  quizVersionId: string;
  version?: number;
  quizTitle?: string;
  status: AttemptStatus;
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
  remainingTimeSeconds: number | null;
  totalQuestions?: number;
  answeredQuestions?: number;
  unansweredQuestions?: number;
  totalMarks?: number;
  defaultNegativeMarks?: number;
  strictProctoringEnabled?: boolean;
  maxTabSwitches?: number | null;
  tabSwitchCount?: number;
  fullscreenExitCount?: number;
  integrityFlagged?: boolean;
  score: number | null;
  negativeMarksDeducted?: number | null;
  correctAnswers: number | null;
  wrongAnswers: number | null;
  unanswered: number | null;
  percentage: number | null;
  questions: AttemptQuestionResponse[];
}

export interface AttemptReviewOption {
  id: string;
  text: string;
  order: number;
  isCorrect: boolean;
}

export interface AttemptQuestionReview {
  id: string;
  text: string;
  questionType: QuestionType;
  order: number;
  marks: number;
  negativeMarks?: number;
  marksAwarded: number;
  isCorrect: boolean;
  isUnanswered: boolean;
  questionConfig?: RichQuestionConfig | null;
  responsePayload?: AnswerResponsePayload | null;
  selectedOptionIds: string[];
  correctOptionIds: string[];
  options: AttemptReviewOption[];
}

export interface AttemptResultResponse {
  attemptId: string;
  quizId: string;
  quizVersionId: string;
  quizTitle?: string;
  quizVersion?: number;
  status: AttemptStatus;
  score: number | null;
  negativeMarksDeducted?: number | null;
  totalMarks: number;
  totalScore?: number;
  correctAnswers: number | null;
  correctCount?: number;
  wrongAnswers: number | null;
  wrongCount?: number;
  unanswered: number | null;
  unansweredCount?: number;
  percentage: number | null;
  tabSwitchCount?: number;
  fullscreenExitCount?: number;
  integrityFlagged?: boolean;
  startedAt: string;
  expiresAt?: string | null;
  submittedAt: string | null;
  timeLimitSeconds?: number | null;
  elapsedSeconds?: number | null;
  questions?: AttemptQuestionReview[];
}

export interface AttemptHistoryItem {
  attemptId: string;
  quizId: string;
  quizVersionId: string;
  quizTitle?: string;
  version: number;
  status: AttemptStatus;
  score: number | null;
  totalMarks?: number;
  totalScore?: number;
  correctAnswers: number | null;
  wrongAnswers: number | null;
  unanswered: number | null;
  percentage: number | null;
  startedAt: string;
  expiresAt?: string | null;
  submittedAt: string | null;
}

export interface AttemptHistoryResponse {
  items: AttemptHistoryItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AttemptHistoryQuery {
  quizId?: string;
  page?: number;
  limit?: number;
}
