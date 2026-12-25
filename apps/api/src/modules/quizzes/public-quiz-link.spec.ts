import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QuizService } from './quizzes.service.js';
import { Quiz } from './entities/quiz.entity.js';
import { QuizVersion } from './entities/quiz-version.entity.js';
import { Question } from './entities/question.entity.js';
import { Option } from './entities/option.entity.js';
import { QuizAttempt } from './entities/quiz-attempt.entity.js';
import { OrganizationService } from '../organizations/organization.service.js';
import { OrganizationRole } from '../organizations/enums/organization-role.enum.js';
import { QuizStatus } from './enums/quiz-status.enum.js';
import { QuizVersionStatus } from './enums/quiz-version-status.enum.js';
import { QuizAssignment } from '../quiz-assignments/entities/quiz-assignment.entity.js';
import { QuizAssignmentRecipient } from '../quiz-assignments/entities/quiz-assignment-recipient.entity.js';
import { UserRole } from '../users/enums/user-role.enum.js';

describe('QuizService — Public Quiz Share Links & Auto-Enrollment', () => {
  let service: QuizService;
  let quizRepo: { findOne: ReturnType<typeof vi.fn> };
  let versionRepo: { findOne: ReturnType<typeof vi.fn> };
  let questionRepo: { find: ReturnType<typeof vi.fn> };
  let assignmentRepo: { find: ReturnType<typeof vi.fn> };
  let recipientRepo: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let organizationService: {
    getPrimaryMembership: ReturnType<typeof vi.fn>;
    ensureStudentMembership: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    quizRepo = { findOne: vi.fn() };
    versionRepo = { findOne: vi.fn() };
    questionRepo = { find: vi.fn() };
    assignmentRepo = { find: vi.fn().mockResolvedValue([]) };
    recipientRepo = {
      findOne: vi.fn().mockResolvedValue(null),
      create: vi.fn((input) => input),
      save: vi.fn(async (input) => input),
    };
    organizationService = {
      getPrimaryMembership: vi.fn().mockResolvedValue(null),
      ensureStudentMembership: vi.fn().mockResolvedValue({
        member: {
          id: 'mem-1',
          organizationId: 'org-creator-1',
          userId: 'taker-1',
          role: OrganizationRole.STUDENT,
        },
        added: true,
      }),
    };

    const mockDataSource = {
      getRepository: vi.fn((entity) => {
        if (entity === QuizAssignment) return assignmentRepo;
        if (entity === QuizAssignmentRecipient) return recipientRepo;
        return {};
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        QuizService,
        { provide: getRepositoryToken(Quiz), useValue: quizRepo },
        { provide: getRepositoryToken(QuizVersion), useValue: versionRepo },
        { provide: getRepositoryToken(Question), useValue: questionRepo },
        { provide: getRepositoryToken(Option), useValue: {} },
        { provide: getRepositoryToken(QuizAttempt), useValue: {} },
        { provide: DataSource, useValue: mockDataSource },
        { provide: OrganizationService, useValue: organizationService },
      ],
    }).compile();

    service = module.get(QuizService);
  });

  it('returns briefing metadata without exposing question text or answer keys on getPublicQuizByShareCode', async () => {
    quizRepo.findOne.mockResolvedValueOnce({
      id: 'quiz-1',
      title: 'JEE Kinematics Mock',
      description: 'Timed mock test',
      status: QuizStatus.PUBLISHED,
      publicShareCode: 'ab12cd34ef',
      isPublicLinkEnabled: true,
      organizationId: 'org-creator-1',
      organization: { id: 'org-creator-1', name: 'Sharma Academy' },
    });
    versionRepo.findOne.mockResolvedValueOnce({
      id: 'ver-1',
      quizId: 'quiz-1',
      version: 2,
      status: QuizVersionStatus.PUBLISHED,
      timeLimitSeconds: 1800,
      defaultNegativeMarks: 1,
    });
    questionRepo.find.mockResolvedValueOnce([
      { id: 'q1', marks: 4 },
      { id: 'q2', marks: 4 },
    ]);

    const res = await service.getPublicQuizByShareCode('ab12cd34ef');

    expect(res).toEqual({
      quizId: 'quiz-1',
      quizVersionId: 'ver-1',
      publicShareCode: 'ab12cd34ef',
      title: 'JEE Kinematics Mock',
      description: 'Timed mock test',
      organizationId: 'org-creator-1',
      organizationName: 'Sharma Academy',
      version: 2,
      totalQuestions: 2,
      totalMarks: 8,
      timeLimitSeconds: 1800,
      defaultNegativeMarks: 1,
    });
    expect(res).not.toHaveProperty('questions');
  });

  it('throws NotFoundException when public link is disabled or unknown', async () => {
    quizRepo.findOne.mockResolvedValueOnce(null);

    await expect(service.getPublicQuizByShareCode('disabled99')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('auto-enrolls an external authenticated user into the quiz organization and active assignment on joinPublicQuizByShareCode', async () => {
    quizRepo.findOne.mockResolvedValueOnce({
      id: 'quiz-1',
      creatorId: 'creator-1',
      organizationId: 'org-creator-1',
      organization: { id: 'org-creator-1', name: 'Sharma Academy' },
      status: QuizStatus.PUBLISHED,
      publicShareCode: 'ab12cd34ef',
      isPublicLinkEnabled: true,
    });
    versionRepo.findOne.mockResolvedValueOnce({
      id: 'ver-1',
      quizId: 'quiz-1',
      version: 1,
      status: QuizVersionStatus.PUBLISHED,
    });
    assignmentRepo.find.mockResolvedValueOnce([{ id: 'assign-1' }]);

    const res = await service.joinPublicQuizByShareCode('ab12cd34ef', {
      userId: 'taker-1',
      role: UserRole.CREATOR,
    });

    expect(organizationService.ensureStudentMembership).toHaveBeenCalledWith(
      'org-creator-1',
      'taker-1',
    );
    expect(recipientRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ assignmentId: 'assign-1', studentId: 'taker-1' }),
    );
    expect(res).toEqual({
      quizId: 'quiz-1',
      quizVersionId: 'ver-1',
      organizationId: 'org-creator-1',
      organizationName: 'Sharma Academy',
      joinedOrganization: true,
    });
  });

  it('does not enroll the quiz creator as a student when opening their own public quiz link', async () => {
    quizRepo.findOne.mockResolvedValueOnce({
      id: 'quiz-1',
      creatorId: 'creator-1',
      organizationId: 'org-creator-1',
      organization: { id: 'org-creator-1', name: 'Sharma Academy' },
      status: QuizStatus.PUBLISHED,
      publicShareCode: 'ab12cd34ef',
      isPublicLinkEnabled: true,
    });
    versionRepo.findOne.mockResolvedValueOnce({
      id: 'ver-1',
      quizId: 'quiz-1',
      version: 1,
      status: QuizVersionStatus.PUBLISHED,
    });

    const res = await service.joinPublicQuizByShareCode('ab12cd34ef', {
      userId: 'creator-1',
      role: UserRole.CREATOR,
    });

    expect(organizationService.ensureStudentMembership).not.toHaveBeenCalled();
    expect(res.joinedOrganization).toBe(false);
  });
});
