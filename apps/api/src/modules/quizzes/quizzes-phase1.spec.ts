import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { QuizService } from './quizzes.service.js';
import { Quiz } from './entities/quiz.entity.js';
import { QuizVersion } from './entities/quiz-version.entity.js';
import { Question } from './entities/question.entity.js';
import { Option } from './entities/option.entity.js';
import { QuizAttempt } from './entities/quiz-attempt.entity.js';
import { Answer } from './entities/answer.entity.js';
import { AnswerOption } from './entities/answer-option.entity.js';
import { AttemptIntegrityEvent } from './entities/attempt-integrity-event.entity.js';
import { OrganizationService } from '../organizations/organization.service.js';
import { AttemptStatus } from './enums/attempt-status.enum.js';
import { QuestionType } from './enums/question-type.enum.js';
import { IntegrityEventType } from './enums/integrity-event-type.enum.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';

describe('QuizService — Phase 1 Exam Engine (Negative Marking, Shuffle & Integrity)', () => {
  let service: QuizService;
  let mockManager: any;
  let mockEventRepo: any;

  const learner: AuthenticatedUser = {
    userId: 'student-1',
    role: UserRole.USER,
    platformRole: 'user',
  };

  beforeEach(async () => {
    mockEventRepo = {
      create: vi.fn((input) => ({ id: 'evt-1', ...input })),
      save: vi.fn(async (ev) => ev),
      find: vi.fn(async () => []),
    };

    mockManager = {
      findOne: vi.fn(),
      find: vi.fn(),
      save: vi.fn(async (_entity, obj) => obj),
      create: vi.fn((_entity, obj) => obj),
      getRepository: vi.fn((entity) => {
        if (entity === AttemptIntegrityEvent) return mockEventRepo;
        return mockEventRepo;
      }),
    };

    const mockDataSource = {
      transaction: vi.fn(async (cb) => cb(mockManager)),
      getRepository: vi.fn(() => mockEventRepo),
    };

    const mockRepo = () => ({
      findOne: vi.fn(),
      find: vi.fn(),
      save: vi.fn(),
      create: vi.fn(),
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuizService,
        { provide: getRepositoryToken(Quiz), useValue: mockRepo() },
        { provide: getRepositoryToken(QuizVersion), useValue: mockRepo() },
        { provide: getRepositoryToken(Question), useValue: mockRepo() },
        { provide: getRepositoryToken(Option), useValue: mockRepo() },
        { provide: getRepositoryToken(QuizAttempt), useValue: mockRepo() },
        { provide: DataSource, useValue: mockDataSource },
        {
          provide: OrganizationService,
          useValue: { getPrimaryMembership: vi.fn(async () => null) },
        },
      ],
    }).compile();

    service = module.get(QuizService);
  });

  it('deducts fractional negative marks on wrong answers, awards +marks on correct, and 0 on unanswered', async () => {
    const attempt = {
      id: 'att-1',
      userId: learner.userId,
      quizId: 'quiz-1',
      quizVersionId: 'ver-1',
      status: AttemptStatus.IN_PROGRESS,
      startedAt: new Date(Date.now() - 60_000),
      expiresAt: null,
    } as QuizAttempt;

    const questions = [
      { id: 'q1', quizVersionId: 'ver-1', marks: 4, negativeMarks: 1, order: 1, questionType: QuestionType.SINGLE_CHOICE },
      { id: 'q2', quizVersionId: 'ver-1', marks: 4, negativeMarks: 1, order: 2, questionType: QuestionType.SINGLE_CHOICE },
      { id: 'q3', quizVersionId: 'ver-1', marks: 1, negativeMarks: 0.25, order: 3, questionType: QuestionType.SINGLE_CHOICE },
      { id: 'q4', quizVersionId: 'ver-1', marks: 4, negativeMarks: 1, order: 4, questionType: QuestionType.SINGLE_CHOICE },
    ];

    const answers = [
      { id: 'a1', attemptId: 'att-1', questionId: 'q1' },
      { id: 'a2', attemptId: 'att-1', questionId: 'q2' },
      { id: 'a3', attemptId: 'att-1', questionId: 'q3' },
      // q4 unanswered
    ];

    const answerOptions = [
      { id: 'ao1', answerId: 'a1', optionId: 'o1-correct' },
      { id: 'ao2', answerId: 'a2', optionId: 'o2-wrong' },
      { id: 'ao3', answerId: 'a3', optionId: 'o3-wrong' },
    ];

    const options = [
      { id: 'o1-correct', questionId: 'q1', isCorrect: true },
      { id: 'o2-correct', questionId: 'q2', isCorrect: true },
      { id: 'o2-wrong', questionId: 'q2', isCorrect: false },
      { id: 'o3-correct', questionId: 'q3', isCorrect: true },
      { id: 'o3-wrong', questionId: 'q3', isCorrect: false },
      { id: 'o4-correct', questionId: 'q4', isCorrect: true },
    ];

    mockManager.findOne.mockResolvedValueOnce(attempt);
    mockManager.find.mockImplementation(async (entity: any) => {
      if (entity === Question) return questions;
      if (entity === Answer) return answers;
      if (entity === AnswerOption) return answerOptions;
      if (entity === Option) return options;
      return [];
    });

    const submitted = await service.submitAttempt('att-1', learner);

    // +4 (q1) - 1 (q2) - 0.25 (q3) + 0 (q4) = 2.75 / 13 totalMarks
    expect(submitted.status).toBe(AttemptStatus.SUBMITTED);
    expect(submitted.score).toBe(2.75);
    expect(submitted.negativeMarksDeducted).toBe(1.25);
    expect(submitted.totalMarks).toBe(13);
    expect(submitted.correctAnswers).toBe(1);
    expect(submitted.wrongAnswers).toBe(2);
    expect(submitted.unanswered).toBe(1);
    expect(submitted.percentage).toBe(21.15);
  });

  it('logs tab-switch integrity events and auto-submits when strict proctoring maxTabSwitches is reached', async () => {
    const attempt = {
      id: 'att-2',
      userId: learner.userId,
      quizId: 'quiz-1',
      quizVersionId: 'ver-1',
      status: AttemptStatus.IN_PROGRESS,
      startedAt: new Date(Date.now() - 30_000),
      expiresAt: null,
      tabSwitchCount: 2,
      fullscreenExitCount: 0,
      integrityFlagged: true,
    } as QuizAttempt;

    const version = {
      id: 'ver-1',
      quizId: 'quiz-1',
      strictProctoringEnabled: true,
      maxTabSwitches: 3,
    } as QuizVersion;

    const questions = [
      { id: 'q1', quizVersionId: 'ver-1', marks: 2, negativeMarks: 0.5, order: 1, questionType: QuestionType.SINGLE_CHOICE },
    ];
    const options = [{ id: 'o1', questionId: 'q1', isCorrect: true }];

    mockManager.findOne.mockImplementation(async (entity: any) => {
      if (entity === QuizAttempt) return attempt;
      if (entity === QuizVersion) return version;
      return null;
    });

    mockManager.find.mockImplementation(async (entity: any) => {
      if (entity === Question) return questions;
      if (entity === Option) return options;
      return [];
    });

    const res = await service.recordIntegrityEvent(
      'att-2',
      { eventType: IntegrityEventType.TAB_HIDDEN },
      learner,
    );

    expect(mockEventRepo.save).toHaveBeenCalledTimes(1);
    expect(res.tabSwitchCount).toBe(3);
    expect(res.integrityFlagged).toBe(true);
    expect(res.autoSubmitted).toBe(true);
    expect(res.status).toBe(AttemptStatus.SUBMITTED);
  });

  it('produces deterministic shuffle order for identical attemptId seeds', () => {
    const items = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q8'];
    const run1 = (service as any).shuffleDeterministically(items, 'attempt-seed-abc');
    const run2 = (service as any).shuffleDeterministically(items, 'attempt-seed-abc');
    const run3 = (service as any).shuffleDeterministically(items, 'attempt-seed-xyz');

    expect(run1).toEqual(run2);
    expect([...run1].sort()).toEqual([...items].sort());
    expect(run1).not.toEqual(run3);
  });
});
