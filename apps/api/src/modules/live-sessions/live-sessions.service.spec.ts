import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { LiveSessionsService } from './live-sessions.service.js';
import {
  areSelectedOptionsCorrect,
  buildLiveLeaderboard,
  calculateLivePoints,
  generateLivePinCode,
} from './utils/live-scoring.util.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { QuizVersionStatus } from '../quizzes/enums/quiz-version-status.enum.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';

describe('Phase 5: Live Classroom Sessions (Scoring, Lifecycle & Security)', () => {
  describe('Live scoring & PIN utilities', () => {
    it('generates 6-digit numeric PIN codes', () => {
      for (let i = 0; i < 10; i++) {
        expect(generateLivePinCode()).toMatch(/^\d{6}$/);
      }
    });

    it('awards base + speed bonus + streak bonus on correct answers and 0 on wrong', () => {
      expect(
        calculateLivePoints({
          isCorrect: false,
          marks: 2,
          responseTimeMs: 1000,
          questionTimeSeconds: 30,
          speedBonusEnabled: true,
          newStreak: 0,
        }),
      ).toBe(0);

      // Instant correct answer on 1-mark question with streak 3:
      // base 100 + speed 50 + streak (2 * 25 = 50) = 200
      expect(
        calculateLivePoints({
          isCorrect: true,
          marks: 1,
          responseTimeMs: 0,
          questionTimeSeconds: 30,
          speedBonusEnabled: true,
          newStreak: 3,
        }),
      ).toBe(200);

      // Speed bonus disabled -> base 200 + streak 0 = 200
      expect(
        calculateLivePoints({
          isCorrect: true,
          marks: 2,
          responseTimeMs: 500,
          questionTimeSeconds: 30,
          speedBonusEnabled: false,
          newStreak: 1,
        }),
      ).toBe(200);
    });

    it('checks exact set equality for multi-select answers and ranks leaderboard deterministically', () => {
      expect(areSelectedOptionsCorrect(['a', 'b'], ['b', 'a'])).toBe(true);
      expect(areSelectedOptionsCorrect(['a'], ['a', 'b'])).toBe(false);
      expect(areSelectedOptionsCorrect([], ['a'])).toBe(false);

      const board = buildLiveLeaderboard([
        { id: 'p1', displayName: 'Aarav', score: 300, correctCount: 2, wrongCount: 1, streak: 1, bestStreak: 2, isConnected: true },
        { id: 'p2', displayName: 'Priya', score: 450, correctCount: 3, wrongCount: 0, streak: 3, bestStreak: 3, isConnected: true },
        { id: 'p3', displayName: 'Rohan', score: 300, correctCount: 3, wrongCount: 0, streak: 2, bestStreak: 2, isConnected: true },
      ]);
      expect(board.map((b) => b.displayName)).toEqual(['Priya', 'Rohan', 'Aarav']);
      expect(board.map((b) => b.rank)).toEqual([1, 2, 3]);
    });
  });

  describe('LiveSessionsService Lifecycle & Answer Key Protection', () => {
    let service: LiveSessionsService;
    let sessions: Map<string, any>;
    let participants: Map<string, any>;
    let responses: any[];
    let seq: number;

    const hostUser: AuthenticatedUser = {
      userId: 'teacher-1',
      role: UserRole.CREATOR,
    };

    const outsiderTeacher: AuthenticatedUser = {
      userId: 'teacher-other',
      role: UserRole.CREATOR,
    };

    const sampleQuestions = [
      {
        id: 'q-1',
        quizVersionId: 'ver-1',
        text: 'What is $2 + 2$?',
        questionType: 'single_choice',
        marks: 1,
        order: 1,
        options: [
          { id: 'opt-1a', text: '3', order: 1, isCorrect: false },
          { id: 'opt-1b', text: '4', order: 2, isCorrect: true },
        ],
      },
      {
        id: 'q-2',
        quizVersionId: 'ver-1',
        text: 'Select all prime numbers.',
        questionType: 'multiple_choice',
        marks: 2,
        order: 2,
        options: [
          { id: 'opt-2a', text: '2', order: 1, isCorrect: true },
          { id: 'opt-2b', text: '3', order: 2, isCorrect: true },
          { id: 'opt-2c', text: '4', order: 3, isCorrect: false },
        ],
      },
    ];

    beforeEach(() => {
      sessions = new Map();
      participants = new Map();
      responses = [];
      seq = 1;

      const sessionRepo = {
        findOne: vi.fn(({ where }: any) => {
          if (where.id) {
            return Promise.resolve(sessions.get(where.id) ?? null);
          }
          if (where.pinCode) {
            for (const s of sessions.values()) {
              if (s.pinCode === where.pinCode && (s.status === 'lobby' || s.status === 'active')) {
                return Promise.resolve(s);
              }
            }
          }
          return Promise.resolve(null);
        }),
        find: vi.fn(() => Promise.resolve([...sessions.values()])),
        create: vi.fn((d: any) => ({
          id: `sess-${seq++}`,
          quiz: { id: 'quiz-1', title: 'JEE Physics Live Drill' },
          ...d,
        })),
        save: vi.fn((s: any) => {
          sessions.set(s.id, s);
          return Promise.resolve(s);
        }),
      };

      const participantRepo = {
        findOne: vi.fn(({ where }: any) => {
          for (const p of participants.values()) {
            if (p.sessionId === where.sessionId && p.participantToken === where.participantToken) {
              return Promise.resolve(p);
            }
          }
          return Promise.resolve(null);
        }),
        find: vi.fn(({ where }: any) =>
          Promise.resolve([...participants.values()].filter((p) => p.sessionId === where.sessionId)),
        ),
        count: vi.fn(({ where }: any) =>
          Promise.resolve([...participants.values()].filter((p) => p.sessionId === where.sessionId).length),
        ),
        create: vi.fn((d: any) => ({ id: `part-${seq++}`, joinedAt: new Date(), ...d })),
        save: vi.fn((p: any) => {
          participants.set(p.id, p);
          return Promise.resolve(p);
        }),
      };

      const responseRepo = {
        findOne: vi.fn(({ where }: any) =>
          Promise.resolve(
            responses.find(
              (r) =>
                r.sessionId === where.sessionId &&
                r.participantId === where.participantId &&
                r.questionId === where.questionId,
            ) ?? null,
          ),
        ),
        find: vi.fn(({ where }: any) =>
          Promise.resolve(responses.filter((r) => r.sessionId === where.sessionId)),
        ),
        create: vi.fn((d: any) => ({ id: `resp-${seq++}`, ...d })),
        save: vi.fn((r: any) => {
          responses.push(r);
          return Promise.resolve(r);
        }),
      };

      const quizRepo = {
        findOne: vi.fn(({ where }: any) =>
          Promise.resolve(
            where.id === 'quiz-1'
              ? { id: 'quiz-1', title: 'JEE Physics Live Drill', creatorId: 'teacher-1', organizationId: null }
              : null,
          ),
        ),
      };

      const versionRepo = {
        findOne: vi.fn(() =>
          Promise.resolve({ id: 'ver-1', quizId: 'quiz-1', status: QuizVersionStatus.PUBLISHED, version: 1 }),
        ),
      };

      const questionRepo = {
        find: vi.fn(() => Promise.resolve(sampleQuestions.map((q) => ({ ...q, options: [...q.options] })))),
      };

      const dataSource = {
        getRepository: vi.fn((entity: any) => {
          if (entity.name === 'Quiz') return quizRepo;
          if (entity.name === 'QuizVersion') return versionRepo;
          if (entity.name === 'Question') return questionRepo;
          return { findOne: vi.fn().mockResolvedValue(null), find: vi.fn().mockResolvedValue([]) };
        }),
      };

      service = new LiveSessionsService(
        sessionRepo as any,
        participantRepo as any,
        responseRepo as any,
        dataSource as any,
      );
    });

    it('runs complete teacher_paced session while strictly stripping isCorrect from unanswered player payloads', async () => {
      const created = await service.createSession(
        { quizId: 'quiz-1', mode: 'teacher_paced', questionTimeSeconds: 30, speedBonusEnabled: true },
        hostUser,
      );
      expect(created.pinCode).toMatch(/^\d{6}$/);
      expect(created.status).toBe('lobby');
      expect(created.totalQuestions).toBe(2);

      // Guest student joins with PIN
      const joined = await service.joinSessionByPin(created.pinCode, { displayName: 'Aarav' });
      expect(joined.sessionId).toBe(created.sessionId);
      expect(joined.participantToken.length).toBeGreaterThan(20);

      // Non-host cannot start session
      await expect(service.startSession(created.sessionId, outsiderTeacher)).rejects.toThrow(
        ForbiddenException,
      );

      // Host starts session -> pushes Q1
      const started = await service.startSession(created.sessionId, hostUser);
      expect(started.status).toBe('active');
      expect(started.currentQuestionIndex).toBe(0);

      // Player fetches state BEFORE answering: options MUST NOT contain isCorrect
      const playerPre = await service.getPlayerState(created.sessionId, joined.participantToken);
      const qPre = playerPre.currentQuestion as any;
      expect(qPre.id).toBe('q-1');
      expect(qPre.correctOptionIds).toBeNull();
      expect(qPre.options.every((o: any) => !('isCorrect' in o))).toBe(true);

      // Player submits correct answer -> scored server-side
      const ans1 = await service.submitAnswer(created.sessionId, {
        participantToken: joined.participantToken,
        questionId: 'q-1',
        selectedOptionIds: ['opt-1b'],
        responseTimeMs: 3000,
      });
      expect(ans1.isCorrect).toBe(true);
      expect(ans1.pointsAwarded).toBeGreaterThanOrEqual(100);
      expect(ans1.streak).toBe(1);

      // Duplicate submission is idempotent (no double-scoring)
      const dup = await service.submitAnswer(created.sessionId, {
        participantToken: joined.participantToken,
        questionId: 'q-1',
        selectedOptionIds: ['opt-1b'],
      });
      expect(dup.alreadyAnswered).toBe(true);
      expect(dup.newScore).toBe(ans1.newScore);

      // Host reveals Q1, then advances to Q2, then advances past last question -> finishes
      const revealed = await service.revealCurrentQuestion(created.sessionId, hostUser);
      expect(revealed.questionRevealed).toBe(true);
      expect((revealed.currentQuestion as any).correctResponses).toBe(1);

      const q2 = await service.nextQuestion(created.sessionId, hostUser);
      expect(q2.currentQuestionIndex).toBe(1);

      const finished = await service.nextQuestion(created.sessionId, hostUser);
      expect(finished.status).toBe('finished');
      expect(finished.questionBreakdown).toHaveLength(2);

      // Finished session cannot be joined
      await expect(
        service.joinSessionByPin(created.pinCode, { displayName: 'Late Joiner' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('advances each student independently in classic_live mode', async () => {
      const created = await service.createSession(
        { quizId: 'quiz-1', mode: 'classic_live' },
        hostUser,
      );
      const p1 = await service.joinSessionByPin(created.pinCode, { displayName: 'Student 1' });
      const p2 = await service.joinSessionByPin(created.pinCode, { displayName: 'Student 2' });
      await service.startSession(created.sessionId, hostUser);

      // Student 1 answers Q1 -> automatically moves to Q2 while Student 2 stays on Q1
      await service.submitAnswer(created.sessionId, {
        participantToken: p1.participantToken,
        questionId: 'q-1',
        selectedOptionIds: ['opt-1b'],
      });

      const p1State = await service.getPlayerState(created.sessionId, p1.participantToken);
      const p2State = await service.getPlayerState(created.sessionId, p2.participantToken);

      expect((p1State.currentQuestion as any).id).toBe('q-2');
      expect((p2State.currentQuestion as any).id).toBe('q-1');
    });

    it('rejects answering when session is still in lobby', async () => {
      const created = await service.createSession({ quizId: 'quiz-1' }, hostUser);
      const p1 = await service.joinSessionByPin(created.pinCode, { displayName: 'Early Bird' });

      await expect(
        service.submitAnswer(created.sessionId, {
          participantToken: p1.participantToken,
          questionId: 'q-1',
          selectedOptionIds: ['opt-1b'],
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
