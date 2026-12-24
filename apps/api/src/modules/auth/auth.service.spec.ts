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

describe('AuthService', () => {
  let service: AuthService;
  let userService: {
    findByEmail: ReturnType<typeof vi.fn>;
    findByPasswordResetTokenHash: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  let sessionRepository: {
    delete: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    userService = {
      findByEmail: vi.fn(),
      findByPasswordResetTokenHash: vi.fn(),
      save: vi.fn(async (u) => u),
    };
    sessionRepository = {
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: userService },
        { provide: OrganizationService, useValue: {} },
        { provide: JwtService, useValue: {} },
        { provide: getRepositoryToken(Session), useValue: sessionRepository },
        { provide: DataSource, useValue: {} },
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
});
