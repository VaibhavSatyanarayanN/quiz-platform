import React, { useState } from 'react';
import type {
  CreateQuestionRequest,
  CreateOptionRequest,
} from '../types/quiz.types';
import { QuestionType } from '../types/quiz.types';
import { Badge } from '@/components/ui/Badge/Badge';
import { Button } from '@/components/ui/Button/Button';
import { MathText, hasRichMarkup } from '@/components/ui/MathText/MathText';
import { MathSnippetBar } from '@/components/ui/MathText/MathSnippetBar';
import type { ReadingPassage } from '@/features/study/types/study.types';
import {
  createDefaultRichConfig,
  formatQuestionTypeLabel,
  isChoiceQuestionType,
  type RichQuestionConfig,
} from '@/lib/utils/rich-questions';
import styles from './QuestionEditor.module.css';

interface QuestionEditorProps {
  questions: CreateQuestionRequest[];
  onChange: (questions: CreateQuestionRequest[]) => void;
  onSave?: () => void;
  isSaving?: boolean;
  disabled?: boolean;
  defaultNegativeMarks?: number;
  passages?: ReadingPassage[];
}

export function QuestionEditor({
  questions,
  onChange,
  onSave,
  isSaving = false,
  disabled = false,
  defaultNegativeMarks = 0,
  passages = [],
}: QuestionEditorProps) {
  const [collapsedMap, setCollapsedMap] = useState<Record<number, boolean>>({});
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [confirmRemoveIndex, setConfirmRemoveIndex] = useState<number | null>(null);

  const handleDragStart = (e: React.DragEvent, index: number) => {
    if (disabled) return;
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (disabled) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    if (disabled || draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      return;
    }
    const updated = [...questions];
    const [removed] = updated.splice(draggedIndex, 1);
    updated.splice(targetIndex, 0, removed);
    onChange(updated);
    setDraggedIndex(null);
  };

  const toggleCollapse = (idx: number) => {
    setCollapsedMap((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  const handleCollapseAll = () => {
    const all: Record<number, boolean> = {};
    questions.forEach((_, idx) => {
      all[idx] = true;
    });
    setCollapsedMap(all);
  };

  const handleExpandAll = () => {
    setCollapsedMap({});
  };

  const handleAddQuestion = (type: QuestionType = QuestionType.SINGLE_CHOICE) => {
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
      negativeMarks: defaultNegativeMarks,
      questionConfig: isChoice ? null : ((createDefaultRichConfig(type) as Record<string, unknown>) ?? null),
      passageId: null,
      options: defaultOptions,
    };
    onChange([...questions, newQuestion]);
  };

  const handleDuplicateQuestion = (qIndex: number) => {
    const q = questions[qIndex];
    const duplicated: CreateQuestionRequest = {
      text: q.text ? `${q.text} (Copy)` : '',
      questionType: q.questionType,
      marks: q.marks,
      negativeMarks: q.negativeMarks ?? defaultNegativeMarks,
      questionConfig: q.questionConfig
        ? (JSON.parse(JSON.stringify(q.questionConfig)) as Record<string, unknown>)
        : null,
      passageId: q.passageId ?? null,
      options: q.options.map((opt) => ({
        text: opt.text,
        isCorrect: opt.isCorrect,
      })),
    };
    const updated = [...questions];
    updated.splice(qIndex + 1, 0, duplicated);
    onChange(updated);
  };

  const handleRemoveQuestion = (qIndex: number) => {
    const updated = questions.filter((_, idx) => idx !== qIndex);
    onChange(updated);
    setConfirmRemoveIndex(null);
  };

  const handleMoveQuestion = (fromIndex: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
    if (targetIndex < 0 || targetIndex >= questions.length) return;
    const updated = [...questions];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(targetIndex, 0, moved);
    onChange(updated);
  };

  const handleQuestionChange = <K extends keyof CreateQuestionRequest>(
    qIndex: number,
    field: K,
    value: CreateQuestionRequest[K],
  ) => {
    const updated = [...questions];
    updated[qIndex] = {
      ...updated[qIndex],
      [field]: value,
    };
    onChange(updated);
  };

  const handleTypeChange = (qIndex: number, newType: QuestionType) => {
    const q = questions[qIndex];
    if (q.questionType === newType) return;

    const isChoice = isChoiceQuestionType(newType);
    let updatedOptions = [...q.options];
    let updatedConfig = q.questionConfig ?? null;

    if (!isChoice) {
      updatedOptions = [];
      updatedConfig = (createDefaultRichConfig(newType) as Record<string, unknown>) ?? null;
    } else {
      updatedConfig = null;
      if (newType === QuestionType.TRUE_FALSE) {
        updatedOptions = [
          { text: 'True', isCorrect: true },
          { text: 'False', isCorrect: false },
        ];
      } else if (
        q.questionType === QuestionType.TRUE_FALSE ||
        !isChoiceQuestionType(q.questionType) ||
        updatedOptions.length < 2
      ) {
        updatedOptions = [
          { text: 'Option A', isCorrect: true },
          { text: 'Option B', isCorrect: false },
          { text: 'Option C', isCorrect: false },
          { text: 'Option D', isCorrect: false },
        ];
      } else if (
        newType === QuestionType.SINGLE_CHOICE ||
        newType === QuestionType.CODE_SNIPPET
      ) {
        let foundFirst = false;
        updatedOptions = updatedOptions.map((opt) => {
          if (opt.isCorrect && !foundFirst) {
            foundFirst = true;
            return opt;
          }
          return { ...opt, isCorrect: false };
        });
        if (!foundFirst && updatedOptions.length > 0) {
          updatedOptions[0].isCorrect = true;
        }
      }
    }

    const updated = [...questions];
    updated[qIndex] = {
      ...q,
      questionType: newType,
      questionConfig: updatedConfig,
      options: updatedOptions,
    };
    onChange(updated);
  };

  const handleConfigPatch = (qIndex: number, patch: Partial<RichQuestionConfig>) => {
    const q = questions[qIndex];
    const current = (q.questionConfig ?? {}) as RichQuestionConfig;
    const updated = [...questions];
    updated[qIndex] = {
      ...q,
      questionConfig: { ...current, ...patch } as Record<string, unknown>,
    };
    onChange(updated);
  };

  const handleAddOption = (qIndex: number) => {
    const q = questions[qIndex];
    if (q.questionType === QuestionType.TRUE_FALSE) return;
    if (q.options.length >= 8) return;

    const newOption: CreateOptionRequest = {
      text: '',
      isCorrect: false,
    };
    const updated = [...questions];
    updated[qIndex] = {
      ...q,
      options: [...q.options, newOption],
    };
    onChange(updated);
  };

  const handleRemoveOption = (qIndex: number, optIndex: number) => {
    const q = questions[qIndex];
    if (q.questionType === QuestionType.TRUE_FALSE) return;
    if (q.options.length <= 2) return;

    let updatedOptions = q.options.filter((_, idx) => idx !== optIndex);
    const hasCorrect = updatedOptions.some((opt) => opt.isCorrect);
    if (!hasCorrect && updatedOptions.length > 0) {
      updatedOptions = updatedOptions.map((opt, idx) => ({
        ...opt,
        isCorrect: idx === 0,
      }));
    }

    const updated = [...questions];
    updated[qIndex] = {
      ...q,
      options: updatedOptions,
    };
    onChange(updated);
  };

  const handleOptionTextChange = (
    qIndex: number,
    optIndex: number,
    text: string,
  ) => {
    const q = questions[qIndex];
    const updatedOptions = [...q.options];
    updatedOptions[optIndex] = {
      ...updatedOptions[optIndex],
      text,
    };
    const updated = [...questions];
    updated[qIndex] = {
      ...q,
      options: updatedOptions,
    };
    onChange(updated);
  };

  const handleOptionCorrectToggle = (qIndex: number, optIndex: number) => {
    if (disabled) return;
    const q = questions[qIndex];
    let updatedOptions = [...q.options];

    if (q.questionType === QuestionType.MULTIPLE_CHOICE) {
      updatedOptions[optIndex] = {
        ...updatedOptions[optIndex],
        isCorrect: !updatedOptions[optIndex].isCorrect,
      };
    } else {
      updatedOptions = updatedOptions.map((opt, idx) => ({
        ...opt,
        isCorrect: idx === optIndex,
      }));
    }

    const updated = [...questions];
    updated[qIndex] = {
      ...q,
      options: updatedOptions,
    };
    onChange(updated);
  };

  const getQuestionValidationStatus = (q: CreateQuestionRequest) => {
    if (!q.text.trim()) return { valid: false, message: 'Question prompt is empty' };

    const cfg = (q.questionConfig ?? {}) as RichQuestionConfig;
    if (q.questionType === QuestionType.FILL_IN_BLANK) {
      const validAnswers = (cfg.acceptedAnswers ?? []).filter((a) => String(a).trim());
      if (validAnswers.length === 0) {
        return { valid: false, message: 'Add at least 1 accepted answer' };
      }
      return { valid: true, message: 'Ready' };
    }
    if (q.questionType === QuestionType.ORDERING) {
      const validItems = (cfg.items ?? []).filter((item) => item.text.trim());
      if (validItems.length < 2) {
        return { valid: false, message: 'Add at least 2 sequence items' };
      }
      return { valid: true, message: 'Ready' };
    }
    if (q.questionType === QuestionType.MATCHING) {
      const validPairs = (cfg.pairs ?? []).filter((p) => p.left.trim() && p.right.trim());
      if (validPairs.length < 2) {
        return { valid: false, message: 'Add at least 2 complete pairs' };
      }
      return { valid: true, message: 'Ready' };
    }
    if (
      q.questionType === QuestionType.OPEN_ENDED ||
      q.questionType === QuestionType.CODING
    ) {
      return { valid: true, message: 'Ready' };
    }

    if (q.options.length < 2) return { valid: false, message: 'Needs at least 2 options' };
    const correctCount = q.options.filter((o) => o.isCorrect).length;

    if (
      q.questionType === QuestionType.SINGLE_CHOICE ||
      q.questionType === QuestionType.TRUE_FALSE ||
      q.questionType === QuestionType.CODE_SNIPPET
    ) {
      if (correctCount !== 1) {
        return { valid: false, message: 'Must mark exactly 1 correct option' };
      }
    } else if (q.questionType === QuestionType.MULTIPLE_CHOICE) {
      if (correctCount < 1) {
        return { valid: false, message: 'Must mark at least 1 correct option' };
      }
    }

    const hasEmptyOpt = q.options.some((o) => !o.text.trim());
    if (hasEmptyOpt) return { valid: false, message: 'Some option texts are empty' };

    return { valid: true, message: 'Ready' };
  };

  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);

  return (
    <div className={styles.editorContainer}>
      {/* Editor Header Toolbar */}
      <div className={styles.headerBar}>
        <div className={styles.headerStats}>
          <h3 className={styles.headerTitle}>Questions ({questions.length})</h3>
          <Badge variant="neutral" size="sm">
            Total: {totalMarks} Marks
          </Badge>
        </div>

        <div className={styles.headerActions}>
          {questions.length > 1 && (
            <div className={styles.actionGroup}>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExpandAll}
                title="Expand all questions"
              >
                Expand All
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCollapseAll}
                title="Collapse all questions"
              >
                Collapse All
              </Button>
            </div>
          )}

          <div className={styles.actionGroup}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddQuestion(QuestionType.SINGLE_CHOICE)}
              disabled={disabled}
            >
              Add Question
            </Button>
            {onSave && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={onSave}
                disabled={disabled || isSaving}
                isLoading={isSaving}
              >
                Save Draft Questions
              </Button>
            )}
          </div>
        </div>
      </div>

      {questions.length === 0 ? (
        <div className={styles.emptyStateCard}>
          <h3 className={styles.emptyStateTitle}>No questions in this draft version</h3>
          <p className={styles.emptyStateText}>
            Add your first question manually or use AI generation to draft questions directly from topics or documents.
          </p>
          <div className={styles.emptyStateActions}>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => handleAddQuestion(QuestionType.SINGLE_CHOICE)}
              disabled={disabled}
            >
              Add Single Choice
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddQuestion(QuestionType.MULTIPLE_CHOICE)}
              disabled={disabled}
            >
              Add Multiple Choice
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddQuestion(QuestionType.TRUE_FALSE)}
              disabled={disabled}
            >
              Add True/False
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddQuestion(QuestionType.CODE_SNIPPET)}
              disabled={disabled}
            >
              Add Code Snippet
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddQuestion(QuestionType.CODING)}
              disabled={disabled}
            >
              Add Coding Question
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddQuestion(QuestionType.FILL_IN_BLANK)}
              disabled={disabled}
            >
              Add Fill in Blank
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handleAddQuestion(QuestionType.MATCHING)}
              disabled={disabled}
            >
              Add Matching
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.questionsList}>
          {questions.map((question, qIdx) => {
            const isCollapsed = Boolean(collapsedMap[qIdx]);
            const validation = getQuestionValidationStatus(question);

            return (
              <div
                key={question.id || `q-${qIdx}`}
                draggable={!disabled}
                onDragStart={(e) => handleDragStart(e, qIdx)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, qIdx)}
                className={`${styles.questionCard} ${
                  !validation.valid ? styles.cardHasWarning : ''
                } ${draggedIndex === qIdx ? styles.cardDragging : ''}`}
              >
                {/* Card Top Bar */}
                <div className={styles.cardHeader}>
                  <div className={styles.cardHeaderLeft}>
                    {!disabled && (
                      <span
                        className={styles.dragHandle}
                        title="Drag to reorder question"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                          <circle cx="8" cy="5" r="1.5" />
                          <circle cx="16" cy="5" r="1.5" />
                          <circle cx="8" cy="12" r="1.5" />
                          <circle cx="16" cy="12" r="1.5" />
                          <circle cx="8" cy="19" r="1.5" />
                          <circle cx="16" cy="19" r="1.5" />
                        </svg>
                      </span>
                    )}

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleCollapse(qIdx)}
                      title={isCollapsed ? 'Expand Question' : 'Collapse Question'}
                      aria-label={isCollapsed ? 'Expand Question' : 'Collapse Question'}
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        {isCollapsed ? <polyline points="9 18 15 12 9 6" /> : <polyline points="6 9 12 15 18 9" />}
                      </svg>
                    </Button>

                    <Badge variant="brand">Question {qIdx + 1}</Badge>

                    {validation.valid ? (
                      <Badge variant="success" size="sm">Ready</Badge>
                    ) : (
                      <Badge variant="warning" size="sm">{validation.message}</Badge>
                    )}
                  </div>

                  {/* Actions: Reorder, Duplicate, Remove */}
                  <div className={styles.cardHeaderActions}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleMoveQuestion(qIdx, 'up')}
                      disabled={disabled || qIdx === 0}
                      title="Move Question Up"
                      aria-label={`Move question ${qIdx + 1} up`}
                    >
                      ↑ Up
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleMoveQuestion(qIdx, 'down')}
                      disabled={disabled || qIdx === questions.length - 1}
                      title="Move Question Down"
                      aria-label={`Move question ${qIdx + 1} down`}
                    >
                      ↓ Down
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleDuplicateQuestion(qIdx)}
                      disabled={disabled}
                      title="Duplicate Question"
                    >
                      Duplicate
                    </Button>

                    {confirmRemoveIndex === qIdx ? (
                      <>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => handleRemoveQuestion(qIdx)}
                          disabled={disabled}
                        >
                          Confirm
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmRemoveIndex(null)}
                          disabled={disabled}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setConfirmRemoveIndex(qIdx)}
                        disabled={disabled}
                        title="Delete Question"
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                </div>

                {/* Collapsed Preview */}
                {isCollapsed ? (
                  <div
                    className={styles.collapsedPreview}
                    onClick={() => toggleCollapse(qIdx)}
                  >
                    <span className={styles.collapsedPrompt}>
                      {question.text || '(Untitled question prompt)'}
                    </span>
                    <span className={styles.collapsedMeta}>
                      {isChoiceQuestionType(question.questionType)
                        ? `${question.options.length} options`
                        : formatQuestionTypeLabel(question.questionType)}{' '}
                      · {question.marks} marks
                    </span>
                  </div>
                ) : (
                  <>
                    {/* Question Prompt Input */}
                    <div className={styles.fieldGroup}>
                      <label htmlFor={`q-text-${qIdx}`} className={styles.fieldLabel}>
                        Question Prompt
                      </label>
                      <textarea
                        id={`q-text-${qIdx}`}
                        rows={3}
                        value={question.text}
                        onChange={(e) =>
                          handleQuestionChange(qIdx, 'text', e.target.value)
                        }
                        placeholder="Type your question prompt here... Wrap math in $...$ or code in ```python ... ```"
                        required
                        disabled={disabled}
                        className={styles.promptTextarea}
                      />
                      <MathSnippetBar
                        disabled={disabled}
                        onInsert={(snippet) =>
                          handleQuestionChange(
                            qIdx,
                            'text',
                            question.text ? `${question.text} ${snippet}` : snippet,
                          )
                        }
                      />
                      {hasRichMarkup(question.text) && (
                        <div
                          style={{
                            marginTop: '8px',
                            padding: '10px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--color-border)',
                            background: 'var(--color-bg-subtle)',
                            fontSize: '0.875rem',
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
                            Live Math & Code Preview
                          </div>
                          <MathText text={question.text} />
                        </div>
                      )}
                    </div>

                    {/* Metadata Controls Grid */}
                    <div className={styles.metaGrid}>
                      <div className={styles.fieldGroup}>
                        <label htmlFor={`type-${qIdx}`} className={styles.fieldLabel}>
                          Question Type
                        </label>
                        <select
                          id={`type-${qIdx}`}
                          value={question.questionType}
                          onChange={(e) =>
                            handleTypeChange(qIdx, e.target.value as QuestionType)
                          }
                          disabled={disabled}
                          className={styles.selectInput}
                        >
                          <option value={QuestionType.SINGLE_CHOICE}>Single Choice</option>
                          <option value={QuestionType.MULTIPLE_CHOICE}>Multiple Choice</option>
                          <option value={QuestionType.TRUE_FALSE}>True / False</option>
                          <option value={QuestionType.CODE_SNIPPET}>Code Snippet (MCQ)</option>
                          <option value={QuestionType.CODING}>Coding Question (Write Code)</option>
                          <option value={QuestionType.FILL_IN_BLANK}>Fill in the Blank / Numeric</option>
                          <option value={QuestionType.ORDERING}>Ordering / Sequence</option>
                          <option value={QuestionType.MATCHING}>Match the Following</option>
                          <option value={QuestionType.OPEN_ENDED}>Short / Open Answer</option>
                        </select>
                      </div>

                      {passages.length > 0 && (
                        <div className={styles.fieldGroup}>
                          <label htmlFor={`passage-${qIdx}`} className={styles.fieldLabel}>
                            Reading Passage
                          </label>
                          <select
                            id={`passage-${qIdx}`}
                            value={question.passageId ?? ''}
                            onChange={(e) =>
                              handleQuestionChange(
                                qIdx,
                                'passageId',
                                e.target.value || null,
                              )
                            }
                            disabled={disabled}
                            className={styles.selectInput}
                          >
                            <option value="">None</option>
                            {passages.map((p, pIdx) => (
                              <option key={p.id} value={p.id}>
                                Passage {pIdx + 1}: {p.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className={styles.fieldGroup}>
                        <label htmlFor={`marks-${qIdx}`} className={styles.fieldLabel}>
                          Marks (+ Correct)
                        </label>
                        <input
                          id={`marks-${qIdx}`}
                          type="number"
                          min={0.25}
                          max={100}
                          step={0.25}
                          value={question.marks}
                          onChange={(e) =>
                            handleQuestionChange(
                              qIdx,
                              'marks',
                              Math.max(0.25, Number(e.target.value) || 1),
                            )
                          }
                          disabled={disabled}
                          className={styles.numberInput}
                        />
                      </div>

                      <div className={styles.fieldGroup}>
                        <label htmlFor={`neg-marks-${qIdx}`} className={styles.fieldLabel}>
                          Negative Marks (- Wrong)
                        </label>
                        <input
                          id={`neg-marks-${qIdx}`}
                          type="number"
                          min={0}
                          max={100}
                          step={0.25}
                          value={question.negativeMarks ?? 0}
                          onChange={(e) =>
                            handleQuestionChange(
                              qIdx,
                              'negativeMarks',
                              Math.max(0, Number(e.target.value) || 0),
                            )
                          }
                          disabled={disabled}
                          className={styles.numberInput}
                        />
                      </div>
                    </div>

                    {/* Answer Builder Section */}
                    {isChoiceQuestionType(question.questionType) ? (
                      <div className={styles.optionsSection}>
                        <div className={styles.optionsHeader}>
                          <div className={styles.optionsTitleGroup}>
                            <span className={styles.fieldLabel}>Answer Options</span>
                            <span className={styles.fieldSubtext}>
                              {question.questionType === QuestionType.MULTIPLE_CHOICE
                                ? 'Check all options that apply'
                                : 'Select exactly one correct option'}
                            </span>
                          </div>

                          {question.questionType !== QuestionType.TRUE_FALSE &&
                            question.options.length < 8 && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleAddOption(qIdx)}
                                disabled={disabled}
                              >
                                Add Option
                              </Button>
                            )}
                        </div>

                        <div className={styles.optionsList}>
                          {question.options.map((option, optIdx) => (
                            <div
                              key={option.id || `opt-${optIdx}`}
                              className={`${styles.optionRow} ${
                                option.isCorrect ? styles.optionRowCorrect : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => handleOptionCorrectToggle(qIdx, optIdx)}
                                disabled={disabled}
                                className={`${styles.correctToggleBtn} ${
                                  option.isCorrect ? styles.correctToggleBtnActive : ''
                                }`}
                                title={
                                  option.isCorrect
                                    ? 'Marked as correct option'
                                    : 'Click to mark this option as correct'
                                }
                              >
                                {option.isCorrect ? (
                                  <>
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                      <polyline points="20 6 9 17 4 12" />
                                    </svg> Correct
                                  </>
                                ) : (
                                  String.fromCharCode(65 + optIdx)
                                )}
                              </button>

                              <input
                                type="text"
                                value={option.text}
                                onChange={(e) =>
                                  handleOptionTextChange(qIdx, optIdx, e.target.value)
                                }
                                placeholder={`Option ${String.fromCharCode(65 + optIdx)} text`}
                                disabled={
                                  disabled ||
                                  question.questionType === QuestionType.TRUE_FALSE
                                }
                                className={styles.optionInput}
                              />

                              {question.questionType !== QuestionType.TRUE_FALSE && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveOption(qIdx, optIdx)}
                                  disabled={disabled || question.options.length <= 2}
                                  className={styles.removeOptionBtn}
                                  title="Remove this option"
                                  aria-label={`Remove option ${String.fromCharCode(65 + optIdx)}`}
                                >
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <line x1="18" y1="6" x2="6" y2="18" />
                                    <line x1="6" y1="6" x2="18" y2="18" />
                                  </svg>
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : question.questionType === QuestionType.FILL_IN_BLANK ? (
                      <div className={styles.optionsSection}>
                        {(() => {
                          const cfg = (question.questionConfig ?? {}) as RichQuestionConfig;
                          const accepted = cfg.acceptedAnswers?.length ? cfg.acceptedAnswers : [''];
                          return (
                            <>
                              <div className={styles.optionsHeader}>
                                <div className={styles.optionsTitleGroup}>
                                  <span className={styles.fieldLabel}>Accepted Answers</span>
                                  <span className={styles.fieldSubtext}>
                                    Any matching answer scores full marks. For JEE/Physics numerical answers, set an optional numeric tolerance.
                                  </span>
                                </div>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={disabled}
                                  onClick={() =>
                                    handleConfigPatch(qIdx, {
                                      acceptedAnswers: [...accepted, ''],
                                    })
                                  }
                                >
                                  + Add Variant
                                </Button>
                              </div>
                              <div className={styles.optionsList}>
                                {accepted.map((ans, aIdx) => (
                                  <div key={aIdx} className={styles.optionRow}>
                                    <span className={styles.correctToggleBtn}>#{aIdx + 1}</span>
                                    <input
                                      type="text"
                                      value={ans}
                                      disabled={disabled}
                                      className={styles.optionInput}
                                      placeholder="e.g., 9.81 or New Delhi"
                                      onChange={(e) => {
                                        const next = [...accepted];
                                        next[aIdx] = e.target.value;
                                        handleConfigPatch(qIdx, { acceptedAnswers: next });
                                      }}
                                    />
                                    {accepted.length > 1 && (
                                      <button
                                        type="button"
                                        disabled={disabled}
                                        className={styles.removeOptionBtn}
                                        onClick={() =>
                                          handleConfigPatch(qIdx, {
                                            acceptedAnswers: accepted.filter((_, i) => i !== aIdx),
                                          })
                                        }
                                      >
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                          <line x1="18" y1="6" x2="6" y2="18" />
                                          <line x1="6" y1="6" x2="18" y2="18" />
                                        </svg>
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', marginTop: '10px' }}>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}>
                                  <input
                                    type="checkbox"
                                    disabled={disabled}
                                    checked={Boolean(cfg.caseSensitive)}
                                    onChange={(e) =>
                                      handleConfigPatch(qIdx, { caseSensitive: e.target.checked })
                                    }
                                  />
                                  <span>Case-sensitive matching</span>
                                </label>
                                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem' }}>
                                  <span>Numeric Tolerance (±):</span>
                                  <input
                                    type="number"
                                    min={0}
                                    step={0.01}
                                    disabled={disabled}
                                    placeholder="None"
                                    value={cfg.numericTolerance ?? ''}
                                    onChange={(e) => {
                                      const val = e.target.value.trim();
                                      handleConfigPatch(qIdx, {
                                        numericTolerance: val === '' ? undefined : Math.max(0, Number(val)),
                                      });
                                    }}
                                    className={styles.numberInput}
                                    style={{ width: '100px' }}
                                  />
                                </label>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    ) : question.questionType === QuestionType.ORDERING ? (
                      <div className={styles.optionsSection}>
                        {(() => {
                          const cfg = (question.questionConfig ?? {}) as RichQuestionConfig;
                          const items = cfg.items ?? [];
                          return (
                            <>
                              <div className={styles.optionsHeader}>
                                <div className={styles.optionsTitleGroup}>
                                  <span className={styles.fieldLabel}>Correct Sequence Order</span>
                                  <span className={styles.fieldSubtext}>
                                    Enter steps in the exact correct order. Students receive a shuffled list to rearrange.
                                  </span>
                                </div>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={disabled || items.length >= 10}
                                  onClick={() =>
                                    handleConfigPatch(qIdx, {
                                      items: [
                                        ...items,
                                        {
                                          id: `item-${Date.now()}-${items.length + 1}`,
                                          text: '',
                                          correctPosition: items.length + 1,
                                        },
                                      ],
                                    })
                                  }
                                >
                                  + Add Step
                                </Button>
                              </div>
                              <div className={styles.optionsList}>
                                {items.map((item, iIdx) => (
                                  <div key={item.id} className={styles.optionRow}>
                                    <span className={styles.correctToggleBtn}>#{iIdx + 1}</span>
                                    <input
                                      type="text"
                                      value={item.text}
                                      disabled={disabled}
                                      className={styles.optionInput}
                                      placeholder={`Step ${iIdx + 1} text`}
                                      onChange={(e) => {
                                        const next = items.map((it, idx) =>
                                          idx === iIdx
                                            ? { ...it, text: e.target.value, correctPosition: idx + 1 }
                                            : { ...it, correctPosition: idx + 1 },
                                        );
                                        handleConfigPatch(qIdx, { items: next });
                                      }}
                                    />
                                    <button
                                      type="button"
                                      disabled={disabled || items.length <= 2}
                                      className={styles.removeOptionBtn}
                                      onClick={() => {
                                        const next = items
                                          .filter((_, idx) => idx !== iIdx)
                                          .map((it, idx) => ({ ...it, correctPosition: idx + 1 }));
                                        handleConfigPatch(qIdx, { items: next });
                                      }}
                                    >
                                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                      </svg>
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    ) : question.questionType === QuestionType.MATCHING ? (
                      <div className={styles.optionsSection}>
                        {(() => {
                          const cfg = (question.questionConfig ?? {}) as RichQuestionConfig;
                          const pairs = cfg.pairs ?? [];
                          return (
                            <>
                              <div className={styles.optionsHeader}>
                                <div className={styles.optionsTitleGroup}>
                                  <span className={styles.fieldLabel}>Matching Pairs</span>
                                  <span className={styles.fieldSubtext}>
                                    Enter each left term with its correct right match. Column B is automatically shuffled for students.
                                  </span>
                                </div>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={disabled || pairs.length >= 10}
                                  onClick={() =>
                                    handleConfigPatch(qIdx, {
                                      pairs: [
                                        ...pairs,
                                        {
                                          id: `pair-${Date.now()}-${pairs.length + 1}`,
                                          left: '',
                                          right: '',
                                        },
                                      ],
                                    })
                                  }
                                >
                                  + Add Pair
                                </Button>
                              </div>
                              <div className={styles.optionsList}>
                                {pairs.map((pair, pIdx) => (
                                  <div key={pair.id} className={styles.optionRow}>
                                    <span className={styles.correctToggleBtn}>{pIdx + 1}</span>
                                    <input
                                      type="text"
                                      value={pair.left}
                                      disabled={disabled}
                                      className={styles.optionInput}
                                      placeholder="Column A (Term / Formula)"
                                      onChange={(e) => {
                                        const next = pairs.map((p, idx) =>
                                          idx === pIdx ? { ...p, left: e.target.value } : p,
                                        );
                                        handleConfigPatch(qIdx, { pairs: next });
                                      }}
                                    />
                                    <span style={{ color: 'var(--color-text-muted)', fontWeight: 700 }}>→</span>
                                    <input
                                      type="text"
                                      value={pair.right}
                                      disabled={disabled}
                                      className={styles.optionInput}
                                      placeholder="Column B (Correct Match)"
                                      onChange={(e) => {
                                        const next = pairs.map((p, idx) =>
                                          idx === pIdx ? { ...p, right: e.target.value } : p,
                                        );
                                        handleConfigPatch(qIdx, { pairs: next });
                                      }}
                                    />
                                    <button
                                      type="button"
                                      disabled={disabled || pairs.length <= 2}
                                      className={styles.removeOptionBtn}
                                      onClick={() =>
                                        handleConfigPatch(qIdx, {
                                          pairs: pairs.filter((_, idx) => idx !== pIdx),
                                        })
                                      }
                                    >
                                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <line x1="18" y1="6" x2="6" y2="18" />
                                        <line x1="6" y1="6" x2="18" y2="18" />
                                      </svg>
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    ) : question.questionType === QuestionType.CODING ? (
                      <div className={styles.optionsSection}>
                        {(() => {
                          const cfg = (question.questionConfig ?? {}) as RichQuestionConfig;
                          const lang = cfg.programmingLanguage || 'python';
                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                              <div className={styles.optionsTitleGroup}>
                                <span className={styles.fieldLabel}>Coding Question Configuration</span>
                                <span className={styles.fieldSubtext}>
                                  Students write code in a monospace editor with starter code. Auto-grading checks reference solution & key rubric constructs (starter code alone never passes).
                                </span>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
                                <div className={styles.fieldGroup}>
                                  <label className={styles.fieldLabel}>Programming Language</label>
                                  <select
                                    value={lang}
                                    disabled={disabled}
                                    className={styles.selectInput}
                                    onChange={(e) =>
                                      handleConfigPatch(qIdx, { programmingLanguage: e.target.value })
                                    }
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

                                <div className={styles.fieldGroup}>
                                  <label className={styles.fieldLabel}>
                                    Expected Output / Sample I/O (Shown to Students)
                                  </label>
                                  <input
                                    type="text"
                                    disabled={disabled}
                                    className={styles.optionInput}
                                    placeholder="e.g., Input: [1, 2, 3] -> Output: 6"
                                    value={cfg.expectedOutput ?? ''}
                                    onChange={(e) =>
                                      handleConfigPatch(qIdx, { expectedOutput: e.target.value })
                                    }
                                  />
                                </div>
                              </div>

                              <div className={styles.fieldGroup}>
                                <label className={styles.fieldLabel}>
                                  Starter Code (Pre-filled in Student Editor)
                                </label>
                                <textarea
                                  rows={4}
                                  disabled={disabled}
                                  spellCheck={false}
                                  className={styles.promptTextarea}
                                  style={{ fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace", fontSize: '0.84rem' }}
                                  placeholder="def solve(nums):&#10;    # Write your solution here&#10;    pass"
                                  value={cfg.starterCode ?? ''}
                                  onChange={(e) =>
                                    handleConfigPatch(qIdx, { starterCode: e.target.value })
                                  }
                                />
                              </div>

                              <div className={styles.fieldGroup}>
                                <label className={styles.fieldLabel}>
                                  Reference Solution (Hidden during exam · Shown in Results & Answer Key)
                                </label>
                                <textarea
                                  rows={5}
                                  disabled={disabled}
                                  spellCheck={false}
                                  className={styles.promptTextarea}
                                  style={{ fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace", fontSize: '0.84rem' }}
                                  placeholder="def solve(nums):&#10;    return sum(nums)"
                                  value={cfg.sampleSolution ?? ''}
                                  onChange={(e) =>
                                    handleConfigPatch(qIdx, { sampleSolution: e.target.value })
                                  }
                                />
                                {cfg.sampleSolution?.trim() && (
                                  <div style={{ marginTop: '6px' }}>
                                    <MathText
                                      text={`\`\`\`${lang}\n${cfg.sampleSolution}\n\`\`\``}
                                    />
                                  </div>
                                )}
                              </div>

                              <div className={styles.fieldGroup}>
                                <label className={styles.fieldLabel}>
                                  Key Constructs / Rubric Keywords (comma-separated, ≥60% match grades correct)
                                </label>
                                <input
                                  type="text"
                                  disabled={disabled}
                                  className={styles.optionInput}
                                  placeholder="e.g., def , return, for , append"
                                  value={(cfg.rubricKeywords ?? []).join(', ')}
                                  onChange={(e) =>
                                    handleConfigPatch(qIdx, {
                                      rubricKeywords: e.target.value
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                    })
                                  }
                                />
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    ) : (
                      <div className={styles.optionsSection}>
                        {(() => {
                          const cfg = (question.questionConfig ?? {}) as RichQuestionConfig;
                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                              <div className={styles.optionsTitleGroup}>
                                <span className={styles.fieldLabel}>Open-Ended Grading Rubric</span>
                                <span className={styles.fieldSubtext}>
                                  Responses containing at least 60% of rubric keywords are auto-graded as correct; leave keywords blank to accept any substantive response.
                                </span>
                              </div>
                              <div className={styles.fieldGroup}>
                                <label className={styles.fieldLabel}>
                                  Rubric Keywords (comma-separated)
                                </label>
                                <input
                                  type="text"
                                  disabled={disabled}
                                  className={styles.optionInput}
                                  placeholder="e.g., chlorophyll, sunlight, glucose"
                                  value={(cfg.rubricKeywords ?? []).join(', ')}
                                  onChange={(e) =>
                                    handleConfigPatch(qIdx, {
                                      rubricKeywords: e.target.value
                                        .split(',')
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                    })
                                  }
                                />
                              </div>
                              <div className={styles.fieldGroup}>
                                <label className={styles.fieldLabel}>
                                  Model / Sample Answer (Shown in Answer Key & Result Review)
                                </label>
                                <textarea
                                  rows={2}
                                  disabled={disabled}
                                  className={styles.promptTextarea}
                                  placeholder="Write an ideal short answer..."
                                  value={cfg.sampleAnswer ?? ''}
                                  onChange={(e) =>
                                    handleConfigPatch(qIdx, { sampleAnswer: e.target.value })
                                  }
                                />
                              </div>
                              <div style={{ maxWidth: '180px' }}>
                                <label className={styles.fieldLabel}>Max Words</label>
                                <input
                                  type="number"
                                  min={20}
                                  max={1000}
                                  disabled={disabled}
                                  className={styles.numberInput}
                                  value={cfg.maxWords ?? 150}
                                  onChange={(e) =>
                                    handleConfigPatch(qIdx, {
                                      maxWords: Math.max(20, Number(e.target.value) || 150),
                                    })
                                  }
                                />
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
