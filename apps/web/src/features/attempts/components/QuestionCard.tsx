import { useEffect, useMemo, useState } from 'react';
import type {
  AttemptQuestionResponse,
  QuestionSaveStatus,
} from '../types/attempt.types.ts';
import { QuestionType } from '../../quizzes/types/quiz.types.ts';
import { sanitizeLearnerQuestion } from '../utils/attempt-persistence.ts';
import { MathText, formatCodeLanguageLabel } from '../../../components/ui/MathText/MathText.tsx';
import { ReadAloudButton } from '../../../components/ui/ReadAloudButton.tsx';
import type { ReadingPassage } from '../../study/types/study.types.ts';
import {
  countWords,
  formatQuestionTypeLabel,
  isChoiceQuestionType,
  type AnswerResponsePayload,
} from '../../../lib/utils/rich-questions.ts';

export interface QuestionCardProps {
  question: AttemptQuestionResponse;
  questionNumber: number;
  totalQuestions: number;
  selectedOptionIds: string[];
  onOptionSelect: (optionId: string) => void;
  responsePayload?: AnswerResponsePayload | null;
  onRichResponseSave?: (payload: AnswerResponsePayload) => void;
  passage?: ReadingPassage | null;
  fontScale?: number;
  saveStatus?: QuestionSaveStatus;
  saveError?: string | null;
  onRetrySave?: () => void;
  disabled?: boolean;
}

export function QuestionCard({
  question,
  questionNumber,
  totalQuestions,
  selectedOptionIds,
  onOptionSelect,
  responsePayload = null,
  onRichResponseSave,
  passage = null,
  fontScale = 1,
  saveStatus = 'idle',
  saveError = null,
  onRetrySave,
  disabled = false,
}: QuestionCardProps) {
  const safeQuestion = sanitizeLearnerQuestion(question);
  const isChoice = isChoiceQuestionType(safeQuestion.questionType);
  const isMultiple = safeQuestion.questionType === QuestionType.MULTIPLE_CHOICE;

  const [isPassageExpanded, setIsPassageExpanded] = useState(true);
  const initialDraftText =
    responsePayload?.textAnswer ??
    (safeQuestion.questionType === QuestionType.CODING
      ? (safeQuestion.questionConfig?.starterCode ?? '')
      : '');
  const [draftText, setDraftText] = useState<string>(initialDraftText);

  useEffect(() => {
    setDraftText(
      responsePayload?.textAnswer ??
        (safeQuestion.questionType === QuestionType.CODING
          ? (safeQuestion.questionConfig?.starterCode ?? '')
          : ''),
    );
  }, [
    safeQuestion.id,
    safeQuestion.questionType,
    safeQuestion.questionConfig?.starterCode,
    responsePayload?.textAnswer,
  ]);

  const orderingItems = useMemo(() => {
    const rawItems = safeQuestion.questionConfig?.items ?? [];
    const savedIds = responsePayload?.orderedItemIds ?? [];
    if (savedIds.length === rawItems.length && savedIds.length > 0) {
      const byId = new Map(rawItems.map((it) => [it.id, it]));
      const ordered = savedIds
        .map((id) => byId.get(id))
        .filter((it): it is { id: string; text: string } => Boolean(it));
      if (ordered.length === rawItems.length) return ordered;
    }
    return rawItems;
  }, [safeQuestion.questionConfig?.items, responsePayload?.orderedItemIds]);

  const matchingLeftItems = useMemo(
    () => safeQuestion.questionConfig?.leftItems ?? [],
    [safeQuestion.questionConfig?.leftItems],
  );
  const matchingRightOptions = useMemo(
    () => safeQuestion.questionConfig?.rightOptions ?? [],
    [safeQuestion.questionConfig?.rightOptions],
  );
  const matchedPairs = responsePayload?.matchedPairs ?? {};

  useEffect(() => {
    if (disabled || !isChoice) {
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      const key = e.key.toUpperCase();
      let index = -1;

      if (e.key >= '1' && e.key <= '9') {
        index = parseInt(e.key, 10) - 1;
      } else if (key >= 'A' && key <= 'Z') {
        index = key.charCodeAt(0) - 65;
      }

      if (index >= 0 && index < safeQuestion.options.length) {
        e.preventDefault();
        onOptionSelect(safeQuestion.options[index].id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [safeQuestion.options, onOptionSelect, disabled, isChoice]);

  const getTypeLabel = (type: string) => formatQuestionTypeLabel(type);

  const getOptionLetter = (index: number) => {
    return String.fromCharCode(65 + index);
  };

  const handleOrderingMove = (fromIdx: number, direction: 'up' | 'down') => {
    if (disabled || !onRichResponseSave) return;
    const toIdx = direction === 'up' ? fromIdx - 1 : fromIdx + 1;
    if (toIdx < 0 || toIdx >= orderingItems.length) return;
    const next = [...orderingItems];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    onRichResponseSave({ orderedItemIds: next.map((it) => it.id) });
  };

  const handleMatchSelect = (leftId: string, rightVal: string) => {
    if (disabled || !onRichResponseSave) return;
    const next = { ...matchedPairs };
    if (!rightVal) {
      delete next[leftId];
    } else {
      next[leftId] = rightVal;
    }
    onRichResponseSave({ matchedPairs: next });
  };

  const handleTextSave = () => {
    if (disabled || !onRichResponseSave) return;
    if (safeQuestion.questionType === QuestionType.CODING) {
      onRichResponseSave({
        textAnswer: draftText,
        codeLanguage: safeQuestion.questionConfig?.programmingLanguage || 'python',
      });
      return;
    }
    onRichResponseSave({ textAnswer: draftText });
  };

  const getHintText = () => {
    switch (safeQuestion.questionType) {
      case QuestionType.MULTIPLE_CHOICE:
        return 'Select all options that apply. Click a selected option again to remove it.';
      case QuestionType.CODE_SNIPPET:
        return 'Read the code snippet carefully and select the single best option.';
      case QuestionType.CODING:
        return 'Write your code solution in the editor below. Press Tab for indentation and save your code before submitting.';
      case QuestionType.FILL_IN_BLANK:
        return safeQuestion.questionConfig?.isNumeric
          ? 'Enter your numerical answer and tap Save Answer (or tap outside the field).'
          : 'Type your answer cleanly in the box below. Your response saves automatically on blur.';
      case QuestionType.ORDERING:
        return 'Use the Up and Down buttons to arrange all steps into the correct order.';
      case QuestionType.MATCHING:
        return 'Match each item in Column A with its corresponding choice from Column B.';
      case QuestionType.OPEN_ENDED:
        return 'Write a concise, clear response in your own words.';
      default:
        return 'Select one option. You can change your choice before submitting.';
    }
  };

  const readAloudText = passage
    ? `${passage.title}. ${passage.content}. Question ${questionNumber}. ${safeQuestion.text}`
    : safeQuestion.text;

  return (
    <article
      className="question-card"
      aria-labelledby={`question-${safeQuestion.id}-title`}
      data-question-id={safeQuestion.id}
      data-question-type={safeQuestion.questionType}
      style={fontScale !== 1 ? { fontSize: `${fontScale}em` } : undefined}
    >
      <div className="question-card-header" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <div className="question-meta">
          <span className="question-number-badge">
            Question {questionNumber} of {totalQuestions}
          </span>
          <span className="badge badge-secondary badge-sm">
            {getTypeLabel(safeQuestion.questionType)}
          </span>
          <span className="badge badge-primary badge-sm">
            +{safeQuestion.marks} mark{safeQuestion.marks !== 1 ? 's' : ''}
          </span>
          {safeQuestion.negativeMarks !== undefined && safeQuestion.negativeMarks > 0 && (
            <span className="badge badge-danger badge-sm">
              -{safeQuestion.negativeMarks} wrong
            </span>
          )}
        </div>

        <div
          style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}
          aria-live="polite"
          data-save-status={saveStatus}
        >
          <ReadAloudButton text={readAloudText} label="Read" size="sm" />
          {saveStatus === 'saving' && (
            <span className="saving-pill" role="status">
              <span className="saving-spinner" aria-hidden="true" />
              Saving...
            </span>
          )}
          {saveStatus === 'saved' && (
            <span className="saved-pill" role="status">
              <svg className="saved-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z"
                  clipRule="evenodd"
                />
              </svg>
              Saved
            </span>
          )}
          {saveStatus === 'error' && (
            <span className="badge badge-danger badge-sm" role="alert">
              Save failed
            </span>
          )}
          {saveStatus === 'error' && onRetrySave && !disabled && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onRetrySave}
              aria-label={`Retry saving answer for question ${questionNumber}`}
            >
              Retry Save
            </button>
          )}
        </div>
      </div>

      {passage && (
        <section
          aria-label={`Reading passage: ${passage.title}`}
          style={{
            marginBottom: '16px',
            padding: '14px 16px',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
            background: 'var(--color-bg-subtle)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
            <strong style={{ fontSize: '0.88rem', color: 'var(--color-text-primary)' }}>
              Reading Passage: {passage.title}
            </strong>
            <button
              type="button"
              onClick={() => setIsPassageExpanded((prev) => !prev)}
              style={{
                border: '1px solid var(--color-border)',
                borderRadius: '6px',
                background: 'var(--color-surface)',
                color: 'var(--color-text-secondary)',
                padding: '4px 10px',
                fontSize: '0.75rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {isPassageExpanded ? 'Hide Passage' : 'Show Passage'}
            </button>
          </div>
          {isPassageExpanded && (
            <div
              style={{
                marginTop: '10px',
                fontSize: '0.92rem',
                lineHeight: 1.65,
                whiteSpace: 'pre-wrap',
                color: 'var(--color-text-primary)',
                maxHeight: '260px',
                overflowY: 'auto',
              }}
            >
              <MathText text={passage.content} />
            </div>
          )}
        </section>
      )}

      <div className="question-prompt">
        <h2
          id={`question-${safeQuestion.id}-title`}
          style={{ fontSize: 'inherit', fontWeight: 'inherit', margin: 0 }}
        >
          <MathText text={safeQuestion.text} />
        </h2>
      </div>

      <div className="question-hint">
        <svg className="hint-icon" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path
            fillRule="evenodd"
            d="M15 8A7 7 0 1 1 1 8a7 7 0 0 1 14 0ZM9 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM6.75 8a.75.75 0 0 0 0 1.5h.75v2.25a.75.75 0 0 0 1.5 0v-3a.75.75 0 0 0-.75-.75h-1.5Z"
            clipRule="evenodd"
          />
        </svg>
        <span>{getHintText()}</span>
      </div>

      {saveStatus === 'error' && saveError && (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
            padding: '12px 16px',
            marginBottom: '16px',
            borderRadius: '8px',
            backgroundColor: 'var(--danger-bg, #fef2f2)',
            border: '1px solid var(--danger-border, #fecaca)',
            color: 'var(--danger-text, #b91c1c)',
            fontSize: '0.875rem',
          }}
        >
          <span>
            <strong>Answer not yet saved:</strong> {saveError} Your selection is preserved locally.
          </span>
          {onRetrySave && !disabled && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onRetrySave}
            >
              Retry Now
            </button>
          )}
        </div>
      )}

      {isChoice ? (
        <div
          className="options-list"
          role={isMultiple ? 'group' : 'radiogroup'}
          aria-label={`Answer options for question ${questionNumber}`}
        >
          {safeQuestion.options.map((option, index) => {
            const isSelected = selectedOptionIds.includes(option.id);
            const letter = getOptionLetter(index);

            return (
              <div
                key={option.id}
                onClick={() => {
                  if (!disabled) {
                    onOptionSelect(option.id);
                  }
                }}
                className={`option-row ${isSelected ? 'option-selected' : ''}`}
                style={
                  disabled
                    ? { opacity: 0.65, cursor: 'not-allowed' }
                    : undefined
                }
                role={isMultiple ? 'checkbox' : 'radio'}
                aria-checked={isSelected}
                aria-disabled={disabled}
                aria-label={`Option ${letter}: ${option.text}`}
                data-option-id={option.id}
                data-selected={isSelected ? 'true' : 'false'}
                tabIndex={disabled ? -1 : 0}
                onKeyDown={(e) => {
                  if (disabled) return;
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault();
                    onOptionSelect(option.id);
                  }
                }}
              >
                <div className="option-control">
                  <div
                    className={`custom-control-box ${
                      isMultiple ? 'control-checkbox' : 'control-radio'
                    }`}
                  >
                    {isSelected && (
                      <svg
                        className="control-check-icon"
                        viewBox="0 0 16 16"
                        fill="currentColor"
                        aria-hidden="true"
                      >
                        <path
                          fillRule="evenodd"
                          d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z"
                          clipRule="evenodd"
                        />
                      </svg>
                    )}
                  </div>
                  <span className="option-letter">{letter}</span>
                </div>

                <div className="option-content">
                  <span className="option-text">
                    <MathText text={option.text} />
                  </span>
                </div>

                <div className="option-key-hint" aria-hidden="true">
                  <kbd>{index + 1}</kbd>
                </div>
              </div>
            );
          })}
        </div>
      ) : safeQuestion.questionType === QuestionType.FILL_IN_BLANK ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <input
            type={safeQuestion.questionConfig?.isNumeric ? 'text' : 'text'}
            inputMode={safeQuestion.questionConfig?.isNumeric ? 'decimal' : 'text'}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onBlur={handleTextSave}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleTextSave();
              }
            }}
            disabled={disabled}
            placeholder={
              safeQuestion.questionConfig?.isNumeric
                ? 'Type your numerical answer (e.g., 9.81)'
                : 'Type your answer here...'
            }
            aria-label={`Answer input for question ${questionNumber}`}
            style={{
              width: '100%',
              minHeight: '48px',
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1.5px solid var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-text-primary)',
              fontSize: '1rem',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={disabled}
              onClick={handleTextSave}
              style={{ minHeight: '40px', padding: '0 16px' }}
            >
              Save Answer
            </button>
          </div>
        </div>
      ) : safeQuestion.questionType === QuestionType.ORDERING ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {orderingItems.map((item, idx) => (
            <div
              key={item.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '12px 14px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                <span
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    background: 'var(--color-bg-subtle)',
                    border: '1px solid var(--color-border)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </span>
                <span style={{ color: 'var(--color-text-primary)', fontWeight: 500 }}>
                  <MathText text={item.text} />
                </span>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={disabled || idx === 0}
                  onClick={() => handleOrderingMove(idx, 'up')}
                  aria-label={`Move "${item.text}" up`}
                  style={{ minHeight: '40px', minWidth: '44px' }}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={disabled || idx === orderingItems.length - 1}
                  onClick={() => handleOrderingMove(idx, 'down')}
                  aria-label={`Move "${item.text}" down`}
                  style={{ minHeight: '40px', minWidth: '44px' }}
                >
                  ↓
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : safeQuestion.questionType === QuestionType.MATCHING ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {matchingLeftItems.map((leftItem, idx) => (
            <div
              key={leftItem.id}
              style={{
                display: 'grid',
                gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
                gap: '12px',
                alignItems: 'center',
                padding: '12px 14px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-surface)',
              }}
            >
              <div style={{ fontWeight: 600, color: 'var(--color-text-primary)' }}>
                {idx + 1}. <MathText text={leftItem.left} />
              </div>
              <select
                value={matchedPairs[leftItem.id] ?? ''}
                onChange={(e) => handleMatchSelect(leftItem.id, e.target.value)}
                disabled={disabled}
                aria-label={`Match for ${leftItem.left}`}
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '0 12px',
                  borderRadius: '8px',
                  border: '1.5px solid var(--color-border)',
                  background: 'var(--color-bg-subtle)',
                  color: 'var(--color-text-primary)',
                  fontSize: '0.92rem',
                }}
              >
                <option value="">Select match...</option>
                {matchingRightOptions.map((optText, oIdx) => (
                  <option key={`${optText}-${oIdx}`} value={optText}>
                    {optText}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      ) : safeQuestion.questionType === QuestionType.CODING ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {safeQuestion.questionConfig?.expectedOutput && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                border: '1px solid var(--color-border)',
                background: 'var(--color-bg-subtle)',
                fontSize: '0.86rem',
              }}
            >
              <div
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: 'var(--color-text-muted)',
                  marginBottom: '4px',
                }}
              >
                Expected Output / Sample I/O
              </div>
              <pre
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  fontFamily:
                    "'JetBrains Mono', 'Fira Code', Consolas, ui-monospace, monospace",
                  fontSize: '0.85rem',
                  color: 'var(--color-text-primary)',
                }}
              >
                {safeQuestion.questionConfig.expectedOutput}
              </pre>
            </div>
          )}

          <div
            style={{
              borderRadius: '10px',
              overflow: 'hidden',
              border: '1.5px solid rgba(148, 163, 184, 0.35)',
              background: '#131823',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                padding: '8px 14px',
                background: '#1c2434',
                borderBottom: '1px solid rgba(148, 163, 184, 0.18)',
                color: '#cbd5e1',
                fontSize: '0.75rem',
                fontWeight: 700,
              }}
            >
              <span style={{ textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {formatCodeLanguageLabel(safeQuestion.questionConfig?.programmingLanguage)} Editor
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ color: '#94a3b8', fontWeight: 500 }}>
                  {draftText ? draftText.split('\n').length : 0} lines
                </span>
                {safeQuestion.questionConfig?.starterCode && !disabled && (
                  <button
                    type="button"
                    onClick={() => {
                      const starter = safeQuestion.questionConfig?.starterCode ?? '';
                      setDraftText(starter);
                    }}
                    style={{
                      background: 'rgba(148, 163, 184, 0.16)',
                      border: '1px solid rgba(148, 163, 184, 0.28)',
                      borderRadius: '5px',
                      color: '#e2e8f0',
                      padding: '2px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Reset Starter Code
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={10}
              value={draftText}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              onChange={(e) => setDraftText(e.target.value)}
              onBlur={handleTextSave}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault();
                  const el = e.currentTarget;
                  const start = el.selectionStart;
                  const end = el.selectionEnd;
                  const nextVal = `${draftText.slice(0, start)}  ${draftText.slice(end)}`;
                  setDraftText(nextVal);
                  window.requestAnimationFrame(() => {
                    el.selectionStart = start + 2;
                    el.selectionEnd = start + 2;
                  });
                }
              }}
              disabled={disabled}
              placeholder={`Write your ${formatCodeLanguageLabel(safeQuestion.questionConfig?.programmingLanguage)} solution here...`}
              aria-label={`Code editor for question ${questionNumber}`}
              style={{
                width: '100%',
                display: 'block',
                padding: '14px',
                border: 'none',
                outline: 'none',
                background: '#131823',
                color: '#e6edf7',
                fontFamily:
                  "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Consolas, ui-monospace, monospace",
                fontSize: '0.9rem',
                lineHeight: 1.6,
                resize: 'vertical',
                tabSize: 2,
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--color-text-secondary)' }}>
              Saves automatically when you click outside or press Save Code.
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={disabled}
              onClick={handleTextSave}
              style={{ minHeight: '40px', padding: '0 16px' }}
            >
              Save Code
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <textarea
            rows={5}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            onBlur={handleTextSave}
            disabled={disabled}
            placeholder="Write your detailed answer here..."
            aria-label={`Open-ended answer for question ${questionNumber}`}
            style={{
              width: '100%',
              padding: '12px 14px',
              borderRadius: '8px',
              border: '1.5px solid var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-text-primary)',
              fontSize: '0.96rem',
              fontFamily: 'inherit',
              resize: 'vertical',
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
              {countWords(draftText)} / {safeQuestion.questionConfig?.maxWords ?? 250} words
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={disabled}
              onClick={handleTextSave}
              style={{ minHeight: '40px', padding: '0 16px' }}
            >
              Save Response
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
