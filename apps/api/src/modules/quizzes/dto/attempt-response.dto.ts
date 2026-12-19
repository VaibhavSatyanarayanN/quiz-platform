import { AttemptStatus } from '../enums/attempt-status.enum.js';
import { QuestionType } from '../enums/question-type.enum.js';

export class StartAttemptResponseDto {
  id: string;
  attemptId: string;
  quizId: string;
  quizVersionId: string;
  version: number;
  quizTitle: string;
  status: AttemptStatus;
  startedAt: Date;
  expiresAt: Date | null;
  remainingTimeSeconds: number | null;
  totalQuestions: number;
  totalMarks: number;
  resumed: boolean;
}

export class AttemptOptionResponseDto {
  id: string;
  text: string;
  order: number;
}

export class AttemptQuestionResponseDto {
  id: string;
  text: string;
  questionType: QuestionType;
  order: number;
  marks: number;
  negativeMarks?: number;
  questionConfig?: Record<string, unknown> | null;
  passageId?: string | null;
  options: AttemptOptionResponseDto[];
  selectedOptionIds: string[];
  responsePayload?: Record<string, unknown> | null;
  isAnswered?: boolean;
}

export class AttemptResponseDto {
  id?: string;
  attemptId: string;

  quizId: string;
  quizVersionId: string;
  version?: number;
  quizTitle?: string;

  status: AttemptStatus;

  startedAt: Date;
  expiresAt: Date | null;
  submittedAt: Date | null;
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

  questions: AttemptQuestionResponseDto[];
}
