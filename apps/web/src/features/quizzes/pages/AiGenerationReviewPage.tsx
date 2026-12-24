import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router';
import {
  useAiGenerationReview,
  useSaveAiGenerationReview,
  useResetAiGenerationReview,
  useApplyAiGenerationQuestions,
  useCancelAiGeneration,
  useGenerateAiQuestions,
  useGenerateAiQuestionsFromPdf,
} from '../hooks/use-quizzes';
import {
  GenerationStatus,
  GenerationReviewStatus,
  QuizVersionStatus,
  QuestionType,
  DifficultyLevel,
  type ReviewQuestionItem,
  type ReviewOptionItem,
} from '../types/quiz.types';
import {
  validateReviewQuestionSet,
  reorderQuestions,
  areQuestionSetsEqual,
} from '../utils/review-validation';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Card, CardBody } from '@/components/ui/Card/Card';
import { Badge } from '@/components/ui/Badge/Badge';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';
import { Modal } from '@/components/ui/Modal/Modal';
import { Alert } from '@/components/feedback/Alert';
import { MathText, hasRichMarkup } from '@/components/ui/MathText/MathText';
import {
  createDefaultRichConfig,
  type RichQuestionConfig,
} from '@/lib/utils/rich-questions';

const AI_QUESTION_TYPE_OPTIONS = [
  {
    type: QuestionType.SINGLE_CHOICE,
    label: 'Single Choice (MCQ)',
    hint: '1 correct answer',
  },
  {
    type: QuestionType.MULTIPLE_CHOICE,
    label: 'Multiple Choice',
    hint: 'Multi-select',
  },
  {
    type: QuestionType.TRUE_FALSE,
    label: 'True / False',
    hint: 'Binary',
  },
  {
    type: QuestionType.CODE_SNIPPET,
    label: 'Code Snippet',
    hint: 'Code block MCQ',
  },
  {
    type: QuestionType.CODING,
    label: 'Coding Question',
    hint: 'Write code',
  },
] as const;

const ALLOWED_AI_QUESTION_TYPES = new Set<QuestionType>([
  QuestionType.SINGLE_CHOICE,
  QuestionType.MULTIPLE_CHOICE,
  QuestionType.TRUE_FALSE,
  QuestionType.CODE_SNIPPET,
  QuestionType.CODING,
]);

function formatQuestionTypeLabel(type: string): string {
  if (type === QuestionType.SINGLE_CHOICE || type === 'mcq') return 'Single Choice';
  if (type === QuestionType.MULTIPLE_CHOICE) return 'Multiple Choice';
  if (type === QuestionType.TRUE_FALSE) return 'True / False';
  if (type === QuestionType.CODE_SNIPPET) return 'Code Snippet';
  if (type === QuestionType.CODING) return 'Coding Question';
  return type;
}

export default function AiGenerationReviewPage() {
  const { quizId, generationId } = useParams<{ quizId: string; generationId: string }>();
  const navigate = useNavigate();

  const {
    data: review,
    isLoading,
    error,
  } = useAiGenerationReview(quizId ?? '', generationId ?? '');

  const saveReviewMutation = useSaveAiGenerationReview();
  const resetReviewMutation = useResetAiGenerationReview();
  const applyQuestionsMutation = useApplyAiGenerationQuestions();
  const cancelGenerationMutation = useCancelAiGeneration();
  const generateAiMutation = useGenerateAiQuestions();
  const generateAiPdfMutation = useGenerateAiQuestionsFromPdf();

  const [editedQuestions, setEditedQuestions] = useState<ReviewQuestionItem[] | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [showValidationErrors, setShowValidationErrors] = useState(false);

  // Regenerate modal state
  const [showRegenerateModal, setShowRegenerateModal] = useState(false);
  const [regenMode, setRegenMode] = useState<'topic' | 'pdf'>('topic');
  const [regenTitle, setRegenTitle] = useState('');
  const [regenDescription, setRegenDescription] = useState('');
  const [regenExtraGuidance, setRegenExtraGuidance] = useState('');
  const [regenCount, setRegenCount] = useState(5);
  const [regenDifficulty, setRegenDifficulty] = useState<DifficultyLevel>(DifficultyLevel.MEDIUM);
  const [regenLanguage, setRegenLanguage] = useState('en');
  const [regenQuestionTypes, setRegenQuestionTypes] = useState<QuestionType[]>([
    QuestionType.SINGLE_CHOICE,
    QuestionType.TRUE_FALSE,
  ]);
  const [regenPdfFile, setRegenPdfFile] = useState<File | null>(null);
  const [regenError, setRegenError] = useState<string | null>(null);

  // Reset local editor state whenever the viewed generationId changes (e.g. after regenerating)
  useEffect(() => {
    setEditedQuestions(null);
    setDraggedIndex(null);
    setConfirmRemoveId(null);
    setActionError(null);
    setShowValidationErrors(false);
    setShowRegenerateModal(false);
  }, [generationId]);

  const serverQuestions = useMemo(() => review?.questions ?? [], [review]);
  const activeQuestions = editedQuestions ?? serverQuestions;

  const hasUnsavedChanges = useMemo(() => {
    if (!editedQuestions) return false;
    return !areQuestionSetsEqual(editedQuestions, serverQuestions);
  }, [editedQuestions, serverQuestions]);

  // Warn browser before unload if there are unsaved changes
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const validation = useMemo(
    () => validateReviewQuestionSet(activeQuestions, true),
    [activeQuestions],
  );

  const isApplied = Boolean(review?.isApplied);
  const isCompleted = review?.status === GenerationStatus.COMPLETED;
  const isInProgress =
    review?.status === GenerationStatus.PENDING ||
    review?.status === GenerationStatus.PROCESSING;
  const isTargetDraft = review?.targetVersionStatus === QuizVersionStatus.DRAFT;
  const isEditable = Boolean(isCompleted && !isApplied && isTargetDraft);
  const canRegenerate = Boolean(review && isTargetDraft && !isInProgress);
  const isRegenerating = generateAiMutation.isPending || generateAiPdfMutation.isPending;

  const openRegenerateModal = () => {
    if (!review || !canRegenerate) return;
    const params = review.promptParams ?? {};
    const wasPdf = params.sourceType === 'pdf' || Boolean(params.originalFilename);
    setRegenMode(wasPdf ? 'pdf' : 'topic');
    setRegenTitle(String(params.title || params.topic || '').trim());
    setRegenDescription(String(params.description || params.customInstructions || '').trim());
    setRegenExtraGuidance('');

    const rawCount = Number(params.targetQuestionCount);
    setRegenCount(Number.isFinite(rawCount) && rawCount >= 1 ? Math.min(20, Math.round(rawCount)) : 5);

    const rawDiff = String(params.difficulty || '').toLowerCase();
    if (
      rawDiff === DifficultyLevel.EASY ||
      rawDiff === DifficultyLevel.MEDIUM ||
      rawDiff === DifficultyLevel.HARD
    ) {
      setRegenDifficulty(rawDiff);
    } else {
      setRegenDifficulty(DifficultyLevel.MEDIUM);
    }

    setRegenLanguage(String(params.language || 'en'));

    const rawTypes = Array.isArray(params.questionTypes) ? params.questionTypes : [];
    const parsedTypes = rawTypes
      .map((t) => String(t) as QuestionType)
      .filter((t) => ALLOWED_AI_QUESTION_TYPES.has(t));
    setRegenQuestionTypes(
      parsedTypes.length > 0
        ? Array.from(new Set(parsedTypes))
        : [QuestionType.SINGLE_CHOICE, QuestionType.TRUE_FALSE],
    );

    setRegenPdfFile(null);
    setRegenError(null);
    setShowRegenerateModal(true);
  };

  const toggleRegenQuestionType = (type: QuestionType) => {
    setRegenQuestionTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type],
    );
  };

  const handleConfirmRegenerate = () => {
    if (!quizId || !review?.targetVersionId || isRegenerating) return;
    setRegenError(null);

    const trimmedTitle = regenTitle.trim();
    const baseDescription = regenDescription.trim();
    const extraGuidance = regenExtraGuidance.trim();
    const combinedDescription = extraGuidance
      ? baseDescription
        ? `${baseDescription}\n\nAdditional guidance: ${extraGuidance}`
        : extraGuidance
      : baseDescription;

    if (!trimmedTitle) {
      setRegenError('Please enter a Quiz Title for the AI agents.');
      return;
    }

    if (regenQuestionTypes.length === 0) {
      setRegenError('Please select at least one question type to generate.');
      return;
    }

    const onSuccessNavigate = (res: { generationId: string }) => {
      setShowRegenerateModal(false);
      setEditedQuestions(null);
      setActionError(null);
      setShowValidationErrors(false);
      setSuccessBanner('Started a new AI generation run. Waiting for the AI agents...');
      setTimeout(() => setSuccessBanner(null), 5000);
      navigate(`/quizzes/${quizId}/ai-generations/${res.generationId}/review`);
    };

    const onErrorHandle = (err: unknown) => {
      setRegenError(
        err instanceof Error ? err.message : 'Failed to start AI regeneration.',
      );
    };

    if (regenMode === 'pdf') {
      if (!regenPdfFile) {
        setRegenError(
          'Please re-select your PDF file to regenerate from a document, or switch to From Title & Description.',
        );
        return;
      }
      generateAiPdfMutation.mutate(
        {
          quizId,
          versionId: review.targetVersionId,
          file: regenPdfFile,
          data: {
            title: trimmedTitle,
            description: combinedDescription || undefined,
            topic: trimmedTitle,
            targetQuestionCount: regenCount,
            difficulty: regenDifficulty,
            questionTypes: regenQuestionTypes,
            language: regenLanguage,
          },
        },
        {
          onSuccess: onSuccessNavigate,
          onError: onErrorHandle,
        },
      );
    } else {
      if (!combinedDescription) {
        setRegenError(
          'Please provide a Quiz Description / Syllabus & Guidelines so the AI agents can generate accurate questions.',
        );
        return;
      }
      generateAiMutation.mutate(
        {
          quizId,
          versionId: review.targetVersionId,
          data: {
            title: trimmedTitle,
            description: combinedDescription,
            topic: trimmedTitle,
            targetQuestionCount: regenCount,
            difficulty: regenDifficulty,
            questionTypes: regenQuestionTypes,
            language: regenLanguage,
          },
        },
        {
          onSuccess: onSuccessNavigate,
          onError: onErrorHandle,
        },
      );
    }
  };

  const handleBackToQuiz = () => {
    if (
      hasUnsavedChanges &&
      !window.confirm(
        'You have unsaved review edits. Are you sure you want to leave without saving?',
      )
    ) {
      return;
    }
    navigate(`/quizzes/${quizId}`);
  };

  const updateQuestionAt = (
    index: number,
    updater: (prev: ReviewQuestionItem) => ReviewQuestionItem,
  ) => {
    if (!isEditable) return;
    const next = activeQuestions.map((q, idx) => (idx === index ? updater(q) : q));
    setEditedQuestions(next);
  };

  const handleChangeQuestionType = (
    index: number,
    newType: QuestionType,
  ) => {
    updateQuestionAt(index, (prev) => {
      if (newType === QuestionType.CODING) {
        const existingCfg = (prev.questionConfig ?? {}) as RichQuestionConfig;
        const defaultCfg = createDefaultRichConfig(QuestionType.CODING) ?? {};
        const sampleSolution =
          existingCfg.sampleSolution || prev.correctAnswer || '';
        return {
          ...prev,
          questionType: QuestionType.CODING,
          correctAnswer: sampleSolution,
          questionConfig: {
            ...defaultCfg,
            ...existingCfg,
            sampleSolution,
          } as Record<string, unknown>,
          options: [],
        };
      }
      if (newType === QuestionType.TRUE_FALSE) {
        return {
          ...prev,
          questionType: QuestionType.TRUE_FALSE,
          correctAnswer: 'true',
          questionConfig: null,
          options: [
            { id: 'True', text: 'True', isCorrect: true, order: 1 },
            { id: 'False', text: 'False', isCorrect: false, order: 2 },
          ],
        };
      }
      // SINGLE_CHOICE, MULTIPLE_CHOICE, or CODE_SNIPPET
      const existingOpts =
        prev.options.length >= 2 && prev.questionType !== QuestionType.TRUE_FALSE
          ? prev.options
          : [
              { id: 'A', text: 'Option A', isCorrect: true, order: 1 },
              { id: 'B', text: 'Option B', isCorrect: false, order: 2 },
              { id: 'C', text: 'Option C', isCorrect: false, order: 3 },
              { id: 'D', text: 'Option D', isCorrect: false, order: 4 },
            ];
      const normalizedOpts =
        newType === QuestionType.SINGLE_CHOICE || newType === QuestionType.CODE_SNIPPET
          ? existingOpts.map((o, idx) => ({
              ...o,
              isCorrect:
                existingOpts.findIndex((item) => item.isCorrect) === idx ||
                (!existingOpts.some((item) => item.isCorrect) && idx === 0),
            }))
          : existingOpts;

      return {
        ...prev,
        questionType: newType,
        questionConfig: null,
        options: normalizedOpts,
      };
    });
  };

  const handleCodingConfigPatch = (
    qIdx: number,
    patch: Partial<RichQuestionConfig>,
  ) => {
    updateQuestionAt(qIdx, (prev) => {
      const current = (prev.questionConfig ?? {}) as RichQuestionConfig;
      const nextCfg = { ...current, ...patch };
      return {
        ...prev,
        questionConfig: nextCfg as Record<string, unknown>,
        ...(patch.sampleSolution !== undefined
          ? { correctAnswer: patch.sampleSolution }
          : {}),
      };
    });
  };

  const handleOptionTextChange = (qIdx: number, optIdx: number, text: string) => {
    updateQuestionAt(qIdx, (prev) => ({
      ...prev,
      options: prev.options.map((o, i) => (i === optIdx ? { ...o, text } : o)),
    }));
  };

  const handleToggleCorrectOption = (qIdx: number, optIdx: number) => {
    updateQuestionAt(qIdx, (prev) => {
      if (
        prev.questionType === QuestionType.SINGLE_CHOICE ||
        prev.questionType === QuestionType.TRUE_FALSE ||
        prev.questionType === QuestionType.CODE_SNIPPET
      ) {
        const nextOptions = prev.options.map((o, i) => ({
          ...o,
          isCorrect: i === optIdx,
        }));
        const selectedOpt = nextOptions[optIdx];
        const nextCorrectAns =
          prev.questionType === QuestionType.TRUE_FALSE
            ? selectedOpt?.text.toLowerCase() === 'true'
              ? 'true'
              : 'false'
            : (selectedOpt?.id ?? null);
        return {
          ...prev,
          correctAnswer: nextCorrectAns,
          options: nextOptions,
        };
      }

      // MULTIPLE_CHOICE
      const nextOptions = prev.options.map((o, i) =>
        i === optIdx ? { ...o, isCorrect: !o.isCorrect } : o,
      );
      return {
        ...prev,
        correctAnswer: nextOptions
          .filter((o) => o.isCorrect)
          .map((o) => o.id)
          .join(','),
        options: nextOptions,
      };
    });
  };

  const handleAddOption = (qIdx: number) => {
    updateQuestionAt(qIdx, (prev) => {
      if (prev.options.length >= 8) return prev;
      const nextLetter = String.fromCharCode(65 + prev.options.length);
      const newOpt: ReviewOptionItem = {
        id: nextLetter,
        text: `Option ${nextLetter}`,
        isCorrect: false,
        order: prev.options.length + 1,
      };
      return {
        ...prev,
        options: [...prev.options, newOpt],
      };
    });
  };

  const handleRemoveOption = (qIdx: number, optIdx: number) => {
    updateQuestionAt(qIdx, (prev) => {
      if (prev.options.length <= 2) return prev;
      const filtered = prev.options
        .filter((_, i) => i !== optIdx)
        .map((o, i) => ({ ...o, order: i + 1 }));
      return {
        ...prev,
        options: filtered,
      };
    });
  };

  const handleMoveQuestion = (fromIdx: number, toIdx: number) => {
    if (!isEditable) return;
    setEditedQuestions(reorderQuestions(activeQuestions, fromIdx, toIdx));
  };

  const handleRemoveQuestion = (questionId: string) => {
    if (!isEditable) return;
    const filtered = activeQuestions
      .filter((q) => q.id !== questionId)
      .map((q, idx) => ({ ...q, order: idx + 1 }));
    setEditedQuestions(filtered);
    setConfirmRemoveId(null);
  };

  const handleSaveReviewDraft = () => {
    if (!quizId || !generationId || !isEditable) return;
    setActionError(null);
    setShowValidationErrors(true);

    const draftCheck = validateReviewQuestionSet(activeQuestions, false);
    if (!draftCheck.isValid) {
      setActionError(
        draftCheck.globalError || 'Please fix validation errors before saving review draft.',
      );
      return;
    }

    const payloadQuestions = activeQuestions.map((q) => ({
      id: q.id,
      text: q.text,
      questionType: q.questionType,
      marks: q.marks,
      order: q.order,
      explanation: q.explanation ?? null,
      difficulty: q.difficulty ?? null,
      cognitiveLevel: q.cognitiveLevel ?? null,
      learningObjectiveId: q.learningObjectiveId ?? null,
      correctAnswer: q.correctAnswer ?? null,
      questionConfig: q.questionConfig ?? null,
      validationFeedback: q.validationFeedback ?? null,
      pedagogyFeedback: q.pedagogyFeedback ?? null,
      options: q.options?.map((opt, idx) => ({
        id: opt.id,
        text: opt.text,
        isCorrect: opt.isCorrect,
        order: opt.order ?? idx + 1,
      })),
    }));

    saveReviewMutation.mutate(
      {
        quizId,
        generationId,
        data: { questions: payloadQuestions },
      },
      {
        onSuccess: (updated) => {
          setEditedQuestions(updated.questions);
          setShowValidationErrors(false);
          setSuccessBanner('Review draft saved successfully.');
          setTimeout(() => setSuccessBanner(null), 4000);
        },
        onError: (err) => {
          setActionError(
            err instanceof Error ? err.message : 'Failed to save review draft.',
          );
        },
      },
    );
  };

  const handleResetToOriginal = () => {
    if (!quizId || !generationId || !isEditable) return;
    if (
      !window.confirm(
        'Reset all reviewed questions back to the original AI-generated output? Any edits or removals will be discarded.',
      )
    ) {
      return;
    }
    setActionError(null);
    resetReviewMutation.mutate(
      { quizId, generationId },
      {
        onSuccess: (updated) => {
          setEditedQuestions(updated.questions);
          setShowValidationErrors(false);
          setSuccessBanner('Restored original AI-generated questions.');
          setTimeout(() => setSuccessBanner(null), 4000);
        },
        onError: (err) => {
          setActionError(
            err instanceof Error ? err.message : 'Failed to reset review draft.',
          );
        },
      },
    );
  };

  const handleApplyToDraftVersion = () => {
    if (!quizId || !generationId || !isEditable) return;
    setActionError(null);
    setShowValidationErrors(true);

    if (!validation.isValid) {
      setActionError(
        validation.globalError || 'Please fix all validation issues before applying.',
      );
      return;
    }

    const payloadQuestions = activeQuestions.map((q) => ({
      id: q.id,
      text: q.text,
      questionType: q.questionType,
      marks: q.marks,
      order: q.order,
      explanation: q.explanation ?? null,
      difficulty: q.difficulty ?? null,
      cognitiveLevel: q.cognitiveLevel ?? null,
      learningObjectiveId: q.learningObjectiveId ?? null,
      correctAnswer: q.correctAnswer ?? null,
      questionConfig: q.questionConfig ?? null,
      validationFeedback: q.validationFeedback ?? null,
      pedagogyFeedback: q.pedagogyFeedback ?? null,
      options: q.options?.map((opt, idx) => ({
        id: opt.id,
        text: opt.text,
        isCorrect: opt.isCorrect,
        order: opt.order ?? idx + 1,
      })),
    }));

    applyQuestionsMutation.mutate(
      {
        quizId,
        generationId,
        data: {
          targetVersionId: review?.targetVersionId,
          questions: payloadQuestions,
        },
      },
      {
        onSuccess: (result) => {
          setEditedQuestions(result.questions);
          setShowValidationErrors(false);
          setSuccessBanner(
            `Successfully applied ${result.appliedQuestionsCount} question${result.appliedQuestionsCount === 1 ? '' : 's'} to the draft quiz version!`,
          );
        },
        onError: (err) => {
          setActionError(
            err instanceof Error
              ? err.message
              : 'Failed to apply questions to draft version.',
          );
        },
      },
    );
  };

  const handleCancelGeneration = () => {
    if (!quizId || !generationId) return;
    setActionError(null);
    cancelGenerationMutation.mutate(
      { quizId, generationId },
      {
        onSuccess: () => {
          setSuccessBanner('Generation cancelled.');
        },
        onError: (err) => {
          setActionError(
            err instanceof Error ? err.message : 'Failed to cancel generation.',
          );
        },
      },
    );
  };

  if (isLoading) {
    return <LoadingSpinner message="Loading AI generation review workspace..." />;
  }

  if (error || !review) {
    return (
      <div style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Alert variant="danger">
          {error instanceof Error ? error.message : 'Failed to load AI generation review.'}
        </Alert>
        <div>
          <Button variant="outline" onClick={() => navigate(`/quizzes/${quizId}`)}>
            ← Back to Quiz
          </Button>
        </div>
      </div>
    );
  }

  const promptTopic = String(
    review.promptParams?.title || review.promptParams?.topic || 'Custom AI Generation',
  );
  const wasPdfSource =
    review.promptParams?.sourceType === 'pdf' || Boolean(review.promptParams?.originalFilename);
  const sourceTypeLabel = wasPdfSource
    ? `PDF Document (${String(review.promptParams?.originalFilename || 'Uploaded PDF')})`
    : 'Title & Description Prompt';
  const requestedTypesLabel = Array.isArray(review.promptParams?.questionTypes)
    ? review.promptParams.questionTypes.map((t: unknown) => formatQuestionTypeLabel(String(t))).join(', ')
    : null;

  const getReviewBadgeVariant = (status: GenerationReviewStatus) => {
    if (status === GenerationReviewStatus.APPLIED) return 'success';
    if (status === GenerationReviewStatus.REVIEWED) return 'brand';
    return 'warning';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Navigation & Primary Actions */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
        }}
      >
        <Button variant="outline" size="sm" onClick={handleBackToQuiz}>
          Back to Quiz
        </Button>

        {(isEditable || canRegenerate) && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {canRegenerate && (
              <Button
                variant="outline"
                size="sm"
                onClick={openRegenerateModal}
                disabled={
                  saveReviewMutation.isPending ||
                  applyQuestionsMutation.isPending ||
                  resetReviewMutation.isPending
                }
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ marginRight: '6px' }}
                  aria-hidden="true"
                >
                  <polyline points="23 4 23 10 17 10" />
                  <polyline points="1 20 1 14 7 14" />
                  <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                </svg>
                Regenerate
              </Button>
            )}
            {isEditable && (review.hasCreatorEdits || hasUnsavedChanges) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetToOriginal}
                isLoading={resetReviewMutation.isPending}
                disabled={
                  saveReviewMutation.isPending || applyQuestionsMutation.isPending
                }
              >
                Reset to Original AI Output
              </Button>
            )}
            {isEditable && (
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleSaveReviewDraft}
                  isLoading={saveReviewMutation.isPending}
                  disabled={applyQuestionsMutation.isPending}
                >
                  {hasUnsavedChanges ? 'Save Review Draft *' : 'Save Review Draft'}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleApplyToDraftVersion}
                  isLoading={applyQuestionsMutation.isPending}
                  disabled={
                    saveReviewMutation.isPending || activeQuestions.length === 0
                  }
                >
                  Apply {activeQuestions.length} Question
                  {activeQuestions.length === 1 ? '' : 's'} to Draft Version
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {successBanner && <Alert variant="success">{successBanner}</Alert>}
      {actionError && <Alert variant="danger">{actionError}</Alert>}

      {hasUnsavedChanges && !isApplied && (
        <Alert variant="warning">
          You have unsaved review changes. Save your review draft or apply the questions to your
          draft quiz version before leaving.
        </Alert>
      )}

      {/* Applied Banner */}
      {isApplied && (
        <Alert variant="success">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <strong>Applied to Draft Quiz Version:</strong>{' '}
              {review.appliedQuestionsCount ?? activeQuestions.length} approved question
              {(review.appliedQuestionsCount ?? activeQuestions.length) === 1 ? '' : 's'}{' '}
              were appended to your draft version
              {review.appliedAt
                ? ` on ${new Date(review.appliedAt).toLocaleString()}`
                : ''}
              . This generation is now locked to prevent duplicate question insertion.
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(`/quizzes/${quizId}`)}
            >
              Open Draft Quiz Editor →
            </Button>
          </div>
        </Alert>
      )}

      {/* Non-Draft Target Version Warning */}
      {isCompleted && !isApplied && !isTargetDraft && (
        <Alert variant="danger">
          Target quiz version is currently <strong>{review.targetVersionStatus ?? 'missing'}</strong>.
          Only <strong>DRAFT</strong> quiz versions can receive AI-generated questions.
        </Alert>
      )}

      {/* Generation Summary Card */}
      <Card variant="elevated">
        <CardBody style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>
                  AI Question Review: {promptTopic}
                </h1>
                <Badge variant={getReviewBadgeVariant(review.reviewStatus)}>
                  {review.reviewStatus.replace('_', ' ').toUpperCase()}
                </Badge>
              </div>
              <p
                style={{
                  color: 'var(--color-text-secondary, #6b7280)',
                  margin: '6px 0 0 0',
                  fontSize: '0.875rem',
                }}
              >
                {review.stageDescription}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <Badge
                variant={
                  review.status === GenerationStatus.COMPLETED
                    ? 'success'
                    : review.status === GenerationStatus.FAILED ||
                        review.status === GenerationStatus.CANCELLED
                      ? 'danger'
                      : 'brand'
                }
              >
                Job: {review.status.toUpperCase()}
              </Badge>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '12px',
              padding: '12px 16px',
              borderRadius: '8px',
              background: 'var(--color-bg-subtle, #f8fafc)',
              border: '1px solid var(--color-border, #e2e8f0)',
              fontSize: '0.825rem',
            }}
          >
            <div>
              <div style={{ color: 'var(--color-text-muted, #6b7280)', fontWeight: 600 }}>
                Source Type
              </div>
              <div style={{ fontWeight: 700, marginTop: '2px' }}>{sourceTypeLabel}</div>
            </div>
            <div>
              <div style={{ color: 'var(--color-text-muted, #6b7280)', fontWeight: 600 }}>
                Questions in Review
              </div>
              <div style={{ fontWeight: 700, marginTop: '2px' }}>
                {activeQuestions.length} question{activeQuestions.length === 1 ? '' : 's'}
                {review.promptParams?.targetQuestionCount
                  ? ` (requested ${String(review.promptParams.targetQuestionCount)})`
                  : ''}
              </div>
            </div>
            {requestedTypesLabel && (
              <div>
                <div style={{ color: 'var(--color-text-muted, #6b7280)', fontWeight: 600 }}>
                  Question Types
                </div>
                <div style={{ fontWeight: 700, marginTop: '2px' }}>{requestedTypesLabel}</div>
              </div>
            )}
            <div>
              <div style={{ color: 'var(--color-text-muted, #6b7280)', fontWeight: 600 }}>
                Target Draft Version
              </div>
              <div style={{ fontWeight: 700, marginTop: '2px' }}>
                {review.targetVersionStatus
                  ? `${review.targetVersionStatus.toUpperCase()} (${review.targetVersionExistingQuestionCount} existing questions)`
                  : review.targetVersionId}
              </div>
            </div>
            <div>
              <div style={{ color: 'var(--color-text-muted, #6b7280)', fontWeight: 600 }}>
                Generated At
              </div>
              <div style={{ fontWeight: 700, marginTop: '2px' }}>
                {review.completedAt
                  ? new Date(review.completedAt).toLocaleString()
                  : new Date(review.createdAt).toLocaleString()}
              </div>
            </div>
          </div>
        </CardBody>
      </Card>

      {/* Active / Pending State */}
      {(review.status === GenerationStatus.PENDING ||
        review.status === GenerationStatus.PROCESSING) && (
        <Card variant="default">
          <CardBody
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '16px',
              padding: '36px 24px',
              textAlign: 'center',
            }}
          >
            <LoadingSpinner message={review.stageDescription || 'Generating questions...'} />
            <p style={{ color: 'var(--color-text-secondary, #6b7280)', maxWidth: '480px', margin: 0 }}>
              This page automatically updates as the AI generation pipeline progresses. Once
              completed, your questions will appear here for review before being added to your
              draft quiz version.
            </p>
            <Button
              variant="danger"
              size="sm"
              onClick={handleCancelGeneration}
              isLoading={cancelGenerationMutation.isPending}
            >
              Cancel Generation
            </Button>
          </CardBody>
        </Card>
      )}

      {/* Failed / Cancelled State */}
      {(review.status === GenerationStatus.FAILED ||
        review.status === GenerationStatus.CANCELLED) && (
        <Alert variant="danger">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <strong>
                Generation {review.status === GenerationStatus.CANCELLED ? 'Cancelled' : 'Failed'}:
              </strong>{' '}
              {review.errorMessage || review.stageDescription}
            </div>
            {canRegenerate && (
              <Button variant="primary" size="sm" onClick={openRegenerateModal}>
                Regenerate Questions
              </Button>
            )}
          </div>
        </Alert>
      )}

      {/* Completed Questions Review List */}
      {isCompleted && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {activeQuestions.length === 0 ? (
            <Card variant="default">
              <CardBody style={{ textAlign: 'center', padding: '32px' }}>
                <p style={{ fontWeight: 600, marginBottom: '12px' }}>
                  All questions have been removed from this review set.
                </p>
                {isEditable && (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleResetToOriginal}
                      isLoading={resetReviewMutation.isPending}
                    >
                      Restore Original AI Questions
                    </Button>
                    {canRegenerate && (
                      <Button variant="primary" size="sm" onClick={openRegenerateModal}>
                        Regenerate New Questions
                      </Button>
                    )}
                  </div>
                )}
              </CardBody>
            </Card>
          ) : (
            activeQuestions.map((question, qIdx) => {
              const qErrors = validation.questionErrors[question.id] ?? [];
              const hasCardErrors = showValidationErrors && qErrors.length > 0;

              return (
                <div
                  key={question.id}
                  draggable={isEditable}
                  onDragStart={() => setDraggedIndex(qIdx)}
                  onDragOver={(e) => {
                    if (!isEditable) return;
                    e.preventDefault();
                  }}
                  onDrop={() => {
                    if (!isEditable || draggedIndex === null || draggedIndex === qIdx) {
                      setDraggedIndex(null);
                      return;
                    }
                    handleMoveQuestion(draggedIndex, qIdx);
                    setDraggedIndex(null);
                  }}
                  style={{
                    borderRadius: '8px',
                    border: hasCardErrors
                      ? '2px solid var(--negative)'
                      : '1px solid var(--color-border)',
                    background: 'var(--color-surface)',
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '16px',
                  }}
                >
                  {/* Card Header: Order, Reorder Controls, Badges, Remove */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <Badge variant="brand">Question {qIdx + 1}</Badge>
                      {question.difficulty && (
                        <Badge variant="neutral" size="sm">
                          Difficulty: {question.difficulty}
                        </Badge>
                      )}
                      {question.cognitiveLevel && (
                        <Badge variant="neutral" size="sm">
                          Bloom: {question.cognitiveLevel}
                        </Badge>
                      )}
                    </div>

                    {isEditable && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={qIdx === 0}
                          onClick={() => handleMoveQuestion(qIdx, qIdx - 1)}
                          aria-label={`Move question ${qIdx + 1} up`}
                        >
                          ↑ Up
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={qIdx === activeQuestions.length - 1}
                          onClick={() => handleMoveQuestion(qIdx, qIdx + 1)}
                          aria-label={`Move question ${qIdx + 1} down`}
                        >
                          ↓ Down
                        </Button>

                        {confirmRemoveId === question.id ? (
                          <>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => handleRemoveQuestion(question.id)}
                            >
                              Confirm Remove
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmRemoveId(null)}
                            >
                              Cancel
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setConfirmRemoveId(question.id)}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Validation Errors for this question */}
                  {hasCardErrors && (
                    <Alert variant="danger">
                      <ul style={{ margin: 0, paddingLeft: '18px' }}>
                        {qErrors.map((errMsg, errIdx) => (
                          <li key={errIdx}>{errMsg}</li>
                        ))}
                      </ul>
                    </Alert>
                  )}

                  {/* Question Stem */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label
                      htmlFor={`q-text-${question.id}`}
                      style={{ fontSize: '0.85rem', fontWeight: 700 }}
                    >
                      Question Prompt
                    </label>
                    <textarea
                      id={`q-text-${question.id}`}
                      value={question.text}
                      disabled={!isEditable}
                      onChange={(e) =>
                        updateQuestionAt(qIdx, (prev) => ({
                          ...prev,
                          text: e.target.value,
                        }))
                      }
                      rows={3}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '6px',
                        border: '1px solid var(--color-border, #cbd5e1)',
                        fontSize: '0.95rem',
                        fontFamily: 'inherit',
                      }}
                    />
                    {hasRichMarkup(question.text) && (
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '6px',
                          border: '1px solid var(--color-border, #e2e8f0)',
                          background: 'var(--color-bg-subtle, #f8fafc)',
                          fontSize: '0.9rem',
                        }}
                      >
                        <div
                          style={{
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            color: 'var(--color-text-muted)',
                            textTransform: 'uppercase',
                            marginBottom: '4px',
                          }}
                        >
                          Rendered Math &amp; Code Preview
                        </div>
                        <MathText text={question.text} />
                      </div>
                    )}
                  </div>

                  {/* Question Metadata Controls: Type, Marks, Difficulty */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                      gap: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label
                        htmlFor={`q-type-${question.id}`}
                        style={{ fontSize: '0.8rem', fontWeight: 600 }}
                      >
                        Question Type
                      </label>
                      <select
                        id={`q-type-${question.id}`}
                        value={question.questionType}
                        disabled={!isEditable}
                        onChange={(e) =>
                          handleChangeQuestionType(
                            qIdx,
                            e.target.value as QuestionType,
                          )
                        }
                        style={{
                          padding: '8px 10px',
                          borderRadius: '6px',
                          border: '1px solid var(--color-border, #cbd5e1)',
                          fontSize: '0.875rem',
                        }}
                      >
                        <option value={QuestionType.SINGLE_CHOICE}>Single Choice (MCQ)</option>
                        <option value={QuestionType.MULTIPLE_CHOICE}>Multiple Choice</option>
                        <option value={QuestionType.TRUE_FALSE}>True / False</option>
                        <option value={QuestionType.CODE_SNIPPET}>Code Snippet (MCQ)</option>
                        <option value={QuestionType.CODING}>Coding Question (Write Code)</option>
                      </select>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label
                        htmlFor={`q-marks-${question.id}`}
                        style={{ fontSize: '0.8rem', fontWeight: 600 }}
                      >
                        Marks (1–100)
                      </label>
                      <input
                        id={`q-marks-${question.id}`}
                        type="number"
                        min={1}
                        max={100}
                        value={question.marks}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateQuestionAt(qIdx, (prev) => ({
                            ...prev,
                            marks: Math.max(1, Number(e.target.value) || 1),
                          }))
                        }
                        style={{
                          padding: '8px 10px',
                          borderRadius: '6px',
                          border: '1px solid var(--color-border, #cbd5e1)',
                          fontSize: '0.875rem',
                        }}
                      />
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label
                        htmlFor={`q-diff-${question.id}`}
                        style={{ fontSize: '0.8rem', fontWeight: 600 }}
                      >
                        Difficulty
                      </label>
                      <select
                        id={`q-diff-${question.id}`}
                        value={question.difficulty || DifficultyLevel.MEDIUM}
                        disabled={!isEditable}
                        onChange={(e) =>
                          updateQuestionAt(qIdx, (prev) => ({
                            ...prev,
                            difficulty: e.target.value,
                          }))
                        }
                        style={{
                          padding: '8px 10px',
                          borderRadius: '6px',
                          border: '1px solid var(--color-border, #cbd5e1)',
                          fontSize: '0.875rem',
                        }}
                      >
                        <option value={DifficultyLevel.EASY}>Easy</option>
                        <option value={DifficultyLevel.MEDIUM}>Medium</option>
                        <option value={DifficultyLevel.HARD}>Hard</option>
                      </select>
                    </div>
                  </div>

                  {/* Answer Options Editor or Coding Configuration Editor */}
                  {question.questionType === QuestionType.CODING ? (
                    (() => {
                      const cfg = (question.questionConfig ?? {}) as RichQuestionConfig;
                      const codeLang = cfg.programmingLanguage || 'python';
                      const refSolution = cfg.sampleSolution ?? question.correctAnswer ?? '';
                      return (
                        <div
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                            padding: '14px',
                            borderRadius: '8px',
                            border: '1px solid var(--color-border, #e2e8f0)',
                            background: 'var(--color-bg-subtle, #f8fafc)',
                          }}
                        >
                          <div style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                            Coding Question Configuration
                          </div>

                          <div
                            style={{
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                              gap: '12px',
                            }}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                                Programming Language
                              </label>
                              <select
                                value={codeLang}
                                disabled={!isEditable}
                                onChange={(e) =>
                                  handleCodingConfigPatch(qIdx, {
                                    programmingLanguage: e.target.value,
                                  })
                                }
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: '6px',
                                  border: '1px solid var(--color-border, #cbd5e1)',
                                  fontSize: '0.85rem',
                                }}
                              >
                                <option value="python">Python</option>
                                <option value="javascript">JavaScript</option>
                                <option value="typescript">TypeScript</option>
                                <option value="java">Java</option>
                                <option value="cpp">C++</option>
                                <option value="c">C</option>
                                <option value="sql">SQL</option>
                                <option value="go">Go</option>
                                <option value="rust">Rust</option>
                                <option value="bash">Bash / Shell</option>
                                <option value="html">HTML</option>
                                <option value="css">CSS</option>
                              </select>
                            </div>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                                Expected Output / Sample I/O
                              </label>
                              <input
                                type="text"
                                value={cfg.expectedOutput ?? ''}
                                disabled={!isEditable}
                                placeholder="e.g., Input: [2, 7, 11] -> Output: 20"
                                onChange={(e) =>
                                  handleCodingConfigPatch(qIdx, {
                                    expectedOutput: e.target.value,
                                  })
                                }
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: '6px',
                                  border: '1px solid var(--color-border, #cbd5e1)',
                                  fontSize: '0.85rem',
                                }}
                              />
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                              Starter Code (Pre-filled in student editor)
                            </label>
                            <textarea
                              rows={4}
                              spellCheck={false}
                              value={cfg.starterCode ?? ''}
                              disabled={!isEditable}
                              onChange={(e) =>
                                handleCodingConfigPatch(qIdx, {
                                  starterCode: e.target.value,
                                })
                              }
                              style={{
                                width: '100%',
                                padding: '8px 10px',
                                borderRadius: '6px',
                                border: '1px solid var(--color-border, #cbd5e1)',
                                fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                                fontSize: '0.84rem',
                              }}
                            />
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                              Reference Solution *
                            </label>
                            <textarea
                              rows={5}
                              spellCheck={false}
                              value={refSolution}
                              disabled={!isEditable}
                              onChange={(e) =>
                                handleCodingConfigPatch(qIdx, {
                                  sampleSolution: e.target.value,
                                })
                              }
                              style={{
                                width: '100%',
                                padding: '8px 10px',
                                borderRadius: '6px',
                                border: '1px solid var(--color-border, #cbd5e1)',
                                fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
                                fontSize: '0.84rem',
                              }}
                            />
                            {refSolution.trim() && (
                              <MathText text={`\`\`\`${codeLang}\n${refSolution}\n\`\`\``} />
                            )}
                          </div>

                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <label style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                              Key Constructs / Rubric Keywords (comma-separated)
                            </label>
                            <input
                              type="text"
                              value={(cfg.rubricKeywords ?? []).join(', ')}
                              disabled={!isEditable}
                              placeholder="e.g., def , return, for "
                              onChange={(e) =>
                                handleCodingConfigPatch(qIdx, {
                                  rubricKeywords: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                              style={{
                                padding: '8px 10px',
                                borderRadius: '6px',
                                border: '1px solid var(--color-border, #cbd5e1)',
                                fontSize: '0.85rem',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span style={{ fontSize: '0.85rem', fontWeight: 700 }}>
                        Answer Options (click badge to mark correct)
                      </span>
                      {isEditable &&
                        question.questionType !== QuestionType.TRUE_FALSE &&
                        question.options.length < 8 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleAddOption(qIdx)}
                          >
                            + Add Option
                          </Button>
                        )}
                    </div>

                    {question.options.map((opt, optIdx) => (
                      <div
                        key={`${question.id}-opt-${optIdx}`}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          background: opt.isCorrect
                            ? 'var(--color-success-bg, #f0fdf4)'
                            : 'var(--color-bg-subtle, #f8fafc)',
                          border: opt.isCorrect
                            ? '1px solid var(--color-success-border, #86efac)'
                            : '1px solid var(--color-border, #e2e8f0)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button
                            type="button"
                            disabled={!isEditable}
                            onClick={() => handleToggleCorrectOption(qIdx, optIdx)}
                            style={{
                              padding: '4px 10px',
                              borderRadius: '6px',
                              border: 'none',
                              cursor: isEditable ? 'pointer' : 'default',
                              fontWeight: 700,
                              fontSize: '0.75rem',
                              background: opt.isCorrect
                                ? 'var(--positive)'
                                : 'var(--color-surface-active)',
                              color: opt.isCorrect ? '#ffffff' : 'var(--color-text-secondary)',
                            }}
                          >
                            {opt.isCorrect ? 'Correct' : String.fromCharCode(65 + optIdx)}
                          </button>

                          <input
                            type="text"
                            value={opt.text}
                            disabled={
                              !isEditable ||
                              question.questionType === QuestionType.TRUE_FALSE
                            }
                            aria-label={`Question ${qIdx + 1} Option ${optIdx + 1}`}
                            onChange={(e) =>
                              handleOptionTextChange(qIdx, optIdx, e.target.value)
                            }
                            style={{
                              flex: 1,
                              padding: '6px 10px',
                              borderRadius: '6px',
                              border: '1px solid var(--color-border, #cbd5e1)',
                              fontSize: '0.875rem',
                            }}
                          />

                          {isEditable &&
                            question.questionType !== QuestionType.TRUE_FALSE &&
                            question.options.length > 2 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleRemoveOption(qIdx, optIdx)}
                                aria-label={`Remove option ${optIdx + 1}`}
                              >
                                Remove
                              </Button>
                            )}
                        </div>
                        {hasRichMarkup(opt.text) && (
                          <div style={{ paddingLeft: '44px', fontSize: '0.84rem' }}>
                            <MathText text={opt.text} />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  )}

                  {/* Explanation / Rationale */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label
                      htmlFor={`q-exp-${question.id}`}
                      style={{ fontSize: '0.8rem', fontWeight: 600 }}
                    >
                      Explanation / Rationale (Optional)
                    </label>
                    <textarea
                      id={`q-exp-${question.id}`}
                      value={question.explanation ?? ''}
                      disabled={!isEditable}
                      onChange={(e) =>
                        updateQuestionAt(qIdx, (prev) => ({
                          ...prev,
                          explanation: e.target.value,
                        }))
                      }
                      rows={2}
                      placeholder="Explain why the correct answer is right..."
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        border: '1px solid var(--color-border, #cbd5e1)',
                        fontSize: '0.85rem',
                        fontFamily: 'inherit',
                      }}
                    />
                    {hasRichMarkup(question.explanation) && (
                      <div
                        style={{
                          padding: '8px 10px',
                          borderRadius: '6px',
                          border: '1px solid var(--color-border, #e2e8f0)',
                          background: 'var(--color-bg-subtle, #f8fafc)',
                          fontSize: '0.84rem',
                        }}
                      >
                        <MathText text={question.explanation} />
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Bottom Action Bar */}
      {isEditable && activeQuestions.length > 0 && (
        <Card variant="default">
          <CardBody
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary, #475569)' }}>
              Ready to add <strong>{activeQuestions.length}</strong> reviewed question
              {activeQuestions.length === 1 ? '' : 's'} to your draft quiz version? Existing draft
              questions ({review.targetVersionExistingQuestionCount}) will be preserved.
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {canRegenerate && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openRegenerateModal}
                  disabled={saveReviewMutation.isPending || applyQuestionsMutation.isPending}
                >
                  Regenerate
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={handleSaveReviewDraft}
                isLoading={saveReviewMutation.isPending}
                disabled={applyQuestionsMutation.isPending}
              >
                Save Review Draft
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleApplyToDraftVersion}
                isLoading={applyQuestionsMutation.isPending}
                disabled={saveReviewMutation.isPending}
              >
                Apply {activeQuestions.length} Question
                {activeQuestions.length === 1 ? '' : 's'} to Draft Version
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* Regenerate Questions Modal */}
      <Modal
        isOpen={showRegenerateModal}
        onClose={() => {
          if (!isRegenerating) setShowRegenerateModal(false);
        }}
        title="Regenerate AI Questions"
        description="Starts a new AI generation run on this draft version using your updated or existing parameters. Your current run remains saved in the quiz's AI generation history."
        size="lg"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', width: '100%' }}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowRegenerateModal(false)}
              disabled={isRegenerating}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConfirmRegenerate}
              isLoading={isRegenerating}
            >
              Start Regeneration
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {regenError && <Alert variant="danger">{regenError}</Alert>}

          {hasUnsavedChanges && !isApplied && (
            <Alert variant="warning">
              You have unsaved edits on the current review. Starting a regeneration will open the
              new run without saving those edits.
            </Alert>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <Button
              variant={regenMode === 'topic' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                setRegenMode('topic');
                setRegenError(null);
              }}
            >
              From Title &amp; Description
            </Button>
            <Button
              variant={regenMode === 'pdf' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => {
                setRegenMode('pdf');
                setRegenError(null);
              }}
            >
              From PDF Document
            </Button>
          </div>

          {regenMode === 'pdf' && (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                padding: '12px',
                borderRadius: '6px',
                border: '1px dashed var(--color-border)',
                background: 'var(--color-surface-subtle)',
              }}
            >
              <label
                htmlFor="regen-pdf-file"
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: 'var(--color-text-secondary)',
                }}
              >
                Source PDF Document (max 10 MB) *
              </label>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.75rem',
                  color: 'var(--color-text-muted)',
                }}
              >
                {wasPdfSource
                  ? `Uploaded PDFs are removed after generation completes. Re-select "${String(review.promptParams?.originalFilename || 'your PDF')}" or upload a new PDF, or switch to Title & Description.`
                  : 'Upload a PDF document to ground the regenerated questions in source material.'}
              </p>
              <input
                id="regen-pdf-file"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setRegenPdfFile(e.target.files?.[0] ?? null)}
              />
            </div>
          )}

          <Input
            label="Quiz Title *"
            value={regenTitle}
            onChange={(e) => setRegenTitle(e.target.value)}
            placeholder="e.g., Class 12 Physics — Electrostatics & Gauss's Law Mock Test"
            required
          />

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label
              htmlFor="regen-description"
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--color-text-secondary)',
              }}
            >
              {regenMode === 'pdf'
                ? 'Quiz Description & Focus Areas (Optional)'
                : 'Quiz Description / Syllabus & Guidelines *'}
            </label>
            <textarea
              id="regen-description"
              rows={3}
              value={regenDescription}
              onChange={(e) => setRegenDescription(e.target.value)}
              placeholder="Describe chapters, exam level, key concepts, numerical vs conceptual focus..."
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                color: 'var(--color-text-primary)',
                fontSize: '0.85rem',
                fontFamily: 'inherit',
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <label
              htmlFor="regen-extra-guidance"
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--color-text-secondary)',
              }}
            >
              What should be different this time? (Optional)
            </label>
            <input
              id="regen-extra-guidance"
              type="text"
              value={regenExtraGuidance}
              onChange={(e) => setRegenExtraGuidance(e.target.value)}
              placeholder="e.g., Include more application-based numericals and avoid repeating basic definitions"
              style={{
                width: '100%',
                padding: '8px 12px',
                borderRadius: '6px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
                color: 'var(--color-text-primary)',
                fontSize: '0.85rem',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 600,
                color: 'var(--color-text-secondary)',
              }}
            >
              Question Types to Include *
            </span>
            <div
              role="group"
              aria-label="Question types to include for regeneration"
              style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
            >
              {AI_QUESTION_TYPE_OPTIONS.map((item) => {
                const checked = regenQuestionTypes.includes(item.type);
                return (
                  <label
                    key={item.type}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: checked
                        ? '1.5px solid var(--accent)'
                        : '1px solid var(--color-border)',
                      background: checked
                        ? 'var(--brand-50)'
                        : 'var(--color-surface)',
                      color: 'var(--color-text-primary)',
                      fontSize: '0.84rem',
                      fontWeight: checked ? 600 : 500,
                      cursor: 'pointer',
                      userSelect: 'none',
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRegenQuestionType(item.type)}
                    />
                    <span>{item.label}</span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)' }}>
                      ({item.hint})
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label
                htmlFor="regen-count"
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: 'var(--color-text-secondary)',
                }}
              >
                Question Count (1–20)
              </label>
              <input
                id="regen-count"
                type="number"
                min={1}
                max={20}
                value={regenCount}
                onChange={(e) =>
                  setRegenCount(Math.min(20, Math.max(1, Number(e.target.value) || 5)))
                }
                style={{
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-surface)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label
                htmlFor="regen-difficulty"
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: 'var(--color-text-secondary)',
                }}
              >
                Target Difficulty
              </label>
              <select
                id="regen-difficulty"
                value={regenDifficulty}
                onChange={(e) => setRegenDifficulty(e.target.value as DifficultyLevel)}
                style={{
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-surface)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.85rem',
                }}
              >
                <option value={DifficultyLevel.EASY}>Easy</option>
                <option value={DifficultyLevel.MEDIUM}>Medium</option>
                <option value={DifficultyLevel.HARD}>Hard</option>
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <label
                htmlFor="regen-language"
                style={{
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: 'var(--color-text-secondary)',
                }}
              >
                Question Language
              </label>
              <select
                id="regen-language"
                value={regenLanguage}
                onChange={(e) => setRegenLanguage(e.target.value)}
                style={{
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--color-border)',
                  background: 'var(--color-surface)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.85rem',
                }}
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
                <option value="hinglish">Hinglish (Roman Hindi)</option>
                <option value="mr">Marathi (मराठी)</option>
                <option value="ta">Tamil (தமிழ்)</option>
                <option value="te">Telugu (తెలుగు)</option>
                <option value="bn">Bengali (বাংলা)</option>
                <option value="gu">Gujarati (ગુજરાતી)</option>
                <option value="kn">Kannada (ಕನ್ನಡ)</option>
              </select>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
