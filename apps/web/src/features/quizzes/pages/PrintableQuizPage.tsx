import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useCreatorQuizDetails } from '../hooks/use-quizzes';
import { useReadingPassages } from '@/features/study/hooks/use-study';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Alert } from '@/components/feedback/Alert';
import { Button } from '@/components/ui/Button/Button';
import { MathText, formatCodeLanguageLabel } from '@/components/ui/MathText/MathText';
import { QuestionType } from '../types/quiz.types';
import {
  formatQuestionTypeLabel,
  isChoiceQuestionType,
  type RichQuestionConfig,
} from '@/lib/utils/rich-questions';
import styles from './PrintableQuizPage.module.css';

export default function PrintableQuizPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const { currentOrganization } = useAuth();
  const { data: quiz, isLoading, error } = useCreatorQuizDetails(quizId ?? '');

  const [selectedVersionId, setSelectedVersionId] = useState<string>('');
  const [mode, setMode] = useState<'paper' | 'answer_key'>('paper');
  const [showStudentHeader, setShowStudentHeader] = useState(true);

  const activeVersion = useMemo(() => {
    if (!quiz?.versions?.length) return undefined;
    if (selectedVersionId) {
      return quiz.versions.find((v) => v.id === selectedVersionId) ?? quiz.versions[0];
    }
    const published = quiz.versions.find((v) => v.status === 'published');
    return published ?? [...quiz.versions].sort((a, b) => b.version - a.version)[0];
  }, [quiz, selectedVersionId]);

  const { data: passages = [] } = useReadingPassages(activeVersion?.id);

  const passageById = useMemo(
    () => new Map(passages.map((p) => [p.id, p])),
    [passages],
  );

  if (isLoading) {
    return <LoadingSpinner message="Preparing printable exam paper..." />;
  }

  if (error || !quiz || !activeVersion) {
    return (
      <div className={styles.page}>
        <Alert variant="danger">
          {error instanceof Error ? error.message : 'Unable to load quiz for printing.'}
        </Alert>
        <div>
          <Link to={quizId ? `/quizzes/${quizId}` : '/quizzes'}>
            <Button variant="outline">Back to Quiz</Button>
          </Link>
        </div>
      </div>
    );
  }

  const questions = activeVersion.questions ?? [];
  const totalMarks = questions.reduce((sum, q) => sum + Number(q.marks || 1), 0);
  const timeLimitMins = activeVersion.timeLimitSeconds
    ? Math.round(activeVersion.timeLimitSeconds / 60)
    : null;

  return (
    <div className={styles.page}>
      {/* Non-printing controls toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarGroup}>
          <Link to={`/quizzes/${quiz.id}`}>
            <Button variant="outline" size="sm">
              ← Back to Quiz
            </Button>
          </Link>

          {quiz.versions.length > 1 && (
            <select
              className={styles.select}
              value={activeVersion.id}
              onChange={(e) => setSelectedVersionId(e.target.value)}
              aria-label="Select quiz version to print"
            >
              {quiz.versions.map((v) => (
                <option key={v.id} value={v.id}>
                  Version {v.version} ({v.status})
                </option>
              ))}
            </select>
          )}

          <div className={styles.modeToggle} role="group" aria-label="Paper mode">
            <button
              type="button"
              className={`${styles.modeBtn} ${mode === 'paper' ? styles.modeBtnActive : ''}`}
              onClick={() => setMode('paper')}
            >
              Question Paper
            </button>
            <button
              type="button"
              className={`${styles.modeBtn} ${mode === 'answer_key' ? styles.modeBtnActive : ''}`}
              onClick={() => setMode('answer_key')}
            >
              Answer Key
            </button>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem' }}>
            <input
              type="checkbox"
              checked={showStudentHeader}
              onChange={(e) => setShowStudentHeader(e.target.checked)}
            />
            <span>Student Name Header</span>
          </label>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => window.print()}
          disabled={questions.length === 0}
        >
          Print / Save as PDF
        </Button>
      </div>

      {/* Printable Institutional Exam Sheet */}
      <article className={styles.paper}>
        <header className={styles.paperHeader}>
          <div className={styles.orgName}>
            {currentOrganization?.organizationName || 'Inquizia AI Assessment'}
            {mode === 'answer_key' ? ' — Official Answer Key' : ''}
          </div>
          <h1 className={styles.paperTitle}>{quiz.title}</h1>
          {quiz.description && <p className={styles.paperSubtitle}>{quiz.description}</p>}

          <div className={styles.paperMetaRow}>
            <span>Duration: {timeLimitMins ? `${timeLimitMins} Minutes` : 'Untimed'}</span>
            <span>Questions: {questions.length}</span>
            <span>Maximum Marks: {totalMarks}</span>
            <span>
              Negative Marking:{' '}
              {activeVersion.defaultNegativeMarks && activeVersion.defaultNegativeMarks > 0
                ? `-${activeVersion.defaultNegativeMarks} per wrong answer`
                : 'None'}
            </span>
          </div>
        </header>

        {showStudentHeader && mode === 'paper' && (
          <div className={styles.studentBox}>
            <div className={styles.studentField}>
              <strong>Student Name:</strong>
              <span className={styles.studentLine} />
            </div>
            <div className={styles.studentField}>
              <strong>Roll No.:</strong>
              <span className={styles.studentLine} />
            </div>
            <div className={styles.studentField}>
              <strong>Batch / Class:</strong>
              <span className={styles.studentLine} />
            </div>
            <div className={styles.studentField}>
              <strong>Date:</strong>
              <span className={styles.studentLine} />
            </div>
          </div>
        )}

        {passages.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {passages.map((p, idx) => (
              <section key={p.id} className={styles.passageBox}>
                <h2 className={styles.passageTitle}>
                  Reading Passage {idx + 1}: {p.title}
                </h2>
                <p className={styles.passageBody}>
                  <MathText text={p.content} />
                </p>
              </section>
            ))}
          </div>
        )}

        <section className={styles.questionsList}>
          {questions.length === 0 ? (
            <div
              style={{
                padding: '32px 20px',
                textAlign: 'center',
                border: '1px dashed #cbd5e1',
                borderRadius: '8px',
                color: '#475569',
                fontSize: '0.9rem',
              }}
            >
              This quiz version does not have any questions yet. Return to the quiz editor to add
              or generate questions before printing.
            </div>
          ) : (
            questions.map((q, idx) => {
            const cfg = (q.questionConfig ?? null) as RichQuestionConfig | null;
            const linkedPassage = q.passageId ? passageById.get(q.passageId) : null;

            return (
              <div key={q.id} className={styles.questionBlock}>
                <div className={styles.questionHeader}>
                  <div className={styles.questionPrompt}>
                    <span>Q{idx + 1}. </span>
                    <MathText text={q.text} />
                  </div>
                  <div className={styles.questionMarks}>
                    [+{q.marks}
                    {q.negativeMarks && q.negativeMarks > 0 ? ` / -${q.negativeMarks}` : ''} ·{' '}
                    {formatQuestionTypeLabel(q.questionType)}]
                  </div>
                </div>

                {linkedPassage && (
                  <div style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '6px' }}>
                    <em>Reference: {linkedPassage.title}</em>
                  </div>
                )}

                {isChoiceQuestionType(q.questionType) && (
                  <div className={styles.optionsGrid}>
                    {q.options.map((opt, oIdx) => {
                      const highlight = mode === 'answer_key' && opt.isCorrect;
                      return (
                        <div
                          key={opt.id}
                          className={`${styles.optionItem} ${highlight ? styles.optionCorrect : ''}`}
                        >
                          <strong>({String.fromCharCode(65 + oIdx)})</strong>{' '}
                          <MathText text={opt.text} />
                          {highlight ? '  [Correct]' : ''}
                        </div>
                      );
                    })}
                  </div>
                )}

                {q.questionType === QuestionType.FILL_IN_BLANK && (
                  mode === 'paper' ? (
                    <div className={styles.answerBlankLine} />
                  ) : (
                    <div className={styles.answerKeyBox}>
                      <strong>Accepted Answer(s):</strong>{' '}
                      {(cfg?.acceptedAnswers ?? []).join(' / ') || '—'}
                      {typeof cfg?.numericTolerance === 'number'
                        ? ` (Tolerance: ±${cfg.numericTolerance})`
                        : ''}
                    </div>
                  )
                )}

                {q.questionType === QuestionType.ORDERING && (
                  <div style={{ marginTop: '8px', paddingLeft: '18px' }}>
                    <ol style={{ margin: 0, paddingLeft: '18px' }}>
                      {(cfg?.items ?? []).map((item) => (
                        <li key={item.id} style={{ marginBottom: '4px', fontSize: '0.9rem' }}>
                          <MathText text={item.text} />
                        </li>
                      ))}
                    </ol>
                    {mode === 'answer_key' && cfg?.items && (
                      <div className={styles.answerKeyBox}>
                        <strong>Correct Sequence:</strong>{' '}
                        {[...cfg.items]
                          .sort((a, b) => (a.correctPosition ?? 0) - (b.correctPosition ?? 0))
                          .map((item, i) => `${i + 1}. ${item.text}`)
                          .join('  →  ')}
                      </div>
                    )}
                  </div>
                )}

                {q.questionType === QuestionType.MATCHING && cfg?.pairs && (
                  <div>
                    <table className={styles.matchingTable}>
                      <thead>
                        <tr>
                          <th>Column A</th>
                          <th>{mode === 'answer_key' ? 'Matched Column B' : 'Column B'}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cfg.pairs.map((pair, pIdx) => (
                          <tr key={pair.id}>
                            <td>
                              {pIdx + 1}. <MathText text={pair.left} />
                            </td>
                            <td>
                              {mode === 'answer_key' ? (
                                <strong>
                                  <MathText text={pair.right} />
                                </strong>
                              ) : (
                                <>
                                  ({String.fromCharCode(65 + pIdx)}){' '}
                                  <MathText
                                    text={
                                      cfg.pairs![(pIdx + 1) % cfg.pairs!.length]?.right ??
                                      pair.right
                                    }
                                  />
                                </>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {q.questionType === QuestionType.OPEN_ENDED && (
                  mode === 'paper' ? (
                    <div className={styles.openEndedLines}>
                      <div className={styles.writingLine} />
                      <div className={styles.writingLine} />
                      <div className={styles.writingLine} />
                    </div>
                  ) : (
                    <div className={styles.answerKeyBox}>
                      {cfg?.sampleAnswer && (
                        <div>
                          <strong>Model Answer:</strong> <MathText text={cfg.sampleAnswer} />
                        </div>
                      )}
                      {cfg?.rubricKeywords && cfg.rubricKeywords.length > 0 && (
                        <div>
                          <strong>Key Concepts / Keywords:</strong> {cfg.rubricKeywords.join(', ')}
                        </div>
                      )}
                    </div>
                  )
                )}

                {q.questionType === QuestionType.CODING && (
                  <div style={{ marginTop: '8px' }}>
                    <div style={{ fontSize: '0.82rem', color: '#334155', marginBottom: '6px' }}>
                      <strong>Language:</strong> {formatCodeLanguageLabel(cfg?.programmingLanguage)}
                    </div>
                    {cfg?.starterCode && (
                      <div style={{ marginBottom: '8px' }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>
                          Starter Code:
                        </div>
                        <MathText
                          text={`\`\`\`${cfg.programmingLanguage || 'python'}\n${cfg.starterCode}\n\`\`\``}
                        />
                      </div>
                    )}
                    {cfg?.expectedOutput && (
                      <div style={{ fontSize: '0.82rem', color: '#334155', marginBottom: '8px' }}>
                        <strong>Expected Output / Sample I/O:</strong>{' '}
                        <code>{cfg.expectedOutput}</code>
                      </div>
                    )}
                    {mode === 'paper' ? (
                      <div className={styles.openEndedLines}>
                        <div className={styles.writingLine} />
                        <div className={styles.writingLine} />
                        <div className={styles.writingLine} />
                        <div className={styles.writingLine} />
                        <div className={styles.writingLine} />
                      </div>
                    ) : (
                      <div className={styles.answerKeyBox}>
                        {cfg?.sampleSolution && (
                          <div>
                            <strong>Reference Solution:</strong>
                            <MathText
                              text={`\`\`\`${cfg.programmingLanguage || 'python'}\n${cfg.sampleSolution}\n\`\`\``}
                            />
                          </div>
                        )}
                        {cfg?.rubricKeywords && cfg.rubricKeywords.length > 0 && (
                          <div style={{ marginTop: '6px' }}>
                            <strong>Key Constructs:</strong> {cfg.rubricKeywords.join(', ')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
          )}
        </section>
      </article>
    </div>
  );
}
