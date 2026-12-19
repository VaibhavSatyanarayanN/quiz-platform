import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, In, Repository } from 'typeorm';
import {
  LiveSession,
  type LiveSessionMode,
} from './entities/live-session.entity.js';
import { LiveParticipant } from './entities/live-participant.entity.js';
import { LiveResponse } from './entities/live-response.entity.js';
import { Quiz } from '../quizzes/entities/quiz.entity.js';
import { QuizVersion } from '../quizzes/entities/quiz-version.entity.js';
import { QuizVersionStatus } from '../quizzes/enums/quiz-version-status.enum.js';
import { Question } from '../quizzes/entities/question.entity.js';
import { OrganizationMember } from '../organizations/entities/organization-member.entity.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import {
  CreateLiveSessionDto,
  JoinLiveSessionDto,
  SubmitLiveAnswerDto,
} from './dto/live-session.dto.js';
import {
  areSelectedOptionsCorrect,
  buildLiveLeaderboard,
  calculateLivePoints,
  generateLivePinCode,
} from './utils/live-scoring.util.js';

@Injectable()
export class LiveSessionsService {
  constructor(
    @InjectRepository(LiveSession)
    private readonly sessionRepository: Repository<LiveSession>,

    @InjectRepository(LiveParticipant)
    private readonly participantRepository: Repository<LiveParticipant>,

    @InjectRepository(LiveResponse)
    private readonly responseRepository: Repository<LiveResponse>,

    private readonly dataSource: DataSource,
  ) {}

  private async generateUniqueActivePin(): Promise<string> {
    for (let i = 0; i < 15; i++) {
      const pin = generateLivePinCode();
      const existing = await this.sessionRepository.findOne({
        where: {
          pinCode: pin,
          status: In(['lobby', 'active']),
        },
      });
      if (!existing || existing.pinCode !== pin) {
        return pin;
      }
    }
    return generateLivePinCode();
  }

  private async loadVersionQuestions(quizVersionId: string): Promise<Question[]> {
    const questions = await this.dataSource.getRepository(Question).find({
      where: { quizVersionId },
      relations: { options: true },
      order: { order: 'ASC' },
    });

    for (const q of questions) {
      if (Array.isArray(q.options)) {
        q.options.sort((a, b) => a.order - b.order);
      }
    }
    return questions;
  }

  private async assertCanHostSession(
    session: LiveSession,
    user: AuthenticatedUser,
  ): Promise<void> {
    const isPlatformAdmin =
      user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (isPlatformAdmin || session.hostUserId === user.userId) {
      return;
    }

    if (session.organizationId) {
      const membership = await this.dataSource
        .getRepository(OrganizationMember)
        .findOne({
          where: {
            organizationId: session.organizationId,
            userId: user.userId,
            isActive: true,
          },
        });
      if (membership && (user.role === UserRole.CREATOR || user.role === UserRole.ADMIN)) {
        return;
      }
    }

    throw new ForbiddenException('Only the session host can control this live classroom');
  }

  async createSession(dto: CreateLiveSessionDto, user: AuthenticatedUser) {
    if (user.role !== UserRole.CREATOR && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only teachers or administrators can host live sessions');
    }

    const quizRepo = this.dataSource.getRepository(Quiz);
    const versionRepo = this.dataSource.getRepository(QuizVersion);

    const quiz = await quizRepo.findOne({ where: { id: dto.quizId } });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    const isPlatformAdmin =
      user.platformRole === 'platform_admin' || user.role === UserRole.ADMIN;
    if (!isPlatformAdmin && quiz.creatorId !== user.userId) {
      if (!quiz.organizationId) {
        throw new ForbiddenException('You do not have permission to host this quiz');
      }
      const member = await this.dataSource.getRepository(OrganizationMember).findOne({
        where: {
          organizationId: quiz.organizationId,
          userId: user.userId,
          isActive: true,
        },
      });
      if (!member) {
        throw new ForbiddenException('You do not have permission to host this quiz');
      }
    }

    let version: QuizVersion | null = null;
    if (dto.quizVersionId) {
      version = await versionRepo.findOne({
        where: { id: dto.quizVersionId, quizId: quiz.id },
      });
    } else {
      version = await versionRepo.findOne({
        where: { quizId: quiz.id, status: QuizVersionStatus.PUBLISHED },
        order: { version: 'DESC' },
      });
    }

    if (!version) {
      throw new BadRequestException(
        'Publish a version of this quiz before hosting a live classroom session.',
      );
    }

    const questions = await this.loadVersionQuestions(version.id);
    if (questions.length === 0) {
      throw new BadRequestException('Cannot host a live session for a quiz with 0 questions.');
    }

    const pinCode = await this.generateUniqueActivePin();
    const mode: LiveSessionMode = dto.mode ?? 'teacher_paced';

    const session = this.sessionRepository.create({
      pinCode,
      quizId: quiz.id,
      quizVersionId: version.id,
      organizationId: quiz.organizationId ?? null,
      hostUserId: user.userId,
      mode,
      status: 'lobby',
      currentQuestionIndex: -1,
      questionStartedAt: null,
      questionRevealed: false,
      settings: {
        questionTimeSeconds: dto.questionTimeSeconds ?? 30,
        speedBonusEnabled: dto.speedBonusEnabled ?? true,
        showLeaderboard: dto.showLeaderboard ?? true,
      },
      startedAt: null,
      endedAt: null,
    });

    const saved = await this.sessionRepository.save(session);
    return this.buildHostState(saved, quiz.title, questions);
  }

  async getHostedSessions(user: AuthenticatedUser) {
    const sessions = await this.sessionRepository.find({
      where: { hostUserId: user.userId },
      relations: { quiz: true },
      order: { createdAt: 'DESC' },
      take: 25,
    });

    const results = [];
    for (const s of sessions) {
      const participantCount = await this.participantRepository.count({
        where: { sessionId: s.id },
      });
      results.push({
        id: s.id,
        pinCode: s.pinCode,
        quizId: s.quizId,
        quizTitle: s.quiz?.title ?? 'Live Quiz',
        mode: s.mode,
        status: s.status,
        participantCount,
        createdAt: s.createdAt,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
      });
    }
    return results;
  }

  async getSessionByPin(rawPin: string) {
    const pinCode = (rawPin || '').replace(/\D/g, '').slice(0, 6);
    if (pinCode.length !== 6) {
      throw new NotFoundException('Please enter a valid 6-digit Live PIN');
    }

    const session = await this.sessionRepository.findOne({
      where: {
        pinCode,
        status: In(['lobby', 'active']),
      },
      relations: { quiz: true },
    });

    if (!session) {
      throw new NotFoundException('No active live classroom found for this PIN');
    }

    const participantCount = await this.participantRepository.count({
      where: { sessionId: session.id },
    });

    return {
      sessionId: session.id,
      pinCode: session.pinCode,
      quizTitle: session.quiz?.title ?? 'Live Quiz',
      mode: session.mode,
      status: session.status,
      participantCount,
    };
  }

  async joinSessionByPin(rawPin: string, dto: JoinLiveSessionDto) {
    const pinCode = (rawPin || '').replace(/\D/g, '').slice(0, 6);
    const session = await this.sessionRepository.findOne({
      where: {
        pinCode,
        status: In(['lobby', 'active']),
      },
      relations: { quiz: true },
    });

    if (!session) {
      throw new NotFoundException('Live session PIN is invalid or has already ended');
    }

    const cleanName = dto.displayName.trim();
    if (!cleanName) {
      throw new BadRequestException('Display name is required to join');
    }

    const participantToken = randomBytes(24).toString('hex');
    const participant = this.participantRepository.create({
      sessionId: session.id,
      userId: dto.userId ?? null,
      displayName: cleanName,
      participantToken,
      score: 0,
      correctCount: 0,
      wrongCount: 0,
      streak: 0,
      bestStreak: 0,
      currentQuestionIndex: session.mode === 'classic_live' ? 0 : Math.max(0, session.currentQuestionIndex),
      isConnected: true,
    });

    const saved = await this.participantRepository.save(participant);

    return {
      sessionId: session.id,
      pinCode: session.pinCode,
      quizTitle: session.quiz?.title ?? 'Live Quiz',
      mode: session.mode,
      status: session.status,
      participantId: saved.id,
      participantToken: saved.participantToken,
      displayName: saved.displayName,
    };
  }

  async markParticipantConnected(
    sessionId: string,
    participantToken: string,
    isConnected: boolean,
  ): Promise<LiveParticipant | null> {
    const participant = await this.participantRepository.findOne({
      where: { sessionId, participantToken },
    });
    if (!participant) return null;
    participant.isConnected = isConnected;
    return this.participantRepository.save(participant);
  }

  async getHostState(sessionId: string, user: AuthenticatedUser) {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
      relations: { quiz: true },
    });
    if (!session) {
      throw new NotFoundException('Live session not found');
    }

    await this.assertCanHostSession(session, user);
    const questions = await this.loadVersionQuestions(session.quizVersionId);
    return this.buildHostState(session, session.quiz?.title ?? 'Live Quiz', questions);
  }

  async startSession(sessionId: string, user: AuthenticatedUser) {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
      relations: { quiz: true },
    });
    if (!session) throw new NotFoundException('Live session not found');

    await this.assertCanHostSession(session, user);

    if (session.status === 'finished') {
      throw new BadRequestException('This live session has already finished');
    }

    const questions = await this.loadVersionQuestions(session.quizVersionId);
    if (questions.length === 0) {
      throw new BadRequestException('Quiz has no questions to present');
    }

    const now = new Date();
    session.status = 'active';
    session.currentQuestionIndex = 0;
    session.questionStartedAt = now;
    session.questionRevealed = false;
    session.startedAt = session.startedAt ?? now;
    const saved = await this.sessionRepository.save(session);

    return this.buildHostState(saved, session.quiz?.title ?? 'Live Quiz', questions);
  }

  async revealCurrentQuestion(sessionId: string, user: AuthenticatedUser) {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
      relations: { quiz: true },
    });
    if (!session) throw new NotFoundException('Live session not found');

    await this.assertCanHostSession(session, user);

    if (session.status !== 'active') {
      throw new BadRequestException('Session must be active to reveal question results');
    }

    session.questionRevealed = true;
    const saved = await this.sessionRepository.save(session);
    const questions = await this.loadVersionQuestions(session.quizVersionId);

    return this.buildHostState(saved, session.quiz?.title ?? 'Live Quiz', questions);
  }

  async nextQuestion(sessionId: string, user: AuthenticatedUser) {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
      relations: { quiz: true },
    });
    if (!session) throw new NotFoundException('Live session not found');

    await this.assertCanHostSession(session, user);

    if (session.status !== 'active') {
      throw new BadRequestException('Start the session before advancing questions');
    }

    const questions = await this.loadVersionQuestions(session.quizVersionId);
    const nextIdx = session.currentQuestionIndex + 1;

    if (nextIdx >= questions.length) {
      session.status = 'finished';
      session.endedAt = new Date();
      session.questionRevealed = true;
    } else {
      session.currentQuestionIndex = nextIdx;
      session.questionStartedAt = new Date();
      session.questionRevealed = false;
    }

    const saved = await this.sessionRepository.save(session);
    return this.buildHostState(saved, session.quiz?.title ?? 'Live Quiz', questions);
  }

  async endSession(sessionId: string, user: AuthenticatedUser) {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
      relations: { quiz: true },
    });
    if (!session) throw new NotFoundException('Live session not found');

    await this.assertCanHostSession(session, user);

    session.status = 'finished';
    session.endedAt = session.endedAt ?? new Date();
    session.questionRevealed = true;
    const saved = await this.sessionRepository.save(session);
    const questions = await this.loadVersionQuestions(session.quizVersionId);

    return this.buildHostState(saved, session.quiz?.title ?? 'Live Quiz', questions);
  }

  async getPlayerState(sessionId: string, participantToken: string) {
    if (!participantToken?.trim()) {
      throw new ForbiddenException('Participant token is required');
    }

    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
      relations: { quiz: true },
    });
    if (!session) {
      throw new NotFoundException('Live session not found');
    }

    const participant = await this.participantRepository.findOne({
      where: { sessionId, participantToken: participantToken.trim() },
    });
    if (!participant) {
      throw new ForbiddenException('Invalid participant token for this session');
    }

    const questions = await this.loadVersionQuestions(session.quizVersionId);
    const allParticipants = await this.participantRepository.find({
      where: { sessionId },
    });
    const leaderboard = buildLiveLeaderboard(allParticipants);
    const myRank =
      leaderboard.find((row) => row.participantId === participant.id)?.rank ??
      allParticipants.length;

    const activeIndex =
      session.mode === 'classic_live'
        ? participant.currentQuestionIndex
        : session.currentQuestionIndex;

    const isPlayerFinishedClassic =
      session.mode === 'classic_live' &&
      session.status === 'active' &&
      activeIndex >= questions.length;

    let currentQuestion: Record<string, unknown> | null = null;
    let myResponse: Record<string, unknown> | null = null;

    if (
      session.status === 'active' &&
      activeIndex >= 0 &&
      activeIndex < questions.length
    ) {
      const q = questions[activeIndex];
      const existingResp = await this.responseRepository.findOne({
        where: {
          sessionId,
          participantId: participant.id,
          questionId: q.id,
        },
      });

      const correctOptionIds = q.options.filter((o) => o.isCorrect).map((o) => o.id);
      const canShowCorrectKey = Boolean(existingResp) || Boolean(session.questionRevealed);

      // Strictly strip isCorrect from learner-facing options
      currentQuestion = {
        id: q.id,
        index: activeIndex,
        totalQuestions: questions.length,
        text: q.text,
        questionType: q.questionType,
        marks: Number(q.marks ?? 1),
        options: q.options.map((o) => ({
          id: o.id,
          text: o.text,
          order: o.order,
        })),
        revealed: Boolean(session.questionRevealed),
        correctOptionIds: canShowCorrectKey ? correctOptionIds : null,
      };

      if (existingResp) {
        myResponse = {
          selectedOptionIds: existingResp.selectedOptionIds,
          isCorrect: existingResp.isCorrect,
          pointsAwarded: existingResp.pointsAwarded,
          correctOptionIds,
        };
      }
    }

    const showLeaderboardNow =
      session.status === 'finished' ||
      isPlayerFinishedClassic ||
      (session.settings?.showLeaderboard !== false && session.questionRevealed);

    return {
      sessionId: session.id,
      pinCode: session.pinCode,
      quizTitle: session.quiz?.title ?? 'Live Quiz',
      mode: session.mode,
      status: session.status,
      questionStartedAt: session.questionStartedAt,
      questionTimeSeconds: session.settings?.questionTimeSeconds ?? 30,
      totalQuestions: questions.length,
      playerCompletedAll: isPlayerFinishedClassic,
      player: {
        participantId: participant.id,
        displayName: participant.displayName,
        score: Number(participant.score ?? 0),
        correctCount: Number(participant.correctCount ?? 0),
        wrongCount: Number(participant.wrongCount ?? 0),
        streak: Number(participant.streak ?? 0),
        bestStreak: Number(participant.bestStreak ?? 0),
        rank: myRank,
        totalParticipants: allParticipants.length,
      },
      currentQuestion,
      myResponse,
      leaderboard: showLeaderboardNow ? leaderboard.slice(0, 10) : [],
    };
  }

  async submitAnswer(sessionId: string, dto: SubmitLiveAnswerDto) {
    const session = await this.sessionRepository.findOne({
      where: { id: sessionId },
    });
    if (!session) {
      throw new NotFoundException('Live session not found');
    }
    if (session.status !== 'active') {
      throw new BadRequestException('This live session is not currently accepting answers');
    }

    const participant = await this.participantRepository.findOne({
      where: { sessionId, participantToken: dto.participantToken.trim() },
    });
    if (!participant) {
      throw new ForbiddenException('Invalid participant token');
    }

    const questions = await this.loadVersionQuestions(session.quizVersionId);
    const targetQuestion = questions.find((q) => q.id === dto.questionId);
    if (!targetQuestion) {
      throw new NotFoundException('Question not found in this live session');
    }

    if (session.mode === 'teacher_paced') {
      const activeQ = questions[session.currentQuestionIndex];
      if (!activeQ || activeQ.id !== targetQuestion.id) {
        throw new BadRequestException('This question is no longer active');
      }
      if (session.questionRevealed) {
        throw new BadRequestException('Answer submission is closed for this question');
      }
    }

    const correctOptionIds = targetQuestion.options
      .filter((o) => o.isCorrect)
      .map((o) => o.id);

    // Idempotent return if participant already answered this question
    const existing = await this.responseRepository.findOne({
      where: {
        sessionId,
        participantId: participant.id,
        questionId: targetQuestion.id,
      },
    });
    if (existing) {
      return {
        alreadyAnswered: true,
        isCorrect: existing.isCorrect,
        pointsAwarded: existing.pointsAwarded,
        newScore: participant.score,
        streak: participant.streak,
        correctOptionIds,
        nextQuestionIndex: participant.currentQuestionIndex,
      };
    }

    const validOptionIds = new Set(targetQuestion.options.map((o) => o.id));
    const filteredSelected = Array.from(
      new Set(dto.selectedOptionIds.filter((id) => validOptionIds.has(id))),
    );
    if (filteredSelected.length === 0) {
      throw new BadRequestException('Selected option does not belong to this question');
    }

    const isCorrect = areSelectedOptionsCorrect(filteredSelected, correctOptionIds);
    const computedElapsed =
      dto.responseTimeMs !== undefined
        ? dto.responseTimeMs
        : session.questionStartedAt
          ? Math.max(0, Date.now() - new Date(session.questionStartedAt).getTime())
          : 5000;

    const newStreak = isCorrect ? Number(participant.streak ?? 0) + 1 : 0;
    const pointsAwarded = calculateLivePoints({
      isCorrect,
      marks: Number(targetQuestion.marks ?? 1),
      responseTimeMs: computedElapsed,
      questionTimeSeconds: session.settings?.questionTimeSeconds ?? 30,
      speedBonusEnabled: session.settings?.speedBonusEnabled !== false,
      newStreak,
    });

    const response = this.responseRepository.create({
      sessionId,
      participantId: participant.id,
      questionId: targetQuestion.id,
      selectedOptionIds: filteredSelected,
      isCorrect,
      pointsAwarded,
      responseTimeMs: Math.max(0, Math.round(computedElapsed)),
    });
    await this.responseRepository.save(response);

    participant.score = Number(participant.score ?? 0) + pointsAwarded;
    if (isCorrect) {
      participant.correctCount = Number(participant.correctCount ?? 0) + 1;
      participant.streak = newStreak;
      participant.bestStreak = Math.max(Number(participant.bestStreak ?? 0), newStreak);
    } else {
      participant.wrongCount = Number(participant.wrongCount ?? 0) + 1;
      participant.streak = 0;
    }

    if (session.mode === 'classic_live') {
      const answeredIdx = questions.findIndex((q) => q.id === targetQuestion.id);
      if (answeredIdx >= 0 && participant.currentQuestionIndex <= answeredIdx) {
        participant.currentQuestionIndex = answeredIdx + 1;
      }
    }

    await this.participantRepository.save(participant);

    return {
      alreadyAnswered: false,
      isCorrect,
      pointsAwarded,
      newScore: participant.score,
      streak: participant.streak,
      correctOptionIds,
      nextQuestionIndex: participant.currentQuestionIndex,
    };
  }

  private async buildHostState(
    session: LiveSession,
    quizTitle: string,
    questions: Question[],
  ) {
    const participants = await this.participantRepository.find({
      where: { sessionId: session.id },
      order: { joinedAt: 'ASC' },
    });

    const responses = await this.responseRepository.find({
      where: { sessionId: session.id },
    });

    const leaderboard = buildLiveLeaderboard(participants);

    let currentQuestion: Record<string, unknown> | null = null;
    if (
      session.currentQuestionIndex >= 0 &&
      session.currentQuestionIndex < questions.length
    ) {
      const q = questions[session.currentQuestionIndex];
      const qResponses = responses.filter((r) => r.questionId === q.id);
      const optionCounts: Record<string, number> = {};
      for (const opt of q.options) {
        optionCounts[opt.id] = 0;
      }
      for (const r of qResponses) {
        for (const optId of r.selectedOptionIds || []) {
          if (optionCounts[optId] !== undefined) {
            optionCounts[optId] += 1;
          }
        }
      }
      const correctResponses = qResponses.filter((r) => r.isCorrect).length;
      const accuracyPct =
        qResponses.length > 0
          ? Math.round((correctResponses / qResponses.length) * 100)
          : 0;

      currentQuestion = {
        id: q.id,
        index: session.currentQuestionIndex,
        totalQuestions: questions.length,
        text: q.text,
        questionType: q.questionType,
        marks: Number(q.marks ?? 1),
        revealed: Boolean(session.questionRevealed),
        totalResponses: qResponses.length,
        correctResponses,
        accuracyPct,
        options: q.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          order: opt.order,
          isCorrect: Boolean(opt.isCorrect),
          responseCount: optionCounts[opt.id] ?? 0,
        })),
      };
    }

    const questionBreakdown =
      session.status === 'finished' || session.mode === 'classic_live'
        ? questions.map((q, idx) => {
            const qRes = responses.filter((r) => r.questionId === q.id);
            const correct = qRes.filter((r) => r.isCorrect).length;
            return {
              questionId: q.id,
              index: idx,
              text: q.text,
              totalResponses: qRes.length,
              correctResponses: correct,
              accuracyPct:
                qRes.length > 0 ? Math.round((correct / qRes.length) * 100) : 0,
            };
          })
        : [];

    return {
      sessionId: session.id,
      pinCode: session.pinCode,
      quizId: session.quizId,
      quizVersionId: session.quizVersionId,
      quizTitle,
      mode: session.mode,
      status: session.status,
      currentQuestionIndex: session.currentQuestionIndex,
      totalQuestions: questions.length,
      questionStartedAt: session.questionStartedAt,
      questionRevealed: Boolean(session.questionRevealed),
      settings: session.settings ?? {},
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      participantCount: participants.length,
      connectedCount: participants.filter((p) => p.isConnected).length,
      participants: participants.map((p) => ({
        participantId: p.id,
        displayName: p.displayName,
        score: p.score,
        correctCount: p.correctCount,
        wrongCount: p.wrongCount,
        streak: p.streak,
        isConnected: p.isConnected,
      })),
      leaderboard,
      currentQuestion,
      questionBreakdown,
    };
  }
}
