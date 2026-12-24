import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { QuestionType } from '../quizzes/enums/question-type.enum.js';
import {
  gradeRichQuestionResponse,
  isChoiceQuestionType,
  sanitizeQuestionConfigForLearner,
} from '../quizzes/utils/rich-question-grader.util.js';
import { StudyStudioService } from './study-studio.service.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { OrganizationRole } from '../organizations/enums/organization-role.enum.js';

describe('Phase 6 — Rich Question Grader & Learner Sanitizer', () => {
  it('grades fill_in_blank case-insensitively and with numeric tolerance', () => {
    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.FILL_IN_BLANK,
        config: { acceptedAnswers: ['New Delhi'], caseSensitive: false },
        responsePayload: { textAnswer: 'new delhi' },
      }),
    ).toEqual({ isAnswered: true, isCorrect: true });

    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.FILL_IN_BLANK,
        config: { acceptedAnswers: ['9.81'], numericTolerance: 0.05 },
        responsePayload: { textAnswer: '9.84' },
      }),
    ).toEqual({ isAnswered: true, isCorrect: true });

    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.FILL_IN_BLANK,
        config: { acceptedAnswers: ['9.81'], numericTolerance: 0.05 },
        responsePayload: { textAnswer: '9.95' },
      }),
    ).toEqual({ isAnswered: true, isCorrect: false });
  });

  it('grades ordering questions strictly by correctPosition', () => {
    const config = {
      items: [
        { id: 'step-2', text: 'Metaphase', correctPosition: 2 },
        { id: 'step-1', text: 'Prophase', correctPosition: 1 },
        { id: 'step-3', text: 'Anaphase', correctPosition: 3 },
      ],
    };

    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.ORDERING,
        config,
        responsePayload: { orderedItemIds: ['step-1', 'step-2', 'step-3'] },
      }),
    ).toEqual({ isAnswered: true, isCorrect: true });

    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.ORDERING,
        config,
        responsePayload: { orderedItemIds: ['step-2', 'step-1', 'step-3'] },
      }),
    ).toEqual({ isAnswered: true, isCorrect: false });
  });

  it('grades matching questions across all left-right pairs', () => {
    const config = {
      pairs: [
        { id: 'p1', left: 'H2O', right: 'Water' },
        { id: 'p2', left: 'NaCl', right: 'Salt' },
      ],
    };

    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.MATCHING,
        config,
        responsePayload: { matchedPairs: { p1: 'water', p2: 'Salt' } },
      }),
    ).toEqual({ isAnswered: true, isCorrect: true });

    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.MATCHING,
        config,
        responsePayload: { matchedPairs: { p1: 'Salt', p2: 'Water' } },
      }),
    ).toEqual({ isAnswered: true, isCorrect: false });
  });

  it('grades open_ended responses using rubric keyword threshold', () => {
    const config = {
      rubricKeywords: ['chlorophyll', 'sunlight', 'glucose'],
      sampleAnswer: 'Plants use chlorophyll and sunlight to synthesize glucose.',
    };

    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.OPEN_ENDED,
        config,
        responsePayload: {
          textAnswer: 'Chlorophyll captures sunlight during photosynthesis.',
        },
      }),
    ).toEqual({ isAnswered: true, isCorrect: true });

    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.OPEN_ENDED,
        config,
        responsePayload: { textAnswer: 'Plants grow in soil.' },
      }),
    ).toEqual({ isAnswered: true, isCorrect: false });
  });

  it('strips answer-key fields in sanitizeQuestionConfigForLearner', () => {
    const fib = sanitizeQuestionConfigForLearner(
      QuestionType.FILL_IN_BLANK,
      { acceptedAnswers: ['42'], numericTolerance: 0.1, caseSensitive: false },
      'seed-1',
    );
    expect(fib).not.toHaveProperty('acceptedAnswers');
    expect(fib).toMatchObject({ isNumeric: true, caseSensitive: false });

    const ordering = sanitizeQuestionConfigForLearner(
      QuestionType.ORDERING,
      {
        items: [
          { id: 'a', text: 'First', correctPosition: 1 },
          { id: 'b', text: 'Second', correctPosition: 2 },
        ],
      },
      'seed-2',
    ) as { items: Array<Record<string, unknown>> };
    expect(ordering.items).toHaveLength(2);
    expect(ordering.items[0]).not.toHaveProperty('correctPosition');

    const matching = sanitizeQuestionConfigForLearner(
      QuestionType.MATCHING,
      {
        pairs: [
          { id: 'p1', left: 'Force', right: 'Newton' },
          { id: 'p2', left: 'Energy', right: 'Joule' },
        ],
      },
      'seed-3',
    ) as { leftItems: Array<Record<string, unknown>>; rightOptions: string[] };
    expect(matching).not.toHaveProperty('pairs');
    expect(matching.leftItems).toEqual([
      { id: 'p1', left: 'Force' },
      { id: 'p2', left: 'Energy' },
    ]);
    expect(matching.rightOptions.sort()).toEqual(['Joule', 'Newton']);

    const open = sanitizeQuestionConfigForLearner(
      QuestionType.OPEN_ENDED,
      { rubricKeywords: ['gravity'], sampleAnswer: 'Secret answer', maxWords: 120 },
      'seed-4',
    );
    expect(open).not.toHaveProperty('rubricKeywords');
    expect(open).not.toHaveProperty('sampleAnswer');
    expect(open).toMatchObject({ maxWords: 120 });

    const coding = sanitizeQuestionConfigForLearner(
      QuestionType.CODING,
      {
        programmingLanguage: 'python',
        starterCode: 'def solve(x):\n    pass',
        expectedOutput: 'solve(4) -> 16',
        sampleSolution: 'def solve(x):\n    return x * x',
        rubricKeywords: ['def solve', 'return'],
      },
      'seed-5',
    );
    expect(coding).not.toHaveProperty('sampleSolution');
    expect(coding).not.toHaveProperty('rubricKeywords');
    expect(coding).toMatchObject({
      programmingLanguage: 'python',
      starterCode: 'def solve(x):\n    pass',
      expectedOutput: 'solve(4) -> 16',
    });
  });

  it('classifies code_snippet as choice and grades coding questions deterministically', () => {
    expect(isChoiceQuestionType(QuestionType.CODE_SNIPPET)).toBe(true);
    expect(isChoiceQuestionType(QuestionType.CODING)).toBe(false);

    const codingConfig = {
      programmingLanguage: 'python',
      starterCode: 'def sum_even(nums):\n    pass',
      expectedOutput: '6',
      sampleSolution: 'def sum_even(nums):\n    return sum(n for n in nums if n % 2 == 0)',
      rubricKeywords: ['def sum_even', 'return', '% 2'],
    };

    // Unanswered
    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.CODING,
        config: codingConfig,
        responsePayload: { textAnswer: '   ' },
      }),
    ).toEqual({ isAnswered: false, isCorrect: false });

    // Untouched starter code never passes
    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.CODING,
        config: codingConfig,
        responsePayload: { textAnswer: 'def sum_even(nums):\n    pass' },
      }),
    ).toEqual({ isAnswered: true, isCorrect: false });

    // Matching rubric constructs (>= 60%) passes
    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.CODING,
        config: codingConfig,
        responsePayload: {
          textAnswer: 'def sum_even(nums):\n    total = 0\n    for x in nums:\n        if x % 2 == 0:\n            total += x\n    return total',
        },
      }),
    ).toEqual({ isAnswered: true, isCorrect: true });

    // Insufficient solution fails
    expect(
      gradeRichQuestionResponse({
        questionType: QuestionType.CODING,
        config: codingConfig,
        responsePayload: { textAnswer: 'print("hello world")' },
      }),
    ).toEqual({ isAnswered: true, isCorrect: false });
  });
});

describe('Phase 6 — StudyStudioService', () => {
  let service: StudyStudioService;
  let deckRepo: any;
  let cardRepo: any;
  let progressRepo: any;
  let passageRepo: any;
  let memberRepo: any;
  let userRepo: any;
  let quizVersionRepo: any;
  let billingService: any;

  const teacherUser = {
    userId: 'teacher-1',
    role: UserRole.CREATOR,
  };
  const studentUser = {
    userId: 'student-1',
    role: UserRole.STUDENT,
  };

  beforeEach(() => {
    deckRepo = {
      find: vi.fn(),
      findOne: vi.fn(),
      create: vi.fn((x) => ({ id: 'deck-1', ...x })),
      save: vi.fn(async (x) => x),
      delete: vi.fn(),
    };
    cardRepo = {
      findOne: vi.fn(),
      create: vi.fn((x) => ({ id: `card-${x.order}`, ...x })),
      save: vi.fn(async (x) => x),
    };
    progressRepo = {
      find: vi.fn().mockResolvedValue([]),
      findOne: vi.fn(),
      create: vi.fn((x) => x),
      save: vi.fn(async (x) => x),
    };
    passageRepo = {
      find: vi.fn().mockResolvedValue([]),
      findOne: vi.fn(),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn((x) => ({ id: 'passage-1', ...x })),
      save: vi.fn(async (x) => x),
      delete: vi.fn(),
    };
    memberRepo = {
      findOne: vi.fn().mockResolvedValue({
        organizationId: 'org-1',
        userId: 'teacher-1',
        role: OrganizationRole.TEACHER,
        isActive: true,
      }),
    };
    userRepo = {
      findOne: vi.fn(),
      save: vi.fn(async (x) => x),
    };
    quizVersionRepo = {
      findOne: vi.fn().mockResolvedValue({ id: 'qv-1' }),
    };
    billingService = {
      assertAndConsumeAiGenerationQuota: vi.fn().mockResolvedValue(undefined),
    };

    const dataSource = {
      getRepository: vi.fn((entity: { name?: string }) => {
        if (entity?.name === 'OrganizationMember') return memberRepo;
        if (entity?.name === 'User') return userRepo;
        if (entity?.name === 'QuizVersion') return quizVersionRepo;
        return memberRepo;
      }),
    } as any;

    service = new StudyStudioService(
      deckRepo,
      cardRepo,
      progressRepo,
      passageRepo,
      dataSource,
      undefined,
      billingService,
    );
  });

  it('creates a manual flashcard deck and tracks card mastery reviews', async () => {
    const created = await service.createDeck(
      {
        title: 'Organic Chemistry Formulas',
        language: 'en',
        cards: [
          { front: 'Alkane general formula', back: '$C_nH_{2n+2}$', hint: 'Saturated' },
        ],
      },
      teacherUser,
    );

    expect(created.cardCount).toBe(1);
    expect(deckRepo.save).toHaveBeenCalledTimes(1);
    expect(cardRepo.save).toHaveBeenCalledTimes(1);

    cardRepo.findOne.mockResolvedValue({ id: 'card-1', deckId: 'deck-1' });
    progressRepo.findOne.mockResolvedValue(null);

    const review1 = await service.reviewCard(
      'deck-1',
      'card-1',
      { mastery: 'learning' },
      studentUser,
    );
    expect(review1.mastery).toBe('learning');
    expect(review1.reviewCount).toBe(1);

    progressRepo.findOne.mockResolvedValue({
      deckId: 'deck-1',
      cardId: 'card-1',
      userId: 'student-1',
      mastery: 'learning',
      reviewCount: 1,
    });
    const review2 = await service.reviewCard(
      'deck-1',
      'card-1',
      { mastery: 'mastered' },
      studentUser,
    );
    expect(review2.mastery).toBe('mastered');
    expect(review2.reviewCount).toBe(2);
  });

  it('rejects empty deck creation when AI generation is disabled', async () => {
    await expect(
      service.createDeck({ title: 'Empty Deck', cards: [] }, teacherUser),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates reading passages for teachers and blocks students', async () => {
    const created = await service.createPassage(
      'qv-1',
      { title: 'Comprehension Passage 1', content: 'The industrial revolution...' },
      teacherUser,
    );
    expect(created.title).toBe('Comprehension Passage 1');
    expect(created.order).toBe(1);

    await expect(
      service.createPassage(
        'qv-1',
        { title: 'Blocked', content: 'Students cannot add passages' },
        studentUser,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('updates discreet student accommodations for org teacher and blocks cross-org access', async () => {
    memberRepo.findOne
      .mockResolvedValueOnce({
        organizationId: 'org-1',
        userId: 'teacher-1',
        role: OrganizationRole.TEACHER,
        isActive: true,
      })
      .mockResolvedValueOnce({
        organizationId: 'org-1',
        userId: 'student-1',
        role: OrganizationRole.STUDENT,
      });

    userRepo.findOne.mockResolvedValue({
      id: 'student-1',
      accommodations: null,
    });

    const result = await service.updateStudentAccommodations(
      'student-1',
      { timeMultiplier: 1.5, ttsReadAloud: true, fontScale: 1.15 },
      teacherUser,
    );

    expect(result.accommodations).toEqual({
      timeMultiplier: 1.5,
      ttsReadAloud: true,
      fontScale: 1.15,
    });

    // Cross-org teacher should be forbidden
    memberRepo.findOne
      .mockResolvedValueOnce({
        organizationId: 'org-1',
        userId: 'teacher-1',
        role: OrganizationRole.TEACHER,
        isActive: true,
      })
      .mockResolvedValueOnce(null);

    await expect(
      service.updateStudentAccommodations(
        'outsider-student',
        { timeMultiplier: 2 },
        teacherUser,
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
