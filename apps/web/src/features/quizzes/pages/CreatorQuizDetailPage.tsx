import { useState, useMemo } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router';
import {
  useCreatorQuizDetails,
  useUpdateQuiz,
  useUpdateQuizVersion,
  useBulkSaveQuestions,
  usePublishVersion,
  useDiscardVersion,
  useCreateNewVersion,
  useAiGenerations,
  useGenerateAiQuestions,
  useGenerateAiQuestionsFromPdf,
  useCancelAiGeneration,
} from '../hooks/use-quizzes';
import { QuestionEditor } from '../components/QuestionEditor';
import { HostLiveModal } from '@/features/live/components/HostLiveModal';
import {
  useCreateReadingPassage,
  useDeleteReadingPassage,
  useReadingPassages,
} from '@/features/study/hooks/use-study';
import {
  createDefaultRichConfig,
  formatQuestionTypeLabel,
  isChoiceQuestionType,
  type RichQuestionConfig,
} from '@/lib/utils/rich-questions';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';
import { Alert } from '@/components/feedback/Alert';
import { MathText, formatCodeLanguageLabel } from '@/components/ui/MathText/MathText';
import {
  QuizVersionStatus,
  QuestionType,
  DifficultyLevel,
  GenerationStatus,
  GenerationReviewStatus,
  type CreateOptionRequest,
  type CreateQuestionRequest,
} from '../types/quiz.types';
import styles from './CreatorQuizDetailPage.module.css';

const isUuid = (str?: string): boolean => {
  if (!str) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
};

export default function CreatorQuizDetailPage() {
  const { quizId, versionId } = useParams<{ quizId: string; versionId?: string }>();
  const navigate = useNavigate();
  const { data: quiz, isLoading, error } = useCreatorQuizDetails(quizId ?? '');
  const { data: aiGenerations = [] } = useAiGenerations(quizId ?? '');

  const updateQuizMutation = useUpdateQuiz();
  const updateQuizVersionMutation = useUpdateQuizVersion();
  const bulkSaveQuestionsMutation = useBulkSaveQuestions();
  const publishVersionMutation = usePublishVersion();
  const discardVersionMutation = useDiscardVersion();
  const createNewVersionMutation = useCreateNewVersion();
  const generateAiMutation = useGenerateAiQuestions();
  const generateAiPdfMutation = useGenerateAiQuestionsFromPdf();
  const cancelAiMutation = useCancelAiGeneration();

  const [selectedVersionIdState, setSelectedVersionId] = useState<string | null>(null);
  const [draftQuestionsState, setDraftQuestionsState] = useState<CreateQuestionRequest[] | null>(null);

  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');

  const [isEditingVersionSettings, setIsEditingVersionSettings] = useState(false);
  const [versionTimeLimitMinutes, setVersionTimeLimitMinutes] = useState('');
  const [versionDefaultNegativeMarks, setVersionDefaultNegativeMarks] = useState('0');
  const [versionShuffleQuestions, setVersionShuffleQuestions] = useState(false);
  const [versionShuffleOptions, setVersionShuffleOptions] = useState(false);
  const [versionStrictProctoring, setVersionStrictProctoring] = useState(false);
  const [versionMaxTabSwitches, setVersionMaxTabSwitches] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedPublicLink, setCopiedPublicLink] = useState(false);
  const [isHostLiveOpen, setIsHostLiveOpen] = useState(false);
  const [showPassageComposer, setShowPassageComposer] = useState(false);
  const [newPassageTitle, setNewPassageTitle] = useState('');
  const [newPassageContent, setNewPassageContent] = useState('');

  const createPassageMutation = useCreateReadingPassage();
  const deletePassageMutation = useDeleteReadingPassage();

  const [searchParams] = useSearchParams();
  const [showAiGenerator, setShowAiGenerator] = useState(
    () => searchParams.get('ai') === 'open' || searchParams.get('ai') === 'true',
  );
  const [aiMode, setAiMode] = useState<'topic' | 'pdf'>('topic');
  const [aiTitleState, setAiTitleState] = useState<string | null>(null);
  const [aiDescriptionState, setAiDescriptionState] = useState<string | null>(null);
  const [aiCount, setAiCount] = useState(5);
  const [aiDifficulty, setAiDifficulty] = useState<DifficultyLevel>(DifficultyLevel.MEDIUM);
  const [aiLanguage, setAiLanguage] = useState('en');
  const [aiQuestionTypes, setAiQuestionTypes] = useState<QuestionType[]>([
    QuestionType.SINGLE_CHOICE,
    QuestionType.TRUE_FALSE,
  ]);
  const [aiPdfFile, setAiPdfFile] = useState<File | null>(null);

  const toggleAiQuestionType = (type: QuestionType) => {
    setAiQuestionTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  };

  const aiTitle = aiTitleState ?? quiz?.title ?? '';
  const aiDescription = aiDescriptionState ?? quiz?.description ?? '';

  const [actionError, setActionError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const latestVersionId = useMemo(() => {
    if (!quiz?.versions?.length) return null;
    return [...quiz.versions].sort((a, b) => b.version - a.version)[0]?.id ?? null;
  }, [quiz]);

  const selectedVersionId = selectedVersionIdState || versionId || latestVersionId;

  const selectedVersion = useMemo(() => {
    if (!quiz?.versions) return undefined;
    return quiz.versions.find((v) => v.id === selectedVersionId);
  }, [quiz, selectedVersionId]);

  const { data: versionPassages = [] } = useReadingPassages(selectedVersion?.id);

  const existingDraftVersion = useMemo(() => {
    return quiz?.versions?.find((v) => v.status === QuizVersionStatus.DRAFT);
  }, [quiz]);

  const inFlightAiCount = useMemo(() => {
    if (!selectedVersionId) return 0;
    return aiGenerations.filter(
      (g) =>
        g.targetVersionId === selectedVersionId &&
        (g.status === GenerationStatus.PENDING || g.status === GenerationStatus.PROCESSING),
    ).length;
  }, [aiGenerations, selectedVersionId]);

  const draftQuestions = useMemo(() => {
    if (draftQuestionsState !== null) return draftQuestionsState;
    if (!selectedVersion?.questions) return [];
    return selectedVersion.questions.map((q) => ({
      id: q.id,
      text: q.text,
      questionType: q.questionType,
      marks: q.marks,
      negativeMarks: q.negativeMarks ?? 0,
      questionConfig: q.questionConfig ?? null,
      passageId: q.passageId ?? null,
      options: (q.options ?? []).map((opt) => ({
        id: opt.id,
        text: opt.text,
        isCorrect: opt.isCorrect,
      })),
    }));
  }, [draftQuestionsState, selectedVersion]);

  const publishingChecklist = useMemo(() => {
    const issues: string[] = [];

    if (!quiz?.title?.trim()) {
      issues.push('Quiz title cannot be empty.');
    }

    if (draftQuestions.length === 0) {
      issues.push('At least 1 question is required before publishing.');
    }

    draftQuestions.forEach((q, idx) => {
      const num = idx + 1;
      if (!q.text.trim()) {
        issues.push(`Question ${num} prompt is empty.`);
      }
      if (q.marks < 0.25) {
        issues.push(`Question ${num} marks must be at least 0.25.`);
      }

      if (!isChoiceQuestionType(q.questionType)) {
        const cfg = (q.questionConfig ?? {}) as RichQuestionConfig;
        if (q.questionType === QuestionType.FILL_IN_BLANK) {
          const accepted = (cfg.acceptedAnswers ?? []).filter((a) => String(a).trim());
          if (accepted.length === 0) {
            issues.push(`Question ${num} (Fill in the Blank) needs at least 1 accepted answer.`);
          }
        } else if (q.questionType === QuestionType.ORDERING) {
          const items = (cfg.items ?? []).filter((it) => it.text.trim());
          if (items.length < 2) {
            issues.push(`Question ${num} (Ordering) needs at least 2 sequence items.`);
          }
        } else if (q.questionType === QuestionType.MATCHING) {
          const pairs = (cfg.pairs ?? []).filter((p) => p.left.trim() && p.right.trim());
          if (pairs.length < 2) {
            issues.push(`Question ${num} (Matching) needs at least 2 complete pairs.`);
          }
        }
        return;
      }

      if (q.questionType === QuestionType.TRUE_FALSE) {
        if (q.options.length !== 2) {
          issues.push(`Question ${num} (True/False) must have exactly 2 options.`);
        }
      } else {
        if (q.options.length < 2) {
          issues.push(`Question ${num} (${q.questionType}) must have at least 2 options.`);
        }
      }

      const optTexts = new Set<string>();
      q.options.forEach((opt, oIdx) => {
        const oLabel = String.fromCharCode(65 + oIdx);
        if (!opt.text.trim()) {
          issues.push(`Question ${num}, Option ${oLabel} cannot be empty.`);
        }
        const norm = opt.text.trim().toLowerCase();
        if (optTexts.has(norm)) {
          issues.push(`Question ${num} has duplicate option text "${opt.text.trim()}".`);
        }
        optTexts.add(norm);
      });

      const correctCount = q.options.filter((o) => o.isCorrect).length;
      if (
        q.questionType === QuestionType.SINGLE_CHOICE ||
        q.questionType === QuestionType.TRUE_FALSE ||
        q.questionType === QuestionType.CODE_SNIPPET
      ) {
        if (correctCount !== 1) {
          issues.push(
            `Question ${num} (${q.questionType}) must have exactly 1 correct answer (currently has ${correctCount}).`,
          );
        }
      } else if (q.questionType === QuestionType.MULTIPLE_CHOICE) {
        if (correctCount < 1) {
          issues.push(`Question ${num} (Multiple Choice) must have at least 1 correct answer.`);
        }
      }
    });

    if (inFlightAiCount > 0) {
      issues.push(`${inFlightAiCount} AI generation run(s) are currently in progress.`);
    }

    return {
      isReady: issues.length === 0,
      issues,
    };
  }, [quiz?.title, draftQuestions, inFlightAiCount]);

  const handleSelectVersion = (vId: string) => {
    if (draftQuestionsState !== null) {
      const confirmSwitch = window.confirm(
        'You have unsaved changes in this draft version. Switching versions will discard unsaved edits. Are you sure you want to proceed?',
      );
      if (!confirmSwitch) return;
    }
    setSelectedVersionId(vId);
    setDraftQuestionsState(null);
    setIsEditingVersionSettings(false);
  };

  const setDraftQuestions = (questions: CreateQuestionRequest[]) => {
    setDraftQuestionsState(questions);
  };

  const handleStartMetaEdit = () => {
    if (!quiz) return;
    setEditTitle(quiz.title);
    setEditDescription(quiz.description || '');
    setIsEditingMeta(true);
  };

  const handleStartVersionSettingsEdit = () => {
    setVersionTimeLimitMinutes(
      selectedVersion?.timeLimitSeconds
        ? String(Math.round(selectedVersion.timeLimitSeconds / 60))
        : '',
    );
    setVersionDefaultNegativeMarks(
      String(selectedVersion?.defaultNegativeMarks ?? 0),
    );
    setVersionShuffleQuestions(Boolean(selectedVersion?.shuffleQuestions));
    setVersionShuffleOptions(Boolean(selectedVersion?.shuffleOptions));
    setVersionStrictProctoring(Boolean(selectedVersion?.strictProctoringEnabled));
    setVersionMaxTabSwitches(
      selectedVersion?.maxTabSwitches !== null && selectedVersion?.maxTabSwitches !== undefined
        ? String(selectedVersion.maxTabSwitches)
        : '',
    );
    setIsEditingVersionSettings(true);
  };

  const handleSaveVersionSettings = () => {
    if (!quizId || !selectedVersionId) return;
    setActionError(null);
    const trimmed = versionTimeLimitMinutes.trim();
    let timeLimitSeconds: number | null = null;
    if (trimmed) {
      const mins = Number(trimmed);
      if (isNaN(mins) || mins < 1) {
        setActionError('Time limit must be a positive integer in minutes (or leave empty for untimed).');
        return;
      }
      timeLimitSeconds = Math.round(mins * 60);
    }

    const parsedNeg = Number(versionDefaultNegativeMarks);
    if (isNaN(parsedNeg) || parsedNeg < 0) {
      setActionError('Default negative marks must be 0 or greater.');
      return;
    }

    const trimmedMaxSwitches = versionMaxTabSwitches.trim();
    let maxTabSwitches: number | null = null;
    if (versionStrictProctoring && trimmedMaxSwitches) {
      const parsedSwitches = Number(trimmedMaxSwitches);
      if (!Number.isInteger(parsedSwitches) || parsedSwitches < 1) {
        setActionError('Max tab switches must be a positive whole number (or leave empty for flag-only).');
        return;
      }
      maxTabSwitches = parsedSwitches;
    }

    updateQuizVersionMutation.mutate(
      {
        quizId,
        versionId: selectedVersionId,
        data: {
          timeLimitSeconds,
          defaultNegativeMarks: parsedNeg,
          shuffleQuestions: versionShuffleQuestions,
          shuffleOptions: versionShuffleOptions,
          strictProctoringEnabled: versionStrictProctoring,
          maxTabSwitches,
        },
      },
      {
        onSuccess: () => {
          setIsEditingVersionSettings(false);
          setSuccessBanner('Version exam settings updated successfully.');
          setTimeout(() => setSuccessBanner(null), 3500);
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to update version settings.');
        },
      },
    );
  };

  const handleSaveMeta = () => {
    if (!quizId) return;
    setActionError(null);
    updateQuizMutation.mutate(
      {
        quizId,
        data: {
          title: editTitle.trim(),
          description: editDescription.trim() || undefined,
        },
      },
      {
        onSuccess: () => {
          setIsEditingMeta(false);
          setSuccessBanner('Quiz details updated successfully.');
          setTimeout(() => setSuccessBanner(null), 3500);
        },
      },
    );
  };

  const handleSaveQuestions = () => {
    if (!quizId || !selectedVersionId) return;
    setActionError(null);

    if (draftQuestions.length === 0) {
      setActionError('Add at least 1 question before saving.');
      return;
    }

    for (let i = 0; i < draftQuestions.length; i++) {
      const q = draftQuestions[i];
      if (!q.text.trim()) {
        setActionError(`Question ${i + 1} has an empty prompt.`);
        return;
      }

      if (!isChoiceQuestionType(q.questionType)) {
        const cfg = (q.questionConfig ?? {}) as RichQuestionConfig;
        if (q.questionType === QuestionType.FILL_IN_BLANK) {
          const accepted = (cfg.acceptedAnswers ?? []).filter((a) => String(a).trim());
          if (accepted.length === 0) {
            setActionError(`Question ${i + 1} (Fill in the Blank) needs at least 1 accepted answer.`);
            return;
          }
        } else if (q.questionType === QuestionType.ORDERING) {
          const items = (cfg.items ?? []).filter((it) => it.text.trim());
          if (items.length < 2) {
            setActionError(`Question ${i + 1} (Ordering) must have at least 2 items.`);
            return;
          }
        } else if (q.questionType === QuestionType.MATCHING) {
          const pairs = (cfg.pairs ?? []).filter((p) => p.left.trim() && p.right.trim());
          if (pairs.length < 2) {
            setActionError(`Question ${i + 1} (Matching) must have at least 2 complete pairs.`);
            return;
          }
        }
        continue;
      }

      if (q.options.length < 2) {
        setActionError(`Question ${i + 1} must have at least 2 options.`);
        return;
      }
      for (let j = 0; j < q.options.length; j++) {
        if (!q.options[j].text.trim()) {
          setActionError(`Question ${i + 1}, Option ${String.fromCharCode(65 + j)} cannot be empty.`);
          return;
        }
      }

      const correctCount = q.options.filter((o) => o.isCorrect).length;
      if (
        q.questionType === QuestionType.SINGLE_CHOICE ||
        q.questionType === QuestionType.TRUE_FALSE ||
        q.questionType === QuestionType.CODE_SNIPPET
      ) {
        if (correctCount !== 1) {
          setActionError(
            `Question ${i + 1} (${q.questionType}) must have exactly 1 correct answer. Currently has ${correctCount}.`,
          );
          return;
        }
      } else if (q.questionType === QuestionType.MULTIPLE_CHOICE) {
        if (correctCount < 1) {
          setActionError(`Question ${i + 1} (Multiple Choice) must have at least 1 correct answer.`);
          return;
        }
      }
    }

    const payload = draftQuestions.map((q) => ({
      ...(isUuid(q.id) ? { id: q.id } : {}),
      text: q.text,
      questionType: q.questionType,
      marks: q.marks,
      negativeMarks: q.negativeMarks ?? 0,
      ...(q.questionConfig ? { questionConfig: q.questionConfig } : {}),
      ...(q.passageId ? { passageId: q.passageId } : {}),
      options: isChoiceQuestionType(q.questionType)
        ? q.options.map((o) => ({
            ...(isUuid(o.id) ? { id: o.id } : {}),
            text: o.text,
            isCorrect: o.isCorrect,
          }))
        : [],
    }));

    bulkSaveQuestionsMutation.mutate(
      {
        quizId,
        versionId: selectedVersionId,
        data: { questions: payload },
      },
      {
        onSuccess: () => {
          setDraftQuestionsState(null);
          setSuccessBanner('Draft questions saved successfully.');
          setTimeout(() => setSuccessBanner(null), 3500);
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to save questions.');
        },
      },
    );
  };

  const handlePublish = () => {
    if (!quizId || !selectedVersionId) return;
    if (!publishingChecklist.isReady) {
      setActionError(
        `Cannot publish: please resolve all blockers first:\n• ${publishingChecklist.issues.join('\n• ')}`,
      );
      return;
    }
    setActionError(null);
    publishVersionMutation.mutate(
      { quizId, versionId: selectedVersionId },
      {
        onSuccess: () => {
          setSuccessBanner('Quiz version published live! It is now immutable.');
          setTimeout(() => setSuccessBanner(null), 3500);
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to publish version.');
        },
      },
    );
  };

  const handleCreateNewVersion = () => {
    if (!quizId) return;
    setActionError(null);
    createNewVersionMutation.mutate(quizId, {
      onSuccess: (data) => {
        setSuccessBanner(`Created new draft version v${data.version}!`);
        setSelectedVersionId(data.id || data.quizVersionId);
        setDraftQuestionsState(null);
        setTimeout(() => setSuccessBanner(null), 3500);
      },
      onError: (err) => {
        setActionError(err instanceof Error ? err.message : 'Failed to create new version.');
      },
    });
  };

  const handleDiscardVersion = () => {
    if (!quizId || !selectedVersionId) return;
    if (
      !window.confirm(
        'Are you sure you want to discard this draft version? All unsaved questions will be lost.',
      )
    ) {
      return;
    }
    setActionError(null);
    discardVersionMutation.mutate(
      { quizId, versionId: selectedVersionId },
      {
        onSuccess: () => {
          setSuccessBanner('Draft version discarded.');
          setSelectedVersionId(null);
          setDraftQuestionsState(null);
          setTimeout(() => setSuccessBanner(null), 3500);
        },
        onError: (err) => {
          setActionError(err instanceof Error ? err.message : 'Failed to discard version.');
        },
      },
    );
  };

  const handleStartAiGeneration = () => {
    if (!quizId || !selectedVersionId) return;
    setActionError(null);

    const trimmedTitle = aiTitle.trim();
    const trimmedDescription = aiDescription.trim();

    if (aiQuestionTypes.length === 0) {
      setActionError('Select at least one question type to include in AI generation.');
      return;
    }

    if (aiMode === 'pdf') {
      if (!aiPdfFile) {
        setActionError('Please select a PDF file to upload for AI question generation.');
        return;
      }
      if (!trimmedTitle) {
        setActionError('Please enter a quiz title so the AI agents understand the assessment focus.');
        return;
      }
      generateAiPdfMutation.mutate(
        {
          quizId,
          versionId: selectedVersionId,
          file: aiPdfFile,
          data: {
            title: trimmedTitle,
            description: trimmedDescription || undefined,
            topic: trimmedTitle,
            customInstructions: trimmedDescription || undefined,
            targetQuestionCount: aiCount,
            difficulty: aiDifficulty,
            language: aiLanguage,
            questionTypes: aiQuestionTypes,
          },
        },
        {
          onSuccess: (res) => {
            setShowAiGenerator(false);
            setAiPdfFile(null);
            navigate(`/quizzes/${quizId}/ai-generations/${res.generationId}/review`);
          },
          onError: (err) => {
            setActionError(
              err instanceof Error ? err.message : 'Failed to start PDF AI generation.',
            );
          },
        },
      );
      return;
    }

    if (!trimmedTitle) {
      setActionError('Please enter a quiz title for AI question generation.');
      return;
    }

    if (!trimmedDescription) {
      setActionError(
        'Please enter a quiz description (chapters, target exam/grade, or focus topics) so the AI agents can generate accurate questions.',
      );
      return;
    }

    generateAiMutation.mutate(
      {
        quizId,
        versionId: selectedVersionId,
        data: {
          title: trimmedTitle,
          description: trimmedDescription,
          topic: trimmedTitle,
          customInstructions: trimmedDescription,
          targetQuestionCount: aiCount,
          difficulty: aiDifficulty,
          language: aiLanguage,
          questionTypes: aiQuestionTypes,
        },
      },
      {
        onSuccess: (res) => {
          setShowAiGenerator(false);
          setAiTitleState(null);
          setAiDescriptionState(null);
          navigate(`/quizzes/${quizId}/ai-generations/${res.generationId}/review`);
        },
        onError: (err) => {
          setActionError(
            err instanceof Error ? err.message : 'Failed to start AI question generation.',
          );
        },
      },
    );
  };

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyPublicLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedPublicLink(true);
    setTimeout(() => setCopiedPublicLink(false), 2000);
  };

  const handleTogglePublicLink = () => {
    if (!quizId || !quiz) return;
    const nextEnabled = !(quiz.isPublicLinkEnabled ?? true);
    setActionError(null);
    updateQuizMutation.mutate(
      {
        quizId,
        data: { isPublicLinkEnabled: nextEnabled },
      },
      {
        onSuccess: () => {
          setSuccessBanner(
            nextEnabled
              ? 'Public share link enabled. Anyone with the link can join and attempt this quiz.'
              : 'Public share link disabled. Only existing workspace members can access this quiz.',
          );
          setTimeout(() => setSuccessBanner(null), 3500);
        },
        onError: (err) => {
          setActionError(
            err instanceof Error ? err.message : 'Failed to update public link setting.',
          );
        },
      },
    );
  };

  if (isLoading) {
    return <LoadingSpinner message="Loading quiz details..." />;
  }

  if (error || !quiz) {
    return (
      <div className={styles.pageContainer}>
        <Alert variant="danger">
          {error instanceof Error ? error.message : 'Failed to load quiz details.'}
        </Alert>
        <Link to="/quizzes">
          <Button variant="outline" size="sm">
            Back to Quizzes
          </Button>
        </Link>
      </div>
    );
  }

  const isDraft = selectedVersion?.status === QuizVersionStatus.DRAFT;
  const isPublished = selectedVersion?.status === QuizVersionStatus.PUBLISHED;
  const hasPublishedVersion = Boolean(
    quiz.versions?.some((v) => v.status === QuizVersionStatus.PUBLISHED),
  );
  const selectedVersionQuestionCount = isDraft
    ? draftQuestions.length
    : (selectedVersion?.questions?.length ?? 0);
  const hasQuestions = selectedVersionQuestionCount > 0;
  const isEmptyDraft = Boolean(
    isDraft &&
      draftQuestions.length === 0 &&
      (selectedVersion?.questions?.length ?? 0) === 0,
  );
  const showVersionPicker = Boolean(
    quiz.versions && (quiz.versions.length > 1 || !existingDraftVersion),
  );
  const versionAiGenerations = selectedVersion
    ? aiGenerations.filter((g) => g.targetVersionId === selectedVersion.id)
    : [];

  const handleAddStarterQuestion = (type: QuestionType = QuestionType.SINGLE_CHOICE) => {
    const isChoice = isChoiceQuestionType(type);
    const defaultOptions: CreateOptionRequest[] = !isChoice
      ? []
      : type === QuestionType.TRUE_FALSE
        ? [
            { text: 'True', isCorrect: true },
            { text: 'False', isCorrect: false },
          ]
        : [
            { text: '', isCorrect: true },
            { text: '', isCorrect: false },
            { text: '', isCorrect: false },
            { text: '', isCorrect: false },
          ];

    const defaultPrompt =
      type === QuestionType.CODE_SNIPPET
        ? 'What will be the output of the following code?\n\n```python\n# Paste your code snippet here\n```'
        : '';

    const newQuestion: CreateQuestionRequest = {
      text: defaultPrompt,
      questionType: type,
      marks: 1,
      negativeMarks: selectedVersion?.defaultNegativeMarks ?? 0,
      questionConfig: isChoice
        ? null
        : ((createDefaultRichConfig(type) as Record<string, unknown>) ?? null),
      passageId: null,
      options: defaultOptions,
    };

    setDraftQuestions([...draftQuestions, newQuestion]);
  };

  return (
    <div className={styles.pageContainer}>
      {/* Top Navigation & Action Cluster */}
      <div className={styles.topNav}>
        <div className={styles.breadcrumbRow}>
          <button
            type="button"
            onClick={() => navigate('/quizzes')}
            className={styles.backLink}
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
              aria-hidden="true"
            >
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            <span>Back to Quizzes</span>
          </button>
          <span className={styles.breadcrumbDivider}>/</span>
          <span className={styles.breadcrumbCurrent}>{quiz.title}</span>
        </div>

        <div className={styles.navActionCluster}>
          {hasQuestions && (
            <Link to={`/quizzes/${quiz.id}/print`}>
              <Button variant="outline" size="sm">
                Print Paper / PDF
              </Button>
            </Link>
          )}

          {hasPublishedVersion && (
            <Link to={`/quizzes/${quiz.id}/analytics`}>
              <Button variant="outline" size="sm">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ marginRight: 6 }}
                  aria-hidden="true"
                >
                  <path d="M18 20V10M12 20V4M6 20v-6" />
                </svg>
                Analytics Workbench
              </Button>
            </Link>
          )}

          {isPublished && (
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsHostLiveOpen(true)}
              >
                Host Live Session
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCreateNewVersion}
                isLoading={createNewVersionMutation.isPending}
              >
                Create New Version
              </Button>
            </>
          )}

          {isDraft && hasPublishedVersion && (
            <Button
              variant="danger"
              size="sm"
              onClick={handleDiscardVersion}
              isLoading={discardVersionMutation.isPending}
            >
              Discard Draft
            </Button>
          )}

          {isDraft && hasQuestions && (
            <Button
              variant="primary"
              size="sm"
              onClick={handlePublish}
              isLoading={publishVersionMutation.isPending}
            >
              Publish Version Live
            </Button>
          )}
        </div>
      </div>

      {successBanner && <Alert variant="success">{successBanner}</Alert>}
      {actionError && <Alert variant="danger">{actionError}</Alert>}

      {/* Quiz Metadata Header Card */}
      <div className={styles.metaCard}>
        {isEditingMeta ? (
          <div className={styles.metaEditForm}>
            <Input
              label="Quiz Title"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              required
            />
            <Input
              label="Description"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
            />
            <div className={styles.metaEditActions}>
              <Button variant="ghost" size="sm" onClick={() => setIsEditingMeta(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveMeta}
                isLoading={updateQuizMutation.isPending}
              >
                Save Changes
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.metaHeaderRow}>
            <div className={styles.titleArea}>
              <h1 className={styles.quizTitle}>{quiz.title}</h1>
              <p className={styles.quizDescription}>
                {quiz.description || 'No description provided for this assessment.'}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={handleStartMetaEdit}>
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: 5 }}
                aria-hidden="true"
              >
                <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              Edit Details
            </Button>
          </div>
        )}
      </div>

      {/* Version Navigation Segmented Bar (only shown when multiple versions exist or a new draft can be created) */}
      {showVersionPicker && quiz.versions && (
        <div className={styles.versionPickerCard}>
          <div className={styles.versionPickerLeft}>
            <span className={styles.versionPickerLabel}>Versions:</span>
            <div className={styles.versionTabTrack}>
              {quiz.versions.map((v) => {
                const isSelected = v.id === selectedVersionId;
                const isVPublished = v.status === QuizVersionStatus.PUBLISHED;
                return (
                  <button
                    key={v.id}
                    type="button"
                    className={`${styles.versionTab} ${isSelected ? styles.versionTabActive : ''}`}
                    onClick={() => handleSelectVersion(v.id)}
                  >
                    <span>v{v.version}</span>
                    <span
                      className={`${styles.tabStatusBadge} ${isVPublished ? styles.tabStatusPublished : styles.tabStatusDraft
                        }`}
                    >
                      {v.status}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {!existingDraftVersion && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCreateNewVersion}
              isLoading={createNewVersionMutation.isPending}
            >
              + New Draft Version
            </Button>
          )}
        </div>
      )}

      {/* Selected Version Workspace */}
      {selectedVersion && (
        <div className={styles.workspaceCard}>
          <div className={styles.workspaceHeader}>
            <div>
              <h2 className={styles.workspaceTitle}>
                {isEmptyDraft && !hasPublishedVersion
                  ? 'Add Questions'
                  : `Version ${selectedVersion.version}`}
              </h2>
              <p className={styles.workspaceSubtitle}>
                {isEmptyDraft
                  ? 'Start by generating questions with AI or authoring your first question manually.'
                  : isDraft
                    ? 'Active draft version workbench. Changes are staged until published.'
                    : 'Published immutable version locked for historical score preservation.'}
              </p>
            </div>
            <span
              className={`${styles.statusPill} ${selectedVersion.status === QuizVersionStatus.PUBLISHED
                  ? styles.badgeSuccess
                  : styles.badgeWarning
                }`}
            >
              {selectedVersion.status.toUpperCase()}
            </span>
          </div>

          {/* Version Timing & Settings Bar */}
          <div className={styles.timingStrip}>
            <div className={styles.timingCluster}>
              <div className={styles.timingIconBox} aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div className={styles.timingDetails}>
                <span className={styles.timingLabel}>Exam Rules & Integrity</span>
                <span className={styles.timingValue}>
                  {selectedVersion.timeLimitSeconds
                    ? `${Math.round(selectedVersion.timeLimitSeconds / 60)} min`
                    : 'Untimed'}
                  {' · '}
                  {selectedVersion.defaultNegativeMarks && selectedVersion.defaultNegativeMarks > 0
                    ? `-${selectedVersion.defaultNegativeMarks} negative mark`
                    : 'No negative marking'}
                  {selectedVersion.shuffleQuestions || selectedVersion.shuffleOptions
                    ? ` · Shuffle ${[
                        selectedVersion.shuffleQuestions ? 'Q' : '',
                        selectedVersion.shuffleOptions ? 'Options' : '',
                      ]
                        .filter(Boolean)
                        .join(' & ')}`
                    : ''}
                  {selectedVersion.strictProctoringEnabled
                    ? selectedVersion.maxTabSwitches
                      ? ` · Proctored (max ${selectedVersion.maxTabSwitches} tab switches)`
                      : ' · Proctored'
                    : ''}
                </span>
              </div>
            </div>

            {isDraft && !isEditingVersionSettings && (
              <Button variant="outline" size="sm" onClick={handleStartVersionSettingsEdit}>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ marginRight: 5 }}
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                Exam Settings
              </Button>
            )}
          </div>

          {/* Exam Settings Edit Form */}
          {isDraft && isEditingVersionSettings && (
            <div className={styles.timingEditForm}>
              <div className={styles.timingEditTitle}>
                Configure Version {selectedVersion.version} Exam Rules & Integrity
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
                <Input
                  label="Time Limit in Minutes (empty = untimed)"
                  type="number"
                  min="1"
                  placeholder="e.g. 30, or leave empty"
                  value={versionTimeLimitMinutes}
                  onChange={(e) => setVersionTimeLimitMinutes(e.target.value)}
                />

                <div>
                  <Input
                    label="Default Negative Marks per Wrong Answer"
                    type="number"
                    min="0"
                    step="0.25"
                    placeholder="0, 0.25, 0.33, 1"
                    value={versionDefaultNegativeMarks}
                    onChange={(e) => setVersionDefaultNegativeMarks(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' }}>
                    {[
                      { label: 'None (0)', val: '0' },
                      { label: '-0.25', val: '0.25' },
                      { label: '-0.33', val: '0.33' },
                      { label: '-1 (JEE/NEET)', val: '1' },
                    ].map((preset) => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() => setVersionDefaultNegativeMarks(preset.val)}
                        style={{
                          padding: '2px 8px',
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          borderRadius: '4px',
                          border:
                            versionDefaultNegativeMarks === preset.val
                              ? '1px solid var(--brand-600)'
                              : '1px solid var(--color-border)',
                          background:
                            versionDefaultNegativeMarks === preset.val
                              ? 'var(--brand-50)'
                              : 'var(--color-surface)',
                          color:
                            versionDefaultNegativeMarks === preset.val
                              ? 'var(--brand-700)'
                              : 'var(--color-text-secondary)',
                          cursor: 'pointer',
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '16px',
                  marginTop: '12px',
                  paddingTop: '12px',
                  borderTop: '1px solid var(--color-border)',
                }}
              >
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={versionShuffleQuestions}
                    onChange={(e) => setVersionShuffleQuestions(e.target.checked)}
                  />
                  <span>Shuffle Question Order per Student</span>
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={versionShuffleOptions}
                    onChange={(e) => setVersionShuffleOptions(e.target.checked)}
                  />
                  <span>Shuffle Answer Options</span>
                </label>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={versionStrictProctoring}
                    onChange={(e) => setVersionStrictProctoring(e.target.checked)}
                  />
                  <span>Strict Anti-Cheat Mode (Block Copy/Paste + Fullscreen Prompt)</span>
                </label>
              </div>

              {versionStrictProctoring && (
                <div style={{ maxWidth: '320px', marginTop: '10px' }}>
                  <Input
                    label="Auto-Submit After Tab Switches (empty = flag only)"
                    type="number"
                    min="1"
                    max="20"
                    placeholder="e.g. 3"
                    value={versionMaxTabSwitches}
                    onChange={(e) => setVersionMaxTabSwitches(e.target.value)}
                  />
                </div>
              )}

              <div className={styles.timingEditActions}>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditingVersionSettings(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleSaveVersionSettings}
                  isLoading={updateQuizVersionMutation.isPending}
                >
                  Save Exam Settings
                </Button>
              </div>
            </div>
          )}

          {/* Publishing Readiness Banners for Draft (hidden on a fresh 0-question draft) */}
          {isDraft && !isEmptyDraft && (
            <div>
              {publishingChecklist.isReady ? (
                <div className={styles.readinessReadyCard}>
                  <div className={styles.readinessReadyText}>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={styles.readinessCheckIcon}
                      aria-hidden="true"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <span>
                      <strong>Ready to Publish:</strong> All question and timing criteria are
                      satisfied for version {selectedVersion.version}.
                    </span>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handlePublish}
                    isLoading={publishVersionMutation.isPending}
                  >
                    Publish Version Live
                  </Button>
                </div>
              ) : (
                <div className={styles.readinessBlockersCard}>
                  <div className={styles.readinessBlockersTitle}>
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                      <line x1="12" y1="9" x2="12" y2="13" />
                      <line x1="12" y1="17" x2="12.01" y2="17" />
                    </svg>
                    <span>
                      Publishing Readiness Blockers ({publishingChecklist.issues.length})
                    </span>
                  </div>
                  <ul className={styles.readinessBlockersList}>
                    {publishingChecklist.issues.map((iss) => (
                      <li key={iss}>{iss}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {isDraft ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Empty Draft Onboarding: focused 2-path workspace when 0 questions exist */}
              {isEmptyDraft && (
                <div className={styles.emptyDraftSection}>
                  <div className={styles.emptyDraftGrid}>
                    <div className={`${styles.starterCard} ${styles.starterCardFeatured}`}>
                      <div className={styles.starterCardTop}>
                        <div className={styles.starterCardHeaderRow}>
                          <div className={`${styles.starterIconBox} ${styles.starterIconBoxBrand}`} aria-hidden="true">
                            <svg
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                            </svg>
                          </div>
                          <span className={`${styles.statusPill} ${styles.badgeBrand}`}>
                            Recommended
                          </span>
                        </div>
                        <h3 className={styles.starterCardTitle}>Generate Questions with AI</h3>
                        <p className={styles.starterCardDescription}>
                          Create review-ready questions from your quiz title and syllabus
                          description, or upload a PDF study document. Choose Single Choice,
                          Multiple Choice, or True / False.
                        </p>
                      </div>
                      <div className={styles.starterCardActions}>
                        <div>
                          <Button
                            variant={showAiGenerator ? 'outline' : 'primary'}
                            size="sm"
                            onClick={() => setShowAiGenerator((prev) => !prev)}
                          >
                            {showAiGenerator ? 'Hide AI Studio' : 'Generate with AI'}
                          </Button>
                        </div>
                      </div>
                    </div>

                    <div className={styles.starterCard}>
                      <div className={styles.starterCardTop}>
                        <div className={styles.starterCardHeaderRow}>
                          <div className={styles.starterIconBox} aria-hidden="true">
                            <svg
                              width="18"
                              height="18"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
                              <path d="M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                            </svg>
                          </div>
                          <span className={`${styles.statusPill} ${styles.badgeNeutral}`}>
                            Custom Authoring
                          </span>
                        </div>
                        <h3 className={styles.starterCardTitle}>Build Questions Manually</h3>
                        <p className={styles.starterCardDescription}>
                          Write questions from scratch with KaTeX math equations, negative marking,
                          reading passages, fill-in-the-blank, ordering, or matching pairs.
                        </p>
                      </div>
                      <div className={styles.starterCardActions}>
                        <div>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleAddStarterQuestion(QuestionType.SINGLE_CHOICE)}
                          >
                            Add First Question
                          </Button>
                        </div>
                        <div className={styles.starterQuickTypes}>
                          {[
                            { type: QuestionType.MULTIPLE_CHOICE, label: 'Multiple Choice' },
                            { type: QuestionType.TRUE_FALSE, label: 'True / False' },
                            { type: QuestionType.CODE_SNIPPET, label: 'Code Snippet' },
                            { type: QuestionType.CODING, label: 'Coding Question' },
                            { type: QuestionType.FILL_IN_BLANK, label: 'Fill in Blank' },
                            { type: QuestionType.MATCHING, label: 'Matching' },
                            { type: QuestionType.ORDERING, label: 'Ordering' },
                            { type: QuestionType.OPEN_ENDED, label: 'Open-Ended' },
                          ].map((item) => (
                            <button
                              key={item.type}
                              type="button"
                              className={styles.quickTypeChip}
                              onClick={() => handleAddStarterQuestion(item.type)}
                            >
                              + {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* AI Question Generation Panel (always shown when questions exist, or when AI Studio / past runs are active on an empty draft) */}
              {(!isEmptyDraft || showAiGenerator || versionAiGenerations.length > 0) && (
              <div className={styles.aiPanel}>
                {!isEmptyDraft && (
                <div className={styles.aiPanelHeader}>
                  <div className={styles.aiPanelTitleArea}>
                    <h3 className={styles.aiPanelTitle}>AI Question Studio</h3>
                    <p className={styles.aiPanelSubtitle}>
                      Generate questions from your title &amp; description or a PDF document,
                      review and refine choices, then apply them to this draft version.
                    </p>
                  </div>
                  <Button
                    variant={showAiGenerator ? 'outline' : 'secondary'}
                    size="sm"
                    onClick={() => setShowAiGenerator((prev) => !prev)}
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
                      style={{ marginRight: 6 }}
                      aria-hidden="true"
                    >
                      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                    </svg>
                    {showAiGenerator ? 'Close Studio' : 'Generate with AI'}
                  </Button>
                </div>
                )}

                {showAiGenerator && (
                  <div className={styles.aiDrawer}>
                    <div className={styles.aiModeSwitcher}>
                      <Button
                        variant={aiMode === 'topic' ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => setAiMode('topic')}
                      >
                        From Title &amp; Description
                      </Button>
                      <Button
                        variant={aiMode === 'pdf' ? 'primary' : 'outline'}
                        size="sm"
                        onClick={() => setAiMode('pdf')}
                      >
                        From PDF Document
                      </Button>
                    </div>

                    {aiMode === 'pdf' && (
                      <div className={styles.fileInputWrapper}>
                        <label className={styles.fieldLabel}>
                          Source PDF Document (max 10 MB)
                        </label>
                        <input
                          type="file"
                          accept=".pdf,application/pdf"
                          onChange={(e) => setAiPdfFile(e.target.files?.[0] ?? null)}
                        />
                      </div>
                    )}

                    <Input
                      label="Quiz Title *"
                      value={aiTitle}
                      onChange={(e) => setAiTitleState(e.target.value)}
                      placeholder="e.g., Class 12 Physics — Electrostatics & Gauss's Law Mock Test"
                      required
                    />

                    <div className={styles.formField}>
                      <label className={styles.fieldLabel} htmlFor="ai-quiz-description">
                        {aiMode === 'pdf'
                          ? 'Quiz Description & Focus Areas (Optional)'
                          : 'Quiz Description / Syllabus & Guidelines *'}
                      </label>
                      <textarea
                        id="ai-quiz-description"
                        rows={4}
                        value={aiDescription}
                        onChange={(e) => setAiDescriptionState(e.target.value)}
                        placeholder="Describe chapters, exam level (e.g., JEE Mains / NEET / CBSE Class 12), key concepts, numerical vs conceptual focus, or instructions for the AI agents..."
                        className={styles.fieldInput}
                        style={{ minHeight: '92px', resize: 'vertical', padding: '10px 12px' }}
                        required={aiMode === 'topic'}
                      />
                    </div>

                    <div className={styles.formField}>
                      <span className={styles.fieldLabel}>Question Types to Include *</span>
                      <div
                        role="group"
                        aria-label="Question types to include"
                        style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}
                      >
                        {[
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
                        ].map((item) => {
                          const checked = aiQuestionTypes.includes(item.type);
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
                                onChange={() => toggleAiQuestionType(item.type)}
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

                    <div className={styles.aiFormGrid}>
                      <div className={styles.formField}>
                        <label className={styles.fieldLabel}>Question Count (1–20)</label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={aiCount}
                          onChange={(e) =>
                            setAiCount(Math.min(20, Math.max(1, Number(e.target.value) || 5)))
                          }
                          className={styles.fieldInput}
                        />
                      </div>

                      <div className={styles.formField}>
                        <label className={styles.fieldLabel}>Target Difficulty</label>
                        <select
                          value={aiDifficulty}
                          onChange={(e) => setAiDifficulty(e.target.value as DifficultyLevel)}
                          className={styles.fieldSelect}
                        >
                          <option value={DifficultyLevel.EASY}>Easy</option>
                          <option value={DifficultyLevel.MEDIUM}>Medium</option>
                          <option value={DifficultyLevel.HARD}>Hard</option>
                        </select>
                      </div>

                      <div className={styles.formField}>
                        <label className={styles.fieldLabel}>Question Language</label>
                        <select
                          value={aiLanguage}
                          onChange={(e) => setAiLanguage(e.target.value)}
                          className={styles.fieldSelect}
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

                    <div className={styles.aiDrawerActions}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowAiGenerator(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={handleStartAiGeneration}
                        isLoading={generateAiMutation.isPending || generateAiPdfMutation.isPending}
                      >
                        Start Generation
                      </Button>
                    </div>
                  </div>
                )}

                {/* Recent AI Generation Runs Feed */}
                {aiGenerations.filter((g) => g.targetVersionId === selectedVersion.id).length >
                  0 && (
                    <div className={styles.aiRunsSection}>
                      <div className={styles.aiRunsHeader}>
                        AI Generation Runs for Version {selectedVersion.version}
                      </div>
                      {aiGenerations
                        .filter((g) => g.targetVersionId === selectedVersion.id)
                        .map((gen) => (
                          <div key={gen.generationId} className={styles.aiRunCard}>
                            <div className={styles.aiRunInfo}>
                              <div className={styles.aiRunTitleRow}>
                                <span className={styles.aiRunTopic}>
                                  {String(gen.promptParams?.title || gen.promptParams?.topic || 'AI Question Batch')}
                                </span>
                                <span
                                  className={`${styles.statusPill} ${gen.status === GenerationStatus.COMPLETED
                                      ? styles.badgeSuccess
                                      : gen.status === GenerationStatus.FAILED ||
                                        gen.status === GenerationStatus.CANCELLED
                                        ? styles.badgeDanger
                                        : styles.badgeBrand
                                    }`}
                                >
                                  {gen.status.toUpperCase()}
                                </span>
                                {gen.reviewStatus && (
                                  <span
                                    className={`${styles.statusPill} ${gen.reviewStatus === GenerationReviewStatus.APPLIED
                                        ? styles.badgeSuccess
                                        : gen.reviewStatus === GenerationReviewStatus.REVIEWED
                                          ? styles.badgeBrand
                                          : styles.badgeWarning
                                      }`}
                                  >
                                    {gen.reviewStatus.replace('_', ' ').toUpperCase()}
                                  </span>
                                )}
                              </div>
                              <span className={styles.aiRunStage}>{gen.stageDescription}</span>
                            </div>

                            <div className={styles.aiRunActions}>
                              {gen.canCancel && (
                                <Button
                                  variant="danger"
                                  size="sm"
                                  isLoading={cancelAiMutation.isPending}
                                  onClick={() =>
                                    cancelAiMutation.mutate({
                                      quizId: quiz.id,
                                      generationId: gen.generationId,
                                    })
                                  }
                                >
                                  Cancel
                                </Button>
                              )}
                              <Link
                                to={`/quizzes/${quiz.id}/ai-generations/${gen.generationId}/review`}
                              >
                                <Button
                                  variant={
                                    gen.status === GenerationStatus.COMPLETED && !gen.isApplied
                                      ? 'primary'
                                      : 'outline'
                                  }
                                  size="sm"
                                >
                                  {gen.isApplied
                                    ? 'View Applied Set'
                                    : gen.status === GenerationStatus.COMPLETED
                                      ? 'Review & Apply'
                                      : 'View Status'}
                                </Button>
                              </Link>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
              </div>
              )}

              {/* Reading Passages & Question Editor (shown once at least 1 question or passage exists) */}
              {(!isEmptyDraft || versionPassages.length > 0) && (
              <div className={styles.aiPanel}>
                <div className={styles.aiPanelHeader}>
                  <div className={styles.aiPanelTitleArea}>
                    <h3 className={styles.aiPanelTitle}>
                      Reading Passages ({versionPassages.length})
                    </h3>
                    <p className={styles.aiPanelSubtitle}>
                      Attach comprehension paragraphs or case studies to multiple questions in this version.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowPassageComposer((prev) => !prev)}
                  >
                    {showPassageComposer ? 'Close' : '+ Add Passage'}
                  </Button>
                </div>

                {showPassageComposer && (
                  <div className={styles.aiDrawer}>
                    <Input
                      label="Passage Title *"
                      value={newPassageTitle}
                      onChange={(e) => setNewPassageTitle(e.target.value)}
                      placeholder="e.g., Unseen Passage — Renewable Energy in India"
                    />
                    <div className={styles.formField}>
                      <label className={styles.fieldLabel}>Passage Content *</label>
                      <textarea
                        rows={4}
                        value={newPassageContent}
                        onChange={(e) => setNewPassageContent(e.target.value)}
                        placeholder="Paste comprehension text or case study paragraph..."
                        className={styles.fieldInput}
                        style={{ minHeight: '96px', resize: 'vertical', padding: '10px 12px' }}
                      />
                    </div>
                    <div className={styles.aiDrawerActions}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowPassageComposer(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={createPassageMutation.isPending}
                        onClick={() => {
                          if (!selectedVersion || !newPassageTitle.trim() || !newPassageContent.trim()) {
                            setActionError('Enter both a passage title and passage content.');
                            return;
                          }
                          setActionError(null);
                          createPassageMutation.mutate(
                            {
                              quizVersionId: selectedVersion.id,
                              data: {
                                title: newPassageTitle.trim(),
                                content: newPassageContent.trim(),
                              },
                            },
                            {
                              onSuccess: () => {
                                setNewPassageTitle('');
                                setNewPassageContent('');
                                setShowPassageComposer(false);
                                setSuccessBanner('Reading passage added. You can now attach it to any question below.');
                                setTimeout(() => setSuccessBanner(null), 3500);
                              },
                              onError: (err) => {
                                setActionError(
                                  err instanceof Error ? err.message : 'Failed to add reading passage.',
                                );
                              },
                            },
                          );
                        }}
                      >
                        Save Passage
                      </Button>
                    </div>
                  </div>
                )}

                {versionPassages.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '12px' }}>
                    {versionPassages.map((p, idx) => (
                      <div
                        key={p.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: '12px',
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--color-border)',
                          background: 'var(--color-surface)',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                            Passage {idx + 1}: {p.title}
                          </div>
                          <div
                            style={{
                              fontSize: '0.8rem',
                              color: 'var(--color-text-secondary)',
                              marginTop: '4px',
                            }}
                          >
                            {p.content.length > 180 ? `${p.content.slice(0, 180)}...` : p.content}
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={deletePassageMutation.isPending}
                          onClick={() =>
                            deletePassageMutation.mutate({
                              passageId: p.id,
                              quizVersionId: selectedVersion.id,
                            })
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              )}

              {/* Draft Question Set Editor */}
              {!isEmptyDraft && (
                <QuestionEditor
                  questions={draftQuestions}
                  onChange={setDraftQuestions}
                  onSave={handleSaveQuestions}
                  isSaving={bulkSaveQuestionsMutation.isPending}
                  defaultNegativeMarks={selectedVersion.defaultNegativeMarks ?? 0}
                  passages={versionPassages}
                />
              )}
            </div>
          ) : (
            <div>
              {/* Published Version Immutability Notice & Actions */}
              <div className={styles.publishedNoticeCard}>
                <div className={styles.publishedNoticeHeader}>
                  <div>
                    <div className={styles.publishedNoticeTitle}>
                      Published Version (v{selectedVersion.version}) — Read-Only & Immutable
                    </div>
                    <p className={styles.publishedNoticeText}>
                      This assessment version is permanently locked to protect grading integrity for
                      historical learner attempts. To edit questions or adjust timing, create a new
                      draft version.
                    </p>
                  </div>

                  <div>
                    {existingDraftVersion ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleSelectVersion(existingDraftVersion.id)}
                      >
                        Switch to Active Draft (v{existingDraftVersion.version})
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={handleCreateNewVersion}
                        isLoading={createNewVersionMutation.isPending}
                      >
                        Create New Draft Version
                      </Button>
                    )}
                  </div>
                </div>

                {quiz.publicShareCode && (
                  <div className={styles.shareableLinkBox} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className={styles.shareableLinkLabel}>Public Share Link:</span>
                        <code className={styles.shareableLinkCode}>
                          {window.location.origin}/q/{quiz.publicShareCode}
                        </code>
                        <span
                          className={`${styles.statusPill} ${
                            (quiz.isPublicLinkEnabled ?? true) ? styles.badgeSuccess : styles.badgeNeutral
                          }`}
                        >
                          {(quiz.isPublicLinkEnabled ?? true) ? 'Enabled' : 'Disabled'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={styles.copyButton}
                          disabled={!(quiz.isPublicLinkEnabled ?? true)}
                          onClick={() =>
                            handleCopyPublicLink(
                              `${window.location.origin}/q/${quiz.publicShareCode}`,
                            )
                          }
                        >
                          <span>{copiedPublicLink ? 'Copied!' : 'Copy Public Link'}</span>
                        </button>
                        {(quiz.isPublicLinkEnabled ?? true) && (
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(
                              `Take "${quiz.title}" on Inquizia AI: ${window.location.origin}/q/${quiz.publicShareCode}`,
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className={styles.copyButton}
                            style={{ textDecoration: 'none' }}
                          >
                            <span>Share on WhatsApp</span>
                          </a>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          isLoading={updateQuizMutation.isPending}
                          onClick={handleTogglePublicLink}
                        >
                          {(quiz.isPublicLinkEnabled ?? true) ? 'Disable Link' : 'Enable Link'}
                        </Button>
                      </div>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
                      Anyone who clicks this link and attempts the quiz is automatically added to your organization so you can review their score and analytics.
                    </p>
                  </div>
                )}

                {isUuid(quizId) && isUuid(selectedVersion.id) && (
                  <div className={styles.shareableLinkBox}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className={styles.shareableLinkLabel}>Direct Org Member Link:</span>
                      <code className={styles.shareableLinkCode}>
                        {window.location.origin}/quizzes/{quizId}/versions/{selectedVersion.id}
                      </code>
                    </div>
                    <button
                      type="button"
                      className={styles.copyButton}
                      onClick={() =>
                        handleCopyLink(
                          `${window.location.origin}/quizzes/${quizId}/versions/${selectedVersion.id}`,
                        )
                      }
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                      <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Published Read-Only Questions List */}
              <div className={styles.publishedQuestionsList} style={{ marginTop: 16 }}>
                {(selectedVersion.questions || []).map((q, idx) => (
                  <div key={q.id} className={styles.publishedQuestionCard}>
                    <div className={styles.publishedCardHeader}>
                      <div className={styles.publishedBadgeCluster}>
                        <span className={`${styles.statusPill} ${styles.badgeBrand}`}>
                          Question {idx + 1}
                        </span>
                        <span className={`${styles.statusPill} ${styles.badgeNeutral}`}>
                          +{q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}
                        </span>
                        {q.negativeMarks !== undefined && q.negativeMarks > 0 && (
                          <span className={`${styles.statusPill} ${styles.badgeDanger}`}>
                            -{q.negativeMarks} Wrong
                          </span>
                        )}
                      </div>
                      <span className={styles.publishedQuestionType}>
                        {formatQuestionTypeLabel(q.questionType)}
                      </span>
                    </div>

                    <div className={styles.publishedQuestionPrompt}>
                      <MathText text={q.text} />
                    </div>

                    {isChoiceQuestionType(q.questionType) ? (
                      <div className={styles.publishedOptionsList}>
                        {q.options.map((opt, optIdx) => {
                          const letter = String.fromCharCode(65 + optIdx);
                          return (
                            <div
                              key={opt.id}
                              className={`${styles.publishedOptionRow} ${opt.isCorrect ? styles.publishedOptionRowCorrect : ''
                                }`}
                            >
                              <span
                                className={`${styles.optionPillIndicator} ${opt.isCorrect ? styles.optionPillCorrect : ''
                                  }`}
                              >
                                {opt.isCorrect ? 'Correct' : letter}
                              </span>
                              <span className={styles.optionTextSpan}>
                                <MathText text={opt.text} />
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div
                        style={{
                          padding: '10px 12px',
                          borderRadius: '8px',
                          border: '1px solid var(--color-border)',
                          background: 'var(--color-bg-subtle)',
                          fontSize: '0.85rem',
                          color: 'var(--color-text-secondary)',
                        }}
                      >
                        {(() => {
                          const cfg = (q.questionConfig ?? {}) as RichQuestionConfig;
                          if (q.questionType === QuestionType.FILL_IN_BLANK) {
                            return (
                              <span>
                                <strong>Accepted Answers:</strong>{' '}
                                {(cfg.acceptedAnswers ?? []).join(' / ') || '—'}
                              </span>
                            );
                          }
                          if (q.questionType === QuestionType.ORDERING) {
                            return (
                              <span>
                                <strong>Correct Order:</strong>{' '}
                                {(cfg.items ?? []).map((it, i) => `${i + 1}. ${it.text}`).join(' → ')}
                              </span>
                            );
                          }
                          if (q.questionType === QuestionType.MATCHING) {
                            return (
                              <span>
                                <strong>Matching Pairs:</strong>{' '}
                                {(cfg.pairs ?? []).map((p) => `${p.left} = ${p.right}`).join(' · ')}
                              </span>
                            );
                          }
                          if (q.questionType === QuestionType.CODING) {
                            const codeLang = cfg.programmingLanguage || 'python';
                            return (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                <div>
                                  <strong>Language:</strong> {formatCodeLanguageLabel(codeLang)}
                                  {cfg.expectedOutput ? (
                                    <>
                                      {' · '}
                                      <strong>Expected Output:</strong>{' '}
                                      <code>{cfg.expectedOutput}</code>
                                    </>
                                  ) : null}
                                </div>
                                {cfg.starterCode && (
                                  <div>
                                    <strong>Starter Code:</strong>
                                    <MathText
                                      text={`\`\`\`${codeLang}\n${cfg.starterCode}\n\`\`\``}
                                    />
                                  </div>
                                )}
                                {cfg.sampleSolution && (
                                  <div>
                                    <strong>Reference Solution:</strong>
                                    <MathText
                                      text={`\`\`\`${codeLang}\n${cfg.sampleSolution}\n\`\`\``}
                                    />
                                  </div>
                                )}
                                {cfg.rubricKeywords && cfg.rubricKeywords.length > 0 && (
                                  <div>
                                    <strong>Key Constructs:</strong> {cfg.rubricKeywords.join(', ')}
                                  </div>
                                )}
                              </div>
                            );
                          }
                          return (
                            <span>
                              <strong>Open-Ended Rubric:</strong>{' '}
                              {cfg.rubricKeywords?.length
                                ? cfg.rubricKeywords.join(', ')
                                : cfg.sampleAnswer || 'Manual / substantive response'}
                            </span>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <HostLiveModal
        quizId={quiz.id}
        quizTitle={quiz.title}
        quizVersionId={selectedVersion?.id}
        isOpen={isHostLiveOpen}
        onClose={() => setIsHostLiveOpen(false)}
      />
    </div>
  );
}
