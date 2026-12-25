import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import * as argon2 from 'argon2';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthService } from './auth.service.js';
import { UserService } from '../users/user.service.js';
import { OrganizationService } from '../organizations/organization.service.js';
import { JwtService } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Session } from './entities/session.entity.js';
import { DataSource } from 'typeorm';
import { UserRole } from '../users/enums/user-role.enum.js';
import { OrganizationRole } from '../organizations/enums/organization-role.enum.js';
import { OrganizationAdminType } from '../organizations/enums/organization-admin-type.enum.js';
import { Quiz } from '../quizzes/entities/quiz.entity.js';
import { QuizAssignment } from '../quiz-assignments/entities/quiz-assignment.entity.js';
import { QuizAssignmentRecipient } from '../quiz-assignments/entities/quiz-assignment-recipient.entity.js';

describe('AuthService', () => {
  let service: AuthService;
  let userService: {
    findByEmail: ReturnType<typeof vi.fn>;
    findByUsername: ReturnType<typeof vi.fn>;
    findByPasswordResetTokenHash: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let organizationService: {
    createOrganizationWithPrincipal: ReturnType<typeof vi.fn>;
    ensureStudentMembership: ReturnType<typeof vi.fn>;
  };
  let sessionRepository: {
    delete: ReturnType<typeof vi.fn>;
  };
  let quizRepo: { findOne: ReturnType<typeof vi.fn> };
  let assignmentRepo: { find: ReturnType<typeof vi.fn> };
  let recipientRepo: {
    findOne: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let dataSource: { getRepository: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    userService = {
      findByEmail: vi.fn(),
      findByUsername: vi.fn(),
      findByPasswordResetTokenHash: vi.fn(),
      create: vi.fn(async (input) => ({
        id: 'new-user-1',
        isActive: true,
        createdAt: new Date(),
        ...input,
      })),
      save: vi.fn(async (u) => u),
    };
    organizationService = {
      createOrganizationWithPrincipal: vi.fn(async (name: string, userId: string) => ({
        organization: {
          id: 'org-personal-1',
          name,
          slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        },
        member: {
          id: 'mem-principal-1',
          organizationId: 'org-personal-1',
          userId,
          role: OrganizationRole.ADMIN,
          adminType: OrganizationAdminType.PRINCIPAL,
        },
      })),
      ensureStudentMembership: vi.fn(async (orgId: string, userId: string) => ({
        member: { id: 'mem-stu-1', organizationId: orgId, userId, role: OrganizationRole.STUDENT },
        added: true,
      })),
    };
    sessionRepository = {
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
    };
    quizRepo = { findOne: vi.fn() };
    assignmentRepo = { find: vi.fn().mockResolvedValue([]) };
    recipientRepo = {
      findOne: vi.fn().mockResolvedValue(null),
      create: vi.fn((input) => input),
      save: vi.fn(async (input) => input),
    };
    dataSource = {
      getRepository: vi.fn((entity) => {
        if (entity === Quiz) return quizRepo;
        if (entity === QuizAssignment) return assignmentRepo;
        if (entity === QuizAssignmentRecipient) return recipientRepo;
        return {};
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        { provide: OrganizationService, useValue: organizationService },
        { provide: JwtService, useValue: {} },
        { provide: getRepositoryToken(Session), useValue: sessionRepository },
        { provide: DataSource, useValue: dataSource },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('stores a hashed password reset token for active users and prevents email enumeration', async () => {
    const activeUser = {
      id: 'user-1',
      email: 'teacher@academy.in',
      username: 'teacher1',
      isActive: true,
      passwordResetTokenHash: null as string | null,
      passwordResetExpiresAt: null as Date | null,
    };
    userService.findByEmail.mockResolvedValueOnce(activeUser);

    const res = await service.requestPasswordReset({ email: 'Teacher@Academy.in' });
    expect(res.message).toMatch(/If an account exists/i);
    expect(userService.save).toHaveBeenCalledTimes(1);
    expect(activeUser.passwordResetTokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(activeUser.passwordResetExpiresAt).toBeInstanceOf(Date);

    // Unknown email returns identical response without saving
    userService.findByEmail.mockResolvedValueOnce(null);
    const missingRes = await service.requestPasswordReset({ email: 'nobody@academy.in' });
    expect(missingRes.message).toEqual(res.message);
    expect(userService.save).toHaveBeenCalledTimes(1);
  });

  it('resets password with a valid token, clears token fields, and revokes existing sessions', async () => {
    const rawToken = 'a'.repeat(64);
    const tokenHash = createHash('sha256').update(rawToken).digest('hex');
    const user = {
      id: 'user-1',
      email: 'teacher@academy.in',
      username: 'teacher1',
      passwordHash: 'old-hash',
      mustChangePassword: true,
      isActive: true,
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    };
    userService.findByPasswordResetTokenHash.mockResolvedValueOnce(user);

    const res = await service.resetPassword({
      token: rawToken,
      newPassword: 'NewStrongPassword123!',
    });
    expect(res.message).toMatch(/password has been reset/i);
    expect(user.passwordResetTokenHash).toBeNull();
    expect(user.passwordResetExpiresAt).toBeNull();
    expect(user.mustChangePassword).toBe(false);
    expect(await argon2.verify(user.passwordHash, 'NewStrongPassword123!')).toBe(true);
    expect(sessionRepository.delete).toHaveBeenCalledWith({ userId: 'user-1' });
  });

  it('rejects expired or unknown password reset tokens', async () => {
    userService.findByPasswordResetTokenHash.mockResolvedValueOnce({
      id: 'user-2',
      isActive: true,
      passwordResetTokenHash: 'hash',
      passwordResetExpiresAt: new Date(Date.now() - 1000),
    });

    await expect(
      service.resetPassword({
        token: 'b'.repeat(64),
        newPassword: 'NewStrongPassword123!',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('provisions a personal organization as Principal Admin on standard self-signup', async () => {
    userService.findByEmail.mockResolvedValueOnce(null);
    userService.findByUsername.mockResolvedValueOnce(null);

    const res = await service.register({
      email: 'Founder@Academy.in',
      username: 'founder_raj',
      password: 'Password123!',
      organizationName: 'Raj Physics Academy',
    });

    expect(userService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'founder@academy.in',
        username: 'founder_raj',
        role: UserRole.CREATOR,
      }),
    );
    expect(organizationService.createOrganizationWithPrincipal).toHaveBeenCalledWith(
      'Raj Physics Academy',
      'new-user-1',
    );
    expect(res.role).toBe(UserRole.CREATOR);
    expect(res.organization).toMatchObject({
      name: 'Raj Physics Academy',
      role: OrganizationRole.ADMIN,
      adminType: OrganizationAdminType.PRINCIPAL,
    });
  });

  it('auto-names a personal workspace when organizationName is omitted on self-signup', async () => {
    userService.findByEmail.mockResolvedValueOnce(null);
    userService.findByUsername.mockResolvedValueOnce(null);

    const res = await service.register({
      email: 'solo@creator.in',
      username: 'solo_creator',
      password: 'Password123!',
    });

    expect(organizationService.createOrganizationWithPrincipal).toHaveBeenCalledWith(
      "solo_creator's Workspace",
      'new-user-1',
    );
    expect(res.organization?.name).toBe("solo_creator's Workspace");
  });

  it('enrolls visitors signing up via joinQuizShareCode as students in the quiz organization without creating a personal org', async () => {
    userService.findByEmail.mockResolvedValueOnce(null);
    userService.findByUsername.mockResolvedValueOnce(null);
    quizRepo.findOne.mockResolvedValueOnce({
      id: 'quiz-pub-1',
      organizationId: 'org-host-1',
      organization: { id: 'org-host-1', name: 'Host Coaching', slug: 'host-coaching' },
    });
    assignmentRepo.find.mockResolvedValueOnce([{ id: 'assign-1' }]);

    const res = await service.register({
      email: 'taker@student.in',
      username: 'taker_one',
      password: 'Password123!',
      joinQuizShareCode: 'abc1234567',
    });

    expect(userService.create).toHaveBeenCalledWith(
      expect.objectContaining({
        role: UserRole.USER,
      }),
    );
    expect(organizationService.createOrganizationWithPrincipal).not.toHaveBeenCalled();
    expect(organizationService.ensureStudentMembership).toHaveBeenCalledWith(
      'org-host-1',
      'new-user-1',
    );
    expect(recipientRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ assignmentId: 'assign-1', studentId: 'new-user-1' }),
    );
    expect(res.organization).toMatchObject({
      id: 'org-host-1',
      name: 'Host Coaching',
      role: OrganizationRole.STUDENT,
    });
  });

  it('rejects signup with an invalid or disabled joinQuizShareCode before creating the user', async () => {
    userService.findByEmail.mockResolvedValueOnce(null);
    userService.findByUsername.mockResolvedValueOnce(null);
    quizRepo.findOne.mockResolvedValueOnce(null);

    await expect(
      service.register({
        email: 'taker@student.in',
        username: 'taker_invalid',
        password: 'Password123!',
        joinQuizShareCode: 'invalid999',
      }),
    ).rejects.toThrow(BadRequestException);
    expect(userService.create).not.toHaveBeenCalled();
  });
});
