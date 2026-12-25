export const QuizStatus = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
} as const;

export type QuizStatus = (typeof QuizStatus)[keyof typeof QuizStatus];

export const QuizVersionStatus = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
} as const;

export type QuizVersionStatus = (typeof QuizVersionStatus)[keyof typeof QuizVersionStatus];

export const QuestionType = {
  SINGLE_CHOICE: 'single_choice',
  MULTIPLE_CHOICE: 'multiple_choice',
  TRUE_FALSE: 'true_false',
  CODE_SNIPPET: 'code_snippet',
  CODING: 'coding',
  FILL_IN_BLANK: 'fill_in_blank',
  ORDERING: 'ordering',
  MATCHING: 'matching',
  OPEN_ENDED: 'open_ended',
} as const;

export type QuestionType = (typeof QuestionType)[keyof typeof QuestionType];

export const DifficultyLevel = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
} as const;

export type DifficultyLevel = (typeof DifficultyLevel)[keyof typeof DifficultyLevel];

export const GenerationStatus = {
  PENDING: 'PENDING',
  PROCESSING: 'PROCESSING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const;

export type GenerationStatus = (typeof GenerationStatus)[keyof typeof GenerationStatus];

export const GenerationReviewStatus = {
  PENDING_REVIEW: 'pending_review',
  REVIEWED: 'reviewed',
  APPLIED: 'applied',
} as const;

export type GenerationReviewStatus =
  (typeof GenerationReviewStatus)[keyof typeof GenerationReviewStatus];

export interface CreateQuizRequest {
  title: string;
  description?: string | null;
  timeLimitSeconds?: number;
}

export interface UpdateQuizRequest {
  title?: string;
  description?: string | null;
  isPublicLinkEnabled?: boolean;
}

export interface CreateOptionRequest {
  id?: string;
  text: string;
  isCorrect: boolean;
}

export interface CreateQuestionRequest {
  id?: string;
  text: string;
  questionType: QuestionType;
  marks: number;
  negativeMarks?: number;
  questionConfig?: Record<string, unknown> | null;
  passageId?: string | null;
  options: CreateOptionRequest[];
}

export interface UpdateQuizVersionRequest {
  timeLimitSeconds?: number | null;
  defaultNegativeMarks?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  strictProctoringEnabled?: boolean;
  maxTabSwitches?: number | null;
}

export interface BulkSaveQuestionsRequest {
  questions: CreateQuestionRequest[];
}

export interface CreateQuizResponse {
  id: string;
  quizId: string;
  quizVersionId: string;
  version: number;
  status: QuizVersionStatus;
  timeLimitSeconds: number | null;
}

export interface CreateNewVersionResponse {
  id: string;
  quizId: string;
  quizVersionId: string;
  version: number;
  status: QuizVersionStatus;
  timeLimitSeconds: number | null;
}

export interface QuizResponse {
  id: string;
  title: string;
  description: string | null;
  status: QuizStatus;
  creatorId: string;
  publicShareCode?: string | null;
  isPublicLinkEnabled?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuizVersionResponse {
  id: string;
  quizId: string;
  version: number;
  status: QuizVersionStatus;
  publishedAt: string | null;
  timeLimitSeconds: number | null;
  defaultNegativeMarks?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  strictProctoringEnabled?: boolean;
  maxTabSwitches?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatorQuizQueryParams {
  search?: string;
  status?: QuizStatus;
  page?: number;
  limit?: number;
}

export interface CreatorQuizListItem {
  id: string;
  title: string;
  description: string | null;
  status: QuizStatus;
  publishedVersionsCount: number;
  hasDraft: boolean;
  latestVersion?: number;
  latestVersionId?: string | null;
  latestVersionStatus?: QuizVersionStatus | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreatorQuizListResponse {
  items: CreatorQuizListItem[];
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
}

export interface CreatorOptionResponse {
  id: string;
  text: string;
  isCorrect: boolean;
  order: number;
}

export interface CreatorQuestionResponse {
  id: string;
  text: string;
  questionType: QuestionType;
  order: number;
  marks: number;
  negativeMarks?: number;
  questionConfig?: Record<string, unknown> | null;
  passageId?: string | null;
  options: CreatorOptionResponse[];
}

export interface CreatorQuizVersionResponse {
  id: string;
  version: number;
  status: QuizVersionStatus;
  timeLimitSeconds: number | null;
  defaultNegativeMarks?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  strictProctoringEnabled?: boolean;
  maxTabSwitches?: number | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  questions: CreatorQuestionResponse[];
}

export interface CreatorQuizDetailsResponse {
  id: string;
  title: string;
  description: string | null;
  status: QuizStatus;
  creatorId: string;
  publicShareCode?: string | null;
  isPublicLinkEnabled?: boolean;
  createdAt: string;
  updatedAt: string;
  versions: CreatorQuizVersionResponse[];
}

export interface PublicQuizBriefingResponse {
  quizId: string;
  quizVersionId: string;
  publicShareCode: string | null;
  title: string;
  description: string | null;
  organizationId: string | null;
  organizationName: string | null;
  version: number;
  totalQuestions: number;
  totalMarks: number;
  timeLimitSeconds: number | null;
  defaultNegativeMarks: number;
}

export interface JoinPublicQuizResponse {
  quizId: string;
  quizVersionId: string;
  organizationId: string | null;
  organizationName: string | null;
  joinedOrganization: boolean;
}

export interface TakerOptionResponse {
  id: string;
  text: string;
  order: number;
}

export interface TakerQuestionResponse {
  id: string;
  text: string;
  questionType: QuestionType;
  order: number;
  marks: number;
  negativeMarks?: number;
  options: TakerOptionResponse[];
}

export interface TakerQuizVersionResponse {
  quizId: string;
  quizVersionId: string;
  organizationId?: string | null;
  title: string;
  quizTitle?: string;
  description: string | null;
  quizDescription?: string | null;
  version: number;
  status?: QuizVersionStatus;
  totalMarks?: number;
  timeLimitSeconds: number | null;
  defaultNegativeMarks?: number;
  shuffleQuestions?: boolean;
  shuffleOptions?: boolean;
  strictProctoringEnabled?: boolean;
  maxTabSwitches?: number | null;
  questions: TakerQuestionResponse[];
}

export interface GenerateAiQuestionsRequest {
  title?: string;
  description?: string;
  topic?: string;
  sourceText?: string;
  targetQuestionCount: number;
  questionTypes: QuestionType[];
  difficulty: DifficultyLevel;
  customInstructions?: string;
  language?: string;
}

export interface GenerateAiQuestionsFromPdfRequest {
  title?: string;
  description?: string;
  topic?: string;
  targetQuestionCount?: number;
  questionTypes?: QuestionType[];
  difficulty?: DifficultyLevel;
  customInstructions?: string;
  language?: string;
}

export interface GenerateAiQuestionsResponse {
  generationId: string;
  jobId: string;
  status: GenerationStatus;
  message?: string;
}

export interface GenerationStatusResponse {
  generationId: string;
  jobId: string | null;
  quizId: string;
  targetVersionId: string;
  status: GenerationStatus;
  stage: string;
  stageDescription: string;
  isTerminal: boolean;
  canCancel: boolean;
  reviewStatus: GenerationReviewStatus | null;
  isApplied: boolean;
  appliedAt: string | null;
  appliedQuestionsCount: number | null;
  promptParams: Record<string, unknown>;
  generatedQuestions: ReviewQuestionItem[] | null;
  errorMessage: string | null;
  tokensUsed: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface ReviewOptionItem {
  id: string;
  text: string;
  isCorrect: boolean;
  order: number;
}

export interface ReviewQuestionItem {
  id: string;
  text: string;
  questionType: QuestionType;
  marks: number;
  order: number;
  explanation?: string | null;
  difficulty?: string | null;
  cognitiveLevel?: string | null;
  learningObjectiveId?: string | null;
  correctAnswer?: string | null;
  questionConfig?: Record<string, unknown> | null;
  validationFeedback?: Record<string, unknown> | null;
  pedagogyFeedback?: Record<string, unknown> | null;
  options: ReviewOptionItem[];
}

export interface GenerationReviewResponse {
  generationId: string;
  jobId: string | null;
  quizId: string;
  targetVersionId: string;
  targetVersionStatus: QuizVersionStatus | null;
  targetVersionExistingQuestionCount: number;
  status: GenerationStatus;
  stage: string;
  stageDescription: string;
  reviewStatus: GenerationReviewStatus;
  isReadyForReview: boolean;
  isApplied: boolean;
  hasCreatorEdits: boolean;
  editedAt: string | null;
  appliedAt: string | null;
  appliedQuestionsCount: number | null;
  appliedQuestionIds: string[];
  promptParams: Record<string, unknown>;
  questions: ReviewQuestionItem[];
  errorMessage: string | null;
  tokensUsed: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface UpdateGenerationReviewRequest {
  questions: Array<{
    id?: string;
    text: string;
    questionType: QuestionType;
    marks?: number;
    order?: number;
    explanation?: string | null;
    difficulty?: string | null;
    cognitiveLevel?: string | null;
    learningObjectiveId?: string | null;
    correctAnswer?: string | null;
    questionConfig?: Record<string, unknown> | null;
    validationFeedback?: Record<string, unknown> | null;
    pedagogyFeedback?: Record<string, unknown> | null;
    options?: Array<{
      id?: string;
      text: string;
      isCorrect: boolean;
      order?: number;
    }>;
  }>;
}

export interface ApplyGeneratedQuestionsRequest {
  targetVersionId?: string;
  questions?: UpdateGenerationReviewRequest['questions'];
}

export interface ApplyGeneratedQuestionsResponse {
  generationId: string;
  quizId: string;
  targetVersionId: string;
  reviewStatus: GenerationReviewStatus;
  isApplied: boolean;
  appliedAt: string;
  appliedQuestionsCount: number;
  appliedQuestionIds: string[];
  applyStrategy: 'append';
  questions: ReviewQuestionItem[];
}

export interface PublishedQuizQueryParams {
  search?: string;
  timing?: 'all' | 'timed' | 'untimed';
  page?: number;
  limit?: number;
}

export interface PublishedQuizListItem {
  id: string;
  title: string;
  description: string | null;
  organizationId?: string | null;
  latestPublishedVersionId: string;
  latestPublishedVersionNumber: number;
  timeLimitSeconds: number | null;
  totalQuestions: number;
  totalMarks: number;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
}

export interface PublishedQuizListResponse {
  items: PublishedQuizListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
